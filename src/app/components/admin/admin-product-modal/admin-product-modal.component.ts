import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { ApiService } from '../../../services/api.service';
import { Product, ProductVariant, LuxuryTier } from '../../../models/product.model';

export type ProductModalTab = 'identity' | 'pricing' | 'variants' | 'delivery' | 'banner';

@Component({
  selector: 'app-admin-product-modal',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './admin-product-modal.component.html',
  styleUrl: './admin-product-modal.component.css'
})
export class AdminProductModalComponent implements OnInit, OnDestroy {
  store = inject(StoreService);
  api = inject(ApiService);

  // Global SKU generator state
  generatingSku = signal<boolean>(false);
  skuCopied = signal<boolean>(false);

  // Active Tab: 5 comprehensive tabs including dedicated responsive hero banner showcase
  activeTab = signal<ProductModalTab>('identity');

  // Metadata for the 5 tabs
  tabs = [
    { id: 'identity' as const, number: 1, label: 'Product Identity', sublabel: 'Details & Media', required: true, icon: '🏷️' },
    { id: 'pricing' as const, number: 2, label: 'Pricing & Cost', sublabel: 'Margin & Profit', required: true, icon: '💰' },
    { id: 'variants' as const, number: 3, label: 'Variants & Options', sublabel: 'Sizes & Shades', required: false, icon: '🔀' },
    { id: 'delivery' as const, number: 4, label: 'Delivery & City Safety', sublabel: 'Shipping & Rules', required: true, icon: '🚚' },
    { id: 'banner' as const, number: 5, label: 'Hero Banner', sublabel: 'Desktop, Tab & Mobile', required: false, icon: '⭐' }
  ];

  isEditing = signal<boolean>(false);
  editingId = signal<string | null>(null);
  isSaving = signal<boolean>(false);

  // Uploaded media states
  uploadedImages = signal<string[]>([]);
  private pendingProductImageFiles = signal<Record<string, File>>({});
  private pendingBannerFiles = signal<Partial<Record<'desktop' | 'tablet' | 'mobile', File>>>({});
  private pendingVariantImageFiles = signal<Record<string, { file: File; previewUrl: string }[]>>({});
  uploadedVideo = signal<string | null>(null);

  // Custom input toggles
  isCustomBrand = signal<boolean>(false);
  isCustomCategory = signal<boolean>(false);
  isCustomSubCategory = signal<boolean>(false);

  // Variant mode
  enableVariants = signal<boolean>(false);
  variantsMode = signal<'short' | 'full'>('short');
  variantsList = signal<ProductVariant[]>([]);

  // Category Picture State
  selectedCategoryPic = signal<string | null>(null);

  // Hero Banner Customization (Optional - Desktop 16:9, Tablet 16:10, Mobile 4:5)
  bannerImage = signal<string | null>(null);
  bannerDesktopImage = signal<string | null>(null);
  desktopBannerFileName = signal<string | null>(null);
  desktopBannerRatioWarning = signal<string | null>(null);

  bannerTabletImage = signal<string | null>(null);
  tabletBannerFileName = signal<string | null>(null);
  tabletBannerRatioWarning = signal<string | null>(null);

  bannerMobileImage = signal<string | null>(null);
  mobileBannerFileName = signal<string | null>(null);
  mobileBannerRatioWarning = signal<string | null>(null);

  luxuryBannerPresets = [
    {
      title: 'Dark Horology Masterpiece (16:9)',
      url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1600&q=80'
    },
    {
      title: 'Midnight Haute Parfumerie (16:9)',
      url: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=1600&q=80'
    },
    {
      title: 'Royal Diamonds & High Jewelry (16:9)',
      url: 'https://images.unsplash.com/photo-1611591475815-560411d33190?auto=format&fit=crop&w=1600&q=80'
    },
    {
      title: 'Handcrafted Heritage Leather (16:9)',
      url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1600&q=80'
    },
    {
      title: 'Atelier Artisan Workshop (16:9)',
      url: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1600&q=80'
    },
    {
      title: 'Minimalist Architectural Studio (16:9)',
      url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=80'
    }
  ];

  bannerPreviewViewport = signal<'desktop' | 'tablet' | 'mobile'>('desktop');

  effectiveBannerImage = computed(() => {
    return this.bannerDesktopImage() || this.bannerImage() || 
      (this.uploadedImages().length > 0 ? this.uploadedImages()[0] : 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1600&q=80');
  });

  effectiveTabletBannerImage = computed(() => {
    return this.bannerTabletImage() || this.effectiveBannerImage();
  });

  effectiveMobileBannerImage = computed(() => {
    return this.bannerMobileImage() || this.effectiveTabletBannerImage();
  });

  // Major Pakistani Cities for quick fraud protection selection
  majorPakistanCities = [
    'Karachi',
    'Lahore',
    'Islamabad',
    'Rawalpindi',
    'Faisalabad',
    'Multan',
    'Peshawar',
    'Sialkot',
    'Quetta',
    'Gujranwala',
    'Hyderabad',
    'Sukkur',
    'Bahawalpur'
  ];

  // Specific Cities Allowed for this product (when restricted for anti-fraud)
  allowedCities = signal<string[]>([]);

  // Form Group
  productForm = new FormGroup({
    // Tab 1: Identity (Required)
    name: new FormControl('', [Validators.required, Validators.minLength(2)]),
    subtitle: new FormControl('', [Validators.required]),
    brandSelect: new FormControl('Maison Noir'),
    customBrand: new FormControl(''),
    categorySelect: new FormControl('watches'),
    customCategory: new FormControl(''),
    categoryDescription: new FormControl(''),
    subCategorySelect: new FormControl('Chronographs'),
    customSubCategory: new FormControl(''),
    subCategoryDescription: new FormControl(''),
    showOnHome: new FormControl<boolean>(true), // Feature this product on Main Page
    showInCarousel: new FormControl<boolean>(false), // Show this product in the homepage featured carousel
    luxuryTier: new FormControl<LuxuryTier>('Ultra Luxury'),
    description: new FormControl(''),
    sku: new FormControl(''),

    // Tab 2: Pricing & Costs (Required)
    originalPrice: new FormControl<number>(10000, [Validators.required, Validators.min(100)]),
    costPrice: new FormControl<number>(6000, [Validators.min(0)]),
    sellingPrice: new FormControl<number>(8500, [Validators.required, Validators.min(100)]),
    discountType: new FormControl<'percentage' | 'fixed'>('percentage'),
    discountValue: new FormControl<number>(15),
    advancePaymentRequired: new FormControl<boolean>(false),
    advancePaymentType: new FormControl<'percentage' | 'fixed'>('percentage'),
    advancePaymentValue: new FormControl<number | null>(20, [Validators.min(0.01)]),
    advancePaymentAmount: new FormControl<number | null>(null, [Validators.min(0.01)]),
    stock: new FormControl<number>(10, [Validators.required, Validators.min(0)]),

    // Tab 4: Delivery & City Fraud Prevention (Required)
    deliveryDays: new FormControl<number>(3, [Validators.min(1)]),
    deliveryTimelineNote: new FormControl(''),
    deliveryCharges: new FormControl<number | null>(null, [Validators.min(0)]),
    deliveryAdvanceRequired: new FormControl<boolean>(false),
    deliveryAdvanceType: new FormControl<'percentage' | 'fixed'>('percentage'),
    deliveryAdvanceValue: new FormControl<number | null>(null, [Validators.min(0.01)]),
    urgentDeliveryAdvanceRequired: new FormControl<boolean>(false),
    urgentDeliveryAdvanceType: new FormControl<'percentage' | 'fixed'>('percentage'),
    urgentDeliveryAdvanceValue: new FormControl<number | null>(null, [Validators.min(0.01)]),
    expiryOption: new FormControl<'none' | '24h' | '3d' | '7d' | '15d' | '30d' | 'custom_days' | 'custom_date' | string>('none'),
    customExpiryDays: new FormControl<number>(15, [Validators.min(1)]),
    customExpiryDate: new FormControl(''),

    // City Restriction / Anti-Fraud Mode
    cityRestrictionMode: new FormControl<'all' | 'restricted'>('all'),
    customCityInput: new FormControl(''),

    // Tab 5: Homepage Hero Banner Customization (Optional - 3 Independent Ratios)
    showOnBanner: new FormControl<boolean>(false),
    bannerEyebrow: new FormControl(''),
    bannerTitle: new FormControl(''),
    bannerSubtitle: new FormControl(''),
    bannerBadge: new FormControl(''),
    bannerImage: new FormControl(''),
    bannerDesktopImage: new FormControl(''),
    bannerTabletImage: new FormControl(''),
    bannerMobileImage: new FormControl('')
  });

  // Dynamic available categories including previously added custom ones
  availableCategories = computed(() => {
    const map = new Map<string, string>();
    this.store.categories().filter(c => c.id !== 'all').forEach(c => map.set(c.id, c.name));
    this.store.adminProductFilterOptions().categories.forEach(category => {
      if (category && category !== 'all' && !map.has(category)) {
        map.set(category, category.charAt(0).toUpperCase() + category.slice(1));
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  });

  // Dynamic available sub-categories including previously added custom ones
  availableSubCategories = computed(() => {
    const defaults = [
      'Chronographs',
      'Automatic Movement',
      'Tourbillon',
      'Extrait de Parfum',
      'Oud & Amber',
      'Bracelets',
      'Diamond Solitaire',
      'Cashmere Coats',
      'Studio Monitors'
    ];
    const set = new Set<string>(defaults);
    this.store.adminProductFilterOptions().subCategories.forEach(subCategory => {
      if (subCategory && subCategory.trim()) set.add(subCategory.trim());
    });
    return Array.from(set);
  });

  effectiveSubCategory = computed(() => {
    const val = this.productForm.value;
    return (this.isCustomSubCategory() && val.customSubCategory?.trim())
      ? val.customSubCategory.trim()
      : (val.subCategorySelect || 'Chronographs');
  });

  effectiveCategory = computed(() => {
    const val = this.productForm.value;
    return (this.isCustomCategory() && val.customCategory?.trim())
      ? val.customCategory.trim()
      : (val.categorySelect || 'watches');
  });

  effectiveBrand = computed(() => {
    const val = this.productForm.value;
    return (this.isCustomBrand() && val.customBrand?.trim())
      ? val.customBrand.trim()
      : (val.brandSelect || 'Maison Noir');
  });

  /** Asks the backend for the next globally unique product SKU. */
  async generateSkuValue(): Promise<void> {
    if (this.generatingSku()) return;
    this.generatingSku.set(true);
    this.skuCopied.set(false);
    try {
      const response = await this.api.generateSku({
        category: this.effectiveCategory(),
        brand: this.effectiveBrand(),
        productName: this.productForm.controls.name.value || ''
      });
      if (!response?.sku) throw new Error('The server did not return a SKU.');
      this.productForm.controls.sku.setValue(response.sku);
      this.store.addNotification('SKU Generated', `${response.sku} is globally unique. You can still edit it before saving.`);
    } catch (error) {
      this.store.addNotification('SKU Generation Failed', this.skuErrorMessage(error));
    } finally {
      this.generatingSku.set(false);
    }
  }

  async copySkuValue(): Promise<void> {
    const sku = (this.productForm.controls.sku.value || '').trim();
    if (!sku) return;
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(sku);
      this.skuCopied.set(true);
      setTimeout(() => this.skuCopied.set(false), 2000);
    } catch {
      this.store.addNotification('Copy Failed', 'Select the SKU text and copy it manually.');
    }
  }

  private skuErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
      const requestError = error as { message?: unknown; error?: { message?: unknown } };
      if (typeof requestError.error?.message === 'string') return requestError.error.message;
      if (typeof requestError.message === 'string') return requestError.message;
    }
    return 'A SKU could not be generated. Check the backend connection and try again.';
  }

  onCategorySelectChange(cat: string) {
    if (cat === '__custom__') {
      this.isCustomCategory.set(true);
      this.productForm.controls.customCategory.setValue('');
      this.productForm.controls.categoryDescription.setValue('');
      return;
    }
    if (!this.isCustomCategory() && cat) {
      const desc = this.store.getCategoryDescription(cat);
      this.productForm.controls.categoryDescription.setValue(desc);
      const pic = this.store.getCategoryImage(cat);
      if (pic) {
        this.selectedCategoryPic.set(pic);
      }
    }
  }

  onSubCategorySelectChange(sub: string) {
    if (sub === '__custom__') {
      this.isCustomSubCategory.set(true);
      this.productForm.controls.customSubCategory.setValue('');
      this.productForm.controls.subCategoryDescription.setValue('');
      return;
    }
    if (!this.isCustomSubCategory() && sub) {
      const desc = this.store.getSubCategoryDescription(sub);
      this.productForm.controls.subCategoryDescription.setValue(desc);
    }
  }

  toggleCustomCategory() {
    const next = !this.isCustomCategory();
    this.isCustomCategory.set(next);
    if (next) {
      this.productForm.controls.customCategory.setValue('');
      this.productForm.controls.categoryDescription.setValue('');
    } else {
      const cat = this.productForm.controls.categorySelect.value || 'watches';
      this.productForm.controls.categoryDescription.setValue(this.store.getCategoryDescription(cat));
    }
  }

  toggleCustomSubCategory() {
    const next = !this.isCustomSubCategory();
    this.isCustomSubCategory.set(next);
    if (next) {
      this.productForm.controls.customSubCategory.setValue('');
      this.productForm.controls.subCategoryDescription.setValue('');
    } else {
      const sub = this.productForm.controls.subCategorySelect.value || 'Chronographs';
      this.productForm.controls.subCategoryDescription.setValue(this.store.getSubCategoryDescription(sub));
    }
  }

  ngOnInit() {
    this.initModalState();
  }

  private initModalState() {
    // Scroll lock background screen when modal is open
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }

    const initTab = this.store.productModalInitialTab();
    if (initTab === 'banner') {
      this.activeTab.set('identity');
    } else {
      this.activeTab.set(initTab);
    }

    const prod = this.store.editingProduct();
    if (prod) {
      this.isEditing.set(true);
      this.editingId.set(prod.id);
      this.uploadedImages.set(prod.images || []);
      this.clearPendingMedia();
      this.uploadedVideo.set(prod.videoUrl || null);
      this.enableVariants.set(!!prod.variants && prod.variants.length > 0);
      this.variantsMode.set(prod.variantsMode === 'full' ? 'full' : 'short');
      this.variantsList.set(prod.variants || []);
      this.selectedCategoryPic.set(this.store.categoryImages()[prod.category] || null);

      // Populate city restriction
      const isRestricted = prod.cityRestrictionMode === 'restricted';
      this.allowedCities.set(prod.allowedCities || []);

      const effectiveCat = prod.category || 'watches';
      const effectiveSub = prod.subCategory || 'Chronographs';
      const isCustomC = !this.store.categories().some(c => c.id === effectiveCat);
      this.isCustomCategory.set(isCustomC);
      this.isCustomSubCategory.set(false);

      this.productForm.patchValue({
        name: prod.name,
        subtitle: prod.subtitle,
        brandSelect: prod.brand || 'Maison Noir',
        customBrand: '',
        categorySelect: prod.category || 'watches',
        customCategory: isCustomC ? prod.category : '',
        categoryDescription: prod.categoryDescription || this.store.getCategoryDescription(effectiveCat),
        subCategorySelect: prod.subCategory || 'Chronographs',
        customSubCategory: '',
        subCategoryDescription: prod.subCategoryDescription || this.store.getSubCategoryDescription(effectiveSub),
        showOnHome: prod.showOnHome === true || (prod.showOnHome !== false && (prod.featured || prod.isFeatured)),
        showInCarousel: prod.showInCarousel === true,
        luxuryTier: prod.luxuryTier || 'Ultra Luxury',
        originalPrice: prod.originalPrice || prod.price,
        costPrice: prod.costPrice || Math.round(prod.price * 0.65),
        sellingPrice: prod.price,
        discountType: prod.discountType || 'percentage',
        discountValue: prod.discountValue || 0,
        advancePaymentRequired: !!prod.advancePaymentRequired,
        advancePaymentType: prod.advancePaymentType || 'percentage',
        advancePaymentValue: prod.advancePaymentValue ?? (prod.advancePaymentType === 'percentage' ? (prod.advancePaymentPercent ?? 20) : (prod.advancePaymentAmount ?? 1000)),
        advancePaymentAmount: prod.advancePaymentAmount ?? null,
        stock: prod.stock,
        description: prod.description,
        sku: prod.sku,
        deliveryDays: prod.deliveryDays || 3,
        deliveryTimelineNote: prod.deliveryTimelineNote || '',
        deliveryCharges: prod.deliveryCharges ?? null,
        deliveryAdvanceRequired: !!prod.deliveryAdvanceRequired,
        deliveryAdvanceType: prod.deliveryAdvanceType || 'percentage',
        deliveryAdvanceValue: prod.deliveryAdvanceValue ?? null,
        urgentDeliveryAdvanceRequired: !!prod.urgentDeliveryAdvanceRequired,
        urgentDeliveryAdvanceType: prod.urgentDeliveryAdvanceType || 'percentage',
        urgentDeliveryAdvanceValue: prod.urgentDeliveryAdvanceValue ?? null,
        expiryOption: prod.expiresAt ? 'custom_date' : 'none',
        customExpiryDays: 15,
        customExpiryDate: prod.expiresAt ? prod.expiresAt.substring(0, 16) : '',
        cityRestrictionMode: isRestricted ? 'restricted' : 'all',
        customCityInput: '',
        showOnBanner: prod.showOnBanner || false,
        bannerEyebrow: prod.bannerEyebrow || '',
        bannerTitle: prod.bannerTitle || '',
        bannerSubtitle: prod.bannerSubtitle || '',
        bannerBadge: prod.bannerBadge || '',
        bannerImage: prod.bannerImage || '',
        bannerDesktopImage: prod.bannerDesktopImage || prod.bannerImage || '',
        bannerTabletImage: prod.bannerTabletImage || prod.bannerImage || '',
        bannerMobileImage: prod.bannerMobileImage || prod.bannerImage || ''
      });
      this.bannerImage.set(prod.bannerImage || null);
      this.bannerDesktopImage.set(prod.bannerDesktopImage || prod.bannerImage || null);
      this.bannerTabletImage.set(prod.bannerTabletImage || prod.bannerImage || null);
      this.bannerMobileImage.set(prod.bannerMobileImage || prod.bannerImage || null);
      this.desktopBannerFileName.set(null);
      this.desktopBannerRatioWarning.set(null);
      this.tabletBannerFileName.set(null);
      this.tabletBannerRatioWarning.set(null);
      this.mobileBannerFileName.set(null);
      this.mobileBannerRatioWarning.set(null);
    } else {
      this.isEditing.set(false);
      this.editingId.set(null);
      this.uploadedImages.set([]);
      this.clearPendingMedia();
      this.uploadedVideo.set(null);
      this.enableVariants.set(false);
      this.variantsList.set([]);
      this.selectedCategoryPic.set(null);
      this.bannerImage.set(null);
      this.bannerDesktopImage.set(null);
      this.bannerTabletImage.set(null);
      this.bannerMobileImage.set(null);
      this.desktopBannerFileName.set(null);
      this.desktopBannerRatioWarning.set(null);
      this.tabletBannerFileName.set(null);
      this.tabletBannerRatioWarning.set(null);
      this.mobileBannerFileName.set(null);
      this.mobileBannerRatioWarning.set(null);
      this.allowedCities.set([]);
      this.isCustomBrand.set(false);
      this.isCustomCategory.set(false);
      this.isCustomSubCategory.set(false);

      this.productForm.reset({
        name: '',
        subtitle: '',
        brandSelect: 'Maison Noir',
        customBrand: '',
        categorySelect: 'watches',
        customCategory: '',
        categoryDescription: this.store.getCategoryDescription('watches'),
        subCategorySelect: 'Chronographs',
        customSubCategory: '',
        subCategoryDescription: this.store.getSubCategoryDescription('Chronographs'),
        showOnHome: true,
        showInCarousel: false,
        luxuryTier: 'Ultra Luxury',
        originalPrice: 10000,
        costPrice: 6000,
        sellingPrice: 8500,
        discountType: 'percentage',
        discountValue: 15,
        advancePaymentRequired: false,
        advancePaymentType: 'percentage',
        advancePaymentValue: 20,
        advancePaymentAmount: null,
        stock: 10,
        description: '',
        sku: '',
        deliveryDays: 3,
        deliveryTimelineNote: '',
        deliveryCharges: null,
        deliveryAdvanceRequired: false,
        deliveryAdvanceType: 'percentage',
        deliveryAdvanceValue: null,
        urgentDeliveryAdvanceRequired: false,
        urgentDeliveryAdvanceType: 'percentage',
        urgentDeliveryAdvanceValue: null,
        expiryOption: 'none',
        customExpiryDays: 15,
        customExpiryDate: '',
        cityRestrictionMode: 'all',
        customCityInput: '',
        showOnBanner: false,
        bannerEyebrow: '',
        bannerTitle: '',
        bannerSubtitle: '',
        bannerBadge: '',
        bannerImage: '',
        bannerDesktopImage: '',
        bannerTabletImage: '',
        bannerMobileImage: ''
      });
    }
  }

  // Tab Navigation
  setTab(tab: ProductModalTab) {
    this.activeTab.set(tab);
  }

  nextTab() {
    const tabOrder: ProductModalTab[] = ['identity', 'pricing', 'variants', 'delivery', 'banner'];
    const currIdx = tabOrder.indexOf(this.activeTab());
    if (currIdx < tabOrder.length - 1) {
      this.activeTab.set(tabOrder[currIdx + 1]);
    }
  }

  prevTab() {
    const tabOrder: ProductModalTab[] = ['identity', 'pricing', 'variants', 'delivery', 'banner'];
    const currIdx = tabOrder.indexOf(this.activeTab());
    if (currIdx > 0) {
      this.activeTab.set(tabOrder[currIdx - 1]);
    }
  }

  // City Restriction Helpers
  isCityAllowed(city: string): boolean {
    return this.allowedCities().some(c => c.toLowerCase() === city.toLowerCase());
  }

  toggleAllowedCity(city: string) {
    if (this.isCityAllowed(city)) {
      this.removeAllowedCity(city);
    } else {
      this.addAllowedCity(city);
    }
  }

  addAllowedCity(city: string) {
    const clean = city.trim();
    if (!clean) return;
    if (!this.isCityAllowed(clean)) {
      this.allowedCities.update(cities => [...cities, clean]);
    }
  }

  removeAllowedCity(city: string) {
    const clean = city.trim().toLowerCase();
    this.allowedCities.update(cities => cities.filter(c => c.toLowerCase() !== clean));
  }

  addCustomCityFromInput() {
    const input = this.productForm.controls.customCityInput.value?.trim();
    if (input) {
      this.addAllowedCity(input);
      this.productForm.controls.customCityInput.setValue('');
    }
  }

  // Tab Validation Checkers
  isIdentityValid(): boolean {
    const n = this.productForm.controls.name.value;
    const s = this.productForm.controls.subtitle.value;
    return !!(n && n.trim().length >= 2 && s && s.trim().length >= 2);
  }

  isPricingValid(): boolean {
    const sp = this.productForm.controls.sellingPrice.value;
    const op = this.productForm.controls.originalPrice.value;
    const st = this.productForm.controls.stock.value;
    return !!(sp && sp > 0 && op && op > 0 && st !== null && st !== undefined && st >= 0);
  }

  isDeliveryValid(): boolean {
    const days = Number(this.productForm.controls.deliveryDays.value);
    return !!(days && days >= 1);
  }

  setCustomDeliveryDays(days: number) {
    const validDays = Math.max(1, Math.round(days));
    this.productForm.controls.deliveryDays.setValue(validDays);
  }

  incrementDeliveryDays(delta: number) {
    const current = Number(this.productForm.controls.deliveryDays.value) || 3;
    const next = Math.max(1, current + delta);
    this.productForm.controls.deliveryDays.setValue(next);
  }

  // Price & Discount Calculation
  onOriginalPriceChange() {
    this.calculateSellingPriceFromDiscount();
  }

  onDiscountChange() {
    this.calculateSellingPriceFromDiscount();
  }

  calculateSellingPriceFromDiscount() {
    const op = Number(this.productForm.controls.originalPrice.value) || 0;
    const type = this.productForm.controls.discountType.value || 'percentage';
    const val = Number(this.productForm.controls.discountValue.value) || 0;

    if (op <= 0) return;

    let sp = op;
    if (type === 'percentage') {
      const deduction = (op * Math.min(100, Math.max(0, val))) / 100;
      sp = Math.max(0, Math.round(op - deduction));
    } else {
      sp = Math.max(0, Math.round(op - val));
    }

    this.productForm.controls.sellingPrice.setValue(sp, { emitEvent: false });
  }

  getCalculatedAdvancePKR(): number {
    const val = this.productForm.value;
    const price = Number(val.sellingPrice) || 0;
    const advType = val.advancePaymentType || 'percentage';
    const advVal = Number(val.advancePaymentValue) || 0;
    if (advVal <= 0 || price <= 0) return 0;
    if (advType === 'percentage') {
      return Math.round(price * (Math.min(advVal, 100) / 100));
    }
    return Math.min(advVal, price);
  }

  onAdvanceTypeChange() {
    const currentVal = Number(this.productForm.controls.advancePaymentValue.value);
    const type = this.productForm.controls.advancePaymentType.value;
    const sp = Number(this.productForm.controls.sellingPrice.value) || 1000;
    if (type === 'percentage') {
      if (!currentVal || currentVal > 100) {
        this.productForm.controls.advancePaymentValue.setValue(20);
      }
    } else {
      if (!currentVal || currentVal <= 100) {
        this.productForm.controls.advancePaymentValue.setValue(Math.round(sp * 0.2));
      }
    }
  }

  // Handle Category Picture Upload
  onCategoryFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        this.selectedCategoryPic.set(result);
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  // Handle Hero Banner Image Upload & Presets (3 Independent Formats)
  private processBannerFile(
    file: File,
    targetRatio: number,
    ratioLabel: string,
    onSuccess: (dataUrl: string, name: string, warning: string | null) => void
  ) {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      this.store.addNotification('Invalid File Type', 'Upload a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.store.addNotification('File Too Large', 'Image exceeds 10MB limit.');
      return;
    }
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
            warning = `Notice: Uploaded aspect ratio is ${(img.naturalWidth / img.naturalHeight).toFixed(2)}:1 (${img.naturalWidth}×${img.naturalHeight}px). Recommended is ${ratioLabel}.`;
          }
          onSuccess(dataUrl, file.name, warning);
        };
        img.onerror = () => onSuccess(dataUrl, file.name, null);
        img.src = dataUrl;
      } else {
        onSuccess(dataUrl, file.name, null);
      }
    };
    reader.readAsDataURL(file);
  }

  onDesktopBannerSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    this.processBannerFile(file, 16 / 9, '16:9 (1920 × 1080 px)', (dataUrl, name, warning) => {
      this.pendingBannerFiles.update(files => ({ ...files, desktop: file }));
      this.bannerDesktopImage.set(dataUrl);
      this.desktopBannerFileName.set(name);
      this.desktopBannerRatioWarning.set(warning);
      this.productForm.controls.bannerDesktopImage.setValue(dataUrl);
      if (!this.bannerImage()) {
        this.bannerImage.set(dataUrl);
        this.productForm.controls.bannerImage.setValue(dataUrl);
      }
    });
    input.value = '';
  }

  onTabletBannerSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    this.processBannerFile(file, 16 / 10, '16:10 (1600 × 1000 px)', (dataUrl, name, warning) => {
      this.pendingBannerFiles.update(files => ({ ...files, tablet: file }));
      this.bannerTabletImage.set(dataUrl);
      this.tabletBannerFileName.set(name);
      this.tabletBannerRatioWarning.set(warning);
      this.productForm.controls.bannerTabletImage.setValue(dataUrl);
    });
    input.value = '';
  }

  onMobileBannerSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    this.processBannerFile(file, 4 / 5, '4:5 (1080 × 1350 px)', (dataUrl, name, warning) => {
      this.pendingBannerFiles.update(files => ({ ...files, mobile: file }));
      this.bannerMobileImage.set(dataUrl);
      this.mobileBannerFileName.set(name);
      this.mobileBannerRatioWarning.set(warning);
      this.productForm.controls.bannerMobileImage.setValue(dataUrl);
    });
    input.value = '';
  }

  removeDesktopBanner() {
    this.pendingBannerFiles.update(({ desktop, ...files }) => files);
    this.bannerDesktopImage.set(null);
    this.desktopBannerFileName.set(null);
    this.desktopBannerRatioWarning.set(null);
    this.productForm.controls.bannerDesktopImage.setValue('');
  }

  removeTabletBanner() {
    this.pendingBannerFiles.update(({ tablet, ...files }) => files);
    this.bannerTabletImage.set(null);
    this.tabletBannerFileName.set(null);
    this.tabletBannerRatioWarning.set(null);
    this.productForm.controls.bannerTabletImage.setValue('');
  }

  removeMobileBanner() {
    this.pendingBannerFiles.update(({ mobile, ...files }) => files);
    this.bannerMobileImage.set(null);
    this.mobileBannerFileName.set(null);
    this.mobileBannerRatioWarning.set(null);
    this.productForm.controls.bannerMobileImage.setValue('');
  }

  // Legacy fallback aliases
  onBannerImageSelected(event: Event) {
    this.onDesktopBannerSelected(event);
  }

  removeBannerImage() {
    this.removeDesktopBanner();
    this.removeTabletBanner();
    this.removeMobileBanner();
    this.bannerImage.set(null);
    this.productForm.controls.bannerImage.setValue('');
  }

  setPresetBannerImage(url: string) {
    this.pendingBannerFiles.update(({ desktop, ...files }) => files);
    this.bannerDesktopImage.set(url);
    this.bannerImage.set(url);
    this.productForm.controls.bannerDesktopImage.setValue(url);
    this.productForm.controls.bannerImage.setValue(url);
  }

  // Handle Standard Product Images
  onImagesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    // Selecting the same photo again must not queue a second upload of it.
    const existingKeys = new Set(
      Object.values(this.pendingProductImageFiles()).map(file => `${file.name}:${file.size}:${file.lastModified}`)
    );
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        this.store.addNotification('Invalid Product Image', 'Choose a supported image file no larger than 10 MB.');
        continue;
      }
      const fileKey = `${file.name}:${file.size}:${file.lastModified}`;
      if (existingKeys.has(fileKey)) continue;
      existingKeys.add(fileKey);
      const previewUrl = URL.createObjectURL(file);
      this.pendingProductImageFiles.update(current => ({ ...current, [previewUrl]: file }));
      this.uploadedImages.update(current => [...current, previewUrl]);
    }

    input.value = '';
  }

  removeImage(index: number) {
    const image = this.uploadedImages()[index];
    if (image?.startsWith('blob:')) {
      URL.revokeObjectURL(image);
      this.pendingProductImageFiles.update(({ [image]: _removed, ...files }) => files);
    }
    this.uploadedImages.update(prev => prev.filter((_, idx) => idx !== index));
  }

  private clearPendingMedia() {
    for (const previewUrl of Object.keys(this.pendingProductImageFiles())) {
      URL.revokeObjectURL(previewUrl);
    }
    this.pendingProductImageFiles.set({});
    this.pendingBannerFiles.set({});
    for (const images of Object.values(this.pendingVariantImageFiles())) {
      for (const image of images) URL.revokeObjectURL(image.previewUrl);
    }
    this.pendingVariantImageFiles.set({});
  }

  // Handle Video File Upload
  onVideoSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        this.uploadedVideo.set(result);
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  removeVideo() {
    this.uploadedVideo.set(null);
  }

  // Live Auto-Expiry preview text
  expiryPreviewText = computed(() => {
    const opt = this.productForm.controls.expiryOption.value;
    const now = Date.now();
    if (!opt || opt === 'none') {
      return 'Evergreen Product — This product will remain permanently active in the store until manually removed.';
    }
    let targetTime: number | null = null;
    let label = '';
    if (opt === '24h') {
      targetTime = now + 24 * 3600 * 1000;
      label = 'in 24 Hours';
    } else if (opt === '3d') {
      targetTime = now + 3 * 24 * 3600 * 1000;
      label = 'in 3 Days';
    } else if (opt === '7d') {
      targetTime = now + 7 * 24 * 3600 * 1000;
      label = 'in 7 Days (1 Week)';
    } else if (opt === '15d') {
      targetTime = now + 15 * 24 * 3600 * 1000;
      label = 'in 15 Days (Auto-remove after 2 weeks)';
    } else if (opt === '30d') {
      targetTime = now + 30 * 24 * 3600 * 1000;
      label = 'in 30 Days (1 Month)';
    } else if (opt === 'custom_days') {
      const d = Number(this.productForm.controls.customExpiryDays.value) || 15;
      targetTime = now + d * 24 * 3600 * 1000;
      label = `in ${d} Days`;
    } else if (opt === 'custom_date' || opt === 'custom') {
      const str = this.productForm.controls.customExpiryDate.value;
      if (str) {
        targetTime = new Date(str).getTime();
        const diffDays = Math.max(1, Math.round((targetTime - now) / (24 * 3600 * 1000)));
        label = `in approx ${diffDays} Days`;
      }
    }

    if (targetTime) {
      const d = new Date(targetTime);
      return `⏰ Automatic Expiration: Product will be automatically removed from the public shop on ${d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })} at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${label}).`;
    }
    return '';
  });

  expiryPreview = computed(() => this.expiryPreviewText());

  // Variant Helpers
  addVariant() {
    const sp = this.productForm.controls.sellingPrice.value || 1000;
    const cp = this.productForm.controls.costPrice.value || Math.round(sp * 0.65);
    const op = this.productForm.controls.originalPrice.value || sp;
    const days = Number(this.productForm.controls.deliveryDays.value) || 3;
    // Left blank on purpose: the backend generates a globally unique variant SKU
    // from the parent product SKU, so two products can never collide.
    const newVar: ProductVariant = {
      id: `var-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: `Edition ${this.variantsList().length + 1}`,
      subtitle: '',
      sku: '',
      price: sp,
      costPrice: cp,
      originalPrice: op,
      discountType: 'percentage',
      discountValue: 0,
      stock: 5,
      color: '',
      size: '',
      image: this.uploadedImages().length > 0 ? this.uploadedImages()[0] : '',
      images: this.uploadedImages().length > 0 ? [...this.uploadedImages()] : [],
      videoUrl: this.uploadedVideo() || '',
      description: '',
      deliveryDays: days,
      standaloneInCatalog: true,
      badge: 'Full Edition'
    };
    this.variantsList.update(list => [...list, newVar]);
  }

  removeVariant(index: number) {
    const variant = this.variantsList()[index];
    if (variant) {
      const current = this.pendingVariantImageFiles();
      for (const image of current[variant.id] || []) URL.revokeObjectURL(image.previewUrl);
      this.pendingVariantImageFiles.update(({ [variant.id]: _removed, ...files }) => files);
    }
    this.variantsList.update(list => list.filter((_, idx) => idx !== index));
  }

  updateVariantField(index: number, field: keyof ProductVariant, value: any) {
    this.variantsList.update(list => {
      const copy = [...list];
      if (copy[index]) {
        copy[index] = { ...copy[index], [field]: value };
      }
      return copy;
    });
  }

  onVariantOriginalPriceChange(index: number) {
    this.recalculateVariantPrice(index);
  }

  onVariantDiscountChange(index: number) {
    this.recalculateVariantPrice(index);
  }

  recalculateVariantPrice(index: number) {
    this.variantsList.update(list => {
      const copy = [...list];
      const v = copy[index];
      if (!v) return copy;
      const op = Number(v.originalPrice) || Number(v.price) || 0;
      const type = v.discountType || 'percentage';
      const val = Number(v.discountValue) || 0;
      let sp = op;
      if (type === 'percentage') {
        const deduction = (op * Math.min(100, Math.max(0, val))) / 100;
        sp = Math.max(0, Math.round(op - deduction));
      } else {
        sp = Math.max(0, Math.round(op - val));
      }
      copy[index] = { ...v, price: sp };
      return copy;
    });
  }

  onVariantImagesSelected(variantIndex: number, event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const files = Array.from(input.files);
    const variant = this.variantsList()[variantIndex];
    if (!variant) return;
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        this.store.addNotification('Invalid Variant Image', 'Choose JPEG, PNG, WebP, or GIF images no larger than 10 MB.');
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      this.variantsList.update(list => {
        const copy = [...list];
        const currentVariant = copy[variantIndex];
        if (currentVariant) {
          const currentImages = currentVariant.images || [];
          copy[variantIndex] = {
            ...currentVariant,
            images: [...currentImages, previewUrl],
            image: currentVariant.image || previewUrl
          };
        }
        return copy;
      });
      this.pendingVariantImageFiles.update(current => ({
        ...current,
        [variant.id]: [...(current[variant.id] || []), { file, previewUrl }]
      }));
    }
    input.value = '';
  }

  removeVariantImage(variantIndex: number, imageIndex: number) {
    const variant = this.variantsList()[variantIndex];
    const image = variant?.images?.[imageIndex];
    if (image?.startsWith('blob:')) {
      URL.revokeObjectURL(image);
      this.pendingVariantImageFiles.update(current => {
        const pending = current[variant!.id] || [];
        return {
          ...current,
          [variant!.id]: pending.filter(item => item.previewUrl !== image)
        };
      });
    }
    this.variantsList.update(list => {
      const copy = [...list];
      const v = copy[variantIndex];
      if (v && v.images) {
        const updatedImages = v.images.filter((_, idx) => idx !== imageIndex);
        copy[variantIndex] = {
          ...v,
          images: updatedImages,
          image: updatedImages[0] || (v.image === image ? '' : v.image || '')
        };
      }
      return copy;
    });
  }

  onVariantVideoSelected(variantIndex: number, event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        this.updateVariantField(variantIndex, 'videoUrl', result);
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  removeVariantVideo(variantIndex: number) {
    this.updateVariantField(variantIndex, 'videoUrl', '');
  }

  // Main Save Product Method
  async saveProduct() {
    // A double click / repeated form submit must only create or update once.
    if (this.isSaving()) return;
    if (!this.isIdentityValid()) {
      this.activeTab.set('identity');
      this.productForm.controls.name.markAsTouched();
      this.productForm.controls.subtitle.markAsTouched();
      this.store.addNotification('Required Tab 1 Incomplete', 'Please provide a valid Product Name and Editorial Subtitle.');
      return;
    }

    if (!this.isPricingValid()) {
      this.activeTab.set('pricing');
      this.productForm.controls.sellingPrice.markAsTouched();
      this.productForm.controls.originalPrice.markAsTouched();
      this.store.addNotification('Required Tab 2 Incomplete', 'Please provide valid Selling Price, Original Price, and Stock.');
      return;
    }

    if (!this.isDeliveryValid()) {
      this.activeTab.set('delivery');
      this.productForm.controls.deliveryDays.markAsTouched();
      this.store.addNotification('Required Tab 4 Incomplete', 'Please specify Courier Delivery Days.');
      return;
    }

    const val = this.productForm.value;
    if (val.advancePaymentRequired) {
      const advType = val.advancePaymentType || 'percentage';
      const advVal = Number(val.advancePaymentValue);
      if (!Number.isFinite(advVal) || advVal <= 0) {
        this.activeTab.set('pricing');
        this.productForm.controls.advancePaymentValue.markAsTouched();
        this.store.addNotification(
          'Advance Value Required',
          advType === 'percentage'
            ? 'Enter a valid advance percentage between 1% and 100%.'
            : 'Enter a positive fixed PKR amount for advance payment.'
        );
        return;
      }
      if (advType === 'percentage' && advVal > 100) {
        this.activeTab.set('pricing');
        this.productForm.controls.advancePaymentValue.markAsTouched();
        this.store.addNotification('Invalid Percentage', 'Advance payment percentage cannot exceed 100%.');
        return;
      }
    }

    // Delivery advances are separate from the product advance and need their own validation.
    const deliveryAdvanceChecks: Array<{
      enabled: boolean;
      type: 'percentage' | 'fixed';
      value: number | null;
      label: string;
      control: 'deliveryAdvanceValue' | 'urgentDeliveryAdvanceValue';
    }> = [
      {
        enabled: !!val.deliveryAdvanceRequired,
        type: (val.deliveryAdvanceType as 'percentage' | 'fixed') || 'percentage',
        value: val.deliveryAdvanceValue ?? null,
        label: 'Standard delivery advance',
        control: 'deliveryAdvanceValue'
      },
      {
        enabled: !!val.urgentDeliveryAdvanceRequired,
        type: (val.urgentDeliveryAdvanceType as 'percentage' | 'fixed') || 'percentage',
        value: val.urgentDeliveryAdvanceValue ?? null,
        label: 'Urgent delivery advance',
        control: 'urgentDeliveryAdvanceValue'
      }
    ];
    for (const check of deliveryAdvanceChecks) {
      if (!check.enabled) continue;
      const amount = Number(check.value);
      if (!Number.isFinite(amount) || amount <= 0) {
        this.activeTab.set('delivery');
        this.productForm.controls[check.control].markAsTouched();
        this.store.addNotification('Delivery Advance Required', `${check.label} needs a positive value.`);
        return;
      }
      if (check.type === 'percentage' && amount > 100) {
        this.activeTab.set('delivery');
        this.productForm.controls[check.control].markAsTouched();
        this.store.addNotification('Invalid Percentage', `${check.label} percentage cannot exceed 100%.`);
        return;
      }
    }

    const finalBrand = this.isCustomBrand() && val.customBrand?.trim()
      ? val.customBrand.trim()
      : (val.brandSelect || 'Maison Noir');

    const finalCategory = this.isCustomCategory() && val.customCategory?.trim()
      ? val.customCategory.trim()
      : (val.categorySelect || 'watches');

    const finalSubCategory = this.isCustomSubCategory() && val.customSubCategory?.trim()
      ? val.customSubCategory.trim()
      : (val.subCategorySelect || 'Chronographs');

    const images = this.uploadedImages().filter(image => !image.startsWith('blob:') && !image.startsWith('data:'));
    const bannerFiles = this.pendingBannerFiles();

    let expiresAt: string | undefined = undefined;
    const now = Date.now();
    if (val.expiryOption === '24h') {
      expiresAt = new Date(now + 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '3d') {
      expiresAt = new Date(now + 3 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '7d') {
      expiresAt = new Date(now + 7 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '15d') {
      expiresAt = new Date(now + 15 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '30d') {
      expiresAt = new Date(now + 30 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === 'custom_days') {
      const d = Number(val.customExpiryDays) || 15;
      expiresAt = new Date(now + d * 24 * 3600 * 1000).toISOString();
    } else if ((val.expiryOption === 'custom_date' || val.expiryOption === 'custom') && val.customExpiryDate) {
      expiresAt = new Date(val.customExpiryDate).toISOString();
    }

    const isRestricted = val.cityRestrictionMode === 'restricted';
    const cities = isRestricted ? this.allowedCities() : [];

    const catDesc = val.categoryDescription?.trim() || this.store.getCategoryDescription(finalCategory);
    const subCatDesc = val.subCategoryDescription?.trim() || this.store.getSubCategoryDescription(finalSubCategory);

    if (catDesc) {
      this.store.setCategoryDescription(finalCategory, catDesc);
    }
    if (subCatDesc) {
      this.store.setSubCategoryDescription(finalSubCategory, subCatDesc);
    }

    const payload: Partial<Product> & { name: string; price: number } = {
      name: val.name || 'New Luxury Item',
      subtitle: val.subtitle || val.name || '',
      brand: finalBrand,
      category: finalCategory,
      subCategory: finalSubCategory,
      categoryDescription: catDesc,
      subCategoryDescription: subCatDesc,
      showOnHome: !!val.showOnHome,
      featured: !!val.showOnHome,
      luxuryTier: val.luxuryTier || 'Ultra Luxury',
      originalPrice: Number(val.originalPrice) || Number(val.sellingPrice),
      costPrice: Number(val.costPrice) || Math.round(Number(val.sellingPrice) * 0.65),
      price: Number(val.sellingPrice) || 1000,
      discountType: val.discountType || 'percentage',
      discountValue: Number(val.discountValue) || 0,
      advancePaymentRequired: !!val.advancePaymentRequired,
      advancePaymentType: (val.advancePaymentType as 'percentage' | 'fixed') || 'percentage',
      advancePaymentValue: val.advancePaymentRequired ? Number(val.advancePaymentValue) : null,
      advancePaymentPercent: val.advancePaymentRequired && val.advancePaymentType === 'percentage'
        ? Math.round(Number(val.advancePaymentValue))
        : undefined,
      advancePaymentAmount: val.advancePaymentRequired
        ? (val.advancePaymentType === 'percentage'
            ? Math.round((Number(val.sellingPrice) || 0) * (Number(val.advancePaymentValue) / 100) * 100) / 100
            : Number(val.advancePaymentValue))
        : null,
      stock: Number(val.stock) ?? 10,
      // Empty is allowed: the backend generates a globally unique SKU on create.
      sku: (val.sku || '').trim(),
      description: val.description || 'Exclusive luxury item from U-KNOW CART Pakistan.',
      images,
      videoUrl: this.uploadedVideo() || undefined,
      deliveryDays: Number(val.deliveryDays) || 3,
      deliveryTimelineNote: val.deliveryTimelineNote || undefined,
      deliveryCharges: val.deliveryCharges !== null && val.deliveryCharges !== undefined && Number(val.deliveryCharges) > 0 ? Number(val.deliveryCharges) : null,
      showInCarousel: !!val.showInCarousel,
      deliveryAdvanceRequired: !!val.deliveryAdvanceRequired,
      deliveryAdvanceType: (val.deliveryAdvanceType as 'percentage' | 'fixed') || 'percentage',
      deliveryAdvanceValue: val.deliveryAdvanceRequired ? Number(val.deliveryAdvanceValue) : null,
      urgentDeliveryAdvanceRequired: !!val.urgentDeliveryAdvanceRequired,
      urgentDeliveryAdvanceType: (val.urgentDeliveryAdvanceType as 'percentage' | 'fixed') || 'percentage',
      urgentDeliveryAdvanceValue: val.urgentDeliveryAdvanceRequired ? Number(val.urgentDeliveryAdvanceValue) : null,
      cityRestrictionMode: isRestricted ? 'restricted' : 'all',
      allowedCities: cities,
      expiresAt,
      variantsMode: this.enableVariants() ? this.variantsMode() : 'none',
      variants: this.enableVariants() ? this.variantsList() : [],
      showOnBanner: !!val.showOnBanner,
      bannerImage: bannerFiles.desktop ? undefined : (this.bannerDesktopImage() || this.bannerImage() || val.bannerImage || undefined),
      bannerDesktopImage: bannerFiles.desktop ? undefined : (this.bannerDesktopImage() || val.bannerDesktopImage || this.bannerImage() || val.bannerImage || undefined),
      bannerTabletImage: bannerFiles.tablet ? undefined : (this.bannerTabletImage() || val.bannerTabletImage || this.bannerDesktopImage() || this.bannerImage() || val.bannerImage || undefined),
      bannerMobileImage: bannerFiles.mobile ? undefined : (this.bannerMobileImage() || val.bannerMobileImage || this.bannerTabletImage() || this.bannerDesktopImage() || this.bannerImage() || val.bannerImage || undefined),
      bannerTitle: val.bannerTitle || undefined,
      bannerSubtitle: val.bannerSubtitle || undefined,
      bannerEyebrow: val.bannerEyebrow || undefined,
      bannerBadge: val.bannerBadge || undefined
    };

    const media = {
      images: Object.values(this.pendingProductImageFiles()),
      banners: bannerFiles,
      variantImages: Object.fromEntries(
        Object.entries(this.pendingVariantImageFiles())
          .map(([variantId, images]) => [variantId, images.map(image => image.file)])
      )
    };
    this.isSaving.set(true);
    try {
      const saved = this.isEditing() && this.editingId()
        ? await this.store.updateProduct(this.editingId()!, payload, media)
        : await this.store.addProduct(payload, media);
      if (!saved) return;
      if (this.selectedCategoryPic()) {
        try {
          await this.store.setCategoryImage(finalCategory, this.selectedCategoryPic()!);
        } catch (error) {
          this.store.addNotification(
            'Category Image Update Failed',
            error instanceof Error ? error.message : 'The category image could not be saved.'
          );
        }
      }

      this.clearPendingMedia();
      this.store.closeProductModal();
    } finally {
      this.isSaving.set(false);
    }
  }

  ngOnDestroy() {
    this.clearPendingMedia();
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  }
}
