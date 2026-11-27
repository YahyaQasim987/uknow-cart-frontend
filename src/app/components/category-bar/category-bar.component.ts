import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { ProductCategory } from '../../models/product.model';

@Component({
  selector: 'app-category-bar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './category-bar.component.html',
  styleUrl: './category-bar.component.css'
})
export class CategoryBarComponent {
  store = inject(StoreService);

  isCatalogDirectoryOpen = signal<boolean>(false);

  toggleCatalogDirectory() {
    this.isCatalogDirectoryOpen.update(v => !v);
  }

  closeCatalogDirectory() {
    this.isCatalogDirectoryOpen.set(false);
  }

  getCategoryCount(catId: string): number {
    const brand = this.store.selectedBrand();
    const facets = this.store.catalogFacets();
    const brandMatches = (value: string) => value.trim().toLowerCase() === brand.trim().toLowerCase();

    // Server-side counters stay accurate even though only 12 shop products are loaded.
    if (catId === 'all') {
      const total = brand === 'all'
        ? facets.categories.reduce((sum, category) => sum + category.count, 0)
        : facets.brandCategories.filter(pair => brandMatches(pair.brand)).reduce((sum, pair) => sum + pair.count, 0);
      if (total > 0) return total;
    } else if (brand === 'all') {
      const match = facets.categories.find(category => this.store.isCategoryMatch(catId, category.id));
      if (match) return match.count;
    } else {
      const match = facets.brandCategories.find(pair =>
        this.store.isCategoryMatch(catId, pair.category) && brandMatches(pair.brand)
      );
      if (match) return match.count;
    }

    // Fallback to the currently loaded page when facets are unavailable.
    if (catId === 'all') {
      return this.store.products().filter(product => brand === 'all' || brandMatches(product.brand || '')).length;
    }
    return this.store.products().filter(p =>
      this.store.isCategoryMatch(catId, p.category) &&
      (brand === 'all' || brandMatches(p.brand || ''))
    ).length;
  }

  selectCategory(catId: string) {
    this.store.selectCategory(catId, 'all', this.store.selectedBrand());
    this.scrollToProducts();
  }

  selectSubCategory(subCat: string) {
    this.store.selectSubCategory(subCat);
    this.scrollToProducts();
  }

  selectBrand(brand: string) {
    this.store.selectBrand(brand);
    this.scrollToProducts();
  }

  selectDepartmentAndSub(catId: string, subCat: string = 'all', brand: string = this.store.selectedBrand()) {
    this.store.selectCategory(catId, subCat, brand);
    this.isCatalogDirectoryOpen.set(false);
    this.scrollToProducts();
  }

  private scrollToProducts() {
    setTimeout(() => {
      const el = document.getElementById('catalog-section') || document.getElementById('collection-grid');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  }
}
