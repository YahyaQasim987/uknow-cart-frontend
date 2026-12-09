import { Component, effect, inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { AdsService } from '../../services/ads.service';
import { VoiceSearchService } from '../../services/voice-search.service';
import { Product, ProductVariant } from '../../models/product.model';
import { ProductCardComponent } from '../product-card/product-card.component';
import { InFeedAdCardComponent } from '../in-feed-ad-card/in-feed-ad-card.component';
import { DealFeedCardComponent } from '../deal-feed-card/deal-feed-card.component';
import { Deal } from '../../models/deal.model';

export type SearchFeedItem =
  | { type: 'product'; product: Product }
  | { type: 'ad'; adIndex: number }
  | { type: 'deal'; deal: Deal };

@Component({
  selector: 'app-search-results',
  imports: [CommonModule, ProductCardComponent, InFeedAdCardComponent, DealFeedCardComponent],
  templateUrl: './search-results.component.html',
  styleUrl: './search-results.component.css'
})
export class SearchResultsComponent {
  store = inject(StoreService);
  adsService = inject(AdsService);
  voice = inject(VoiceSearchService);

  // Deals the admin published to search results (ads-style placement)
  feedDeals = computed<Deal[]>(() => this.store.deals()
    .filter(deal => deal.isActive !== false && (deal.placements || []).includes('search_in_feed')));

  constructor() {
    // Search runs on the backend for the typed query; no full catalog is needed.
    effect(() => {
      const query = this.store.searchQuery();
      void this.store.loadSearchProducts(query);
    });
    if (this.store.deals().length === 0) void this.store.loadDeals();
  }

  triggerVoiceSearch() {
    this.store.openVoiceSearch();
    this.voice.startListening();
  }

  // Sorting and filter state
  sortBy = signal<'relevance' | 'price-asc' | 'price-desc' | 'rating'>('relevance');
  selectedCategoryFilter = signal<string>('all');
  
  // Selected variant per product ID for interactive card previews
  selectedVariants = signal<Record<string, ProductVariant>>({});

  // Direct search matching products
  directMatches = computed<Product[]>(() => {
    const q = (this.store.searchQuery() || '').trim().toLowerCase();
    if (!q) return [];
    
    const all = this.store.searchProducts();
    const matches = all.filter(p => {
      const nameMatch = (p.name || '').toLowerCase().includes(q);
      const brandMatch = p.brand && (p.brand || '').toLowerCase().includes(q);
      const catMatch = (p.category || '').toLowerCase().includes(q);
      const subCatMatch = p.subCategory && (p.subCategory || '').toLowerCase().includes(q);
      const skuMatch = p.sku && (p.sku || '').toLowerCase().includes(q);
      const descMatch = p.description && (p.description || '').toLowerCase().includes(q);
      const tagMatch = p.tags && p.tags.some(t => (t || '').toLowerCase().includes(q));
      
      // Also check variants
      const variantMatch = p.variants && p.variants.some(v => 
        (v.name && v.name.toLowerCase().includes(q)) || 
        (v.sku && v.sku.toLowerCase().includes(q)) || 
        (v.color && v.color.toLowerCase().includes(q))
      );

      return nameMatch || brandMatch || catMatch || subCatMatch || skuMatch || descMatch || tagMatch || variantMatch;
    });

    return this.applySorting(matches);
  });

  // The primary matched product (the exact first matching item)
  primaryMatch = computed<Product | null>(() => {
    const matches = this.directMatches();
    return matches.length > 0 ? matches[0] : null;
  });

  // Secondary direct matches (if user query matches multiple items)
  secondaryDirectMatches = computed<Product[]>(() => {
    const matches = this.directMatches();
    return matches.slice(1);
  });

  secondaryFeedItems = computed<SearchFeedItem[]>(() => {
    const list = this.secondaryDirectMatches();
    const items: SearchFeedItem[] = [];
    const hasActiveAds = this.adsService.ads().some(a => a.status === 'active');
    const deals = this.feedDeals();

    list.forEach((prod, index) => {
      items.push({ type: 'product', product: prod });

      // Deal cards between product cards, following the admin placement
      if (index === 1 && deals[0]) {
        items.push({ type: 'deal', deal: deals[0] });
      } else if (index === 5 && list.length > 6 && deals[1]) {
        items.push({ type: 'deal', deal: deals[1] });
      }

      if (hasActiveAds && (index === 2 || (index === 6 && list.length > 7))) {
        items.push({ type: 'ad', adIndex: index === 2 ? 0 : 1 });
      }
    });

    return items;
  });

  // Same-category related products (e.g. if searching handfree, show other electronics)
  categoryProducts = computed<Product[]>(() => {
    const primary = this.primaryMatch();
    if (!primary) return [];

    const matchedIds = new Set(this.directMatches().map(p => p.id));
    const sameCat = this.store.searchProducts().filter(p => {
      return p.category === primary.category && !matchedIds.has(p.id);
    });

    return this.applySorting(sameCat);
  });

  // Selected variant for a product
  getActiveVariant(product: Product): ProductVariant | undefined {
    return this.selectedVariants()[product.id] || (product.variants && product.variants.length > 0 ? product.variants[0] : undefined);
  }

  selectVariant(product: Product, variant: ProductVariant, event?: MouseEvent) {
    event?.stopPropagation();
    this.selectedVariants.update(map => ({
      ...map,
      [product.id]: variant
    }));
  }

  // Active price considering selected variant
  getProductPrice(product: Product): number {
    const v = this.getActiveVariant(product);
    return v ? v.price : product.price;
  }

  getProductOriginalPrice(product: Product): number | undefined {
    const v = this.getActiveVariant(product);
    return v?.originalPrice || product.originalPrice;
  }

  getDiscountPercent(price: number, origPrice?: number): number {
    if (!origPrice || origPrice <= price) return 0;
    return Math.round(((origPrice - price) / origPrice) * 100);
  }

  getProductImage(product: Product): string {
    const v = this.getActiveVariant(product);
    return v?.image || product.images[0] || '';
  }

  applySorting(products: Product[]): Product[] {
    const sort = this.sortBy();
    const copy = [...products];

    if (sort === 'price-asc') {
      return copy.sort((a, b) => a.price - b.price);
    } else if (sort === 'price-desc') {
      return copy.sort((a, b) => b.price - a.price);
    } else if (sort === 'rating') {
      return copy.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    return copy;
  }

  onSearchInput(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.store.searchQuery.set(val);
  }

  quickSearch(term: string) {
    this.store.searchQuery.set(term);
  }

  clearSearch() {
    this.store.searchQuery.set('');
  }

  openProduct(product: Product) {
    this.store.openProductPage(product);
  }

  orderNow(product: Product) {
    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to place an order.');
      return;
    }
    const v = this.getActiveVariant(product);
    this.store.addToCart(product, 1, v);
    this.store.setActiveView('checkout');
  }

  addToCart(product: Product) {
    const v = this.getActiveVariant(product);
    this.store.addToCart(product, 1, v);
  }

  goToCatalog() {
    this.store.setActiveView('store');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
