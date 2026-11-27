import { Component, inject, signal, computed, effect, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { ExternalProductComparisonService } from '../../services/external-comparison.service';
import { Product, ProductCategory } from '../../models/product.model';
import { ComparisonMode, ExternalProductOffer } from '../../models/comparison.model';

@Component({
  selector: 'app-product-comparison-modal',
  imports: [CommonModule],
  templateUrl: './product-comparison-modal.component.html',
  styleUrl: './product-comparison-modal.component.css',
  host: {
    '(document:keydown.escape)': 'onEscapePress()',
    '(document:click)': 'onDocumentClick($event)'
  }
})
export class ProductComparisonModalComponent {
  store = inject(StoreService);
  externalComparison = inject(ExternalProductComparisonService);
  private el = inject(ElementRef);

  // Slot currently selecting a replacement or second product (0, 1, or 'external')
  openSelectorSlot = signal<0 | 1 | 'external' | null>(null);
  productSearchTerm = signal<string>('');
  selectedCategoryFilter = signal<string>('all');

  categories: { id: string; label: string }[] = [
    { id: 'all', label: 'All Catalog' },
    { id: 'watches', label: 'Watches' },
    { id: 'fragrances', label: 'Fragrances' },
    { id: 'apparel', label: 'Apparel' },
    { id: 'footwear', label: 'Footwear' },
    { id: 'accessories', label: 'Accessories' }
  ];

  constructor() {
    effect(() => {
      const isOpen = this.store.isComparisonOpen();
      const mode = this.store.comparisonMode();
      if (isOpen && mode === 'other_websites') {
        const anchor = this.externalAnchor();
        if (anchor) {
          const lastRes = this.externalComparison.lastComparisonResult();
          if (!lastRes || lastRes.productId !== anchor.id) {
            this.externalComparison.fetchExternalOffers(anchor);
          }
        }
      }
    });
  }

  // Products in comparison (up to 2)
  prodA = computed<Product | null>(() => {
    const list = this.store.comparisonProducts();
    return list.length > 0 ? list[0] : null;
  });

  prodB = computed<Product | null>(() => {
    const list = this.store.comparisonProducts();
    return list.length > 1 ? list[1] : null;
  });

  // Anchor product for external / competitor comparison
  externalAnchor = computed<Product | null>(() => {
    const explicit = this.externalComparison.anchorProduct();
    if (explicit) return explicit;
    const firstComp = this.prodA();
    if (firstComp) return firstComp;
    const all = this.store.products();
    return all.length > 0 ? all[0] : null;
  });

  // Filtered available products for selection dropdown
  selectableProducts = computed(() => {
    const currentIds = this.store.comparisonProducts().map(p => p.id);
    const search = (this.productSearchTerm() || '').toLowerCase().trim();
    const cat = this.selectedCategoryFilter();

    return this.store.products().filter(p => {
      if (this.openSelectorSlot() !== 'external' && currentIds.includes(p.id)) return false;
      if (cat !== 'all' && p.category !== cat) return false;
      if (!search) return true;
      return (
        (p.name && p.name.toLowerCase().includes(search)) ||
        (p.brand && p.brand.toLowerCase().includes(search)) ||
        (p.category && p.category.toLowerCase().includes(search))
      );
    });
  });

  // Competitor Comparison Offers
  externalOffers = computed<ExternalProductOffer[]>(() => {
    const res = this.externalComparison.lastComparisonResult();
    return res?.matches || [];
  });

  // Best savings computed against competitor offers
  bestExternalSavings = computed(() => {
    const anchor = this.externalAnchor();
    if (!anchor) return null;
    const offers = this.externalOffers();
    if (!offers || offers.length === 0) return null;
    const higherOffers = offers.filter(o => (o.pricePKR || o.price) > anchor.price);
    if (higherOffers.length === 0) return null;
    const maxDiff = Math.max(...higherOffers.map(o => (o.pricePKR || o.price) - anchor.price));
    return {
      amount: maxDiff,
      percent: Math.round((maxDiff / anchor.price) * 100)
    };
  });

  // Calculations for side-by-side comparison
  priceDiff = computed(() => {
    const a = this.prodA();
    const b = this.prodB();
    if (!a || !b) return null;
    const diff = a.price - b.price;
    if (diff === 0) return { text: 'Identical price', winner: null };
    if (diff < 0) {
      return {
        text: `${a.name} is ${this.store.formatPrice(Math.abs(diff))} less`,
        cheaper: 'A',
        diffAmount: Math.abs(diff)
      };
    }
    return {
      text: `${b.name} is ${this.store.formatPrice(diff)} less`,
      cheaper: 'B',
      diffAmount: diff
    };
  });

  ratingDiff = computed(() => {
    const a = this.prodA();
    const b = this.prodB();
    if (!a || !b) return null;
    if (a.rating === b.rating) return { text: 'Equal rating', winner: null };
    if (a.rating > b.rating) {
      return {
        text: `${a.name} has a higher rating (+${(a.rating - b.rating).toFixed(1)} ★)`,
        higher: 'A'
      };
    }
    return {
      text: `${b.name} has a higher rating (+${(b.rating - a.rating).toFixed(1)} ★)`,
      higher: 'B'
    };
  });

  discountPercent(product: Product): number {
    if (product.originalPrice && product.originalPrice > product.price) {
      return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
    }
    if (product.discountValue && product.discountType === 'percentage') {
      return product.discountValue;
    }
    return 0;
  }

  getSavingsPercent(offerPrice: number, ourPrice: number): number {
    if (ourPrice <= 0) return 0;
    return Math.round(((offerPrice - ourPrice) / ourPrice) * 100);
  }

  // Actions
  setMode(mode: ComparisonMode) {
    this.store.comparisonMode.set(mode);
    this.openSelectorSlot.set(null);
    if (mode === 'other_websites') {
      const anchor = this.externalAnchor();
      if (anchor) {
        this.externalComparison.fetchExternalOffers(anchor);
      }
    }
  }

  closeModal() {
    this.store.closeComparisonModal();
    this.openSelectorSlot.set(null);
  }

  removeFromCompare(productId: string) {
    this.store.removeFromCompare(productId);
  }

  clearAll() {
    this.store.clearCompare();
    this.closeModal();
  }

  addToCart(product: Product) {
    this.store.addToCart(product, 1);
  }

  buyNow(product: Product) {
    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to place an order.');
      return;
    }
    this.store.addToCart(product, 1);
    this.closeModal();
    this.store.isCheckoutOpen.set(true);
  }

  viewDetails(product: Product) {
    this.closeModal();
    this.store.openProductPage(product);
  }

  toggleSelector(slot: 0 | 1 | 'external') {
    if (this.openSelectorSlot() === slot) {
      this.openSelectorSlot.set(null);
    } else {
      this.openSelectorSlot.set(slot);
      this.productSearchTerm.set('');
      this.selectedCategoryFilter.set('all');
    }
  }

  selectProduct(slot: 0 | 1 | 'external', product: Product) {
    if (slot === 'external') {
      this.externalComparison.setAnchorProduct(product);
    } else {
      this.store.setCompareProduct(slot, product);
    }
    this.openSelectorSlot.set(null);
    this.productSearchTerm.set('');
  }

  onSearchInput(event: Event) {
    const input = event.target as HTMLInputElement;
    this.productSearchTerm.set(input.value);
  }

  setCategoryFilter(catId: string) {
    this.selectedCategoryFilter.set(catId);
  }

  onEscapePress() {
    if (this.store.isComparisonOpen()) {
      this.closeModal();
    }
  }

  onDocumentClick(event: MouseEvent) {
    if (this.openSelectorSlot() !== null) {
      const clickedInside = this.el.nativeElement.querySelector('.product-picker-dropdown')?.contains(event.target as Node);
      const clickedTrigger = (event.target as HTMLElement).closest('.selector-trigger');
      if (!clickedInside && !clickedTrigger) {
        this.openSelectorSlot.set(null);
      }
    }
  }
}
