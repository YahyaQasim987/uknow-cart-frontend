import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';

@Component({
  selector: 'app-cart-drawer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './cart-drawer.component.html',
  styleUrl: './cart-drawer.component.css'
})
export class CartDrawerComponent {
  store = inject(StoreService);

  inputCoupon = signal<string>('');
  couponError = signal<string>('');

  // Delivery is never free: the highest custom product fee wins, otherwise the
  // live standard fee (Rs. 350 by default) applies.
  shipping = computed(() => {
    const items = this.store.cart();
    if (items.length === 0) return 0;
    const customFees = items
      .map(item => Number(item.product.deliveryCharges))
      .filter(fee => Number.isFinite(fee) && fee > 0);
    return customFees.length ? Math.max(...customFees) : this.store.standardDeliveryFee();
  });

  tax = computed(() => 0);

  grandTotal = computed(() => {
    const sub = this.store.cartSubtotal();
    const discount = this.store.drawerDiscountAmount();
    const s = this.shipping();
    return Math.max(0, sub - discount + s);
  });

  async handleApplyCoupon(e: Event) {
    e.preventDefault();
    this.couponError.set('');
    const code = this.inputCoupon().trim();
    if (!code) return;

    const success = await this.store.applyCoupon(code);
    if (!success) {
      this.couponError.set('The backend could not validate this coupon. Check the code, minimum spend, and connection.');
    } else {
      this.inputCoupon.set('');
    }
  }

  handleRemoveCoupon() {
    this.store.removeCoupon();
  }

  handleProceedToCheckout() {
    this.store.isCartOpen.set(false);
    this.store.isCheckoutOpen.set(true);
  }

  openFullCartPage() {
    this.store.isCartOpen.set(false);
    this.store.setActiveView('cart');
  }

  updateQuantity(productId: string, delta: number, variantId?: string) {
    const item = this.store.cart().find(i => i.product.id === productId && i.selectedVariant?.id === variantId);
    if (item) {
      const next = item.quantity + delta;
      if (next <= 0) {
        this.store.removeFromCart(productId, variantId);
      } else {
        this.store.updateQuantity(productId, next, variantId);
      }
    }
  }
}
