import { Component, computed, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { Deal } from '../../models/deal.model';

/** Compact bundle-deal card that can be slotted between product cards in any grid. */
@Component({
  selector: 'app-deal-feed-card',
  imports: [CommonModule],
  templateUrl: './deal-feed-card.component.html',
  styleUrl: './deal-feed-card.component.css'
})
export class DealFeedCardComponent {
  store = inject(StoreService);

  deal = input.required<Deal>();

  thumbnails = computed(() =>
    this.deal().products.filter(product => !!product.image).slice(0, 3)
  );

  productSummary = computed(() =>
    this.deal().products
      .map(product => product.quantity > 1 ? `${product.name} ×${product.quantity}` : product.name)
      .join(' + ')
  );

  addDeal() {
    void this.store.addDealToCart(this.deal());
  }
}
