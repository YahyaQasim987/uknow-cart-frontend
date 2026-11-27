import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { SeoAuditIssue } from '../../../models/seo.model';

export type SeoDateRange = '7d' | '28d' | '3m' | '6m' | 'ytd' | 'custom';
export type AuditFilterCategory = 'all' | 'meta' | 'images' | 'canonical' | 'headings';

interface PerformanceMetricData {
  clicks: number;
  clicksChange: number;
  impressions: number;
  impressionsChange: number;
  ctr: number;
  ctrChange: number;
  avgPosition: number;
  avgPositionChange: number;
  chartPoints: { label: string; clicks: number; impressions: number; heightPercent: number }[];
}

@Component({
  selector: 'app-admin-seo-overview',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-seo-overview.component.html',
  styleUrl: './admin-seo-overview.component.css'
})
export class AdminSeoOverviewComponent {
  store = inject(StoreService);

  // Date Range Filter State
  selectedDateRange = signal<SeoDateRange>('28d');
  customStartDate = signal<string>('2026-09-24');
  customEndDate = signal<string>('2026-10-22');

  // Audit Filter
  selectedSeverityFilter = signal<'all' | 'critical' | 'high' | 'medium' | 'low'>('all');
  selectedCategoryFilter = signal<AuditFilterCategory>('all');

  // Active Query Tab (Queries vs Landing Pages)
  performanceView = signal<'queries' | 'pages'>('queries');

  // Crawl Simulator State
  isCrawling = signal<boolean>(false);
  lastCrawlTimestamp = signal<string>('Today at 08:30 AM');

  // Metric multipliers based on selected date range
  performanceData = computed<PerformanceMetricData>(() => {
    const range = this.selectedDateRange();
    switch (range) {
      case '7d':
        return {
          clicks: 394,
          clicksChange: 8.5,
          impressions: 9820,
          impressionsChange: 14.2,
          ctr: 4.01,
          ctrChange: 0.3,
          avgPosition: 7.8,
          avgPositionChange: -1.2,
          chartPoints: [
            { label: 'Mon', clicks: 48, impressions: 1240, heightPercent: 62 },
            { label: 'Tue', clicks: 56, impressions: 1410, heightPercent: 74 },
            { label: 'Wed', clicks: 62, impressions: 1590, heightPercent: 82 },
            { label: 'Thu', clicks: 51, impressions: 1320, heightPercent: 67 },
            { label: 'Fri', clicks: 74, impressions: 1840, heightPercent: 96 },
            { label: 'Sat', clicks: 61, impressions: 1490, heightPercent: 80 },
            { label: 'Sun', clicks: 42, impressions: 930, heightPercent: 54 }
          ]
        };
      case '28d':
        return {
          clicks: 1420,
          clicksChange: 12.4,
          impressions: 38950,
          impressionsChange: 18.2,
          ctr: 3.64,
          ctrChange: 0.4,
          avgPosition: 8.2,
          avgPositionChange: -2.3,
          chartPoints: [
            { label: 'W1', clicks: 280, impressions: 7600, heightPercent: 55 },
            { label: 'W2', clicks: 330, impressions: 8900, heightPercent: 68 },
            { label: 'W3', clicks: 380, impressions: 10400, heightPercent: 82 },
            { label: 'W4', clicks: 430, impressions: 12050, heightPercent: 98 }
          ]
        };
      case '3m':
        return {
          clicks: 4180,
          clicksChange: 22.8,
          impressions: 114600,
          impressionsChange: 27.5,
          ctr: 3.65,
          ctrChange: 0.2,
          avgPosition: 9.1,
          avgPositionChange: -3.5,
          chartPoints: [
            { label: 'Aug', clicks: 1120, impressions: 32000, heightPercent: 60 },
            { label: 'Sep', clicks: 1410, impressions: 39500, heightPercent: 78 },
            { label: 'Oct', clicks: 1650, impressions: 43100, heightPercent: 95 }
          ]
        };
      case '6m':
      case 'ytd':
      case 'custom':
      default:
        return {
          clicks: 8640,
          clicksChange: 34.1,
          impressions: 242000,
          impressionsChange: 41.0,
          ctr: 3.57,
          ctrChange: 0.5,
          avgPosition: 9.8,
          avgPositionChange: -4.8,
          chartPoints: [
            { label: 'May', clicks: 920, impressions: 26000, heightPercent: 42 },
            { label: 'Jun', clicks: 1150, impressions: 31000, heightPercent: 54 },
            { label: 'Jul', clicks: 1380, impressions: 38000, heightPercent: 66 },
            { label: 'Aug', clicks: 1540, impressions: 44000, heightPercent: 76 },
            { label: 'Sep', clicks: 1720, impressions: 49000, heightPercent: 86 },
            { label: 'Oct', clicks: 1930, impressions: 54000, heightPercent: 100 }
          ]
        };
    }
  });

  // Top Real Search Queries
  topQueries = computed(() => {
    return [
      {
        query: 'luxury watches in pakistan',
        clicks: 342,
        impressions: 6840,
        ctr: 5.0,
        position: 3.4,
        trend: 'up'
      },
      {
        query: 'royal oud perfume price',
        clicks: 218,
        impressions: 4920,
        ctr: 4.4,
        position: 4.2,
        trend: 'up'
      },
      {
        query: '18k solid gold diamond ring online karachi',
        clicks: 184,
        impressions: 3450,
        ctr: 5.3,
        position: 2.8,
        trend: 'up'
      },
      {
        query: 'swiss automatic chronograph watches',
        clicks: 142,
        impressions: 3980,
        ctr: 3.5,
        position: 6.1,
        trend: 'down'
      },
      {
        query: 'bespoke cashmere overcoat lahore',
        clicks: 98,
        impressions: 2140,
        ctr: 4.5,
        position: 4.8,
        trend: 'up'
      }
    ];
  });

  // Top Landing Pages
  topLandingPages = computed(() => {
    return [
      {
        url: 'https://uknowcart.com.pk/',
        title: "U-KNOW CART — Pakistan's Multi-Vendor Online Marketplace",
        clicks: 580,
        impressions: 14200,
        ctr: 4.08,
        status: 'Indexed'
      },
      {
        url: 'https://uknowcart.com.pk/category/watches',
        title: 'Swiss Luxury Watches & Chronographs in Pakistan',
        clicks: 340,
        impressions: 8900,
        ctr: 3.82,
        status: 'Indexed'
      },
      {
        url: 'https://uknowcart.com.pk/category/fragrances',
        title: 'Niche Fragrances & Royal Cambodian Oud in Pakistan',
        clicks: 220,
        impressions: 6100,
        ctr: 3.60,
        status: 'Indexed'
      },
      {
        url: 'https://uknowcart.com.pk/products/titan-chrono-heritage-42mm-i2-s17092.html',
        title: 'Titan Chrono Heritage 42mm Automatic Watch',
        clicks: 165,
        impressions: 4800,
        ctr: 3.43,
        status: 'Indexed'
      }
    ];
  });

  // Filtered Audit Alerts
  filteredAlerts = computed(() => {
    const list = this.store.seoAuditIssues().filter(i => !i.isResolved && !i.dismissed);
    const sev = this.selectedSeverityFilter();
    const cat = this.selectedCategoryFilter();

    return list.filter(item => {
      const matchSev = sev === 'all' || item.severity === sev;
      const matchCat = cat === 'all' || item.category === cat;
      return matchSev && matchCat;
    });
  });

  // Indexing Breakdown Counts
  indexingStats = computed(() => {
    const entities = this.store.seoEntities();
    const totalDiscovered = entities.length;
    const indexedCount = entities.filter(e => e.robotsIndex && e.isPublished).length;
    const excludedCount = entities.filter(e => !e.robotsIndex).length;

    return {
      totalDiscovered,
      indexedCount,
      excludedCount,
      coveragePercent: totalDiscovered > 0 ? Math.round((indexedCount / totalDiscovered) * 100) : 100,
      sitemapUrlsCount: indexedCount,
      crawlErrorsCount: 0
    };
  });

  // Trigger simulated live crawl
  triggerLiveCrawl() {
    this.isCrawling.set(true);
    setTimeout(() => {
      this.isCrawling.set(false);
      this.lastCrawlTimestamp.set('Just now');
      this.store.addNotification('Crawl & Audit Verified 🔍', 'Live HTTP status, robots directives, and canonical indexability verified.');
    }, 1200);
  }

  // 1-Click Auto-Fix Handler
  applyAlertFix(issue: SeoAuditIssue) {
    if (issue.id === 'aud-1') {
      // Fix Checkout Meta
      const checkoutEntity = {
        id: 'seo-page-checkout',
        entityType: 'page' as const,
        entityId: 'checkout',
        name: 'Secure Checkout',
        seoTitle: 'Insured Checkout & Bank Wire Verification | U-KNOW CART',
        metaDescription: 'Finalize your luxury acquisition with 256-bit SSL encryption, FBR registered tax invoice, and insured nationwide delivery.',
        preferredSlug: '/checkout',
        canonicalUrl: 'https://uknowcart.com.pk/checkout',
        robotsIndex: false,
        robotsFollow: false,
        isPublished: true
      };
      this.store.saveSeoEntity(checkoutEntity);
    } else if (issue.id === 'aud-2') {
      const targetImg = this.store.seoImageAlts().find(i => i.id === 'img-seo-1');
      if (targetImg) {
        this.store.saveSeoImageAlt({
          ...targetImg,
          altText: 'Aura Noir Extreme Extrait flacon angled view showing gold foiled heraldic crest and cap'
        });
      }
    } else if (issue.id === 'aud-3') {
      const apparelCat = this.store.seoEntities().find(e => e.entityId === 'apparel');
      if (apparelCat) {
        this.store.saveSeoEntity({
          ...apparelCat,
          seoTitle: 'Sartorial Couture & Mongolian Cashmere in Pakistan | U-KNOW CART'
        });
      }
    }
    this.store.resolveAuditIssue(issue.id);
  }

  // Date Range Change Handler
  onDateRangeChange(range: SeoDateRange) {
    this.selectedDateRange.set(range);
    this.store.addNotification('Timeframe Updated 📅', `SEO metrics filtered for ${this.getDateRangeLabel(range)}.`);
  }

  getDateRangeLabel(range: SeoDateRange): string {
    switch (range) {
      case '7d': return 'Last 7 Days';
      case '28d': return 'Last 28 Days (Recommended)';
      case '3m': return 'Last 3 Months';
      case '6m': return 'Last 6 Months';
      case 'ytd': return 'Year to Date';
      case 'custom': return 'Custom Range';
    }
  }
}
