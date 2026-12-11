import { Component, inject, signal, OnDestroy, computed, effect, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService } from '../../services/store.service';
import { ProductCategory, Product, PromoCard, PromoLinkType } from '../../models/product.model';

export interface LuxurySlide {
  id: string;
  theme: 'dark' | 'dark-gold' | 'light-minimal';
  eyebrow: string;
  categoryLabel?: string;
  title: string;
  subtitle: string;
  categoryTarget: ProductCategory;
  image: string;
  desktopImage?: string;
  tabletImage?: string;
  mobileImage?: string;
  overlayOpacity?: number;
  accentLabel: string;
  buttonText: string;
  badge: string;
  linkType?: PromoLinkType;
  customUrl?: string;
  isProductBanner?: boolean;
  product?: Product;
  price?: number;
  originalPrice?: number;
  subCategory?: string;
}

export interface LuxuryCategoryItem {
  id: ProductCategory;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-hero',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './hero.component.html',
  styleUrl: './hero.component.css'
})
export class HeroComponent implements OnDestroy {
  store = inject(StoreService);
  private router = inject(Router);

  @ViewChild('desktopRail') desktopRailRef?: ElementRef<HTMLElement>;
  @ViewChild('tabletRail') tabletRailRef?: ElementRef<HTMLElement>;

  currentSlide = signal<number>(0);
  isAutoPlay = signal<boolean>(true);
  isBannerHovered = signal<boolean>(false);

  private autoPlayTimer: ReturnType<typeof setTimeout> | null = null;
  private slideStartTs = 0;
  private remainingDurationMs = 0;

  // Stacked Card Swipe / Touch Handling for Mobile (< sm)
  touchStartX = 0;
  touchStartY = 0;
  touchDeltaX = signal<number>(0);
  isDragging = signal<boolean>(false);

  // Dedicated Touch Swipe Handling for Tablet (sm - lg)
  private tabletTouchStartX = 0;
  private tabletTouchStartY = 0;

  onTouchStart(e: TouchEvent) {
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
    this.isDragging.set(true);
    this.touchDeltaX.set(0);
  }

  onTouchMove(e: TouchEvent) {
    if (!this.isDragging()) return;
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const diffX = currentX - this.touchStartX;
    const diffY = currentY - this.touchStartY;

    // Check if horizontal intent is primary
    if (Math.abs(diffX) > Math.abs(diffY)) {
      this.touchDeltaX.set(diffX);
    }
  }

  onTouchEnd() {
    if (!this.isDragging()) return;
    const delta = this.touchDeltaX();
    this.isDragging.set(false);
    this.touchDeltaX.set(0);

    const swipeThreshold = 45;
    if (delta < -swipeThreshold) {
      // Swiped left -> next offer card
      this.nextSlide(true);
    } else if (delta > swipeThreshold) {
      // Swiped right -> previous offer card
      this.prevSlide();
    }
  }

  onTabletTouchStart(e: TouchEvent) {
    if (!e.touches.length) return;
    this.tabletTouchStartX = e.touches[0].clientX;
    this.tabletTouchStartY = e.touches[0].clientY;
  }

  onTabletTouchEnd(e: TouchEvent) {
    if (!e.changedTouches.length || this.allSlides().length <= 1) return;
    const dx = e.changedTouches[0].clientX - this.tabletTouchStartX;
    const dy = e.changedTouches[0].clientY - this.tabletTouchStartY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        this.nextSlide(true);
      } else {
        this.prevSlide();
      }
    }
  }

  onPointerDown(e: MouseEvent) {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.touchStartX = e.clientX;
      this.isDragging.set(true);
      this.touchDeltaX.set(0);
    }
  }

  onPointerMove(e: MouseEvent) {
    if (!this.isDragging()) return;
    const diffX = e.clientX - this.touchStartX;
    this.touchDeltaX.set(diffX);
  }

  onPointerUp() {
    if (!this.isDragging()) return;
    const delta = this.touchDeltaX();
    this.isDragging.set(false);
    this.touchDeltaX.set(0);
    if (delta < -45) {
      this.nextSlide(true);
    } else if (delta > 45) {
      this.prevSlide();
    }
  }

  getCardStackStyle(index: number): Record<string, string> {
    const total = this.allSlides().length;
    if (total === 0) return {};
    const current = this.currentSlide();
    const diff = (index - current + total) % total;

    if (diff === 0) {
      // Front active card
      const deltaX = this.isDragging() ? this.touchDeltaX() : 0;
      const rotation = deltaX * 0.05;
      return {
        'z-index': '30',
        'transform': `translateX(${deltaX}px) rotate(${rotation}deg) scale(1)`,
        'opacity': '1',
        'pointer-events': 'auto',
        'transition': this.isDragging() ? 'none' : 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease'
      };
    } else if (diff === 1) {
      // 1st card behind, tilted to the right
      return {
        'z-index': '20',
        'transform': 'translate(14px, -10px) rotate(3.5deg) scale(0.95)',
        'opacity': '0.9',
        'pointer-events': 'auto',
        'transition': 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease'
      };
    } else if (diff === 2) {
      // 2nd card behind, tilted further
      return {
        'z-index': '10',
        'transform': 'translate(26px, -18px) rotate(6.5deg) scale(0.90)',
        'opacity': '0.7',
        'pointer-events': 'auto',
        'transition': 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease'
      };
    } else if (diff === total - 1 && total > 2) {
      // Preceding card
      return {
        'z-index': '5',
        'transform': 'translate(-12px, -8px) rotate(-3deg) scale(0.93)',
        'opacity': '0.5',
        'pointer-events': 'none',
        'transition': 'transform 0.4s ease, opacity 0.3s ease'
      };
    } else {
      return {
        'z-index': '0',
        'transform': 'scale(0.85) translateY(-20px)',
        'opacity': '0',
        'pointer-events': 'none'
      };
    }
  }

  // Dynamic slides computed from store.heroBanners()
  allSlides = computed<LuxurySlide[]>(() => {
    const banners = this.store.heroBanners().filter(b => b.active);
    const slides = banners.map(b => {
      let linkedProd: Product | undefined;
      if (b.linkType === 'product' && b.targetProductId) {
        linkedProd = this.store.products().find(p => p.id === b.targetProductId);
      }
      const image = b.image || linkedProd?.bannerImage || linkedProd?.images[0] || '';
      return {
        id: b.id,
        theme: b.theme || 'dark',
        eyebrow: b.eyebrow || (linkedProd ? `${linkedProd.category.toUpperCase()} • ${linkedProd.brand || 'EXCLUSIVE'}` : ''),
        categoryLabel: b.categoryLabel || linkedProd?.brand || linkedProd?.category,
        title: b.title || linkedProd?.name || '',
        subtitle: b.subtitle || linkedProd?.subtitle || linkedProd?.description || '',
        categoryTarget: b.targetCategory || linkedProd?.category || 'all',
        image,
        desktopImage: b.desktopImage || linkedProd?.bannerDesktopImage || image,
        tabletImage: b.tabletImage || linkedProd?.bannerTabletImage || image,
        mobileImage: b.mobileImage || linkedProd?.bannerMobileImage || image,
        overlayOpacity: b.overlayOpacity,
        accentLabel: b.accentLabel || (linkedProd ? `PKR ${linkedProd.price.toLocaleString()}` : ''),
        buttonText: b.buttonText || (linkedProd ? 'Order Now' : ''),
        badge: b.badge || linkedProd?.brand || '',
        linkType: b.linkType,
        customUrl: b.customUrl,
        isProductBanner: b.linkType === 'product' && !!linkedProd,
        product: linkedProd,
        price: linkedProd ? linkedProd.price : b.price,
        originalPrice: linkedProd ? linkedProd.originalPrice : b.originalPrice,
        subCategory: b.targetSubCategory || linkedProd?.subCategory
      };
    }).filter(slide => !!slide.image);
    const bannerProductIds = new Set(
      banners.filter(banner => banner.linkType === 'product' && banner.targetProductId)
        .map(banner => banner.targetProductId)
    );
    const productSlides = this.store.products()
      .filter(product => product.showOnBanner && !bannerProductIds.has(product.id))
      .filter(product => !!(product.bannerDesktopImage || product.bannerImage || product.images[0]))
      .map(product => {
        const image = product.bannerImage || product.images[0];
        return {
          id: `product-${product.id}`,
          theme: 'dark' as const,
          eyebrow: product.bannerEyebrow || `${product.category.toUpperCase()} • ${product.brand || 'EXCLUSIVE'}`,
          categoryLabel: product.brand || product.category,
          title: product.bannerTitle || product.name,
          subtitle: product.bannerSubtitle || product.subtitle || product.description,
          categoryTarget: product.category,
          image,
          desktopImage: product.bannerDesktopImage || image,
          tabletImage: product.bannerTabletImage || image,
          mobileImage: product.bannerMobileImage || image,
          accentLabel: `PKR ${product.price.toLocaleString()}`,
          buttonText: 'Order Now',
          badge: product.bannerBadge || product.brand || '',
          linkType: 'product' as const,
          isProductBanner: true,
          product,
          price: product.price,
          originalPrice: product.originalPrice,
          subCategory: product.subCategory
        };
      });
    return [...slides, ...productSlides];
  });

  // Active Promo Cards (Dual cards under banner)
  activePromoCards = computed(() => {
    return this.store.promoCards().filter(c => c.active && !!c.image);
  });

  activeTrustIndicators = computed(() => {
    return this.store.trustIndicators().filter(t => t.active);
  });

  isHeroLoading = computed(() => {
    return this.allSlides().length === 0 && (
      this.store.bannersLoading() ||
      (this.store.productsLoading() && this.store.expectedBannerProductCount() > 0)
    );
  });

  heroSkeletonSlideCount = computed(() => {
    if (!this.store.hasKnownLayoutCounts()) return 1;
    return Math.max(0, this.store.expectedHeroSlideCount());
  });

  showHeroSkeleton = computed(() => {
    return this.isHeroLoading() && this.heroSkeletonSlideCount() > 0;
  });

  heroSkeletonDots = computed(() => {
    return Array.from({ length: Math.min(8, Math.max(1, this.heroSkeletonSlideCount())) }, (_, idx) => idx);
  });

  trustSkeletonItems = computed(() => {
    if (!this.showHeroSkeleton() || !this.store.hasKnownLayoutCounts()) return [];
    const count = Math.min(4, Math.max(0, this.store.expectedTrustCount()));
    return Array.from({ length: count }, (_, idx) => idx);
  });

  promoSkeletonCards = computed(() => {
    if (this.activePromoCards().length > 0 || !this.store.bannersLoading() || !this.store.hasKnownLayoutCounts()) {
      return [];
    }
    const count = Math.min(4, Math.max(0, this.store.expectedPromoCardCount()));
    return Array.from({ length: count }, (_, idx) => idx);
  });

  isAutoPlayRunning = computed(() => {
    return this.store.carouselSettings().autoPlay && this.isAutoPlay() && !this.isBannerHovered() && this.allSlides().length > 1;
  });

  discountPercent(slide: LuxurySlide): number {
    const price = slide.price;
    const original = slide.originalPrice;
    if (!price || !original || original <= price) return 0;
    return Math.round(((original - price) / original) * 100);
  }

  formattedIndex(idx: number): string {
    return (idx + 1).toString().padStart(2, '0');
  }

  slideTagLabel(slide: LuxurySlide): string {
    return slide.categoryLabel || slide.product?.brand || slide.subCategory || slide.categoryTarget || 'Atelier';
  }

  onPromoCardClick(card: PromoCard) {
    if (card.customUrl) {
      if (card.customUrl.startsWith('http://') || card.customUrl.startsWith('https://')) {
        if (typeof window !== 'undefined') window.open(card.customUrl, '_blank');
        return;
      }
      this.router.navigateByUrl(card.customUrl);
      return;
    }
    if (card.linkType === 'product' && card.targetProductId) {
      const prod = this.store.products().find(p => p.id === card.targetProductId);
      if (prod) {
        this.store.openProductPage(prod);
        return;
      }
    }
    if (card.linkType === 'category' && card.targetCategory) {
      this.store.selectCategory(card.targetCategory, card.targetSubCategory || 'all', 'all');
      this.scrollToCatalog();
      return;
    }
    if (card.linkType === 'shop') {
      this.store.shopPage.set(1);
      this.store.activeView.set('shop');
      this.router.navigate(['/shop', 'page-1']);
      return;
    }
    this.scrollToCatalog();
  }

  onSlideClick(slide: LuxurySlide) {
    if (slide.customUrl) {
      if (slide.customUrl.startsWith('http://') || slide.customUrl.startsWith('https://')) {
        if (typeof window !== 'undefined') window.open(slide.customUrl, '_blank');
        return;
      }
      this.router.navigateByUrl(slide.customUrl);
      return;
    }
    if (slide.isProductBanner && slide.product) {
      this.openProductDetail(slide.product);
      return;
    }
    if (slide.linkType === 'shop') {
      this.store.shopPage.set(1);
      this.store.activeView.set('shop');
      this.router.navigate(['/shop', 'page-1']);
      return;
    }
    if (slide.categoryTarget) {
      this.selectCategory(slide.categoryTarget);
      return;
    }
    this.scrollToCatalog();
  }

  // Luxury departments navigation matching real store catalog
  luxuryCategories: LuxuryCategoryItem[] = [
    { id: 'all', label: 'All Collections', icon: 'compass' },
    { id: 'watches', label: 'Luxury Watches', icon: 'watch' },
    { id: 'fragrances', label: 'Perfumes & Oud', icon: 'sparkle' },
    { id: 'jewelry', label: 'Fine Jewelry', icon: 'gem' },
    { id: 'apparel', label: 'Bespoke Apparel', icon: 'shirt' },
    { id: 'electronics', label: 'Boutique Electronics', icon: 'headphones' },
  ];

  activeSlide = computed(() => {
    const list = this.allSlides();
    const idx = this.currentSlide();
    return list[idx] || list[0] || {
      id: '',
      theme: 'dark',
      eyebrow: '',
      title: '',
      subtitle: '',
      categoryTarget: 'all',
      image: '',
      accentLabel: '',
      buttonText: '',
      badge: ''
    };
  });

  constructor() {
    effect(() => {
      const settings = this.store.carouselSettings();
      const autoPlay = this.isAutoPlay();
      const slideCount = this.allSlides().length;
      if (slideCount > 0 && this.currentSlide() >= slideCount) {
        this.currentSlide.set(0);
      }
      if (!settings.autoPlay || !autoPlay || slideCount <= 1) {
        this.stopAutoPlay();
        return;
      }
      if (!this.isBannerHovered()) {
        this.startAutoPlay();
      }
    });

    effect(() => {
      const idx = this.currentSlide();
      this.scrollRailToIndex(this.desktopRailRef?.nativeElement, idx);
      this.scrollRailToIndex(this.tabletRailRef?.nativeElement, idx);
    });
  }

  private scrollRailToIndex(rail: HTMLElement | undefined, idx: number) {
    if (!rail) return;
    const item = rail.children.item(idx) as HTMLElement | null;
    if (!item) return;
    const targetLeft = item.offsetLeft - (rail.clientWidth - item.offsetWidth) / 2;
    rail.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth'
    });
  }

  private scheduleNextTick(durationMs?: number) {
    this.stopAutoPlay();
    const settings = this.store.carouselSettings();
    if (!settings.autoPlay || !this.isAutoPlay() || this.isBannerHovered() || this.allSlides().length <= 1) {
      return;
    }
    const ms = Math.max(400, durationMs ?? settings.slideDuration ?? 6500);
    this.remainingDurationMs = ms;
    this.slideStartTs = Date.now();
    this.autoPlayTimer = setTimeout(() => {
      this.nextSlide(false);
    }, ms);
  }

  startAutoPlay() {
    this.remainingDurationMs = 0;
    this.scheduleNextTick();
  }

  stopAutoPlay() {
    if (this.autoPlayTimer) {
      clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  }

  onBannerMouseEnter() {
    if (this.isBannerHovered()) return;
    this.isBannerHovered.set(true);
    if (this.autoPlayTimer) {
      clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
      const elapsed = Date.now() - this.slideStartTs;
      const fallback = this.store.carouselSettings().slideDuration || 6500;
      this.remainingDurationMs = Math.max(400, (this.remainingDurationMs || fallback) - elapsed);
    }
  }

  onBannerMouseLeave() {
    if (!this.isBannerHovered()) return;
    this.isBannerHovered.set(false);
    if (this.store.carouselSettings().autoPlay && this.isAutoPlay()) {
      this.scheduleNextTick(this.remainingDurationMs || undefined);
    }
  }

  toggleAutoPlay() {
    const next = !this.isAutoPlay();
    this.isAutoPlay.set(next);
    if (next) {
      this.startAutoPlay();
    } else {
      this.stopAutoPlay();
    }
  }

  nextSlide(manual: boolean = true) {
    const len = this.allSlides().length;
    if (len === 0) return;
    this.currentSlide.update(prev => (prev + 1) % len);
    if (manual) {
      this.startAutoPlay();
    } else {
      this.scheduleNextTick();
    }
  }

  prevSlide() {
    const len = this.allSlides().length;
    if (len === 0) return;
    this.currentSlide.update(prev => (prev - 1 + len) % len);
    this.startAutoPlay();
  }

  goToSlide(index: number) {
    this.currentSlide.set(index);
    this.startAutoPlay();
  }

  selectCategory(category: ProductCategory) {
    this.store.selectCategory(category, 'all', 'all');
    this.scrollToCatalog();
  }

  selectSubCategory(category: ProductCategory, subCategory: string) {
    this.store.selectCategory(category, subCategory, 'all');
    this.scrollToCatalog();
  }

  orderNow(product: Product) {
    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to place an order.');
      return;
    }
    this.store.addToCart(product);
    this.store.setActiveView('checkout');
  }

  openProductDetail(product: Product) {
    this.store.openProductPage(product);
  }

  scrollToCatalog() {
    if (typeof document !== 'undefined') {
      const el = document.getElementById('catalog-section') || document.getElementById('collection-grid');
      el?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  openTestimonials() {
    this.store.isFeedbackOpen.set(true);
  }

  ngOnDestroy() {
    this.stopAutoPlay();
  }
}
