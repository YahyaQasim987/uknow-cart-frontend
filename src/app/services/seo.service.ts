import { Injectable, inject, effect } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { StoreService } from './store.service';
import { Product, ProductCategory } from '../models/product.model';

export interface SeoMetadata {
  title: string;
  description: string;
  keywords?: string[];
  ogType?: 'website' | 'product';
  ogImage?: string;
  canonicalUrl?: string;
  schema?: object;
  robotsIndex?: boolean;
  robotsFollow?: boolean;
}

const CATEGORY_SEO_DATA: Record<string, { title: string; description: string; keywords: string[] }> = {
  all: {
    title: "U-KNOW CART — Pakistan's Multi-Vendor Online Marketplace",
    description: 'Shop every category from trusted vendors — electronics, fashion, watches, jewellery, beauty, home and more. Secure checkout and nationwide delivery across Pakistan.',
    keywords: ['online marketplace pakistan', 'multi vendor marketplace', 'online shopping pakistan', 'electronics', 'fashion', 'watches', 'jewellery', 'home essentials']
  },
  jewelry: {
    title: 'Fine Joaillerie & 18K Solid Gold Jewelry | U-KNOW CART',
    description: 'Adorn yourself with bespoke 18K solid gold bangles, VS-clarity diamond eternity rings, and artisanal gemstone treasures with certified hallmarking.',
    keywords: ['18k gold bangle', 'diamond eternity ring', 'fine jewelry pakistan', 'solid gold', 'solitaire diamond']
  },
  watches: {
    title: 'Haute Horology & Swiss Luxury Timepieces | U-KNOW CART',
    description: 'Discover certified automatic chronographs, sapphire crystal titanium timepieces, and tourbillon masterworks with nationwide insured delivery.',
    keywords: ['luxury watches pakistan', 'swiss movement', 'titanium chronograph', 'rolex audemars', 'perpetual calendar']
  },
  apparel: {
    title: 'Sartorial Couture & Mongolian Cashmere | U-KNOW CART',
    description: 'Double-faced Melton wool outerwear, 100% Loro Piana grade-A cashmere, and bespoke Italian tailoring sculpted for executive presence.',
    keywords: ['cashmere overcoat', 'melton wool trench', 'bespoke tailoring', 'mens luxury fashion', 'sartorial wear']
  },
  fragrances: {
    title: 'Rare Perfumery & Extrait de Parfum | U-KNOW CART',
    description: 'Immense Cambodian royal agarwood, Persian saffron extracts, and Bulgarian rose attars handcrafted into long-lasting extrait de parfum.',
    keywords: ['royal cambodian oud', 'saffron perfume', 'extrait de parfum', 'niche fragrance', 'oriental attar']
  },
  electronics: {
    title: 'Audiophile Sound & Precision Acoustic Monitors | U-KNOW CART',
    description: 'Experience dual electrostatic ribbon tweeters, kevlar acoustic cones, and flagship audiophile sound equipment with pure harmonic fidelity.',
    keywords: ['audiophile speakers', 'acoustic soundstage', 'ribbon tweeters', 'studio monitors', 'high end audio']
  }
};

@Injectable({
  providedIn: 'root'
})
export class SeoService {
  private titleService = inject(Title);
  private metaService = inject(Meta);
  private document = inject(DOCUMENT);
  private store = inject(StoreService);

  private readonly siteName = 'U-KNOW CART';
  private readonly defaultImage = 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1200&q=80';

  constructor() {
    // Reactive SEO synchronization: runs automatically whenever user switches views, selects products, or filters categories
    effect(() => {
      const activeView = this.store.activeView();
      const selectedProd = this.store.selectedProduct();
      const isProductModal = this.store.isProductModalOpen();
      const selectedCategory = this.store.activeCategory();
      const searchQuery = this.store.searchQuery();
      const cartCount = this.store.cart().reduce((sum, item) => sum + item.quantity, 0);

      // 1. Product Detail Page or Product Modal is Active
      if ((activeView === 'product-detail' || isProductModal) && selectedProd) {
        this.applyProductSeo(selectedProd);
        return;
      }

      // 2. Search View is Active
      if (activeView === 'search') {
        const query = searchQuery.trim();
        this.applySeo({
          title: query 
            ? `Search: "${query}" | U-KNOW CART`
            : 'Search All Products | U-KNOW CART',
          description: query 
            ? `Explore products matching "${query}" from trusted sellers across every category, with secure checkout and nationwide delivery in Pakistan.`
            : 'Search products, brands and categories from trusted sellers across Pakistan.',
          ogType: 'website'
        });
        return;
      }

      // 3. Shopping Bag (Cart) View
      if (activeView === 'cart') {
        this.applySeo({
          title: cartCount > 0 
            ? `Shopping Bag (${cartCount} item${cartCount > 1 ? 's' : ''}) | U-KNOW CART`
            : 'Your Shopping Bag | U-KNOW CART',
          description: 'Review your selected items, verify specifications, and proceed to secure nationwide checkout.',
          ogType: 'website'
        });
        return;
      }

      // 4. Wishlist View
      if (activeView === 'wishlist') {
        this.applySeo({
          title: 'Curated Wishlist & Saved Selections | U-KNOW CART',
          description: 'Manage your saved products from every category in one place.',
          ogType: 'website'
        });
        return;
      }

      // 5. Checkout View
      if (activeView === 'checkout') {
        this.applySeo({
          title: 'Secure Checkout & Delivery Verification | U-KNOW CART',
          description: 'Finalize your acquisition with secure advance deposit, FBR compliant invoicing, and insured delivery via TCS and Leopard Couriers.',
          ogType: 'website'
        });
        return;
      }

      // 6. Order History View
      if (activeView === 'order-history') {
        this.applySeo({
          title: 'Purchase History & Consignment Tracking | U-KNOW CART',
          description: 'Track ongoing TCS and Leopard courier parcels, view official tax invoices, and manage past orders.',
          ogType: 'website'
        });
        return;
      }

      // 7. Executive Merchant Admin View
      if (activeView === 'admin') {
        this.applySeo({
          title: 'Executive Merchant Console | U-KNOW CART',
          description: 'Multi-vendor marketplace console for catalog, vendor inventory, tax compliance, and multi-courier parcel tracking.',
          ogType: 'website'
        });
        return;
      }

      // 8. Category Filtered Catalog or Default Store View
      const categoryKey = selectedCategory || 'all';
      const customCatSeo = this.store.seoEntities().find(e => e.entityType === 'category' && e.entityId === categoryKey);
      const catData = CATEGORY_SEO_DATA[categoryKey] || CATEGORY_SEO_DATA.all;
      
      this.applySeo({
        title: customCatSeo?.seoTitle || catData.title,
        description: customCatSeo?.metaDescription || catData.description,
        keywords: customCatSeo?.relatedKeywords || catData.keywords,
        canonicalUrl: customCatSeo?.canonicalUrl,
        robotsIndex: customCatSeo?.robotsIndex ?? true,
        robotsFollow: customCatSeo?.robotsFollow ?? true,
        ogType: 'website',
        schema: {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          'name': this.siteName,
          'description': customCatSeo?.metaDescription || catData.description,
          'potentialAction': {
            '@type': 'SearchAction',
            'target': `${this.getBaseUrl()}?search={search_term_string}`,
            'query-input': 'required name=search_term_string'
          }
        }
      });
    });
  }

  /**
   * Generates and applies SEO meta tags for a specific product
   */
  private applyProductSeo(product: Product): void {
    const customSeo = this.store.seoEntities().find(e => e.entityType === 'product' && e.entityId === product.id);

    const brand = product.brand ? `${product.brand} ` : '';
    const formattedPrice = this.store.formatPrice(product.price);
    const defaultTitle = `${product.name} | ${brand}${product.category.toUpperCase()} – ${this.siteName}`;
    const title = customSeo?.seoTitle || defaultTitle;
    
    // Construct rich, actionable description adhering to SEO length guidelines (120-160 chars)
    let defaultDesc = product.description.length > 140 
      ? `${product.description.substring(0, 137)}...` 
      : product.description;
    
    defaultDesc = `${product.name} (${formattedPrice}). ${defaultDesc} Certified authentic with insured delivery across Pakistan.`;
    if (defaultDesc.length > 160) {
      defaultDesc = defaultDesc.substring(0, 157) + '...';
    }
    const description = customSeo?.metaDescription || defaultDesc;

    const image = customSeo?.ogImage || (product.images && product.images.length > 0 ? product.images[0] : this.defaultImage);
    const keywords = [
      product.name.toLowerCase(),
      product.category,
      product.brand?.toLowerCase() || '',
      product.sku || '',
      ...(customSeo?.relatedKeywords || []),
      ...(product.tags || [])
    ].filter(Boolean);

    // Genuine review count calculation — zero fabricated fallbacks
    const genuineReviewCount = product.reviewsCount || product.reviewCount || 0;

    // Schema.org Product structured data
    const schema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      'name': product.name,
      'image': product.images || [image],
      'description': description,
      'sku': product.sku || product.id,
      'brand': {
        '@type': 'Brand',
        'name': product.brand || this.siteName
      },
      'offers': {
        '@type': 'Offer',
        'url': customSeo?.canonicalUrl || `${this.getBaseUrl()}#product-${product.id}`,
        'priceCurrency': 'PKR',
        'price': product.price,
        'itemCondition': 'https://schema.org/NewCondition',
        'availability': product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        'seller': {
          '@type': 'Organization',
          'name': this.siteName
        }
      },
      ...(product.rating && genuineReviewCount > 0 ? {
        'aggregateRating': {
          '@type': 'AggregateRating',
          'ratingValue': product.rating,
          'reviewCount': genuineReviewCount
        }
      } : {})
    };

    this.applySeo({
      title,
      description,
      keywords,
      ogType: 'product',
      ogImage: image,
      canonicalUrl: customSeo?.canonicalUrl,
      robotsIndex: customSeo?.robotsIndex ?? true,
      robotsFollow: customSeo?.robotsFollow ?? true,
      schema
    });
  }

  /**
   * Applies metadata tags to the document head
   */
  private applySeo(metadata: SeoMetadata): void {
    // 1. Update <title>
    this.titleService.setTitle(metadata.title);

    // 2. Standard Meta Tags
    this.metaService.updateTag({ name: 'description', content: metadata.description });
    if (metadata.keywords && metadata.keywords.length > 0) {
      this.metaService.updateTag({ name: 'keywords', content: metadata.keywords.join(', ') });
    }
    const robotsDirective = `${metadata.robotsIndex !== false ? 'index' : 'noindex'}, ${metadata.robotsFollow !== false ? 'follow' : 'nofollow'}`;
    this.metaService.updateTag({ name: 'robots', content: robotsDirective });

    // 3. OpenGraph Tags
    this.metaService.updateTag({ property: 'og:title', content: metadata.title });
    this.metaService.updateTag({ property: 'og:description', content: metadata.description });
    this.metaService.updateTag({ property: 'og:type', content: metadata.ogType || 'website' });
    this.metaService.updateTag({ property: 'og:site_name', content: this.siteName });
    this.metaService.updateTag({ property: 'og:image', content: metadata.ogImage || this.defaultImage });

    const currentUrl = this.getCurrentUrl();
    this.metaService.updateTag({ property: 'og:url', content: metadata.canonicalUrl || currentUrl });

    // 4. Twitter Cards
    this.metaService.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.metaService.updateTag({ name: 'twitter:title', content: metadata.title });
    this.metaService.updateTag({ name: 'twitter:description', content: metadata.description });
    this.metaService.updateTag({ name: 'twitter:image', content: metadata.ogImage || this.defaultImage });

    // 5. Update Canonical Link
    this.updateCanonicalUrl(metadata.canonicalUrl || currentUrl);

    // 6. Update Schema.org JSON-LD structured data script
    if (metadata.schema) {
      this.updateJsonLd(metadata.schema);
    }
  }

  /**
   * Updates or creates the canonical link tag in the document head
   */
  private updateCanonicalUrl(url: string): void {
    if (typeof this.document === 'undefined') return;
    try {
      let link: HTMLLinkElement | null = this.document.querySelector('link[rel="canonical"]');
      if (!link) {
        link = this.document.createElement('link');
        link.setAttribute('rel', 'canonical');
        this.document.head.appendChild(link);
      }
      link.setAttribute('href', url);
    } catch {
      // Ignored in non-browser or restricted contexts
    }
  }

  /**
   * Updates or injects the Schema.org JSON-LD script into the document head
   */
  private updateJsonLd(data: object): void {
    if (typeof this.document === 'undefined') return;
    try {
      let script: HTMLScriptElement | null = this.document.getElementById('app-schema-jsonld') as HTMLScriptElement;
      if (!script) {
        script = this.document.createElement('script');
        script.id = 'app-schema-jsonld';
        script.type = 'application/ld+json';
        this.document.head.appendChild(script);
      }
      script.text = JSON.stringify(data);
    } catch {
      // Ignored in non-browser or restricted contexts
    }
  }

  private getBaseUrl(): string {
    if (typeof window !== 'undefined' && window.location) {
      return window.location.origin;
    }
    return 'https://uknowcart.com.pk';
  }

  private getCurrentUrl(): string {
    if (typeof window !== 'undefined' && window.location) {
      return window.location.href;
    }
    return 'https://uknowcart.com.pk/';
  }
}
