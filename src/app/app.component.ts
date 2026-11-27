import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { StoreService } from './services/store.service';
import { SeoService } from './services/seo.service';
import { HeaderComponent } from './components/header/header.component';
import { CartDrawerComponent } from './components/cart-drawer/cart-drawer.component';
import { CheckoutModalComponent } from './components/checkout-modal/checkout-modal.component';
import { WishlistModalComponent } from './components/wishlist-modal/wishlist-modal.component';
import { AuthModalComponent } from './components/auth-modal/auth-modal.component';
import { ClientReviewsModalComponent } from './components/client-reviews-modal/client-reviews-modal.component';
import { VoiceSearchModalComponent } from './components/voice-search-modal/voice-search-modal.component';
import { BottomNavComponent } from './components/bottom-nav/bottom-nav.component';
import { SettingsService } from './services/settings.service';
import { RealtimeService } from './services/realtime.service';

@Component({
  selector: 'app-root',
  imports: [
    CommonModule,
    RouterOutlet,
    HeaderComponent,
    CartDrawerComponent,
    CheckoutModalComponent,
    WishlistModalComponent,
    AuthModalComponent,
    ClientReviewsModalComponent,
    VoiceSearchModalComponent,
    BottomNavComponent
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  store = inject(StoreService);
  seo = inject(SeoService);
  settings = inject(SettingsService);
  router = inject(Router);
  private realtime = inject(RealtimeService);

  isAdminRoute = signal<boolean>(false);
  isCategoriesRoute = signal<boolean>(false);

  constructor() {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      const url = event.urlAfterRedirects || event.url || '';
      const isAdmin = url.includes('/admin-panel') || url.includes('/u-know/admin-panel');
      this.isAdminRoute.set(isAdmin);
      this.isCategoriesRoute.set(url.startsWith('/categories'));
      if (isAdmin) {
        this.store.activeView.set('admin');
      }
    });
  }

  ngOnInit() {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      const isAdmin = path.includes('/admin-panel') || path.includes('/u-know/admin-panel');
      this.isAdminRoute.set(isAdmin);
      this.isCategoriesRoute.set(path.startsWith('/categories'));
      if (isAdmin) {
        this.store.activeView.set('admin');
      }
    }
  }
}

