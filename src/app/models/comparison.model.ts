import { Currency, Product, ProductCategory } from './product.model';

export type ComparisonMode = 'uknow' | 'other_websites';

export type ExternalMatchConfidence = 'EXACT_MATCH' | 'HIGH_CONFIDENCE_MATCH' | 'POSSIBLE_MATCH' | 'NO_MATCH';

export interface ProductIdentity {
  gtin?: string;
  gtinType?: 'UPC' | 'EAN' | 'ISBN' | 'GTIN-14' | 'OTHER';
  ean?: string;
  upc?: string;
  isbn?: string;
  mpn?: string;
  manufacturerPartNumber?: string;
  modelNumber?: string;
  manufacturer?: string;
  normalizedModel?: string;
  productFamily?: string;
  color?: string;
  size?: string;
  storage?: string;
  ram?: string;
  capacity?: string;
  dimensions?: string;
  specs?: Record<string, string | number>;
}

export interface ExternalProductOffer {
  id: string;
  providerId: string;
  merchantName: string;
  merchantLogo?: string;
  merchantDomain?: string;
  title: string;
  url: string;
  imageUrl: string;
  price: number;
  originalPrice?: number;
  currency: Currency;
  pricePKR?: number;
  availability: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PRE_ORDER';
  seller?: string;
  shipping?: string;
  warranty?: string;
  returnPolicy?: string;
  matchType: ExternalMatchConfidence;
  matchScore: number; // 0 - 100
  matchNotes?: string;
  lastUpdated: string;
  isDemo?: boolean;
}

export interface ProductComparisonResponse {
  productId: string;
  anchorProduct: Product;
  searchedAt: string;
  providerStatus: 'connected' | 'not_configured' | 'unavailable' | 'demo';
  matches: ExternalProductOffer[];
  totalOffers: number;
  exactMatchesCount: number;
}

export interface ExternalComparisonProviderConfig {
  id: string;
  name: string;
  domain: string;
  enabled: boolean;
  isDemo: boolean;
  reliabilityScore: number;
}

export interface AdminManualOfferOverride {
  id: string;
  productId: string;
  merchantName: string;
  title: string;
  url: string;
  imageUrl?: string;
  price: number;
  currency: Currency;
  availability: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  seller?: string;
  shipping?: string;
  warranty?: string;
  returnPolicy?: string;
  matchType: ExternalMatchConfidence;
  verifiedByAdmin: boolean;
  notes?: string;
  createdAt: string;
}
