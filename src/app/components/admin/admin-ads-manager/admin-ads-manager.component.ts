import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormControl } from '@angular/forms';
import { AdsService } from '../../../services/ads.service';
import { StoreService } from '../../../services/store.service';
import { StoreAd, AdPlacement, AdTargetType, AdDeviceTarget, AdStatus, AdType, PricingModel, PaymentStatus, AD_PLACEMENT_LABELS } from '../../../models/ad.model';
import { Product } from '../../../models/product.model';

@Component({
  selector: 'app-admin-ads-manager',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './admin-ads-manager.component.html',
  styleUrl: './admin-ads-manager.component.css'
})
export class AdminAdsManagerComponent {
  adsService = inject(AdsService);
  store = inject(StoreService);
  private fb = inject(FormBuilder);

  constructor() {
    void this.adsService.loadLiveAds().catch(error => {
      this.store.addNotification(
        'Ads Unavailable',
        error instanceof Error ? error.message : 'Ad campaigns could not be loaded from the backend.'
      );
    });
  }

  // Active View Tab: 'admin_campaigns' | 'advertiser_portal' | 'analytics'
  currentView = signal<'admin_campaigns' | 'advertiser_portal' | 'analytics'>('admin_campaigns');

  // Filter state
  statusFilter = signal<'all' | AdStatus>('all');
  placementFilter = signal<string>('all');
  pricingFilter = signal<'all' | PricingModel>('all');
  searchQuery = signal<string>('');
  dateRangeFilter = signal<'7d' | '28d' | '3m' | 'all'>('28d');

  // Modal states
  isEditorOpen = signal<boolean>(false);
  editingAdId = signal<string | null>(null);

  // Rejection Dialog State
  isRejectDialogOpen = signal<boolean>(false);
  rejectingAdId = signal<string | null>(null);
  rejectReasonInput = signal<string>('');

  // Detailed Campaign Stats Modal
  selectedDetailAd = signal<StoreAd | null>(null);

  // Preview state
  previewAd = signal<StoreAd | null>(null);
  previewDevice = signal<'desktop' | 'mobile'>('desktop');

  placementLabels = AD_PLACEMENT_LABELS;
  allPlacements: AdPlacement[] = [
    'home_hero',
    'home_below_hero',
    'home_promo_section',
    'shop_top',
    'shop_sidebar',
    'shop_grid_row_2',
    'shop_grid_row_4',
    'shop_grid_row_6',
    'category_top',
    'brand_top',
    'search_results',
    'product_landing_top',
    'product_landing_middle',
    'product_landing_bottom',
    'in_feed_card',
    'cart_page',
    'checkout_page',
    'footer'
  ];

  adForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    advertiserName: ['Atelier Brand Partners', [Validators.required, Validators.maxLength(100)]],
    campaignName: ['', [Validators.required, Validators.maxLength(100)]],
    adType: ['banner' as AdType, [Validators.required]],
    headline: [''],
    title: ['', [Validators.required, Validators.maxLength(120)]],
    description: ['', [Validators.required, Validators.maxLength(250)]],
    businessLogo: [''],
    ctaText: ['Explore Now', [Validators.required, Validators.maxLength(40)]],
    image: ['', [Validators.required]],
    mobileImage: [''],
    videoUrl: [''],
    destinationUrl: ['/category/watches', [Validators.required]],
    badge: [''],
    status: ['active' as AdStatus, [Validators.required]],
    startDate: [new Date().toISOString().slice(0, 10), [Validators.required]],
    endDate: [''],
    startTime: ['00:00'],
    endTime: ['23:59'],
    timezone: ['Asia/Karachi'],
    priority: [80, [Validators.required, Validators.min(1), Validators.max(100)]],
    pricingModel: ['cpc' as PricingModel, [Validators.required]],
    budget: [25000, [Validators.required, Validators.min(0)]],
    dailyBudget: [1500, [Validators.min(0)]],
    cpmRate: [120],
    cpcRate: [25],
    maxImpressions: [100000],
    maxClicks: [2000],
    paymentStatus: ['paid' as PaymentStatus, [Validators.required]],
    targetType: ['product' as AdTargetType, [Validators.required]],
    targetProductId: [''],
    targetCategory: [''],
    targetBrand: [''],
    targetSubCategory: [''],
    customUrl: [''],
    deviceTarget: ['all' as AdDeviceTarget, [Validators.required]],
    cityTarget: ['all']
  });

  selectedPlacements = signal<AdPlacement[]>(['shop_top', 'in_feed_card']);

  // Performance metrics computed
  totalImpressions = computed(() => {
    return this.adsService.ads().reduce((sum, a) => sum + (a.impressions || 0), 0);
  });

  totalClicks = computed(() => {
    return this.adsService.ads().reduce((sum, a) => sum + (a.clicks || 0), 0);
  });

  averageCtr = computed(() => {
    const imps = this.totalImpressions();
    if (imps === 0) return 0;
    return +((this.totalClicks() / imps) * 100).toFixed(2);
  });

  activeAdsCount = computed(() => {
    return this.adsService.ads().filter(a => a.status === 'active').length;
  });

  pendingReviewCount = computed(() => {
    return this.adsService.ads().filter(a => a.status === 'pending_review').length;
  });

  totalSpending = computed(() => {
    return this.adsService.ads().reduce((sum, a) => sum + (a.spending || 0), 0);
  });

  totalRevenue = computed(() => {
    return this.adsService.ads().reduce((sum, a) => sum + (a.revenue || 0), 0);
  });

  filteredAds = computed(() => {
    const status = this.statusFilter();
    const placement = this.placementFilter();
    const pricing = this.pricingFilter();
    const query = this.searchQuery().toLowerCase().trim();

    return this.adsService.ads().filter(ad => {
      if (status !== 'all' && ad.status !== status) return false;
      if (placement !== 'all' && !ad.placements.includes(placement as AdPlacement)) return false;
      if (pricing !== 'all' && ad.pricingModel !== pricing) return false;
      if (query) {
        const matchName = ad.name.toLowerCase().includes(query);
        const matchTitle = ad.title.toLowerCase().includes(query);
        const matchCampaign = ad.campaignName.toLowerCase().includes(query);
        const matchAdv = (ad.advertiserName || '').toLowerCase().includes(query);
        if (!matchName && !matchTitle && !matchCampaign && !matchAdv) return false;
      }
      return true;
    });
  });

  togglePlacement(p: AdPlacement) {
    const current = this.selectedPlacements();
    if (current.includes(p)) {
      if (current.length > 1) {
        this.selectedPlacements.set(current.filter(x => x !== p));
      }
    } else {
      this.selectedPlacements.set([...current, p]);
    }
  }

  openCreateModal() {
    this.editingAdId.set(null);
    this.selectedPlacements.set(['shop_top', 'in_feed_card', 'home_below_hero']);
    this.adForm.reset({
      name: '',
      advertiserName: 'Atelier Luxury Partners',
      campaignName: 'Summer Haute Horology 2026',
      adType: 'banner',
      headline: 'Swiss Certified Complications',
      title: '',
      description: 'Handcrafted Complications with certified hallmarking and insured delivery.',
      businessLogo: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=200&auto=format&fit=crop',
      ctaText: 'Discover Collection',
      image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=1200&auto=format&fit=crop',
      mobileImage: '',
      videoUrl: '',
      destinationUrl: '/category/watches',
      badge: 'Certified Exclusive',
      status: 'active',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '',
      startTime: '00:00',
      endTime: '23:59',
      timezone: 'Asia/Karachi',
      priority: 85,
      pricingModel: 'cpc',
      budget: 25000,
      dailyBudget: 1500,
      cpmRate: 120,
      cpcRate: 25,
      maxImpressions: 50000,
      maxClicks: 2000,
      paymentStatus: 'paid',
      targetType: 'product',
      targetProductId: this.store.products()[0]?.id || '',
      targetCategory: '',
      targetBrand: '',
      targetSubCategory: '',
      customUrl: '',
      deviceTarget: 'all',
      cityTarget: 'all'
    });
    this.isEditorOpen.set(true);
  }

  openEditModal(ad: StoreAd) {
    this.editingAdId.set(ad.id);
    this.selectedPlacements.set(ad.placements || ['shop_top']);
    this.adForm.patchValue({
      name: ad.name,
      advertiserName: ad.advertiserName || 'Atelier Luxury Partners',
      campaignName: ad.campaignName,
      adType: ad.adType || 'banner',
      headline: ad.headline || '',
      title: ad.title,
      description: ad.description,
      businessLogo: ad.businessLogo || '',
      ctaText: ad.ctaText,
      image: ad.image,
      mobileImage: ad.mobileImage || '',
      videoUrl: ad.videoUrl || '',
      destinationUrl: ad.destinationUrl || ad.customUrl || '/shop',
      badge: ad.badge || '',
      status: ad.status,
      startDate: ad.startDate ? ad.startDate.slice(0, 10) : '',
      endDate: ad.endDate ? ad.endDate.slice(0, 10) : '',
      startTime: ad.startTime || '00:00',
      endTime: ad.endTime || '23:59',
      timezone: ad.timezone || 'Asia/Karachi',
      priority: ad.priority,
      pricingModel: ad.pricingModel || 'cpc',
      budget: ad.budget || 25000,
      dailyBudget: ad.dailyBudget || 1500,
      cpmRate: ad.cpmRate || 120,
      cpcRate: ad.cpcRate || 25,
      maxImpressions: ad.maxImpressions || 50000,
      maxClicks: ad.maxClicks || 2000,
      paymentStatus: ad.paymentStatus || 'paid',
      targetType: ad.targetType,
      targetProductId: ad.targetProductId || '',
      targetCategory: ad.targetCategory || '',
      targetBrand: ad.targetBrand || '',
      targetSubCategory: ad.targetSubCategory || '',
      customUrl: ad.customUrl || '',
      deviceTarget: ad.deviceTarget,
      cityTarget: ad.cityTarget ? ad.cityTarget[0] : 'all'
    });
    this.isEditorOpen.set(true);
  }

  async saveAd() {
    if (this.adForm.invalid) {
      this.adForm.markAllAsTouched();
      return;
    }

    const val = this.adForm.getRawValue();
    const placements = this.selectedPlacements();

    // Security check: Destination URL must not be javascript: or data:
    const safeDest = this.adsService.sanitizeDestinationUrl(val.destinationUrl || undefined);
    if (!safeDest) {
      this.store.addNotification('Invalid Destination URL ⚠️', 'Destination URL contains unsafe protocols or invalid formatting.');
      return;
    }

    const cityTarget = val.cityTarget ? [val.cityTarget] : ['all'];

    try {
      if (this.editingAdId()) {
        await this.adsService.updateAd(this.editingAdId()!, {
        name: val.name!,
        advertiserName: val.advertiserName!,
        campaignName: val.campaignName!,
        adType: val.adType as AdType,
        headline: val.headline || undefined,
        title: val.title!,
        description: val.description!,
        businessLogo: val.businessLogo || undefined,
        ctaText: val.ctaText!,
        image: val.image!,
        mobileImage: val.mobileImage || undefined,
        videoUrl: val.videoUrl || undefined,
        destinationUrl: safeDest,
        badge: val.badge || undefined,
        status: val.status as AdStatus,
        startDate: new Date(val.startDate!).toISOString(),
        endDate: val.endDate ? new Date(val.endDate).toISOString() : undefined,
        startTime: val.startTime || '00:00',
        endTime: val.endTime || '23:59',
        timezone: val.timezone || 'Asia/Karachi',
        priority: val.priority!,
        pricingModel: val.pricingModel as PricingModel,
        budget: val.budget || 0,
        dailyBudget: val.dailyBudget || undefined,
        cpmRate: val.cpmRate || undefined,
        cpcRate: val.cpcRate || undefined,
        maxImpressions: val.maxImpressions || undefined,
        maxClicks: val.maxClicks || undefined,
        paymentStatus: val.paymentStatus as PaymentStatus,
        placements,
        targetType: val.targetType as AdTargetType,
        targetProductId: val.targetProductId || undefined,
        targetCategory: val.targetCategory || undefined,
        targetBrand: val.targetBrand || undefined,
        targetSubCategory: val.targetSubCategory || undefined,
        customUrl: safeDest,
        deviceTarget: val.deviceTarget as AdDeviceTarget,
        cityTarget
        });
        this.store.addNotification('Ad Campaign Updated', `Campaign "${val.name}" has been saved to the backend.`);
      } else {
        await this.adsService.createAd({
        name: val.name!,
        advertiserName: val.advertiserName!,
        campaignName: val.campaignName!,
        adType: val.adType as AdType,
        headline: val.headline || undefined,
        title: val.title!,
        description: val.description!,
        businessLogo: val.businessLogo || undefined,
        ctaText: val.ctaText!,
        image: val.image!,
        mobileImage: val.mobileImage || undefined,
        videoUrl: val.videoUrl || undefined,
        destinationUrl: safeDest,
        badge: val.badge || undefined,
        status: val.status as AdStatus,
        startDate: new Date(val.startDate!).toISOString(),
        endDate: val.endDate ? new Date(val.endDate).toISOString() : undefined,
        startTime: val.startTime || '00:00',
        endTime: val.endTime || '23:59',
        timezone: val.timezone || 'Asia/Karachi',
        priority: val.priority!,
        pricingModel: val.pricingModel as PricingModel,
        budget: val.budget || 0,
        dailyBudget: val.dailyBudget || undefined,
        cpmRate: val.cpmRate || undefined,
        cpcRate: val.cpcRate || undefined,
        maxImpressions: val.maxImpressions || undefined,
        maxClicks: val.maxClicks || undefined,
        paymentStatus: val.paymentStatus as PaymentStatus,
        placements,
        targetType: val.targetType as AdTargetType,
        targetProductId: val.targetProductId || undefined,
        targetCategory: val.targetCategory || undefined,
        targetBrand: val.targetBrand || undefined,
        targetSubCategory: val.targetSubCategory || undefined,
        customUrl: safeDest,
        deviceTarget: val.deviceTarget as AdDeviceTarget,
        cityTarget
        });
        this.store.addNotification('Ad Campaign Created', `Ad "${val.name}" has been saved to the backend.`);
      }
      this.isEditorOpen.set(false);
    } catch (error) {
      console.error('[Ads API] Failed to save ad campaign', error);
      this.store.addNotification(
        'Ad Campaign Save Failed',
        error instanceof Error ? error.message : 'The backend did not save this ad campaign.'
      );
    }
  }

  // --- APPROVAL ACTIONS ---
  approveAd(ad: StoreAd) {
    void this.runAdAction(
      () => this.adsService.approveAd(ad.id),
      'Ad Approved',
      `Campaign "${ad.name}" has been approved and activated.`
    );
  }

  openRejectDialog(ad: StoreAd) {
    this.rejectingAdId.set(ad.id);
    this.rejectReasonInput.set('Landing page or creative violates merchant policy standards.');
    this.isRejectDialogOpen.set(true);
  }

  async confirmRejection() {
    const id = this.rejectingAdId();
    if (!id) return;
    const saved = await this.runAdAction(
      () => this.adsService.rejectAd(id, this.rejectReasonInput()),
      'Ad Rejected',
      'Campaign rejection was saved to the backend.'
    );
    if (!saved) return;
    this.isRejectDialogOpen.set(false);
    this.rejectingAdId.set(null);
  }

  closeRejectDialog() {
    this.isRejectDialogOpen.set(false);
    this.rejectingAdId.set(null);
  }

  submitForReview(ad: StoreAd) {
    void this.runAdAction(
      () => this.adsService.submitForReview(ad.id),
      'Submitted for Review',
      `"${ad.name}" was submitted to the backend review queue.`
    );
  }

  pauseAd(ad: StoreAd) {
    void this.runAdAction(() => this.adsService.pauseAd(ad.id), 'Campaign Paused', `"${ad.name}" was paused.`);
  }

  resumeAd(ad: StoreAd) {
    void this.runAdAction(() => this.adsService.resumeAd(ad.id), 'Campaign Resumed', `"${ad.name}" is now active.`);
  }

  archiveAd(ad: StoreAd) {
    void this.runAdAction(() => this.adsService.archiveAd(ad.id), 'Campaign Archived', `"${ad.name}" was archived.`);
  }

  duplicateAd(ad: StoreAd) {
    void this.runAdAction(
      () => this.adsService.duplicateAd(ad.id),
      'Campaign Duplicated',
      `A draft copy of "${ad.name}" was saved to the backend.`
    );
  }

  deleteAd(ad: StoreAd) {
    if (confirm(`Are you sure you want to permanently delete ad campaign "${ad.name}"?`)) {
      void this.runAdAction(
        () => this.adsService.deleteAd(ad.id),
        'Ad Campaign Removed',
        `"${ad.name}" was deleted from the backend.`
      );
    }
  }

  private async runAdAction(
    action: () => Promise<void>,
    successTitle: string,
    successMessage: string
  ): Promise<boolean> {
    try {
      await action();
      this.store.addNotification(successTitle, successMessage);
      return true;
    } catch (error) {
      console.error('[Ads API] Ad campaign action failed', error);
      this.store.addNotification(
        'Ad Campaign Action Failed',
        error instanceof Error ? error.message : 'The backend could not complete this ad campaign action.'
      );
      return false;
    }
  }

  openPreview(ad: StoreAd) {
    this.previewAd.set(ad);
    this.previewDevice.set('desktop');
  }

  closePreview() {
    this.previewAd.set(null);
  }

  viewDetails(ad: StoreAd) {
    this.selectedDetailAd.set(ad);
  }

  closeDetails() {
    this.selectedDetailAd.set(null);
  }

  setDestinationPreset(url: string) {
    this.adForm.controls.destinationUrl.setValue(url);
  }

  // Helper file upload preview
  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        this.store.addNotification('File too large ⚠️', 'Ad creative must be under 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.adForm.controls.image.setValue(reader.result as string);
        this.store.addNotification('Image Attached 🖼️', `${file.name} ready for campaign.`);
      };
      reader.readAsDataURL(file);
    }
  }

  rejectionPresets = [
    'Landing page or creative violates merchant policy standards.',
    'Destination URL is broken, invalid, or contains security risks.',
    'Low quality image or unreadable typography in creative.',
    'Misleading pricing or unverified discount claims.',
    'Advertiser account pending compliance verification.'
  ];

  getTargetDescription(ad: StoreAd): string {
    if (ad.destinationUrl) return ad.destinationUrl;
    if (ad.targetType === 'product') {
      const p = this.store.products().find(x => x.id === ad.targetProductId);
      return p ? `Product: ${p.name}` : `/product/${ad.targetProductId || 'unknown'}`;
    }
    if (ad.targetType === 'category') return `/category/${ad.targetCategory || 'all'}`;
    if (ad.targetType === 'brand') return `Brand: ${ad.targetBrand || 'all'}`;
    return ad.customUrl || '/shop';
  }

  toggleStatus(ad: StoreAd) {
    if (ad.status === 'active') {
      this.pauseAd(ad);
    } else {
      this.resumeAd(ad);
    }
  }
}
