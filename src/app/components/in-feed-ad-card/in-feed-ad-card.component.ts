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
  templateUrl: './in-feed-ad-card.component.html',
  styleUrl: './in-feed-ad-card.component.css'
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
