import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';

@Component({
  selector: 'app-mobile-categories',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './mobile-categories.component.html',
  styleUrl: './mobile-categories.component.css'
})
export class MobileCategoriesComponent {
  store = inject(StoreService);

  // Active selected category in the left vertical rail
  selectedCatId = signal<string>('all');

  // Currently selected department data
  selectedDepartment = computed(() => {
    const id = this.selectedCatId();
    if (id === 'all') {
      return null;
    }
    return this.store.departmentsCatalog().find(d => d.id === id) || null;
  });

  // Images for sub-categories
  getSubcategoryImage(deptId: string, subName: string): string {
    const custom = this.store.getSubCategoryImage(subName);
    if (custom) return custom;
    const prods = this.store.products();
    const match = prods.find(p => 
      this.store.isCategoryMatch(deptId, p.category) && 
      (p.subCategory || '').toLowerCase() === (subName || '').toLowerCase() &&
      p.images && p.images.length > 0
    );
    if (match && match.images[0]) {
      return match.images[0];
    }
    // Fallback to department image
    const dept = this.store.departmentsCatalog().find(d => d.id === deptId);
    return dept?.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80';
  }

  // Select Rail category
  selectRailCategory(catId: string) {
    this.selectedCatId.set(catId);
  }

  // Navigate to shop with filtered subcategory
  chooseSubCategory(deptId: string, subCategory: string = 'all', brand: string = 'all') {
    this.store.selectCategory(deptId, subCategory, brand);
    this.store.goToShop();
  }

  // Back to home
  goBack() {
    this.store.setActiveView('store');
  }
}
