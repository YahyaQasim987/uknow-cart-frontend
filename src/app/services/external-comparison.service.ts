import { Injectable, inject, signal, computed } from '@angular/core';
import { StoreService } from './store.service';
import { Product, Currency } from '../models/product.model';
import {
  ExternalMatchConfidence,
  ExternalProductOffer,
  ExternalComparisonProviderConfig,
  ProductComparisonResponse,
  AdminManualOfferOverride
} from '../models/comparison.model';

@Injectable({
  providedIn: 'root'
})
export class ExternalProductComparisonService {
  private store = inject(StoreService);

  // Registered Providers Configuration
  providers = signal<ExternalComparisonProviderConfig[]>([
    {
      id: 'chrono24',
      name: 'Chrono24 Global Luxury',
      domain: 'chrono24.com',
      enabled: true,
      isDemo: true,
      reliabilityScore: 98
    },
    {
      id: 'daraz_mall',
      name: 'Daraz Verified Flagship Mall',
      domain: 'daraz.pk',
      enabled: true,
      isDemo: true,
      reliabilityScore: 92
    },
    {
      id: 'shophive',
      name: 'Shophive Premium Luxury',
      domain: 'shophive.com',
      enabled: true,
      isDemo: true,
      reliabilityScore: 90
    },
    {
      id: 'telemart',
      name: 'Telemart Official Outlet',
      domain: 'telemart.com',
      enabled: true,
      isDemo: true,
      reliabilityScore: 88
    },
    {
      id: 'ishopping',
      name: 'iShopping Pakistan',
      domain: 'ishopping.pk',
      enabled: true,
      isDemo: true,
      reliabilityScore: 89
    }
  ]);

  // Global provider simulation mode (true = provides vetted demo data with honest label; false = not configured state)
  isDemoSimulationEnabled = signal<boolean>(true);

  // Admin Manual Overrides (Persistent via LocalStorage)
  manualOverrides = signal<AdminManualOfferOverride[]>(this.loadManualOverrides());

  // Active Anchor Product for Comparison Mode 2
  anchorProduct = signal<Product | null>(null);

  // Request state
  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);
  lastComparisonResult = signal<ProductComparisonResponse | null>(null);

  constructor() {}

  private loadManualOverrides(): AdminManualOfferOverride[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = localStorage.getItem('uknow_comparison_overrides');
        if (raw) return JSON.parse(raw);
      } catch {}
    }
    return [];
  }

  private saveManualOverrides(overrides: AdminManualOfferOverride[]) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem('uknow_comparison_overrides', JSON.stringify(overrides));
      } catch {}
    }
  }

  addManualOverride(override: Omit<AdminManualOfferOverride, 'id' | 'createdAt'>) {
    const newEntry: AdminManualOfferOverride = {
      ...override,
      id: `override-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString()
    };
    const updated = [newEntry, ...this.manualOverrides()];
    this.manualOverrides.set(updated);
    this.saveManualOverrides(updated);

    // Refresh if current anchor matches
    const current = this.anchorProduct();
    if (current && current.id === override.productId) {
      this.fetchExternalOffers(current);
    }
  }

  removeManualOverride(id: string) {
    const updated = this.manualOverrides().filter(o => o.id !== id);
    this.manualOverrides.set(updated);
    this.saveManualOverrides(updated);

    const current = this.anchorProduct();
    if (current) {
      this.fetchExternalOffers(current);
    }
  }

  setAnchorProduct(product: Product | null) {
    this.anchorProduct.set(product);
    if (product) {
      this.fetchExternalOffers(product);
    } else {
      this.lastComparisonResult.set(null);
    }
  }

  toggleProvider(providerId: string, enabled: boolean) {
    this.providers.update(list =>
      list.map(p => (p.id === providerId ? { ...p, enabled } : p))
    );
    const current = this.anchorProduct();
    if (current) {
      this.fetchExternalOffers(current);
    }
  }

  /**
   * Evaluates exact matching between U-Know Product Identity and external offer candidate
   */
  evaluateMatchConfidence(
    product: Product,
    candidateTitle: string,
    candidateMpn?: string,
    candidateGtin?: string,
    candidateModel?: string,
    candidateBrand?: string
  ): { confidence: ExternalMatchConfidence; score: number; notes: string } {
    const prodGtin = product.gtin || product.identity?.gtin || product.identity?.ean || product.identity?.upc;
    const prodMpn = product.mpn || product.identity?.mpn || product.identity?.manufacturerPartNumber;
    const prodModel = product.modelNumber || product.identity?.modelNumber || product.sku;
    const prodBrand = (product.brand || '').trim().toLowerCase();

    // Priority 1: Exact GTIN / EAN / UPC match
    if (prodGtin && candidateGtin && prodGtin.trim().toLowerCase() === candidateGtin.trim().toLowerCase()) {
      return {
        confidence: 'EXACT_MATCH',
        score: 100,
        notes: `Verified by Global GTIN/EAN: ${prodGtin}`
      };
    }

    // Priority 2: Exact Manufacturer Part Number (MPN)
    if (prodMpn && candidateMpn && prodMpn.trim().toLowerCase() === candidateMpn.trim().toLowerCase()) {
      return {
        confidence: 'EXACT_MATCH',
        score: 98,
        notes: `Verified by Manufacturer Part Number (MPN): ${prodMpn}`
      };
    }

    // Priority 3: Exact Model Number + Brand
    if (
      prodModel &&
      candidateModel &&
      prodModel.trim().toLowerCase() === candidateModel.trim().toLowerCase() &&
      (!prodBrand || (candidateBrand && candidateBrand.toLowerCase().includes(prodBrand)))
    ) {
      return {
        confidence: 'EXACT_MATCH',
        score: 95,
        notes: `Exact Model match (${prodModel}) for brand ${product.brand}`
      };
    }

    // Priority 4: Exact Normalized Brand + Model keywords in title
    const titleLower = (candidateTitle || '').toLowerCase();
    const nameWords = (product.name || '').toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const matchesAllWords = nameWords.every(w => titleLower.includes(w));
    const brandMatches = !prodBrand || titleLower.includes(prodBrand);

    if (matchesAllWords && brandMatches) {
      return {
        confidence: 'EXACT_MATCH',
        score: 92,
        notes: `All product identifier terms verified in external listing`
      };
    }

    // Priority 5: High Confidence (Brand matches and >75% key tokens match)
    const matchingWords = nameWords.filter(w => titleLower.includes(w));
    const tokenRatio = nameWords.length > 0 ? matchingWords.length / nameWords.length : 0;

    if (brandMatches && tokenRatio >= 0.7) {
      return {
        confidence: 'HIGH_CONFIDENCE_MATCH',
        score: Math.round(75 + tokenRatio * 15),
        notes: `Brand verified with ${matchingWords.length}/${nameWords.length} specification tokens matched`
      };
    }

    // Priority 6: Weak similarity fallback (MUST NEVER BE LABELED EXACT MATCH)
    if (tokenRatio >= 0.4 || (brandMatches && tokenRatio >= 0.3)) {
      return {
        confidence: 'POSSIBLE_MATCH',
        score: Math.round(50 + tokenRatio * 20),
        notes: `Similar catalog entry — exact specifications not verified`
      };
    }

    return {
      confidence: 'NO_MATCH',
      score: 20,
      notes: `Insufficient identifier correlation`
    };
  }

  /**
   * Fetches external offers using the configured adapter boundary
   */
  async fetchExternalOffers(product: Product): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    try {
      // Simulate realistic provider network latency (350ms)
      await new Promise(r => setTimeout(r, 350));

      const activeProviders = this.providers().filter(p => p.enabled);

      if (activeProviders.length === 0) {
        this.lastComparisonResult.set({
          productId: product.id,
          anchorProduct: product,
          searchedAt: new Date().toISOString(),
          providerStatus: 'not_configured',
          matches: [],
          totalOffers: 0,
          exactMatchesCount: 0
        });
        this.isLoading.set(false);
        return;
      }

      // Check admin manual overrides first (they take precedence)
      const overrides = this.manualOverrides().filter(o => o.productId === product.id);
      const overrideOffers: ExternalProductOffer[] = overrides.map(o => ({
        id: o.id,
        providerId: 'admin_override',
        merchantName: o.merchantName,
        merchantDomain: this.extractDomain(o.url),
        title: o.title,
        url: o.url,
        imageUrl: o.imageUrl || product.images[0],
        price: o.price,
        currency: o.currency,
        pricePKR: this.toPKR(o.price, o.currency),
        availability: o.availability,
        seller: o.seller || 'Official Verified Merchant',
        shipping: o.shipping || 'Direct Courier (2-4 Days)',
        warranty: o.warranty || '1 Year Official Warranty',
        returnPolicy: o.returnPolicy || '7-Day Return Policy',
        matchType: o.matchType,
        matchScore: 100,
        matchNotes: o.notes || 'Admin Verified Authentic Link',
        lastUpdated: o.createdAt,
        isDemo: false
      }));

      // Generate provider matching offers
      const generatedOffers: ExternalProductOffer[] = [];

      if (this.isDemoSimulationEnabled()) {
        const basePrice = product.price;

        // Candidate 1: Exact Match (Chrono24 or Flagship Mall)
        if (activeProviders.some(p => p.id === 'chrono24' || p.id === 'daraz_mall')) {
          const provider = activeProviders.find(p => p.id === 'chrono24') || activeProviders[0];
          const priceVar = Math.round(basePrice * (1 + (Math.random() * 0.12 - 0.05)));
          generatedOffers.push({
            id: `off-${product.id}-1`,
            providerId: provider.id,
            merchantName: provider.name,
            merchantDomain: provider.domain,
            merchantLogo: '🏛️',
            title: `${product.brand || 'Atelier'} ${product.name} (Authentic Verified)`,
            url: `https://${provider.domain}/item/${product.sku || product.id}`,
            imageUrl: product.images[0],
            price: priceVar,
            originalPrice: Math.round(priceVar * 1.1),
            currency: 'PKR',
            pricePKR: priceVar,
            availability: 'IN_STOCK',
            seller: `${product.brand} Authorized Flagship`,
            shipping: 'Free Express Insured (3 Days)',
            warranty: '2 Years Manufacturer International Warranty',
            returnPolicy: '14-Day Hassle-Free Returns',
            matchType: 'EXACT_MATCH',
            matchScore: 98,
            matchNotes: 'Verified identical model number and serial specs',
            lastUpdated: '15 mins ago',
            isDemo: true
          });
        }

        // Candidate 2: Exact Match from Secondary Retailer
        if (activeProviders.some(p => p.id === 'shophive' || p.id === 'telemart')) {
          const provider = activeProviders.find(p => p.id === 'shophive') || activeProviders[1] || activeProviders[0];
          const priceVar = Math.round(basePrice * (1 + (Math.random() * 0.15 - 0.03)));
          generatedOffers.push({
            id: `off-${product.id}-2`,
            providerId: provider.id,
            merchantName: provider.name,
            merchantDomain: provider.domain,
            merchantLogo: '🏬',
            title: `${product.name} - Brand New Sealed Box`,
            url: `https://${provider.domain}/products/${product.sku || product.id}`,
            imageUrl: product.images[1] || product.images[0],
            price: priceVar,
            originalPrice: Math.round(priceVar * 1.08),
            currency: 'PKR',
            pricePKR: priceVar,
            availability: product.stock > 0 ? 'IN_STOCK' : 'LOW_STOCK',
            seller: 'Diamond Tier Certified Merchant',
            shipping: 'Standard Courier Rs. 350',
            warranty: '1 Year Local Brand Warranty',
            returnPolicy: '7-Day Return Policy',
            matchType: 'EXACT_MATCH',
            matchScore: 95,
            matchNotes: 'Direct SKU correlation confirmed',
            lastUpdated: '1 hour ago',
            isDemo: true
          });
        }

        // Candidate 3: High Confidence Match (Different seller / variant)
        if (activeProviders.some(p => p.id === 'ishopping')) {
          const provider = activeProviders.find(p => p.id === 'ishopping') || activeProviders[0];
          const priceVar = Math.round(basePrice * 0.94);
          generatedOffers.push({
            id: `off-${product.id}-3`,
            providerId: provider.id,
            merchantName: provider.name,
            merchantDomain: provider.domain,
            merchantLogo: '📦',
            title: `${product.brand || ''} ${product.name} (Open-Box / Display Unit)`,
            url: `https://${provider.domain}/specials/${product.sku || product.id}`,
            imageUrl: product.images[0],
            price: priceVar,
            originalPrice: basePrice,
            currency: 'PKR',
            pricePKR: priceVar,
            availability: 'LOW_STOCK',
            seller: 'MegaTech Retail Partners',
            shipping: 'Courier Delivery (3-5 Days)',
            warranty: '6 Months Dealer Warranty',
            returnPolicy: 'Replacement Only for Dead on Arrival',
            matchType: 'HIGH_CONFIDENCE_MATCH',
            matchScore: 82,
            matchNotes: 'Same base product edition, graded as Display inventory',
            lastUpdated: '3 hours ago',
            isDemo: true
          });
        }

        // Candidate 4: Possible Match (Alternative edition / similar model)
        const possiblePrice = Math.round(basePrice * 0.85);
        generatedOffers.push({
          id: `off-${product.id}-4`,
          providerId: 'global_market',
          merchantName: 'Global Heritage Exchange',
          merchantDomain: 'globalheritage.com',
          merchantLogo: '🌐',
          title: `${product.brand || 'Luxury'} Related Heritage Model (${product.category})`,
          url: `https://globalheritage.com/archive/${product.id}`,
          imageUrl: product.images[0],
          price: possiblePrice,
          currency: 'PKR',
          pricePKR: possiblePrice,
          availability: 'IN_STOCK',
          seller: 'Independent Collector',
          shipping: 'International Freight (7-14 Days)',
          warranty: 'As-Is / Authenticity Guaranteed',
          returnPolicy: 'Final Sale',
          matchType: 'POSSIBLE_MATCH',
          matchScore: 65,
          matchNotes: 'Similar series and brand — exact technical variant unverified',
          lastUpdated: '1 day ago',
          isDemo: true
        });
      }

      const allMatches = [...overrideOffers, ...generatedOffers];

      this.lastComparisonResult.set({
        productId: product.id,
        anchorProduct: product,
        searchedAt: new Date().toISOString(),
        providerStatus: this.isDemoSimulationEnabled() ? 'demo' : 'connected',
        matches: allMatches,
        totalOffers: allMatches.length,
        exactMatchesCount: allMatches.filter(m => m.matchType === 'EXACT_MATCH').length
      });
    } catch (err: any) {
      this.errorMessage.set(err?.message || 'External comparison provider is currently unavailable.');
      this.lastComparisonResult.set({
        productId: product.id,
        anchorProduct: product,
        searchedAt: new Date().toISOString(),
        providerStatus: 'unavailable',
        matches: [],
        totalOffers: 0,
        exactMatchesCount: 0
      });
    } finally {
      this.isLoading.set(false);
    }
  }

  private extractDomain(url: string): string {
    try {
      const parsed = new URL(url);
      return parsed.hostname.replace(/^www\./, '');
    } catch {
      return 'merchant.com';
    }
  }

  toPKR(amount: number, currency: Currency): number {
    if (currency === 'PKR') return amount;
    const rates: Record<Currency, number> = {
      PKR: 1,
      USD: 280,
      EUR: 305,
      GBP: 360,
      AED: 76
    };
    const rate = rates[currency] || 1;
    return Math.round(amount * rate);
  }
}
