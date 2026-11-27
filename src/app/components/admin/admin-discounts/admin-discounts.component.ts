import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { Product } from '../../../models/product.model';

@Component({
  selector: 'app-admin-discounts',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-discounts.component.html',
  styleUrl: './admin-discounts.component.css'
})
export class AdminDiscountsComponent {
  store = inject(StoreService);

  // Discount Target Mode: 'single' (select product) | 'all' (all products) | 'category' (department)
  targetMode = signal<'single' | 'all' | 'category'>('single');
  selectedProductId = signal<string>('');
  selectedCategory = signal<string>('watches');

  discountType = signal<'percentage' | 'fixed'>('percentage');
  discountValue = signal<number>(15);

  productSearchQuery = signal<string>('');
  successBannerMessage = signal<string | null>(null);

  // Currently selected product
  selectedProduct = computed<Product | undefined>(() => {
    const id = this.selectedProductId();
    if (!id) {
      // Default to first product if none selected
      return this.store.products()[0];
    }
    return this.store.products().find(p => p.id === id) || this.store.products()[0];
  });

  // Filtered products list for product search dropdown
  filteredProducts = computed<Product[]>(() => {
    const q = this.productSearchQuery().trim().toLowerCase();
    const all = this.store.products();
    if (!q) return all;
    return all.filter(p => 
      p.name.toLowerCase().includes(q) || 
      (p.brand && p.brand.toLowerCase().includes(q)) || 
      p.category.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q)
    );
  });

  // Live calculation preview
  calculatedPreview = computed(() => {
    const prod = this.selectedProduct();
    if (!prod) return { basePrice: 0, newPrice: 0, savings: 0, pct: 0 };

    const basePrice = prod.originalPrice || prod.price;
    const type = this.discountType();
    const val = Math.max(0, Number(this.discountValue()) || 0);

    let newPrice = basePrice;
    let savings = 0;
    let pct = 0;

    if (type === 'percentage') {
      pct = Math.min(95, val);
      savings = Math.round(basePrice * (pct / 100));
      newPrice = Math.max(1, basePrice - savings);
    } else {
      savings = Math.min(basePrice - 1, val);
      newPrice = Math.max(1, basePrice - savings);
      pct = Math.round((savings / basePrice) * 100);
    }

    return { basePrice, newPrice, savings, pct };
  });

  // Products currently on sale
  discountedProducts = computed<Product[]>(() => {
    return this.store.products().filter(p => 
      (p.discountValue && p.discountValue > 0) || (p.originalPrice && p.originalPrice > p.price)
    );
  });

  onSelectProductById(id: string) {
    this.selectedProductId.set(id);
    const prod = this.store.products().find(p => p.id === id);
    if (prod) {
      if (prod.discountType) {
        this.discountType.set(prod.discountType);
      }
      if (prod.discountValue) {
        this.discountValue.set(prod.discountValue);
      }
    }
  }

  selectProduct(prod: Product) {
    this.selectedProductId.set(prod.id);
    if (prod.discountType) {
      this.discountType.set(prod.discountType);
    }
    if (prod.discountValue) {
      this.discountValue.set(prod.discountValue);
    }
  }

  setPresetDiscount(val: number, type: 'percentage' | 'fixed') {
    this.discountType.set(type);
    this.discountValue.set(val);
  }

  applyDiscount() {
    const mode = this.targetMode();
    const type = this.discountType();
    const val = Number(this.discountValue()) || 0;

    if (val <= 0) {
      this.successBannerMessage.set('Please enter a valid discount amount or percentage.');
      setTimeout(() => this.successBannerMessage.set(null), 3000);
      return;
    }

    if (mode === 'single') {
      const prod = this.selectedProduct();
      if (!prod) return;
      this.store.applyProductDiscount(prod.id, type, val);
      const preview = this.calculatedPreview();
      const cutText = type === 'percentage' ? `${val}%` : `PKR ${val}`;
      this.successBannerMessage.set(
        `✅ Discount applied! New price for "${prod.name}" after ${cutText} off is ${this.store.formatPKR(preview.newPrice)}.`
      );
    } else if (mode === 'category') {
      this.store.applyBulkDiscount(this.selectedCategory(), type, val);
      this.successBannerMessage.set(
        `✅ Discount successfully applied to all products in category "${this.selectedCategory().toUpperCase()}"!`
      );
    } else {
      this.store.applyBulkDiscount('all', type, val);
      this.successBannerMessage.set(
        `✅ Discount successfully applied across all catalog items (${this.store.products().length} products)!`
      );
    }

    setTimeout(() => {
      this.successBannerMessage.set(null);
    }, 4500);
  }

  removeDiscount(productId: string) {
    const prod = this.store.products().find(p => p.id === productId);
    this.store.removeProductDiscount(productId);
    if (prod) {
      this.successBannerMessage.set(`Discount removed from "${prod.name}".`);
      setTimeout(() => this.successBannerMessage.set(null), 3500);
    }
  }
}
