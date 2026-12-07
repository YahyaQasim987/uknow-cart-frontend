import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { HeroComponent } from '../hero/hero.component';
import { FeaturedCarouselComponent } from '../featured-carousel/featured-carousel.component';
import { HomeShowcaseComponent } from '../home-showcase/home-showcase.component';
import { DealsShowcaseComponent } from '../deals-showcase/deals-showcase.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    HeroComponent,
    FeaturedCarouselComponent,
    HomeShowcaseComponent,
    DealsShowcaseComponent
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent {
  store = inject(StoreService);

  showFeaturedCarousel = computed(() => {
    if (this.store.carouselProducts().length > 0) return true;
    return this.store.carouselProductsLoading() && this.store.expectedCarouselCount() > 0;
  });
}
