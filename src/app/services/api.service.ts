import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams, HttpResponse } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';
import {
  CarouselSettings,
  HeroBannerSlide,
  Product,
  ProductVariant,
  PromoCard,
  TrustIndicator
} from '../models/product.model';

export interface CourierProvider {
  id: string;
  providerKey: string;
  displayName: string;
  enabled: boolean;
  isDefault: boolean;
  apiBaseUrl: string;
  apiKey?: string;
  apiKeySet?: boolean;
  apiKeyPreview?: string;
  authHeader: string;
  authScheme: string;
  bookMethod: string;
  bookPath: string;
  trackMethod: string;
  trackPath: string;
  cancelMethod: string;
  cancelPath: string;
  labelPath: string;
  pickupAddressId: string;
  serviceCode: string;
  defaultWeightKg: number;
  trackingField: string;
  statusField: string;
  eventsField: string;
  labelField: string;
  extraHeaders?: string;
  payloadTemplate: string;
  notes: string;
  configured: boolean;
}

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

export interface AuthResponse {
  success: boolean;
  message?: string;
  method?: 'website' | 'google' | 'facebook';
  verificationUrl?: string;
  token?: string;
  user?: {
    id: string;
    name: string;
    fullName?: string;
    email: string;
    role: 'admin' | 'customer';
    signupMethod: 'website' | 'google' | 'facebook' | 'unknown';
    status: string;
    phone?: string;
    primaryPhone?: string;
    secondaryPhone?: string;
    whatsappNumber?: string;
    avatar?: string;
    profileImage?: string;
    city?: string;
    address?: string;
    bio?: string;
    bankName?: string;
    bankAccountTitle?: string;
    bankAccountNumber?: string;
    lastLoginAt?: string;
  };
  debugResetToken?: string;
}

export interface AdvancePaymentPolicy {
  productAdvanceEnabled: boolean;
  productAdvanceType: 'percentage' | 'fixed';
  productAdvanceValue: number | null;
  deliveryAdvanceEnabled: boolean;
  deliveryAdvanceType: 'percentage' | 'fixed';
  deliveryAdvanceValue: number | null;
  applyDeliveryAdvanceToUrgent: boolean;
}

export interface CityAdvancePaymentPolicy extends AdvancePaymentPolicy {
  id?: string;
  cityName: string;
  isActive: boolean;
}

export interface RefundWorkflow {
  id: string;
  orderId: string;
  provider: 'bank_transfer' | 'easypaisa' | 'jazzcash' | 'other';
  amount: number;
  destinationHint?: string;
  status: 'requested' | 'under_review' | 'approved' | 'rejected' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'manually_refunded';
  providerReference?: string;
  paymentReference?: string;
  paymentTransactionId?: string;
  reason?: string;
  notes?: string;
  refundMethod?: string;
  refundDate?: string;
  adminNotes?: string;
  proofUrl?: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private http = inject(HttpClient);
  private readonly baseUrl = '/api/v1';

  // JWT Token State
  token = signal<string | null>(this.loadStoredToken());

  private loadStoredToken(): string | null {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('uknow_jwt_token') || localStorage.getItem('uknow_auth_token');
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  setToken(jwt: string | null) {
    this.token.set(jwt);
    if (typeof window !== 'undefined') {
      try {
        if (jwt) {
          localStorage.setItem('uknow_jwt_token', jwt);
          localStorage.removeItem('uknow_auth_token');
        } else {
          localStorage.removeItem('uknow_jwt_token');
          localStorage.removeItem('uknow_auth_token');
        }
      } catch (e) {}
    }
  }

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    const currentToken = this.token();
    if (currentToken) {
      headers = headers.set('Authorization', `Bearer ${currentToken}`);
    }
    return headers;
  }

  // ==========================================
  // AUTHENTICATION & RECOVERY
  // ==========================================

  private async authRequest<T extends { success?: boolean; message?: string; method?: string; token?: string; verificationUrl?: string; user?: { id?: string; role?: string; signupMethod?: string } }>(
    operation: string,
    path: string,
    request: () => Observable<HttpResponse<T>>
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    try {
      const response = await firstValueFrom(request());
      const body = response.body;
      if (!body) {
        throw new Error(`${operation} returned an empty response.`);
      }
      return body;
    } catch (error) {
      const httpError = error instanceof HttpErrorResponse ? error : null;
      const responseBody = httpError?.error;
      const serverMessage = responseBody && typeof responseBody === 'object' &&
        'message' in responseBody && typeof responseBody.message === 'string'
        ? responseBody.message
        : typeof responseBody === 'string' ? responseBody.slice(0, 500) : undefined;
      console.error(`[Auth API] ${operation} failed`, {
        status: httpError?.status ?? null,
        statusText: httpError?.statusText ?? null,
        url: httpError?.url ?? url,
        requestId: httpError?.headers.get('X-Request-Id') ?? undefined,
        serverMessage,
        errorName: error instanceof Error ? error.name : 'UnknownError',
        errorMessage: error instanceof Error ? error.message : String(error),
        likelyBackendUnavailable: httpError?.status === 0
      });
      throw error;
    }
  }

  async register(data: { method: 'website'; name: string; email: string; password: string; phone?: string; city?: string; address?: string }): Promise<AuthResponse> {
    const res = await this.authRequest<AuthResponse>(
      'Website signup',
      '/auth/register',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/register`, data, { observe: 'response' })
    );
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async login(data: { email: string; password: string }): Promise<AuthResponse> {
    const res = await this.authRequest<AuthResponse>(
      'Website login',
      '/auth/login',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, data, { observe: 'response' })
    );
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async oauthLogin(data: ({ method: 'google'; idToken: string } | { method: 'facebook'; accessToken: string }) & { phone?: string; city?: string; address?: string }): Promise<AuthResponse> {
    const res = await this.authRequest<AuthResponse>(
      `${data.method} OAuth login`,
      '/auth/oauth-login',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/oauth-login`, data, { observe: 'response' })
    );
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async resendVerificationEmail(email: string): Promise<{ success: boolean; message: string; verificationUrl?: string }> {
    return this.authRequest(
      'Resend email verification',
      '/auth/resend-verification',
      () => this.http.post<{ success: boolean; message: string; verificationUrl?: string }>(
        `${this.baseUrl}/auth/resend-verification`, { email }, { observe: 'response' }
      )
    );
  }

  async forgotPassword(email: string): Promise<AuthResponse> {
    return this.authRequest(
      'Forgot password',
      '/auth/forgot-password',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/forgot-password`, { email }, { observe: 'response' })
    );
  }

  async resetPassword(data: { token: string; newPassword: string }): Promise<{ success: boolean; message: string }> {
    return this.authRequest(
      'Reset password',
      '/auth/reset-password',
      () => this.http.post<{ success: boolean; message: string }>(
        `${this.baseUrl}/auth/reset-password`, data, { observe: 'response' }
      )
    );
  }

  async changePassword(data: { currentPassword: string; newPassword: string }): Promise<{ success: boolean; message: string }> {
    return this.authRequest(
      'Change password',
      '/auth/change-password',
      () => this.http.post<{ success: boolean; message: string }>(
        `${this.baseUrl}/auth/change-password`, data, { headers: this.getHeaders(), observe: 'response' }
      )
    );
  }

  async getMe(): Promise<{ success: boolean; user: AuthResponse['user'] }> {
    return this.authRequest(
      'Load current user',
      '/auth/me',
      () => this.http.get<{ success: boolean; user: AuthResponse['user'] }>(
        `${this.baseUrl}/auth/me`, { headers: this.getHeaders(), observe: 'response' }
      )
    );
  }

  async updateProfile(data: any): Promise<{ success: boolean; user: AuthResponse['user']; message: string }> {
    return firstValueFrom(
      this.http.put<{ success: boolean; user: AuthResponse['user']; message: string }>(`${this.baseUrl}/auth/profile`, data, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // PRODUCTS & INVENTORY
  // ==========================================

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

  async getCatalogFacets(): Promise<{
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
  }> {
    return firstValueFrom(
      this.http.get<{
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
      }>(`${this.baseUrl}/products/facets`)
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

  async uploadVariantImage(productId: string, variantId: string, image: File): Promise<{ success: boolean; url: string; message: string }> {
    const formData = new FormData();
    formData.append('image', image);
    return firstValueFrom(
      this.http.post<{ success: boolean; url: string; message: string }>(
        `${this.baseUrl}/uploads/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}/image`,
        formData,
        { headers: this.getHeaders().delete('Content-Type') }
      )
    );
  }

  async uploadImage(entity: 'products' | 'categories' | 'subcategories' | 'brands' | 'banners' | 'promo-cards', id: string, variant: 'image' | 'desktop' | 'tablet' | 'mobile', image: File): Promise<{ success: boolean; url: string; message: string }> {
    const formData = new FormData();
    formData.append('image', image);
    let headers = new HttpHeaders();
    const currentToken = this.token();
    if (currentToken) headers = headers.set('Authorization', `Bearer ${currentToken}`);
    return firstValueFrom(
      this.http.post<{ success: boolean; url: string; message: string }>(
        `${this.baseUrl}/uploads/${entity}/${encodeURIComponent(id)}/${variant}`,
        formData,
        { headers }
      )
    );
  }

  // ==========================================
  // ADVANCE PAYMENT POLICIES (GLOBAL + CITY)
  // ==========================================

  async getPaymentPolicies(): Promise<{
    success: boolean;
    adminId: string;
    globalPolicy: AdvancePaymentPolicy;
    cityPolicies: CityAdvancePaymentPolicy[];
  }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{
        success: boolean;
        adminId: string;
        globalPolicy: AdvancePaymentPolicy;
        cityPolicies: CityAdvancePaymentPolicy[];
      }>(`${this.baseUrl}/payment-policies`, { headers: this.getHeaders() })
    );
  }

  async updateGlobalPaymentPolicy(payload: Partial<AdvancePaymentPolicy>): Promise<{ success: boolean; message: string; globalPolicy: AdvancePaymentPolicy }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; message: string; globalPolicy: AdvancePaymentPolicy }>(
        `${this.baseUrl}/payment-policies`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async saveCityPaymentPolicy(payload: Partial<CityAdvancePaymentPolicy>): Promise<{ success: boolean; message: string; cityPolicy: CityAdvancePaymentPolicy }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; message: string; cityPolicy: CityAdvancePaymentPolicy }>(
        `${this.baseUrl}/payment-policies/cities`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async deleteCityPaymentPolicy(id: string): Promise<{ success: boolean; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<{ success: boolean; message: string }>(
        `${this.baseUrl}/payment-policies/cities/${encodeURIComponent(id)}`,
        { headers: this.getHeaders() }
      )
    );
  }

  // ==========================================
  // ORDERS & CHECKOUT PRICING
  // ==========================================

  async calculatePricing(orderPayload: any): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/pricing/calculate`, orderPayload)
    );
  }

  async createOrder(orderPayload: any, clientOrderId?: string): Promise<any> {
    let headers = this.getHeaders();
    if (clientOrderId) headers = headers.set('X-Client-Order-Id', clientOrderId);
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders`, orderPayload, { headers })
    );
  }

  async updateOrderPaymentStatus(orderId: string, payload: {
    paymentStatus: 'pending' | 'partially_paid' | 'paid' | 'failed' | 'refunded' | 'reversed' | 'disputed';
    reference?: string;
    reason: string;
    verifiedManually?: boolean;
  }): Promise<{ success: boolean; orderId: string; paymentStatus: string; orderStatus: string; paymentReview: boolean }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<{ success: boolean; orderId: string; paymentStatus: string; orderStatus: string; paymentReview: boolean }>(
        `${this.baseUrl}/payments/orders/${encodeURIComponent(orderId)}/status`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async releaseOrderPaymentReview(orderId: string): Promise<{ success: boolean; orderId: string; orderStatus: string; paymentReview: boolean }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; orderId: string; orderStatus: string; paymentReview: boolean }>(
        `${this.baseUrl}/payments/orders/${encodeURIComponent(orderId)}/release-review`,
        {},
        { headers: this.getHeaders() }
      )
    );
  }

  async getMyOrders(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/my-orders`, { headers: this.getHeaders() })
    );
  }

  async getCustomerOrder(id: string, guestToken?: string): Promise<any> {
    let headers = this.getHeaders();
    if (guestToken) headers = headers.set('X-Guest-Token', guestToken);
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}`, { headers })
    );
  }

  async cancelCustomerOrder(id: string, reason: string, guestToken?: string): Promise<any> {
    let headers = this.getHeaders();
    if (guestToken) headers = headers.set('X-Guest-Token', guestToken);
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}/cancel`, { reason }, { headers })
    );
  }

  async submitOrderPaymentProof(orderId: string, proof: {
    adminId: string;
    accountHolderName: string;
    paymentPlatform: string;
    transactionReference: string;
    amount: number;
    image: File;
  }): Promise<any> {
    await this.ensureAuthenticatedToken();
    const body = new FormData();
    body.append('adminId', proof.adminId);
    body.append('accountHolderName', proof.accountHolderName);
    body.append('paymentPlatform', proof.paymentPlatform);
    body.append('transactionReference', proof.transactionReference);
    body.append('amount', String(proof.amount));
    body.append('image', proof.image);
    const headers = this.getHeaders().delete('Content-Type');
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/payment-proofs`, body, { headers })
    );
  }

  async getOrderPaymentProofImage(orderId: string, proofId: string): Promise<Blob> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.get(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/payment-proofs/${encodeURIComponent(proofId)}/image`, {
        headers: this.getHeaders(),
        responseType: 'blob'
      })
    );
  }

  async reviewOrderPaymentProof(orderId: string, proofId: string, status: 'verified' | 'rejected', reason = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/payment-proofs/${encodeURIComponent(proofId)}/review`,
        { status, reason },
        { headers: this.getHeaders() }
      )
    );
  }

  async confirmOrderAdvancePayment(orderId: string, details: {
    transactionReference?: string;
    accountHolderName?: string;
    paymentPlatform?: string;
    amount?: number;
    note?: string;
  }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/confirm-advance`,
        details,
        { headers: this.getHeaders() }
      )
    );
  }

  async hideCancelledCustomerOrder(orderId: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.delete<any>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/customer-visibility`,
        { headers: this.getHeaders() }
      )
    );
  }

  async requestCustomerRefund(orderId: string, reason: string): Promise<{ success: boolean; refund: RefundWorkflow }> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; refund: RefundWorkflow }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds/request`,
        { reason },
        { headers: this.getHeaders() }
      )
    );
  }

  async getOrders(query: { status?: string; page?: number; limit?: number; search?: string; city?: string } = {}): Promise<any> {
    await this.ensureAdminToken();
    let params = new HttpParams();
    if (query.status) params = params.set('status', query.status);
    if (query.page) params = params.set('page', query.page);
    if (query.limit) params = params.set('limit', query.limit);
    if (query.search) params = params.set('search', query.search);
    if (query.city) params = params.set('city', query.city);
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders`, { headers: this.getHeaders(), params })
    );
  }

  async getCart(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/cart`, { headers: this.getHeaders() }));
  }

  async addCartItem(data: { productId: string; variantId?: string; quantity: number }): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.post<any>(`${this.baseUrl}/cart/items`, data, { headers: this.getHeaders() }));
  }

  async updateCartItem(id: string, quantity: number): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.put<any>(`${this.baseUrl}/cart/items/${encodeURIComponent(id)}`, { quantity }, { headers: this.getHeaders() }));
  }

  async removeCartItem(id: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/cart/items/${encodeURIComponent(id)}`, { headers: this.getHeaders() }));
  }

  async clearCustomerCart(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/cart`, { headers: this.getHeaders() }));
  }

  async getWishlist(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/wishlist`, { headers: this.getHeaders() }));
  }

  async addWishlistItem(productId: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.post<any>(`${this.baseUrl}/wishlist/items`, { productId }, { headers: this.getHeaders() }));
  }

  async removeWishlistItem(productId: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/wishlist/items/${encodeURIComponent(productId)}`, { headers: this.getHeaders() }));
  }

  async updateOrderStatus(id: string, status: string, reason = ''): Promise<any> {
    await this.ensureAdminToken();
    const url = `${this.baseUrl}/orders/${encodeURIComponent(id)}/status`;
    try {
      return await firstValueFrom(
        this.http.patch<any>(url, { status, reason }, { headers: this.getHeaders() })
      );
    } catch (error) {
      const httpError = error instanceof HttpErrorResponse ? error : null;
      console.error('[Orders API] Status update request failed', {
        orderId: id,
        status,
        httpStatus: httpError?.status ?? null,
        url: httpError?.url ?? url,
        response: httpError?.error ?? (error instanceof Error ? error.message : String(error))
      });
      throw error;
    }
  }

  async deleteOrder(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async getNotifications(): Promise<{ success: boolean; notifications: any[] }> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; notifications: any[] }>(`${this.baseUrl}/notifications`, { headers: this.getHeaders() })
    );
  }

  async markNotificationRead(id: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/notifications/${encodeURIComponent(id)}/read`, {}, { headers: this.getHeaders() })
    );
  }

  async markAllNotificationsRead(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/notifications/read-all`, {}, { headers: this.getHeaders() })
    );
  }

  async deleteNotification(id: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/notifications/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async clearNotifications(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/notifications`, { headers: this.getHeaders() })
    );
  }

  async getOrderRefunds(orderId: string): Promise<{ success: boolean; refunds: RefundWorkflow[] }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; refunds: RefundWorkflow[] }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds`,
        { headers: this.getHeaders() }
      )
    );
  }

  async createOrderRefund(orderId: string, payload: {
    provider: RefundWorkflow['provider'];
    amount: number;
    destinationHint?: string;
    notes?: string;
  }): Promise<{ success: boolean; refund: RefundWorkflow; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; refund: RefundWorkflow; message: string }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async updateOrderRefund(orderId: string, refundId: string, payload: {
    status: RefundWorkflow['status'];
    providerReference?: string;
    notes?: string;
    refundMethod?: string;
    refundDate?: string;
    adminNotes?: string;
    proofUrl?: string;
    confirmManualRefund?: boolean;
  }): Promise<{ success: boolean; refund: RefundWorkflow; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<{ success: boolean; refund: RefundWorkflow; message: string }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds/${encodeURIComponent(refundId)}`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async uploadRefundReceipt(refundId: string, image: File): Promise<{ success: boolean; url: string }> {
    await this.ensureAdminToken();
    const formData = new FormData();
    formData.append('image', image);
    return firstValueFrom(
      this.http.post<{ success: boolean; url: string }>(
        `${this.baseUrl}/uploads/refunds/${encodeURIComponent(refundId)}/receipt`,
        formData,
        { headers: this.getHeaders().delete('Content-Type') }
      )
    );
  }

  async preparePostExShipment(orderId: string): Promise<{ success: boolean; shipment: Record<string, unknown> }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; shipment: Record<string, unknown> }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/prepare`,
        {},
        { headers: this.getHeaders() }
      )
    );
  }

  async bookPostExShipment(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/book`, {}, { headers: this.getHeaders() })
    );
  }

  async trackPostExShipment(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/tracking`, { headers: this.getHeaders() })
    );
  }

  async getPostExLabel(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/label`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // COURIER INTEGRATIONS (Trax + additional couriers)
  // ==========================================

  async getCourierProviders(): Promise<{ success: boolean; providers: CourierProvider[] }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; providers: CourierProvider[] }>(`${this.baseUrl}/couriers`, { headers: this.getHeaders() })
    );
  }

  async createCourierProvider(payload: Partial<CourierProvider> & { providerKey: string }): Promise<{ success: boolean; provider: CourierProvider }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; provider: CourierProvider }>(`${this.baseUrl}/couriers`, payload, { headers: this.getHeaders() })
    );
  }

  async updateCourierProvider(key: string, payload: Partial<CourierProvider>): Promise<{ success: boolean; provider: CourierProvider }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; provider: CourierProvider }>(`${this.baseUrl}/couriers/${encodeURIComponent(key)}`, payload, { headers: this.getHeaders() })
    );
  }

  async deleteCourierProvider(key: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/couriers/${encodeURIComponent(key)}`, { headers: this.getHeaders() })
    );
  }

  async testCourierProvider(key: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/couriers/${encodeURIComponent(key)}/test`, {}, { headers: this.getHeaders() })
    );
  }

  async previewOrderShipment(orderId: string, provider?: string): Promise<any> {
    await this.ensureAdminToken();
    const params = provider ? new HttpParams().set('provider', provider) : undefined;
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/preview`, { headers: this.getHeaders(), params })
    );
  }

  async bookOrderShipment(orderId: string, provider?: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/book`, { provider }, { headers: this.getHeaders() })
    );
  }

  async trackOrderShipment(orderId: string, provider?: string): Promise<any> {
    await this.ensureAdminToken();
    const params = provider ? new HttpParams().set('provider', provider) : undefined;
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/track`, { headers: this.getHeaders(), params })
    );
  }

  async cancelOrderShipment(orderId: string, reason = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/cancel`, { reason }, { headers: this.getHeaders() })
    );
  }

  async getOrderShipmentLabel(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/label`, { headers: this.getHeaders() })
    );
  }

  async assignOrderCourier(id: string, courierPartner: string, trackingNumber: string, note = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}/courier`, { courierPartner, trackingNumber, note }, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // CATEGORIES & BRANDS
  // ==========================================

  async getCategories(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/categories`)
    );
  }

  async createCategory(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/categories`, data, { headers: this.getHeaders() })
    );
  }

  async updateCategory(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/categories/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteCategory(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/categories/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async createSubcategory(categoryId: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/categories/${encodeURIComponent(categoryId)}/subcategories`, data, { headers: this.getHeaders() })
    );
  }

  async updateSubcategory(id: string | number, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/categories/subcategories/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteSubcategory(id: string | number): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/categories/subcategories/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async getBrands(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/brands`)
    );
  }

  async createBrand(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/brands`, data, { headers: this.getHeaders() })
    );
  }

  async updateBrand(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/brands/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteBrand(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/brands/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // INVENTORY
  // ==========================================

  async getInventoryLevels(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/inventory/levels`, { headers: this.getHeaders() })
    );
  }

  async adjustInventory(payload: { productId: string; adjustment: number; reason: string; variantId?: string }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/inventory/adjust`, payload, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // ADS MANAGER
  // ==========================================

  async getActiveAds(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/ads`)
    );
  }

  async getAdminAds(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/ads/admin/all`, { headers: this.getHeaders() })
    );
  }

  async recordAdImpression(id: string): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}/impression`, {})
    );
  }

  async recordAdClick(id: string): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}/click`, {})
    );
  }

  async createAd(adData: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/ads`, adData, { headers: this.getHeaders() })
    );
  }

  async moderateAd(id: string, status: string, feedback = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}/moderate`, { status, rejectionReason: feedback }, { headers: this.getHeaders() })
    );
  }

  async updateAd(id: string, adData: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}`, adData, { headers: this.getHeaders() })
    );
  }

  async deleteAd(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // BANNERS & PROMOS
  // ==========================================

  async getStorefrontBanners(): Promise<{
    success: boolean;
    data: {
      heroBanners: HeroBannerSlide[];
      promoCards: PromoCard[];
      trustIndicators: TrustIndicator[];
      carouselSettings: CarouselSettings;
    };
  }> {
    return firstValueFrom(
      this.http.get<{
        success: boolean;
        data: {
          heroBanners: HeroBannerSlide[];
          promoCards: PromoCard[];
          trustIndicators: TrustIndicator[];
          carouselSettings: CarouselSettings;
        };
      }>(`${this.baseUrl}/banners`)
    );
  }

  async getHeroBanners(): Promise<{ success: boolean; count: number; data: HeroBannerSlide[] }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; count: number; data: HeroBannerSlide[] }>(`${this.baseUrl}/banners/hero`)
    );
  }

  async createHeroBanner(bannerData: Partial<HeroBannerSlide>): Promise<{ success: boolean; data: HeroBannerSlide }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; data: HeroBannerSlide }>(`${this.baseUrl}/banners/hero`, bannerData, { headers: this.getHeaders() })
    );
  }

  async updateHeroBanner(id: string, bannerData: Partial<HeroBannerSlide>): Promise<{ success: boolean; data: HeroBannerSlide | null }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: HeroBannerSlide | null }>(`${this.baseUrl}/banners/hero/${encodeURIComponent(id)}`, bannerData, { headers: this.getHeaders() })
    );
  }

  async deleteHeroBanner(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/banners/hero/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async getPromoCards(): Promise<{ success: boolean; count: number; data: PromoCard[] }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; count: number; data: PromoCard[] }>(`${this.baseUrl}/banners/promo`)
    );
  }

  async createPromoCard(promoData: Partial<PromoCard>): Promise<{ success: boolean; data: PromoCard }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; data: PromoCard }>(`${this.baseUrl}/banners/promo`, promoData, { headers: this.getHeaders() })
    );
  }

  async updatePromoCard(id: string, promoData: Partial<PromoCard>): Promise<{ success: boolean; data: PromoCard | null }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: PromoCard | null }>(`${this.baseUrl}/banners/promo/${encodeURIComponent(id)}`, promoData, { headers: this.getHeaders() })
    );
  }

  async deletePromoCard(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/banners/promo/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async getCarouselSettings(): Promise<{ success: boolean; data: CarouselSettings }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; data: CarouselSettings }>(`${this.baseUrl}/banners/carousel-settings`)
    );
  }

  async updateCarouselSettings(settings: Partial<CarouselSettings>): Promise<{ success: boolean; data: CarouselSettings }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: CarouselSettings }>(`${this.baseUrl}/banners/carousel-settings`, settings, { headers: this.getHeaders() })
    );
  }

  async getTrustIndicators(): Promise<{ success: boolean; count: number; data: TrustIndicator[] }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; count: number; data: TrustIndicator[] }>(`${this.baseUrl}/banners/trust`)
    );
  }

  async createTrustIndicator(data: Partial<TrustIndicator>): Promise<{ success: boolean; data: TrustIndicator }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; data: TrustIndicator }>(`${this.baseUrl}/banners/trust`, data, { headers: this.getHeaders() })
    );
  }

  async updateTrustIndicator(id: string, data: Partial<TrustIndicator>): Promise<{ success: boolean; data: TrustIndicator | null }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: TrustIndicator | null }>(`${this.baseUrl}/banners/trust/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteTrustIndicator(id: string): Promise<{ success: boolean; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/banners/trust/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // DISCOUNTS & COUPONS
  // ==========================================

  async getCoupons(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/discounts/coupons`, { headers: this.getHeaders() })
    );
  }

  async createCoupon(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/coupons`, data, { headers: this.getHeaders() })
    );
  }

  async deleteCoupon(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/discounts/coupons/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async applyProductDiscount(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/apply-product`, data, { headers: this.getHeaders() })
    );
  }

  async applyBulkDiscount(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/apply-bulk`, data, { headers: this.getHeaders() })
    );
  }

  async removeProductDiscount(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/remove-product`, data, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // SEO CONTROL CENTER
  // ==========================================

  async getSeoEntities(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/seo/admin/entities`, { headers: this.getHeaders() })
    );
  }

  async updateSeoEntity(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/seo/entities/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async getSeoRedirects(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/seo/admin/redirects`, { headers: this.getHeaders() })
    );
  }

  async createSeoRedirect(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/seo/redirects`, data, { headers: this.getHeaders() })
    );
  }

  async deleteSeoRedirect(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/seo/redirects/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async updateSeoRedirect(id: string, isActive: boolean): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/seo/redirects/${encodeURIComponent(id)}`, { isActive }, { headers: this.getHeaders() })
    );
  }

  async getSeoImageAlts(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/images`, { headers: this.getHeaders() }));
  }

  async saveSeoImageAlt(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.put<any>(`${this.baseUrl}/seo/images/${encodeURIComponent(data.id)}`, data, { headers: this.getHeaders() }));
  }

  async getSeoRobotsConfig(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/robots`, { headers: this.getHeaders() }));
  }

  async updateSeoRobotsConfig(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.put<any>(`${this.baseUrl}/seo/robots`, data, { headers: this.getHeaders() }));
  }

  async getSeoAuditIssues(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/audit`, { headers: this.getHeaders() }));
  }

  async updateSeoAuditIssue(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.patch<any>(`${this.baseUrl}/seo/audit/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() }));
  }

  async getSeoKeywords(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/keywords`, { headers: this.getHeaders() }));
  }

  async createSeoKeyword(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.post<any>(`${this.baseUrl}/seo/keywords`, data, { headers: this.getHeaders() }));
  }

  async deleteSeoKeyword(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/seo/keywords/${encodeURIComponent(id)}`, { headers: this.getHeaders() }));
  }

  // ==========================================
  // CUSTOMERS & VIPS
  // ==========================================

  async getCustomers(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/customers`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // SALES TAX & FBR
  // ==========================================

  async getTaxSlabs(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/tax/slabs`)
    );
  }

  async updateTaxSlab(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/tax/slabs/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async calculateTax(payload: any): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/tax/calculate`, payload)
    );
  }

  // ==========================================
  // ANALYTICS
  // ==========================================

  async getAnalyticsOverview(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/analytics/overview`, { headers: this.getHeaders() })
    );
  }

  async getSalesAnalytics(period = '365d'): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/analytics/sales?period=${encodeURIComponent(period)}`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // FRAUD RADAR
  // ==========================================

  async getBlacklistedCities(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/fraud/cities`)
    );
  }

  async addBlacklistedCity(data: { city: string; reason?: string; isHighRisk?: boolean }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/fraud/cities`, data, { headers: this.getHeaders() })
    );
  }

  async removeBlacklistedCity(city: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/fraud/cities/${encodeURIComponent(city)}`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // PUSH BROADCASTER
  // ==========================================

  async getBroadcasts(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/broadcasts`, { headers: this.getHeaders() })
    );
  }

  async getBroadcastAudienceCounts(): Promise<{ success: boolean; counts: Record<string, number> }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; counts: Record<string, number> }>(
        `${this.baseUrl}/broadcasts/audiences`,
        { headers: this.getHeaders() }
      )
    );
  }

  async sendBroadcast(data: {
    title: string;
    message: string;
    audience: string;
    audienceLabel: string;
    priority: 'normal' | 'high' | 'urgent';
    imageUrl?: string;
    actionText?: string;
    actionUrl?: string;
  }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/broadcasts`, data, { headers: this.getHeaders() })
    );
  }

  async deleteBroadcast(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/broadcasts/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // STORE SETTINGS
  // ==========================================

  async getSettings(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/settings`)
    );
  }

  async updateSettings(settings: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/settings`, settings, { headers: this.getHeaders() })
    );
  }

  // ==========================================
  // REVIEWS & 30-SEC VIDEOS
  // ==========================================

  async getReviews(productId?: string): Promise<any> {
    const url = productId
      ? `${this.baseUrl}/reviews/product/${encodeURIComponent(productId)}`
      : `${this.baseUrl}/reviews`;
    return firstValueFrom(this.http.get<any>(url));
  }

  async getAdminReviews(status: 'all' | 'pending' | 'approved' | 'rejected' = 'pending'): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(
        `${this.baseUrl}/reviews/admin/all?status=${encodeURIComponent(status)}`,
        { headers: this.getHeaders() }
      )
    );
  }

  async moderateReview(id: string, status: 'pending' | 'approved' | 'rejected'): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(
        `${this.baseUrl}/reviews/${encodeURIComponent(id)}/moderate`,
        { status },
        { headers: this.getHeaders() }
      )
    );
  }

  async submitReview(review: FormData): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(
        `${this.baseUrl}/reviews`,
        review,
        { headers: this.getHeaders().delete('Content-Type') }
      )
    );
  }

  private async ensureAuthenticatedToken(): Promise<void> {
    if (!this.token()) throw new Error('Sign in before using this operation.');
  }

  // Admin requests must use the token from an explicit sign-in.
  private async ensureAdminToken(): Promise<void> {
    await this.ensureAuthenticatedToken();
  }
}
