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
  isActive?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  items: DealItemPayload[];
}
