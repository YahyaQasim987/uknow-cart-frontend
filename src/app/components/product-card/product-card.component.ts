import { Component, Input, ViewChild, ElementRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Product, createProductSlug } from '../../models/product.model';
import { StoreService } from '../../services/store.service';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './product-card.component.html',
  styleUrl: './product-card.component.css'
})
export class ProductCardComponent {
  @Input({ required: true }) product!: Product;
  @ViewChild('videoRef') videoRef?: ElementRef<HTMLVideoElement>;

  store = inject(StoreService);

  isHovered = signal<boolean>(false);
  cardQty = signal<number>(1);
  isAdded = signal<boolean>(false);
  isShareOpen = signal<boolean>(false);
  copiedLink = signal<boolean>(false);

  // Video or Alternative Image Hover configuration
  get activeVideoUrl(): string | undefined {
    return this.product.hoverVideoUrl || this.product.videoUrl;
  }

  get hasVideo(): boolean {
    return Boolean(this.activeVideoUrl);
  }

  get secondaryImage(): string | null {
    return this.product.hoverImage || (this.product.images?.length > 1 ? this.product.images[1] : null);
  }

  get isVideoMode(): boolean {
    const type = this.product.hoverMediaType;
    if (type === 'video') return this.hasVideo;
    if (type === 'image' || type === 'none') return false;
    return this.hasVideo;
  }

  get isImageMode(): boolean {
    const type = this.product.hoverMediaType;
    if (type === 'image') return Boolean(this.secondaryImage);
    if (type === 'video' || type === 'none') return false;
    return !this.hasVideo && Boolean(this.secondaryImage);
  }

  get discountPercent(): number {
    if (this.product.originalPrice && this.product.originalPrice > this.product.price) {
      return Math.round(((this.product.originalPrice - this.product.price) / this.product.originalPrice) * 100);
    }
    if (this.product.discountValue && this.product.discountType === 'percentage') {
      return this.product.discountValue;
    }
    return 0;
  }

  get isOutOfStock(): boolean {
    return this.product.stock <= 0;
  }

  /** True when this product is already in the bag, so the card button is locked. */
  get isInCart(): boolean {
    return this.store.cart().some(item => item.product.id === this.product.id);
  }

  get isLowStock(): boolean {
    return this.product.stock > 0 && this.product.stock <= 4;
  }

  get reviewCount(): number {
    return this.product.reviewCount || this.product.reviewsCount || 12;
  }

  onMouseEnter() {
    this.isHovered.set(true);
    if (this.isVideoMode && this.videoRef?.nativeElement) {
      this.videoRef.nativeElement.currentTime = 0;
      this.videoRef.nativeElement.play().catch(() => {});
    }
  }

  onMouseLeave() {
    this.isHovered.set(false);
    if (this.isVideoMode && this.videoRef?.nativeElement) {
      this.videoRef.nativeElement.pause();
    }
  }

  incrementQty(e: Event) {
    e.stopPropagation();
    if (this.cardQty() < (this.product.stock > 0 ? this.product.stock : 1)) {
      this.cardQty.update(q => q + 1);
    }
  }

  decrementQty(e: Event) {
    e.stopPropagation();
    if (this.cardQty() > 1) {
      this.cardQty.update(q => q - 1);
    }
  }

  handleAddToCart(e: Event) {
    e.stopPropagation();
    if (this.isOutOfStock || this.isInCart) return;
    this.store.addToCart(this.product, this.cardQty());
    this.isAdded.set(true);
    setTimeout(() => this.isAdded.set(false), 1600);
  }

  handleOpenDetails() {
    this.store.openProductPage(this.product);
  }

  private getProductDirectUrl(): string {
    const slug = createProductSlug(this.product);
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/products/${slug}`;
    }
    return `/products/${slug}`;
  }

  handleShare(e: Event) {
    e.stopPropagation();
    const productUrl = this.getProductDirectUrl();
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: this.product.name,
        text: `Discover ${this.product.name} at U-KNOW CART.`,
        url: productUrl
      }).catch(() => {
        this.isShareOpen.set(true);
      });
    } else {
      this.isShareOpen.set(true);
    }
  }

  copyProductLink(e: Event) {
    e.stopPropagation();
    const productUrl = this.getProductDirectUrl();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(productUrl);
      this.copiedLink.set(true);
      this.store.addNotification('Link Copied', `Direct product link copied: ${productUrl}`);
      setTimeout(() => this.copiedLink.set(false), 2000);
    }
  }

  shareOnWhatsApp(e: Event) {
    e.stopPropagation();
    const productUrl = this.getProductDirectUrl();
    const text = encodeURIComponent(`Discover ${this.product.name} (${this.store.formatPrice(this.product.price)}) at U-KNOW CART:\n${productUrl}`);
    if (typeof window !== 'undefined') {
      window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
    }
  }

  toggleWishlist(e: Event) {
    e.stopPropagation();
    this.store.toggleWishlist(this.product.id);
  }
}

