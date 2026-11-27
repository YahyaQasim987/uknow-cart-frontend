import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { Product, PromoCard, HeroBannerSlide, PromoLinkType, ProductCategory, TrustIndicator, CarouselSettings } from '../../../models/product.model';

@Component({
  selector: 'app-admin-banners-promo',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './admin-banners-promo.component.html',
  styleUrl: './admin-banners-promo.component.css'
})
export class AdminBannersPromoComponent {
  store = inject(StoreService);

  // Active sub-tab: 'promo_cards' (the 2 cards under hero) | 'hero_banners' | 'trust_indicators' | 'carousel_settings'
  managerTab = signal<'promo_cards' | 'hero_banners' | 'trust_indicators' | 'carousel_settings'>('promo_cards');

  // Preview device toggle
  previewDevice = signal<'desktop' | 'mobile'>('desktop');

  // Currently editing item
  editingCardId = signal<string | null>(null);
  isAddingCard = signal<boolean>(false);

  editingBannerId = signal<string | null>(null);
  isAddingBanner = signal<boolean>(false);

  editingTrustId = signal<string | null>(null);
  isAddingTrust = signal<boolean>(false);

  // Selected product ID for card
  selectedCardProductId = signal<string>('');
  selectedCardImageMode = signal<'product' | 'custom'>('custom');
  uploadedCardImage = signal<string | null>(null);
  uploadedMobileCardImage = signal<string | null>(null);
  private cardImageFile = signal<File | null>(null);
  private mobileCardImageFile = signal<File | null>(null);

  // Selected product ID for hero banner
  selectedBannerProductId = signal<string>('');
  selectedBannerImageMode = signal<'product' | 'custom'>('custom');
  uploadedBannerImage = signal<string | null>(null);
  uploadedMobileBannerImage = signal<string | null>(null);
  private desktopBannerFile = signal<File | null>(null);
  private tabletBannerFile = signal<File | null>(null);
  private mobileBannerFile = signal<File | null>(null);

  // Dedicated Desktop (16:9), Tablet (16:10), Mobile (4:5) image signals & validations
  uploadedDesktopImage = signal<string | null>(null);
  desktopImageFileName = signal<string | null>(null);
  desktopRatioWarning = signal<string | null>(null);

  uploadedTabletImage = signal<string | null>(null);
  tabletImageFileName = signal<string | null>(null);
  tabletRatioWarning = signal<string | null>(null);

  uploadedMobileImage = signal<string | null>(null);
  mobileImageFileName = signal<string | null>(null);
  mobileRatioWarning = signal<string | null>(null);

  // Promo Card Form (The 2 wide promotional cards below hero banner - NOT product cards!)
  cardForm = new FormGroup({
    internalName: new FormControl('Homepage Promo Card 1'),
    tag: new FormControl('Haute Joaillerie', [Validators.required]),
    title: new FormControl('', [Validators.required]),
    description: new FormControl(''),
    actionText: new FormControl('Explore Collection'),
    badge: new FormControl(''),
    linkType: new FormControl<PromoLinkType>('category'),
    targetProductId: new FormControl(''),
    targetCategory: new FormControl<ProductCategory>('jewelry'),
    targetSubCategory: new FormControl(''),
    customUrl: new FormControl('/category/jewelry'),
    customImageUrl: new FormControl(''),
    mobileImageUrl: new FormControl(''),
    overlayOpacity: new FormControl<number>(35, [Validators.min(0), Validators.max(100)]),
    active: new FormControl(true)
  });

  // Hero Banner Slide Form with 3 Independent Responsive Fields
  bannerForm = new FormGroup({
    internalName: new FormControl('Hero Banner Master Slide'),
    theme: new FormControl<'dark' | 'dark-gold' | 'light-minimal'>('dark'),
    eyebrow: new FormControl('ETERNAL', [Validators.required]),
    categoryLabel: new FormControl('Haute Horology'),
    title: new FormControl('', [Validators.required]),
    subtitle: new FormControl(''),
    buttonText: new FormControl('Explore Collection'),
    badge: new FormControl('Featured Masterpiece'),
    linkType: new FormControl<PromoLinkType>('category'),
    targetProductId: new FormControl(''),
    targetCategory: new FormControl<ProductCategory>('jewelry'),
    targetSubCategory: new FormControl(''),
    customUrl: new FormControl('/category/jewelry'),
    // Independent image fields for 3 device classes
    desktopImageUrl: new FormControl(''),
    tabletImageUrl: new FormControl(''),
    mobileImageUrl: new FormControl(''),
    customImageUrl: new FormControl(''),
    overlayOpacity: new FormControl<number>(45, [Validators.min(0), Validators.max(100)]),
    price: new FormControl<number | null>(null),
    originalPrice: new FormControl<number | null>(null),
    accentLabel: new FormControl(''),
    active: new FormControl(true)
  });

  // Trust Indicator Form
  trustForm = new FormGroup({
    icon: new FormControl<string>('shield', [Validators.required]),
    title: new FormControl('', [Validators.required]),
    subtitle: new FormControl(''),
    active: new FormControl(true)
  });

  // Carousel Settings Form
  carouselForm = new FormGroup({
    autoPlay: new FormControl<boolean>(this.store.carouselSettings().autoPlay),
    slideDuration: new FormControl<number>(this.store.carouselSettings().slideDuration || 6500, [Validators.min(2000), Validators.max(30000)]),
    showArrows: new FormControl<boolean>(this.store.carouselSettings().showArrows),
    showIndicators: new FormControl<boolean>(this.store.carouselSettings().showIndicators)
  });

  // Available store products list for picking
  availableProducts = computed(() => this.store.products());

  constructor() {
    void this.store.loadBannerManagement().then(loaded => {
      if (loaded) this.carouselForm.patchValue(this.store.carouselSettings());
    });
  }

  // Card Live Preview Computeds
  previewCardImage = computed(() => {
    if (this.selectedCardImageMode() === 'product' && this.selectedCardProductId()) {
      const prod = this.store.products().find(p => p.id === this.selectedCardProductId());
      if (prod && prod.images?.length > 0) return prod.images[0];
    }
    if (this.uploadedCardImage()) {
      return this.uploadedCardImage()!;
    }
    const custom = this.cardForm.controls.customImageUrl.value?.trim();
    if (custom) return custom;
    return '';
  });

  // Banner Live Preview Computeds for 3 Viewports
  previewDesktopImage = computed(() => {
    if (this.uploadedDesktopImage()) return this.uploadedDesktopImage()!;
    const custom = this.bannerForm.controls.desktopImageUrl.value?.trim() || this.bannerForm.controls.customImageUrl.value?.trim();
    if (custom) return custom;
    if (this.selectedBannerImageMode() === 'product' && this.selectedBannerProductId()) {
      const prod = this.store.products().find(p => p.id === this.selectedBannerProductId());
      if (prod && prod.images?.length > 0) return prod.bannerDesktopImage || prod.bannerImage || prod.images[0];
    }
    return '';
  });

  previewTabletImage = computed(() => {
    if (this.uploadedTabletImage()) return this.uploadedTabletImage()!;
    const custom = this.bannerForm.controls.tabletImageUrl.value?.trim();
    if (custom) return custom;
    if (this.selectedBannerImageMode() === 'product' && this.selectedBannerProductId()) {
      const prod = this.store.products().find(p => p.id === this.selectedBannerProductId());
      if (prod && prod.images?.length > 0) return prod.bannerTabletImage || prod.bannerImage || prod.images[0];
    }
    return this.previewDesktopImage();
  });

  previewMobileImage = computed(() => {
    if (this.uploadedMobileImage()) return this.uploadedMobileImage()!;
    const custom = this.bannerForm.controls.mobileImageUrl.value?.trim();
    if (custom) return custom;
    if (this.selectedBannerImageMode() === 'product' && this.selectedBannerProductId()) {
      const prod = this.store.products().find(p => p.id === this.selectedBannerProductId());
      if (prod && prod.images?.length > 0) return prod.bannerMobileImage || prod.bannerImage || prod.images[0];
    }
    return this.previewTabletImage();
  });

  previewBannerImage = computed(() => {
    return this.previewDesktopImage();
  });

  // --- PROMO CARDS ACTIONS (SECONDARY PROMOTIONAL TILES) ---

  startAddCard() {
    this.isAddingCard.set(true);
    this.editingCardId.set(null);
    this.selectedCardProductId.set('');
    this.selectedCardImageMode.set('custom');
    this.uploadedCardImage.set(null);
    this.uploadedMobileCardImage.set(null);
    this.cardImageFile.set(null);
    this.mobileCardImageFile.set(null);
    this.cardForm.reset({
      internalName: `Homepage Promo Tile ${this.store.promoCards().length + 1}`,
      tag: 'Curated Edition',
      title: '',
      description: '',
      actionText: 'Explore Collection',
      badge: '',
      linkType: 'category',
      targetProductId: '',
      targetCategory: 'jewelry',
      targetSubCategory: '',
      customUrl: '/category/jewelry',
      customImageUrl: '',
      mobileImageUrl: '',
      overlayOpacity: 35,
      active: true
    });
  }

  startEditCard(card: PromoCard) {
    this.editingCardId.set(card.id);
    this.isAddingCard.set(false);
    this.selectedCardProductId.set(card.targetProductId || '');
    this.selectedCardImageMode.set(card.linkType === 'product' && card.targetProductId ? 'product' : 'custom');
    this.uploadedCardImage.set(null);
    this.uploadedMobileCardImage.set(null);
    this.cardImageFile.set(null);
    this.mobileCardImageFile.set(null);

    this.cardForm.patchValue({
      internalName: card.internalName || card.title,
      tag: card.tag,
      title: card.title,
      description: card.description,
      actionText: card.actionText,
      badge: card.badge || '',
      linkType: card.linkType,
      targetProductId: card.targetProductId || '',
      targetCategory: card.targetCategory || 'jewelry',
      targetSubCategory: card.targetSubCategory || '',
      customUrl: card.customUrl || '/category/jewelry',
      customImageUrl: card.image,
      mobileImageUrl: card.mobileImage || '',
      overlayOpacity: card.overlayOpacity !== undefined ? card.overlayOpacity : 35,
      active: card.active
    });
  }

  cancelEditCard() {
    this.editingCardId.set(null);
    this.isAddingCard.set(false);
  }

  onCardProductSelected(productId: string) {
    this.selectedCardProductId.set(productId);
    this.uploadedCardImage.set(null);
    this.cardImageFile.set(null);
    this.uploadedMobileCardImage.set(null);
    this.mobileCardImageFile.set(null);
    const prod = this.store.products().find(p => p.id === productId);
    if (!prod) return;

    this.cardForm.patchValue({
      title: prod.name,
      description: prod.subtitle || prod.description,
      tag: prod.luxuryTier || (prod.brand ? `${prod.brand} Edition` : 'Haute Piece'),
      badge: prod.brand || 'Direct Landing',
      actionText: 'Explore Collection',
      targetCategory: prod.category,
      targetSubCategory: prod.subCategory || '',
      customUrl: `/products/${prod.id}`,
      customImageUrl: prod.images?.[0] || ''
    });
    this.selectedCardImageMode.set('product');
  }

  onCardImageUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!this.isSupportedImage(file)) return;
    this.cardImageFile.set(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        this.uploadedCardImage.set(result);
        this.selectedCardImageMode.set('custom');
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  onMobileCardImageUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!this.isSupportedImage(file)) return;
    this.mobileCardImageFile.set(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        this.uploadedMobileCardImage.set(result);
        this.cardForm.controls.mobileImageUrl.setValue(result);
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  private isSupportedImage(file: File): boolean {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      this.store.addNotification('Invalid File Type', 'Use JPEG, PNG, WebP, or GIF images.');
      return false;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.store.addNotification('File Too Large', 'Images must be no larger than 10 MB.');
      return false;
    }
    return true;
  }

  async saveCard() {
    const val = this.cardForm.value;
    const title = val.title?.trim();
    if (!title) {
      this.store.addNotification('Title Required', 'Please provide a title for the promo card.');
      return;
    }

    const image = this.previewCardImage();
    const mobileImage = this.uploadedMobileCardImage() || val.mobileImageUrl?.trim() || undefined;
    if (!image && !this.cardImageFile()) {
      this.store.addNotification('Promo Image Required', 'Choose a product image or upload an image for this promo card.');
      return;
    }

    const cardData: Omit<PromoCard, 'id'> = {
      internalName: val.internalName?.trim() || title,
      tag: val.tag?.trim() || 'Exclusive Collection',
      title,
      description: val.description?.trim() || '',
      image,
      mobileImage,
      overlayOpacity: val.overlayOpacity !== null && val.overlayOpacity !== undefined ? Number(val.overlayOpacity) : 35,
      linkType: val.linkType || 'category',
      targetProductId: val.linkType === 'product' ? (val.targetProductId || this.selectedCardProductId() || undefined) : undefined,
      targetCategory: val.targetCategory || 'jewelry',
      targetSubCategory: val.targetSubCategory?.trim() || undefined,
      customUrl: val.customUrl?.trim() || '/category/jewelry',
      actionText: val.actionText?.trim() || 'Explore Collection',
      badge: val.badge?.trim() || undefined,
      active: val.active !== false
    };

    const media = {
      image: this.cardImageFile() || undefined,
      mobileImage: this.mobileCardImageFile() || undefined
    };
    const saved = this.editingCardId()
      ? await this.store.updatePromoCard(this.editingCardId()!, cardData, media)
      : await this.store.addPromoCard(cardData, media);
    if (!saved) return;

    this.editingCardId.set(null);
    this.isAddingCard.set(false);
  }

  async deleteCard(id: string) {
    if (confirm('Are you sure you want to remove this promo card from the homepage?')) {
      if (!(await this.store.deletePromoCard(id))) return;
      if (this.editingCardId() === id) {
        this.editingCardId.set(null);
      }
    }
  }

  toggleCardActive(card: PromoCard) {
    void this.store.updatePromoCard(card.id, { active: !card.active });
  }

  moveCardUp(index: number) {
    if (index <= 0) return;
    const cards = [...this.store.promoCards()];
    const temp = cards[index];
    cards[index] = cards[index - 1];
    cards[index - 1] = temp;
    void this.store.reorderPromoCards(cards);
  }

  moveCardDown(index: number) {
    const cards = [...this.store.promoCards()];
    if (index >= cards.length - 1) return;
    const temp = cards[index];
    cards[index] = cards[index + 1];
    cards[index + 1] = temp;
    void this.store.reorderPromoCards(cards);
  }

  // --- HERO BANNERS ACTIONS ---

  // --- HERO BANNERS ACTIONS ---

  startAddBanner() {
    this.isAddingBanner.set(true);
    this.editingBannerId.set(null);
    this.selectedBannerProductId.set('');
    this.selectedBannerImageMode.set('custom');
    this.uploadedDesktopImage.set(null);
    this.desktopImageFileName.set(null);
    this.desktopRatioWarning.set(null);
    this.uploadedTabletImage.set(null);
    this.tabletImageFileName.set(null);
    this.tabletRatioWarning.set(null);
    this.uploadedMobileImage.set(null);
    this.desktopBannerFile.set(null);
    this.tabletBannerFile.set(null);
    this.mobileBannerFile.set(null);
    this.mobileImageFileName.set(null);
    this.mobileRatioWarning.set(null);
    this.uploadedBannerImage.set(null);
    this.uploadedMobileBannerImage.set(null);

    this.bannerForm.reset({
      internalName: `Hero Slide ${this.store.heroBanners().length + 1}`,
      theme: 'dark',
      eyebrow: 'EXCLUSIVE ATELIER',
      categoryLabel: 'Haute Horology',
      title: '',
      subtitle: '',
      buttonText: 'Order Now',
      badge: '',
      linkType: 'category',
      targetProductId: '',
      targetCategory: 'watches',
      targetSubCategory: '',
      customUrl: '/category/watches',
      desktopImageUrl: '',
      tabletImageUrl: '',
      mobileImageUrl: '',
      customImageUrl: '',
      overlayOpacity: 45,
      price: null,
      originalPrice: null,
      accentLabel: '',
      active: true
    });
  }

  startEditBanner(banner: HeroBannerSlide) {
    this.editingBannerId.set(banner.id);
    this.isAddingBanner.set(false);
    this.selectedBannerProductId.set(banner.targetProductId || '');
    this.selectedBannerImageMode.set(banner.linkType === 'product' && banner.targetProductId ? 'product' : 'custom');

    // Preserve existing images independently
    this.uploadedDesktopImage.set(banner.desktopImage || banner.image || null);
    this.uploadedTabletImage.set(banner.tabletImage || banner.image || null);
    this.uploadedMobileImage.set(banner.mobileImage || banner.image || null);
    this.uploadedBannerImage.set(banner.image || null);
    this.uploadedMobileBannerImage.set(banner.mobileImage || null);
    this.desktopBannerFile.set(null);
    this.tabletBannerFile.set(null);
    this.mobileBannerFile.set(null);

    this.desktopImageFileName.set(null);
    this.desktopRatioWarning.set(null);
    this.tabletImageFileName.set(null);
    this.tabletRatioWarning.set(null);
    this.mobileImageFileName.set(null);
    this.mobileRatioWarning.set(null);

    this.bannerForm.patchValue({
      internalName: banner.internalName || banner.title,
      theme: banner.theme || 'dark',
      eyebrow: banner.eyebrow,
      categoryLabel: banner.categoryLabel || '',
      title: banner.title,
      subtitle: banner.subtitle,
      buttonText: banner.buttonText,
      badge: banner.badge,
      linkType: banner.linkType,
      targetProductId: banner.targetProductId || '',
      targetCategory: banner.targetCategory || 'watches',
      targetSubCategory: banner.targetSubCategory || '',
      customUrl: banner.customUrl || '/category/watches',
      desktopImageUrl: banner.desktopImage || banner.image || '',
      tabletImageUrl: banner.tabletImage || banner.image || '',
      mobileImageUrl: banner.mobileImage || banner.image || '',
      customImageUrl: banner.image || '',
      overlayOpacity: banner.overlayOpacity !== undefined ? banner.overlayOpacity : 45,
      price: banner.price || null,
      originalPrice: banner.originalPrice || null,
      accentLabel: banner.accentLabel || '',
      active: banner.active
    });
  }

  cancelEditBanner() {
    this.editingBannerId.set(null);
    this.isAddingBanner.set(false);
  }

  onBannerProductSelected(productId: string) {
    this.selectedBannerProductId.set(productId);
    this.uploadedDesktopImage.set(null);
    this.uploadedTabletImage.set(null);
    this.uploadedMobileImage.set(null);
    this.desktopBannerFile.set(null);
    this.tabletBannerFile.set(null);
    this.mobileBannerFile.set(null);
    const prod = this.store.products().find(p => p.id === productId);
    if (!prod) return;

    this.bannerForm.patchValue({
      title: prod.name,
      subtitle: prod.subtitle || prod.description,
      eyebrow: prod.luxuryTier ? `${prod.category.toUpperCase()} • ${prod.luxuryTier.toUpperCase()}` : `${prod.category.toUpperCase()} • MASTERWORK`,
      categoryLabel: prod.category.toUpperCase(),
      badge: prod.brand || 'Featured Masterpiece',
      buttonText: 'Order Now',
      price: prod.price,
      originalPrice: prod.originalPrice || null,
      accentLabel: prod.subCategory ? `${prod.subCategory} • PKR ${prod.price.toLocaleString()}` : `PKR ${prod.price.toLocaleString()}`,
      targetCategory: prod.category,
      targetSubCategory: prod.subCategory || '',
      customUrl: `/products/${prod.id}`,
      desktopImageUrl: prod.bannerDesktopImage || prod.bannerImage || prod.images?.[0] || '',
      tabletImageUrl: prod.bannerTabletImage || prod.bannerImage || prod.images?.[0] || '',
      mobileImageUrl: prod.bannerMobileImage || prod.bannerImage || prod.images?.[0] || '',
      customImageUrl: prod.bannerImage || prod.images?.[0] || ''
    });
    this.selectedBannerImageMode.set('product');
  }

  private processUploadedImage(
    file: File,
    targetRatio: number,
    ratioLabel: string,
    onSuccess: (dataUrl: string, name: string, warning: string | null) => void
  ) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) return;
      if (typeof Image !== 'undefined') {
        const img = new Image();
        img.onload = () => {
          const actualRatio = img.naturalWidth / img.naturalHeight;
          const deviation = Math.abs(actualRatio - targetRatio) / targetRatio;
          let warning: string | null = null;
          if (deviation > 0.12) {
            warning = `Notice: Uploaded aspect ratio is ${(img.naturalWidth / img.naturalHeight).toFixed(2)}:1 (${img.naturalWidth}×${img.naturalHeight}px). Recommended is ${ratioLabel}. Image may crop along the edges.`;
          }
          onSuccess(dataUrl, file.name, warning);
        };
        img.onerror = () => {
          onSuccess(dataUrl, file.name, null);
        };
        img.src = dataUrl;
      } else {
        onSuccess(dataUrl, file.name, null);
      }
    };
    reader.readAsDataURL(file);
  }

  onDesktopBannerUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!this.isSupportedImage(file)) return;
    this.desktopBannerFile.set(file);
    this.processUploadedImage(file, 16 / 9, '16:9 (1920 × 1080 px)', (dataUrl, name, warning) => {
      this.uploadedDesktopImage.set(dataUrl);
      this.desktopImageFileName.set(name);
      this.desktopRatioWarning.set(warning);
      this.bannerForm.controls.desktopImageUrl.setValue(dataUrl);
    });
    input.value = '';
  }

  onTabletBannerUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!this.isSupportedImage(file)) return;
    this.tabletBannerFile.set(file);
    this.processUploadedImage(file, 16 / 10, '16:10 (1600 × 1000 px)', (dataUrl, name, warning) => {
      this.uploadedTabletImage.set(dataUrl);
      this.tabletImageFileName.set(name);
      this.tabletRatioWarning.set(warning);
      this.bannerForm.controls.tabletImageUrl.setValue(dataUrl);
    });
    input.value = '';
  }

  onMobileBannerUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    if (!this.isSupportedImage(file)) return;
    this.mobileBannerFile.set(file);
    this.processUploadedImage(file, 4 / 5, '4:5 (1080 × 1350 px)', (dataUrl, name, warning) => {
      this.uploadedMobileImage.set(dataUrl);
      this.mobileImageFileName.set(name);
      this.mobileRatioWarning.set(warning);
      this.bannerForm.controls.mobileImageUrl.setValue(dataUrl);
    });
    input.value = '';
  }

  removeDesktopBannerImage() {
    this.uploadedDesktopImage.set(null);
    this.desktopBannerFile.set(null);
    this.desktopImageFileName.set(null);
    this.desktopRatioWarning.set(null);
    this.bannerForm.controls.desktopImageUrl.setValue('');
  }

  removeTabletBannerImage() {
    this.uploadedTabletImage.set(null);
    this.tabletBannerFile.set(null);
    this.tabletImageFileName.set(null);
    this.tabletRatioWarning.set(null);
    this.bannerForm.controls.tabletImageUrl.setValue('');
  }

  removeMobileBannerImage() {
    this.uploadedMobileImage.set(null);
    this.mobileBannerFile.set(null);
    this.mobileImageFileName.set(null);
    this.mobileRatioWarning.set(null);
    this.bannerForm.controls.mobileImageUrl.setValue('');
  }

  // Legacy fallback aliases
  onBannerImageUpload(event: Event) {
    this.onDesktopBannerUpload(event);
  }

  onMobileBannerImageUpload(event: Event) {
    this.onMobileBannerUpload(event);
  }

  async saveBanner() {
    const val = this.bannerForm.value;
    const title = val.title?.trim();
    if (!title) {
      this.store.addNotification('Title Required', 'Please provide a title for the hero banner slide.');
      return;
    }

    const currentBanner = this.editingBannerId()
      ? this.store.heroBanners().find(b => b.id === this.editingBannerId())
      : null;

    const desktopImage = this.uploadedDesktopImage() || val.desktopImageUrl?.trim() || val.customImageUrl?.trim() || currentBanner?.desktopImage || currentBanner?.image;
    const tabletImage = this.uploadedTabletImage() || val.tabletImageUrl?.trim() || currentBanner?.tabletImage || desktopImage || currentBanner?.image;
    const mobileImage = this.uploadedMobileImage() || val.mobileImageUrl?.trim() || currentBanner?.mobileImage || tabletImage || desktopImage || currentBanner?.image;
    const fallbackImage = desktopImage || tabletImage || mobileImage || '';
    if (!desktopImage && !tabletImage && !mobileImage &&
        !this.desktopBannerFile() && !this.tabletBannerFile() && !this.mobileBannerFile()) {
      this.store.addNotification('Banner Image Required', 'Upload at least one responsive image or choose a product image.');
      return;
    }

    const bannerData: Omit<HeroBannerSlide, 'id'> = {
      internalName: val.internalName?.trim() || title,
      theme: val.theme || 'dark',
      eyebrow: val.eyebrow?.trim() || 'HAUTE LIVING',
      categoryLabel: val.categoryLabel?.trim() || undefined,
      title,
      subtitle: val.subtitle?.trim() || '',
      image: fallbackImage,
      desktopImage,
      tabletImage,
      mobileImage,
      overlayOpacity: val.overlayOpacity !== null && val.overlayOpacity !== undefined ? Number(val.overlayOpacity) : 45,
      buttonText: val.buttonText?.trim() || 'Order Now',
      badge: val.badge?.trim() || 'Exclusive Collection',
      linkType: val.linkType || 'category',
      targetProductId: val.linkType === 'product' ? (val.targetProductId || this.selectedBannerProductId() || undefined) : undefined,
      targetCategory: val.targetCategory || 'watches',
      targetSubCategory: val.targetSubCategory?.trim() || undefined,
      customUrl: val.customUrl?.trim() || '/category/watches',
      price: val.price ? Number(val.price) : undefined,
      originalPrice: val.originalPrice ? Number(val.originalPrice) : undefined,
      accentLabel: val.accentLabel?.trim() || undefined,
      active: val.active !== false
    };

    const media = {
      desktop: this.desktopBannerFile() || undefined,
      tablet: this.tabletBannerFile() || undefined,
      mobile: this.mobileBannerFile() || undefined
    };
    const saved = this.editingBannerId()
      ? await this.store.updateHeroBanner(this.editingBannerId()!, bannerData, media)
      : await this.store.addHeroBanner(bannerData, media);
    if (!saved) return;

    this.editingBannerId.set(null);
    this.isAddingBanner.set(false);
  }

  async deleteBanner(id: string) {
    if (confirm('Are you sure you want to remove this banner slide?')) {
      if (!(await this.store.deleteHeroBanner(id))) return;
      if (this.editingBannerId() === id) {
        this.editingBannerId.set(null);
      }
    }
  }

  toggleBannerActive(banner: HeroBannerSlide) {
    void this.store.updateHeroBanner(banner.id, { active: !banner.active });
  }

  moveBannerUp(index: number) {
    if (index <= 0) return;
    const banners = [...this.store.heroBanners()];
    const temp = banners[index];
    banners[index] = banners[index - 1];
    banners[index - 1] = temp;
    void this.store.reorderHeroBanners(banners);
  }

  moveBannerDown(index: number) {
    const banners = [...this.store.heroBanners()];
    if (index >= banners.length - 1) return;
    const temp = banners[index];
    banners[index] = banners[index + 1];
    banners[index + 1] = temp;
    void this.store.reorderHeroBanners(banners);
  }

  // --- TRUST INDICATORS ACTIONS ---

  startAddTrust() {
    this.isAddingTrust.set(true);
    this.editingTrustId.set(null);
    this.trustForm.reset({
      icon: 'shield',
      title: '100% Certified Authenticity',
      subtitle: 'Verified by master ateliers across Pakistan.',
      active: true
    });
  }

  startEditTrust(item: TrustIndicator) {
    this.editingTrustId.set(item.id);
    this.isAddingTrust.set(false);
    this.trustForm.patchValue({
      icon: item.icon,
      title: item.title,
      subtitle: item.subtitle || '',
      active: item.active
    });
  }

  cancelEditTrust() {
    this.editingTrustId.set(null);
    this.isAddingTrust.set(false);
  }

  async saveTrust() {
    const val = this.trustForm.value;
    if (!val.title?.trim()) {
      this.store.addNotification('Title Required', 'Please provide a title for the trust indicator.');
      return;
    }

    const trustData: Omit<TrustIndicator, 'id'> = {
      icon: val.icon || 'shield',
      title: val.title.trim(),
      subtitle: val.subtitle?.trim() || undefined,
      active: val.active !== false
    };

    const saved = this.editingTrustId()
      ? await this.store.updateTrustIndicator(this.editingTrustId()!, trustData)
      : await this.store.addTrustIndicator(trustData);
    if (!saved) return;

    this.editingTrustId.set(null);
    this.isAddingTrust.set(false);
  }

  async deleteTrust(id: string) {
    if (confirm('Delete this trust badge?')) {
      if (!(await this.store.deleteTrustIndicator(id))) return;
      if (this.editingTrustId() === id) this.editingTrustId.set(null);
    }
  }

  toggleTrustActive(item: TrustIndicator) {
    void this.store.updateTrustIndicator(item.id, { active: !item.active });
  }

  // --- CAROUSEL SETTINGS ACTIONS ---

  async saveCarouselSettings() {
    const val = this.carouselForm.value;
    await this.store.updateCarouselSettings({
      autoPlay: val.autoPlay !== false,
      slideDuration: Number(val.slideDuration) || 6500,
      showArrows: val.showArrows !== false,
      showIndicators: val.showIndicators !== false
    });
  }

  getProductName(productId?: string): string {
    if (!productId) return 'None';
    const p = this.store.products().find(prod => prod.id === productId);
    return p ? p.name : 'Unknown Product';
  }
}
