import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-wishlist-page',
  imports: [CommonModule],
  templateUrl: './wishlist-page.component.html',
  styleUrl: './wishlist-page.component.css'
})
export class WishlistPageComponent {
  store = inject(StoreService);

  moveToBag(product: Product) {
    this.store.addToCart(product, 1);
    this.store.toggleWishlist(product.id);
  }

  addAllToBag() {
    const list = this.store.wishlistProducts();
    list.forEach(p => this.store.addToCart(p, 1));
    this.store.wishlist.set([]);
    this.store.addNotification('All Moved to Bag', 'Your wishlist items have been transferred to your shopping bag.');
  }
}
