import { Component, inject, signal, computed, effect, input, HostListener, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService } from '../../services/store.service';
import { WhatsappService } from '../../services/whatsapp.service';
import { Product, ProductVariant, ProductReview, createProductSlug, extractIdFromProductSlug } from '../../models/product.model';

export interface SubGalleryItem {
  id: string;
  url: string;
  title: string;
  subtitle?: string;
  isVariant: boolean;
  variant?: ProductVariant;
  index: number;
}

@Component({
  selector: 'app-product-landing-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-landing-page.component.html',
  styleUrl: './product-landing-page.component.css',
  host: {
    '(window:keydown.escape)': 'onEscapePressed()'
  }
})
export class ProductLandingPageComponent {
  store = inject(StoreService);
  whatsapp = inject(WhatsappService);
  router = inject(Router);

  @ViewChild('videoCarouselRef') videoCarouselRef?: ElementRef<HTMLDivElement>;

  // Route inputs e.g. /products/:slug or /shop/:page/landing-page/:id or /landing-page/:id
  slug = input<string>();
  id = input<string>();
  page = input<string>();

  activeImageIndex = signal<number>(0);
  activeCustomImageUrl = signal<string | null>(null);
  activeVariantItem = signal<ProductVariant | null>(null);
  showVideo = signal<boolean>(false);
  selectedVariant = signal<ProductVariant | null>(null);
  quantity = signal<number>(1);
  activeTab = signal<'story' | 'specifications' | 'delivery' | 'reviews'>('story');

  // Dedicated Product Video Reviews (30-second verified buyer unboxings)
  productVideoReviews = computed(() => {
    const p = this.product();
    if (!p) return [];
    return this.store.getVideoReviewsForProduct(p.id);
  });
  productReviewAverage = computed(() => {
    const reviews = this.productVideoReviews();
    return reviews.length
      ? Number((reviews.reduce((total, review) => total + review.rating, 0) / reviews.length).toFixed(1))
      : 0;
  });

  // Active Big-Screen Video Lightbox
  activeVideoReview = signal<ProductReview | null>(null);

  // Social Share & UI Feedback
  shareModalOpen = signal<boolean>(false);
  copiedLink = signal<boolean>(false);
  addedToast = signal<boolean>(false);
  productPageError = signal<string | null>(null);
  private lastProductLookup = '';

  // Full-Screen Image Lightbox (Clicking the main image opens full screen)
  isLightboxOpen = signal<boolean>(false);
  lightboxIndex = signal<number>(0);

  constructor() {
    // Synchronize page if provided from /shop/:page/landing-page/:id
    effect(() => {
      const p = this.page();
      if (p) {
        const num = parseInt(p.replace(/\D/g, ''), 10) || 1;
        if (this.store.shopPage() !== num) {
          this.store.shopPage.set(num);
        }
      }
    });

    // Synchronize product from route param slug or ID (e.g. /products/watch-name-i12345.html or /landing-page/:id)
    effect(() => {
      const paramSlug = this.slug();
      const paramId = this.id();
      const identifier = paramSlug || paramId;
      if (identifier) {
        const list = this.store.products();
        const extractedId = extractIdFromProductSlug(identifier) || identifier;
        const match = list.find(p =>
            p.id === extractedId ||
            p.id === identifier ||
            createProductSlug(p) === identifier
        ) || this.store.getCachedProduct(extractedId) || this.store.getCachedProduct(identifier);

        if (match) {
          this.lastProductLookup = '';
          this.productPageError.set(null);
          if (this.store.selectedProduct()?.id !== match.id) this.store.selectedProduct.set(match);
        } else if (!this.store.productsLoading()) {
          if (this.store.selectedProduct()) this.store.selectedProduct.set(null);
          const lookupKey = `${identifier}:${extractedId}`;
          if (this.lastProductLookup !== lookupKey) {
            this.lastProductLookup = lookupKey;
            void this.resolveProduct(extractedId, identifier);
          }
        }
      }
    });

    effect(() => {
      const prod = this.store.selectedProduct();
      if (prod) {
        this.quantity.set(1);
        this.activeImageIndex.set(0);
        this.activeCustomImageUrl.set(null);
        this.activeVariantItem.set(null);
        this.showVideo.set(false);
        this.activeTab.set('story');
        this.isLightboxOpen.set(false);

        // Load approved reviews from backend for this product
        void this.store.loadProductReviews(prod.id);

        // Check if navigated from shop with initial variant pre-selected
        const initVarId = this.store.initialVariantId();
        if (initVarId && prod.variants && prod.variants.length > 0) {
          const matched = prod.variants.find(v => v.id === initVarId || `${prod.id}__variant__${v.id}` === initVarId);
          if (matched) {
            this.selectVariant(matched);
          } else {
            this.selectedVariant.set(null);
          }
          this.store.initialVariantId.set(null);
        } else {
          this.selectedVariant.set(null);
        }
      }
    });
  }

  product = computed(() => this.store.selectedProduct());
  ownerContact = computed(() => {
    const product = this.product();
    return product?.ownerWhatsapp || product?.ownerPhone || '';
  });

  private async resolveProduct(productId: string, routeIdentifier: string): Promise<void> {
    this.productPageError.set(null);
    try {
      let product: Product | null = this.store.getCachedProduct(productId) || this.store.getCachedProduct(routeIdentifier);
      if (!product) {
        try {
          product = await this.store.api.getProductById(productId).then(response => response.product);
        } catch (error) {
          const status = (error as { status?: number })?.status;
          if (status !== 404 || productId.toLowerCase().startsWith('prod-')) throw error;
          product = await this.store.api.getProductById(`prod-${productId}`).then(response => response.product);
        }
      }
      const currentIdentifier = this.slug() || this.id();
      if (currentIdentifier !== routeIdentifier) return;
      if (!product) throw new Error('This product is no longer available.');
      this.store.cacheProduct(product);
      this.store.selectedProduct.set(product);
    } catch (error) {
      console.error('[Product API] Failed to load product landing page', error);
      this.productPageError.set(
        error instanceof Error ? error.message : 'This product could not be loaded from the store.'
      );
    }
  }

  galleryItems = computed<SubGalleryItem[]>(() => {
    const p = this.product();
    if (!p) return [];

    const list: SubGalleryItem[] = [];
    const v = this.selectedVariant();
    
    // If selected variant has dedicated full images, prioritize them!
    const activeImages = (v?.images && v.images.length > 0) 
      ? v.images 
      : (v?.image ? [v.image, ...(p.images || [])] : p.images);

    activeImages.forEach((img, idx) => {
      list.push({
        id: `img-${idx}`,
        url: img,
        title: idx === 0 ? (v ? `${v.name} Photo` : 'Main Photo') : `Angle View ${idx + 1}`,
        subtitle: idx === 0 ? 'Primary Overview' : 'Perspective Angle',
        isVariant: false,
        index: idx
      });
    });

    // If dedicated wide banner image exists, make it available in gallery as well
    if (p.bannerImage && !activeImages.includes(p.bannerImage)) {
      list.push({
        id: 'banner-hero',
        url: p.bannerImage,
        title: 'Cinematic Banner Photo',
        subtitle: 'Wide 16:9 Hero Perspective',
        isVariant: false,
        index: list.length
      });
    }

    return list;
  });

  lightboxImages = computed<string[]>(() => {
    const p = this.product();
    if (!p) return [];
    const set = new Set<string>();
    p.images.forEach(img => set.add(img));
    if (p.bannerImage) set.add(p.bannerImage);
    if (p.variants) {
      p.variants.forEach(v => {
        if (v.image && v.image.trim()) set.add(v.image.trim());
        if (v.images && v.images.length > 0) {
          v.images.forEach(img => {
            if (img && img.trim()) set.add(img.trim());
          });
        }
      });
    }
    return Array.from(set);
  });

  activeDisplayImage = computed(() => {
    if (this.activeCustomImageUrl()) {
      return this.activeCustomImageUrl()!;
    }
    const v = this.selectedVariant();
    if (v?.image && v.image.trim()) {
      return v.image;
    }
    const p = this.product();
    return p?.images[this.activeImageIndex()] || p?.images[0] || '';
  });

  isDisplayingVariant = computed(() => {
    if (this.activeVariantItem()) return true;
    const p = this.product();
    if (!p?.variants || p.variants.length === 0) return false;
    const currUrl = this.activeDisplayImage();
    return p.variants.some(v => v.image && v.image === currUrl);
  });

  currentPrice = computed(() => {
    const p = this.product();
    if (!p) return 0;
    return this.selectedVariant()?.price ?? p.price;
  });

  totalPrice = computed(() => {
    return this.currentPrice() * this.quantity();
  });

  requiresAdvancePayment = computed(() => {
    const item = this.selectedVariant() || this.product();
    return !!item?.advancePaymentRequired;
  });

  advancePaymentPerUnit = computed(() => {
    const item = this.selectedVariant() || this.product();
    if (!item?.advancePaymentRequired) return 0;
    const unitPrice = this.currentPrice();
    const advType = item.advancePaymentType || 'percentage';
    if (advType === 'percentage') {
      const percent = Number(item.advancePaymentValue ?? item.advancePaymentPercent);
      if (Number.isFinite(percent) && percent > 0) {
        return Math.min(unitPrice, Math.round(unitPrice * (Math.min(percent, 100) / 100)));
      }
    }
    const configuredAmount = Number(item.advancePaymentValue ?? item.advancePaymentAmount);
    if (!Number.isFinite(configuredAmount) || configuredAmount <= 0) return 0;
    return Math.min(configuredAmount, unitPrice);
  });

  advancePaymentDue = computed(() => {
    return this.advancePaymentPerUnit() * this.quantity();
  });

  remainingProductBalance = computed(() => Math.max(0, this.totalPrice() - this.advancePaymentDue()));

  // Delivery is never free: a positive product/variant charge wins, otherwise the live standard fee applies.
  effectiveDeliveryCharge = computed(() => {
    const item = this.selectedVariant() || this.product();
    const custom = Number(item?.deliveryCharges);
    return Number.isFinite(custom) && custom > 0 ? custom : this.store.standardDeliveryFee();
  });

  deliveryChargeIsCustom = computed(() => {
    const item = this.selectedVariant() || this.product();
    const custom = Number(item?.deliveryCharges);
    return Number.isFinite(custom) && custom > 0;
  });

  deliveryAdvanceAmount = computed(() => {
    const item = this.selectedVariant() || this.product();
    if (!item?.deliveryAdvanceRequired) return 0;
    const value = Number(item.deliveryAdvanceValue);
    if (!Number.isFinite(value) || value <= 0) return 0;
    const shipping = this.effectiveDeliveryCharge();
    const amount = item.deliveryAdvanceType === 'fixed'
      ? Math.min(value, shipping)
      : shipping * (Math.min(value, 100) / 100);
    return Math.round(amount);
  });

  requiresAnyAdvance = computed(() => this.requiresAdvancePayment() || this.deliveryAdvanceAmount() > 0);

  currentOriginalPrice = computed(() => {
    const p = this.product();
    if (!p) return 0;
    return this.selectedVariant()?.originalPrice ?? p.originalPrice ?? 0;
  });

  totalOriginalPrice = computed(() => {
    return this.currentOriginalPrice() * this.quantity();
  });

  savingsAmount = computed(() => {
    const orig = this.currentOriginalPrice();
    const cur = this.currentPrice();
    return orig > cur ? orig - cur : 0;
  });

  savingsPercent = computed(() => {
    const orig = this.currentOriginalPrice();
    const cur = this.currentPrice();
    if (orig > cur) {
      return Math.round(((orig - cur) / orig) * 100);
    }
    const p = this.product();
    if (p?.discountValue && p.discountType === 'percentage') {
      return p.discountValue;
    }
    return 0;
  });

  relatedProducts = computed(() => {
    const current = this.product();
    if (!current) return [];
    const all = this.store.products();
    return all
      .filter(p => p.id !== current.id && (p.category === current.category || p.luxuryTier === current.luxuryTier))
      .slice(0, 4);
  });

  selectSubImage(item: SubGalleryItem) {
    this.showVideo.set(false);
    this.activeCustomImageUrl.set(item.url);
    this.activeVariantItem.set(null);
    this.activeImageIndex.set(item.index);
  }

  currentTitle = computed(() => {
    const v = this.selectedVariant();
    const p = this.product();
    if (!p) return '';
    if (v && v.name) {
      return v.name.toLowerCase().includes(p.name.toLowerCase()) ? v.name : `${p.name} - ${v.name}`;
    }
    return p.name;
  });
  currentSku = computed(() => this.selectedVariant()?.sku || this.product()?.sku || '');
  currentStock = computed(() => this.selectedVariant()?.stock ?? this.product()?.stock ?? 0);
  currentSubtitle = computed(() => this.selectedVariant()?.subtitle || this.product()?.subtitle || '');
  currentDescription = computed(() => this.selectedVariant()?.description || this.product()?.description || '');
  currentDeliveryDays = computed(() => this.selectedVariant()?.deliveryDays || this.product()?.deliveryDays || 3);
  currentVideoUrl = computed(() => this.selectedVariant()?.videoUrl || this.product()?.videoUrl || null);

  selectVariant(variant: ProductVariant) {
    this.selectedVariant.set(variant);
    this.activeVariantItem.set(variant);
    this.showVideo.set(false);
    this.activeImageIndex.set(0);
    if (variant.images && variant.images.length > 0) {
      this.activeCustomImageUrl.set(variant.images[0]);
    } else if (variant.image && variant.image.trim()) {
      this.activeCustomImageUrl.set(variant.image);
    } else {
      const p = this.product();
      this.activeCustomImageUrl.set(p?.images[0] || null);
    }
  }

  // =========================================================
  // FULL-SCREEN LIGHTBOX MODAL HANDLERS
  // =========================================================
  openLightbox(currentUrl?: string) {
    if (this.showVideo()) return; // Don't lightbox video
    const targetUrl = currentUrl || this.activeDisplayImage();
    const imgs = this.lightboxImages();
    const foundIndex = imgs.indexOf(targetUrl);
    this.lightboxIndex.set(foundIndex >= 0 ? foundIndex : 0);
    this.isLightboxOpen.set(true);
  }

  closeLightbox() {
    this.isLightboxOpen.set(false);
  }

  nextLightboxImage(event?: Event) {
    event?.stopPropagation();
    const imgs = this.lightboxImages();
    if (imgs.length === 0) return;
    this.lightboxIndex.update(i => (i + 1) % imgs.length);
  }

  prevLightboxImage(event?: Event) {
    event?.stopPropagation();
    const imgs = this.lightboxImages();
    if (imgs.length === 0) return;
    this.lightboxIndex.update(i => (i - 1 + imgs.length) % imgs.length);
  }

  setLightboxIndex(index: number, event?: Event) {
    event?.stopPropagation();
    this.lightboxIndex.set(index);
  }

  increaseQty() {
    const stock = this.product()?.stock || 10;
    if (this.quantity() < stock) {
      this.quantity.update(q => q + 1);
    }
  }

  decreaseQty() {
    if (this.quantity() > 1) {
      this.quantity.update(q => q - 1);
    }
  }

  backLabel = computed(() => {
    const stack = this.store.navigationHistoryStack();
    if (stack.length > 0) {
      const top = stack[stack.length - 1];
      if (top.label) {
        if (top.productName) {
          const name = top.productName;
          return name.length > 25 ? `${name.slice(0, 22)}...` : name;
        }
        return top.label;
      }
    }

    const p = this.page();
    if (p) {
      const num = p.replace(/\D/g, '');
      return num ? `Shop (Page ${num})` : 'Shop';
    }
    const fromUrl = this.store.lastNavigatedFromUrl();
    if (fromUrl && fromUrl.includes('/shop')) {
      const match = fromUrl.match(/page-(\d+)/);
      return match ? `Shop (Page ${match[1]})` : 'Shop';
    }
    if (fromUrl && fromUrl.includes('/category/')) {
      const catMatch = fromUrl.match(/\/category\/([^\/\?#]+)/);
      return catMatch ? `Collection (${catMatch[1].replace(/-/g, ' ')})` : 'Collection';
    }
    if (fromUrl && fromUrl.includes('/brand/')) {
      const brandMatch = fromUrl.match(/\/brand\/([^\/\?#]+)/);
      return brandMatch ? `Collection (${brandMatch[1].replace(/-/g, ' ')})` : 'Collection';
    }
    return 'Back';
  });

  goBack() {
    const stack = [...this.store.navigationHistoryStack()];

    if (stack.length > 0) {
      const prevEntry = stack.pop()!;
      this.store.navigationHistoryStack.set(stack);
      this.store.saveHistoryStack(stack);

      // Case 1: Previous entry was another landing page!
      if (prevEntry.url.includes('/landing-page')) {
        this.store.activeView.set('product-detail');

        // Restore previous product item explicitly
        let targetProduct: Product | undefined;
        if (prevEntry.productId) {
          targetProduct = this.store.products().find(p =>
            p.id === prevEntry.productId ||
            p.id.replace(/\D/g, '') === (prevEntry.productId || '').replace(/\D/g, '')
          );
        }
        if (!targetProduct && prevEntry.productName) {
          targetProduct = this.store.products().find(p => p.name.toLowerCase() === prevEntry.productName?.toLowerCase());
        }
        if (!targetProduct) {
          const match = prevEntry.url.match(/landing-page\/([^\/\?#]+)/);
          if (match) {
            const cleanId = match[1].replace(/^prod-/i, '').trim();
            targetProduct = this.store.products().find(p =>
              p.id === match[1] ||
              p.id === `prod-${cleanId}` ||
              p.id.replace(/\D/g, '') === cleanId
            );
          }
        }

        if (targetProduct) {
          this.store.selectedProduct.set(targetProduct);
        }

        const shopPageMatch = prevEntry.url.match(/shop\/page-(\d+)/);
        if (shopPageMatch) {
          this.store.shopPage.set(parseInt(shopPageMatch[1], 10));
        }

        this.router.navigateByUrl(prevEntry.url).then(() => {
          if (typeof window !== 'undefined') {
            setTimeout(() => {
              window.scrollTo({ top: prevEntry.scrollY || 0, behavior: 'instant' });
            }, 50);
          }
        });
        return;
      }

      // Case 2: Previous entry was Shop Catalog
      if (prevEntry.url.includes('/shop')) {
        this.store.activeView.set('shop');
        const pageMatch = prevEntry.url.match(/page-(\d+)/);
        if (pageMatch) {
          this.store.shopPage.set(parseInt(pageMatch[1], 10));
        }
      }
      // Case 3: Previous entry was Home / Main Store
      else if (prevEntry.url === '/' || prevEntry.url === '') {
        this.store.activeView.set('store');
        this.store.selectedProduct.set(null);
      }
      // Case 4: Previous entry was Category / Brand Collection
      else if (prevEntry.url.includes('/category/') || prevEntry.url.includes('/brand/')) {
        this.store.activeView.set('shop');
      }
      // Case 5: Other Views
      else if (prevEntry.url.includes('/cart')) {
        this.store.activeView.set('cart');
      } else if (prevEntry.url.includes('/wishlist')) {
        this.store.activeView.set('wishlist');
      } else if (prevEntry.url.includes('/order-history')) {
        this.store.activeView.set('order-history');
      } else if (prevEntry.url.includes('/search')) {
        this.store.activeView.set('search');
      } else if (prevEntry.url.includes('/categories')) {
        this.store.activeView.set('categories');
      } else {
        this.store.activeView.set('store');
      }

      this.router.navigateByUrl(prevEntry.url).then(() => {
        if (typeof window !== 'undefined') {
          setTimeout(() => {
            window.scrollTo({ top: prevEntry.scrollY || 0, behavior: 'instant' });
            setTimeout(() => {
              window.scrollTo({ top: prevEntry.scrollY || 0, behavior: 'smooth' });
            }, 30);
          }, 60);
        }
      });
      return;
    }

    // Fallback if stack is empty
    const p = this.page();
    if (p) {
      this.store.activeView.set('shop');
      const num = parseInt(p.replace(/\D/g, ''), 10) || 1;
      this.store.shopPage.set(num);
      this.router.navigate(['/shop', p]);
    } else {
      this.store.activeView.set('store');
      this.router.navigate(['/']);
    }
  }

  backToStore() {
    this.goBack();
  }

  viewAllCollection() {
    const prod = this.product();
    if (prod && prod.category) {
      this.store.selectCategory(prod.category as any, 'all', 'all');
    } else {
      this.store.goToShop(1);
    }
  }

  navigateToCategory(cat: string) {
    this.store.selectCategory(cat as any, 'all', 'all');
  }

  addToBag() {
    const p = this.product();
    if (!p) return;
    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to add items to your shopping bag.');
      return;
    }
    this.store.addToCart(p, this.quantity(), this.selectedVariant() || undefined);
    this.addedToast.set(true);
    setTimeout(() => this.addedToast.set(false), 3000);
  }

  buyNow() {
    const p = this.product();
    if (!p) return;
    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to place an order.');
      return;
    }
    // Direct checkout: only this product goes to checkout, not the saved cart.
    this.store.buyNowItem.set({
      product: p,
      quantity: this.quantity(),
      selected: true,
      selectedVariant: this.selectedVariant() || undefined
    });
    this.store.navigateTo('checkout');
  }

  openWhatsAppInquiry() {
    const p = this.product();
    if (!p) return;
    const sellerNumber = this.ownerContact();
    if (!sellerNumber) {
      this.store.addNotification('Seller Contact Unavailable', 'This product owner has not added a WhatsApp or phone number.');
      return;
    }
    const price = this.currentPrice();
    const variantInfo = this.selectedVariant() ? `\n• Edition/Variant: *${this.selectedVariant()?.name || this.selectedVariant()?.color}*` : '';
    const brandInfo = p.brand ? `\n• Brand: ${p.brand}` : '';
    const msg = `Assalam-o-Alaikum!\n\nI am interested in this product:\n*${p.name}*${brandInfo}${variantInfo}\n• Price: *${this.store.formatPrice(price)}*\n• SKU: ${p.sku}\n• Quantity: ${this.quantity()}\n• Delivery estimate: ${this.currentDeliveryDays()} business days\n• Product page: ${this.getCanonicalProductUrl()}\n\nPlease confirm stock availability and delivery. Thank you!`;
    const url = this.whatsapp.getWhatsAppUrl(sellerNumber, msg);
    if (!url) {
      this.store.addNotification('Seller Contact Unavailable', 'The product owner has not added a valid WhatsApp number.');
      return;
    }
    if (typeof window !== 'undefined') {
      window.open(url, '_blank');
    }
  }

  getCanonicalProductUrl(): string {
    const p = this.product();
    if (!p) {
      return typeof window !== 'undefined' ? window.location.href : '/';
    }
    const slug = createProductSlug(p);
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/products/${slug}`;
    }
    return `/products/${slug}`;
  }

  handleShare() {
    const fullUrl = this.getCanonicalProductUrl();
    const p = this.product();
    if (typeof navigator !== 'undefined' && navigator.share && p) {
      navigator.share({
        title: p.name,
        text: `Discover ${p.name} on U-KNOW CART.`,
        url: fullUrl
      }).catch(() => {
        this.shareModalOpen.set(true);
      });
    } else {
      this.shareModalOpen.set(true);
    }
  }

  copyProductLink() {
    if (typeof window !== 'undefined') {
      const fullUrl = this.getCanonicalProductUrl();
      navigator.clipboard.writeText(fullUrl);
      this.copiedLink.set(true);
      this.store.addNotification('Link Copied', `Direct product link copied: ${fullUrl}`);
      setTimeout(() => this.copiedLink.set(false), 2500);
    }
  }

  shareOnWhatsApp() {
    const p = this.product();
    if (!p) return;
    const productUrl = this.getCanonicalProductUrl();
    const msg = `Check out this authentic luxury item on U-KNOW CART: *${p.name}* - ${this.store.formatPrice(this.currentPrice())}\n${productUrl}`;
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    if (typeof window !== 'undefined') {
      window.open(url, '_blank');
    }
  }

  openRelated(p: Product) {
    this.store.openProductPage(p);
  }

  scrollVideoCarousel(direction: 'left' | 'right') {
    if (this.videoCarouselRef?.nativeElement) {
      const scrollAmount = 340;
      this.videoCarouselRef.nativeElement.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  }

  openVideoPlayer(review: ProductReview) {
    this.activeVideoReview.set(review);
    this.store.openVideoPlayer(review);
  }

  closeVideoPlayer() {
    this.activeVideoReview.set(null);
    this.store.closeVideoPlayer();
  }

  openAddVideoReview() {
    const p = this.product();
    if (!p) return;
    const hasBought = this.store.hasPurchasedProduct(p.id);
    if (!hasBought) {
      this.store.addNotification(
        'Purchase Verification Required',
        `Aap ne "${p.name}" purchase nahi ki. Sirf verified buyers jinhon ne ye piece khareedi ho review de sakte hain.`
      );
    }
    this.store.openVideoReviewModal(p);
  }

  onEscapePressed() {
    if (this.activeVideoReview()) {
      this.closeVideoPlayer();
      return;
    }
    if (this.isLightboxOpen()) {
      this.closeLightbox();
      return;
    }
    if (this.shareModalOpen()) {
      this.shareModalOpen.set(false);
      return;
    }
  }
}
