import { Component, effect, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { WhatsappService } from '../../services/whatsapp.service';
import { Product, ProductVariant } from '../../models/product.model';

@Component({
  selector: 'app-product-detail-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-detail-modal.component.html',
  styleUrl: './product-detail-modal.component.css'
})
export class ProductDetailModalComponent {
  store = inject(StoreService);
  whatsapp = inject(WhatsappService);

  quantity = signal<number>(1);
  activeImageIndex = signal<number>(0);
  selectedVariant = signal<ProductVariant | null>(null);
  showVideo = signal<boolean>(false);

  // Combined gallery including dedicated 16:9 banner image
  galleryImages = computed(() => {
    const prod = this.store.selectedProduct();
    if (!prod) return [];
    const list = [...(prod.images || [])];
    if (prod.bannerImage && !list.includes(prod.bannerImage)) {
      list.push(prod.bannerImage);
    }
    return list;
  });

  constructor() {
    effect(() => {
      const prod = this.store.selectedProduct();
      if (prod) {
        this.quantity.set(1);
        this.activeImageIndex.set(0);
        this.showVideo.set(false);
        if (prod.variants && prod.variants.length > 0) {
          this.selectedVariant.set(prod.variants[0]);
        } else {
          this.selectedVariant.set(null);
        }
      }
    });
  }

  selectVariant(variant: ProductVariant) {
    this.selectedVariant.set(variant);
  }

  getCurrentPrice(product: Product): number {
    return this.selectedVariant()?.price ?? product.price;
  }

  increaseQty(stock: number) {
    if (this.quantity() < stock) {
      this.quantity.update(q => q + 1);
    }
  }

  decreaseQty() {
    if (this.quantity() > 1) {
      this.quantity.update(q => q - 1);
    }
  }

  addToBagAndClose(product: Product) {
    this.store.addToCart(product, this.quantity(), this.selectedVariant() || undefined);
    this.store.selectedProduct.set(null);
  }

  getWhatsAppProductInquiryUrl(product: Product): string {
    const price = this.getCurrentPrice(product);
    const variantInfo = this.selectedVariant() ? `\nVariant: ${this.selectedVariant()?.name || this.selectedVariant()?.color}` : '';
    const msg = `Assalam-o-Alaikum! I am interested in purchasing:\n\n*${product.name}*${variantInfo}\nBrand: ${product.brand}\nPrice: ${this.store.formatPKR(price)}\n\nPlease confirm stock and fast courier dispatch. Thank you!`;
    return this.whatsapp.getWhatsAppUrl(this.whatsapp.defaultAdminPhone, msg);
  }
}
