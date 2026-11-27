import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-wishlist-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './wishlist-modal.component.html',
  styleUrl: './wishlist-modal.component.css'
})
export class WishlistModalComponent {
  store = inject(StoreService);

  removeFromWishlist(productId: string) {
    this.store.toggleWishlist(productId);
  }

  moveToCart(product: Product) {
    this.store.addToCart(product, 1);
    this.store.toggleWishlist(product.id);
  }

  viewProduct(product: Product) {
    this.store.isWishlistOpen.set(false);
    this.store.openProductPage(product);
  }
}
