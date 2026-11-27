import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService } from '../../services/store.service';

@Component({
  selector: 'app-bottom-nav',
  imports: [CommonModule],
  templateUrl: './bottom-nav.component.html',
  styleUrl: './bottom-nav.component.css'
})
export class BottomNavComponent {
  store = inject(StoreService);
  private router = inject(Router);

  // Available currencies
  currencies = [
    { code: 'PKR' as const, label: 'PKR', symbol: 'Rs.' },
    { code: 'USD' as const, label: 'USD', symbol: '$' },
    { code: 'AED' as const, label: 'AED', symbol: 'AED' }
  ];

  // Account menu sheet state
  isAccountSheetOpen = signal<boolean>(false);

  // Dynamic active tab index for moving curved notch:
  // 0: Home, 1: Categories, 2: Shop, 3: Cart, 4: Account
  activeIndex = computed<number>(() => {
    if (this.isAccountSheetOpen()) return 4;
    const view = this.store.activeView();
    if (view === 'categories') return 1;
    if (view === 'shop') return 2;
    if (view === 'cart') return 3;
    if (view === 'store') return 0;
    return 0;
  });

  onActiveClick() {
    const idx = this.activeIndex();
    if (idx === 0) this.goToHome();
    else if (idx === 1) this.goToCategories();
    else if (idx === 2) this.goToShop();
    else if (idx === 3) this.goToCart();
    else if (idx === 4) this.toggleAccountSheet();
  }

  toggleAccountSheet() {
    this.isAccountSheetOpen.update(v => !v);
  }

  closeAccountSheet() {
    this.isAccountSheetOpen.set(false);
  }

  selectCurrency(curr: 'PKR' | 'USD' | 'EUR' | 'GBP' | 'AED') {
    this.store.setCurrency(curr);
  }

  goToHome() {
    this.closeAccountSheet();
    this.store.setActiveView('store');
  }

  goToCategories() {
    this.closeAccountSheet();
    this.store.goToCategories();
  }

  goToShop() {
    this.closeAccountSheet();
    this.store.shopPage.set(1);
    this.store.activeView.set('shop');
    // Navigate with router.navigate to push a proper history entry (Back button works)
    this.router.navigate(['/shop', 'page-1']);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  goToCart() {
    this.closeAccountSheet();
    this.store.setActiveView('cart');
  }

  goToOrders() {
    this.closeAccountSheet();
    this.store.openOrderHistory();
  }

  goToWishlist() {
    this.closeAccountSheet();
    this.store.setActiveView('wishlist');
  }

  goToFeedback() {
    this.closeAccountSheet();
    this.store.isFeedbackOpen.set(true);
  }

  goToAdmin() {
    this.closeAccountSheet();
    this.store.setActiveView('admin');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  openAuth(mode: 'login' | 'signup') {
    this.closeAccountSheet();
    this.store.authMode.set(mode);
    this.store.isAuthModalOpen.set(true);
  }

  toggleTheme() {
    this.store.toggleTheme();
  }
}
