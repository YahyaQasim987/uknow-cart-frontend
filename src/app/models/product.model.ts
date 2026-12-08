import { ProductIdentity } from './comparison.model';

export type ProductCategory = 'all' | 'watches' | 'electronics' | 'fragrances' | 'perfumes' | 'jewelry' | 'apparel' | string;

export type LuxuryTier = 'Ultra Luxury' | 'Luxury' | 'Bespoke Heritage' | 'Premium Selection' | 'Signature Standard' | 'Masterpiece' | 'Heritage' | 'Limited Vault' | 'Bespoke' | 'Premier' | string;

export interface ProductReview {
  id: string;
  productId: string;
  productName?: string;
  userName: string;
  userCity?: string;
  rating: number;
  comment: string;
  date: string;
  verifiedPurchase: boolean;
  videoUrl?: string; // 30-second client review video
  videoThumbnail?: string;
  videoDuration?: number; // Duration in seconds (strictly <= 30)
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  color?: string;
  size?: string;
  variantType?: string; // e.g. 'Color' | 'Size' | 'Material' | 'Edition' | 'Storage'
  variantCode?: string; // Short code e.g. 'BLK-01', '18K-GLD'
  barcode?: string;
  isActive?: boolean; // Variant active status
  isFullVariant?: boolean; // Flag distinguishing Full Edition vs Short Variant
  image?: string;
  images?: string[]; // Multiple high-res photos for Full Edition
  videoUrl?: string; // Dedicated showcase MP4 video for this edition
  costPrice?: number;
  originalPrice?: number;
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  subtitle?: string;
  description?: string;
  brand?: string;
  subCategory?: string;
  luxuryTier?: LuxuryTier;
  deliveryDays?: number;
  deliveryTimelineNote?: string;
  deliveryCharges?: number | null;
  deliveryAdvanceRequired?: boolean;
  deliveryAdvanceType?: 'percentage' | 'fixed';
  deliveryAdvanceValue?: number;
  urgentDeliveryAdvanceRequired?: boolean;
  urgentDeliveryAdvanceType?: 'percentage' | 'fixed';
  urgentDeliveryAdvanceValue?: number;
  advancePaymentRequired?: boolean;
  paymentPolicy?: 'cod' | 'advance_deposit' | 'full_prepay';
  advancePaymentType?: 'percentage' | 'fixed';
  advancePaymentAmount?: number;
  advancePaymentPercent?: number;
  advancePaymentValue?: number;
  cityRestrictionMode?: 'all' | 'restricted';
  allowedCities?: string[];
  standaloneInCatalog?: boolean; // Show in main Shop/Catalog as standalone card
  badge?: string;
  expiresAt?: string;
}

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  subCategory?: string;
  brand?: string;
  luxuryTier?: LuxuryTier;
  price: number;
  costPrice?: number;
  originalPrice?: number;
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  rating: number;
  reviewsCount: number;
  reviewCount?: number;
  images: string[];
  videoUrl?: string;
  hoverVideoUrl?: string;
  hoverImage?: string;
  hoverMediaType?: 'video' | 'image' | 'none' | 'auto';
  parentProductId?: string;
  description: string;
  stock: number;
  reservedStock?: number;
  availableStock?: number;
  sku: string;
  adminId?: string;
  ownerId?: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerWhatsapp?: string;
  ownerEmail?: string;
  ownerBankName?: string;
  ownerBankAccountTitle?: string;
  ownerBankAccountNumber?: string;
  tags: string[];
  badge?: string;
  featured?: boolean;
  isFeatured?: boolean;
  showOnHome?: boolean; // When true, displays on Main Storefront Homepage curated showcase
  isNew?: boolean;
  
  // Delivery & Payment & City Restriction (Fraud & Risk Prevention)
  deliveryDays?: number; // defaults to 3
  deliveryTimelineNote?: string;
  deliveryCharges?: number | null; // Optional custom delivery charges (PKR). Defaults to standard store rate (Rs. 350) if unset
  deliveryChargeIsCustom?: boolean;
  showInCarousel?: boolean; // When true, the product appears in the homepage featured carousel
  paymentPolicy?: 'cod' | 'advance_deposit' | 'full_prepay';
  advancePaymentRequired?: boolean;
  advancePaymentType?: 'percentage' | 'fixed';
  advancePaymentAmount?: number;
  advancePaymentPercent?: number;
  advancePaymentValue?: number;
  deliveryAdvanceRequired?: boolean; // Standard delivery advance (separate from the product advance)
  deliveryAdvanceType?: 'percentage' | 'fixed';
  deliveryAdvanceValue?: number;
  urgentDeliveryAdvanceRequired?: boolean; // Urgent delivery advance
  urgentDeliveryAdvanceType?: 'percentage' | 'fixed';
  urgentDeliveryAdvanceValue?: number;
  cityRestrictionMode?: 'all' | 'restricted'; // Fraud protection for expensive products
  allowedCities?: string[]; // Specific cities where this product can be delivered

  // Hero Banner Feature
  showOnBanner?: boolean;
  bannerImage?: string; // High-res wide banner image for homepage hero
  bannerDesktopImage?: string; // 16:9 Desktop (1920x1080)
  bannerTabletImage?: string; // 16:10 Tablet (1600x1000)
  bannerMobileImage?: string; // 4:5 Mobile (1080x1350)
  bannerTitle?: string;
  bannerSubtitle?: string;
  bannerEyebrow?: string;
  bannerBadge?: string;

  // Time limit / Expiry
  expiresAt?: string; // ISO date string
  archivedAt?: string; // Archived products stay in the database and can be restored
  archivedBy?: string;
  archiveReason?: string;

  // Product Identity (Exact External Matching)
  identity?: ProductIdentity;
  gtin?: string;
  mpn?: string;
  modelNumber?: string;
  warranty?: string;
  seoTitle?: string;
  metaDescription?: string;
  urlSlug?: string;
  imageAltText?: string;

  // Category & Subcategory descriptive metadata (added during product creation/editing)
  categoryDescription?: string;
  subCategoryDescription?: string;

  // Variants
  variantsMode?: 'none' | 'short' | 'full';
  variants?: ProductVariant[];
  selectedVariant?: ProductVariant;
}

/**
 * Creates deep SEO-optimized product URLs like Daraz & modern e-commerce stores:
 * e.g. /products/m10-wireless-bluetooth-earbuds-tws-i269532475-s1709643156.html
 */
export function createProductSlug(product: Product): string {
  const cleanName = (product.name || 'product')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const cleanId = (product.id || '').replace(/^prod-/i, '').trim();
  const rawSku = product.sku || `1709${cleanId}`;
  const cleanSku = rawSku.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return `${cleanName}-i${cleanId}-s${cleanSku}.html`;
}

export function extractIdFromProductSlug(slug: string): string | null {
  if (!slug) return null;
  // Match -i<id> optionally followed by -s<sku> and .html
  const match = slug.match(/-i([a-zA-Z0-9_]+?)(?:-s[a-zA-Z0-9_]+)?(?:\.html)?$/i);
  if (match) {
    return match[1];
  }
  const simpleMatch = slug.match(/-i([a-zA-Z0-9_-]+)/i);
  if (simpleMatch) {
    const raw = simpleMatch[1];
    return raw.includes('-s') ? raw.split('-s')[0] : raw;
  }
  if (slug.startsWith('prod-')) {
    return slug;
  }
  return null;
}

export type PromoLinkType = 'product' | 'category' | 'custom' | 'shop';

export interface TrustIndicator {
  id: string;
  icon: string; // 'shield', 'clock', 'gem', 'truck', 'headset', 'sparkles'
  title: string;
  subtitle?: string;
  displayOrder?: number;
  active: boolean;
}

export interface CarouselSettings {
  autoPlay: boolean;
  slideDuration: number; // in milliseconds (e.g. 6500)
  showArrows: boolean;
  showIndicators: boolean;
}

export interface PromoCard {
  id: string;
  internalName?: string;
  tag: string;
  title: string;
  description: string;
  image: string;
  mobileImage?: string;
  overlayOpacity?: number; // 0 to 100
  linkType: PromoLinkType;
  targetProductId?: string;
  targetCategory?: ProductCategory;
  targetSubCategory?: string;
  customUrl?: string;
  actionText: string;
  badge?: string;
  active: boolean;
  order?: number;
  displayOrder?: number;
}

export interface HeroBannerSlide {
  id: string;
  internalName?: string;
  theme: 'dark' | 'dark-gold' | 'light-minimal';
  eyebrow: string;
  categoryLabel?: string;
  title: string;
  subtitle: string;
  image: string;
  desktopImage?: string; // 16:9 Desktop (1920x1080)
  tabletImage?: string;  // 16:10 Tablet (1600x1000)
  mobileImage?: string;  // 4:5 Mobile (1080x1350)
  overlayOpacity?: number; // 0 to 100
  buttonText: string;
  badge: string;
  linkType: PromoLinkType;
  targetProductId?: string;
  targetCategory?: ProductCategory;
  targetSubCategory?: string;
  customUrl?: string;
  price?: number;
  originalPrice?: number;
  accentLabel?: string;
  active: boolean;
  order?: number;
  displayOrder?: number;
}


export interface CartItem {
  product: Product;
  quantity: number;
  selected: boolean; // Daraz style select/check toggle
  selectedColor?: string;
  selectedSize?: string;
  selectedVariant?: ProductVariant;
  backendCartItemId?: string;
  /** Set when this cart line is a bundle deal rather than a single product. */
  dealId?: string;
  isDeal?: boolean;
  unitPriceSnapshot?: number;
  costPriceSnapshot?: number;
}

export type Currency = 'USD' | 'PKR' | 'EUR' | 'GBP' | 'AED';
export type LanguageCode = 'en' | 'ur' | 'es' | 'ar' | 'fr';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type?: 'order' | 'system' | 'catalog' | 'inventory' | 'discount' | 'announcement' | 'cancellation' | 'advance_payment';
  audience?: 'all' | 'admin' | 'customer';
  orderId?: string;
  linkUrl?: string;
  customerName?: string;
  amount?: number;
  productName?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  theme: 'light' | 'dark';
  language: LanguageCode;
  currency: Currency;
}

export type AdminTab = 
  | 'overview' 
  | 'products' 
  | 'banners_promo' 
  | 'ads_manager'
  | 'orders' 
  | 'expense_calculator'
  | 'categories' 
  | 'variants' 
  | 'discounts' 
  | 'deals'
  | 'inventory' 
  | 'sales' 
  | 'fraud' 
  | 'analytics' 
  | 'tax'
  | 'customers'
  | 'reviews'
  | 'broadcast'
  | 'settings'
  | 'couriers'
  | 'payment_policies'
  | 'seo';
