import { Injectable, inject } from '@angular/core';
import { HeroBannerSlide, CarouselSettings, PromoCard, TrustIndicator } from '../models/product.model';
import { AuthTokenStore } from './api/core/api-base';
import { AuthApi, AuthResponse } from './api/auth/api';
import { ProductsApi } from './api/products/api';
import { UploadsApi } from './api/uploads/api';
import { CartApi } from './api/cart/api';
import { WishlistApi } from './api/wishlist/api';
import { NotificationsApi } from './api/notifications/api';
import { OrdersApi } from './api/orders/api';
import { RefundsApi } from './api/refunds/api';
import { PaymentsApi } from './api/payments/api';
import { PaymentPoliciesApi } from './api/payment-policies/api';
import { ShipmentsApi } from './api/shipments/api';
import { CouriersApi } from './api/couriers/api';
import { CategoriesApi } from './api/categories/api';
import { BrandsApi } from './api/brands/api';
import { InventoryApi } from './api/inventory/api';
import { AdsApi } from './api/ads/api';
import { BannersApi } from './api/banners/api';
import { DiscountsApi } from './api/discounts/api';
import { DealsApi } from './api/deals/api';
import { Deal, DealPayload } from '../models/deal.model';
import { SeoApi } from './api/seo/api';
import { CustomersApi } from './api/customers/api';
import { TaxApi } from './api/tax/api';
import { AnalyticsApi } from './api/analytics/api';
import { FraudApi } from './api/fraud/api';
import { BroadcastsApi } from './api/broadcasts/api';
import { SettingsApi } from './api/settings/api';
import { ReviewsApi } from './api/reviews/api';

// Re-exported so existing imports from `services/api.service` keep working.
export type { AuthResponse } from './api/auth/api';
export type {
  ProductListQuery,
  ProductListSummary,
  ProductFilterOptions,
  ProductListResponse,
  ProductUpdatePayload
} from './api/products/api';
export type { CourierProvider } from './api/couriers/api';
export type { AdvancePaymentPolicy, CityAdvancePaymentPolicy } from './api/payment-policies/api';
export type { RefundWorkflow } from './api/refunds/api';

/**
 * Facade over the per-feature API modules in `services/api/<feature>/api.ts`.
 * Each domain lives in its own folder; this class only forwards the call and
 * keeps the historical `ApiService` surface used across the app.
 */
@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly tokenStore = inject(AuthTokenStore);
  private readonly authApi = inject(AuthApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly uploadsApi = inject(UploadsApi);
  private readonly cartApi = inject(CartApi);
  private readonly wishlistApi = inject(WishlistApi);
  private readonly notificationsApi = inject(NotificationsApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly refundsApi = inject(RefundsApi);
  private readonly paymentsApi = inject(PaymentsApi);
  private readonly paymentPoliciesApi = inject(PaymentPoliciesApi);
  private readonly shipmentsApi = inject(ShipmentsApi);
  private readonly couriersApi = inject(CouriersApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly brandsApi = inject(BrandsApi);
  private readonly inventoryApi = inject(InventoryApi);
  private readonly adsApi = inject(AdsApi);
  private readonly bannersApi = inject(BannersApi);
  private readonly discountsApi = inject(DiscountsApi);
  private readonly dealsApi = inject(DealsApi);
  private readonly seoApi = inject(SeoApi);
  private readonly customersApi = inject(CustomersApi);
  private readonly taxApi = inject(TaxApi);
  private readonly analyticsApi = inject(AnalyticsApi);
  private readonly fraudApi = inject(FraudApi);
  private readonly broadcastsApi = inject(BroadcastsApi);
  private readonly settingsApi = inject(SettingsApi);
  private readonly reviewsApi = inject(ReviewsApi);

  /** JWT token state (shared with every feature module). */
  readonly token = this.tokenStore.token;

  setToken(jwt: string | null): void {
    this.tokenStore.setToken(jwt);
  }

  // ==========================================
  // AUTHENTICATION & RECOVERY  ->  services/api/auth/api.ts
  // ==========================================

  register(data: { method: 'website'; name: string; email: string; password: string; phone?: string; city?: string; address?: string }): Promise<AuthResponse> {
    return this.authApi.register(data);
  }

  login(data: { email: string; password: string }): Promise<AuthResponse> {
    return this.authApi.login(data);
  }

  oauthLogin(data: ({ method: 'google'; idToken: string } | { method: 'facebook'; accessToken: string }) & { phone?: string; city?: string; address?: string }): Promise<AuthResponse> {
    return this.authApi.oauthLogin(data);
  }

  resendVerificationEmail(email: string): Promise<{ success: boolean; message: string; verificationUrl?: string }> {
    return this.authApi.resendVerificationEmail(email);
  }

  forgotPassword(email: string): Promise<AuthResponse> {
    return this.authApi.forgotPassword(email);
  }

  resetPassword(data: { token: string; newPassword: string }): Promise<{ success: boolean; message: string }> {
    return this.authApi.resetPassword(data);
  }

  changePassword(data: { currentPassword: string; newPassword: string }): Promise<{ success: boolean; message: string }> {
    return this.authApi.changePassword(data);
  }

  getMe(): Promise<{ success: boolean; user: AuthResponse['user'] }> {
    return this.authApi.getMe();
  }

  updateProfile(data: any): Promise<{ success: boolean; user: AuthResponse['user']; message: string }> {
    return this.authApi.updateProfile(data);
  }

  // ==========================================
  // PRODUCTS & INVENTORY  ->  services/api/products/api.ts
  // ==========================================

  getProducts(query: import('./api/products/api').ProductListQuery = {}): ReturnType<ProductsApi['getProducts']> {
    return this.productsApi.getProducts(query);
  }

  getCatalogFacets(): ReturnType<ProductsApi['getCatalogFacets']> {
    return this.productsApi.getCatalogFacets();
  }

  getProductById(id: string): ReturnType<ProductsApi['getProductById']> {
    return this.productsApi.getProductById(id);
  }

  generateSku(payload: Parameters<ProductsApi['generateSku']>[0]): ReturnType<ProductsApi['generateSku']> {
    return this.productsApi.generateSku(payload);
  }

  createProduct(productData: Parameters<ProductsApi['createProduct']>[0]): ReturnType<ProductsApi['createProduct']> {
    return this.productsApi.createProduct(productData);
  }

  updateProduct(id: string, productData: Parameters<ProductsApi['updateProduct']>[1]): ReturnType<ProductsApi['updateProduct']> {
    return this.productsApi.updateProduct(id, productData);
  }

  deleteProduct(id: string): ReturnType<ProductsApi['deleteProduct']> {
    return this.productsApi.deleteProduct(id);
  }

  restoreProduct(id: string): ReturnType<ProductsApi['restoreProduct']> {
    return this.productsApi.restoreProduct(id);
  }

  purgeProduct(id: string): ReturnType<ProductsApi['purgeProduct']> {
    return this.productsApi.purgeProduct(id);
  }

  createProductVariant(productId: string, variantData: Parameters<ProductsApi['createProductVariant']>[1]): ReturnType<ProductsApi['createProductVariant']> {
    return this.productsApi.createProductVariant(productId, variantData);
  }

  updateProductVariant(id: string, variantData: Parameters<ProductsApi['updateProductVariant']>[1]): ReturnType<ProductsApi['updateProductVariant']> {
    return this.productsApi.updateProductVariant(id, variantData);
  }

  deleteProductVariant(id: string): ReturnType<ProductsApi['deleteProductVariant']> {
    return this.productsApi.deleteProductVariant(id);
  }

  // ==========================================
  // UPLOADS  ->  services/api/uploads/api.ts
  // ==========================================

  uploadVariantImage(productId: string, variantId: string, image: File): Promise<{ success: boolean; url: string; message: string }> {
    return this.uploadsApi.uploadVariantImage(productId, variantId, image);
  }

  uploadImage(entity: Parameters<UploadsApi['uploadImage']>[0], id: string, variant: Parameters<UploadsApi['uploadImage']>[2], image: File): Promise<{ success: boolean; url: string; message: string }> {
    return this.uploadsApi.uploadImage(entity, id, variant, image);
  }

  uploadRefundReceipt(refundId: string, image: File): Promise<{ success: boolean; url: string }> {
    return this.uploadsApi.uploadRefundReceipt(refundId, image);
  }

  // ==========================================
  // PAYMENT POLICIES  ->  services/api/payment-policies/api.ts
  // ==========================================

  getPaymentPolicies(): ReturnType<PaymentPoliciesApi['getPaymentPolicies']> {
    return this.paymentPoliciesApi.getPaymentPolicies();
  }

  updateGlobalPaymentPolicy(payload: Parameters<PaymentPoliciesApi['updateGlobalPaymentPolicy']>[0]): ReturnType<PaymentPoliciesApi['updateGlobalPaymentPolicy']> {
    return this.paymentPoliciesApi.updateGlobalPaymentPolicy(payload);
  }

  saveCityPaymentPolicy(payload: Parameters<PaymentPoliciesApi['saveCityPaymentPolicy']>[0]): ReturnType<PaymentPoliciesApi['saveCityPaymentPolicy']> {
    return this.paymentPoliciesApi.saveCityPaymentPolicy(payload);
  }

  deleteCityPaymentPolicy(id: string): ReturnType<PaymentPoliciesApi['deleteCityPaymentPolicy']> {
    return this.paymentPoliciesApi.deleteCityPaymentPolicy(id);
  }

  // ==========================================
  // ORDERS  ->  services/api/orders/api.ts
  // ==========================================

  calculatePricing(orderPayload: any): Promise<any> {
    return this.ordersApi.calculatePricing(orderPayload);
  }

  createOrder(orderPayload: any, clientOrderId?: string): Promise<any> {
    return this.ordersApi.createOrder(orderPayload, clientOrderId);
  }

  getMyOrders(): Promise<any> {
    return this.ordersApi.getMyOrders();
  }

  getCustomerOrder(id: string, guestToken?: string): Promise<any> {
    return this.ordersApi.getCustomerOrder(id, guestToken);
  }

  cancelCustomerOrder(id: string, reason: string, guestToken?: string): Promise<any> {
    return this.ordersApi.cancelCustomerOrder(id, reason, guestToken);
  }

  submitOrderPaymentProof(orderId: string, proof: Parameters<OrdersApi['submitOrderPaymentProof']>[1]): Promise<any> {
    return this.ordersApi.submitOrderPaymentProof(orderId, proof);
  }

  getOrderPaymentProofImage(orderId: string, proofId: string): Promise<Blob> {
    return this.ordersApi.getOrderPaymentProofImage(orderId, proofId);
  }

  reviewOrderPaymentProof(orderId: string, proofId: string, status: 'verified' | 'rejected', reason = ''): Promise<any> {
    return this.ordersApi.reviewOrderPaymentProof(orderId, proofId, status, reason);
  }

  confirmOrderAdvancePayment(orderId: string, details: Parameters<OrdersApi['confirmOrderAdvancePayment']>[1]): Promise<any> {
    return this.ordersApi.confirmOrderAdvancePayment(orderId, details);
  }

  hideCancelledCustomerOrder(orderId: string): Promise<any> {
    return this.ordersApi.hideCancelledCustomerOrder(orderId);
  }

  getOrders(query: Parameters<OrdersApi['getOrders']>[0] = {}): Promise<any> {
    return this.ordersApi.getOrders(query);
  }

  updateOrderStatus(id: string, status: string, reason = ''): Promise<any> {
    return this.ordersApi.updateOrderStatus(id, status, reason);
  }

  deleteOrder(id: string): Promise<any> {
    return this.ordersApi.deleteOrder(id);
  }

  // ==========================================
  // PAYMENTS  ->  services/api/payments/api.ts
  // ==========================================

  updateOrderPaymentStatus(orderId: string, payload: Parameters<PaymentsApi['updateOrderPaymentStatus']>[1]): ReturnType<PaymentsApi['updateOrderPaymentStatus']> {
    return this.paymentsApi.updateOrderPaymentStatus(orderId, payload);
  }

  releaseOrderPaymentReview(orderId: string): ReturnType<PaymentsApi['releaseOrderPaymentReview']> {
    return this.paymentsApi.releaseOrderPaymentReview(orderId);
  }

  // ==========================================
  // REFUNDS  ->  services/api/refunds/api.ts
  // ==========================================

  requestCustomerRefund(orderId: string, reason: string): ReturnType<RefundsApi['requestCustomerRefund']> {
    return this.refundsApi.requestCustomerRefund(orderId, reason);
  }

  getOrderRefunds(orderId: string): ReturnType<RefundsApi['getOrderRefunds']> {
    return this.refundsApi.getOrderRefunds(orderId);
  }

  createOrderRefund(orderId: string, payload: Parameters<RefundsApi['createOrderRefund']>[1]): ReturnType<RefundsApi['createOrderRefund']> {
    return this.refundsApi.createOrderRefund(orderId, payload);
  }

  updateOrderRefund(orderId: string, refundId: string, payload: Parameters<RefundsApi['updateOrderRefund']>[2]): ReturnType<RefundsApi['updateOrderRefund']> {
    return this.refundsApi.updateOrderRefund(orderId, refundId, payload);
  }

  // ==========================================
  // CART  ->  services/api/cart/api.ts
  // ==========================================

  getCart(): Promise<any> {
    return this.cartApi.getCart();
  }

  addCartItem(data: { productId: string; variantId?: string; quantity: number }): Promise<any> {
    return this.cartApi.addCartItem(data);
  }

  updateCartItem(id: string, quantity: number): Promise<any> {
    return this.cartApi.updateCartItem(id, quantity);
  }

  removeCartItem(id: string): Promise<any> {
    return this.cartApi.removeCartItem(id);
  }

  clearCustomerCart(): Promise<any> {
    return this.cartApi.clearCustomerCart();
  }

  // ==========================================
  // WISHLIST  ->  services/api/wishlist/api.ts
  // ==========================================

  getWishlist(): Promise<any> {
    return this.wishlistApi.getWishlist();
  }

  addWishlistItem(productId: string): Promise<any> {
    return this.wishlistApi.addWishlistItem(productId);
  }

  removeWishlistItem(productId: string): Promise<any> {
    return this.wishlistApi.removeWishlistItem(productId);
  }

  // ==========================================
  // NOTIFICATIONS  ->  services/api/notifications/api.ts
  // ==========================================

  getNotifications(): Promise<{ success: boolean; notifications: any[] }> {
    return this.notificationsApi.getNotifications();
  }

  markNotificationRead(id: string): Promise<any> {
    return this.notificationsApi.markNotificationRead(id);
  }

  markAllNotificationsRead(): Promise<any> {
    return this.notificationsApi.markAllNotificationsRead();
  }

  deleteNotification(id: string): Promise<any> {
    return this.notificationsApi.deleteNotification(id);
  }

  clearNotifications(): Promise<any> {
    return this.notificationsApi.clearNotifications();
  }

  // ==========================================
  // SHIPMENTS  ->  services/api/shipments/api.ts
  // ==========================================

  preparePostExShipment(orderId: string): Promise<{ success: boolean; shipment: Record<string, unknown> }> {
    return this.shipmentsApi.preparePostExShipment(orderId);
  }

  bookPostExShipment(orderId: string): Promise<any> {
    return this.shipmentsApi.bookPostExShipment(orderId);
  }

  trackPostExShipment(orderId: string): Promise<any> {
    return this.shipmentsApi.trackPostExShipment(orderId);
  }

  getPostExLabel(orderId: string): Promise<any> {
    return this.shipmentsApi.getPostExLabel(orderId);
  }

  previewOrderShipment(orderId: string, provider?: string): Promise<any> {
    return this.shipmentsApi.previewOrderShipment(orderId, provider);
  }

  bookOrderShipment(orderId: string, provider?: string): Promise<any> {
    return this.shipmentsApi.bookOrderShipment(orderId, provider);
  }

  trackOrderShipment(orderId: string, provider?: string): Promise<any> {
    return this.shipmentsApi.trackOrderShipment(orderId, provider);
  }

  cancelOrderShipment(orderId: string, reason = ''): Promise<any> {
    return this.shipmentsApi.cancelOrderShipment(orderId, reason);
  }

  getOrderShipmentLabel(orderId: string): Promise<any> {
    return this.shipmentsApi.getOrderShipmentLabel(orderId);
  }

  assignOrderCourier(id: string, courierPartner: string, trackingNumber: string, note = ''): Promise<any> {
    return this.shipmentsApi.assignOrderCourier(id, courierPartner, trackingNumber, note);
  }

  // ==========================================
  // COURIERS  ->  services/api/couriers/api.ts
  // ==========================================

  getCourierProviders(): ReturnType<CouriersApi['getCourierProviders']> {
    return this.couriersApi.getCourierProviders();
  }

  createCourierProvider(payload: Parameters<CouriersApi['createCourierProvider']>[0]): ReturnType<CouriersApi['createCourierProvider']> {
    return this.couriersApi.createCourierProvider(payload);
  }

  updateCourierProvider(key: string, payload: Parameters<CouriersApi['updateCourierProvider']>[1]): ReturnType<CouriersApi['updateCourierProvider']> {
    return this.couriersApi.updateCourierProvider(key, payload);
  }

  deleteCourierProvider(key: string): Promise<any> {
    return this.couriersApi.deleteCourierProvider(key);
  }

  testCourierProvider(key: string): Promise<any> {
    return this.couriersApi.testCourierProvider(key);
  }

  // ==========================================
  // CATEGORIES & BRANDS  ->  services/api/categories | brands /api.ts
  // ==========================================

  getCategories(): Promise<any> {
    return this.categoriesApi.getCategories();
  }

  createCategory(data: any): Promise<any> {
    return this.categoriesApi.createCategory(data);
  }

  updateCategory(id: string, data: any): Promise<any> {
    return this.categoriesApi.updateCategory(id, data);
  }

  deleteCategory(id: string): Promise<any> {
    return this.categoriesApi.deleteCategory(id);
  }

  createSubcategory(categoryId: string, data: any): Promise<any> {
    return this.categoriesApi.createSubcategory(categoryId, data);
  }

  updateSubcategory(id: string | number, data: any): Promise<any> {
    return this.categoriesApi.updateSubcategory(id, data);
  }

  deleteSubcategory(id: string | number): Promise<any> {
    return this.categoriesApi.deleteSubcategory(id);
  }

  getBrands(): Promise<any> {
    return this.brandsApi.getBrands();
  }

  createBrand(data: any): Promise<any> {
    return this.brandsApi.createBrand(data);
  }

  updateBrand(id: string, data: any): Promise<any> {
    return this.brandsApi.updateBrand(id, data);
  }

  deleteBrand(id: string): Promise<any> {
    return this.brandsApi.deleteBrand(id);
  }

  // ==========================================
  // INVENTORY  ->  services/api/inventory/api.ts
  // ==========================================

  getInventoryLevels(): Promise<any> {
    return this.inventoryApi.getInventoryLevels();
  }

  adjustInventory(payload: { productId: string; adjustment: number; reason: string; variantId?: string }): Promise<any> {
    return this.inventoryApi.adjustInventory(payload);
  }

  // ==========================================
  // ADS MANAGER  ->  services/api/ads/api.ts
  // ==========================================

  getActiveAds(): Promise<any> {
    return this.adsApi.getActiveAds();
  }

  getAdminAds(): Promise<any> {
    return this.adsApi.getAdminAds();
  }

  recordAdImpression(id: string): Promise<any> {
    return this.adsApi.recordAdImpression(id);
  }

  recordAdClick(id: string): Promise<any> {
    return this.adsApi.recordAdClick(id);
  }

  createAd(adData: any): Promise<any> {
    return this.adsApi.createAd(adData);
  }

  moderateAd(id: string, status: string, feedback = ''): Promise<any> {
    return this.adsApi.moderateAd(id, status, feedback);
  }

  updateAd(id: string, adData: any): Promise<any> {
    return this.adsApi.updateAd(id, adData);
  }

  deleteAd(id: string): Promise<any> {
    return this.adsApi.deleteAd(id);
  }

  // ==========================================
  // BANNERS & PROMOS  ->  services/api/banners/api.ts
  // ==========================================

  getStorefrontBanners(): Promise<{
    success: boolean;
    data: {
      heroBanners: HeroBannerSlide[];
      promoCards: PromoCard[];
      trustIndicators: TrustIndicator[];
      carouselSettings: CarouselSettings;
    };
  }> {
    return this.bannersApi.getStorefrontBanners();
  }

  getHeroBanners(): Promise<{ success: boolean; count: number; data: HeroBannerSlide[] }> {
    return this.bannersApi.getHeroBanners();
  }

  createHeroBanner(bannerData: Partial<HeroBannerSlide>): Promise<{ success: boolean; data: HeroBannerSlide }> {
    return this.bannersApi.createHeroBanner(bannerData);
  }

  updateHeroBanner(id: string, bannerData: Partial<HeroBannerSlide>): Promise<{ success: boolean; data: HeroBannerSlide | null }> {
    return this.bannersApi.updateHeroBanner(id, bannerData);
  }

  deleteHeroBanner(id: string): Promise<any> {
    return this.bannersApi.deleteHeroBanner(id);
  }

  getPromoCards(): Promise<{ success: boolean; count: number; data: PromoCard[] }> {
    return this.bannersApi.getPromoCards();
  }

  createPromoCard(promoData: Partial<PromoCard>): Promise<{ success: boolean; data: PromoCard }> {
    return this.bannersApi.createPromoCard(promoData);
  }

  updatePromoCard(id: string, promoData: Partial<PromoCard>): Promise<{ success: boolean; data: PromoCard | null }> {
    return this.bannersApi.updatePromoCard(id, promoData);
  }

  deletePromoCard(id: string): Promise<any> {
    return this.bannersApi.deletePromoCard(id);
  }

  getCarouselSettings(): Promise<{ success: boolean; data: CarouselSettings }> {
    return this.bannersApi.getCarouselSettings();
  }

  updateCarouselSettings(settings: Partial<CarouselSettings>): Promise<{ success: boolean; data: CarouselSettings }> {
    return this.bannersApi.updateCarouselSettings(settings);
  }

  getTrustIndicators(): Promise<{ success: boolean; count: number; data: TrustIndicator[] }> {
    return this.bannersApi.getTrustIndicators();
  }

  createTrustIndicator(data: Partial<TrustIndicator>): Promise<{ success: boolean; data: TrustIndicator }> {
    return this.bannersApi.createTrustIndicator(data);
  }

  updateTrustIndicator(id: string, data: Partial<TrustIndicator>): Promise<{ success: boolean; data: TrustIndicator | null }> {
    return this.bannersApi.updateTrustIndicator(id, data);
  }

  deleteTrustIndicator(id: string): Promise<{ success: boolean; message: string }> {
    return this.bannersApi.deleteTrustIndicator(id);
  }

  // ==========================================
  // DISCOUNTS & COUPONS  ->  services/api/discounts/api.ts
  // ==========================================

  getCoupons(): Promise<any> {
    return this.discountsApi.getCoupons();
  }

  createCoupon(data: any): Promise<any> {
    return this.discountsApi.createCoupon(data);
  }

  deleteCoupon(id: string): Promise<any> {
    return this.discountsApi.deleteCoupon(id);
  }

  applyProductDiscount(data: any): Promise<any> {
    return this.discountsApi.applyProductDiscount(data);
  }

  applyBulkDiscount(data: any): Promise<any> {
    return this.discountsApi.applyBulkDiscount(data);
  }

  // ==========================================
  // BUNDLE DEALS  ->  services/api/deals/api.ts
  // ==========================================

  getDeals(placement?: string): Promise<{ success: boolean; deals: Deal[] }> {
    return this.dealsApi.getDeals(placement);
  }

  getAdminDeals(): Promise<{ success: boolean; deals: Deal[] }> {
    return this.dealsApi.getAdminDeals();
  }

  createDeal(payload: DealPayload): Promise<any> {
    return this.dealsApi.createDeal(payload);
  }

  updateDeal(id: string, payload: DealPayload): Promise<any> {
    return this.dealsApi.updateDeal(id, payload);
  }

  setDealStatus(id: string, isActive: boolean): Promise<any> {
    return this.dealsApi.setDealStatus(id, isActive);
  }

  deleteDeal(id: string): Promise<any> {
    return this.dealsApi.deleteDeal(id);
  }

  addDealToCart(dealId: string, quantity = 1): Promise<any> {
    return this.dealsApi.addDealToCart(dealId, quantity);
  }

  removeProductDiscount(data: any): Promise<any> {
    return this.discountsApi.removeProductDiscount(data);
  }

  // ==========================================
  // SEO CONTROL CENTER  ->  services/api/seo/api.ts
  // ==========================================

  getSeoEntities(): Promise<any> {
    return this.seoApi.getSeoEntities();
  }

  updateSeoEntity(id: string, data: any): Promise<any> {
    return this.seoApi.updateSeoEntity(id, data);
  }

  getSeoRedirects(): Promise<any> {
    return this.seoApi.getSeoRedirects();
  }

  createSeoRedirect(data: any): Promise<any> {
    return this.seoApi.createSeoRedirect(data);
  }

  deleteSeoRedirect(id: string): Promise<any> {
    return this.seoApi.deleteSeoRedirect(id);
  }

  updateSeoRedirect(id: string, isActive: boolean): Promise<any> {
    return this.seoApi.updateSeoRedirect(id, isActive);
  }

  getSeoImageAlts(): Promise<any> {
    return this.seoApi.getSeoImageAlts();
  }

  saveSeoImageAlt(data: any): Promise<any> {
    return this.seoApi.saveSeoImageAlt(data);
  }

  getSeoRobotsConfig(): Promise<any> {
    return this.seoApi.getSeoRobotsConfig();
  }

  updateSeoRobotsConfig(data: any): Promise<any> {
    return this.seoApi.updateSeoRobotsConfig(data);
  }

  getSeoAuditIssues(): Promise<any> {
    return this.seoApi.getSeoAuditIssues();
  }

  updateSeoAuditIssue(id: string, data: any): Promise<any> {
    return this.seoApi.updateSeoAuditIssue(id, data);
  }

  getSeoKeywords(): Promise<any> {
    return this.seoApi.getSeoKeywords();
  }

  createSeoKeyword(data: any): Promise<any> {
    return this.seoApi.createSeoKeyword(data);
  }

  deleteSeoKeyword(id: string): Promise<any> {
    return this.seoApi.deleteSeoKeyword(id);
  }

  // ==========================================
  // CUSTOMERS  ->  services/api/customers/api.ts
  // ==========================================

  getCustomers(): Promise<any> {
    return this.customersApi.getCustomers();
  }

  // ==========================================
  // SALES TAX & FBR  ->  services/api/tax/api.ts
  // ==========================================

  getTaxSlabs(): Promise<any> {
    return this.taxApi.getTaxSlabs();
  }

  updateTaxSlab(id: string, data: any): Promise<any> {
    return this.taxApi.updateTaxSlab(id, data);
  }

  calculateTax(payload: any): Promise<any> {
    return this.taxApi.calculateTax(payload);
  }

  // ==========================================
  // ANALYTICS  ->  services/api/analytics/api.ts
  // ==========================================

  getAnalyticsOverview(): Promise<any> {
    return this.analyticsApi.getAnalyticsOverview();
  }

  getSalesAnalytics(period = '365d'): Promise<any> {
    return this.analyticsApi.getSalesAnalytics(period);
  }

  // ==========================================
  // FRAUD RADAR  ->  services/api/fraud/api.ts
  // ==========================================

  getBlacklistedCities(): Promise<any> {
    return this.fraudApi.getBlacklistedCities();
  }

  addBlacklistedCity(data: { city: string; reason?: string; isHighRisk?: boolean }): Promise<any> {
    return this.fraudApi.addBlacklistedCity(data);
  }

  removeBlacklistedCity(city: string): Promise<any> {
    return this.fraudApi.removeBlacklistedCity(city);
  }

  // ==========================================
  // PUSH BROADCASTER  ->  services/api/broadcasts/api.ts
  // ==========================================

  getBroadcasts(): Promise<any> {
    return this.broadcastsApi.getBroadcasts();
  }

  getBroadcastAudienceCounts(): Promise<{ success: boolean; counts: Record<string, number> }> {
    return this.broadcastsApi.getBroadcastAudienceCounts();
  }

  sendBroadcast(data: Parameters<BroadcastsApi['sendBroadcast']>[0]): Promise<any> {
    return this.broadcastsApi.sendBroadcast(data);
  }

  deleteBroadcast(id: string): Promise<any> {
    return this.broadcastsApi.deleteBroadcast(id);
  }

  // ==========================================
  // STORE SETTINGS  ->  services/api/settings/api.ts
  // ==========================================

  getSettings(): Promise<any> {
    return this.settingsApi.getSettings();
  }

  updateSettings(settings: any): Promise<any> {
    return this.settingsApi.updateSettings(settings);
  }

  // ==========================================
  // REVIEWS & 30-SEC VIDEOS  ->  services/api/reviews/api.ts
  // ==========================================

  getReviews(productId?: string): Promise<any> {
    return this.reviewsApi.getReviews(productId);
  }

  getAdminReviews(status: 'all' | 'pending' | 'approved' | 'rejected' = 'pending'): Promise<any> {
    return this.reviewsApi.getAdminReviews(status);
  }

  moderateReview(id: string, status: 'pending' | 'approved' | 'rejected'): Promise<any> {
    return this.reviewsApi.moderateReview(id, status);
  }

  submitReview(review: FormData): Promise<any> {
    return this.reviewsApi.submitReview(review);
  }
}
