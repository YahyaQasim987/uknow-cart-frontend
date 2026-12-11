import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';

@Component({
  selector: 'app-cart-page',
  imports: [CommonModule],
  templateUrl: './cart-page.component.html',
  styleUrl: './cart-page.component.css'
})
export class CartPageComponent {
  store = inject(StoreService);

  inputCoupon = signal<string>('');
  couponError = signal<string>('');

  tax = computed(() => 0);

  // Delivery is never free: highest custom product fee, else the city rate
  // (Karachi Rs. 200, all other cities the standard fee).
  shipping = computed(() => {
    const items = this.store.selectedCartItems();
    if (items.length === 0) return 0;
    const customFees = items
      .map(item => Number(item.product.deliveryCharges))
      .filter(fee => Number.isFinite(fee) && fee > 0);
    if (customFees.length) return Math.max(...customFees);
    const city = this.store.deliveryCity() || this.store.currentUser()?.city || '';
    return this.store.standardDeliveryFeeForCity(city);
  });

  deliveryCityLabel = computed(() => {
    const city = this.store.deliveryCity() || this.store.currentUser()?.city || '';
    return city ? `${city} delivery rate` : 'Nationwide delivery';
  });

  selectedGrandTotal = computed(() => {
    const sub = this.store.selectedCartSubtotal();
    const discount = this.store.discountAmount();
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

  onSelectAllChange(event: Event) {
    const checked = (event.target as HTMLInputElement).checked;
    this.store.selectAllCartItems(checked);
  }

  updateQuantity(productId: string, delta: number, variantId?: string) {
    const item = this.store.cart().find(i => i.product.id === productId && (!variantId || i.selectedVariant?.id === variantId));
    if (item) {
      const next = item.quantity + delta;
      if (next <= 0) {
        this.store.removeFromCart(productId, variantId);
      } else {
        this.store.updateQuantity(productId, next, variantId);
      }
    }
  }

  proceedToCheckout() {
    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to proceed to checkout.');
      return;
    }
    this.store.buyNowItem.set(null);
    if (this.store.selectedCartItems().length === 0) {
      this.store.addNotification('No Items Selected', 'Please select at least one item to proceed to checkout.');
      return;
    }
    this.store.navigateTo('checkout');
  }
}
