/** Where a deal is allowed to appear on the storefront (mirrors ad placements). */
export type DealPlacement =
  | 'home_deals'
  | 'home_in_feed'
  | 'shop_in_feed'
  | 'search_in_feed';

export const DEAL_PLACEMENT_LABELS: Record<DealPlacement, string> = {
  home_deals: 'Homepage Deals Section',
  home_in_feed: 'Homepage Product Grid (between cards)',
  shop_in_feed: 'Shop Product Grid (between cards)',
  search_in_feed: 'Search Results (between cards)'
};

/** Bundle deals: one admin-set price for a group of products. */
export interface DealProduct {
  id: string;
  name: string;
  price: number;
  originalPrice?: number | null;
  image?: string | null;
  stock: number;
  quantity: number;
  sku?: string | null;
  category?: string | null;
}

export interface Deal {
  id: string;
  title: string;
  description?: string;
  badge?: string | null;
  imageUrl?: string | null;
  dealPrice: number;
  regularTotal: number;
  savings: number;
  savingsPercent: number;
  placements: DealPlacement[];
  priority: number;
  isActive: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  itemCount: number;
  products: DealProduct[];
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DealItemPayload {
  productId: string;
  quantity: number;
}

export interface DealPayload {
  title: string;
  description?: string;
  dealPrice: number;
  badge?: string;
  imageUrl?: string;
  placements?: DealPlacement[];
  priority?: number;
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  items: DealItemPayload[];
}
