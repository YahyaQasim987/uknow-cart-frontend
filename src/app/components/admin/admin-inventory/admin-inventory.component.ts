import { Component, computed, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../../services/store.service';
import { Product } from '../../../models/product.model';

interface InventoryViewItem {
  id: string | number;
  product_id: string;
  variant_id?: string | number | null;
  name: string;
  sku: string;
  category_id: string;
  stock: number;
  reserved_stock: number;
  available_stock: number;
  price: number;
  item_type: 'product' | 'variant';
  isLowStock: boolean;
  product?: Product;
}

@Component({
  selector: 'app-admin-inventory',
  imports: [CommonModule],
  templateUrl: './admin-inventory.component.html',
  styleUrl: './admin-inventory.component.css'
})
export class AdminInventoryComponent {
  store = inject(StoreService);

  stockFilter = signal<'all' | 'low-stock' | 'out-of-stock' | 'healthy'>('all');
  inventoryItems = computed<InventoryViewItem[]>(() =>
    this.store.inventoryLevels().map(item => ({
      ...item,
      product: this.store.products().find(product => product.id === item.product_id)
    }))
  );

  constructor() {
    effect(() => {
      const sf = this.store.adminProductStockFilter();
      if (sf === 'low-stock' || sf === 'out-of-stock' || sf === 'healthy' || sf === 'all') {
        this.stockFilter.set(sf);
      }
    });
  }

  totalUnits = computed(() => {
    return this.inventoryItems().reduce((sum, item) => sum + item.stock, 0);
  });

  lowStockCount = computed(() => {
    return this.inventoryItems().filter(item => item.available_stock > 0 && item.available_stock <= 5).length;
  });

  depletedStockCount = computed(() => {
    return this.inventoryItems().filter(item => item.available_stock === 0).length;
  });

  healthyStockCount = computed(() => {
    return this.inventoryItems().filter(item => item.available_stock > 5).length;
  });

  filteredProducts = computed(() => {
    const list = this.inventoryItems();
    const filter = this.stockFilter();
    if (filter === 'low-stock') {
      return list.filter(item => item.available_stock > 0 && item.available_stock <= 5);
    }
    if (filter === 'out-of-stock') {
      return list.filter(item => item.available_stock === 0);
    }
    if (filter === 'healthy') {
      return list.filter(item => item.available_stock > 5);
    }
    return list;
  });

  setStockFilter(filter: 'all' | 'low-stock' | 'out-of-stock' | 'healthy') {
    this.stockFilter.set(filter);
    this.store.adminProductStockFilter.set(filter);
  }

  adjustStock(item: InventoryViewItem, delta: number) {
    if (item.available_stock + delta < 0) return;
    void this.store.adjustInventory(
      item.product_id,
      delta,
      'Manual admin inventory adjustment',
      item.variant_id ? String(item.variant_id) : undefined
    );
  }
}
