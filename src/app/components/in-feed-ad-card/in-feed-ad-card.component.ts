import { Component, ChangeDetectionStrategy, inject, input, computed, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreAd } from '../../models/ad.model';
import { AdsService } from '../../services/ads.service';
import { StoreService } from '../../services/store.service';

@Component({
  selector: 'app-in-feed-ad-card',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (activeAd(); as ad) {
      @if (!isDismissed()) {
        <div
          [id]="'feed-ad-card-' + ad.id + '-' + index()"
          (click)="handleClick()"
          (mouseenter)="isHovered.set(true)"
          (mouseleave)="isHovered.set(false)"
          class="group relative flex flex-col h-full bg-white dark:bg-stone-900 border rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer w-full transition-all duration-300 ease-out border-amber-500/40 dark:border-amber-600/30 hover:border-amber-500 hover:ring-2 hover:ring-amber-500/20 shadow-xs hover:shadow-xl hover:-translate-y-1"
        >
          <!-- Media Showcase (1:1 Aspect Ratio matching ProductCard) -->
          <div class="relative w-full aspect-square bg-stone-950 overflow-hidden">
            <img
              [src]="ad.image"
              [alt]="ad.title"
              class="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out"
              [class.scale-105]="isHovered()"
              loading="lazy"
              decoding="async"
              referrerpolicy="no-referrer"
            />

            <!-- Subtle Gradient Overlay for Text Legibility -->
            <div class="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-transparent to-stone-950/30 pointer-events-none"></div>

            <!-- Top Left: YouTube-Style Sponsored & Badge Pill -->
            <div class="absolute top-2 left-2 flex flex-col gap-1 z-10 pointer-events-none">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-stone-950 text-[0.5625rem] sm:text-[0.625rem] font-black uppercase tracking-wider shadow-sm font-mono">
                <span>✦</span>
                <span>SPONSORED</span>
              </span>
              @if (ad.badge) {
                <span class="px-2 py-0.5 rounded-full bg-stone-900/90 backdrop-blur-md text-amber-200 border border-amber-500/30 text-[0.5rem] sm:text-[0.5625rem] font-semibold w-fit shadow-xs">
                  {{ ad.badge }}
                </span>
              }
            </div>

            <!-- Top Right: Ad Information / Menu Trigger -->
            <div class="absolute top-2 right-2 z-20">
              <button
                type="button"
                (click)="toggleAdInfo($event)"
                class="w-7 h-7 rounded-full bg-stone-900/80 hover:bg-stone-900 text-stone-300 hover:text-white backdrop-blur-xs flex items-center justify-center text-xs transition-colors cursor-pointer border border-white/10 shadow-xs"
                title="Ad Information & Sponsor Transparency"
                aria-label="About this Ad"
              >
                ⓘ
              </button>
            </div>

            <!-- Ad Info Popover Dropdown (Click inside top right) -->
            @if (showAdInfo()) {
              <div
                (click)="$event.stopPropagation()"
                class="absolute inset-x-2 top-10 z-30 p-3 rounded-xl bg-stone-900/95 backdrop-blur-md text-white border border-amber-500/40 shadow-2xl text-[0.6875rem] space-y-2 animate-in fade-in zoom-in-95 duration-150"
              >
                <div class="flex items-center justify-between pb-1 border-b border-stone-800">
                  <span class="font-bold text-amber-400 font-mono text-[0.625rem] uppercase">About this Sponsor</span>
                  <button (click)="showAdInfo.set(false); $event.stopPropagation()" class="text-stone-400 hover:text-white text-xs font-bold">✕</button>
                </div>
                <p class="text-stone-300 text-[0.625rem] leading-tight">
                  This sponsored recommendation is curated by <strong>U-KNOW CART</strong> promotional network based on luxury collection relevance.
                </p>
                <div class="flex items-center justify-between pt-1">
                  <span class="text-[0.5625rem] text-stone-400 font-mono">Partner: {{ ad.campaignName }}</span>
                  @if (dismissible()) {
                    <button
                      type="button"
                      (click)="dismissAd($event)"
                      class="text-[0.5625rem] text-rose-400 hover:underline font-bold cursor-pointer"
                    >
                      Hide Ad
                    </button>
                  }
                </div>
              </div>
            }

            <!-- Bottom Floating Teaser inside Image -->
            <div class="absolute bottom-2 left-2 right-2 z-10 flex items-center justify-between pointer-events-none">
              <span class="px-2 py-0.5 rounded-md bg-stone-950/80 backdrop-blur-xs text-[0.5625rem] text-stone-300 font-mono">
                Ad • In-Feed Discovery
              </span>
              <span class="text-amber-400 font-luxury-display text-[0.625rem] font-bold tracking-wide">
                {{ ad.campaignName }}
              </span>
            </div>
          </div>

          <!-- Card Content Body -->
          <div class="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-2.5">
            <div class="space-y-1.5">
              <!-- Sponsor Brand Line -->
              <div class="flex items-center gap-1.5 text-stone-500 dark:text-stone-400 text-[0.625rem] sm:text-[0.6875rem] font-bold uppercase tracking-wider">
                <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                <span class="truncate">{{ ad.name }}</span>
                <span class="text-amber-500" title="Verified Sponsor">✓</span>
              </div>

              <!-- Main Promotional Headline -->
              <h4 class="font-luxury-display font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors line-clamp-2 leading-snug">
                {{ ad.title }}
              </h4>

              <!-- Pitch Description -->
              <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                {{ ad.description }}
              </p>
            </div>

            <!-- Perk Badge & CTA Action -->
            <div class="pt-2 border-t border-stone-100 dark:border-stone-800 space-y-2">
              <div class="flex items-center justify-between text-[0.625rem] text-amber-700 dark:text-amber-400 font-semibold">
                <span class="flex items-center gap-1 truncate">
                  <span>🏛️</span>
                  <span class="truncate">Verified Luxury Partner</span>
                </span>
                <span class="text-stone-400 dark:text-stone-500 text-[0.5625rem] font-mono shrink-0">Official Ad</span>
              </div>

              <!-- Action Button Styled like YouTube/Marketplace Promoted Cards -->
              <button
                type="button"
                (click)="handleClick(); $event.stopPropagation()"
                class="w-full py-2 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-stone-950 text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 group-hover:shadow-md cursor-pointer"
              >
                <span>{{ ad.ctaText || 'Learn More' }}</span>
                <span class="text-xs transition-transform group-hover:translate-x-1">→</span>
              </button>
            </div>
          </div>
        </div>
      }
    }
  `
})
export class InFeedAdCardComponent implements OnInit {
  ad = input<StoreAd | undefined>(undefined);
  index = input<number>(0);
  dismissible = input<boolean>(true);

  private adsService = inject(AdsService);
  private store = inject(StoreService);
  private router = inject(Router);

  isHovered = signal<boolean>(false);
  showAdInfo = signal<boolean>(false);
  isDismissed = signal<boolean>(false);

  activeAd = computed<StoreAd | null>(() => {
    const direct = this.ad();
    if (direct) return direct;
    return this.adsService.getInFeedAdForIndex(this.index());
  });

  ngOnInit() {
    const current = this.activeAd();
    if (current) {
      this.adsService.recordImpression(current.id);
    }
  }

  toggleAdInfo(event: MouseEvent) {
    event.stopPropagation();
    this.showAdInfo.update(v => !v);
  }

  dismissAd(event: MouseEvent) {
    event.stopPropagation();
    this.isDismissed.set(true);
  }

  handleClick() {
    const current = this.activeAd();
    if (!current) return;
    this.adsService.handleAdClick(current);
  }
}
