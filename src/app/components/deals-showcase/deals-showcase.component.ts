import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { Deal } from '../../models/deal.model';

@Component({
  selector: 'app-deals-showcase',
  imports: [CommonModule],
  templateUrl: './deals-showcase.component.html',
  styleUrl: './deals-showcase.component.css'
})
export class DealsShowcaseComponent {
  store = inject(StoreService);

  deals = computed<Deal[]>(() => this.store.deals().filter(deal =>
    deal.isActive !== false && (deal.placements || []).includes('home_deals')));

  constructor() {
    if (this.store.deals().length === 0) void this.store.loadDeals();
  }

  addDeal(deal: Deal) {
    void this.store.addDealToCart(deal);
  }

  productSummary(deal: Deal): string {
    return deal.products.map(product => product.quantity > 1 ? `${product.name} ×${product.quantity}` : product.name).join(' + ');
  }
}
