import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService } from '../../services/store.service';
import { AdsService } from '../../services/ads.service';
import { ProductCardComponent } from '../product-card/product-card.component';
import { ProductCardSkeletonComponent } from '../product-card/product-card-skeleton.component';
import { InFeedAdCardComponent } from '../in-feed-ad-card/in-feed-ad-card.component';
import { DealFeedCardComponent } from '../deal-feed-card/deal-feed-card.component';
import { Product } from '../../models/product.model';
import { Deal } from '../../models/deal.model';

export type ShowcaseFeedItem =
  | { type: 'product'; product: Product }
  | { type: 'ad'; adIndex: number }
  | { type: 'deal'; deal: Deal };

@Component({
  selector: 'app-home-showcase',
  imports: [CommonModule, ProductCardComponent, ProductCardSkeletonComponent, InFeedAdCardComponent, DealFeedCardComponent],
  templateUrl: './home-showcase.component.html',
  styleUrl: './home-showcase.component.css'
})
export class HomeShowcaseComponent {
  store = inject(StoreService);
  adsService = inject(AdsService);
  private router = inject(Router);

  isHomeLoading = computed(() => {
    return this.store.homeProductsLoading() && this.store.homeProducts().length === 0;
  });

  // Match the exact count of products configured for the main page.
  // On a cold first load before counts arrive, show only 1 neutral placeholder.
  skeletonCardCount = computed(() => {
    if (!this.store.hasKnownLayoutCounts()) return 1;
    return Math.max(0, Math.min(24, this.store.expectedHomeCount()));
  });

  skeletonCards = computed(() => {
    return Array.from({ length: this.skeletonCardCount() }, (_, index) => index);
  });

  // Deals the admin published to this page's product grid (ads-style placement)
  feedDeals = computed<Deal[]>(() => this.store.deals()
    .filter(deal => deal.isActive !== false && (deal.placements || []).includes('home_in_feed')));

  constructor() {
    if (this.store.deals().length === 0) void this.store.loadDeals();
  }

  showcaseFeedItems = computed<ShowcaseFeedItem[]>(() => {
    const products = this.store.homeProducts();
    const items: ShowcaseFeedItem[] = [];
    const hasActiveAds = this.adsService.ads().some(a => a.status === 'active');
    const deals = this.feedDeals();

    products.forEach((prod, index) => {
      items.push({ type: 'product', product: prod });

      // Interspersed deal cards between product cards (positions set by admin placement)
      if (index === 1 && deals[0]) {
        items.push({ type: 'deal', deal: deals[0] });
      } else if (index === 5 && products.length > 6 && deals[1]) {
        items.push({ type: 'deal', deal: deals[1] });
      }

      // Intersperse luxury sponsored card into the home showcase at card #3 and #7
      if (hasActiveAds) {
        if (index === 2) {
          items.push({ type: 'ad', adIndex: 0 });
        } else if (index === 6 && products.length > 7) {
          items.push({ type: 'ad', adIndex: 1 });
        }
      }
    });

    return items;
  });

  goToShop() {
    // Navigate via router so ShopPageComponent is freshly mounted → ngOnInit fires → scrolls to top
    this.store.shopPage.set(1);
    this.store.activeView.set('shop');
    this.router.navigate(['/shop', 'page-1']);
  }
}
