import { Component, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../../services/store.service';
import { Product } from '../../../models/product.model';
import { ProductListQuery } from '../../../services/api.service';

@Component({
  selector: 'app-admin-products',
  imports: [CommonModule],
  templateUrl: './admin-products.component.html',
  styleUrl: './admin-products.component.css'
})
export class AdminProductsComponent implements OnDestroy {
  store = inject(StoreService);
  readonly pageSize = 20;

  // Filters are applied by the backend; none of these scan a downloaded catalog.
  searchQuery = signal<string>('');
  debouncedSearch = signal<string>('');
  selectedCategory = signal<string>('all');
  selectedBrand = signal<string>('all');
  selectedSubCategory = signal<string>('all');
  selectedBannerFilter = signal<'all' | 'banner' | 'catalog'>('all');
  selectedStockFilter = signal<'all' | 'in-stock' | 'low-stock' | 'out-of-stock'>('all');
  selectedTierFilter = signal<string>('all');
  selectedArchiveFilter = signal<'active' | 'archived' | 'all'>('active');
  sortBy = signal<'default' | 'price-asc' | 'price-desc' | 'name-asc' | 'stock-desc'>('default');

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Deep links from taxonomy cards set these shared filters.
    effect(() => {
      const cat = this.store.adminProductCategoryFilter();
      if (cat !== undefined && this.selectedCategory() !== cat) this.selectedCategory.set(cat);
      const brand = this.store.adminProductBrandFilter();
      if (brand !== undefined && this.selectedBrand() !== brand) this.selectedBrand.set(brand);
      const stock = this.store.adminProductStockFilter();
      if ((stock === 'in-stock' || stock === 'low-stock' || stock === 'out-of-stock') &&
          this.selectedStockFilter() !== stock) {
        this.selectedStockFilter.set(stock);
      }
    });

    // Any filter change fetches page 1 from the server.
    effect(() => {
      const query = this.buildQuery();
      untracked(() => { void this.store.loadAdminProducts({ ...query, page: 1, limit: this.pageSize }); });
    });

    void this.store.loadAdminBannerProducts();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  featuredBannerProducts = computed(() => this.store.adminBannerProducts());

  availableCategories = computed(() => {
    const map = new Map<string, string>();
    map.set('watches', 'Watches & Timepieces');
    map.set('fragrances', 'Perfumes & Fragrances');
    map.set('jewelry', 'Fine Jewelry & Gems');
    map.set('apparel', 'Apparel & Couture');
    map.set('electronics', 'Audio & Acoustics');
    this.store.adminProductFilterOptions().categories.forEach(category => {
      if (category && !map.has(category)) {
        map.set(category, category.charAt(0).toUpperCase() + category.slice(1));
      }
    });
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  });

  availableBrands = computed(() => this.store.adminProductFilterOptions().brands);

  availableSubCategories = computed(() => this.store.adminProductFilterOptions().subCategories);

  filteredProducts = computed(() => this.store.adminProducts());
  totalProductsCount = computed(() => this.store.adminProductSummary().total);
  bannerCount = computed(() => this.store.adminProductSummary().banner);
  lowStockCount = computed(() => this.store.adminProductSummary().lowStock);

  totalPages = computed(() => Math.max(1, this.store.adminProductPage().pages || 1));
  pageNumbers = computed(() => {
    const total = this.totalPages();
    const current = this.store.adminProductPage().page;
    const start = Math.max(1, Math.min(current - 2, total - 4));
    const end = Math.min(total, start + 4);
    return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  });
  showingFrom = computed(() => {
    const page = this.store.adminProductPage();
    return page.total === 0 ? 0 : ((page.page - 1) * page.limit) + 1;
  });
  showingTo = computed(() => {
    const page = this.store.adminProductPage();
    return Math.min(page.page * page.limit, page.total);
  });

  activeFiltersCount = computed(() => {
    let count = 0;
    if (this.debouncedSearch().trim()) count++;
    if (this.selectedCategory() !== 'all') count++;
    if (this.selectedBrand() !== 'all') count++;
    if (this.selectedSubCategory() !== 'all') count++;
    if (this.selectedBannerFilter() !== 'all') count++;
    if (this.selectedStockFilter() !== 'all') count++;
    if (this.selectedTierFilter() !== 'all') count++;
    if (this.selectedArchiveFilter() !== 'active') count++;
    if (this.sortBy() !== 'default') count++;
    return count;
  });

  onCategoryChange(category: string) {
    this.selectedCategory.set(category);
    this.store.adminProductCategoryFilter.set(category);
    this.selectedSubCategory.set('all');
  }

  onBrandChange(brand: string) {
    this.selectedBrand.set(brand);
    this.store.adminProductBrandFilter.set(brand);
  }

  onSubCategoryChange(subCategory: string) {
    this.selectedSubCategory.set(subCategory);
  }

  onSearchInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.debouncedSearch.set(value.trim());
      this.searchTimer = null;
    }, 300);
  }

  clearSearch() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = null;
    this.searchQuery.set('');
    this.debouncedSearch.set('');
  }

  resetFilters() {
    this.clearSearch();
    this.selectedCategory.set('all');
    this.store.adminProductCategoryFilter.set('all');
    this.selectedBrand.set('all');
    this.store.adminProductBrandFilter.set('all');
    this.selectedSubCategory.set('all');
    this.selectedBannerFilter.set('all');
    this.selectedStockFilter.set('all');
    this.selectedTierFilter.set('all');
    this.selectedArchiveFilter.set('active');
    this.sortBy.set('default');
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages() || page === this.store.adminProductPage().page) return;
    void this.store.loadAdminProducts({ ...this.buildQuery(), page, limit: this.pageSize });
  }

  previousPage() {
    this.goToPage(this.store.adminProductPage().page - 1);
  }

  nextPage() {
    this.goToPage(this.store.adminProductPage().page + 1);
  }

  toggleBanner(productId: string) {
    this.store.toggleBannerFeatured(productId);
  }

  editBanner(product: Product) {
    this.store.openProductModal(product, 'banner');
  }

  openProductModal(product?: Product, tab: 'identity' | 'pricing' | 'variants' | 'delivery' | 'banner' = 'identity') {
    this.store.openProductModal(product, tab);
  }

  openAddModal() {
    this.store.openProductModal(undefined, 'identity');
  }

  viewProductLandingPage(product: Product) {
    this.store.selectedProduct.set(product);
    this.store.setActiveView('product-detail');
  }

  onQuickBannerUpload(event: Event, product: Product) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    void this.store.updateProduct(product.id, { showOnBanner: true }, { banners: { desktop: file } });
    input.value = '';
  }

  async deleteProduct(product: Product) {
    if (confirm(`Archive "${product.name}"? It will leave the storefront but stay restorable.`)) {
      await this.store.deleteProduct(product.id);
    }
  }

  async restoreProduct(product: Product) {
    if (confirm(`Restore "${product.name}" to the active catalog?`)) {
      await this.store.restoreProduct(product.id);
    }
  }

  async purgeProduct(product: Product) {
    const typed = prompt(
      `Permanent deletion removes "${product.name}" and its local media forever.\nType DELETE to continue.`
    );
    if (typed !== 'DELETE') return;
    await this.store.purgeProduct(product.id);
  }

  private buildQuery(): ProductListQuery {
    const query: ProductListQuery = {};
    if (this.debouncedSearch().trim()) query.search = this.debouncedSearch().trim();
    if (this.selectedCategory() !== 'all') query.category = this.selectedCategory();
    if (this.selectedBrand() !== 'all') query.brand = this.selectedBrand();
    if (this.selectedSubCategory() !== 'all') query.subCategory = this.selectedSubCategory();
    if (this.selectedTierFilter() !== 'all') query.tier = this.selectedTierFilter();
    const stock = this.selectedStockFilter();
    if (stock !== 'all') query.stockStatus = stock;
    if (this.selectedBannerFilter() !== 'all') query.showOnBanner = this.selectedBannerFilter() === 'banner';
    if (this.selectedArchiveFilter() === 'archived') query.archived = true;
    if (this.selectedArchiveFilter() === 'all') query.includeArchived = true;
    const sort = this.sortBy();
    if (sort !== 'default') query.sortBy = sort;
    return query;
  }
}
