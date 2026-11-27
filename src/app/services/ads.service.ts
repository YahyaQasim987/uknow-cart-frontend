import { Injectable, signal, inject } from '@angular/core';
import { Router } from '@angular/router';
import { StoreAd, AdPlacement, AdDeviceTarget, AdStatus } from '../models/ad.model';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root'
})
export class AdsService {
  private router = inject(Router);
  private api = inject(ApiService);

  ads = signal<StoreAd[]>([]);

  constructor() {
    void this.loadStorefrontAds();
  }

  async loadStorefrontAds(): Promise<void> {
    try {
      const response = await this.api.getActiveAds();
      if (!response?.success || !Array.isArray(response.ads)) {
        throw new Error('The backend returned an invalid active ads response.');
      }
      this.ads.set(response.ads);
    } catch (error) {
      console.error('[Ads API] Failed to load storefront ads', error);
    }
  }

  async loadLiveAds(): Promise<void> {
    try {
      const res = await this.api.getAdminAds();
      if (!res?.success || !Array.isArray(res.ads)) throw new Error('The backend returned an invalid ads response.');
      this.ads.set(res.ads);
    } catch (error) {
      console.error('[Ads API] Failed to load ads', error);
      throw error;
    }
  }

  private loadAds(): StoreAd[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = localStorage.getItem('uknow_ads_manager');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return this.getDefaultSampleAds();
  }

  private saveAds(list: StoreAd[]) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem('uknow_ads_manager', JSON.stringify(list));
      } catch {}
    }
  }

  private getDefaultSampleAds(): StoreAd[] {
    return [
      {
        id: 'ad-rolex-submariner',
        name: 'Rolex Submariner Masterworks Campaign',
        campaignName: 'Haute Horology Spring 2026',
        advertiserName: 'Horology Studio Switzerland',
        advertiserId: 'adv-horology-01',
        adType: 'banner',
        headline: 'Swiss Engineering & Hermetic Oyster Case',
        title: 'Atelier Certified: Rolex Submariner Date 41mm',
        description: 'Cerachrom bezel, 300m waterproof hermetic oyster casing, backed by 5-year global guarantee.',
        businessLogo: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=200&auto=format&fit=crop',
        ctaText: 'Explore Timepiece',
        image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=1200&auto=format&fit=crop',
        mobileImage: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?q=80&w=600&auto=format&fit=crop',
        destinationUrl: '/category/watches?sub=Chronographs',
        badge: 'Exclusive Vault Release',
        status: 'active',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-12-31T23:59:59.000Z',
        priority: 95,
        placements: ['in_feed_card', 'home_below_hero', 'shop_top', 'product_landing_top'],
        targetType: 'product',
        targetProductId: 'prod-2',
        deviceTarget: 'all',
        cityTarget: ['all'],
        pricingModel: 'cpc',
        budget: 50000,
        dailyBudget: 2500,
        cpcRate: 25,
        maxImpressions: 50000,
        maxClicks: 2000,
        paymentStatus: 'paid',
        impressions: 4820,
        clicks: 342,
        spending: 8550,
        revenue: 8550,
        createdAt: '2026-01-15T10:00:00.000Z',
        updatedAt: '2026-02-10T12:00:00.000Z'
      },
      {
        id: 'ad-oud-royale',
        name: 'Rare Artisanal Extrait de Parfum Showcase',
        campaignName: 'Niche Fragrance Discovery',
        advertiserName: 'Maison Noir Parfums',
        advertiserId: 'adv-maison-02',
        adType: 'banner',
        headline: 'Authentic 30-Year Aged Cambodian Agarwood',
        title: 'Maison Noir: 30-Year Aged Cambodian Oud Extrait',
        description: 'Hand-distilled wild agarwood infused with Taif Damascus rose and golden amber resins.',
        businessLogo: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=200&auto=format&fit=crop',
        ctaText: 'Discover Scent',
        image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=1200&auto=format&fit=crop',
        destinationUrl: '/category/fragrances',
        badge: 'Limited Decant Edition',
        status: 'active',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-12-31T23:59:59.000Z',
        priority: 85,
        placements: ['in_feed_card', 'shop_grid_row_2', 'shop_sidebar', 'product_landing_middle'],
        targetType: 'category',
        targetCategory: 'fragrances',
        deviceTarget: 'all',
        cityTarget: ['all'],
        pricingModel: 'cpm',
        budget: 30000,
        dailyBudget: 1500,
        cpmRate: 120,
        maxImpressions: 250000,
        paymentStatus: 'paid',
        impressions: 2150,
        clicks: 189,
        spending: 258,
        revenue: 258,
        createdAt: '2026-02-01T10:00:00.000Z',
        updatedAt: '2026-02-15T12:00:00.000Z'
      },
      {
        id: 'ad-jewelry-diamond',
        name: 'Soleil 18K Fine Jewelry Collection',
        campaignName: 'Imperial Jewels Autumn',
        advertiserName: 'Atelier Aurelia Joaillerie',
        advertiserId: 'adv-aurelia-03',
        adType: 'banner',
        headline: 'Hand-Chiseled Solid 18K Gold Heirloom Bands',
        title: 'GIA Certified Natural Sapphire & Solitaire Pendant',
        description: 'Crafted in 18K solid white gold with micro-pavé conflict-free diamonds.',
        businessLogo: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?q=80&w=200&auto=format&fit=crop',
        ctaText: 'View Fine Jewelry',
        image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=1200&auto=format&fit=crop',
        destinationUrl: '/category/jewelry',
        badge: 'GIA Certified',
        status: 'active',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-12-31T23:59:59.000Z',
        priority: 80,
        placements: ['in_feed_card', 'shop_grid_row_4', 'cart_page', 'category_top'],
        targetType: 'category',
        targetCategory: 'jewelry',
        deviceTarget: 'all',
        cityTarget: ['all'],
        pricingModel: 'fixed',
        budget: 45000,
        paymentStatus: 'paid',
        impressions: 1780,
        clicks: 145,
        spending: 45000,
        revenue: 45000,
        createdAt: '2026-02-10T10:00:00.000Z',
        updatedAt: '2026-03-01T12:00:00.000Z'
      },
      {
        id: 'ad-cashmere-couture',
        name: 'Mongolian Grade-A Double-Faced Cashmere Overcoats',
        campaignName: 'Winter Executive Sartorial Drop',
        advertiserName: 'Sartorial Craft Tailoring',
        advertiserId: 'adv-sartorial-04',
        adType: 'banner',
        headline: 'Pure Cloud Cashmere Hand-Sewn in Milan',
        title: 'Sartorial Edition: Midnight Melton Wool Overcoat',
        description: 'Double-breasted horn button silhouette, handcrafted in Milan with water-repellent finish.',
        ctaText: 'Explore Couture',
        image: 'https://images.unsplash.com/photo-1539533018447-63fcce667823?q=80&w=1200&auto=format&fit=crop',
        destinationUrl: '/category/apparel',
        badge: '100% Cashmere',
        status: 'active',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-12-31T23:59:59.000Z',
        priority: 88,
        placements: ['in_feed_card', 'shop_grid_row_6', 'category_top'],
        targetType: 'category',
        targetCategory: 'apparel',
        deviceTarget: 'all',
        cityTarget: ['all'],
        pricingModel: 'cpc',
        budget: 35000,
        cpcRate: 30,
        paymentStatus: 'paid',
        impressions: 1420,
        clicks: 128,
        spending: 3840,
        revenue: 3840,
        createdAt: '2026-02-15T10:00:00.000Z',
        updatedAt: '2026-03-05T12:00:00.000Z'
      },
      {
        id: 'ad-audiophile-acoustic',
        name: 'Master Sound Acoustic Ribbon Transducers',
        campaignName: 'Audiophile Sonic Excellence',
        advertiserName: 'Vanguard Audio Lab',
        advertiserId: 'adv-vanguard-05',
        adType: 'banner',
        headline: 'Electrostatic High Frequency & Beryllium Drivers',
        title: 'Reference 9: Dual Ribbon Planar Acoustic Monitors',
        description: 'Beryllium high-frequency ribbons paired with Kevlar low-distortion drivers for transcendent stage depth.',
        ctaText: 'Hear Difference',
        image: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?q=80&w=1200&auto=format&fit=crop',
        destinationUrl: '/category/electronics',
        badge: 'Hi-Res Audio Certified',
        status: 'active',
        startDate: '2026-01-01T00:00:00.000Z',
        endDate: '2026-12-31T23:59:59.000Z',
        priority: 75,
        placements: ['in_feed_card', 'shop_sidebar', 'product_landing_bottom'],
        targetType: 'category',
        targetCategory: 'electronics',
        deviceTarget: 'all',
        cityTarget: ['all'],
        pricingModel: 'cpm',
        budget: 20000,
        cpmRate: 95,
        paymentStatus: 'paid',
        impressions: 980,
        clicks: 94,
        spending: 93,
        revenue: 93,
        createdAt: '2026-02-20T10:00:00.000Z',
        updatedAt: '2026-03-08T12:00:00.000Z'
      }
    ];
  }

  // Delivery Service: Finds eligible advertisements satisfying approval, schedule, limits, and placement
  getActiveAdForPlacement(placement: AdPlacement, device: AdDeviceTarget = 'all'): StoreAd | null {
    const now = new Date().toISOString();
    const candidateAds = this.ads().filter(ad => {
      // Must be Active
      if (ad.status !== 'active') return false;
      // Must target this placement
      if (!ad.placements.includes(placement)) return false;
      // Device targeting check
      if (ad.deviceTarget !== 'all' && device !== 'all' && ad.deviceTarget !== device) return false;
      // Schedule check
      if (ad.startDate && ad.startDate > now) return false;
      if (ad.endDate && ad.endDate < now) return false;
      // Budget & cap checks
      if (ad.maxImpressions && ad.impressions >= ad.maxImpressions) return false;
      if (ad.maxClicks && ad.clicks >= ad.maxClicks) return false;
      if (ad.budget && ad.spending >= ad.budget) return false;
      return true;
    });

    if (candidateAds.length === 0) return null;

    // Sort by priority descending
    candidateAds.sort((a, b) => b.priority - a.priority);
    return candidateAds[0];
  }

  getInFeedAds(): StoreAd[] {
    const active = this.ads().filter(a => a.status === 'active');
    const inFeed = active.filter(a => a.placements.includes('in_feed_card'));
    return inFeed.length > 0 ? inFeed : active;
  }

  getInFeedAdForIndex(index: number): StoreAd | null {
    const pool = this.getInFeedAds();
    if (pool.length === 0) return null;
    return pool[Math.abs(index) % pool.length];
  }

  async createAd(newAd: Omit<StoreAd, 'id' | 'createdAt' | 'updatedAt' | 'impressions' | 'clicks' | 'spending' | 'revenue'>): Promise<void> {
    const response = await this.api.createAd(newAd);
    if (!response?.success) throw new Error(response?.message || 'The backend did not create the ad campaign.');
    await this.loadLiveAds();
  }

  async updateAd(id: string, changes: Partial<StoreAd>): Promise<void> {
    const response = await this.api.updateAd(id, changes);
    if (!response?.success) throw new Error(response?.message || 'The backend did not update the ad campaign.');
    await this.loadLiveAds();
  }

  async deleteAd(id: string): Promise<void> {
    const response = await this.api.deleteAd(id);
    if (!response?.success) throw new Error(response?.message || 'The backend did not delete the ad campaign.');
    this.ads.update(list => list.filter(ad => ad.id !== id));
  }

  async duplicateAd(id: string): Promise<void> {
    const original = this.ads().find(a => a.id === id);
    if (!original) throw new Error(`Ad campaign "${id}" was not found.`);
    const {
      id: _id,
      createdAt: _createdAt,
      updatedAt: _updatedAt,
      impressions: _impressions,
      clicks: _clicks,
      spending: _spending,
      revenue: _revenue,
      ...fields
    } = original;
    await this.createAd({
      ...fields,
      name: `${original.name} (Copy)`,
      status: 'draft',
      rejectionReason: undefined
    });
  }

  // --- APPROVAL WORKFLOW ACTIONS ---
  async approveAd(id: string, _adminName = 'Admin'): Promise<void> {
    await this.api.moderateAd(id, 'active');
    await this.loadLiveAds();
  }

  async rejectAd(id: string, reason: string): Promise<void> {
    await this.api.moderateAd(id, 'rejected', reason);
    await this.loadLiveAds();
  }

  async submitForReview(id: string): Promise<void> {
    await this.api.moderateAd(id, 'pending_review');
    await this.loadLiveAds();
  }

  async pauseAd(id: string): Promise<void> {
    await this.api.moderateAd(id, 'paused');
    await this.loadLiveAds();
  }

  async resumeAd(id: string): Promise<void> {
    await this.api.moderateAd(id, 'active');
    await this.loadLiveAds();
  }

  async archiveAd(id: string): Promise<void> {
    await this.api.moderateAd(id, 'archived');
    await this.loadLiveAds();
  }

  async toggleAdStatus(id: string): Promise<void> {
    const target = this.ads().find(a => a.id === id);
    if (!target) throw new Error(`Ad campaign "${id}" was not found.`);
    const newStatus: AdStatus = target.status === 'active' ? 'paused' : 'active';
    await this.api.moderateAd(id, newStatus);
    await this.loadLiveAds();
  }

  // --- TRACKING & CLICK REDIRECTION ---
  recordImpression(adId: string): void {
    void this.api.recordAdImpression(adId).catch(error => {
      console.error(`[Ads API] Failed to record impression for ${adId}`, error);
    });
  }

  recordClick(adId: string): void {
    void this.api.recordAdClick(adId).catch(error => {
      console.error(`[Ads API] Failed to record click for ${adId}`, error);
    });
  }

  /**
   * Tracks click and executes secure navigation or external redirection
   * Prevents unsafe schemes like javascript: or data:
   */
  handleAdClick(ad: StoreAd) {
    this.recordClick(ad.id);

    const dest = this.sanitizeDestinationUrl(ad.destinationUrl || ad.customUrl);
    if (!dest) return;

    if (dest.startsWith('/') || dest.startsWith('#')) {
      // Internal navigation
      const path = dest.split('?')[0];
      const search = dest.includes('?') ? dest.split('?')[1] : '';
      const queryParams: Record<string, string> = {};
      if (search) {
        new URLSearchParams(search).forEach((val, key) => {
          queryParams[key] = val;
        });
      }
      this.router.navigate([path], { queryParams });
    } else {
      // External window redirect
      if (typeof window !== 'undefined') {
        window.open(dest, '_blank', 'noopener,noreferrer');
      }
    }
  }

  /**
   * Validates and sanitizes destination URL, strictly rejecting unsafe schemes
   */
  sanitizeDestinationUrl(url: string | undefined): string | null {
    if (!url) return null;
    const trimmed = url.trim();

    // Reject dangerous schemes
    const lower = trimmed.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
      console.warn('Blocked unsafe URL scheme in Ad Destination:', trimmed);
      return null;
    }

    if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
      return trimmed;
    }

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }

    return `https://${trimmed}`;
  }

  calculateCtr(clicks: number, impressions: number): number {
    if (!impressions || impressions === 0) return 0;
    return +((clicks / impressions) * 100).toFixed(2);
  }
}
