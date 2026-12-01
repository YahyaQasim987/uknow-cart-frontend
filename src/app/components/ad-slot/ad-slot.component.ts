import { Component, inject, input, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AdsService } from '../../services/ads.service';
import { StoreService } from '../../services/store.service';
import { AdPlacement, StoreAd } from '../../models/ad.model';

@Component({
  selector: 'app-ad-slot',
  imports: [CommonModule],
  templateUrl: './ad-slot.component.html',
  styleUrl: './ad-slot.component.css'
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
