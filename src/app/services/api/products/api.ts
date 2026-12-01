import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Product, ProductVariant } from '../../../models/product.model';
import { ApiBase } from '../core/api-base';

export interface ProductListQuery {
  category?: string;
  subCategory?: string;
  brand?: string;
  tier?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  city?: string;
  featured?: boolean;
  showOnHome?: boolean;
  showOnBanner?: boolean;
  carousel?: boolean;
  stockStatus?: 'in-stock' | 'low-stock' | 'out-of-stock';
  archived?: boolean;
  includeArchived?: boolean;
  ownerId?: string;
  sortBy?: 'relevance' | 'price-asc' | 'price-desc' | 'name-asc' | 'stock-desc';
  page?: number;
  limit?: number;
}

export interface ProductListSummary {
  total: number;
  banner: number;
  lowStock: number;
  outOfStock: number;
}

export interface ProductFilterOptions {
  categories: string[];
  brands: string[];
  subCategories: string[];
}

export interface ProductListResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  limit?: number;
  pages?: number;
  products: Product[];
  summary?: ProductListSummary;
  filterOptions?: ProductFilterOptions;
}

export type ProductUpdatePayload = Omit<Partial<Product>, 'expiresAt'> & {
  clearDiscount?: boolean;
  expiresAt?: string | null;
};

export interface CatalogFacetsResponse {
  success: boolean;
  categories: Array<{ id: string; count: number }>;
  brands: Array<{ name: string; count: number }>;
  brandCategories: Array<{ brand: string; category: string; count: number }>;
  storefrontCounts?: {
    shopTotal: number;
    homeCount: number;
    carouselCount: number;
    bannerProductCount: number;
    heroBannerCount: number;
    promoCardCount: number;
    trustCount: number;
  };
}

/** Catalog, product CRUD, SKU generation and product variants. */
@Injectable({ providedIn: 'root' })
export class ProductsApi extends ApiBase {
  async getProducts(query: ProductListQuery = {}): Promise<ProductListResponse> {
    const params = new HttpParams({
      fromObject: Object.fromEntries(
        Object.entries(query)
          .filter(([, value]) => value !== undefined && value !== null)
          .map(([key, value]) => [key, String(value)])
      )
    });
    return firstValueFrom(
      this.http.get<ProductListResponse>(`${this.baseUrl}/products`, { params, headers: this.getHeaders() })
    );
  }

  async getCatalogFacets(): Promise<CatalogFacetsResponse> {
    return firstValueFrom(
      this.http.get<CatalogFacetsResponse>(`${this.baseUrl}/products/facets`)
    );
  }

  async getProductById(id: string): Promise<{ success: boolean; product: Product }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; product: Product }>(`${this.baseUrl}/products/${encodeURIComponent(id)}`)
    );
  }

  /**
   * Asks the backend for the next globally unique SKU (products and variants
   * share one namespace). The admin can still edit the value before saving.
   */
  async generateSku(payload: {
    category?: string;
    brand?: string;
    productName?: string;
    parentProductId?: string;
    variantCode?: string;
    variantName?: string;
    color?: string;
    size?: string;
    variantType?: string;
  }): Promise<{ success: boolean; sku: string }> {
    return firstValueFrom(
      this.http.post<{ success: boolean; sku: string }>(`${this.baseUrl}/products/generate-sku`, payload, { headers: this.getHeaders() })
    );
  }

  async createProduct(productData: Partial<Product> & Pick<Product, 'name' | 'price' | 'sku' | 'category'>): Promise<{ success: boolean; product: Product; message: string }> {
    return firstValueFrom(
      this.http.post<{ success: boolean; product: Product; message: string }>(`${this.baseUrl}/products`, productData, { headers: this.getHeaders() })
    );
  }

  async updateProduct(id: string, productData: ProductUpdatePayload): Promise<{ success: boolean; product: Product; message: string }> {
    return firstValueFrom(
      this.http.put<{ success: boolean; product: Product; message: string }>(`${this.baseUrl}/products/${encodeURIComponent(id)}`, productData, { headers: this.getHeaders() })
    );
  }

  async deleteProduct(id: string): Promise<{ success: boolean; message: string }> {
    return firstValueFrom(
      this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/products/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async restoreProduct(id: string): Promise<{ success: boolean; product: Product; message: string }> {
    return firstValueFrom(
      this.http.patch<{ success: boolean; product: Product; message: string }>(
        `${this.baseUrl}/products/${encodeURIComponent(id)}/restore`,
        {},
        { headers: this.getHeaders() }
      )
    );
  }

  async purgeProduct(id: string): Promise<{ success: boolean; message: string }> {
    return firstValueFrom(
      this.http.delete<{ success: boolean; message: string }>(
        `${this.baseUrl}/products/${encodeURIComponent(id)}/permanent`,
        { headers: this.getHeaders(), body: { confirmation: 'DELETE' } }
      )
    );
  }

  async createProductVariant(productId: string, variantData: Partial<ProductVariant> & Pick<ProductVariant, 'name' | 'sku' | 'price'>): Promise<{ success: boolean; variantId: string; productId: string; message: string; sku?: string }> {
    return firstValueFrom(
      this.http.post<{ success: boolean; variantId: string; productId: string; message: string }>(
        `${this.baseUrl}/products/${encodeURIComponent(productId)}/variants`,
        variantData,
        { headers: this.getHeaders() }
      )
    );
  }

  async updateProductVariant(id: string, variantData: Partial<ProductVariant>): Promise<{ success: boolean; productId: string; message: string }> {
    return firstValueFrom(
      this.http.put<{ success: boolean; productId: string; message: string }>(
        `${this.baseUrl}/products/variants/${encodeURIComponent(id)}`,
        variantData,
        { headers: this.getHeaders() }
      )
    );
  }

  async deleteProductVariant(id: string): Promise<{ success: boolean; productId: string; message: string }> {
    return firstValueFrom(
      this.http.delete<{ success: boolean; productId: string; message: string }>(
        `${this.baseUrl}/products/variants/${encodeURIComponent(id)}`,
        { headers: this.getHeaders() }
      )
    );
  }
}
