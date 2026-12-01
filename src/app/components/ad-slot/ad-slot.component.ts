import { Component, inject, input, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AdsService } from '../../services/ads.service';
import { StoreService } from '../../services/store.service';
import { AdPlacement, StoreAd } from '../../models/ad.model';

@Component({
  selector: 'app-ad-slot',
  imports: [CommonModule],
  template: `
    @if (activeAd(); as ad) {
      <div 
        class="w-full relative group overflow-hidden rounded-2xl border border-amber-500/30 bg-linear-to-r from-stone-900 via-stone-850 to-stone-950 text-white shadow-xl my-4 transition-all duration-300 hover:border-amber-400/60"
        [class]="customClass()"
      >
        <!-- Background Atmospheric Backdrop -->
        <div class="absolute inset-0 z-0 opacity-25 group-hover:opacity-35 transition-opacity">
          <img 
            [src]="ad.image" 
            [alt]="ad.title" 
            class="w-full h-full object-cover object-center filter blur-xs scale-105"
            loading="lazy"
          />
        </div>

        <div class="relative z-10 p-4 sm:p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div class="space-y-2 max-w-2xl">
            <div class="flex items-center gap-2">
              <span class="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[0.625rem] font-bold uppercase tracking-widest font-mono">
                Featured Partner
              </span>
              @if (ad.badge) {
                <span class="px-2 py-0.5 rounded-full bg-white/10 text-stone-200 text-[0.625rem] font-semibold tracking-wider">
                  {{ ad.badge }}
                </span>
              }
            </div>

            <h3 class="font-luxury-display text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-white leading-tight">
              {{ ad.title }}
            </h3>

            <p class="text-xs sm:text-sm text-stone-300 leading-relaxed line-clamp-2">
              {{ ad.description }}
            </p>
          </div>

          <div class="shrink-0 flex items-center gap-3 w-full md:w-auto">
            <button
              type="button"
              (click)="handleClick(ad)"
              class="w-full md:w-auto px-5 py-2.5 rounded-xl bg-linear-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs sm:text-sm shadow-lg hover:shadow-amber-500/25 transition-all cursor-pointer flex items-center justify-center gap-2 group-hover:scale-102"
            >
              <span>{{ ad.ctaText || 'Learn More' }}</span>
              <span class="text-xs">→</span>
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class AdSlotComponent implements OnInit {
  placement = input.required<AdPlacement>();
  customClass = input<string>('');

  private adsService = inject(AdsService);
  private store = inject(StoreService);
  private router = inject(Router);

  activeAd = computed<StoreAd | null>(() => {
    return this.adsService.getActiveAdForPlacement(this.placement());
  });

  ngOnInit() {
    const ad = this.activeAd();
    if (ad) {
      this.adsService.recordImpression(ad.id);
    }
  }

  handleClick(ad: StoreAd) {
    this.adsService.handleAdClick(ad);
  }
}
