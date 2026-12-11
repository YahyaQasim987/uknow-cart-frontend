import { Component, inject, input, effect, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { StoreService } from '../../services/store.service';
import { CategoryBarComponent } from '../category-bar/category-bar.component';
import { ProductGridComponent } from '../product-grid/product-grid.component';
import { parseCatalogUrl } from '../../utils/catalog-url.helper';

@Component({
  selector: 'app-shop-page',
  standalone: true,
  imports: [CommonModule, CategoryBarComponent, ProductGridComponent],
  templateUrl: './shop-page.component.html',
  styleUrl: './shop-page.component.css'
})
export class ShopPageComponent implements OnInit {
  store = inject(StoreService);
  private route = inject(ActivatedRoute);
  // Query-param navigations (price range, sort, search) also need a fresh API page.
  private queryParamMap = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap
  });

  // Router inputs from route parameters e.g. /shop/page-:page, /category/:category/:subCategory, /brand/:brand
  page = input<string>();
  category = input<string>();
  subCategory = input<string>();
  brand = input<string>();

  ngOnInit() {
    // Scroll to top whenever this component is freshly mounted (new route navigation to shop)
    // This fires only on genuine navigation — NOT on filter changes (filters use replaceUrl which
    // keeps the same component instance alive without re-mounting it)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  constructor() {
    effect(() => {
      this.queryParamMap();

      // Pagination & hierarchical route sync
      let p = this.page();
      let cat = this.category();
      let sub = this.subCategory();
      let br = this.brand();

      // Guard: If brand is 'shop' or starts with 'page-', this was a route segment for page or shop
      if (br === 'shop') {
        if (cat && (cat.startsWith('page-') || /^\d+$/.test(cat))) {
          p = cat;
          cat = undefined;
        }
        br = undefined;
      } else if (br && (br.startsWith('page-') || /^\d+$/.test(br))) {
        p = br;
        br = undefined;
      }

      // Guard: If category is 'shop', page-N, or number, it's not a product category
      if (cat === 'shop') {
        cat = undefined;
      } else if (cat && (cat.startsWith('page-') || /^\d+$/.test(cat))) {
        p = cat;
        cat = undefined;
      }

      const queryParams = this.route.snapshot.queryParams;

      const parsed = parseCatalogUrl(
        { category: cat, subCategory: sub, brand: br, page: p },
        queryParams,
        this.store.products(),
        this.store.categories(),
        this.store.catalogMaxPrice(),
        this.store.catalogCategories().flatMap(category =>
          (category.subCategories || []).map(sub => sub.name)
        )
      );

      // Rehydrate store catalog signals from URL as source of truth
      this.store.activeCategory.set(parsed.category);
      this.store.selectedSubCategory.set(parsed.subCategory);
      this.store.selectedBrand.set(parsed.brand);
      this.store.shopPage.set(parsed.page);

      if (parsed.minPrice !== undefined && parsed.minPrice >= 0) {
        this.store.minPrice.set(parsed.minPrice);
      }
      if (parsed.maxPrice !== undefined && parsed.maxPrice > 0) {
        this.store.maxPrice.set(parsed.maxPrice);
      }
      if (parsed.luxuryTier && parsed.luxuryTier !== 'all') {
        this.store.selectedLuxuryTier.set(parsed.luxuryTier);
      }
      if (parsed.sortBy && parsed.sortBy !== 'relevance') {
        this.store.sortBy.set(parsed.sortBy as any);
      }
      if (parsed.searchQuery !== undefined && parsed.searchQuery.trim()) {
        this.store.searchQuery.set(parsed.searchQuery);
      }

      this.store.activeView.set('shop');

      // Fetch just this page (12 products) from the backend instead of the whole catalog.
      void this.store.loadShopPage(parsed.page);
    });
  }

  goToHome() {
    this.store.setActiveView('store');
  }
}

