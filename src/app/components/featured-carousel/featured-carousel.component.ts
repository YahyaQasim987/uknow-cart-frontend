import { Component, effect, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-featured-carousel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './featured-carousel.component.html',
  styleUrl: './featured-carousel.component.css'
})
export class FeaturedCarouselComponent implements OnInit, OnDestroy {
  store = inject(StoreService);

  // Pool of randomly selected products
  randomProducts = signal<Product[]>([]);
  currentIndex = signal<number>(0);
  isAutoPlay = signal<boolean>(true);
  isHovered = signal<boolean>(false);

  private autoPlayTimer: ReturnType<typeof setInterval> | null = null;

  // Track items visible per slide based on screen width (initialized immediately for zero layout shift)
  itemsPerView = signal<number>(typeof window !== 'undefined' && window.innerWidth < 1024 ? 1 : 3);

  // Width (in % of the track) of one mobile/tablet card, so the next card peeks in
  mobileCardWidth = signal<number>(
    typeof window !== 'undefined' && window.innerWidth < 1024
      ? (window.innerWidth >= 640 ? 68 : 86)
      : 86
  );

  isCarouselLoading = computed(() => {
    return this.randomProducts().length === 0 && this.store.carouselProductsLoading();
  });

  skeletonTotalCount = computed(() => {
    return Math.max(0, Math.min(9, this.store.expectedCarouselCount()));
  });

  desktopSkeletonSlides = computed(() => {
    return Array.from({ length: Math.min(3, this.skeletonTotalCount()) }, (_, idx) => idx);
  });

  mobileSkeletonSlides = computed(() => {
    return Array.from({ length: Math.min(2, this.skeletonTotalCount()) }, (_, idx) => idx);
  });

  skeletonDots = computed(() => {
    return Array.from({ length: this.skeletonTotalCount() }, (_, idx) => idx);
  });

  // Total available slide steps
  maxIndex = computed(() => {
    const total = this.randomProducts().length;
    const perView = this.itemsPerView();
    return Math.max(0, total - perView);
  });

  // Current visible slice for desktop/tablet
  visibleDesktopProducts = computed(() => {
    const list = this.randomProducts();
    if (list.length === 0) return [];
    return list;
  });

  // Current single active item for mobile carousel
  currentMobileProduct = computed(() => {
    const list = this.randomProducts();
    if (list.length === 0) return null;
    const idx = this.currentIndex() % list.length;
    return list[idx];
  });

  constructor() {
    // Only products explicitly enabled by the admin in the product editor appear here.
    effect(() => {
      const selected = this.store.carouselProducts();
      this.randomProducts.set(selected.slice(0, 9));
      if (this.currentIndex() >= Math.max(1, selected.length)) {
        this.currentIndex.set(0);
      }
    });
  }

  ngOnInit() {
    this.updateItemsPerView();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.onResize);
    }
    this.shuffleProducts();
    this.startAutoPlay();
  }

  ngOnDestroy() {
    this.stopAutoPlay();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onResize);
    }
  }

  private onResize = () => {
    this.updateItemsPerView();
  };

  private updateItemsPerView() {
    if (typeof window === 'undefined') return;
    const w = window.innerWidth;
    if (w >= 1024) {
      this.itemsPerView.set(3);
      this.mobileCardWidth.set(86);
    } else {
      // Mobile & tablet: one banner-style card at a time with the next card peeking
      this.itemsPerView.set(1);
      this.mobileCardWidth.set(w >= 640 ? 68 : 86);
    }
  }

  // Admin-curated carousel selection (max 9), in catalog order.
  shuffleProducts() {
    const selected = this.store.carouselProducts().slice(0, 9);
    this.randomProducts.set(selected);
    this.currentIndex.set(0);
  }

  // Touch interaction coordinates for finger swiping
  private touchStartX = 0;
  private touchStartY = 0;
  private touchEndX = 0;
  private touchEndY = 0;

  startAutoPlay() {
    this.stopAutoPlay();
    this.autoPlayTimer = setInterval(() => {
      if (this.isAutoPlay() && !this.isHovered()) {
        this.nextSlide(false);
      }
    }, 4500);
  }

  stopAutoPlay() {
    if (this.autoPlayTimer) {
      clearInterval(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  }

  nextSlide(manual: boolean = true) {
    const total = this.randomProducts().length;
    if (total === 0) return;

    this.currentIndex.update(curr => {
      const perView = this.itemsPerView();
      if (curr >= total - perView) {
        return 0; // wrap around smoothly
      }
      return curr + 1;
    });

    if (manual) {
      this.startAutoPlay(); // Restart timer so it keeps auto-advancing
    }
  }

  prevSlide(manual: boolean = true) {
    const total = this.randomProducts().length;
    if (total === 0) return;

    this.currentIndex.update(curr => {
      const perView = this.itemsPerView();
      if (curr <= 0) {
        return Math.max(0, total - perView);
      }
      return curr - 1;
    });

    if (manual) {
      this.startAutoPlay(); // Restart timer so it keeps auto-advancing
    }
  }

  goToSlide(index: number) {
    this.currentIndex.set(index);
    this.startAutoPlay();
  }

  // Touch handlers for mobile and tablet swiping
  onTouchStart(event: TouchEvent) {
    if (event.touches.length > 0) {
      this.touchStartX = event.touches[0].clientX;
      this.touchStartY = event.touches[0].clientY;
      this.touchEndX = this.touchStartX;
      this.touchEndY = this.touchStartY;
    }
    this.isHovered.set(true);
  }

  onTouchMove(event: TouchEvent) {
    if (event.touches.length > 0) {
      this.touchEndX = event.touches[0].clientX;
      this.touchEndY = event.touches[0].clientY;
    }
  }

  onTouchEnd() {
    this.isHovered.set(false);
    const diffX = this.touchStartX - this.touchEndX;
    const diffY = this.touchStartY - this.touchEndY;
    if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX > 0) {
        this.nextSlide(true);
      } else {
        this.prevSlide(true);
      }
    }
    this.startAutoPlay();
  }

  onMouseEnter() {
    this.isHovered.set(true);
  }

  onMouseLeave() {
    this.isHovered.set(false);
  }

  openProduct(product: Product) {
    this.store.openProductPage(product);
  }

  addToCart(product: Product, event: Event) {
    event.stopPropagation();
    this.store.addToCart(product);
    this.store.addNotification(
      'Added to Cart',
      `${product.name} is now in your shopping bag.`
    );
  }

  toggleWishlist(productId: string, event: Event) {
    event.stopPropagation();
    this.store.toggleWishlist(productId);
  }

  isInWishlist(productId: string): boolean {
    return this.store.isInWishlist(productId);
  }
}
