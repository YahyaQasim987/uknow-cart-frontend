import { Injectable, signal, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SettingsService } from './settings.service';
import {
  AdvancePaymentPolicy,
  ApiService,
  CityAdvancePaymentPolicy,
  ProductFilterOptions,
  ProductListQuery,
  ProductListSummary
} from './api.service';
import { SocialAuthService } from './social-auth.service';
import { ExpenseService } from './expense.service';
import { TaxService } from './tax.service';
import { AdsService } from './ads.service';
import { HttpCacheService } from './http-cache.service';
import { Product, CartItem, ProductCategory, LuxuryTier, ProductVariant, ProductReview, Currency, LanguageCode, AppNotification, UserProfile, PromoCard, HeroBannerSlide, PromoLinkType, TrustIndicator, CarouselSettings, AdminTab, createProductSlug, extractIdFromProductSlug } from '../models/product.model';
import { SeoEntity, SeoImageItem, SeoRedirectItem, SeoRobotsConfig, SeoAuditIssue, SeoKeywordItem, GoogleSearchConsoleConfig, GoogleAnalyticsConfig } from '../models/seo.model';
import { Order, OrderStatus } from '../models/order.model';
import { Deal, DealPayload } from '../models/deal.model';
import { ComparisonMode } from '../models/comparison.model';
import { buildCatalogUrl, parseCatalogUrl, toCatalogSlug } from '../utils/catalog-url.helper';

export type ProductSortOption = 'relevance' | 'price-asc' | 'price-desc';
type ProductBannerVariant = 'desktop' | 'tablet' | 'mobile';

export interface StorefrontLayoutCounts {
  shopTotal: number;
  homeCount: number;
  carouselCount: number;
  bannerProductCount: number;
  heroBannerCount: number;
  promoCardCount: number;
  trustCount: number;
}

function normalizeReviewDate(value: unknown): string {
  const parsedDate = value instanceof Date
    ? value
    : typeof value === 'string' || typeof value === 'number'
      ? new Date(value)
      : null;
  return parsedDate && Number.isFinite(parsedDate.getTime())
    ? parsedDate.toISOString()
    : new Date().toISOString();
}

interface AdminCategoryRecord {
  id: string;
  name: string;
  icon?: string;
  image?: string;
  imageUrl?: string;
  description?: string;
  displayOrder?: number;
  isActive?: boolean;
  subCategories: Array<{
    id: string | number;
    categoryId: string;
    name: string;
    image?: string;
    imageUrl?: string;
    description?: string;
    displayOrder?: number;
    isActive?: boolean;
  }>;
}

interface AdminBrandRecord {
  id: string | number;
  name: string;
  image?: string;
  imageUrl?: string;
  description?: string;
  isFeatured?: boolean;
  featured?: boolean;
}

interface AdminCustomerRecord {
  name: string;
  email: string;
  phone?: string;
  city?: string;
  orderCount: number;
  totalSpend: number;
  vipTier: string;
}

interface AdminBroadcastRecord {
  id: string;
  title: string;
  message: string;
  audience: string;
  audienceLabel: string;
  sentAt: string;
  recipientsCount: number;
  clicksCount: number;
  clickThroughRate: string;
  priority: 'normal' | 'high' | 'urgent';
  imageUrl?: string;
  actionText?: string;
  actionUrl?: string;
}

interface AdminInventoryRecord {
  id: string | number;
  product_id: string;
  variant_id?: string | number | null;
  name: string;
  sku: string;
  category_id: string;
  stock: number;
  reserved_stock: number;
  available_stock: number;
  price: number;
  brand?: string;
  image_url?: string;
  item_type: 'product' | 'variant';
  isLowStock: boolean;
}

export interface ProductMediaFiles {
  images?: File[];
  banners?: Partial<Record<ProductBannerVariant, File>>;
  variantImages?: Record<string, File[]>;
}

export interface PromoCardMediaFiles {
  image?: File;
  mobileImage?: File;
}

export interface HeroBannerMediaFiles {
  desktop?: File;
  tablet?: File;
  mobile?: File;
}

const isPersistableMediaUrl = (url?: string): url is string =>
  !!url && !url.startsWith('blob:') && !url.startsWith('data:');

export interface HistoryStackEntry {
  url: string;
  scrollY: number;
  label: string;
  productName?: string;
  productId?: string;
}

export const CURRENCY_RATES: Record<Currency, { rate: number; symbol: string; label: string }> = {
  USD: { rate: 0.0036, symbol: '$', label: 'USD ($)' },
  PKR: { rate: 1, symbol: 'Rs.', label: 'PKR (Rs.)' },
  EUR: { rate: 0.0033, symbol: '€', label: 'EUR (€)' },
  GBP: { rate: 0.0028, symbol: '£', label: 'GBP (£)' },
  AED: { rate: 0.013, symbol: 'AED', label: 'AED' }
};

export const TRANSLATIONS: Record<string, {
  collections: string;
  reviews: string;
  merchant: string;
  cart: string;
  searchPlaceholder: string;
  syncing: string;
  synced: string;
  offline: string;
  lightMode: string;
  darkMode: string;
  pushNotifications: string;
  markAllAsRead: string;
  noNotifications: string;
  profile: string;
}> = {
  en: {
    collections: 'Collections',
    reviews: 'Client Reviews',
    merchant: 'Merchant Suite',
    cart: 'Cart',
    searchPlaceholder: 'Search products, brands, categories...',
    syncing: 'Syncing...',
    synced: 'Cloud Synced',
    offline: 'Offline',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    pushNotifications: 'Push Notifications',
    markAllAsRead: 'Mark all as read',
    noNotifications: 'No notifications at this moment',
    profile: 'Profile & Settings'
  },
  ur: {
    collections: 'Collections',
    reviews: 'Client Reviews',
    merchant: 'Merchant Suite',
    cart: 'Cart',
    searchPlaceholder: 'Search products, brands, categories...',
    syncing: 'Syncing...',
    synced: 'Cloud Synced',
    offline: 'Offline',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    pushNotifications: 'Push Notifications',
    markAllAsRead: 'Mark all as read',
    noNotifications: 'No notifications at this moment',
    profile: 'Profile & Settings'
  },
  es: {
    collections: 'Collections',
    reviews: 'Client Reviews',
    merchant: 'Merchant Suite',
    cart: 'Cart',
    searchPlaceholder: 'Search products, brands, categories...',
    syncing: 'Syncing...',
    synced: 'Cloud Synced',
    offline: 'Offline',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    pushNotifications: 'Push Notifications',
    markAllAsRead: 'Mark all as read',
    noNotifications: 'No notifications at this moment',
    profile: 'Profile & Settings'
  },
  ar: {
    collections: 'Collections',
    reviews: 'Client Reviews',
    merchant: 'Merchant Suite',
    cart: 'Cart',
    searchPlaceholder: 'Search products, brands, categories...',
    syncing: 'Syncing...',
    synced: 'Cloud Synced',
    offline: 'Offline',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    pushNotifications: 'Push Notifications',
    markAllAsRead: 'Mark all as read',
    noNotifications: 'No notifications at this moment',
    profile: 'Profile & Settings'
  },
  fr: {
    collections: 'Collections',
    reviews: 'Client Reviews',
    merchant: 'Merchant Suite',
    cart: 'Cart',
    searchPlaceholder: 'Search products, brands, categories...',
    syncing: 'Syncing...',
    synced: 'Cloud Synced',
    offline: 'Offline',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    pushNotifications: 'Push Notifications',
    markAllAsRead: 'Mark all as read',
    noNotifications: 'No notifications at this moment',
    profile: 'Profile & Settings'
  }
};

export interface AuthUser {
  id?: string;
  name: string;
  email: string;
  avatar: string;
  provider: 'google' | 'facebook' | 'email';
  role?: 'admin' | 'customer';
  token?: string;
  phone?: string;
  city?: string;
  address?: string;
  bankName?: string;
  bankAccountTitle?: string;
  bankAccountNumber?: string;
}

const INITIAL_PRODUCTS: Product[] = [];
const INITIAL_ORDERS: Order[] = [];
const GUEST_CART_STORAGE_KEY = 'uknow_guest_cart_v1';
const GUEST_WISHLIST_STORAGE_KEY = 'uknow_guest_wishlist_v1';

export interface BlacklistedCity {
  city: string;
  reason: string;
  addedAt: string;
  fraudCount?: number;
  totalOrders?: number;
  isHighRisk: boolean;
}

const DEFAULT_CAROUSEL_SETTINGS: CarouselSettings = {
  autoPlay: true,
  slideDuration: 6500,
  showArrows: true,
  showIndicators: true
};


export const INITIAL_VIDEO_REVIEWS: ProductReview[] = [];

@Injectable({
  providedIn: 'root'
})
export class StoreService {
  private router = inject(Router);
  settingsService = inject(SettingsService);
  api = inject(ApiService);

  // Bundle deals (admin-composed combo offers).
  deals = signal<Deal[]>([]);
  adminDeals = signal<Deal[]>([]);
  private socialAuth = inject(SocialAuthService);
  private expenseService = inject(ExpenseService);
  private taxService = inject(TaxService);
  private adsService = inject(AdsService);
  private httpCache = inject(HttpCacheService);

  /** True while an admin page is re-fetching its API data from the header button. */
  adminRefreshing = signal(false);

  // SEO Control Center Signals
  seoEntities = signal<SeoEntity[]>([]);
  seoImageAlts = signal<SeoImageItem[]>([]);
  seoRedirects = signal<SeoRedirectItem[]>([]);
  seoRobots = signal<SeoRobotsConfig>({ content: '', sitemapUrl: '', disallowedPaths: [], allowedPaths: [], lastUpdated: '' });
  seoAuditIssues = signal<SeoAuditIssue[]>([]);
  seoKeywords = signal<SeoKeywordItem[]>([]);
  gscConfig = signal<GoogleSearchConsoleConfig>({
    isConnected: false,
    siteUrl: 'https://uknowcart.com.pk',
    propertyId: 'sc-domain:uknowcart.com.pk',
    serviceAccountConfigured: false
  });
  gaConfig = signal<GoogleAnalyticsConfig>({
    isConnected: false,
    measurementId: 'G-UKNOWM77821'
  });

  inventoryLevels = signal<AdminInventoryRecord[]>([]);
  adminCustomers = signal<AdminCustomerRecord[]>([]);
  adminBroadcasts = signal<AdminBroadcastRecord[]>([]);
  adminBroadcastAudienceCounts = signal<Record<string, number>>({});
  adminCoupons = signal<Array<Record<string, unknown>>>([]);
  adminAnalyticsOverview = signal<Record<string, unknown> | null>(null);
  adminSalesAnalytics = signal<Record<string, unknown> | null>(null);
  adminDataLoading = signal(false);
  // Per-API loading flags: each dashboard section can show its own skeleton
  // instead of blocking the whole screen on the slowest request.
  adminOrdersLoading = signal(false);
  adminAnalyticsLoading = signal(false);
  adminInventoryLoading = signal(false);
  private adminDataLoadedAt = 0;
  private adminOrdersLoadedAt = 0;
  private adminDataRequest: Promise<void> | null = null;
  private static readonly ADMIN_CACHE_MS = 2 * 60 * 1000;

  // Base Categories
  baseCategories = [{ id: 'all', name: 'All Collections', icon: '✨' }];

  catalogCategories = signal<AdminCategoryRecord[]>([]);
  brandRecords = signal<AdminBrandRecord[]>([]);
  customCategories = signal<Array<{ id: string; name: string; icon: string }>>([]);

  categories = computed(() => {
    const categories = this.catalogCategories().map(category => ({
      id: category.id,
      name: category.name,
      icon: category.icon || '💎'
    }));
    return [...this.baseCategories, ...categories];
  });

  // Category Picture Repository (Allows selecting existing category images or uploading new ones)
  categoryImages = signal<Record<string, string>>(this.loadInitialCategoryImages());
  subCategoryImages = signal<Record<string, string>>(this.loadInitialSubCategoryImages());
  brandImages = signal<Record<string, string>>(this.loadInitialBrandImages());

  private loadInitialCategoryImages(): Record<string, string> {
    return {};
  }

  private loadInitialSubCategoryImages(): Record<string, string> {
    return {};
  }

  private loadInitialBrandImages(): Record<string, string> {
    return {};
  }

  // Unique list of all available category image choices
  availableCategoryImages = computed(() => {
    const map = this.categoryImages();
    const imgs: Array<{ category: string; url: string }> = [];
    Object.keys(map).forEach(cat => {
      imgs.push({ category: cat, url: map[cat] });
    });
    return imgs;
  });

  async setCategoryImage(categoryKey: string, imageUrl: string): Promise<void> {
    const category = this.catalogCategories().find(item =>
      item.id.toLowerCase() === categoryKey.toLowerCase().trim() ||
      item.name.toLowerCase() === categoryKey.toLowerCase().trim()
    );
    if (!category) throw new Error(`Category "${categoryKey}" is not available in the backend catalog.`);
    await this.api.updateCategory(category.id, { imageUrl });
    await this.loadCatalogMetadata();
    this.addNotification('Category Image Saved', `Dedicated image for ${category.name} updated.`);
  }

  async setSubCategoryImage(subCategoryKey: string, imageUrl: string): Promise<void> {
    const subcategory = this.catalogCategories()
      .flatMap(category => category.subCategories)
      .find(item =>
        String(item.id) === subCategoryKey ||
        item.name.toLowerCase() === subCategoryKey.toLowerCase().trim()
      );
    if (!subcategory) throw new Error(`Subcategory "${subCategoryKey}" is not available in the backend catalog.`);
    await this.api.updateSubcategory(subcategory.id, { imageUrl });
    await this.loadCatalogMetadata();
    this.addNotification('Sub-Category Image Saved', `Dedicated image for ${subcategory.name} updated.`);
  }

  async setBrandImage(brandKey: string, imageUrl: string): Promise<void> {
    const brand = this.brandRecords().find(item =>
      String(item.id) === brandKey ||
      item.name.toLowerCase() === brandKey.toLowerCase().trim()
    );
    if (!brand) throw new Error(`Brand "${brandKey}" is not available in the backend catalog.`);
    await this.api.updateBrand(String(brand.id), { imageUrl });
    await this.loadCatalogMetadata();
    this.addNotification('Brand Image Saved', `Dedicated image for brand ${brand.name} updated.`);
  }

  async uploadCatalogImage(type: 'category' | 'subcategory' | 'brand', key: string, file: File): Promise<void> {
    const normalizedKey = key.toLowerCase().trim();
    if (type === 'category') {
      const category = this.catalogCategories().find(item =>
        item.id.toLowerCase() === normalizedKey || item.name.toLowerCase() === normalizedKey
      );
      if (!category) throw new Error(`Category "${key}" is not available in the backend catalog.`);
      await this.api.uploadImage('categories', category.id, 'image', file);
    } else if (type === 'subcategory') {
      const subcategory = this.catalogCategories()
        .flatMap(category => category.subCategories)
        .find(item => String(item.id) === key || item.name.toLowerCase() === normalizedKey);
      if (!subcategory) throw new Error(`Subcategory "${key}" is not available in the backend catalog.`);
      await this.api.uploadImage('subcategories', String(subcategory.id), 'image', file);
    } else {
      const brand = this.brandRecords().find(item =>
        String(item.id) === key || item.name.toLowerCase() === normalizedKey
      );
      if (!brand) throw new Error(`Brand "${key}" is not available in the backend catalog.`);
      await this.api.uploadImage('brands', String(brand.id), 'image', file);
    }
    await this.loadCatalogMetadata();
  }

  async createCatalogRecord(
    type: 'category' | 'subcategory' | 'brand',
    name: string,
    options: { parentCategoryId?: string; imageUrl?: string; imageFile?: File } = {}
  ): Promise<void> {
    const cleanName = name.trim();
    if (!cleanName) throw new Error('A name is required to create a catalog record.');
    let recordId: string | number;

    if (type === 'category') {
      const id = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!id) throw new Error('The category name must contain letters or numbers.');
      const response = await this.api.createCategory({
        id,
        name: cleanName,
        imageUrl: options.imageUrl || ''
      });
      recordId = response.category?.id || id;
    } else if (type === 'subcategory') {
      if (!options.parentCategoryId) throw new Error('Select a parent category for the subcategory.');
      const response = await this.api.createSubcategory(options.parentCategoryId, {
        name: cleanName,
        imageUrl: options.imageUrl || ''
      });
      recordId = response.subcategory?.id;
      if (recordId === undefined || recordId === null) {
        throw new Error('The backend did not return the new subcategory ID.');
      }
    } else {
      const response = await this.api.createBrand({
        name: cleanName,
        imageUrl: options.imageUrl || ''
      });
      recordId = response.brand?.id;
      if (recordId === undefined || recordId === null) {
        throw new Error('The backend did not return the new brand ID.');
      }
    }

    if (options.imageFile) {
      const entity = type === 'subcategory' ? 'subcategories' : type === 'brand' ? 'brands' : 'categories';
      await this.api.uploadImage(entity, String(recordId), 'image', options.imageFile);
    }
    await this.loadCatalogMetadata();
    this.addNotification('Catalog Record Created', `${cleanName} has been saved to the backend.`);
  }

  async loadCatalogMetadata(): Promise<void> {
    const [categoryResponse, brandResponse] = await Promise.all([
      this.api.getCategories(),
      this.api.getBrands()
    ]);
    const categories = Array.isArray(categoryResponse?.categories) ? categoryResponse.categories : [];
    const brands = Array.isArray(brandResponse?.brands) ? brandResponse.brands : [];
    this.catalogCategories.set(categories);
    this.brandRecords.set(brands);
    this.categoryImages.set(Object.fromEntries(categories.map((item: AdminCategoryRecord) => [
      item.name.toLowerCase().trim(),
      item.imageUrl || item.image || ''
    ]).filter(([, image]) => Boolean(image))));
    this.subCategoryImages.set(Object.fromEntries(categories.flatMap((category: AdminCategoryRecord) =>
      category.subCategories.map(item => [
        item.name.toLowerCase().trim(),
        item.imageUrl || item.image || ''
      ])
    ).filter(([, image]) => Boolean(image))));
    this.brandImages.set(Object.fromEntries(brands.map((item: AdminBrandRecord) => [
      item.name.toLowerCase().trim(),
      item.imageUrl || item.image || ''
    ]).filter(([, image]) => Boolean(image))));
  }

  async loadBlacklistedCities(): Promise<void> {
    const response = await this.api.getBlacklistedCities();
    this.blacklistedCities.set(Array.isArray(response?.data) ? response.data : []);
  }

  getCategoryImage(category: string): string | undefined {
    if (!category) return undefined;
    const key = category.toLowerCase().trim();
    return this.categoryImages()[key];
  }

  getSubCategoryImage(subCategory: string): string | undefined {
    if (!subCategory) return undefined;
    const key = subCategory.toLowerCase().trim();
    return this.subCategoryImages()[key];
  }

  getBrandImage(brand: string): string | undefined {
    if (!brand) return undefined;
    const key = brand.toLowerCase().trim();
    return this.brandImages()[key];
  }

  // Category & Sub-category Descriptions Repository (Auto-pulled on category selection or custom entry)
  categoryDescriptions = signal<Record<string, string>>(this.loadInitialCategoryDescriptions());
  subCategoryDescriptions = signal<Record<string, string>>(this.loadInitialSubCategoryDescriptions());

  private loadInitialCategoryDescriptions(): Record<string, string> {
    const defaults: Record<string, string> = {
      watches: 'Haute Horology & certified Swiss movements. Hand-assembled complications, tourbillons, and chronographs with sapphire crystal casebacks.',
      fragrances: 'Rare Artisanal Perfumery & Extrait de Parfum. Wild-harvested Cambodian oud, Bulgarian rose attars, and high-concentration decants.',
      jewelry: 'Fine Joaillerie in 18K solid gold and platinum. GIA-certified diamonds, natural sapphires, and bespoke artisanal hallmarked pieces.',
      apparel: 'Sartorial Couture & Mongolian Cashmere. Double-faced Melton wool outerwear and bespoke Milanese tailoring sculpted for executive presence.',
      electronics: 'Acoustic Engineering & Audiophile Monitors. Dual electrostatic ribbon transducers and beryllium drivers delivering pure acoustic fidelity.'
    };
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('atelier_category_descriptions');
        if (stored) {
          return { ...defaults, ...JSON.parse(stored) };
        }
      } catch (e) {}
    }
    return defaults;
  }

  private loadInitialSubCategoryDescriptions(): Record<string, string> {
    const defaults: Record<string, string> = {
      'Chronographs': 'Precision multi-register chronographs with column wheel actuation, ceramic tachymeters, and sub-second accuracy.',
      'Automatic Movement': 'Self-winding mechanical movements featuring bi-directional winding rotors and 72-hour power reserves.',
      'Tourbillon': 'Gravitational compensation complication with rotating carriage, hand-beveled bridges, and exposed open-heart dial.',
      'Extrait de Parfum': 'Ultra-concentrated pure perfume oils with 35%+ fragrance load for extraordinary 24-hour projection.',
      'Oud & Amber': 'Aged agarwood resins blended with Baltic amber, golden saffron, and smoked woods.',
      'Bracelets': 'Solid 18K gold bangles and pavé diamond cuffs handcrafted with hidden safety clasps.',
      'Diamond Solitaire': 'GIA and IGI certified brilliant-cut solitaires with VVS clarity and ideal symmetry.',
      'Cashmere Coats': 'Pure 100% Mongolian grade-A cashmere crafted into double-breasted overcoats with horn buttons.',
      'Studio Monitors': 'Acoustically tuned reference monitors with Kevlar cones and ribbon tweeters for studio playback.'
    };
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('atelier_subcategory_descriptions');
        if (stored) {
          return { ...defaults, ...JSON.parse(stored) };
        }
      } catch (e) {}
    }
    return defaults;
  }

  getCategoryDescription(category: string): string {
    const key = (category || '').toLowerCase().trim();
    return this.categoryDescriptions()[key] || this.categoryDescriptions()[category] || 'Curated luxury collection with certified authenticity and nationwide insured delivery.';
  }

  getSubCategoryDescription(subCategory: string): string {
    const key = (subCategory || '').trim();
    return this.subCategoryDescriptions()[key] || 'Artisanal sub-collection handpicked for connoisseurs.';
  }

  setCategoryDescription(category: string, description: string) {
    if (!category || !description) return;
    const key = category.toLowerCase().trim();
    this.categoryDescriptions.update(map => {
      const updated = { ...map, [key]: description, [category]: description };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('atelier_category_descriptions', JSON.stringify(updated));
        } catch (e) {}
      }
      return updated;
    });
  }

  setSubCategoryDescription(subCategory: string, description: string) {
    if (!subCategory || !description) return;
    const key = subCategory.trim();
    this.subCategoryDescriptions.update(map => {
      const updated = { ...map, [key]: description };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('atelier_subcategory_descriptions', JSON.stringify(updated));
        } catch (e) {}
      }
      return updated;
    });
  }

  // Authentication state is populated only from a backend-verified session.
  currentUser = signal<AuthUser | null>(null);
  sessionReady = signal<boolean>(false);
  isAuthModalOpen = signal<boolean>(false);
  authMode = signal<'login' | 'signup' | 'forgot' | 'reset'>('login');
  resetEmailTarget = signal<string>('');

  persistCurrentUser(user: AuthUser | null) {
    this.currentUser.set(user);
    if (user) {
      if (!this.deliveryCity() && user.city) this.setDeliveryCity(user.city);
      void this.loadNotifications().catch(error => {
        console.error('[Notifications API] Could not initialize notification center', error);
      });
    } else {
      this.notifications.set([]);
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('atelier_current_user');
    }
  }

  // Completes Google sign-in with the ID token returned by the Google button.
  async loginWithGoogleToken(idToken: string): Promise<{ success: boolean; message?: string }> {
    try {
      const res = await this.api.oauthLogin({ method: 'google', idToken });
      if (!res.success || !res.user) {
        return { success: false, message: res.message || 'Google sign-in failed.' };
      }
      this.applyAuthenticatedUser(res.user, 'google');
      return { success: true };
    } catch (err: unknown) {
      const message = this.logSocialAuthFailure('Google', err);
      this.addNotification('Google Sign-In Failed', message || 'Google sign-in failed.');
      return { success: false, message };
    }
  }

  async loginWithFacebook() {
    try {
      const accessToken = await this.socialAuth.facebookAccessToken();
      const res = await this.api.oauthLogin({ method: 'facebook', accessToken });
      if (res.success && res.user) {
        this.applyAuthenticatedUser(res.user, 'facebook');
      } else {
        throw new Error(res.message || 'Facebook sign-in failed.');
      }
    } catch (err: unknown) {
      const message = this.logSocialAuthFailure('Facebook', err);
      this.addNotification('Facebook Sign-In Failed', message || 'Facebook sign-in failed.');
    }
  }

  private logSocialAuthFailure(provider: 'Google' | 'Facebook', error: unknown): string {
    const details: { message: string; name?: string; status?: number; responseMessage?: string } = {
      message: error instanceof Error ? error.message : String(error)
    };
    if (error instanceof Error) details.name = error.name;
    if (typeof error === 'object' && error !== null) {
      const diagnostic = error as { status?: unknown; error?: unknown };
      if (typeof diagnostic.status === 'number') details.status = diagnostic.status;
      if (typeof diagnostic.error === 'object' && diagnostic.error !== null) {
        const response = diagnostic.error as { message?: unknown };
        if (typeof response.message === 'string') details.responseMessage = response.message;
      }
    }
    console.error(`[Auth] ${provider} sign-in failed`, details);
    return details.responseMessage || details.message;
  }

  // Unified Sign In: calls API and gracefully synchronizes
  async loginWithEmail(_name: string, email: string, password?: string): Promise<{ success: boolean; message?: string }> {
    const trimmedEmail = (email || '').trim().toLowerCase();
    if (!trimmedEmail) {
      console.warn('[Auth] Website login was not sent', { reason: 'Email is required.' });
      return { success: false, message: 'Email is required' };
    }
    if (!password) {
      console.warn('[Auth] Website login was not sent', { reason: 'Password is required.' });
      return { success: false, message: 'Password is required.' };
    }

    try {
      const res = await this.api.login({ email: trimmedEmail, password });
      if (!res.success || !res.user) {
        return { success: false, message: res.message || 'Invalid email or password.' };
      }
      this.applyAuthenticatedUser(res.user, 'email');
      return { success: true };
    } catch (err: any) {
      const errMsg = err?.error?.message || err?.message || 'Invalid email or password.';
      this.addNotification('Sign In Failed', errMsg);
      return { success: false, message: errMsg };
    }
  }

  private applyAuthenticatedUser(
    backendUser: NonNullable<Awaited<ReturnType<ApiService['getMe']>>['user']>,
    provider: AuthUser['provider']
  ) {
    const user: AuthUser = {
      id: backendUser.id,
      name: backendUser.name,
      email: backendUser.email,
      avatar: backendUser.avatar || backendUser.profileImage || '',
      provider,
      role: backendUser.role,
      token: this.api.token(),
      phone: backendUser.phone,
      city: backendUser.city,
      address: backendUser.address
    };
    this.persistCurrentUser(user);
    // Every signed-in account (admins included) keeps a server-side bag.
    void this.loadCustomerData();
    this.isAuthModalOpen.set(false);
    this.activeView.set(user.role === 'admin' ? 'admin' : 'store');
    this.addNotification(
      user.role === 'admin' ? 'Admin Access Granted' : 'Sign In Successful',
      `Welcome ${user.name}.`
    );
  }

  // Create a customer account and require email verification before a session is issued.
  async registerWithEmail(name: string, email: string, password: string, phone: string = '', city: string = '', address: string = ''): Promise<{ success: boolean; message?: string; verificationUrl?: string }> {
    const trimmedEmail = (email || '').trim().toLowerCase();
    const displayName = (name || '').trim();

    try {
      const res = await this.api.register({
        method: 'website',
        name: displayName,
        email: trimmedEmail,
        password,
        phone,
        city,
        address
      });
      if (res.success) {
        const message = res.message || 'Check your email for the verification link.';
        this.addNotification('Verify Your Email', message);
        return { success: true, message, verificationUrl: res.verificationUrl };
      }
      return { success: false, message: res.message || 'Registration failed.' };
    } catch (err: any) {
      const errMsg = err?.error?.message || err?.message || 'Registration failed';
      this.addNotification('Signup Failed', errMsg);
      return { success: false, message: errMsg };
    }
  }

  // Password Recovery / Forgot Password Request
  async requestPasswordReset(email: string): Promise<{ success: boolean; message: string; debugToken?: string }> {
    const cleanEmail = (email || '').trim().toLowerCase();
    try {
      const res = await this.api.forgotPassword(cleanEmail);
      this.resetEmailTarget.set(cleanEmail);
      this.addNotification('Password Reset Dispatched', res.message || 'Check your inbox for the reset code.');
      return { success: true, message: res.message || 'Instructions sent', debugToken: res.debugResetToken };
    } catch (err: any) {
      const msg = err?.error?.message || err?.message || 'Failed to dispatch reset request.';
      this.addNotification('Reset Request Failed', msg);
      return { success: false, message: msg };
    }
  }

  async requestVerificationEmail(email: string): Promise<{ success: boolean; message: string; verificationUrl?: string }> {
    try {
      const response = await this.api.resendVerificationEmail(email.trim().toLowerCase());
      return { success: response.success, message: response.message, verificationUrl: response.verificationUrl };
    } catch (err: any) {
      return {
        success: false,
        message: err?.error?.message || err?.message || 'Could not request an email verification link.'
      };
    }
  }

  // Password Recovery / Reset Confirmation
  async completePasswordReset(token: string, newPass: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await this.api.resetPassword({ token: token.trim(), newPassword: newPass });
      this.addNotification('Password Reset Successful', res.message || 'You can now sign in with your new password.');
      this.authMode.set('login');
      return { success: true, message: res.message };
    } catch (err: any) {
      const msg = err?.error?.message || err?.message || 'Invalid or expired token.';
      this.addNotification('Password Reset Failed', msg);
      return { success: false, message: msg };
    }
  }

  private hasStoredAuthToken(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(window.localStorage.getItem('uknow_jwt_token') || window.localStorage.getItem('uknow_auth_token'));
    } catch {
      return false;
    }
  }

  private loadGuestCart(): CartItem[] {
    if (typeof window === 'undefined' || this.hasStoredAuthToken()) return [];
    try {
      const raw = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(item =>
        item && item.product && typeof item.product.id === 'string' && typeof item.quantity === 'number'
      ) as CartItem[];
    } catch {
      return [];
    }
  }

  private loadGuestWishlist(): string[] {
    if (typeof window === 'undefined' || this.hasStoredAuthToken()) return [];
    try {
      const raw = window.localStorage.getItem(GUEST_WISHLIST_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0);
    } catch {
      return [];
    }
  }

  private persistGuestCart(): void {
    if (typeof window === 'undefined') return;
    try {
      if (this.currentUser()) {
        window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
        return;
      }
      const items = this.cart();
      if (items.length === 0) window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
      else window.localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }

  private persistGuestWishlist(): void {
    if (typeof window === 'undefined') return;
    try {
      if (this.currentUser()) {
        window.localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
        return;
      }
      const items = this.wishlist();
      if (items.length === 0) window.localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
      else window.localStorage.setItem(GUEST_WISHLIST_STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }

  private clearGuestStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
      window.localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
    } catch {}
  }

  logout() {
    this.api.setToken(null);
    this.persistCurrentUser(null);
    this.orders.set([]);
    this.cart.set([]);
    this.wishlist.set([]);
    this.clearGuestStorage();
    if (this.activeView() === 'admin' || this.router.url.includes('admin')) {
      this.activeView.set('store');
      this.router.navigate(['/']);
    }
    this.addNotification('Logged Out', 'You have been signed out safely.');
  }

  // State Signals
  private static readonly LAYOUT_COUNTS_STORAGE_KEY = 'uknow_storefront_layout_counts';
  products = signal<Product[]>([]);
  productsLoading = signal(true);
  homeProductsLoading = signal(true);
  carouselProductsLoading = signal(true);
  bannersLoading = signal(true);
  productsLoadError = signal<string | null>(null);
  layoutCounts = signal<StorefrontLayoutCounts | null>(this.loadInitialLayoutCounts());
  hasKnownLayoutCounts = computed(() => this.layoutCounts() !== null);
  expectedShopTotal = computed(() => Math.max(0, this.layoutCounts()?.shopTotal ?? 0));
  expectedHomeCount = computed(() => Math.max(0, Math.min(24, this.layoutCounts()?.homeCount ?? 0)));
  expectedCarouselCount = computed(() => Math.max(0, Math.min(9, this.layoutCounts()?.carouselCount ?? 0)));
  expectedBannerProductCount = computed(() => Math.max(0, this.layoutCounts()?.bannerProductCount ?? 0));
  expectedHeroSlideCount = computed(() => {
    const counts = this.layoutCounts();
    if (!counts) return 0;
    return Math.max(0, counts.heroBannerCount + counts.bannerProductCount);
  });
  expectedPromoCardCount = computed(() => Math.max(0, this.layoutCounts()?.promoCardCount ?? 0));
  expectedTrustCount = computed(() => Math.max(0, this.layoutCounts()?.trustCount ?? 0));

  // Admin Products is an independent server-paginated view. Other admin tools
  // that genuinely need the full catalog load it lazily through
  // ensureAdminCatalog() instead of making every admin login download it.
  adminProducts = signal<Product[]>([]);
  adminProductsLoading = signal<boolean>(false);
  adminProductPage = signal<{ total: number; page: number; limit: number; pages: number }>({
    total: 0,
    page: 1,
    limit: 20,
    pages: 0
  });
  adminProductSummary = signal<ProductListSummary>({ total: 0, banner: 0, lowStock: 0, outOfStock: 0 });
  adminProductFilterOptions = signal<ProductFilterOptions>({ categories: [], brands: [], subCategories: [] });
  adminBannerProducts = signal<Product[]>([]);
  private adminProductLoadGeneration = 0;
  private adminProductQuery: ProductListQuery = { page: 1, limit: 20 };

  // Page-wise storefront catalog (12 products per shop page; home/carousel loaded separately)
  shopProducts = signal<Product[]>([]);
  shopTotal = signal<number>(0);
  shopLoading = signal<boolean>(false);
  shopPageSize = 12;
  homeProducts = signal<Product[]>([]);
  carouselProducts = signal<Product[]>([]);
  private shopLoadGeneration = 0;
  private shopPageCache = new Map<string, { products: Product[]; total: number; cachedAt: number }>();
  private productCatalogMap = new Map<string, Product>();
  private reviewsLoadedAt = new Map<string, number>();
  private searchCache = new Map<string, { products: Product[]; cachedAt: number }>();
  private dealsLoadPromise: Promise<void> | null = null;

  // Search results fetched from the backend on demand
  searchProducts = signal<Product[]>([]);
  searchProductsLoading = signal<boolean>(false);

  // Catalog counters for navigation menus while the shop is paginated
  catalogFacets = signal<{
    categories: Array<{ id: string; count: number }>;
    brands: Array<{ name: string; count: number }>;
    brandCategories: Array<{ brand: string; category: string; count: number }>;
  }>({ categories: [], brands: [], brandCategories: [] });

  // Live delivery fees from store settings (standard is never below Rs. 350)
  standardDeliveryFee = signal<number>(350);

  // Delivery city used for the Karachi rate (Rs. 200) across cart and checkout.
  deliveryCity = signal<string>(this.readStoredDeliveryCity());

  private readStoredDeliveryCity(): string {
    if (typeof window === 'undefined') return '';
    try {
      return (window.localStorage.getItem('uknow_delivery_city') || '').trim();
    } catch (e) {
      return '';
    }
  }

  setDeliveryCity(city: string): void {
    const clean = (city || '').trim();
    this.deliveryCity.set(clean);
    if (typeof window !== 'undefined') {
      try {
        if (clean) window.localStorage.setItem('uknow_delivery_city', clean);
        else window.localStorage.removeItem('uknow_delivery_city');
      } catch (e) {}
    }
  }

  /** Karachi orders pay Rs. 200; every other city pays the standard fee. */
  standardDeliveryFeeForCity(city?: string): number {
    const target = (city || '').trim().toLowerCase();
    return target === 'karachi' ? 200 : this.standardDeliveryFee();
  }

  // Admin-wise advance-payment policies (global + city scoped)
  paymentPolicies = signal<{ globalPolicy: AdvancePaymentPolicy | null; cityPolicies: CityAdvancePaymentPolicy[] }>({
    globalPolicy: null,
    cityPolicies: []
  });
  paymentPoliciesLoading = signal<boolean>(false);
  orders = signal<Order[]>([]);
  adminOrderPage = signal<{
    total: number;
    page: number;
    limit: number;
    pages: number;
    statusCounts: Record<string, number>;
  }>({ total: 0, page: 1, limit: 25, pages: 0, statusCounts: {} });
  cart = signal<CartItem[]>(this.loadGuestCart());
  wishlist = signal<string[]>(this.loadGuestWishlist());
  activeCategory = signal<ProductCategory>('all');
  selectedCategory = this.activeCategory;
  selectedSubCategory = signal<string>('all');
  selectedBrand = signal<string>('all');
  searchQuery = signal<string>('');
  
  // Coupons and Privileges
  activeCoupon = signal<string | null>(null);
  couponCode = this.activeCoupon;
  couponDiscountPercent = signal<number>(0);

  async applyCoupon(code: string): Promise<boolean> {
    const clean = code.trim().toUpperCase();
    const items = this.cart().filter(item => item.selected);
    if (!clean || !items.length) {
      this.addNotification('Coupon Not Applied', 'Add or select cart items before applying a coupon.');
      return false;
    }
    try {
      const response = await this.api.calculatePricing({
        items: items.map(item => ({
          productId: item.product.parentProductId || item.product.id,
          variantId: item.selectedVariant?.id,
          quantity: item.quantity
        })),
        couponCode: clean
      });
      if (!response?.appliedCoupon) {
        this.addNotification('Coupon Not Applied', `Coupon "${clean}" is invalid, expired, or its minimum order amount was not met.`);
        return false;
      }
      this.activeCoupon.set(response.appliedCoupon.code);
      this.couponDiscountPercent.set(Number(response.appliedCoupon.percent) || 0);
      this.addNotification('Coupon Applied', `${clean} was validated by the backend.`);
      return true;
    } catch (error) {
      console.error('[Discount API] Coupon validation failed', error);
      this.addNotification('Coupon Validation Failed', this.getProductApiError(error));
      return false;
    }
  }

  removeCoupon() {
    this.activeCoupon.set(null);
    this.couponDiscountPercent.set(0);
    this.addNotification('Coupon Removed', 'Promo code removed.');
  }

  getProductUrl(prod: Product): string {
    if (!prod) return '/';
    return `/products/${createProductSlug(prod)}`;
  }

  getShopUrl(page = 1): string {
    return `/shop/page-${Math.max(1, page)}`;
  }

  // Router Delegate for backward compatibility if any
  private routerDelegate?: {
    navigateToUrl: (url: string, push?: boolean) => void;
    getProductUrl: (prod: Product) => string;
    getShopUrl: (page?: number) => string;
  };

  setRouterDelegate(delegate: {
    navigateToUrl: (url: string, push?: boolean) => void;
    getProductUrl: (prod: Product) => string;
    getShopUrl: (page?: number) => string;
  }) {
    this.routerDelegate = delegate;
  }

  shopPage = signal<number>(1);

  setActiveView(view: 'store' | 'shop' | 'categories' | 'product-detail' | 'cart' | 'wishlist' | 'checkout' | 'admin' | 'order-history' | 'search' | 'feedback') {
    if (view === 'feedback') {
      this.isFeedbackOpen.set(true);
      return;
    }
    this.activeView.set(view);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Standard Angular Router Navigation
    if (view === 'store') {
      this.router.navigate(['/']);
    } else if (view === 'shop') {
      this.router.navigate(['/shop', `page-${this.shopPage()}`]);
    } else if (view === 'cart') {
      this.router.navigate(['/cart']);
    } else if (view === 'checkout') {
      this.router.navigate(['/checkout']);
    } else if (view === 'wishlist') {
      this.router.navigate(['/wishlist']);
    } else if (view === 'order-history') {
      this.router.navigate(['/order-history']);
    } else if (view === 'search') {
      const q = this.searchQuery();
      this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
    } else if (view === 'categories') {
      this.router.navigate(['/categories']);
    } else if (view === 'admin') {
      const tab = this.adminTab();
      this.router.navigate(['/u-know/admin-panel', tab === 'overview' ? 'dashboard' : tab]);
    }
  }

  navigateTo(view: 'store' | 'shop' | 'categories' | 'product-detail' | 'cart' | 'wishlist' | 'checkout' | 'admin' | 'order-history' | 'search' | 'feedback') {
    this.setActiveView(view);
  }

  goToCategories() {
    this.setActiveView('categories');
  }

  openOrderHistory() {
    this.setActiveView('order-history');
  }

  openSearchPage(query?: string) {
    if (query !== undefined) {
      this.searchQuery.set(query);
    }
    this.setActiveView('search');
  }

  openVoiceSearch() {
    this.isVoiceModalOpen.set(true);
  }

  closeVoiceSearch() {
    this.isVoiceModalOpen.set(false);
  }

  // User's recent search queries (saved to localStorage, capped at last 5)
  recentSearches = signal<string[]>(this.loadRecentSearches());

  private loadRecentSearches(): string[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = localStorage.getItem('uknow_recent_searches');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return parsed
              .filter(item => typeof item === 'string' && item.trim().length > 0)
              .slice(0, 5);
          }
        }
      } catch {}
    }
    return [];
  }

  saveRecentSearches(list: string[]) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem('uknow_recent_searches', JSON.stringify(list.slice(0, 5)));
      } catch {}
    }
  }

  addRecentSearch(query: string) {
    const trimmed = (query || '').trim();
    if (!trimmed) return;
    const current = this.recentSearches();
    const filtered = current.filter(item => item.toLowerCase() !== trimmed.toLowerCase());
    const updated = [trimmed, ...filtered].slice(0, 5);
    this.recentSearches.set(updated);
    this.saveRecentSearches(updated);
  }

  removeRecentSearch(query: string) {
    const current = this.recentSearches();
    const updated = current.filter(item => item.toLowerCase() !== (query || '').toLowerCase());
    this.recentSearches.set(updated);
    this.saveRecentSearches(updated);
  }

  clearRecentSearches() {
    this.recentSearches.set([]);
    this.saveRecentSearches([]);
  }

  lastScrollPosition = signal<number>(0);
  lastNavigatedFromUrl = signal<string>('/shop/page-1');
  navigationHistoryStack = signal<HistoryStackEntry[]>(this.loadHistoryStack());

  private loadHistoryStack(): HistoryStackEntry[] {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const raw = sessionStorage.getItem('uknow_nav_history');
        if (raw) return JSON.parse(raw);
      } catch {}
    }
    return [];
  }

  saveHistoryStack(stack: HistoryStackEntry[]) {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        sessionStorage.setItem('uknow_nav_history', JSON.stringify(stack.slice(-20)));
      } catch {}
    }
  }

  openProductPage(product: Product) {
    const currentUrl = typeof window !== 'undefined' ? (window.location.pathname + window.location.search) : this.router.url;
    const currentScrollY = typeof window !== 'undefined' ? window.scrollY : 0;

    let label = 'Back';
    if (currentUrl.includes('/landing-page')) {
      const prevProd = this.selectedProduct();
      label = prevProd ? prevProd.name : 'Previous Item';
    } else if (currentUrl.includes('/shop')) {
      const pageMatch = currentUrl.match(/page-(\d+)/);
      const pageNum = pageMatch ? pageMatch[1] : (this.shopPage() || 1);
      label = `Shop (Page ${pageNum})`;
    } else if (currentUrl.includes('/category/')) {
      const catMatch = currentUrl.match(/\/category\/([^\/\?#]+)/);
      const catName = catMatch ? catMatch[1].replace(/-/g, ' ') : 'Collection';
      label = `Collection (${catName})`;
    } else if (currentUrl.includes('/brand/')) {
      const brandMatch = currentUrl.match(/\/brand\/([^\/\?#]+)/);
      const brandName = brandMatch ? brandMatch[1].replace(/-/g, ' ') : 'Brand';
      label = `Collection (${brandName})`;
    } else if (currentUrl === '/' || currentUrl === '') {
      label = 'Main Store';
    } else if (currentUrl.includes('/wishlist')) {
      label = 'Wishlist';
    } else if (currentUrl.includes('/cart')) {
      label = 'Shopping Bag';
    } else if (currentUrl.includes('/search')) {
      label = 'Search Results';
    } else if (currentUrl.includes('/categories')) {
      label = 'Categories';
    }

    const newEntry: HistoryStackEntry = {
      url: currentUrl,
      scrollY: currentScrollY,
      label,
      productName: this.selectedProduct()?.name,
      productId: this.selectedProduct()?.id
    };

    const updatedStack = [...this.navigationHistoryStack(), newEntry];
    this.navigationHistoryStack.set(updatedStack);
    this.saveHistoryStack(updatedStack);

    this.lastScrollPosition.set(currentScrollY);
    this.lastNavigatedFromUrl.set(currentUrl);

    let targetProduct = product;
    let targetVariantId: string | null = null;

    if (product.id && product.id.includes('__variant__')) {
      const parts = product.id.split('__variant__');
      const parentId = parts[0];
      targetVariantId = parts[1];
      const parent = this.products().find(p => p.id === parentId);
      if (parent) {
        targetProduct = parent;
      }
    } else if (product.parentProductId) {
      const parent = this.products().find(p => p.id === product.parentProductId);
      if (parent) {
        targetProduct = parent;
        targetVariantId = product.id;
      }
    }

    this.initialVariantId.set(targetVariantId);
    this.selectedProduct.set(targetProduct);
    this.activeView.set('product-detail');
    const cleanId = (targetProduct.id || '').replace(/^prod-/i, '').trim();

    // Navigate to deep e-commerce URL with product name details (Daraz/Amazon style): /products/:slug-i:id-s:sku.html
    const slug = createProductSlug(targetProduct);
    const isFromShop = currentUrl.includes('/shop');
    const pvid = `pvid-${Math.random().toString(36).substring(2, 10)}`;
    const scm = `1007.51705.${cleanId}.0`;
    const spm = `a2a0e.tm80335142.just4u.d_${cleanId}`;
    const queryParams: Record<string, any> = {
      pvid,
      search: 'jfy',
      scm,
      spm,
      from: isFromShop ? 'shop' : 'hp_showcase',
      categoryName: product.category || 'all',
      item_id: cleanId,
      brand: product.brand || 'U-KNOW CART'
    };
    if (isFromShop) {
      const pageMatch = currentUrl.match(/page-(\d+)/);
      const pageNum = pageMatch ? pageMatch[1] : (this.shopPage() || 1);
      queryParams['page'] = pageNum;
    }
    this.router.navigate(['/products', slug], { queryParams });

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Active Dedicated View: 'store' (Home) | 'shop' (All Products & Filters) | 'categories' (Mobile Category Rail) | 'product-detail' | 'cart' | 'wishlist' | 'checkout' | 'admin' | 'order-history' | 'search'
  activeView = signal<'store' | 'shop' | 'categories' | 'product-detail' | 'cart' | 'wishlist' | 'checkout' | 'admin' | 'order-history' | 'search'>('store');

  // Curated products are fetched from the backend (`showOnHome=true`) and kept in sync
  // with live admin data through refreshStorefrontCatalog().

  // Product Expiration Check Helper
  isProductExpired(p: { expiresAt?: string }): boolean {
    if (!p.expiresAt) return false;
    return new Date(p.expiresAt).getTime() <= Date.now();
  }

  // Formatted status label for admin badges & countdowns
  getProductExpiryStatus(p: { expiresAt?: string }): { isExpired: boolean; label: string; remainingDays?: number; remainingHours?: number } {
    if (!p.expiresAt) {
      return { isExpired: false, label: 'Evergreen' };
    }
    const diff = new Date(p.expiresAt).getTime() - Date.now();
    if (diff <= 0) {
      return { isExpired: true, label: 'Expired (Removed from Store)' };
    }
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days >= 1) {
      return { isExpired: false, label: `Expires in ${days}d`, remainingDays: days, remainingHours: hours % 24 };
    }
    return { isExpired: false, label: `Expires in ${hours}h`, remainingHours: hours };
  }

  // Admin one-click renewal for expiring/expired items (e.g. 15 days or 30 days)
  async renewProductExpiry(productId: string, days: number = 15) {
    const newExpiry = new Date(Date.now() + days * 24 * 3600 * 1000).toISOString();
    if (await this.updateProduct(productId, { expiresAt: newExpiry })) {
      this.addNotification('Product Renewed', `Catalog item active period extended by ${days} days.`);
    }
  }

  // Remove expiration and make product evergreen
  async removeProductExpiry(productId: string) {
    if (await this.updateProduct(productId, { expiresAt: null })) {
      this.addNotification('Product Expiry Cleared', 'Product is now set to Evergreen (indefinite catalog item).');
    }
  }

  persistProducts() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('uknow_products_db');
    }
  }

  // Toggle showOnHome status directly
  async toggleProductShowOnHome(productId: string) {
    const product = this.products().find(item => item.id === productId);
    if (!product) return;
    const current = product.showOnHome === true || (product.showOnHome !== false && (product.featured || product.isFeatured));
    if (await this.updateProduct(productId, { showOnHome: !current })) {
      this.addNotification(
        'Home Showcase Updated',
        `"${product.name}" ${current ? 'removed from' : 'added to'} Main Homepage.`
      );
    }
  }
  
  adminTab = signal<AdminTab>('overview');
  adminSection = signal<string>('overview');
  adminSidebarOpen = signal<boolean>(false);

  setAdminTab(tab: AdminTab) {
    this.adminTab.set(tab);
    const slug = tab === 'overview' ? 'dashboard' : tab;
    this.router.navigate(['/u-know/admin-panel', slug]);
  }

  // Apply discount to a specific product directly from Discount Engine
  async applyProductDiscount(productId: string, discountType: 'percentage' | 'fixed', discountValue: number) {
    const product = this.products().find(item => item.id === productId);
    if (!product) return;
    const basePrice = product.originalPrice || product.price;
    const dVal = Math.max(1, Math.round(Number(discountValue) || 0));
    const newPrice = discountType === 'percentage'
      ? Math.max(1, Math.round(basePrice * (1 - Math.min(95, dVal) / 100)))
      : Math.max(1, Math.round(basePrice - dVal));
    const saved = await this.updateProduct(productId, {
      originalPrice: basePrice,
      price: newPrice,
      discountType,
      discountValue: dVal
    });
    if (saved) {
      const discountLabel = discountType === 'percentage' ? `${discountValue}% OFF` : `Rs. ${discountValue} OFF`;
      this.addNotification(
        '⚡ Discount Applied',
        `Special discount (${discountLabel}) applied to "${product.name}". New price: ${this.formatPKR(newPrice)}.`
      );
    }
  }

  // Remove discount from a specific product
  async removeProductDiscount(productId: string) {
    const product = this.products().find(item => item.id === productId);
    if (!product) return;
    const restoredPrice = product.originalPrice || product.price;
    if (await this.updateProduct(productId, { price: restoredPrice, clearDiscount: true })) {
      this.addNotification(
        'Discount Removed',
        `Discount removed from "${product.name}". Restored price: ${this.formatPKR(restoredPrice)}.`
      );
    }
  }

  // Apply discount in bulk to all products or by category
  async applyBulkDiscount(target: 'all' | string, discountType: 'percentage' | 'fixed', discountValue: number) {
    const dVal = Math.max(1, Math.round(Number(discountValue) || 0));
    const selected = this.products().filter(product => target === 'all' || product.category === target);
    const outcomes = await Promise.all(selected.map(product => {
      const basePrice = product.originalPrice || product.price;
      const price = discountType === 'percentage'
        ? Math.max(1, Math.round(basePrice * (1 - Math.min(95, dVal) / 100)))
        : Math.max(1, Math.round(basePrice - dVal));
      return this.updateProduct(product.id, {
        originalPrice: basePrice,
        price,
        discountType,
        discountValue: dVal
      }, {}, false);
    }));
    const count = outcomes.filter(Boolean).length;
    const discountLabel = discountType === 'percentage' ? `${discountValue}% OFF` : `Rs. ${discountValue} OFF`;
    const targetLabel = target === 'all' ? 'All Products' : `${target} Category`;
    this.addNotification(
      count === selected.length ? '🎉 Store Discount Campaign' : 'Discount Campaign Partially Saved',
      `${discountLabel} saved for ${count} of ${selected.length} products in ${targetLabel}.`
    );
  }

  // Admin Configurable Urgent Delivery Fee
  urgentDeliveryFee = signal<number>(600); // Admin sets this fee (default Rs. 600)
  setUrgentDeliveryFee(amount: number) {
    const fee = Math.max(0, Math.round(Number(amount) || 0));
    this.urgentDeliveryFee.set(fee);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('uknow_urgent_fee', fee.toString());
      } catch (e) {}
    }
    this.addNotification('Urgent Delivery Fee Updated ⚡', `Urgent delivery fee set to Rs. ${fee} for express shipments.`);
  }

  // Dedicated Homepage Promo Cards & Hero Banners Management
  promoCards = signal<PromoCard[]>([]);
  heroBanners = signal<HeroBannerSlide[]>([]);
  trustIndicators = signal<TrustIndicator[]>([]);
  carouselSettings = signal<CarouselSettings>(DEFAULT_CAROUSEL_SETTINGS);
  private bannerLoadGeneration = 0;

  async loadStorefrontBanners(): Promise<boolean> {
    const generation = ++this.bannerLoadGeneration;
    this.bannersLoading.set(true);
    try {
      const response = await this.api.getStorefrontBanners();
      if (!response.success) throw new Error('The banner service returned an unsuccessful response.');
      if (generation !== this.bannerLoadGeneration) return true;
      this.heroBanners.set(response.data.heroBanners);
      this.promoCards.set(response.data.promoCards);
      this.trustIndicators.set(response.data.trustIndicators);
      this.carouselSettings.set(response.data.carouselSettings);
      this.syncBannerLayoutCounts();
      return true;
    } catch (error) {
      this.addNotification('Homepage Content Unavailable', this.getBannerApiError(error));
      return false;
    } finally {
      if (generation === this.bannerLoadGeneration) {
        this.bannersLoading.set(false);
      }
    }
  }

  async loadBannerManagement(): Promise<boolean> {
    const generation = ++this.bannerLoadGeneration;
    this.bannersLoading.set(true);
    try {
      const [banners, cards, trust, settings] = await Promise.all([
        this.api.getHeroBanners(),
        this.api.getPromoCards(),
        this.api.getTrustIndicators(),
        this.api.getCarouselSettings()
      ]);
      if (!banners.success || !cards.success || !trust.success || !settings.success) {
        throw new Error('The banner management service returned an unsuccessful response.');
      }
      if (generation !== this.bannerLoadGeneration) return true;
      this.heroBanners.set(banners.data);
      this.promoCards.set(cards.data);
      this.trustIndicators.set(trust.data);
      this.carouselSettings.set(settings.data);
      this.syncBannerLayoutCounts();
      return true;
    } catch (error) {
      this.addNotification('Banner Management Unavailable', this.getBannerApiError(error));
      return false;
    } finally {
      if (generation === this.bannerLoadGeneration) {
        this.bannersLoading.set(false);
      }
    }
  }

  private getBannerApiError(error: unknown): string {
    if (error && typeof error === 'object') {
      const responseMessage = (error as { error?: { message?: unknown } }).error?.message;
      if (typeof responseMessage === 'string' && responseMessage.trim()) return responseMessage;
      const message = (error as { message?: unknown }).message;
      if (typeof message === 'string' && message.trim()) return message;
    }
    return 'The banner request failed. Check the backend connection and try again.';
  }

  private async refreshBannerManagement(): Promise<void> {
    const generation = ++this.bannerLoadGeneration;
    const [banners, cards, trust, settings] = await Promise.all([
      this.api.getHeroBanners(),
      this.api.getPromoCards(),
      this.api.getTrustIndicators(),
      this.api.getCarouselSettings()
    ]);
    if (generation !== this.bannerLoadGeneration) return;
    this.heroBanners.set(banners.data);
    this.promoCards.set(cards.data);
    this.trustIndicators.set(trust.data);
    this.carouselSettings.set(settings.data);
    this.syncBannerLayoutCounts();
  }

  async updatePromoCard(id: string, updates: Partial<PromoCard>, media: PromoCardMediaFiles = {}): Promise<boolean> {
    try {
      const payload = {
        ...updates,
        image: media.image ? undefined : (isPersistableMediaUrl(updates.image) ? updates.image : undefined),
        mobileImage: media.mobileImage ? undefined : (isPersistableMediaUrl(updates.mobileImage) ? updates.mobileImage : undefined)
      };
      await this.api.updatePromoCard(id, payload);
      if (media.image) await this.api.uploadImage('promo-cards', id, 'image', media.image);
      if (media.mobileImage) await this.api.uploadImage('promo-cards', id, 'mobile', media.mobileImage);
      await this.refreshBannerManagement();
      this.addNotification('Promo Card Updated', 'Card changes were saved to the storefront.');
      return true;
    } catch (error) {
      this.addNotification('Promo Card Save Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async addPromoCard(card: Omit<PromoCard, 'id'>, media: PromoCardMediaFiles = {}): Promise<boolean> {
    let createdId: string | undefined;
    try {
      const displayOrder = card.displayOrder ?? this.promoCards().length + 1;
      const payload = {
        ...card,
        displayOrder,
        order: displayOrder,
        image: media.image ? undefined : (isPersistableMediaUrl(card.image) ? card.image : undefined),
        mobileImage: media.mobileImage ? undefined : (isPersistableMediaUrl(card.mobileImage) ? card.mobileImage : undefined)
      };
      const response = await this.api.createPromoCard(payload);
      if (!response.data?.id) throw new Error('The server did not return the created promo card ID.');
      createdId = response.data.id;
      if (media.image) await this.api.uploadImage('promo-cards', createdId, 'image', media.image);
      if (media.mobileImage) await this.api.uploadImage('promo-cards', createdId, 'mobile', media.mobileImage);
      await this.refreshBannerManagement();
      this.addNotification('Promo Card Created', 'New promotional card was saved to the storefront.');
      return true;
    } catch (error) {
      if (createdId) {
        try {
          await this.api.deletePromoCard(createdId);
        } catch (cleanupError) {
          this.addNotification('Promo Card Cleanup Failed', this.getBannerApiError(cleanupError));
        }
      }
      this.addNotification('Promo Card Save Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async deletePromoCard(id: string): Promise<boolean> {
    try {
      await this.api.deletePromoCard(id);
      await this.refreshBannerManagement();
      this.addNotification('Promo Card Deleted', 'The promotional card was removed from the storefront.');
      return true;
    } catch (error) {
      this.addNotification('Promo Card Delete Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async updateHeroBanner(id: string, updates: Partial<HeroBannerSlide>, media: HeroBannerMediaFiles = {}): Promise<boolean> {
    try {
      const payload = {
        ...updates,
        image: media.desktop ? undefined : (isPersistableMediaUrl(updates.image) ? updates.image : undefined),
        desktopImage: media.desktop ? undefined : (isPersistableMediaUrl(updates.desktopImage) ? updates.desktopImage : undefined),
        tabletImage: media.tablet ? undefined : (isPersistableMediaUrl(updates.tabletImage) ? updates.tabletImage : undefined),
        mobileImage: media.mobile ? undefined : (isPersistableMediaUrl(updates.mobileImage) ? updates.mobileImage : undefined)
      };
      await this.api.updateHeroBanner(id, payload);
      await this.uploadHeroBannerImages(id, media);
      await this.refreshBannerManagement();
      this.addNotification('Hero Banner Updated', 'Banner changes were saved to the storefront.');
      return true;
    } catch (error) {
      this.addNotification('Hero Banner Save Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async addHeroBanner(slide: Omit<HeroBannerSlide, 'id'>, media: HeroBannerMediaFiles = {}): Promise<boolean> {
    let createdId: string | undefined;
    try {
      const displayOrder = slide.displayOrder ?? this.heroBanners().length + 1;
      const payload = {
        ...slide,
        displayOrder,
        order: displayOrder,
        image: media.desktop ? undefined : (isPersistableMediaUrl(slide.image) ? slide.image : undefined),
        desktopImage: media.desktop ? undefined : (isPersistableMediaUrl(slide.desktopImage) ? slide.desktopImage : undefined),
        tabletImage: media.tablet ? undefined : (isPersistableMediaUrl(slide.tabletImage) ? slide.tabletImage : undefined),
        mobileImage: media.mobile ? undefined : (isPersistableMediaUrl(slide.mobileImage) ? slide.mobileImage : undefined)
      };
      const response = await this.api.createHeroBanner(payload);
      if (!response.data?.id) throw new Error('The server did not return the created hero banner ID.');
      createdId = response.data.id;
      await this.uploadHeroBannerImages(createdId, media);
      await this.refreshBannerManagement();
      this.addNotification('Hero Banner Created', 'New hero slide was saved to the storefront.');
      return true;
    } catch (error) {
      if (createdId) {
        try {
          await this.api.deleteHeroBanner(createdId);
        } catch (cleanupError) {
          this.addNotification('Hero Banner Cleanup Failed', this.getBannerApiError(cleanupError));
        }
      }
      this.addNotification('Hero Banner Save Failed', this.getBannerApiError(error));
      return false;
    }
  }

  private async uploadHeroBannerImages(id: string, media: HeroBannerMediaFiles): Promise<void> {
    for (const variant of ['desktop', 'tablet', 'mobile'] as const) {
      const file = media[variant];
      if (file) await this.api.uploadImage('banners', id, variant, file);
    }
  }

  async deleteHeroBanner(id: string): Promise<boolean> {
    try {
      await this.api.deleteHeroBanner(id);
      await this.refreshBannerManagement();
      this.addNotification('Hero Banner Deleted', 'The banner slide was removed from the storefront.');
      return true;
    } catch (error) {
      this.addNotification('Hero Banner Delete Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async updateTrustIndicator(id: string, updates: Partial<TrustIndicator>): Promise<boolean> {
    try {
      await this.api.updateTrustIndicator(id, updates);
      await this.refreshBannerManagement();
      this.addNotification('Trust Indicator Updated', 'Storefront trust information was saved.');
      return true;
    } catch (error) {
      this.addNotification('Trust Indicator Save Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async addTrustIndicator(indicator: Omit<TrustIndicator, 'id'>): Promise<boolean> {
    try {
      const displayOrder = indicator.displayOrder ?? this.trustIndicators().length + 1;
      await this.api.createTrustIndicator({ ...indicator, displayOrder });
      await this.refreshBannerManagement();
      this.addNotification('Trust Indicator Created', 'New trust information was saved.');
      return true;
    } catch (error) {
      this.addNotification('Trust Indicator Save Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async deleteTrustIndicator(id: string): Promise<boolean> {
    try {
      await this.api.deleteTrustIndicator(id);
      await this.refreshBannerManagement();
      this.addNotification('Trust Indicator Deleted', 'The trust information was removed.');
      return true;
    } catch (error) {
      this.addNotification('Trust Indicator Delete Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async updateCarouselSettings(settings: Partial<CarouselSettings>): Promise<boolean> {
    try {
      const response = await this.api.updateCarouselSettings(settings);
      this.carouselSettings.set(response.data);
      this.addNotification('Carousel Settings Saved', 'Carousel settings were saved to the backend.');
      return true;
    } catch (error) {
      this.addNotification('Carousel Settings Save Failed', this.getBannerApiError(error));
      return false;
    }
  }

  async reorderPromoCards(cards: PromoCard[]): Promise<void> {
    try {
      await Promise.all(cards.map((card, index) =>
        this.api.updatePromoCard(card.id, { displayOrder: index + 1, order: index + 1 })
      ));
      await this.refreshBannerManagement();
      this.addNotification('Promo Cards Reordered', 'Promotional card order was saved.');
    } catch (error) {
      this.addNotification('Promo Card Reorder Failed', this.getBannerApiError(error));
    }
  }

  async reorderHeroBanners(banners: HeroBannerSlide[]): Promise<void> {
    try {
      await Promise.all(banners.map((banner, index) =>
        this.api.updateHeroBanner(banner.id, { displayOrder: index + 1, order: index + 1 })
      ));
      await this.refreshBannerManagement();
      this.addNotification('Hero Banners Reordered', 'Banner order was saved.');
    } catch (error) {
      this.addNotification('Hero Banner Reorder Failed', this.getBannerApiError(error));
    }
  }


  // City Restriction / Fraud Prevention Checker for Cart & Checkout
  validateCartCityRestrictions(cityName: string): {
    hasError: boolean;
    blockedItems: Array<{ product: Product; allowedCities: string[] }>;
  } {
    if (!cityName || !cityName.trim()) {
      return { hasError: false, blockedItems: [] };
    }
    const cleanCity = cityName.trim().toLowerCase();
    const blocked: Array<{ product: Product; allowedCities: string[] }> = [];

    for (const item of this.cart()) {
      const prod = item.product;
      if (prod.cityRestrictionMode === 'restricted' && prod.allowedCities && prod.allowedCities.length > 0) {
        const isAllowed = prod.allowedCities.some(c => {
          const allowedClean = c.trim().toLowerCase();
          return cleanCity.includes(allowedClean) || allowedClean.includes(cleanCity);
        });
        if (!isAllowed) {
          blocked.push({ product: prod, allowedCities: prod.allowedCities });
        }
      }
    }

    return {
      hasError: blocked.length > 0,
      blockedItems: blocked
    };
  }

  // Blacklisted Cities for fraud prevention
  blacklistedCities = signal<BlacklistedCity[]>([]);

  async blacklistCity(cityName: string, reason: string = 'High fraud risk and fake COD bookings'): Promise<boolean> {
    const clean = cityName.trim();
    if (!clean) return false;
    const exists = this.blacklistedCities().some(c => c.city.toLowerCase() === clean.toLowerCase());
    if (!exists) {
      try {
        const response = await this.api.addBlacklistedCity({
          city: clean,
          reason: reason.trim() || 'Flagged for excessive returns and courier fraud',
          isHighRisk: true
        });
        if (!response.success || !response.data) throw new Error(response.message || 'The city blacklist update was rejected.');
        this.blacklistedCities.set([response.data, ...this.blacklistedCities()]);
        this.addNotification('City Blacklisted', `${clean} has been added to the backend fraud blacklist.`);
      } catch (error) {
        console.error('[Fraud API] Failed to blacklist city', error);
        this.addNotification('Blacklist Update Failed', this.getProductApiError(error));
        return false;
      }
    }
    return true;
  }

  async unblacklistCity(cityName: string): Promise<boolean> {
    const clean = cityName.trim().toLowerCase();
    try {
      await this.api.removeBlacklistedCity(cityName);
      this.blacklistedCities.set(this.blacklistedCities().filter(c => c.city.toLowerCase() !== clean));
      this.addNotification('City Restored', `${cityName} was removed from the backend blacklist.`);
      return true;
    } catch (error) {
      console.error('[Fraud API] Failed to remove city from blacklist', error);
      this.addNotification('Blacklist Update Failed', this.getProductApiError(error));
      return false;
    }
  }

  async toggleCityBlacklist(cityName: string, reason?: string): Promise<boolean> {
    if (this.isCityBlacklisted(cityName)) {
      return this.unblacklistCity(cityName);
    }
    return this.blacklistCity(cityName, reason || 'Flagged for high delivery returns and fake COD risk');
  }

  isCityBlacklisted(cityName: string): boolean {
    if (!cityName) return false;
    const clean = cityName.trim().toLowerCase();
    return this.blacklistedCities().some(b => {
      const bClean = b.city.toLowerCase();
      return clean.includes(bClean) || bClean.includes(clean);
    });
  }

  getCityBlacklistInfo(cityName: string): BlacklistedCity | undefined {
    if (!cityName) return undefined;
    const clean = cityName.trim().toLowerCase();
    return this.blacklistedCities().find(b => {
      const bClean = b.city.toLowerCase();
      return clean.includes(bClean) || bClean.includes(clean);
    });
  }

  // City Analytics Computed Metrics
  cityStats = computed(() => {
    const orders = this.orders();
    const map = new Map<string, { city: string; totalOrders: number; deliveredOrders: number; fraudOrders: number; totalRevenue: number }>();

    orders.forEach(o => {
      const rawCity = o.customer?.city || 'Other';
      const cleanCity = rawCity.split(',')[0].trim();
      const key = cleanCity.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { city: cleanCity, totalOrders: 0, deliveredOrders: 0, fraudOrders: 0, totalRevenue: 0 });
      }
      const entry = map.get(key)!;
      entry.totalOrders += 1;
      if (o.orderStatus === 'delivered') {
        entry.totalRevenue += o.total;
        entry.deliveredOrders += 1;
      } else if (o.orderStatus === 'cancelled' || (o.notes && o.notes.toLowerCase().includes('fraud'))) {
        entry.fraudOrders += 1;
      }
    });

    return Array.from(map.values()).map(item => {
      const fraudRate = item.totalOrders > 0 ? Math.round((item.fraudOrders / item.totalOrders) * 100) : 0;
      const isBlacklisted = this.isCityBlacklisted(item.city);
      let riskLevel: 'low' | 'medium' | 'high' = 'low';
      if (fraudRate >= 25 || isBlacklisted) {
        riskLevel = 'high';
      } else if (fraudRate >= 12) {
        riskLevel = 'medium';
      }
      return {
        ...item,
        fraudRate,
        riskLevel,
        isBlacklisted
      };
    }).sort((a, b) => b.totalOrders - a.totalOrders);
  });

  // Monthly Sales Trends Metrics
  monthlySalesData = signal<Array<{ month: string; sales: number; profit: number; orders: number }>>([]);

  // Category Performance Metrics
  categoryPerformanceData = signal<Array<{ category: string; sales: number; units: number }>>([]);

  // Dynamic price range derived from catalog with safety margin
  catalogMaxPrice = computed<number>(() => {
    const prods = this.products();
    if (!prods || prods.length === 0) return 500000;
    const maxVal = Math.max(...prods.map(p => p.price || 0));
    return Math.max(500000, Math.ceil((maxVal * 1.15) / 50000) * 50000);
  });

  // Price range filters & sorting
  minPrice = signal<number>(0);
  maxPrice = signal<number>(1000000);
  selectedLuxuryTier = signal<string>('all');
  sortBy = signal<ProductSortOption>('relevance');

  // Modals state
  isCartOpen = signal<boolean>(false);
  isWishlistOpen = signal<boolean>(false);
  selectedProduct = signal<Product | null>(null);
  isCheckoutOpen = signal<boolean>(false);
  isTrackingOpen = signal<boolean>(false);
  isProductModalOpen = signal<boolean>(false);
  editingProduct = signal<Product | null>(null);
  productModalInitialTab = signal<'identity' | 'pricing' | 'variants' | 'delivery' | 'banner'>('identity');
  comparisonProducts = signal<Product[]>([]);
  comparisonMode = signal<ComparisonMode>('uknow');
  isComparisonOpen = signal<boolean>(false);

  // Theme, Localization & Cloud Sync Signals
  theme = signal<'light' | 'dark'>('light');
  language = signal<LanguageCode>('en');
  currency = signal<Currency>('PKR');
  selectedCurrency = this.currency;
  cloudSyncStatus = signal<'synced' | 'syncing' | 'offline'>('synced');
  isOffline = signal<boolean>(false);
  isVoiceModalOpen = signal<boolean>(false);
  isFeedbackOpen = signal<boolean>(false);
  activeVideoReviewModal = signal<ProductReview | null>(null);
  reviewTargetProduct = signal<Product | null>(null);
  initialVariantId = signal<string | null>(null);

  // Client Video Reviews (30-second authentic customer unboxing videos)
  videoReviews = signal<ProductReview[]>(this.loadInitialVideoReviews());

  // Backend-loaded approved reviews per product (keyed by productId)
  private backendReviewsMap = signal<Map<string, ProductReview[]>>(new Map());

  private loadInitialVideoReviews(): ProductReview[] {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('atelier_video_reviews');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.map((review: ProductReview) => ({
              ...review,
              date: normalizeReviewDate(review?.date)
            }));
          }
        }
      } catch (e) {}
    }
    return INITIAL_VIDEO_REVIEWS;
  }

  addVideoReview(review: Omit<ProductReview, 'id' | 'date'> & { date?: string }): ProductReview {
    const newRev: ProductReview = {
      id: `vrev-${Date.now()}`,
      productId: review.productId,
      productName: review.productName || 'Atelier Masterpiece',
      userName: review.userName,
      userCity: review.userCity || 'Verified Patron, Pakistan',
      rating: review.rating || 5,
      comment: review.comment,
      date: normalizeReviewDate(review.date),
      verifiedPurchase: true,
      videoUrl: review.videoUrl,
      videoThumbnail: review.videoThumbnail,
      videoDuration: Math.min(30, review.videoDuration || 24)
    };

    this.videoReviews.update(prev => {
      const updated = [newRev, ...prev];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('atelier_video_reviews', JSON.stringify(updated));
        } catch (e) {}
      }
      return updated;
    });

    // Update product review counter
    this.products.update(list => list.map(p => {
      if (p.id === review.productId || p.id.replace(/^prod-/i, '') === review.productId.replace(/^prod-/i, '')) {
        return {
          ...p,
          reviewsCount: (p.reviewsCount || 0) + 1,
          reviewCount: ((p.reviewCount || p.reviewsCount || 0) + 1)
        };
      }
      return p;
    }));

    this.addNotification(
      'Video Review Published 🎥',
      `30-second verified video testimonial for ${review.productName || 'product'} is now live!`
    );

    return newRev;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Backend Product Reviews
  // ─────────────────────────────────────────────────────────────────────────

  /** Load approved reviews for a product from the backend, merge into backendReviewsMap */
  async loadProductReviews(productId: string): Promise<void> {
    if (!productId) return;
    if (this.reviewsLoadedAt.has(productId)) return;
    try {
      const response = await this.api.getReviews(productId);
      if (response?.success && Array.isArray(response.reviews)) {
        const mapped: ProductReview[] = response.reviews.map((r: any) => ({
          id: r.id,
          productId: r.productId || r.product_id,
          productName: r.productName || r.product_name || '',
          userName: r.userName || r.user_name || 'Verified Buyer',
          userCity: r.userCity || r.user_city || 'Pakistan',
          rating: parseInt(r.rating, 10) || 5,
          comment: r.comment || '',
          date: normalizeReviewDate(r.date || r.created_at),
          verifiedPurchase: !!(r.verifiedPurchase || r.verified_purchase),
          videoUrl: r.videoUrl || r.video_url || undefined,
          videoThumbnail: r.videoThumbnail || r.video_thumbnail || undefined,
          videoDuration: r.videoDuration || r.video_duration || undefined
        }));
        this.backendReviewsMap.update(map => {
          const updated = new Map(map);
          updated.set(productId, mapped);
          return updated;
        });
        this.reviewsLoadedAt.set(productId, Date.now());
      }
    } catch (err) {
      console.error('[Reviews] Failed to load reviews for product', productId, err);
    }
  }

  /** Get backend-approved reviews merged with local video reviews for a product */
  getVideoReviewsForProduct(productId: string): ProductReview[] {
    if (!productId) return [];
    const cleanId = productId.replace(/^prod-/i, '').trim().toLowerCase();

    // Local/localStorage reviews
    const local = this.videoReviews().filter(r => {
      const rClean = (r.productId || '').replace(/^prod-/i, '').trim().toLowerCase();
      return rClean === cleanId || r.productId === productId;
    });

    // Backend approved reviews (deduplicate by id)
    const backend = this.backendReviewsMap().get(productId) || [];
    const localIds = new Set(local.map(r => r.id));
    const dedupedBackend = backend.filter(r => !localIds.has(r.id));

    return [...dedupedBackend, ...local];
  }

  /** Submit video review to backend AND update local state immediately on success */
  async submitVideoReviewToBackend(payload: {
    productId: string;
    productName: string;
    rating: number;
    comment: string;
    userName: string;
    videoFile: File;
    videoThumbnail: string;
    videoDuration: number;
    userCity: string;
  }): Promise<{ success: boolean; message: string }> {
    try {
      const formData = new FormData();
      formData.append('productId', payload.productId);
      formData.append('productName', payload.productName);
      formData.append('rating', String(payload.rating));
      formData.append('comment', payload.comment);
      formData.append('userName', payload.userName);
      formData.append('videoThumbnail', payload.videoThumbnail);
      formData.append('videoDuration', String(payload.videoDuration));
      formData.append('userCity', payload.userCity);
      formData.append('video', payload.videoFile, payload.videoFile.name);
      const response = await this.api.submitReview(formData);

      if (response?.success) {
        // Refresh backend reviews for this product
        this.reviewsLoadedAt.delete(payload.productId);
        await this.loadProductReviews(payload.productId);
        this.addNotification(
          'Review Submitted ✅',
          'Your video review is under moderation. It will appear once approved.'
        );
        return { success: true, message: response.message || 'Review submitted successfully.' };
      }
      return { success: false, message: response?.message || 'Submission failed.' };
    } catch (err: any) {
      const msg = err?.error?.message || err?.message || 'Could not submit review. Please try again.';
      console.error('[Reviews] submitVideoReviewToBackend error', err);
      return { success: false, message: msg };
    }
  }

  // Get all purchased products across user's orders
  getPurchasedProducts(): Array<{ product: Product; orderId: string; orderDate: string }> {
    const allOrders = this.orders();
    const itemsMap = new Map<string, { product: Product; orderId: string; orderDate: string }>();

    allOrders.forEach(o => {
      if (o.orderStatus === 'delivered') {
        o.items.forEach(item => {
          if (item.product && !itemsMap.has(item.product.id)) {
            itemsMap.set(item.product.id, {
              product: item.product,
              orderId: o.id,
              orderDate: o.createdAt
            });
          }
        });
      }
    });

    return Array.from(itemsMap.values());
  }

  hasPurchasedProduct(productId: string): boolean {
    if (!productId) return false;
    const cleanTarget = productId.replace(/^prod-/i, '').trim().toLowerCase();
    const purchased = this.getPurchasedProducts();
    return purchased.some(p => p.product.id.replace(/^prod-/i, '').trim().toLowerCase() === cleanTarget);
  }

  openVideoReviewModal(product?: Product) {
    if (product) {
      this.reviewTargetProduct.set(product);
    }
    this.isFeedbackOpen.set(true);
  }

  openVideoPlayer(review: ProductReview) {
    this.activeVideoReviewModal.set(review);
  }

  closeVideoPlayer() {
    this.activeVideoReviewModal.set(null);
  }

  profile = signal<UserProfile>({
    name: 'Executive Client',
    email: 'client@atelier-uknow.com',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
    theme: 'light',
    language: 'en',
    currency: 'PKR'
  });

  t = computed(() => TRANSLATIONS[this.language()] || TRANSLATIONS.en);

  notifications = signal<AppNotification[]>([]);

  // Floating transient toast alerts
  toastNotifications = signal<AppNotification[]>([]);

  // Segregated Notifications: Admin sees customer orders, cancellations, advance payments;
  // Customers see Admin discounts, store announcements, and order status
  roleNotifications = computed(() => {
    const isAdmin = this.currentUser()?.role === 'admin';
    const all = this.notifications();
    if (isAdmin) {
      return all.filter(n => n.audience === 'admin' || n.type === 'order' || n.type === 'cancellation' || n.type === 'advance_payment' || n.type === 'inventory');
    } else {
      return all.filter(n => n.audience === 'customer' || n.audience === 'all' || !n.audience || n.type === 'discount' || n.type === 'announcement' || n.type === 'system' || n.type === 'catalog');
    }
  });

  unreadRoleNotificationCount = computed(() => this.roleNotifications().filter(n => !n.read).length);
  unreadNotificationCount = computed(() => this.roleNotifications().filter(n => !n.read).length);
  orderNotifications = computed(() => this.notifications().filter(n => n.type === 'order'));
  unreadOrderCount = computed(() => this.notifications().filter(n => n.type === 'order' && !n.read).length);
  adminOrderSearchQuery = signal<string>('');
  adminOrderStatusFilter = signal<string>('all');
  adminSelectedOrderId = signal<string | null>(null);
  adminProductCategoryFilter = signal<string>('all');
  adminProductBrandFilter = signal<string>('all');
  adminProductStockFilter = signal<string>('all');

  // Wishlist products
  wishlistProducts = computed(() => {
    const list = this.wishlist();
    return this.products().filter(p => list.includes(p.id));
  });

  // Computed Cart Signals (Daraz-style Selection)
  cartCount = computed(() => this.cart().reduce((sum, item) => sum + item.quantity, 0));
  
  selectedCartItems = computed(() => this.cart().filter(item => item.selected));
  selectedCartCount = computed(() => this.selectedCartItems().reduce((sum, item) => sum + item.quantity, 0));

  // "Order Now" from a product page buys only that product; the cart is not touched.
  buyNowItem = signal<CartItem | null>(null);
  checkoutItems = computed<CartItem[]>(() => {
    const direct = this.buyNowItem();
    return direct ? [direct] : this.selectedCartItems();
  });
  checkoutSubtotal = computed(() =>
    this.checkoutItems().reduce((sum, item) => sum + (item.selectedVariant?.price ?? item.product.price) * item.quantity, 0)
  );

  // Overall cart subtotal
  cartSubtotal = computed(() => {
    return this.cart().reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  });

  // Selected items subtotal (Daraz-style)
  selectedCartSubtotal = computed(() => {
    return this.selectedCartItems().reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  });

  cartTotal = this.selectedCartSubtotal; // Used by checkout and footer

  isAllCartSelected = computed(() => {
    const c = this.cart();
    return c.length > 0 && c.every(item => item.selected);
  });

  selectedCartItemIds = computed(() => {
    return this.selectedCartItems().map(item => item.product.id);
  });

  selectedCartTotalCount = this.selectedCartCount;

  discountAmount = computed(() => {
    const pct = this.couponDiscountPercent();
    if (pct <= 0) return 0;
    return Math.round((this.selectedCartSubtotal() * pct) / 100);
  });

  drawerDiscountAmount = computed(() => {
    const pct = this.couponDiscountPercent();
    if (pct <= 0) return 0;
    return Math.round((this.cartSubtotal() * pct) / 100);
  });

  // Category matching helper (handles aliases e.g. perfumes/fragrances, jewelry/jewellery)
  isCategoryMatch(catFilter: string, productCat: string): boolean {
    if (!catFilter || catFilter === 'all') return true;
    const cf = (catFilter || '').toLowerCase().trim();
    const pc = (productCat || '').toLowerCase().trim();
    if (cf === pc) return true;
    if ((cf === 'fragrances' || cf === 'perfumes') && (pc === 'fragrances' || pc === 'perfumes')) return true;
    if ((cf === 'jewelry' || cf === 'jewellery') && (pc === 'jewelry' || pc === 'jewellery')) return true;
    return false;
  }

  // All sub-categories available in the currently selected category (or across store if 'all')
  availableSubCategories = computed(() => {
    const currentCat = this.activeCategory();
    const currentBrand = this.selectedBrand();
    const prods = this.products();
    const countMap = new Map<string, number>();

    prods.forEach(p => {
      const brandMatches = currentBrand === 'all' ||
        p.brand?.toLowerCase() === currentBrand.toLowerCase();
      if (this.isCategoryMatch(currentCat, p.category) && brandMatches && p.subCategory?.trim()) {
        const sub = p.subCategory.trim();
        countMap.set(sub, (countMap.get(sub) || 0) + 1);
      }
    });

    return Array.from(countMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  });

  // All brands available in the currently selected category / subcategory
  availableBrands = computed(() => {
    const currentCat = this.activeCategory();
    const currentSub = this.selectedSubCategory();
    const prods = this.products();
    const countMap = new Map<string, number>();

    prods.forEach(p => {
      const catMatch = this.isCategoryMatch(currentCat, p.category);
      const subMatch = currentSub === 'all' || (p.subCategory && (p.subCategory || '').toLowerCase() === (currentSub || '').toLowerCase());
      if (catMatch && subMatch && p.brand) {
        const b = p.brand.trim();
        countMap.set(b, (countMap.get(b) || 0) + 1);
      }
    });

    return Array.from(countMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  });

  // Full visual directory of all departments, subcategories, brands, and item counts for quick discovery
  departmentsCatalog = computed(() => {
    const prods = this.products();
    const imgs = this.categoryImages();
    const categoryMap = new Map<string, { id: string; name: string; icon: string }>();

    this.customCategories().forEach(category => {
      if (category.id && category.id !== 'all') {
        categoryMap.set(category.id.toLowerCase(), category);
      }
    });
    prods.forEach(product => {
      const productCategory = product.category?.trim();
      if (!productCategory || productCategory.toLowerCase() === 'all') return;

      const knownCategory = this.baseCategories.find(category =>
        category.id !== 'all' && this.isCategoryMatch(category.id, productCategory)
      );
      const id = knownCategory?.id || productCategory;
      const key = id.toLowerCase();
      if (!categoryMap.has(key)) {
        categoryMap.set(key, {
          id,
          name: knownCategory?.name || productCategory.charAt(0).toUpperCase() + productCategory.slice(1),
          icon: knownCategory?.icon || '📦'
        });
      }
    });

    return Array.from(categoryMap.values()).sort((a, b) => a.name.localeCompare(b.name)).map(cat => {
      const catProds = prods.filter(p => this.isCategoryMatch(cat.id, p.category));
      
      const subMap = new Map<string, number>();
      const brandMap = new Map<string, number>();

      catProds.forEach(p => {
        if (p.subCategory) {
          const sub = p.subCategory.trim();
          subMap.set(sub, (subMap.get(sub) || 0) + 1);
        }
        if (p.brand) {
          const b = p.brand.trim();
          brandMap.set(b, (brandMap.get(b) || 0) + 1);
        }
      });

      const subCategories = Array.from(subMap.entries())
        .map(([name, count]) => {
          const customSubImg = this.getSubCategoryImage(name);
          const firstProdImg = catProds.find(p => (p.subCategory || '').toLowerCase() === name.toLowerCase() && p.images && p.images.length > 0)?.images[0];
          return {
            name,
            count,
            image: customSubImg || firstProdImg || imgs[cat.id] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80'
          };
        })
        .sort((a, b) => b.count - a.count);

      const brands = Array.from(brandMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

      return {
        id: cat.id,
        name: cat.name,
        icon: cat.icon,
        image: imgs[cat.id] || imgs[cat.name.toLowerCase()] || (catProds[0]?.images[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=80'),
        count: catProds.length,
        subCategories,
        brands
      };
    });
  });

  availableDepartments = computed(() => {
    const brand = this.selectedBrand();
    if (brand === 'all') return this.departmentsCatalog();

    return this.departmentsCatalog().map(department => {
      const matchingProducts = this.products().filter(product =>
        this.isCategoryMatch(department.id, product.category) &&
        product.brand?.toLowerCase() === brand.toLowerCase()
      );
      return {
        ...department,
        count: matchingProducts.length,
        subCategories: department.subCategories.filter(subCategory =>
          matchingProducts.some(product =>
            product.subCategory?.toLowerCase() === subCategory.name.toLowerCase()
          )
        ),
        brands: department.brands.filter(item => item.name.toLowerCase() === brand.toLowerCase())
      };
    }).filter(department => department.count > 0);
  });

  // Filtered Products (Search + Category + SubCategory + Brand + Price Range + Luxury Tier + Expiry + Sorting)
  filteredProducts = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    const cat = this.activeCategory();
    const subCat = this.selectedSubCategory();
    const brand = this.selectedBrand();
    const minP = this.minPrice();
    const maxP = this.maxPrice();
    const tier = this.selectedLuxuryTier();
    const now = new Date().getTime();

    // Base collection including parent products + standalone Full Editions
    const allCandidates: Product[] = [];
    for (const p of this.products()) {
      if (!this.isProductExpired(p)) {
        allCandidates.push(p);
      }
      if (p.variants && p.variants.length > 0) {
        for (const v of p.variants) {
          if (v.isActive === false) continue;
          if (v.expiresAt && this.isProductExpired({ expiresAt: v.expiresAt })) continue;

          const isFull = v.isFullVariant === true || p.variantsMode === 'full';
          const shouldShowInCatalog = isFull ? (v.standaloneInCatalog !== false) : (v.standaloneInCatalog === true);

          if (shouldShowInCatalog) {
            const vImages = (v.images && v.images.length > 0)
              ? v.images
              : (v.image ? [v.image, ...(p.images || [])] : p.images);

            const variantCard: Product = {
              ...p,
              id: `${p.id}__variant__${v.id}`,
              parentProductId: p.id,
              name: v.name || `${p.name} - ${v.color || v.size || 'Edition'}`,
              subtitle: v.subtitle || p.subtitle,
              price: v.price,
              costPrice: v.costPrice ?? p.costPrice,
              originalPrice: v.originalPrice ?? p.originalPrice,
              discountType: v.discountType ?? p.discountType,
              discountValue: v.discountValue ?? p.discountValue,
              sku: v.sku || `${p.sku}-${v.id}`,
              stock: v.stock,
              images: vImages,
              videoUrl: v.videoUrl || p.videoUrl,
              description: v.description || p.description,
              badge: v.badge || (v.color || v.size ? `${v.color || ''} ${v.size || ''}`.trim() : (isFull ? '⭐ Full Edition' : 'Variant')),
              luxuryTier: v.luxuryTier || p.luxuryTier,
              deliveryDays: v.deliveryDays || p.deliveryDays,
              deliveryTimelineNote: v.deliveryTimelineNote || p.deliveryTimelineNote,
              advancePaymentRequired: v.advancePaymentRequired ?? p.advancePaymentRequired,
              advancePaymentType: v.advancePaymentType ?? p.advancePaymentType,
              advancePaymentAmount: v.advancePaymentAmount ?? p.advancePaymentAmount,
              advancePaymentPercent: v.advancePaymentPercent ?? p.advancePaymentPercent,
              advancePaymentValue: v.advancePaymentValue ?? p.advancePaymentValue,
              cityRestrictionMode: v.cityRestrictionMode ?? p.cityRestrictionMode,
              allowedCities: v.allowedCities ?? p.allowedCities,
              expiresAt: v.expiresAt || p.expiresAt,
              variantsMode: 'none',
              variants: []
            };
            allCandidates.push(variantCard);
          }
        }
      }
    }

    const filtered = allCandidates.filter(p => {
      // Expiration check (auto-remove expired products)
      if (p.expiresAt) {
        const exp = new Date(p.expiresAt).getTime();
        if (exp <= now) return false;
      }

      // Category check
      const matchesCat = this.isCategoryMatch(cat, p.category);

      // SubCategory check
      const matchesSubCat = subCat === 'all' || (p.subCategory && (p.subCategory || '').toLowerCase() === (subCat || '').toLowerCase());

      // Brand check
      const matchesBrand = brand === 'all' || (p.brand && (p.brand || '').toLowerCase() === (brand || '').toLowerCase());
      
      // Price range check
      const matchesPrice = p.price >= minP && p.price <= maxP;

      // Luxury tier check
      const matchesTier = tier === 'all' || p.luxuryTier === tier;

      // Search query check (enhanced to also match subCategory, brand, and tags)
      const matchesQuery = !query || 
        (p.name && p.name.toLowerCase().includes(query)) ||
        (p.subtitle && p.subtitle.toLowerCase().includes(query)) ||
        (p.description && p.description.toLowerCase().includes(query)) ||
        (p.sku && p.sku.toLowerCase().includes(query)) ||
        (p.brand && p.brand.toLowerCase().includes(query)) ||
        (p.subCategory && p.subCategory.toLowerCase().includes(query)) ||
        (p.tags && p.tags.some(t => (t || '').toLowerCase().includes(query)));

      return matchesCat && matchesSubCat && matchesBrand && matchesPrice && matchesTier && matchesQuery;
    });

    const sort = this.sortBy();
    if (sort === 'price-asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    } else if (sort === 'price-desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    } else {
      // 'relevance': rank direct name query matches first if searching, else preserve luxury boutique order
      if (!query) {
        return filtered;
      }
      return [...filtered].sort((a, b) => {
        const aName = (a.name || '').toLowerCase();
        const bName = (b.name || '').toLowerCase();
        const aStarts = aName.startsWith(query) ? 2 : (aName.includes(query) ? 1 : 0);
        const bStarts = bName.startsWith(query) ? 2 : (bName.includes(query) ? 1 : 0);
        return bStarts - aStarts;
      });
    }
  });

  lowStockCount = computed(() => {
    return this.products().filter(p => p.stock <= 8).length;
  });

  pendingOrdersCount = computed(() => {
    return this.orders().filter(o => o.orderStatus === 'placed' || o.orderStatus === 'processing').length;
  });

  processingOrdersCount = computed(() => {
    return this.orders().filter(o => o.orderStatus === 'placed' || o.orderStatus === 'processing' || o.orderStatus === 'confirmed' || o.orderStatus === 'shipped').length;
  });

  deliveredOrdersCount = computed(() => {
    return this.orders().filter(o => o.orderStatus === 'delivered').length;
  });

  cancelledOrdersCount = computed(() => {
    return this.orders().filter(o => o.orderStatus === 'cancelled').length;
  });

  // Revenue is recognized only when an order is delivered; pending/cancelled orders are not sales.
  storeSalesPKR = computed(() => {
    return this.orders()
      .filter(order => order.orderStatus === 'delivered')
      .reduce((total, order) => total + order.total, 0);
  });

  storeProfitPKR = computed(() => {
    return this.orders()
      .filter(order => order.orderStatus === 'delivered')
      .reduce((totalProfit, order) => {
        return totalProfit + order.items.reduce((itemProfit, it) => {
          const prod = this.products().find(p => p.id === it.product.id) || it.product;
          const cost = it.costPriceSnapshot ?? it.selectedVariant?.costPrice ?? prod.costPrice ?? (prod.price * 0.65);
          const salePrice = it.unitPriceSnapshot ?? it.selectedVariant?.price ?? prod.price;
          return itemProfit + ((salePrice - cost) * it.quantity);
        }, 0);
      }, 0);
  });

  // Cart Methods (Daraz style)
  addToCart(product: Product, quantity: number = 1, variant?: ProductVariant) {
    const current = this.cart();
    const activePrice = variant ? variant.price : product.price;
    const existingIndex = current.findIndex(i => 
      i.product.id === product.id && i.selectedVariant?.id === variant?.id
    );

    if (existingIndex > -1) {
      const updated = [...current];
      updated[existingIndex].quantity += quantity;
      updated[existingIndex].selected = true; // automatically select when added
      this.cart.set(updated);
    } else {
      this.cart.set([...current, { 
        product: { ...product, price: activePrice }, 
        quantity, 
        selected: true,
        selectedVariant: variant
      }]);
    }
    this.persistGuestCart();
    this.addNotification('Added to Bag', `${product.name} (x${quantity}) has been added.`);
    if (this.currentUser()?.role === 'customer') {
      void this.persistCartItem(product, quantity, variant);
    }
  }

  toggleCartItemSelection(productId: string, variantId?: string) {
    this.cart.set(
      this.cart().map(item => {
        const match = item.product.id === productId && item.selectedVariant?.id === variantId;
        return match ? { ...item, selected: !item.selected } : item;
      })
    );
    this.persistGuestCart();
  }

  selectAllCartItems(select: boolean = true) {
    this.cart.set(
      this.cart().map(item => ({ ...item, selected: select }))
    );
    this.persistGuestCart();
  }

  deselectAllCartItems() {
    this.selectAllCartItems(false);
  }

  updateQuantity(productId: string, quantity: number, variantId?: string) {
    if (quantity <= 0) {
      this.removeFromCart(productId, variantId);
      return;
    }
    this.cart.set(
      this.cart().map(item => {
        const match = item.product.id === productId && item.selectedVariant?.id === variantId;
        return match ? { ...item, quantity } : item;
      })
    );
    this.persistGuestCart();
    if (this.currentUser()?.role === 'customer') {
      const item = this.cart().find(cartItem =>
        cartItem.product.id === productId && cartItem.selectedVariant?.id === variantId
      );
      if (item) void this.persistCartQuantity(item);
    }
  }

  removeFromCart(productId: string, variantId?: string) {
    const item = this.cart().find(cartItem =>
      cartItem.product.id === productId && cartItem.selectedVariant?.id === variantId
    );
    this.cart.set(
      this.cart().filter(item => {
        const match = item.product.id === productId && item.selectedVariant?.id === variantId;
        return !match;
      })
    );
    this.persistGuestCart();
    if (item?.backendCartItemId && this.currentUser()?.role === 'customer') {
      void this.api.removeCartItem(item.backendCartItemId).catch(error => {
        console.error('[Cart API] Failed to remove item', error);
        void this.loadCustomerCart().catch(refreshError => {
          console.error('[Cart API] Failed to restore server cart after remove failure', refreshError);
        });
        this.addNotification('Cart Update Failed', this.getProductApiError(error));
      });
    }
  }

  clearCart() {
    this.cart.set([]);
    this.persistGuestCart();
    if (this.currentUser()?.role === 'customer') {
      void this.api.clearCustomerCart().catch(error => {
        console.error('[Cart API] Failed to clear cart', error);
        void this.loadCustomerCart().catch(refreshError => {
          console.error('[Cart API] Failed to restore server cart after clear failure', refreshError);
        });
        this.addNotification('Cart Update Failed', this.getProductApiError(error));
      });
    }
  }

  // Wishlist Methods
  toggleWishlist(productId: string) {
    const list = this.wishlist();
    if (list.includes(productId)) {
      this.wishlist.set(list.filter(id => id !== productId));
      this.addNotification('Removed from Wishlist', 'Item removed.');
      if (this.currentUser()?.role === 'customer') {
        void this.api.removeWishlistItem(productId).catch(error => {
          console.error('[Wishlist API] Failed to remove product', error);
          this.wishlist.update(items => items.includes(productId) ? items : [...items, productId]);
          this.addNotification('Wishlist Update Failed', this.getProductApiError(error));
        });
      }
    } else {
      this.wishlist.set([...list, productId]);
      this.addNotification('Added to Wishlist ❤️', 'Saved to your luxury favorites.');
      if (this.currentUser()?.role === 'customer') {
        void this.api.addWishlistItem(productId).catch(error => {
          console.error('[Wishlist API] Failed to add product', error);
          this.wishlist.update(items => items.filter(id => id !== productId));
          this.addNotification('Wishlist Update Failed', this.getProductApiError(error));
        });
      }
    }
    this.persistGuestWishlist();
  }

  private async persistCartItem(product: Product, quantity: number, variant?: ProductVariant): Promise<void> {
    try {
      await this.api.addCartItem({
        productId: product.parentProductId || product.id,
        variantId: variant?.id,
        quantity
      });
      await this.loadCustomerCart();
    } catch (error) {
      console.error('[Cart API] Failed to save item', error);
      await this.loadCustomerCart().catch(refreshError => {
        console.error('[Cart API] Failed to restore server cart after add failure', refreshError);
      });
      this.addNotification('Cart Sync Failed', this.getProductApiError(error));
    }
  }

  private async persistCartQuantity(item: CartItem): Promise<void> {
    try {
      if (item.backendCartItemId) {
        await this.api.updateCartItem(item.backendCartItemId, item.quantity);
      } else {
        await this.api.addCartItem({
          productId: item.product.parentProductId || item.product.id,
          variantId: item.selectedVariant?.id,
          quantity: item.quantity
        });
      }
      await this.loadCustomerCart();
    } catch (error) {
      console.error('[Cart API] Failed to save quantity', error);
      await this.loadCustomerCart().catch(refreshError => {
        console.error('[Cart API] Failed to restore server cart after quantity failure', refreshError);
      });
      this.addNotification('Cart Update Failed', this.getProductApiError(error));
    }
  }

  // ==========================================
  // BUNDLE DEALS
  // ==========================================

  async loadDeals(): Promise<void> {
    if (this.dealsLoadPromise) return this.dealsLoadPromise;
    this.dealsLoadPromise = (async () => {
      try {
        const response = await this.api.getDeals();
        this.deals.set(Array.isArray(response?.deals) ? response.deals : []);
      } catch (error) {
        console.error('[Deals API] Failed to load bundle deals', error);
        this.deals.set([]);
      } finally {
        this.dealsLoadPromise = null;
      }
    })();
    return this.dealsLoadPromise;
  }

  async loadAdminDeals(): Promise<void> {
    try {
      const response = await this.api.getAdminDeals();
      this.adminDeals.set(Array.isArray(response?.deals) ? response.deals : []);
    } catch (error) {
      console.error('[Deals API] Failed to load admin deals', error);
      this.addNotification('Deals Unavailable', this.getProductApiError(error));
    }
  }

  async saveDeal(payload: DealPayload, dealId?: string): Promise<boolean> {
    try {
      const response = dealId
        ? await this.api.updateDeal(dealId, payload)
        : await this.api.createDeal(payload);
      if (response?.success === false) {
        throw new Error(response?.message || 'The deal could not be saved.');
      }
      this.addNotification(dealId ? 'Deal Updated' : 'Deal Created', response?.message || 'The deal was saved.');
      await this.loadAdminDeals();
      await this.loadDeals();
      return true;
    } catch (error) {
      console.error('[Deals API] Failed to save deal', error);
      this.addNotification('Deal Not Saved', this.getProductApiError(error));
      return false;
    }
  }

  async deleteDeal(dealId: string): Promise<void> {
    try {
      await this.api.deleteDeal(dealId);
      this.addNotification('Deal Deleted', 'The bundle deal was removed.');
      await this.loadAdminDeals();
      await this.loadDeals();
    } catch (error) {
      console.error('[Deals API] Failed to delete deal', error);
      this.addNotification('Deal Not Deleted', this.getProductApiError(error));
    }
  }

  async setDealActive(dealId: string, isActive: boolean): Promise<void> {
    try {
      await this.api.setDealStatus(dealId, isActive);
      await this.loadAdminDeals();
      await this.loadDeals();
    } catch (error) {
      console.error('[Deals API] Failed to change deal status', error);
      this.addNotification('Deal Not Updated', this.getProductApiError(error));
    }
  }

  async addDealToCart(deal: Deal, quantity: number = 1): Promise<void> {
    if (!this.currentUser()) {
      this.authMode.set('login');
      this.isAuthModalOpen.set(true);
      this.addNotification('Login Required', 'Please sign in to add deals to your shopping bag.');
      return;
    }
    try {
      const response = await this.api.addDealToCart(deal.id, quantity);
      if (response?.success === false) {
        throw new Error(response?.message || 'This deal could not be added.');
      }
      await this.loadCustomerCart();
      this.addNotification('Deal Added to Bag', `${deal.title} bundle added to your bag.`);
    } catch (error) {
      console.error('[Deals API] Failed to add deal to cart', error);
      this.addNotification('Deal Not Added', this.getProductApiError(error));
    }
  }

  private async loadCustomerCart(): Promise<void> {
    const response = await this.api.getCart();
    if (!Array.isArray(response.items)) throw new Error('The backend returned an invalid cart response.');
    const cartItems: CartItem[] = [];
    for (const raw of response.items) {
      if (raw?.isDeal) {
        const unitPrice = Number(raw.unitPrice) || 0;
        const baseProduct = this.products().find(candidate => candidate.id === String(raw.productId || ''));
        const fallbackProduct: Product = {
          id: String(raw.productId || `deal-${raw.dealId}`),
          name: String(raw.productName || 'Bundle deal'),
          subtitle: '',
          category: 'all',
          price: unitPrice,
          rating: 0,
          reviewsCount: 0,
          images: [],
          description: '',
          stock: 0,
          sku: '',
          tags: []
        };
        cartItems.push({
          product: {
            ...(baseProduct || fallbackProduct),
            id: `deal-${String(raw.dealId)}`,
            name: String(raw.productName || 'Bundle deal'),
            price: unitPrice,
            originalPrice: Number(raw.regularTotal) || undefined,
            description: Array.isArray(raw.products)
              ? raw.products.map((component: any) => component.name).filter(Boolean).join(' + ')
              : '',
            variants: []
          },
          quantity: Number(raw.quantity) || 1,
          selected: true,
          backendCartItemId: String(raw.id),
          dealId: String(raw.dealId),
          isDeal: true
        });
        continue;
      }
      const productId = String(raw.productId || '');
      let product = this.getCachedProduct(productId) || this.products().find(candidate => candidate.id === productId);
      if (!product) {
        const detail = await this.api.getProductById(productId);
        product = detail.product;
        this.cacheProduct(product);
      }
      if (!product) throw new Error(`Cart product "${productId}" is missing from the catalog.`);
      const variant = raw.variantId
        ? product.variants?.find(candidate => candidate.id === String(raw.variantId))
        : undefined;
      cartItems.push({
        product: variant ? { ...product, price: variant.price } : product,
        quantity: Number(raw.quantity) || 1,
        selected: true,
        selectedVariant: variant,
        backendCartItemId: String(raw.id)
      });
    }
    this.cart.set(cartItems);
  }

  private async loadCustomerOrders(): Promise<void> {
    const response = await this.api.getMyOrders();
    if (!response?.success || !Array.isArray(response.orders)) {
      throw new Error('The backend returned an invalid customer orders response.');
    }
    this.orders.set(response.orders.map((order: any) => this.mapAdminOrder(order)));
  }

  async loadCustomerData(): Promise<void> {
    const user = this.currentUser();
    if (!user) return;
    try {
      if (this.products().length === 0) await this.loadProducts();

      // Admins can also buy products, so they get the same server cart and their
      // own order history. Only the guest-cart/wishlist merging stays customer-only.
      if (user.role !== 'customer') {
        await Promise.allSettled([this.loadCustomerCart(), this.loadCustomerOrders()]);
        this.clearGuestStorage();
        return;
      }

      const localCart = [...this.cart()];
      const serverCart = await this.api.getCart();
      const serverItems = Array.isArray(serverCart.items) ? serverCart.items : [];
      const serverKeys = new Set(serverItems.map((item: any) =>
        `${item.productId}:${item.variantId || ''}`
      ));
      for (const item of localCart) {
        const key = `${item.product.parentProductId || item.product.id}:${item.selectedVariant?.id || ''}`;
        if (!serverKeys.has(key)) {
          await this.api.addCartItem({
            productId: item.product.parentProductId || item.product.id,
            variantId: item.selectedVariant?.id,
            quantity: item.quantity
          });
        }
      }

      const localWishlist = [...this.wishlist()];
      const serverWishlist = await this.api.getWishlist();
      const savedIds = new Set<string>(serverWishlist.productIds || []);
      for (const productId of localWishlist) {
        if (!savedIds.has(productId)) await this.api.addWishlistItem(productId);
      }

      await Promise.all([this.loadCustomerCart(), this.loadCustomerOrders()]);
      const finalWishlist = await this.api.getWishlist();
      this.wishlist.set(finalWishlist.productIds || []);
      this.clearGuestStorage();
    } catch (error) {
      console.error('[Customer API] Failed to load account data', error);
      this.addNotification('Account Data Unavailable', this.getProductApiError(error));
    }
  }

  private async loadGuestOrders(): Promise<void> {
    if (typeof window === 'undefined' || this.currentUser()) return;
    try {
      const stored = window.localStorage.getItem('uknow_guest_order_tokens');
      if (!stored) return;
      const refs = JSON.parse(stored) as Array<{ orderId: string; token: string }>;
      if (!Array.isArray(refs) || refs.length === 0) return;
      const orders = await Promise.all(refs.map(async ref => {
        const response = await this.api.getCustomerOrder(ref.orderId, ref.token);
        if (!response?.success || !response.order) throw new Error(`Guest order "${ref.orderId}" was not returned.`);
        return this.mapAdminOrder(response.order);
      }));
      this.orders.set(orders.filter(order => order.orderStatus !== 'cancelled'));
    } catch (error) {
      console.error('[Orders API] Failed to load guest orders', error);
      this.addNotification('Guest Orders Unavailable', this.getProductApiError(error));
    }
  }

  isInWishlist(productId: string): boolean {
    return this.wishlist().includes(productId);
  }

  // Filter setters with URL synchronization
  setPriceRange(min: number, max: number) {
    this.minPrice.set(min);
    this.maxPrice.set(max);
    this.shopPage.set(1);
    this.syncUrlWithActiveFilters(1);
  }

  setLuxuryTier(tier: string) {
    this.selectedLuxuryTier.set(tier);
    this.shopPage.set(1);
    this.syncUrlWithActiveFilters(1);
  }

  setSortBy(sort: ProductSortOption) {
    this.sortBy.set(sort);
    this.shopPage.set(1);
    this.syncUrlWithActiveFilters(1);
  }

  // Centralized URL synchronizer preserving all active filter states without jumping to top
  // isPaginationChange=true: push new history entry (allows Back button to work)
  // isPaginationChange=false (filter): replaceUrl to avoid cluttering history with every filter keystroke
  syncUrlWithActiveFilters(page: number = this.shopPage(), isPaginationChange: boolean = false) {
    const { path, queryParams } = buildCatalogUrl({
      category: this.activeCategory(),
      subCategory: this.selectedSubCategory(),
      brand: this.selectedBrand(),
      page,
      minPrice: this.minPrice(),
      maxPrice: this.maxPrice(),
      luxuryTier: this.selectedLuxuryTier(),
      sortBy: this.sortBy(),
      searchQuery: this.searchQuery()
    }, this.catalogMaxPrice());

    const savedScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    // For pagination: push a new history entry so Back button can navigate between pages
    // For filters: replace current entry to avoid back-button spam on every filter change
    this.router.navigate([path], { queryParams, replaceUrl: !isPaginationChange }).then(() => {
      if (!isPaginationChange && typeof window !== 'undefined' && savedScrollY > 0) {
        window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      }
    });
  }

  goToShop(pageNumber: number = 1, fromNavigation: boolean = false) {
    this.shopPage.set(pageNumber);
    this.activeView.set('shop');
    // fromNavigation=true means user clicked a nav link → push history entry so Back works
    this.syncUrlWithActiveFilters(pageNumber, fromNavigation || pageNumber !== this.shopPage());
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  private toRouteSlug(str: string): string {
    return toCatalogSlug(str);
  }

  // Category, Sub-Category & Brand Filter Actions (Syncs URL hierarchically: /brand/category/sub-category)
  selectCategory(cat: ProductCategory, subCat: string = 'all', brand: string = 'all') {
    this.activeCategory.set(cat || 'all');
    this.selectedSubCategory.set(subCat || 'all');
    this.selectedBrand.set(brand || 'all');
    this.shopPage.set(1);
    this.activeView.set('shop');
    this.syncUrlWithActiveFilters(1);
  }

  resolveAndApplyCategoryFromSlug(catSlug: string = 'all', subCatSlug: string = 'all', brandSlug: string = 'all') {
    let matchedCat: ProductCategory = 'all';
    let matchedSub: string = 'all';
    let matchedBrand: string = 'all';

    const normCat = (catSlug || '').toLowerCase().trim();
    const normSub = (subCatSlug || '').toLowerCase().trim();
    const normBrand = (brandSlug || '').toLowerCase().trim();

    if (normBrand && normBrand !== 'all' && normBrand !== 'shop') {
      const prods = this.products();
      const foundB = prods.find(p => p.brand && (this.toRouteSlug(p.brand) === normBrand || p.brand.toLowerCase() === normBrand));
      if (foundB && foundB.brand) {
        matchedBrand = foundB.brand;
      } else {
        matchedBrand = 'all';
      }
    }

    if (normCat && normCat !== 'all' && !normCat.startsWith('page-')) {
      const cats = this.categories();
      const foundC = cats.find(c => this.toRouteSlug(c.id) === normCat || this.toRouteSlug(c.name) === normCat || c.id.toLowerCase() === normCat);
      if (foundC) {
        matchedCat = foundC.id as ProductCategory;
      } else {
        matchedCat = 'all';
      }
    }

    if (normSub && normSub !== 'all') {
      const prods = this.products();
      const foundS = prods.find(p => p.subCategory && (this.toRouteSlug(p.subCategory) === normSub || p.subCategory.toLowerCase() === normSub));
      if (foundS && foundS.subCategory) {
        matchedSub = foundS.subCategory;
      } else {
        matchedSub = normSub;
      }
    }

    this.activeCategory.set(matchedCat);
    this.selectedSubCategory.set(matchedSub);
    this.selectedBrand.set(matchedBrand);
    this.activeView.set('shop');
  }

  selectSubCategory(subCat: string) {
    this.selectCategory(this.activeCategory(), subCat, this.selectedBrand());
  }

  selectBrand(brand: string) {
    this.selectCategory(this.activeCategory(), this.selectedSubCategory(), brand);
  }

  clearSubCategory() {
    this.selectCategory(this.activeCategory(), 'all', this.selectedBrand());
  }

  clearBrand() {
    this.selectCategory(this.activeCategory(), this.selectedSubCategory(), 'all');
  }

  resetFilters() {
    this.minPrice.set(0);
    this.maxPrice.set(this.catalogMaxPrice());
    this.searchQuery.set('');
    this.selectedLuxuryTier.set('all');
    this.sortBy.set('relevance');
    this.shopPage.set(1);
    this.selectCategory('all', 'all', 'all');
  }

  // Product Comparison Methods
  toggleCompare(product: Product) {
    const list = this.comparisonProducts();
    const index = list.findIndex(p => p.id === product.id);
    if (index > -1) {
      this.comparisonProducts.set(list.filter(p => p.id !== product.id));
      this.addNotification('Removed from Compare', `${product.name} removed from comparison.`);
    } else {
      if (list.length >= 2) {
        // Replace the second item with the newly selected product
        const updated = [list[0], product];
        this.comparisonProducts.set(updated);
        this.addNotification('Comparison Updated ⚖️', `Replaced second item with ${product.name}. Ready to compare.`);
      } else {
        const updated = [...list, product];
        this.comparisonProducts.set(updated);
        if (updated.length === 2) {
          this.addNotification('Ready to Compare ⚖️', `2 products selected. Click "Compare" to view side by side.`);
        } else {
          this.addNotification('Added to Compare', `${product.name} selected. Choose 1 more product.`);
        }
      }
    }
  }

  isInCompare(productId: string): boolean {
    return this.comparisonProducts().some(p => p.id === productId);
  }

  removeFromCompare(productId: string) {
    this.comparisonProducts.set(this.comparisonProducts().filter(p => p.id !== productId));
  }

  clearCompare() {
    this.comparisonProducts.set([]);
  }

  setCompareProduct(index: 0 | 1, product: Product) {
    const list = [...this.comparisonProducts()];
    if (list.length === 0) {
      list.push(product);
    } else if (index === 0) {
      list[0] = product;
    } else {
      if (list.length === 1) {
        list.push(product);
      } else {
        list[1] = product;
      }
    }
    this.comparisonProducts.set(list);
  }

  openComparisonModal(mode: ComparisonMode = 'uknow', anchorProduct?: Product) {
    this.comparisonMode.set(mode);
    if (anchorProduct) {
      if (!this.isInCompare(anchorProduct.id)) {
        this.setCompareProduct(0, anchorProduct);
      }
    }
    this.isComparisonOpen.set(true);
  }

  closeComparisonModal() {
    this.isComparisonOpen.set(false);
  }

  // Product Operations
  openProductModal(product?: Product, initialTab: 'identity' | 'pricing' | 'variants' | 'delivery' | 'banner' = 'identity') {
    this.editingProduct.set(product || null);
    this.productModalInitialTab.set(initialTab);
    this.isProductModalOpen.set(true);
  }

  closeProductModal() {
    this.isProductModalOpen.set(false);
    this.editingProduct.set(null);
  }

  async addProduct(
    newProduct: Partial<Product> & { name: string; price: number },
    media: ProductMediaFiles = {}
  ): Promise<boolean> {
    try {
      const payload = {
        ...newProduct,
        images: (newProduct.images || []).filter(isPersistableMediaUrl),
        videoUrl: isPersistableMediaUrl(newProduct.videoUrl) ? newProduct.videoUrl : undefined,
        variants: (newProduct.variants || []).map(variant => ({
          ...variant,
          image: isPersistableMediaUrl(variant.image) ? variant.image : undefined,
          images: (variant.images || []).filter(isPersistableMediaUrl),
          videoUrl: isPersistableMediaUrl(variant.videoUrl) ? variant.videoUrl : undefined
        }))
      };
      const response = await this.api.createProduct(payload as Partial<Product> & Pick<Product, 'name' | 'price' | 'sku' | 'category'>);
      this.replaceProduct(response.product);
      const productWithMedia = await this.uploadProductMedia(response.product.id, media);
      if (productWithMedia) this.replaceProduct(productWithMedia);

      if (newProduct.category && !this.baseCategories.some(category => category.id === newProduct.category) &&
          !this.customCategories().some(category => category.id === newProduct.category)) {
        this.customCategories.update(categories => [
          ...categories,
          { id: newProduct.category!, name: newProduct.category!, icon: '💎' }
        ]);
      }

      this.addNotification('Product Created', `${response.product.name} is now in the catalog.`);
      void this.refreshAdminProducts();
      void this.refreshStorefrontCatalog();
      return true;
    } catch (error) {
      this.addNotification('Product Save Failed', this.getProductApiError(error));
      return false;
    }
  }

  async updateProduct(
    idOrProduct: string | Product,
    changes?: Omit<Partial<Product>, 'expiresAt'> & {
      clearDiscount?: boolean;
      expiresAt?: string | null;
    },
    media: ProductMediaFiles = {},
    showSuccessNotification = true
  ): Promise<boolean> {
    const id = typeof idOrProduct === 'string' ? idOrProduct : idOrProduct.id;
    const updates = typeof idOrProduct === 'string' ? (changes || {}) : idOrProduct;
    try {
      const desiredVariants = 'variants' in updates ? updates.variants : undefined;
      const { variants: _variants, ...productUpdates } = updates as typeof updates & { variants?: ProductVariant[] };
      const payload = {
        ...productUpdates,
        ...(productUpdates.images && {
          images: productUpdates.images.filter(isPersistableMediaUrl)
        }),
        ...(productUpdates.videoUrl && {
          videoUrl: isPersistableMediaUrl(productUpdates.videoUrl) ? productUpdates.videoUrl : undefined
        })
      };
      const response = await this.api.updateProduct(id, payload);
      this.replaceProduct(response.product);
      if (Array.isArray(desiredVariants)) {
        await this.synchronizeProductVariants(id, response.product.variants || [], desiredVariants);
      }
      const productWithMedia = await this.uploadProductMedia(id, media);
      const persistedProduct = productWithMedia || (Array.isArray(desiredVariants)
        ? (await this.api.getProductById(id)).product
        : null);
      if (persistedProduct) this.replaceProduct(persistedProduct);
      if (showSuccessNotification) {
        this.addNotification('Product Updated', 'Product changes saved successfully.');
      }
      void this.refreshAdminProducts();
      void this.refreshStorefrontCatalog();
      return true;
    } catch (error) {
      this.addNotification('Product Update Failed', this.getProductApiError(error));
      return false;
    }
  }

  async deleteProduct(id: string): Promise<boolean> {
    try {
      await this.api.deleteProduct(id);
      this.products.update(products => products.filter(product => product.id !== id));
      this.adminProducts.update(products => products.filter(product => product.id !== id));
      this.adminBannerProducts.update(products => products.filter(product => product.id !== id));
      this.addNotification('Product Archived', 'Item moved to the archive and can be restored.');
      void this.refreshAdminProducts();
      void this.refreshStorefrontCatalog();
      return true;
    } catch (error) {
      this.addNotification('Product Archive Failed', this.getProductApiError(error));
      return false;
    }
  }

  async restoreProduct(id: string): Promise<boolean> {
    try {
      const response = await this.api.restoreProduct(id);
      this.replaceProduct(response.product);
      this.addNotification('Product Restored', 'Item is back in the active catalog.');
      void this.refreshAdminProducts();
      void this.refreshStorefrontCatalog();
      return true;
    } catch (error) {
      this.addNotification('Product Restore Failed', this.getProductApiError(error));
      return false;
    }
  }

  async purgeProduct(id: string): Promise<boolean> {
    try {
      await this.api.purgeProduct(id);
      this.adminProducts.update(products => products.filter(product => product.id !== id));
      this.adminBannerProducts.update(products => products.filter(product => product.id !== id));
      this.products.update(products => products.filter(product => product.id !== id));
      this.addNotification('Product Permanently Deleted', 'Archived item and its local media were removed.');
      void this.refreshAdminProducts();
      return true;
    } catch (error) {
      this.addNotification('Permanent Delete Failed', this.getProductApiError(error));
      return false;
    }
  }

  async toggleBannerFeatured(productId: string): Promise<boolean> {
    const product = this.products().find(item => item.id === productId);
    if (!product) return false;
    const next = !product.showOnBanner;
    const saved = await this.updateProduct(productId, { showOnBanner: next, featured: next });
    if (saved) {
      this.addNotification(
        next ? 'Featured on Banner ⭐' : 'Removed from Banner',
        `"${product.name}" is ${next ? 'now showcased on the homepage hero banner.' : 'removed from the homepage hero banner.'}`
      );
    }
    return saved;
  }

  setProductBannerImage(productId: string, bannerImage: string) {
    return this.updateProduct(productId, { bannerImage });
  }

  private async synchronizeProductVariants(
    productId: string,
    currentVariants: ProductVariant[],
    desiredVariants: ProductVariant[]
  ): Promise<void> {
    const desiredIds = new Set(desiredVariants.map(variant => variant.id));
    for (const variant of desiredVariants) {
      const images = (variant.images || []).filter(isPersistableMediaUrl);
      const payload = {
        ...variant,
        image: isPersistableMediaUrl(variant.image) ? variant.image : undefined,
        images,
        videoUrl: isPersistableMediaUrl(variant.videoUrl) ? variant.videoUrl : undefined
      };
      if (currentVariants.some(current => current.id === variant.id)) {
        await this.api.updateProductVariant(variant.id, payload);
      } else {
        await this.api.createProductVariant(productId, payload);
      }
    }
    for (const variant of currentVariants) {
      if (!desiredIds.has(variant.id)) await this.api.deleteProductVariant(variant.id);
    }
  }

  async addProductVariant(
    parentId: string,
    variantData: Partial<ProductVariant> & { name: string },
    imageFiles: File[] = []
  ): Promise<boolean> {
    const parent = this.products().find(p => p.id === parentId);
    if (!parent) return false;

    const variantId = `var-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const isFull = !!variantData.isFullVariant;
    const effectivePrice = variantData.price !== undefined && !isNaN(variantData.price) && variantData.price > 0 
      ? variantData.price 
      : parent.price;
    const effectiveCost = variantData.costPrice !== undefined && !isNaN(variantData.costPrice) 
      ? variantData.costPrice 
      : (parent.costPrice || Math.round(effectivePrice * 0.65));
    const effectiveStock = variantData.stock !== undefined && !isNaN(variantData.stock) ? variantData.stock : 10;
    // Empty SKU is sent as-is: the backend generates a globally unique one.
    const effectiveSku = variantData.sku?.trim() || '';
    const requestedVideoUrl = variantData.videoUrl?.trim();
    const videoUrl = isPersistableMediaUrl(requestedVideoUrl)
      ? requestedVideoUrl
      : (isFull || !isPersistableMediaUrl(parent.videoUrl) ? undefined : parent.videoUrl);
    
    // Dedicated images if full variant, or fallback to parent images
    const effectiveImages = (variantData.images && variantData.images.length > 0)
      ? variantData.images
      : (variantData.image?.trim() ? [variantData.image.trim()] : (parent.images || []));
    const persistedImages = effectiveImages.filter(image => !image.startsWith('blob:') && !image.startsWith('data:'));
    const primaryImage = persistedImages[0] || parent.images?.[0] || '';

    const newVariant: ProductVariant = {
      id: variantId,
      name: variantData.name.trim(),
      sku: effectiveSku,
      barcode: variantData.barcode?.trim(),
      variantType: variantData.variantType?.trim() || (isFull ? 'Edition' : 'Option'),
      variantCode: variantData.variantCode?.trim(),
      isActive: variantData.isActive !== false,
      isFullVariant: isFull,
      price: effectivePrice,
      costPrice: effectiveCost,
      originalPrice: variantData.originalPrice ?? parent.originalPrice ?? effectivePrice,
      discountType: variantData.discountType ?? parent.discountType ?? 'percentage',
      discountValue: variantData.discountValue ?? parent.discountValue ?? 0,
      stock: effectiveStock,
      color: variantData.color?.trim(),
      size: variantData.size?.trim(),
      image: primaryImage,
      images: persistedImages,
      videoUrl,
      subtitle: variantData.subtitle?.trim() || (isFull ? undefined : parent.subtitle),
      description: variantData.description?.trim() || (isFull ? undefined : parent.description),
      brand: variantData.brand?.trim() || parent.brand,
      luxuryTier: variantData.luxuryTier || parent.luxuryTier,
      deliveryDays: variantData.deliveryDays || parent.deliveryDays || 3,
      deliveryTimelineNote: variantData.deliveryTimelineNote?.trim() || parent.deliveryTimelineNote,
      advancePaymentRequired: variantData.advancePaymentRequired ?? parent.advancePaymentRequired,
      advancePaymentType: variantData.advancePaymentType ?? parent.advancePaymentType,
      advancePaymentAmount: variantData.advancePaymentAmount ?? parent.advancePaymentAmount,
      advancePaymentPercent: variantData.advancePaymentPercent ?? parent.advancePaymentPercent,
      advancePaymentValue: variantData.advancePaymentValue ?? parent.advancePaymentValue,
      cityRestrictionMode: variantData.cityRestrictionMode ?? parent.cityRestrictionMode,
      allowedCities: variantData.allowedCities ?? parent.allowedCities,
      standaloneInCatalog: variantData.standaloneInCatalog !== undefined ? variantData.standaloneInCatalog : isFull,
      badge: variantData.badge?.trim() || (isFull ? '⭐ Full Edition' : (variantData.name + ' Option')),
      expiresAt: variantData.expiresAt || parent.expiresAt
    };

    try {
      const response = await this.api.createProductVariant(parentId, newVariant);
      for (const file of imageFiles) {
        await this.api.uploadVariantImage(parentId, response.variantId, file);
      }
      const refreshed = await this.api.getProductById(parentId);
      this.replaceProduct(refreshed.product);
      this.addNotification('Variant Created', `Added ${isFull ? 'Full Edition' : 'Short Variant'} "${variantData.name}" to product.`);
      return true;
    } catch (error) {
      this.addNotification('Variant Creation Failed', this.getProductApiError(error));
      return false;
    }
  }

  async deleteProductVariant(parentId: string, variantId: string): Promise<boolean> {
    try {
      await this.api.deleteProductVariant(variantId);
      const refreshed = await this.api.getProductById(parentId);
      this.replaceProduct(refreshed.product);
      this.addNotification('Variant Deleted', 'Variant option removed from product.');
      return true;
    } catch (error) {
      this.addNotification('Variant Delete Failed', this.getProductApiError(error));
      return false;
    }
  }

  async updateProductVariant(
    parentId: string,
    variantId: string,
    patch: Partial<ProductVariant>,
    imageFiles: File[] = []
  ): Promise<boolean> {
    try {
      const payload = {
        ...patch,
        ...(patch.images && {
          images: patch.images.filter(isPersistableMediaUrl)
        }),
        ...(patch.image && {
          image: isPersistableMediaUrl(patch.image) ? patch.image : undefined
        }),
        ...(patch.videoUrl && {
          videoUrl: isPersistableMediaUrl(patch.videoUrl) ? patch.videoUrl : undefined
        })
      };
      await this.api.updateProductVariant(variantId, payload);
      for (const file of imageFiles) {
        await this.api.uploadVariantImage(parentId, variantId, file);
      }
      const refreshed = await this.api.getProductById(parentId);
      this.replaceProduct(refreshed.product);
      this.addNotification('Variant Updated', 'Variant details updated successfully.');
      return true;
    } catch (error) {
      this.addNotification('Variant Update Failed', this.getProductApiError(error));
      return false;
    }
  }

  restockAllLow() {
    this.products.set(
      this.products().map(p => p.stock <= 8 ? { ...p, stock: p.stock + 20 } : p)
    );
    this.addNotification('Restocked Catalog', 'All low-stock items replenished (+20 units).');
  }

  // Order Operations (Checkout processes only selected items)
  private isPlacingOrder = false;
  private checkoutAttemptKey: string | null = null;
  private checkoutAttemptSignature = '';

  private newCheckoutAttemptKey(): string {
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    return cryptoApi?.randomUUID
      ? cryptoApi.randomUUID()
      : `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  async placeOrder(input: {
    name?: string;
    phone?: string;
    email?: string;
    city?: string;
    address?: string;
    postalCode?: string;
    deliverySpeed?: 'standard' | 'urgent';
    paymentMethod?: 'cod' | 'bank_transfer';
    couponCode?: string;
    notes?: string;
    customer?: Partial<Order['customer']>;
    items?: CartItem[];
  }): Promise<Order | null> {
    if (this.isPlacingOrder) {
      console.warn('[Orders API] Order placement already in progress. Ignoring duplicate call.');
      return null;
    }
    this.isPlacingOrder = true;

    const directBuy = this.buyNowItem();
    const fromCart = !input.items && !directBuy;
    const itemsToOrder = input.items || (directBuy ? [directBuy] : (this.selectedCartItems().length > 0 ? this.selectedCartItems() : this.cart()));
    const customer = input.customer || {
      name: input.name || '',
      phone: input.phone || '',
      email: input.email,
      city: input.city || '',
      address: input.address || '',
      postalCode: input.postalCode
    };
    if (!itemsToOrder.length) {
      this.isPlacingOrder = false;
      this.addNotification('Order Not Placed', 'Select at least one product before placing an order.');
      return null;
    }

    try {
      const orderPayload = {
        items: itemsToOrder.map(item => (item.dealId
          ? { dealId: item.dealId, quantity: item.quantity }
          : {
              productId: item.product.parentProductId || item.product.id,
              variantId: item.selectedVariant?.id,
              quantity: item.quantity
            })),
        customer,
        paymentMethod: input.paymentMethod || 'cod',
        deliverySpeed: input.deliverySpeed || 'standard',
        couponCode: input.couponCode || this.activeCoupon() || undefined,
        notes: input.notes || ''
      };
      const attemptSignature = JSON.stringify(orderPayload);
      if (!this.checkoutAttemptKey || this.checkoutAttemptSignature !== attemptSignature) {
        this.checkoutAttemptKey = this.newCheckoutAttemptKey();
        this.checkoutAttemptSignature = attemptSignature;
      }
      const response = await this.api.createOrder(orderPayload, this.checkoutAttemptKey);
      if (!response?.success || !response.orderId || !response.pricing) {
        throw new Error(response?.message || 'The backend did not confirm the order.');
      }
      // This checkout attempt is committed; a later cart/order gets a fresh key.
      this.checkoutAttemptKey = null;
      this.checkoutAttemptSignature = '';

      const pricing = response.pricing;
      const newOrder: Order = {
        id: String(response.orderId),
        createdAt: new Date().toISOString(),
        items: itemsToOrder,
        customer: {
          name: customer.name || '',
          phone: customer.phone || '',
          email: customer.email || '',
          city: customer.city || '',
          address: customer.address || '',
          postalCode: customer.postalCode || ''
        },
        paymentMethod: response.paymentMethod || input.paymentMethod || 'cod',
        paymentStatus: response.paymentStatus || 'pending',
        orderStatus: 'placed',
        subtotal: Number(pricing.subtotal) || 0,
        shipping: Number(pricing.totalShipping ?? pricing.shippingFee) || 0,
        total: Number(pricing.total) || 0,
        advancePaymentDue: Number(pricing.advancePaymentDue) || 0,
        codRemainingDue: Number(pricing.codRemainingDue) || 0,
        advancePayments: Array.isArray(response.advancePayments) ? response.advancePayments : [],
        advanceStatus: Number(pricing.advancePaymentDue) > 0 ? 'awaiting_proof' : null,
        deliverySpeed: input.deliverySpeed || 'standard',
        urgentDeliveryFee: Number(pricing.urgentFee) || 0,
        trackingNumber: ''
      };

      this.orders.update(orders => [newOrder, ...orders.filter(order => order.id !== newOrder.id)]);
      if (response.guestAccessToken && typeof window !== 'undefined') {
        try {
          const stored = window.localStorage.getItem('uknow_guest_order_tokens');
          const refs = stored ? JSON.parse(stored) as Array<{ orderId: string; token: string }> : [];
          const nextRefs = [
            { orderId: newOrder.id, token: response.guestAccessToken },
            ...refs.filter(ref => ref.orderId !== newOrder.id)
          ];
          window.localStorage.setItem('uknow_guest_order_tokens', JSON.stringify(nextRefs));
        } catch (error) {
          console.error('[Orders API] Could not retain guest order access', error);
          this.addNotification('Order Tracking Warning', 'The order was placed, but this browser could not save its secure guest tracking token.');
        }
      }
      if (directBuy && !input.items) {
        this.buyNowItem.set(null);
      }
      if (fromCart) {
        await Promise.all(itemsToOrder.map(item =>
          item.backendCartItemId
            ? this.api.removeCartItem(item.backendCartItemId).catch(error => {
                console.error('[Cart API] Failed to remove ordered cart item', error);
                this.addNotification('Cart Sync Warning', this.getProductApiError(error));
              })
            : Promise.resolve()
        ));
        const orderedItems = new Set(itemsToOrder.map(item =>
          `${item.product.id}:${item.selectedVariant?.id || ''}`
        ));
        this.cart.update(items => items.filter(item =>
          !orderedItems.has(`${item.product.id}:${item.selectedVariant?.id || ''}`)
        ));
        this.activeCoupon.set(null);
        this.couponDiscountPercent.set(0);
        this.isCheckoutOpen.set(false);
        this.activeView.set('store');
      }
      if (this.currentUser()) {
        void this.loadCustomerOrders().catch(error => {
          console.error('[Orders API] Failed to refresh customer order history', error);
          this.addNotification('Order History Unavailable', this.getProductApiError(error));
        });
      } else if (response.guestAccessToken) {
        void this.loadGuestOrders();
      }
      void this.refreshStorefrontCatalog();
      return newOrder;
    } catch (error) {
      console.error('[Orders API] Failed to place order', error);
      this.addNotification('Order Placement Failed', this.getProductApiError(error));
      return null;
    } finally {
      this.isPlacingOrder = false;
    }
  }

  async updateOrderStatus(orderId: string, status: OrderStatus, courierPartner?: string, courierNote?: string): Promise<boolean> {
    let response: any;
    try {
      response = await this.api.updateOrderStatus(orderId, status, courierNote || '');
    } catch (error) {
      console.error('[Orders API] Failed to update order status', error);
      this.addNotification('Order Update Failed', this.getProductApiError(error));
      return false;
    }

    this.orders.update(orders => orders.map(order => order.id === orderId ? {
      ...order,
      orderStatus: status,
      // Delivering a COD order settles it server-side; reflect that immediately.
      paymentStatus: response.paymentStatus || order.paymentStatus,
      courierPartner: courierPartner || order.courierPartner,
      courierStatusNote: courierNote || order.courierStatusNote,
      deliveredAt: response.deliveredAt || (status === 'delivered' ? new Date().toISOString() : order.deliveredAt)
    } : order));

    if (status === 'shipped') {
      this.addNotification('Order Shipped', `Order #${orderId} was marked as shipped in the backend.`);
    } else {
      this.addNotification('Order Updated', `Order #${orderId} status set to ${status}.`);
    }

    try {
      // 'everything' keeps the just-delivered order in the set; the default 'all'
      // filter hides delivered orders and silently broke dashboard payment totals.
      const response = await this.api.getOrders({ status: 'everything', limit: 100 });
      const refreshed = (response.orders || []).map((order: any) => this.mapAdminOrder(order));
      const refreshedIds = new Set(refreshed.map((order: Order) => order.id));
      // Merge instead of replacing: an older order that was just delivered must
      // stay in the list/dashboard even though the first page only holds the
      // newest 25 orders.
      this.orders.update(current => [
        ...refreshed,
        ...current.filter(order => !refreshedIds.has(order.id))
      ]);
    } catch (error) {
      console.error('[Orders API] Status was saved, but refreshing the order list failed', error);
      this.addNotification('Order Saved', 'The status was saved. The order list could not be refreshed yet.');
    }
    return true;
  }

  async deleteOrder(orderId: string): Promise<boolean> {
    try {
      await this.api.deleteOrder(orderId);
      this.orders.update(orders => orders.filter(order => order.id !== orderId));
      this.addNotification('Order Deleted', `Order #${orderId} was permanently deleted and its stock restored.`);
      await Promise.all([
        this.refreshAdminOrders(),
        this.refreshAdminProducts(),
        this.api.getInventoryLevels().then(response => this.inventoryLevels.set(response.items || []))
      ]);
      return true;
    } catch (error) {
      console.error('[Orders API] Failed to permanently delete order', error);
      this.addNotification('Order Delete Failed', this.getProductApiError(error));
      return false;
    }
  }

  async refreshAdminOrders(query: { status?: string; page?: number; limit?: number; search?: string; city?: string } = {}): Promise<void> {
    if (this.currentUser()?.role !== 'admin') return;
    this.adminOrdersLoading.set(true);
    try {
      const response = await this.api.getOrders(query);
      this.orders.set((response.orders || []).map((order: any) => this.mapAdminOrder(order)));
      this.adminOrderPage.set({
        total: Number(response.total) || 0,
        page: Number(response.page) || 1,
        limit: Number(response.limit) || 25,
        pages: Number(response.pages) || 0,
        statusCounts: response.statusCounts || {}
      });
      this.adminOrdersLoadedAt = Date.now();
    } catch (error) {
      console.error('[Orders API] Failed to refresh admin orders', error);
    } finally {
      this.adminOrdersLoading.set(false);
    }
  }

  /** True while the admin dashboard data was loaded recently enough to reuse. */
  hasFreshAdminData(): boolean {
    return this.adminDataLoadedAt > 0 &&
      Date.now() - this.adminDataLoadedAt < StoreService.ADMIN_CACHE_MS;
  }

  /** True while the orders tab can reuse its last server page and counts. */
  hasFreshAdminOrders(): boolean {
    return this.adminOrdersLoadedAt > 0 &&
      Date.now() - this.adminOrdersLoadedAt < StoreService.ADMIN_CACHE_MS;
  }

  async refreshCustomerOrders(): Promise<void> {
    if (!this.currentUser()) return;
    try {
      await this.loadCustomerOrders();
    } catch (error) {
      console.error('[Orders API] Failed to refresh customer orders', error);
    }
  }

  // Applies a live status push from the backend; cancelled orders vanish from the customer view.
  applyRealtimeOrderStatus(orderId: string, status: OrderStatus, extra?: { courierPartner?: string; trackingNumber?: string; deliveredAt?: string; paymentStatus?: string }): void {
    const isCustomer = this.currentUser()?.role === 'customer' || !this.currentUser();
    this.orders.update(orders => {
      if (status === 'cancelled' && isCustomer) {
        return orders.filter(o => o.id !== orderId);
      }

      return orders.map(o => o.id === orderId ? {
        ...o,
        orderStatus: status,
        paymentStatus: (extra?.paymentStatus as Order['paymentStatus']) || o.paymentStatus,
        courierPartner: extra?.courierPartner ?? o.courierPartner,
        trackingNumber: extra?.trackingNumber ?? o.trackingNumber,
        deliveredAt: extra?.deliveredAt || (status === 'delivered' ? new Date().toISOString() : o.deliveredAt)
      } : o);
    });
  }

  applyRealtimeOrderDeleted(orderId: string): void {
    this.orders.update(orders => orders.filter(order => order.id !== orderId));
  }

  async updateOrderTracking(orderId: string, trackingNumber: string, courierPartner?: string, courierStatusNote?: string): Promise<boolean> {
    const order = this.orders().find(item => item.id === orderId);
    if (!order) return false;
    const nextTrackingNumber = trackingNumber.trim() || order.trackingNumber;
    const nextCourierPartner = courierPartner || order.courierPartner;
    this.orders.set(
      this.orders().map(o => {
        if (o.id === orderId) {
          return {
            ...o,
            trackingNumber: nextTrackingNumber,
            courierPartner: nextCourierPartner,
            courierStatusNote: courierStatusNote !== undefined ? courierStatusNote : o.courierStatusNote
          };
        }
        return o;
      })
    );
    if (!nextCourierPartner || !nextTrackingNumber) return true;
    try {
      const saved = await this.api.assignOrderCourier(orderId, nextCourierPartner, nextTrackingNumber, courierStatusNote || '');
      this.orders.update(orders => orders.map(current => current.id === orderId ? {
        ...current,
        orderStatus: saved.orderStatus || 'courier_assigned',
        trackingNumber: nextTrackingNumber,
        courierPartner: nextCourierPartner,
        courierStatusNote: courierStatusNote !== undefined ? courierStatusNote : current.courierStatusNote
      } : current));
    } catch (error) {
      this.orders.update(orders => orders.map(current => current.id === orderId ? {
        ...current,
        trackingNumber: order.trackingNumber,
        courierPartner: order.courierPartner,
        courierStatusNote: order.courierStatusNote
      } : current));
      console.error('[Orders API] Failed to save courier details', error);
      this.addNotification('Courier Update Failed', this.getProductApiError(error));
      return false;
    }

    this.addNotification('Courier Assigned', `Courier and tracking number for order #${orderId} were saved.`);
    try {
      const response = await this.api.getOrders();
      this.orders.set((response.orders || []).map((item: any) => this.mapAdminOrder(item)));
    } catch (error) {
      console.error('[Orders API] Courier assignment was saved, but refreshing the order list failed', error);
      this.addNotification('Courier Assignment Saved', 'The courier details were saved. The order list could not be refreshed yet.');
    }
    return true;
  }

  // Customer Cancellation eligibility check (36 hours / 1.5 days allowed as requested)
  canCustomerCancelOrder(order: Order): { cancellable: boolean; reason?: string; hoursRemaining?: number } {
    if (order.orderStatus === 'delivered') {
      return { cancellable: false, reason: 'This order has already been successfully delivered to your address.' };
    }
    if (order.orderStatus === 'cancelled') {
      return { cancellable: false, reason: 'This order is already cancelled.' };
    }
    if (order.orderStatus === 'shipped') {
      return { cancellable: false, reason: 'This consignment has already been handed over to courier and is in transit.' };
    }

    // 1.5 days = 36 hours maximum cancellation window
    const orderCreatedAt = new Date(order.createdAt).getTime();
    const now = Date.now();
    const hoursElapsed = (now - orderCreatedAt) / (1000 * 60 * 60);
    const maxCancellationHours = 36;

    if (hoursElapsed > maxCancellationHours) {
      return {
        cancellable: false,
        reason: 'Cancellation window expired. Orders can only be cancelled within 1.5 days (36 hours) of placement.'
      };
    }

    const hoursRemaining = Math.max(0, Math.round(maxCancellationHours - hoursElapsed));
    return { cancellable: true, hoursRemaining };
  }

  // Customer Order Cancellation Action with inventory restocking
  async cancelCustomerOrder(orderId: string, reason?: string): Promise<boolean> {
    const order = this.orders().find(o => o.id === orderId);
    if (!order) {
      this.addNotification('Order Not Found', `No record found for order #${orderId}.`);
      return false;
    }

    const check = this.canCustomerCancelOrder(order);
    if (!check.cancellable) {
      this.addNotification('Cancellation Not Allowed', check.reason || 'This order cannot be cancelled.');
      return false;
    }

    const userNote = reason || 'Customer requested self-cancellation within 1.5-day window';
    const guestRef = this.getGuestOrderToken(orderId);
    try {
      const cancellation = await this.api.cancelCustomerOrder(orderId, userNote, guestRef?.token);
      if (!cancellation?.success || cancellation.orderStatus !== 'cancelled') {
        throw new Error(cancellation?.message || 'The backend did not confirm the order cancellation.');
      }
      this.orders.update(allOrders => allOrders.filter(item => item.id !== orderId));
      if (this.currentUser()?.role === 'customer') {
        try {
          await this.loadCustomerOrders();
        } catch (error) {
          console.error('[Orders API] Could not refresh customer orders after cancellation', error);
          this.addNotification('Order History Sync Warning', 'The order was cancelled, but the latest order history could not be refreshed.');
        }
      }
    } catch (error) {
      console.error('[Orders API] Customer cancellation failed', error);
      this.addNotification('Order Cancellation Failed', this.getProductApiError(error));
      return false;
    }

    this.addNotification(
      'Order Cancelled & Removed ❌',
      `Order #${orderId} was cancelled and its stock was restored by the backend.`
    );
    return true;
  }

  getGuestOrderToken(orderId: string): { orderId: string; token: string } | undefined {
    if (typeof window === 'undefined') return undefined;
    try {
      const stored = window.localStorage.getItem('uknow_guest_order_tokens');
      if (!stored) return undefined;
      const refs = JSON.parse(stored) as Array<{ orderId: string; token: string }>;
      return refs.find(ref => ref.orderId === orderId);
    } catch (error) {
      console.error('[Orders API] Could not read guest order credentials', error);
      return undefined;
    }
  }

  private sessionRestore: Promise<void> = Promise.resolve();

  constructor() {
    this.sessionRestore = this.restoreSession();
    void this.loadStorefrontCatalog().then(() => this.loadGuestOrders());
    void this.loadCatalogFacets();
    void this.loadStorefrontSettings();
    void this.loadStorefrontBanners();

    // Keep delivery fees in lockstep with the admin's live store settings.
    effect(() => {
      const live = this.settingsService.settings();
      const standard = Number(live.standardShippingFee);
      this.standardDeliveryFee.set(Number.isFinite(standard) && standard > 0 ? standard : 350);
      const urgent = Number(live.urgentShippingFee);
      if (Number.isFinite(urgent) && urgent >= 0) this.urgentDeliveryFee.set(urgent);
    });
    void this.loadCatalogMetadata().catch(error => {
      console.error('[Catalog API] Failed to load categories and brands', error);
      this.addNotification('Catalog Metadata Unavailable', this.getProductApiError(error));
    });
    void this.loadBlacklistedCities().catch(error => {
      console.error('[Fraud API] Failed to load the city blacklist', error);
      this.addNotification('Fraud Data Unavailable', this.getProductApiError(error));
    });
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('atelier_current_user');
        localStorage.removeItem('uknow_users_db');
        localStorage.removeItem('uknow_promo_cards');
        localStorage.removeItem('uknow_hero_banners');
        localStorage.removeItem('uknow_trust_indicators');
        localStorage.removeItem('uknow_carousel_settings');
        const savedTheme = localStorage.getItem('atelier_theme') as 'light' | 'dark' | null;
        if (savedTheme === 'dark' || savedTheme === 'light') {
          this.setTheme(savedTheme);
        } else {
          this.setTheme('light');
        }

        try {
          const savedUrgentFee = localStorage.getItem('uknow_urgent_fee');
          if (savedUrgentFee) {
            const feeNum = Number(savedUrgentFee);
            if (!isNaN(feeNum) && feeNum >= 0) {
              this.urgentDeliveryFee.set(feeNum);
            }
          }
        } catch (e) {}

        (window as any).cancelCustomerOrder = (orderId: string, reason?: string) => this.cancelCustomerOrder(orderId, reason);
        const query = new URLSearchParams(window.location.search);
        if (query.get('emailVerified') === '1') {
          query.delete('emailVerified');
          const suffix = query.toString();
          window.history.replaceState({}, '', `${window.location.pathname}${suffix ? `?${suffix}` : ''}${window.location.hash}`);
          this.addNotification('Email Verified', 'Your account is verified. You can now sign in.');
        }
      } catch {}
    }
  }

  private async restoreSession() {
    try {
      if (this.api.token()) {
        const response = await this.api.getMe();
        if (response.success && response.user) {
          this.currentUser.set({
            id: response.user.id,
            name: response.user.name,
            email: response.user.email,
            avatar: response.user.avatar || response.user.profileImage || '',
            provider: (response.user.signupMethod === 'google' || response.user.signupMethod === 'facebook')
              ? response.user.signupMethod
              : 'email',
            role: response.user.role,
            token: this.api.token(),
            phone: response.user.phone,
            city: response.user.city,
            address: response.user.address,
            bankName: response.user.bankName,
            bankAccountTitle: response.user.bankAccountTitle,
            bankAccountNumber: response.user.bankAccountNumber
          });
          await this.loadNotifications();
          await this.loadCustomerData();
        }
      }
    } catch (error: any) {
      if (error?.status === 401 || error?.status === 403) this.api.setToken(null);
    } finally {
      this.sessionReady.set(true);
    }
  }

  /** Server-paginated Admin Products table; never downloads the full catalog. */
  async loadAdminProducts(query: ProductListQuery = {}): Promise<boolean> {
    const generation = ++this.adminProductLoadGeneration;
    const normalized: ProductListQuery = {
      ...query,
      page: query.page ?? this.adminProductQuery.page ?? 1,
      limit: query.limit ?? this.adminProductQuery.limit ?? this.adminProductPage().limit ?? 20
    };
    this.adminProductQuery = normalized;
    this.adminProductsLoading.set(true);
    try {
      const response = await this.api.getProducts(normalized);
      if (generation !== this.adminProductLoadGeneration) return false;
      const rows = response.products || [];
      const currentPage = Number(response.page) || 1;
      const totalPages = Number(response.pages) || 0;
      // Archiving the last row on the final page otherwise leaves the table on
      // an empty page while matching products still exist on the previous one.
      if (rows.length === 0 && currentPage > 1 && totalPages > 0) {
        return this.loadAdminProducts({ ...normalized, page: totalPages });
      }
      this.adminProducts.set(rows);
      this.adminProductPage.set({
        total: Number(response.total) || 0,
        page: currentPage,
        limit: Number(response.limit) || normalized.limit || 20,
        pages: totalPages
      });
      if (response.summary) this.adminProductSummary.set(response.summary);
      if (response.filterOptions) this.adminProductFilterOptions.set(response.filterOptions);
      return true;
    } catch (error) {
      if (generation === this.adminProductLoadGeneration) {
        this.addNotification('Products Unavailable', this.getProductApiError(error));
      }
      return false;
    } finally {
      if (generation === this.adminProductLoadGeneration) {
        this.adminProductsLoading.set(false);
      }
    }
  }

  async loadAdminBannerProducts(): Promise<void> {
    try {
      const response = await this.api.getProducts({ showOnBanner: true, limit: 24 });
      this.adminBannerProducts.set(response.products || []);
    } catch (error) {
      console.error('[Catalog API] Admin banner products could not be loaded', error);
    }
  }

  async refreshAdminProducts(): Promise<void> {
    await Promise.all([
      this.loadAdminProducts(this.adminProductQuery),
      this.loadAdminBannerProducts()
    ]);
  }

  /**
   * Some admin tools (variants, discounts, banners, broadcasts) still need the
   * whole catalog for selects. They load it on first visit instead of during
   * every admin login.
   */
  async ensureAdminCatalog(): Promise<void> {
    if (this.products().length > 0) return;
    if (this.adminCatalogRequest) return this.adminCatalogRequest;
    this.adminCatalogRequest = this.loadProducts().then(() => undefined);
    try {
      await this.adminCatalogRequest;
    } finally {
      this.adminCatalogRequest = null;
    }
  }

  private adminCatalogRequest: Promise<void> | null = null;

  async loadProducts(): Promise<boolean> {
    this.productsLoading.set(true);
    this.productsLoadError.set(null);
    try {
      const loadedProducts: Product[] = [];
      let total = Number.POSITIVE_INFINITY;
      let page = 1;
      const limit = 100;

      while (loadedProducts.length < total) {
        const response = await this.api.getProducts({ page, limit });
        if (!response.success) {
          throw new Error('The product catalog could not be loaded from the backend.');
        }
        loadedProducts.push(...response.products);
        total = response.total;
        if (response.products.length === 0 || loadedProducts.length >= total) break;
        page++;
      }

      this.registerProducts(loadedProducts);
      this.products.set(loadedProducts);
      return true;
    } catch (error) {
      const message = this.getProductApiError(error);
      this.productsLoadError.set(message);
      this.addNotification('Product Catalog Unavailable', message);
      return false;
    } finally {
      this.productsLoading.set(false);
    }
  }

  private loadInitialLayoutCounts(): StorefrontLayoutCounts | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = window.localStorage.getItem(StoreService.LAYOUT_COUNTS_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StorefrontLayoutCounts>;
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        shopTotal: Math.max(0, Number(parsed.shopTotal) || 0),
        homeCount: Math.max(0, Math.min(24, Number(parsed.homeCount) || 0)),
        carouselCount: Math.max(0, Math.min(9, Number(parsed.carouselCount) || 0)),
        bannerProductCount: Math.max(0, Number(parsed.bannerProductCount) || 0),
        heroBannerCount: Math.max(0, Number(parsed.heroBannerCount) || 0),
        promoCardCount: Math.max(0, Number(parsed.promoCardCount) || 0),
        trustCount: Math.max(0, Number(parsed.trustCount) || 0)
      };
    } catch {
      return null;
    }
  }

  private updateLayoutCounts(patch: Partial<StorefrontLayoutCounts>): void {
    const prev = this.layoutCounts() || {
      shopTotal: 0,
      homeCount: 0,
      carouselCount: 0,
      bannerProductCount: 0,
      heroBannerCount: 0,
      promoCardCount: 0,
      trustCount: 0
    };
    const next: StorefrontLayoutCounts = {
      shopTotal: patch.shopTotal !== undefined ? Math.max(0, Number(patch.shopTotal) || 0) : prev.shopTotal,
      homeCount: patch.homeCount !== undefined ? Math.max(0, Math.min(24, Number(patch.homeCount) || 0)) : prev.homeCount,
      carouselCount: patch.carouselCount !== undefined ? Math.max(0, Math.min(9, Number(patch.carouselCount) || 0)) : prev.carouselCount,
      bannerProductCount: patch.bannerProductCount !== undefined ? Math.max(0, Number(patch.bannerProductCount) || 0) : prev.bannerProductCount,
      heroBannerCount: patch.heroBannerCount !== undefined ? Math.max(0, Number(patch.heroBannerCount) || 0) : prev.heroBannerCount,
      promoCardCount: patch.promoCardCount !== undefined ? Math.max(0, Number(patch.promoCardCount) || 0) : prev.promoCardCount,
      trustCount: patch.trustCount !== undefined ? Math.max(0, Number(patch.trustCount) || 0) : prev.trustCount
    };
    this.layoutCounts.set(next);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(StoreService.LAYOUT_COUNTS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
    }
  }

  private syncBannerLayoutCounts(productsLoaded = !this.productsLoading()): void {
    const banners = this.heroBanners().filter(b => b.active);
    const activeHeroCount = banners.filter(b => {
      if (b.image) return true;
      if (b.linkType === 'product' && b.targetProductId) {
        const linked = this.products().find(p => p.id === b.targetProductId);
        return !!(linked?.bannerImage || linked?.images?.[0]);
      }
      return false;
    }).length;
    const activePromoCount = this.promoCards().filter(c => c.active && !!c.image).length;
    const activeTrustCount = this.trustIndicators().filter(t => t.active).length;

    const patch: Partial<StorefrontLayoutCounts> = {
      heroBannerCount: activeHeroCount || banners.length,
      promoCardCount: activePromoCount,
      trustCount: activeTrustCount
    };

    if (productsLoaded) {
      const bannerProductIds = new Set(
        banners
          .filter(banner => banner.linkType === 'product' && banner.targetProductId)
          .map(banner => banner.targetProductId)
      );
      patch.bannerProductCount = this.products()
        .filter(product => product.showOnBanner && !bannerProductIds.has(product.id))
        .filter(product => !!(product.bannerDesktopImage || product.bannerImage || product.images[0]))
        .length;
    }

    this.updateLayoutCounts(patch);
  }

  /**
   * First-paint storefront payload: only 12 shop products plus the curated
   * homepage showcase and carousel selection. Each section reveals as soon as
   * its own API responds rather than blocking on the slowest query.
   */
  async loadStorefrontCatalog(): Promise<boolean> {
    this.productsLoading.set(true);
    this.homeProductsLoading.set(true);
    this.carouselProductsLoading.set(true);
    this.productsLoadError.set(null);
    try {
      const firstPagePromise = this.api.getProducts({ page: 1, limit: this.shopPageSize }).then(firstPage => {
        if (!firstPage.success) {
          throw new Error('The product catalog could not be loaded from the backend.');
        }
        this.registerProducts(firstPage.products);
        this.products.set(firstPage.products);
        this.shopProducts.set(firstPage.products);
        const total = Number(firstPage.total) || firstPage.products.length;
        this.shopTotal.set(total);
        this.shopPage.set(1);
        this.updateLayoutCounts({ shopTotal: total });
        return firstPage;
      });

      const homePagePromise = this.api.getProducts({ showOnHome: true, limit: 24 }).then(homePage => {
        const home = (homePage.products || []).filter(product => !this.isProductExpired(product));
        this.registerProducts(home);
        this.homeProducts.set(home);
        this.updateLayoutCounts({ homeCount: home.length });
        return homePage;
      }).finally(() => {
        this.homeProductsLoading.set(false);
      });

      const carouselPagePromise = this.api.getProducts({ carousel: true, limit: 9 }).then(carouselPage => {
        const carousel = (carouselPage.products || []).filter(product => !this.isProductExpired(product));
        // Only admin-curated products appear in the carousel; no automatic fallback.
        const limited = carousel.slice(0, 9);
        this.registerProducts(limited);
        this.carouselProducts.set(limited);
        this.updateLayoutCounts({ carouselCount: limited.length });
        return carouselPage;
      }).finally(() => {
        this.carouselProductsLoading.set(false);
      });

      await Promise.all([firstPagePromise, homePagePromise, carouselPagePromise]);
      if (!this.bannersLoading()) {
        this.syncBannerLayoutCounts(true);
      }
      return true;
    } catch (error) {
      const message = this.getProductApiError(error);
      this.productsLoadError.set(message);
      this.addNotification('Product Catalog Unavailable', message);
      return false;
    } finally {
      this.productsLoading.set(false);
      this.homeProductsLoading.set(false);
      this.carouselProductsLoading.set(false);
    }
  }

  private registerProducts(products: Product[]): void {
    for (const product of products || []) {
      if (product?.id) this.productCatalogMap.set(product.id, product);
    }
  }

  private cacheShopPage(key: string, products: Product[], total: number): void {
    this.shopPageCache.set(key, { products, total, cachedAt: Date.now() });
    while (this.shopPageCache.size > 30) {
      const oldest = this.shopPageCache.keys().next().value;
      if (oldest === undefined) break;
      this.shopPageCache.delete(oldest);
    }
  }

  /** Adds a product fetched anywhere (e.g. landing page) to the shared catalog map. */
  cacheProduct(product: Product): void {
    if (!product?.id) return;
    this.productCatalogMap.set(product.id, product);
    const exists = this.products().some(item => item.id === product.id);
    if (!exists) this.products.set([product, ...this.products()]);
  }

  /** Looks up a previously loaded product by id, slug or extracted route id. */
  getCachedProduct(identifier: string): Product | null {
    const clean = (identifier || '').trim();
    if (!clean) return null;
    const extracted = extractIdFromProductSlug(clean) || clean;
    const direct = this.productCatalogMap.get(clean) || this.productCatalogMap.get(extracted);
    if (direct) return direct;
    for (const product of this.productCatalogMap.values()) {
      if (product.urlSlug === clean || createProductSlug(product) === clean) return product;
    }
    return null;
  }

  /** Drops StoreService-level catalog caches so the next visit reads fresh data. */
  invalidateStoreCaches(resource: string = 'all'): void {
    const scope = (resource || 'all').toLowerCase();
    const touchesProducts = ['all', 'products', 'inventory', 'categories', 'brands', 'orders', 'discounts', 'reviews'].includes(scope);
    if (touchesProducts) {
      this.shopPageCache.clear();
      this.searchCache.clear();
      this.productCatalogMap.clear();
    }
    if (scope === 'all' || scope === 'reviews' || scope === 'products') {
      this.reviewsLoadedAt.clear();
    }
  }

  /** Loads an additional shop page (12 products) using every active filter. */
  async loadShopPage(page: number = this.shopPage()): Promise<boolean> {
    const generation = ++this.shopLoadGeneration;
    this.shopLoading.set(true);
    const query: ProductListQuery = { page, limit: this.shopPageSize };
    const category = this.activeCategory();
    if (category && category !== 'all') query.category = category;
    if (this.selectedSubCategory() !== 'all') query.subCategory = this.selectedSubCategory();
    if (this.selectedBrand() !== 'all') query.brand = this.selectedBrand();
    if (this.selectedLuxuryTier() !== 'all') query.tier = this.selectedLuxuryTier();
    if (this.searchQuery().trim()) query.search = this.searchQuery().trim();
    if (this.minPrice() > 0) query.minPrice = this.minPrice();
    const catalogMax = this.catalogMaxPrice();
    if (this.maxPrice() > 0 && this.maxPrice() < catalogMax) query.maxPrice = this.maxPrice();
    if (this.sortBy() !== 'relevance') query.sortBy = this.sortBy();

    const cacheKey = JSON.stringify(query);
    const cached = this.shopPageCache.get(cacheKey);
    if (cached) {
      this.shopProducts.set(cached.products);
      this.shopTotal.set(cached.total);
      this.shopPage.set(page);
      this.shopLoading.set(false);
      return true;
    }

    try {
      const response = await this.api.getProducts(query);
      if (generation !== this.shopLoadGeneration) return false;
      if (!response.success) throw new Error('The shop page could not be loaded from the backend.');
      const products = response.products || [];
      const total = Number(response.total) || 0;
      this.registerProducts(products);
      this.shopProducts.set(products);
      this.shopTotal.set(total);
      this.shopPage.set(page);
      this.cacheShopPage(cacheKey, products, total);
      return true;
    } catch (error) {
      if (generation === this.shopLoadGeneration) {
        this.addNotification('Shop Page Unavailable', this.getProductApiError(error));
      }
      return false;
    } finally {
      if (generation === this.shopLoadGeneration) this.shopLoading.set(false);
    }
  }

  async loadHomeContent(): Promise<void> {
    try {
      const response = await this.api.getProducts({ showOnHome: true, limit: 24 });
      const home = (response.products || []).filter(product => !this.isProductExpired(product));
      this.registerProducts(home);
      this.homeProducts.set(home);
      this.updateLayoutCounts({ homeCount: home.length });
    } catch (error) {
      console.error('[Catalog API] Homepage showcase refresh failed', error);
    }
  }

  async loadCarouselContent(): Promise<void> {
    try {
      const response = await this.api.getProducts({ carousel: true, limit: 9 });
      const carousel = (response.products || []).filter(product => !this.isProductExpired(product));
      const limited = carousel.slice(0, 9);
      this.registerProducts(limited);
      this.carouselProducts.set(limited);
      this.updateLayoutCounts({ carouselCount: limited.length });
    } catch (error) {
      console.error('[Catalog API] Carousel refresh failed', error);
    }
  }

  /** Catalog counters for the mega-menu and category chips (no product payload). */
  async loadCatalogFacets(): Promise<void> {
    try {
      const response = await this.api.getCatalogFacets();
      this.catalogFacets.set({
        categories: response.categories || [],
        brands: response.brands || [],
        brandCategories: response.brandCategories || []
      });
      if (response.storefrontCounts) {
        const sc = response.storefrontCounts;
        this.updateLayoutCounts({
          shopTotal: sc.shopTotal,
          homeCount: this.homeProductsLoading() ? sc.homeCount : this.homeProducts().length,
          carouselCount: this.carouselProductsLoading() ? sc.carouselCount : this.carouselProducts().length,
          bannerProductCount: sc.bannerProductCount,
          heroBannerCount: this.bannersLoading() ? sc.heroBannerCount : this.layoutCounts()?.heroBannerCount ?? sc.heroBannerCount,
          promoCardCount: this.bannersLoading() ? sc.promoCardCount : this.promoCards().filter(c => c.active && !!c.image).length,
          trustCount: this.bannersLoading() ? sc.trustCount : this.trustIndicators().filter(t => t.active).length
        });
      }
    } catch (error) {
      console.error('[Catalog API] Facet counters could not be loaded', error);
    }
  }

  /** Refreshes the visible storefront data after an admin change or order. */
  async refreshStorefrontCatalog(): Promise<void> {
    this.invalidateStoreCaches('all');
    await Promise.all([
      this.loadShopPage(this.shopPage()),
      this.loadHomeContent(),
      this.loadCarouselContent(),
      this.loadCatalogFacets()
    ]);
  }

  /** Server-side search used by the dedicated results page (no full catalog download). */
  async loadSearchProducts(searchTerm: string): Promise<void> {
    const query = (searchTerm || '').trim();
    if (!query) {
      this.searchProducts.set([]);
      this.searchProductsLoading.set(false);
      return;
    }
    const normalizedKey = query.toLowerCase().replace(/\s+/g, ' ');
    const cached = this.searchCache.get(normalizedKey);
    if (cached) {
      this.searchProducts.set(cached.products);
      this.searchProductsLoading.set(false);
      return;
    }
    this.searchProductsLoading.set(true);
    try {
      const response = await this.api.getProducts({ search: query, limit: 48 });
      const results = (response.products || []).filter(product => !this.isProductExpired(product));
      this.registerProducts(results);
      this.searchProducts.set(results);
      this.searchCache.set(normalizedKey, { products: results, cachedAt: Date.now() });
      if (this.searchCache.size > 30) {
        const oldest = this.searchCache.keys().next().value;
        if (oldest !== undefined) this.searchCache.delete(oldest);
      }
    } catch (error) {
      console.error('[Catalog API] Search request failed', error);
      this.searchProducts.set([]);
    } finally {
      this.searchProductsLoading.set(false);
    }
  }

  /** Storefront delivery rates always come from live store settings. */
  async loadStorefrontSettings(): Promise<void> {
    try {
      await this.settingsService.loadLiveSettings();
    } catch (error) {
      console.error('[Settings API] Live store settings could not be loaded', error);
    }
  }

  // ==========================================
  // ADVANCE PAYMENT POLICIES (ADMIN / VENDOR)
  // ==========================================

  async loadPaymentPolicies(): Promise<boolean> {
    this.paymentPoliciesLoading.set(true);
    try {
      const response = await this.api.getPaymentPolicies();
      this.paymentPolicies.set({
        globalPolicy: response.globalPolicy || null,
        cityPolicies: response.cityPolicies || []
      });
      return true;
    } catch (error) {
      this.addNotification('Payment Policies Unavailable', this.getProductApiError(error));
      return false;
    } finally {
      this.paymentPoliciesLoading.set(false);
    }
  }

  async saveGlobalPaymentPolicy(payload: Partial<AdvancePaymentPolicy>): Promise<boolean> {
    try {
      const response = await this.api.updateGlobalPaymentPolicy(payload);
      this.paymentPolicies.update(current => ({ ...current, globalPolicy: response.globalPolicy }));
      this.addNotification('Global Advance Policy Saved', 'Your products now follow the saved advance-payment rule.');
      return true;
    } catch (error) {
      this.addNotification('Payment Policy Save Failed', this.getProductApiError(error));
      return false;
    }
  }

  async saveCityPaymentPolicy(payload: Partial<CityAdvancePaymentPolicy>): Promise<boolean> {
    try {
      const response = await this.api.saveCityPaymentPolicy(payload);
      this.paymentPolicies.update(current => {
        const others = current.cityPolicies.filter(city => city.id !== response.cityPolicy.id);
        return { ...current, cityPolicies: [...others, response.cityPolicy].sort((a, b) => a.cityName.localeCompare(b.cityName)) };
      });
      this.addNotification('City Advance Rule Saved', `${response.cityPolicy.cityName} orders now follow the saved advance rule.`);
      return true;
    } catch (error) {
      this.addNotification('City Policy Save Failed', this.getProductApiError(error));
      return false;
    }
  }

  async deleteCityPaymentPolicy(id: string): Promise<boolean> {
    try {
      await this.api.deleteCityPaymentPolicy(id);
      this.paymentPolicies.update(current => ({
        ...current,
        cityPolicies: current.cityPolicies.filter(city => city.id !== id)
      }));
      this.addNotification('City Advance Rule Removed', 'Orders from this city no longer use the city-specific rule.');
      return true;
    } catch (error) {
      this.addNotification('City Policy Delete Failed', this.getProductApiError(error));
      return false;
    }
  }

  private getProductApiError(error: unknown): string {
    if (error && typeof error === 'object') {
      const responseMessage = (error as { error?: { message?: unknown } }).error?.message;
      if (typeof responseMessage === 'string' && responseMessage.trim()) return responseMessage;
      const message = (error as { message?: unknown }).message;
      if (typeof message === 'string' && message.trim()) return message;
    }
    return 'The product request failed. Check the backend connection and try again.';
  }

  private async uploadProductMedia(productId: string, media: ProductMediaFiles): Promise<Product | null> {
    for (const image of media.images || []) {
      await this.api.uploadImage('products', productId, 'image', image);
    }
    for (const variant of ['desktop', 'tablet', 'mobile'] as const) {
      const file = media.banners?.[variant];
      if (file) await this.api.uploadImage('products', productId, variant, file);
    }
    for (const [variantId, files] of Object.entries(media.variantImages || {})) {
      for (const file of files) {
        await this.api.uploadVariantImage(productId, variantId, file);
      }
    }
    if (!(media.images?.length || Object.values(media.banners || {}).some(Boolean) ||
          Object.values(media.variantImages || {}).some(files => files.length > 0))) return null;
    const response = await this.api.getProductById(productId);
    return response.product;
  }

  private replaceProduct(product: Product): void {
    if (product?.id) this.productCatalogMap.set(product.id, product);
    const upsert = (products: Product[]): Product[] => {
      const exists = products.some(item => item.id === product.id);
      return exists
        ? products.map(item => item.id === product.id ? product : item)
        : [product, ...products];
    };
    this.products.update(upsert);
    this.adminProducts.update(upsert);
    this.adminBannerProducts.update(products => product.showOnBanner
      ? upsert(products)
      : products.filter(item => item.id !== product.id));
  }

  waitForSessionRestore(): Promise<void> {
    return this.sessionRestore;
  }

  /**
   * Re-fetches the API data that backs the active admin tab so the screen
   * updates in place. Nothing here reloads the browser page.
   */
  async refreshAdminTab(tab: AdminTab = this.adminTab()): Promise<void> {
    if (this.adminRefreshing()) return;
    this.adminRefreshing.set(true);
    // Drop the short-lived GET cache first, otherwise a "refresh" could be
    // answered from memory and show the same stale rows as before.
    this.httpCache.clear();
    const jobs: Array<Promise<unknown>> = [this.loadAdminData({ force: true })];
    switch (tab) {
      case 'deals':
        jobs.push(this.loadProducts(), this.loadAdminDeals());
        break;
      case 'products':
      case 'inventory':
      case 'variants':
        jobs.push(this.refreshAdminProducts());
        break;
      case 'orders':
        jobs.push(this.refreshAdminOrders());
        break;
      case 'banners_promo':
        jobs.push(this.loadBannerManagement());
        break;
      case 'expense_calculator':
        jobs.push(this.expenseService.refreshAll());
        break;
      case 'tax':
        jobs.push(this.taxService.loadSlabs());
        break;
      case 'ads_manager':
        jobs.push(this.adsService.loadStorefrontAds());
        break;
      default:
        break;
    }
    try {
      await Promise.allSettled(jobs);
    } finally {
      this.adminRefreshing.set(false);
    }
  }

  async loadAdminData(options: { force?: boolean } = {}): Promise<void> {
    await this.waitForSessionRestore();
    if (this.currentUser()?.role !== 'admin') {
      throw new Error('Admin data can only be loaded for an authenticated administrator.');
    }

    // Returning from Orders to Dashboard must be instant: reuse the data the
    // store already holds instead of re-hitting every admin endpoint.
    if (!options.force && this.hasFreshAdminData()) return;
    // A forced refresh means server data changed elsewhere; let the Orders tab
    // fetch its own paged view/counts again instead of reusing old counts.
    if (options.force) this.adminOrdersLoadedAt = 0;
    if (this.adminDataRequest) return this.adminDataRequest;

    this.adminDataRequest = this.performAdminLoad();
    try {
      await this.adminDataRequest;
      this.adminDataLoadedAt = Date.now();
    } finally {
      this.adminDataRequest = null;
    }
  }

  private async performAdminLoad(): Promise<void> {
    this.adminDataLoading.set(true);
    this.adminOrdersLoading.set(true);
    this.adminAnalyticsLoading.set(true);
    this.adminInventoryLoading.set(true);
    // Every section starts immediately; a slow catalog download no longer
    // blocks the orders or analytics loaders.
    const tasks: Array<[string, () => Promise<void>]> = [
      ['Orders', async () => {
        try {
          const response = await this.api.getOrders({ status: 'everything', limit: 100 });
          this.orders.set((response.orders || []).map((order: any) => this.mapAdminOrder(order)));
        } finally {
          this.adminOrdersLoading.set(false);
        }
      }],
      ['Inventory', async () => {
        try {
          const response = await this.api.getInventoryLevels();
          this.inventoryLevels.set((response.items || []).map((item: AdminInventoryRecord) => ({
            ...item,
            stock: Number(item.stock) || 0,
            reserved_stock: Number(item.reserved_stock) || 0,
            available_stock: Number(item.available_stock) || 0,
            price: Number(item.price) || 0
          })));
        } finally {
          this.adminInventoryLoading.set(false);
        }
      }],
      ['Customers', async () => {
        const response = await this.api.getCustomers();
        this.adminCustomers.set(response.data || []);
      }],
      ['Analytics', async () => {
        this.adminAnalyticsLoading.set(true);
        try {
        const [overview, sales] = await Promise.all([
          this.api.getAnalyticsOverview(),
          this.api.getSalesAnalytics()
        ]);
        const overviewData = overview.data || {};
        const salesData = sales.data || {};
        this.adminAnalyticsOverview.set(overviewData);
        this.adminSalesAnalytics.set(salesData);
        this.monthlySalesData.set((salesData.monthlySalesPoints || []).map((point: any) => ({
          month: point.label,
          sales: Number(point.value) || 0,
          profit: Number(point.profit) || 0,
          orders: Number(point.secondaryValue) || 0
        })));
        this.categoryPerformanceData.set((overviewData.categoryPerformance || []).map((item: any) => ({
          category: item.category,
          sales: Number(item.sales) || 0,
          units: Number(item.units) || 0
        })));
        } finally {
          this.adminAnalyticsLoading.set(false);
        }
      }],
      ['Broadcasts', async () => {
        const [response, audiences] = await Promise.all([
          this.api.getBroadcasts(),
          this.api.getBroadcastAudienceCounts()
        ]);
        this.adminBroadcasts.set(response.data || []);
        this.adminBroadcastAudienceCounts.set(audiences.counts || {});
      }],
      ['Discounts', async () => {
        const response = await this.api.getCoupons();
        this.adminCoupons.set(response.coupons || []);
      }],
      ['Catalog metadata', async () => this.loadCatalogMetadata()],
      ['Banners and promotions', async () => {
        if (!await this.loadBannerManagement()) {
          throw new Error('Banners and promotions could not be refreshed.');
        }
      }],
      ['Fraud controls', async () => this.loadBlacklistedCities()],
      ['SEO', async () => {
        const [entities, redirects, images, robots, audit, keywords] = await Promise.all([
          this.api.getSeoEntities(),
          this.api.getSeoRedirects(),
          this.api.getSeoImageAlts(),
          this.api.getSeoRobotsConfig(),
          this.api.getSeoAuditIssues(),
          this.api.getSeoKeywords()
        ]);
        this.seoEntities.set(entities.entities || []);
        this.seoRedirects.set(redirects.redirects || []);
        this.seoImageAlts.set(images.items || []);
        this.seoRobots.set(robots.config || robots);
        this.seoAuditIssues.set(audit.issues || []);
        this.seoKeywords.set(keywords.keywords || []);
      }],
      ['Store settings', async () => this.settingsService.loadLiveSettings()]
    ];

    try {
      const results = await Promise.allSettled(tasks.map(([, load]) => load()));
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          const [label] = tasks[index];
          console.error(`[Admin API] Failed to load ${label}`, result.reason);
          this.addNotification(`${label} Unavailable`, this.getProductApiError(result.reason));
        }
      });
    } finally {
      this.adminDataLoading.set(false);
      this.adminOrdersLoading.set(false);
      this.adminAnalyticsLoading.set(false);
      this.adminInventoryLoading.set(false);
    }
  }

  private mapAdminOrder(raw: any): Order {
    const status = raw.orderStatus || raw.order_status;
    const validStatuses: OrderStatus[] = [
      'placed', 'confirmed', 'processing', 'courier_assigned', 'shipped', 'delivered', 'cancelled', 'returned', 'expired'
    ];
    if (!validStatuses.includes(status)) {
      throw new Error(`Order "${raw.id}" has unsupported status "${status}".`);
    }

    const customer = raw.customer || {};
    const items = (raw.items || []).map((item: any) => {
      const productId = String(item.productId || item.product_id || '');
      const product: Product = this.products().find(candidate => candidate.id === productId) || {
        id: productId,
        name: item.productName || item.product_name || 'Unavailable product',
        subtitle: '',
        category: 'all',
        price: Number(item.price) || 0,
        rating: 0,
        reviewsCount: 0,
        images: item.imageUrl || item.image_url ? [item.imageUrl || item.image_url] : [],
        description: '',
        stock: 0,
        sku: '',
        tags: [],
        adminId: item.adminId || item.admin_id || undefined
      };
      const variantId = String(item.variantId || item.variant_id || '');
      const selectedVariant = variantId ? product.variants?.find(variant => variant.id === variantId) : undefined;
      return {
        product: selectedVariant ? { ...product, price: selectedVariant.price } : product,
        quantity: Number(item.quantity) || 1,
        selected: true,
        selectedVariant,
        unitPriceSnapshot: Number(item.price) || 0,
        costPriceSnapshot: item.costPriceSnapshot === undefined && item.cost_price_snapshot === undefined
          ? undefined
          : Number(item.costPriceSnapshot ?? item.cost_price_snapshot)
      };
    });

    return {
      id: String(raw.id),
      createdAt: raw.createdAt || raw.created_at || new Date(0).toISOString(),
      items,
      customer: {
        name: customer.name || raw.customerName || raw.customer_name || '',
        phone: customer.phone || raw.customerPhone || raw.customer_phone || '',
        email: customer.email || raw.customerEmail || raw.customer_email || '',
        city: customer.city || raw.customerCity || raw.customer_city || '',
        address: customer.address || raw.customerAddress || raw.customer_address || '',
        postalCode: customer.postalCode || raw.customer_postal_code || ''
      },
      paymentMethod: raw.paymentMethod || raw.payment_method || 'cod',
      paymentStatus: raw.paymentStatus || raw.payment_status || 'pending',
      paymentProof: raw.paymentProof || raw.adminAdvancePayment || (Array.isArray(raw.advancePayments) && raw.advancePayments.length === 1 ? raw.advancePayments[0] : undefined),
      advancePayments: Array.isArray(raw.advancePayments) ? raw.advancePayments : [],
      adminAdvancePayment: raw.adminAdvancePayment || null,
      advanceStatus: raw.advanceStatus || raw.adminAdvancePayment?.status || null,
      customerDetailsLocked: !!raw.customerDetailsLocked,
      expiresAt: raw.expiresAt || raw.expires_at || undefined,
      orderStatus: status,
      subtotal: Number(raw.subtotal) || 0,
      shipping: Number(raw.shipping) || 0,
      total: Number(raw.total) || 0,
      advancePaymentDue: Number(raw.advancePaymentDue ?? raw.advance_payment_due) || 0,
      codRemainingDue: Number(raw.codRemainingDue ?? raw.cod_remaining_due) || 0,
      transactionReference: raw.transactionReference || raw.latest_proof_transaction_reference || raw.paymentProof?.transactionReference,
      accountHolderName: raw.accountHolderName || raw.latest_proof_account_holder_name || raw.paymentProof?.accountHolderName,
      paymentPlatform: raw.paymentPlatform || raw.latest_proof_payment_platform || raw.paymentProof?.paymentPlatform,
      deliverySpeed: raw.deliverySpeed || raw.delivery_speed || 'standard',
      urgentDeliveryFee: Number(raw.urgentDeliveryFee ?? raw.urgent_delivery_fee) || 0,
      trackingNumber: raw.trackingNumber || raw.tracking_number || '',
      courierPartner: raw.courierPartner || raw.courier_partner,
      courierStatusNote: raw.courierStatusNote || raw.courier_status_note,
      deliveredAt: raw.deliveredAt || raw.delivered_at,
      notes: raw.notes
    };
  }

  async sendAdminBroadcast(payload: {
    title: string;
    message: string;
    audience: string;
    audienceLabel: string;
    priority: 'normal' | 'high' | 'urgent';
    imageUrl?: string;
    actionText?: string;
    actionUrl?: string;
  }): Promise<boolean> {
    try {
      const response = await this.api.sendBroadcast(payload);
      if (!response.success || !response.data) {
        throw new Error(response.message || 'The backend did not confirm the broadcast.');
      }
      this.adminBroadcasts.update(history => [response.data, ...history]);
      this.addNotification('Broadcast Sent', response.message || 'Broadcast delivered to registered customers.');
      return true;
    } catch (error) {
      console.error('[Broadcast API] Failed to send broadcast', error);
      this.addNotification('Broadcast Failed', this.getProductApiError(error));
      return false;
    }
  }

  async deleteAdminBroadcast(id: string): Promise<boolean> {
    try {
      await this.api.deleteBroadcast(id);
      this.adminBroadcasts.update(history => history.filter(item => item.id !== id));
      this.addNotification('Broadcast Deleted', `Broadcast ${id} was removed from the database history.`);
      return true;
    } catch (error) {
      console.error('[Broadcast API] Failed to delete broadcast', error);
      this.addNotification('Broadcast Delete Failed', this.getProductApiError(error));
      return false;
    }
  }

  async adjustInventory(
    productId: string,
    adjustment: number,
    reason: string,
    variantId?: string
  ): Promise<boolean> {
    try {
      await this.api.adjustInventory({ productId, adjustment, reason, variantId });
      await Promise.all([
        this.refreshAdminProducts(),
        this.api.getInventoryLevels().then(response => this.inventoryLevels.set(response.items || []))
      ]);
      this.addNotification('Inventory Updated', `Stock adjustment (${adjustment > 0 ? '+' : ''}${adjustment}) saved to the backend.`);
      return true;
    } catch (error) {
      console.error('[Inventory API] Failed to adjust stock', error);
      this.addNotification('Inventory Update Failed', this.getProductApiError(error));
      return false;
    }
  }

  toggleTheme() {
    const next = this.theme() === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
  }

  setTheme(mode: 'light' | 'dark') {
    this.theme.set(mode);
    this.profile.update(p => ({ ...p, theme: mode }));
    if (typeof document !== 'undefined') {
      if (mode === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      try {
        localStorage.setItem('atelier_theme', mode);
      } catch {}
    }
  }

  setLanguage(lang: LanguageCode) {
    this.language.set(lang);
    this.profile.update(p => ({ ...p, language: lang }));
  }

  setCurrency(curr: Currency) {
    this.currency.set(curr);
    this.profile.update(p => ({ ...p, currency: curr }));
  }

  triggerCloudSync() {
    if (this.isOffline()) return;
    this.cloudSyncStatus.set('syncing');
    setTimeout(() => {
      this.cloudSyncStatus.set('synced');
      this.addNotification('Cloud Synchronized ☁️', 'All catalogue and user preferences updated.');
    }, 1200);
  }

  async loadNotifications(): Promise<void> {
    if (!this.currentUser()) {
      this.notifications.set([]);
      return;
    }
    try {
      const response = await this.api.getNotifications();
      this.notifications.set((response.notifications || []).map((raw: any): AppNotification => ({
        id: String(raw.id),
        title: String(raw.title || ''),
        message: String(raw.message || ''),
        timestamp: raw.timestamp ? new Date(raw.timestamp).toLocaleString() : '',
        read: Boolean(raw.read),
        type: ['order', 'system', 'catalog', 'inventory', 'discount', 'announcement', 'cancellation', 'advance_payment'].includes(raw.type)
          ? raw.type
          : 'system',
        audience: raw.audience,
        orderId: raw.orderId,
        linkUrl: raw.linkUrl
      })));
    } catch (error) {
      console.error('[Notifications API] Failed to load notifications', error);
      throw error;
    }
  }

  async markNotificationRead(id: string): Promise<void> {
    try {
      await this.api.markNotificationRead(id);
      this.notifications.update(notifications => notifications.map(notification =>
        notification.id === id ? { ...notification, read: true } : notification
      ));
    } catch (error) {
      console.error('[Notifications API] Failed to mark notification as read', error);
      this.addNotification('Notification Update Failed', this.getProductApiError(error));
    }
  }

  async markAllNotificationsRead(): Promise<void> {
    try {
      await this.api.markAllNotificationsRead();
      this.notifications.update(notifications => notifications.map(notification => ({ ...notification, read: true })));
    } catch (error) {
      console.error('[Notifications API] Failed to mark all notifications as read', error);
      this.addNotification('Notification Update Failed', this.getProductApiError(error));
    }
  }

  async deleteNotification(id: string): Promise<void> {
    try {
      await this.api.deleteNotification(id);
      this.notifications.update(notifications => notifications.filter(notification => notification.id !== id));
    } catch (error) {
      console.error('[Notifications API] Failed to delete notification', error);
      this.addNotification('Notification Delete Failed', this.getProductApiError(error));
    }
  }

  async clearAllNotifications(): Promise<void> {
    try {
      await this.api.clearNotifications();
      this.notifications.set([]);
    } catch (error) {
      console.error('[Notifications API] Failed to clear notifications', error);
      this.addNotification('Notification Delete Failed', this.getProductApiError(error));
    }
  }

  addDiscountNotification(productName: string, discountText: string, promoCode?: string) {
    const notifId = `disc-notif-${Date.now()}`;
    const notif: AppNotification = {
      id: notifId,
      title: `🏷️ Special Admin Discount!`,
      message: `Admin announced discount on "${productName}": ${discountText}${promoCode ? ' • Promo code: ' + promoCode : ''}. Valid on storefront now!`,
      timestamp: 'Just now',
      read: false,
      type: 'discount',
      audience: 'customer',
      productName
    };
    this.showNotificationToast(notif, 5000);
  }

  addStoreAnnouncement(title: string, message: string) {
    const notifId = `ann-notif-${Date.now()}`;
    const notif: AppNotification = {
      id: notifId,
      title: `📢 ${title}`,
      message,
      timestamp: 'Just now',
      read: false,
      type: 'announcement',
      audience: 'customer'
    };
    this.showNotificationToast(notif, 5000);
  }

  private showNotificationToast(notification: AppNotification, duration = 4000): void {
    this.toastNotifications.set([...this.toastNotifications(), notification]);
    setTimeout(() => {
      this.toastNotifications.update(notifications =>
        notifications.filter(item => item.id !== notification.id)
      );
    }, duration);
  }

  addNotification(
    title: string,
    message: string,
    optionsOrType?: { type?: AppNotification['type']; audience?: 'all' | 'admin' | 'customer'; orderId?: string; customerName?: string; amount?: number; productName?: string } | AppNotification['type'],
    legacyAudience?: 'all' | 'admin' | 'customer'
  ) {
    const id = Math.random().toString(36).substring(7);
    const options = typeof optionsOrType === 'object' && optionsOrType !== null ? optionsOrType : undefined;
    const type = typeof optionsOrType === 'string' ? optionsOrType : options?.type || 'system';
    const audience = legacyAudience || options?.audience || 'all';

    const newNotif: AppNotification = {
      id,
      title,
      message,
      timestamp: 'Just now',
      read: false,
      type,
      audience,
      orderId: options?.orderId,
      customerName: options?.customerName,
      amount: options?.amount,
      productName: options?.productName
    };
    this.showNotificationToast(newNotif);
  }

  formatCurrency(amount: number): string {
    const curr = this.currency();
    const config = CURRENCY_RATES[curr] || CURRENCY_RATES.PKR;
    const converted = amount * config.rate;
    if (curr === 'PKR') {
      return `Rs. ${Math.round(converted).toLocaleString()}`;
    }
    return `${config.symbol}${converted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  formatPrice(amount: number): string {
    return this.formatCurrency(amount);
  }

  formatPKR(num: number): string {
    return 'Rs. ' + Math.round(num).toLocaleString();
  }

  // --- SEO Control Center Methods ---
  async saveSeoEntity(entity: SeoEntity) {
    try {
      await this.api.updateSeoEntity(entity.id, entity);
      this.seoEntities.update(list => {
        const idx = list.findIndex(e => e.id === entity.id || (e.entityType === entity.entityType && e.entityId === entity.entityId));
        if (idx >= 0) {
          const updated = [...list];
          updated[idx] = { ...entity, lastModified: new Date().toISOString() };
          return updated;
        }
        return [{ ...entity, lastModified: new Date().toISOString() }, ...list];
      });
      this.addNotification('SEO Published 🚀', `Updated SEO settings for "${entity.name}" across storefront.`);
    } catch (error) {
      console.error('[SEO API] Failed to save entity', error);
      this.addNotification('SEO Save Failed', this.getProductApiError(error));
    }
  }

  async saveSeoImageAlt(img: SeoImageItem) {
    try {
      await this.api.saveSeoImageAlt(img);
      this.seoImageAlts.update(list => {
        const idx = list.findIndex(i => i.id === img.id);
        if (idx >= 0) {
          const updated = [...list];
          updated[idx] = { ...img, updatedAt: new Date().toISOString() };
          return updated;
        }
        return [img, ...list];
      });
      this.addNotification('Image SEO Saved 🖼️', `Alt text updated for "${img.entityName}".`);
    } catch (error) {
      console.error('[SEO API] Failed to save image metadata', error);
      this.addNotification('Image SEO Save Failed', this.getProductApiError(error));
    }
  }

  async addSeoRedirect(redirect: SeoRedirectItem) {
    try {
      const response = await this.api.createSeoRedirect(redirect);
      const savedRedirect = { ...redirect, id: response.redirectId || redirect.id };
      this.seoRedirects.update(list => [savedRedirect, ...list]);
      this.addNotification('Redirect Added 🔀', `301/302 route from ${savedRedirect.sourceUrl} created.`);
    } catch (error) {
      console.error('[SEO API] Failed to create redirect', error);
      this.addNotification('Redirect Creation Failed', this.getProductApiError(error));
    }
  }

  async deleteSeoRedirect(id: string) {
    try {
      await this.api.deleteSeoRedirect(id);
      this.seoRedirects.update(list => list.filter(r => r.id !== id));
      this.addNotification('Redirect Removed 🗑️', 'URL redirect rule deleted.');
    } catch (error) {
      console.error('[SEO API] Failed to delete redirect', error);
      this.addNotification('Redirect Deletion Failed', this.getProductApiError(error));
    }
  }

  async toggleSeoRedirect(id: string) {
    const redirect = this.seoRedirects().find(item => item.id === id);
    if (!redirect) return;
    try {
      await this.api.updateSeoRedirect(id, !redirect.isActive);
      this.seoRedirects.update(list => list.map(r => r.id === id ? { ...r, isActive: !r.isActive } : r));
    } catch (error) {
      console.error('[SEO API] Failed to toggle redirect', error);
      this.addNotification('Redirect Update Failed', this.getProductApiError(error));
    }
  }

  async saveSeoRobots(config: SeoRobotsConfig) {
    try {
      await this.api.updateSeoRobotsConfig(config);
      this.seoRobots.set({ ...config, lastUpdated: new Date().toISOString() });
      this.addNotification('Robots.txt Saved 🤖', 'Robots crawler directives updated.');
    } catch (error) {
      console.error('[SEO API] Failed to save robots configuration', error);
      this.addNotification('Robots.txt Save Failed', this.getProductApiError(error));
    }
  }

  async resolveAuditIssue(id: string) {
    try {
      await this.api.updateSeoAuditIssue(id, { isResolved: true });
      this.seoAuditIssues.update(list => list.map(i => i.id === id ? { ...i, isResolved: true } : i));
      this.addNotification('SEO Audit Fix Applied ✅', 'Audit issue marked as resolved.');
    } catch (error) {
      console.error('[SEO API] Failed to resolve audit issue', error);
      this.addNotification('SEO Audit Update Failed', this.getProductApiError(error));
    }
  }

  async dismissAuditIssue(id: string) {
    try {
      await this.api.updateSeoAuditIssue(id, { dismissed: true });
      this.seoAuditIssues.update(list => list.map(i => i.id === id ? { ...i, dismissed: true } : i));
    } catch (error) {
      console.error('[SEO API] Failed to dismiss audit issue', error);
      this.addNotification('SEO Audit Update Failed', this.getProductApiError(error));
    }
  }

  async addSeoKeyword(keyword: SeoKeywordItem) {
    try {
      await this.api.createSeoKeyword(keyword);
      this.seoKeywords.update(list => [keyword, ...list]);
      this.addNotification('Keyword Added 🎯', `Tracked keyword "${keyword.keyword}" saved.`);
    } catch (error) {
      console.error('[SEO API] Failed to add keyword', error);
      this.addNotification('Keyword Save Failed', this.getProductApiError(error));
    }
  }

  async deleteSeoKeyword(id: string) {
    try {
      await this.api.deleteSeoKeyword(id);
      this.seoKeywords.update(list => list.filter(k => k.id !== id));
    } catch (error) {
      console.error('[SEO API] Failed to delete keyword', error);
      this.addNotification('Keyword Deletion Failed', this.getProductApiError(error));
    }
  }

  updateGscConfig(config: GoogleSearchConsoleConfig) {
    this.gscConfig.set(config);
    this.addNotification('Search Console 🔍', config.isConnected ? 'Google Search Console connected.' : 'Search Console settings updated.');
  }

  updateGaConfig(config: GoogleAnalyticsConfig) {
    this.gaConfig.set(config);
    this.addNotification('Google Analytics 📊', 'GA4 measurement configuration saved.');
  }
}
