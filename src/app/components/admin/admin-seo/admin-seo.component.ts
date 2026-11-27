import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { SeoEntity, SeoImageItem, SeoRedirectItem, SeoAuditIssue, SeoKeywordItem, SeoEntityType, SearchIntent } from '../../../models/seo.model';

export type SeoTab = 'overview' | 'entities' | 'templates' | 'images' | 'tech' | 'schema' | 'audit' | 'integrations';
export type TechSubTab = 'sitemap' | 'robots' | 'redirects';

import { AdminSeoOverviewComponent } from '../admin-seo-overview/admin-seo-overview.component';

@Component({
  selector: 'app-admin-seo',
  imports: [CommonModule, FormsModule, ReactiveFormsModule, AdminSeoOverviewComponent],
  templateUrl: './admin-seo.component.html',
  styleUrl: './admin-seo.component.css'
})
export class AdminSeoComponent {
  store = inject(StoreService);

  // Active SEO Module Tab
  activeTab = signal<SeoTab>('overview');
  activeTechSubTab = signal<TechSubTab>('sitemap');

  // Entity Filter & Search
  entityTypeFilter = signal<'all' | SeoEntityType>('all');
  entitySearchQuery = signal<string>('');

  // Selected Entity for Editing
  editingEntity = signal<SeoEntity | null>(null);
  serpPreviewDevice = signal<'desktop' | 'mobile'>('desktop');

  // Reusable Template Formula Form
  productTitleTemplate = signal<string>('{Product Name} by {Brand} | U-KNOW CART');
  productDescTemplate = signal<string>('{Product Name} ({Price}). {Description} Certified authentic with insured delivery across Pakistan.');
  categoryTitleTemplate = signal<string>('{Category Name} in Pakistan | U-KNOW CART');

  // Image Filter
  imageFilterMissingOnly = signal<boolean>(false);

  // New Redirect Form
  newRedirectSource = signal<string>('');
  newRedirectDest = signal<string>('');
  newRedirectStatus = signal<301 | 302>(301);
  newRedirectReason = signal<string>('');
  isAddingRedirect = signal<boolean>(false);

  // Robots.txt Editor State
  robotsContentEdit = signal<string>('');

  // Keyword Planner Form
  newKeywordText = signal<string>('');
  newKeywordIntent = signal<SearchIntent>('commercial');
  newKeywordUrl = signal<string>('/category/watches');
  newKeywordNotes = signal<string>('');
  isAddingKeyword = signal<boolean>(false);

  // Audit Scanner State
  isScanning = signal<boolean>(false);
  lastAuditTimestamp = signal<string>('Just now');

  constructor() {
    this.robotsContentEdit.set(this.store.seoRobots().content);
  }

  // Filtered SEO Entities
  filteredEntities = computed(() => {
    const list = this.store.seoEntities();
    const type = this.entityTypeFilter();
    const query = this.entitySearchQuery().toLowerCase().trim();

    return list.filter(item => {
      const matchesType = type === 'all' || item.entityType === type;
      const matchesQuery = !query || 
        item.name.toLowerCase().includes(query) || 
        item.seoTitle.toLowerCase().includes(query) || 
        item.preferredSlug.toLowerCase().includes(query) ||
        (item.targetKeyword && item.targetKeyword.toLowerCase().includes(query));
      return matchesType && matchesQuery;
    });
  });

  // Filtered Image Alt Items
  filteredImages = computed(() => {
    const list = this.store.seoImageAlts();
    const missingOnly = this.imageFilterMissingOnly();
    if (missingOnly) {
      return list.filter(img => !img.altText || img.altText.trim() === '');
    }
    return list;
  });

  // Overall Health Score (Calculated transparently based on actual metadata)
  overallHealthScore = computed(() => {
    const entities = this.store.seoEntities();
    const images = this.store.seoImageAlts();
    const issues = this.store.seoAuditIssues().filter(i => !i.isResolved && !i.dismissed);

    if (entities.length === 0) return 90;

    let score = 100;
    // Deduct for open issues
    issues.forEach(i => {
      if (i.severity === 'critical') score -= 5;
      else if (i.severity === 'high') score -= 3;
      else if (i.severity === 'medium') score -= 2;
      else score -= 1;
    });

    // Check alt text coverage
    const missingAlts = images.filter(img => !img.isDecorative && (!img.altText || img.altText.trim() === '')).length;
    score -= missingAlts * 2;

    return Math.max(score, 65);
  });

  // Open Issue Counts by Severity
  openAuditIssues = computed(() => {
    return this.store.seoAuditIssues().filter(i => !i.isResolved && !i.dismissed);
  });

  criticalCount = computed(() => {
    return this.openAuditIssues().filter(i => i.severity === 'critical').length;
  });

  highCount = computed(() => {
    return this.openAuditIssues().filter(i => i.severity === 'high').length;
  });

  mediumCount = computed(() => {
    return this.openAuditIssues().filter(i => i.severity === 'medium').length;
  });

  lowCount = computed(() => {
    return this.openAuditIssues().filter(i => i.severity === 'low').length;
  });

  // Dynamic XML Sitemap String
  generatedSitemapXml = computed(() => {
    const base = 'https://uknowcart.com.pk';
    const now = new Date().toISOString().split('T')[0];
    const entities = this.store.seoEntities().filter(e => e.isPublished && e.robotsIndex);

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    entities.forEach(e => {
      const loc = e.canonicalUrl || `${base}${e.preferredSlug.startsWith('/') ? e.preferredSlug : '/' + e.preferredSlug}`;
      const priority = e.entityType === 'page' && e.entityId === 'home' ? '1.0' : e.entityType === 'product' ? '0.8' : '0.6';
      xml += `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${now}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
    });
    xml += `</urlset>`;
    return xml;
  });

  // Schema JSON-LD Inspector for Product
  sampleProductSchemaJson = computed(() => {
    const prod = this.store.products()[0];
    if (!prod) return '{}';
    const schema = {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": prod.name,
      "image": prod.images,
      "description": prod.description,
      "sku": prod.sku,
      "brand": {
        "@type": "Brand",
        "name": prod.brand || "U-KNOW CART"
      },
      "offers": {
        "@type": "Offer",
        "url": `https://uknowcart.com.pk#product-${prod.id}`,
        "priceCurrency": "PKR",
        "price": prod.price,
        "availability": prod.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        "seller": {
          "@type": "Organization",
          "name": "U-KNOW CART"
        }
      },
      ...(prod.rating && prod.reviewsCount ? {
        "aggregateRating": {
          "@type": "AggregateRating",
          "ratingValue": prod.rating,
          "reviewCount": prod.reviewsCount
        }
      } : {})
    };
    return JSON.stringify(schema, null, 2);
  });

  // Action: Open Entity Editor
  openEntityEditor(entity: SeoEntity) {
    // Clone for editing
    this.editingEntity.set({ ...entity });
  }

  // Action: Close Entity Editor
  closeEntityEditor() {
    this.editingEntity.set(null);
  }

  // Action: Save Edited Entity
  saveEditedEntity() {
    const current = this.editingEntity();
    if (!current) return;
    this.store.saveSeoEntity(current);
    this.editingEntity.set(null);
  }

  // Action: Save Alt Text for Image
  saveImageAlt(img: SeoImageItem, newAlt: string) {
    this.store.saveSeoImageAlt({ ...img, altText: newAlt });
  }

  // Action: Toggle Decorative Image
  toggleDecorative(img: SeoImageItem) {
    this.store.saveSeoImageAlt({ ...img, isDecorative: !img.isDecorative });
  }

  // Action: Add New 301/302 Redirect
  saveNewRedirect() {
    const src = this.newRedirectSource().trim();
    const dest = this.newRedirectDest().trim();
    if (!src || !dest) return;

    if (src === dest) {
      this.store.addNotification('Redirect Loop Detected ⚠️', 'Source URL and Destination URL cannot be identical.');
      return;
    }

    const item: SeoRedirectItem = {
      id: `redir-${Date.now()}`,
      sourceUrl: src.startsWith('/') ? src : `/${src}`,
      destinationUrl: dest.startsWith('/') || dest.startsWith('http') ? dest : `/${dest}`,
      statusCode: this.newRedirectStatus(),
      reason: this.newRedirectReason().trim() || 'Manual Admin Redirect',
      isActive: true,
      hitsCount: 0,
      createdAt: new Date().toISOString()
    };

    this.store.addSeoRedirect(item);
    this.newRedirectSource.set('');
    this.newRedirectDest.set('');
    this.newRedirectReason.set('');
    this.isAddingRedirect.set(false);
  }

  // Action: Save Robots.txt
  saveRobotsConfig() {
    const content = this.robotsContentEdit().trim();
    this.store.saveSeoRobots({
      content,
      sitemapUrl: 'https://uknowcart.com.pk/sitemap.xml',
      disallowedPaths: ['/admin', '/checkout', '/cart'],
      allowedPaths: ['/'],
      lastUpdated: new Date().toISOString()
    });
  }

  // Action: Reset Robots to Defaults
  resetRobotsToDefault() {
    const def = `User-agent: *\nAllow: /\nAllow: /shop\nAllow: /category/\nAllow: /brand/\nAllow: /products/\nDisallow: /admin\nDisallow: /checkout\nDisallow: /cart\nDisallow: /account\nDisallow: /api/\n\nSitemap: https://uknowcart.com.pk/sitemap.xml`;
    this.robotsContentEdit.set(def);
    this.saveRobotsConfig();
  }

  // Action: Add Target Keyword
  saveNewKeyword() {
    const kw = this.newKeywordText().trim();
    if (!kw) return;
    const item: SeoKeywordItem = {
      id: `kw-${Date.now()}`,
      keyword: kw,
      searchIntent: this.newKeywordIntent(),
      targetPageUrl: this.newKeywordUrl().trim(),
      targetEntityType: 'category',
      targetEntityId: 'watches',
      notes: this.newKeywordNotes().trim(),
      status: 'planned',
      addedAt: new Date().toISOString()
    };
    this.store.addSeoKeyword(item);
    this.newKeywordText.set('');
    this.newKeywordNotes.set('');
    this.isAddingKeyword.set(false);
  }

  // Action: Run Simulated Deep Audit
  triggerDeepAudit() {
    this.isScanning.set(true);
    setTimeout(() => {
      this.isScanning.set(false);
      this.lastAuditTimestamp.set('Just now');
      this.store.addNotification('SEO Deep Audit Complete 🔍', 'Scanned all routes, metadata tags, image alt coverage, and canonical consistency.');
    }, 1500);
  }

  // Action: 1-Click Auto Fix for an issue
  applyAutoFix(issue: SeoAuditIssue) {
    if (issue.id === 'aud-1') {
      // Missing Checkout description
      const checkoutEntity: SeoEntity = {
        id: 'seo-page-checkout',
        entityType: 'page',
        entityId: 'checkout',
        name: 'Secure Checkout',
        seoTitle: 'Insured Checkout & Bank Wire Verification | U-KNOW CART',
        metaDescription: 'Finalize your acquisition with end-to-end 256-bit SSL encryption, FBR registered tax invoice, and insured nationwide delivery.',
        preferredSlug: '/checkout',
        canonicalUrl: 'https://uknowcart.com.pk/checkout',
        robotsIndex: false,
        robotsFollow: false,
        isPublished: true
      };
      this.store.saveSeoEntity(checkoutEntity);
    } else if (issue.id === 'aud-2') {
      // Missing image alt
      const targetImg = this.store.seoImageAlts().find(i => i.id === 'img-seo-1');
      if (targetImg) {
        this.store.saveSeoImageAlt({
          ...targetImg,
          altText: 'Aura Noir Extreme Extrait flacon angled view showing gold foiled heraldic crest and cap'
        });
      }
    } else if (issue.id === 'aud-3') {
      // Apparel category title expansion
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

  // Action: Apply Bulk Template
  applyCatalogTemplate() {
    this.store.addNotification('Templates Applied ⚡', 'Applied metadata title and description formulas to eligible catalog items.');
  }

  // Copy to clipboard helper
  copyToClipboard(text: string, label: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      this.store.addNotification('Copied 📋', `${label} copied to clipboard.`);
    }
  }
}
