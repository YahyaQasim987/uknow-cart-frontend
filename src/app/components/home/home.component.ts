import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { HeroComponent } from '../hero/hero.component';
import { FeaturedCarouselComponent } from '../featured-carousel/featured-carousel.component';
import { HomeShowcaseComponent } from '../home-showcase/home-showcase.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    HeroComponent,
    FeaturedCarouselComponent,
    HomeShowcaseComponent
  ],
  template: `
    <!-- Above-The-Fold Hero Section -->
    <app-hero></app-hero>

    <!-- Curated Featured Carousel: shown when products exist or while known carousel picks are loading -->
    @if (showFeaturedCarousel()) {
      <app-featured-carousel></app-featured-carousel>
    }

    <!-- Curated Main Homepage Showcase -->
    <app-home-showcase></app-home-showcase>
  `
})
export class HomeComponent {
  store = inject(StoreService);

  showFeaturedCarousel = computed(() => {
    if (this.store.carouselProducts().length > 0) return true;
    return this.store.carouselProductsLoading() && this.store.expectedCarouselCount() > 0;
  });
}
