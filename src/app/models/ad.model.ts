export type AdPlacement =
  | 'home_hero'
  | 'home_below_hero'
  | 'home_promo_section'
  | 'shop_top'
  | 'shop_sidebar'
  | 'shop_grid_row_2'
  | 'shop_grid_row_4'
  | 'shop_grid_row_6'
  | 'category_top'
  | 'brand_top'
  | 'search_results'
  | 'product_landing_top'
  | 'product_landing_middle'
  | 'product_landing_bottom'
  | 'in_feed_card'
  | 'cart_page'
  | 'checkout_page'
  | 'footer';

export type AdTargetType = 'product' | 'category' | 'brand' | 'sub_category' | 'custom_url';
export type AdDeviceTarget = 'all' | 'desktop' | 'mobile';

export type AdType = 'banner' | 'text' | 'video';

export type AdStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'active'
  | 'paused'
  | 'completed'
  | 'archived';

export type PricingModel = 'fixed' | 'cpm' | 'cpc';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface StoreAd {
  id: string;
  name: string; // Ad Title / Internal name
  campaignName: string;
  advertiserName: string;
  advertiserId?: string;
  adType: AdType;
  headline?: string;
  title: string;
  description: string;
  businessLogo?: string;
  
  // Media Creative
  image: string;
  mobileImage?: string;
  videoUrl?: string;
  badge?: string;
  ctaText: string;

  // Required Destination URL / Landing Page
  destinationUrl: string;

  // Status & Approval Workflow
  status: AdStatus;
  rejectionReason?: string;
  approvedBy?: string;
  approvedAt?: string;

  // Schedule
  startDate: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  timezone?: string; // e.g. 'Asia/Karachi' or 'UTC'

  // Placements & Priorities
  priority: number; // 1 to 100 (100 = highest)
  placements: AdPlacement[];

  // Targeting
  targetType: AdTargetType;
  targetProductId?: string;
  targetCategory?: string;
  targetBrand?: string;
  targetSubCategory?: string;
  customUrl?: string;
  deviceTarget: AdDeviceTarget;
  cityTarget?: string[]; // e.g. ['all'] or ['Karachi', 'Lahore', 'Islamabad']

  // Budget & Pricing
  pricingModel: PricingModel;
  budget: number;
  dailyBudget?: number;
  cpmRate?: number; // Cost per 1000 impressions
  cpcRate?: number; // Cost per valid click
  maxImpressions?: number;
  maxClicks?: number;
  paymentStatus: PaymentStatus;

  // Live Performance & Analytics
  impressions: number;
  clicks: number;
  spending: number;
  revenue: number;

  createdAt: string;
  updatedAt: string;
}

export interface AdTrackingEvent {
  adId: string;
  campaignName: string;
  placement: AdPlacement;
  eventType: 'impression' | 'click';
  timestamp: string;
  targetType: AdTargetType;
  targetValue?: string;
  destinationUrl?: string;
  device?: string;
  ipHash?: string;
}

export interface AdDailyPerformance {
  date: string;
  impressions: number;
  clicks: number;
  ctr: number;
  spend: number;
}

export const AD_PLACEMENT_LABELS: Record<AdPlacement, string> = {
  home_hero: 'Homepage Hero Banner',
  home_below_hero: 'Homepage Below Hero',
  home_promo_section: 'Homepage Promo Section',
  shop_top: 'Shop Page Top Banner',
  shop_sidebar: 'Shop Page Sidebar Widget',
  shop_grid_row_2: 'Shop Product Grid after Row 2',
  shop_grid_row_4: 'Shop Product Grid after Row 4',
  shop_grid_row_6: 'Shop Product Grid after Row 6',
  category_top: 'Category Page Top Banner',
  brand_top: 'Brand Page Top Banner',
  search_results: 'Search Results Page',
  product_landing_top: 'Product Landing Page Top',
  product_landing_middle: 'Product Landing Page Middle',
  product_landing_bottom: 'Product Landing Page Bottom',
  in_feed_card: 'In-Feed Ad Card (Interspersed in Product Grid)',
  cart_page: 'Shopping Cart Page Placement',
  checkout_page: 'VIP Checkout Page',
  footer: 'Website Footer Banner'
};
