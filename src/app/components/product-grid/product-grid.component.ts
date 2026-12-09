import { Component, inject, signal, computed, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService, ProductSortOption } from '../../services/store.service';
import { AdsService } from '../../services/ads.service';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ProductCardSkeletonComponent } from '../product-card/product-card-skeleton.component';
import { InFeedAdCardComponent } from '../in-feed-ad-card/in-feed-ad-card.component';
import { DealFeedCardComponent } from '../deal-feed-card/deal-feed-card.component';
import { Product } from '../../models/product.model';
import { Deal } from '../../models/deal.model';

export type GridFeedItem =
  | { type: 'product'; product: Product }
  | { type: 'ad'; adIndex: number }
  | { type: 'deal'; deal: Deal };

@Component({
  selector: 'app-product-grid',
  imports: [CommonModule, ProductCardComponent, ProductCardSkeletonComponent, InFeedAdCardComponent, DealFeedCardComponent],
  templateUrl: './product-grid.component.html',
  styleUrl: './product-grid.component.css',
  host: {
    '(document:click)': 'onDocumentClick($event)'
  }
})
export class ProductGridComponent {
  store = inject(StoreService);
  adsService = inject(AdsService);
  router = inject(Router);
  private elementRef = inject(ElementRef);

  pageSize = this.store.shopPageSize;
  currentPage = this.store.shopPage;
  isSortDropdownOpen = signal<boolean>(false);
  isMobileFilterOpen = signal<boolean>(false);

  // Desktop sidebar dropdown accordions (toggleable on click, do not auto-close on selection)
  isBrandDropdownOpen = signal<boolean>(true);
  isCategoryDropdownOpen = signal<boolean>(true);
  isSubCategoryDropdownOpen = signal<boolean>(true);

  toggleBrandDropdown() {
    this.isBrandDropdownOpen.update(v => !v);
  }

  toggleCategoryDropdown() {
    this.isCategoryDropdownOpen.update(v => !v);
  }

  toggleSubCategoryDropdown() {
    this.isSubCategoryDropdownOpen.update(v => !v);
  }

  sortOptions: { value: ProductSortOption; label: string; description: string; icon: string }[] = [
    { value: 'relevance', label: 'Relevance', description: 'Curated boutique order & search match', icon: '✦' },
    { value: 'price-asc', label: 'Price: Low to High', description: 'Lowest price items first', icon: '↑' },
    { value: 'price-desc', label: 'Price: High to Low', description: 'Highest price masterworks first', icon: '↓' }
  ];

  currentSortLabel = computed(() => {
    const current = this.store.sortBy();
    const opt = this.sortOptions.find(o => o.value === current);
    return opt ? opt.label : 'Relevance';
  });

  getSortIcon(sort: ProductSortOption): string {
    const opt = this.sortOptions.find(o => o.value === sort);
    return opt ? opt.icon : '✦';
  }

  toggleSortDropdown() {
    this.isSortDropdownOpen.update(v => !v);
  }

  toggleMobileFilter() {
    this.isMobileFilterOpen.update(v => !v);
  }

  closeMobileFilter() {
    this.isMobileFilterOpen.set(false);
  }

  selectSort(sort: ProductSortOption) {
    this.store.setSortBy(sort);
    this.isSortDropdownOpen.set(false);
  }

  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const sortDropdown = this.elementRef.nativeElement.querySelector('#sort-dropdown-container');
    if (sortDropdown && !sortDropdown.contains(target)) {
      this.isSortDropdownOpen.set(false);
    }
  }

  totalPages = computed(() => {
    return Math.max(1, Math.ceil(this.store.shopTotal() / this.pageSize));
  });

  // Show only as many placeholders as this page can actually contain. Uses exact
  // facet / layout counts when available and falls back to 1 neutral placeholder
  // on a cold initial load instead of flashing 12 cards.
  expectedFilteredTotal = computed(() => {
    const cat = this.store.activeCategory();
    const sub = this.store.selectedSubCategory();
    const brand = this.store.selectedBrand();
    const tier = this.store.selectedLuxuryTier();
    const search = this.store.searchQuery().trim();
    const minPrice = this.store.minPrice();
    const maxPrice = this.store.maxPrice();
    const catalogMax = this.store.catalogMaxPrice();
    const hasPriceFilter = minPrice > 0 || (maxPrice > 0 && maxPrice < catalogMax);
    const hasNarrowFilter = sub !== 'all' || tier !== 'all' || Boolean(search) || hasPriceFilter;

    const baseTotal = Number(this.store.shopTotal()) || this.store.expectedShopTotal();
    if (cat === 'all' && brand === 'all' && !hasNarrowFilter) {
      return baseTotal;
    }

    const facets = this.store.catalogFacets();
    if (!hasNarrowFilter) {
      if (cat !== 'all' && brand !== 'all') {
        const match = facets.brandCategories.find(
          item => this.store.isCategoryMatch(cat, item.category) && item.brand.toLowerCase() === brand.toLowerCase()
        );
        if (match) return match.count;
      } else if (cat !== 'all') {
        const match = facets.categories.find(item => this.store.isCategoryMatch(cat, item.id));
        if (match) return match.count;
      } else if (brand !== 'all') {
        const match = facets.brands.find(item => item.name.toLowerCase() === brand.toLowerCase());
        if (match) return match.count;
      }
    }

    if (this.store.hasKnownLayoutCounts() && baseTotal <= 0) return 0;
    return 1;
  });

  skeletonCardCount = computed(() => {
    const total = this.expectedFilteredTotal();
    if (total <= 0) {
      return this.store.hasKnownLayoutCounts() ? 0 : 1;
    }
    const pageStart = (this.currentPage() - 1) * this.pageSize;
    return Math.max(0, Math.min(this.pageSize, total - pageStart));
  });

  skeletonCards = computed(() => Array.from({ length: this.skeletonCardCount() }, (_, index) => index));

  // The backend returns exactly one page (12 products) at a time.
  paginatedProducts = computed(() => this.store.shopProducts());

  // Deals the admin published to the shop grid (ads-style placement)
  feedDeals = computed<Deal[]>(() => this.store.deals()
    .filter(deal => deal.isActive !== false && (deal.placements || []).includes('shop_in_feed')));

  constructor() {
    if (this.store.deals().length === 0) void this.store.loadDeals();
  }

  gridFeedItems = computed<GridFeedItem[]>(() => {
    const prods = this.paginatedProducts();
    const items: GridFeedItem[] = [];
    const page = this.currentPage();
    const hasActiveAds = this.adsService.ads().some(a => a.status === 'active');
    const deals = this.feedDeals();

    prods.forEach((prod, index) => {
      items.push({ type: 'product', product: prod });

      // Deal cards sit between product cards, at the positions the admin picked
      if (index === 1 && deals[0]) {
        items.push({ type: 'deal', deal: deals[0] });
      } else if (index === 5 && prods.length > 6 && deals[1]) {
        items.push({ type: 'deal', deal: deals[1] });
      }

      // Intersperse ad cards naturally into the feed (e.g. after card 3 and card 7), just like YouTube & modern commerce feeds
      if (hasActiveAds) {
        if (index === 2 || (index === 6 && prods.length > 7)) {
          const adIndex = (page * 3) + (index === 2 ? 0 : 1);
          items.push({ type: 'ad', adIndex });
        }
      }
    });

    return items;
  });

  pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = Math.min(this.currentPage(), total);
    const windowSize = 7;
    let start = Math.max(1, current - Math.floor(windowSize / 2));
    const end = Math.min(total, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    const arr: number[] = [];
    for (let i = start; i <= end; i++) {
      arr.push(i);
    }
    return arr;
  });

  goToPage(p: number) {
    if (p >= 1 && p <= this.totalPages() && p !== this.currentPage()) {
      // Update the URL; ShopPageComponent reloads exactly that page from the API.
      this.store.shopPage.set(p);
      this.store.syncUrlWithActiveFilters(p, true);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  nextPage() {
    if (this.currentPage() < this.totalPages()) {
      this.goToPage(this.currentPage() + 1);
    }
  }

  prevPage() {
    if (this.currentPage() > 1) {
      this.goToPage(this.currentPage() - 1);
    }
  }

  private priceDebounceTimer: any = null;

  setQuickPrice(min: number, max: number) {
    const currentY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.store.setPriceRange(min, max);
    if (typeof window !== 'undefined' && currentY > 0) {
      setTimeout(() => window.scrollTo({ top: currentY, behavior: 'instant' }), 0);
    }
  }

  onMinChange(event: Event) {
    const val = Number((event.target as HTMLInputElement).value);
    const currentY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.store.minPrice.set(val);
    clearTimeout(this.priceDebounceTimer);
    this.priceDebounceTimer = setTimeout(() => {
      this.store.setPriceRange(val, this.store.maxPrice());
      if (typeof window !== 'undefined' && currentY > 0) {
        window.scrollTo({ top: currentY, behavior: 'instant' });
      }
    }, 150);
  }

  onMaxChange(event: Event) {
    const val = Number((event.target as HTMLInputElement).value);
    const currentY = typeof window !== 'undefined' ? window.scrollY : 0;
    this.store.maxPrice.set(val);
    clearTimeout(this.priceDebounceTimer);
    this.priceDebounceTimer = setTimeout(() => {
      this.store.setPriceRange(this.store.minPrice(), val);
      if (typeof window !== 'undefined' && currentY > 0) {
        window.scrollTo({ top: currentY, behavior: 'instant' });
      }
    }, 150);
  }
}
