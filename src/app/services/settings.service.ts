import { Injectable, signal, computed, inject } from '@angular/core';
import { ApiService } from './api.service';

export interface StoreSettings {
  // 1. Store Name & Brand Identity (سٹور کی شناخت اور برانڈنگ)
  storeName: string;
  storeTagline: string;
  legalBusinessName: string;
  taxRegistrationNumber: string; // NTN / STRN
  storeLogoUrl: string;
  storeLogoLightUrl?: string;
  storeLogoDarkUrl?: string;
  brandAccentColor: string;

  // 2. Contact Information (رابطہ کی معلومات)
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  alternatePhone: string;
  complaintsEmail: string;
  urgentContactPerson: string;

  // 3. Currency & Localization (کرنسی اور علاقائی ترتیبات)
  defaultCurrency: 'PKR' | 'USD' | 'EUR' | 'GBP' | 'AED';
  currencySymbol: string;
  currencyPosition: 'prefix' | 'suffix';
  allowedCurrencies: string[];
  exchangeRateUSD: number;
  exchangeRateAED: number;
  exchangeRateEUR: number;
  exchangeRateGBP: number;
  orderPrefix: string;
  timezone: string;
  weightUnit: 'kg' | 'g' | 'lb';

  // 4. Operational Hours & Weekly Schedule (کاروباری اوقات و شیڈول)
  operatingStatus: 'always_open' | 'operating_hours_only' | 'temporarily_paused';
  weekdayHours: string;       // Mon - Thu
  fridayHours: string;        // Friday
  fridayPrayerBreak: string;  // Jumma Prayer
  weekendHours: string;       // Sat - Sun
  orderProcessingCutoff: string;
  holidayNotice: string;
  businessHours: string;      // Summary line displayed across store

  // 5. Address Configuration & Logistics Hubs (پتہ اور گودام کی ترتیبات)
  storeAddress: string;       // Complete display address
  buildingFloor: string;
  streetAddress: string;
  areaDistrict: string;
  city: string;
  stateProvince: string;
  postalCode: string;
  country: string;
  googleMapsLocationUrl: string;
  warehouseAddress: string;
  returnCenterAddress: string;

  // 6. Shipping & Logistics (شپنگ اور ڈیلیوری پالیسی)
  standardShippingFee: number;
  freeShippingThreshold: number;
  enableFreeShipping: boolean;
  urgentShippingFee: number;
  enableUrgentShipping: boolean;
  estimatedDeliveryDaysMin: number;
  estimatedDeliveryDaysMax: number;
  primaryCourier: 'tcs' | 'leopards' | 'callcourier' | 'trax' | 'postex' | 'mnp';
  allowCustomerPickup: boolean;
  warehouseCity: string;

  // 7. Cash on Delivery
  enableCOD: boolean;
  codMaxLimit: number;
  enableEasyPaisa: boolean;
  easypaisaAccountTitle: string;
  easypaisaAccountNumber: string;
  enableJazzCash: boolean;
  jazzcashAccountTitle: string;
  jazzcashAccountNumber: string;

  // 8. Inventory & Order Controls (اسٹاک اور آرڈر کی حد بندی)
  lowStockThreshold: number;
  outOfStockAction: 'hide' | 'show_badge' | 'allow_backorder';
  minOrderAmount: number;
  maxOrderQuantityPerItem: number;
  autoCancelUnpaidMinutes: number;
  customerCancellationHours: number;

  // 9. Storefront Notice & Maintenance Mode (سٹور نوٹس اور مینٹیننس موڈ)
  maintenanceMode: boolean;
  maintenanceMessage: string;
  announcementBarActive: boolean;
  announcementText: string;
  announcementTheme: 'amber' | 'emerald' | 'rose' | 'stone';
  announcementLink: string;

  // 10. Social Media & SEO (سوشل میڈیا اور ایس ای او لنکس)
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  metaTitle: string;
  metaDescription: string;
}

const DEFAULT_SETTINGS: StoreSettings = {
  // 1. Store Name & Brand Identity
  storeName: 'U-KNOW CART',
  storeTagline: "Pakistan's Multi-Vendor Marketplace — Every Category, Trusted Sellers, Nationwide Delivery",
  legalBusinessName: 'U-KNOW CART Pvt. Ltd.',
  taxRegistrationNumber: 'STRN-7492841-9 / NTN: 948201-1',
  storeLogoUrl: '',
  storeLogoLightUrl: '',
  storeLogoDarkUrl: '',
  brandAccentColor: '#d97706',

  // 2. Contact Information
  supportEmail: 'qaseeem08@gmail.com',
  supportPhone: '+92 300 2232038',
  whatsappNumber: '+92 300 2232038',
  alternatePhone: '03340255740',
  complaintsEmail: 'qasimabha@bul.com.pk',
  urgentContactPerson: 'Muhammad Qasim (Director & Concierge)',

  // 3. Currency & Localization
  defaultCurrency: 'PKR',
  currencySymbol: 'PKR',
  currencyPosition: 'prefix',
  allowedCurrencies: ['PKR', 'USD', 'AED', 'EUR', 'GBP'],
  exchangeRateUSD: 278.50,
  exchangeRateAED: 75.80,
  exchangeRateEUR: 302.20,
  exchangeRateGBP: 353.40,
  orderPrefix: 'AUK-',
  timezone: 'Asia/Karachi (PKT - UTC+5)',
  weightUnit: 'kg',

  // 4. Operational Hours & Weekly Schedule
  operatingStatus: 'always_open',
  weekdayHours: '09:00 AM - 10:00 PM (PKT)',
  fridayHours: '09:00 AM - 11:00 PM (PKT)',
  fridayPrayerBreak: '01:00 PM - 02:30 PM (Jumma Prayer Pause)',
  weekendHours: '10:00 AM - 11:30 PM (PKT)',
  orderProcessingCutoff: '05:00 PM (Orders after 5 PM dispatched next business day)',
  holidayNotice: 'Online checkout remains active 24/7. Deliveries resume next working morning.',
  businessHours: 'Mon - Sun: 9:00 AM - 10:00 PM (PKT) • Online Orders 24/7',

  // 5. Address Configuration & Logistics Hubs
  storeAddress: '11-F New Karachi Sindh Karachi Pakistan',
  buildingFloor: 'Plot 11-F',
  streetAddress: '11-F New Karachi',
  areaDistrict: 'New Karachi',
  city: 'Karachi',
  stateProvince: 'Sindh',
  postalCode: '75850',
  country: 'Pakistan',
  googleMapsLocationUrl: 'https://maps.google.com/?q=New+Karachi+Sindh+Pakistan',
  warehouseAddress: '11-F New Karachi Sindh Karachi Pakistan',
  returnCenterAddress: 'U-KNOW CART Quality & Returns Processing Desk, 11-F New Karachi Sindh Karachi Pakistan',

  // 6. Shipping & Logistics
  standardShippingFee: 350,
  freeShippingThreshold: 0,
  enableFreeShipping: false,
  urgentShippingFee: 600,
  enableUrgentShipping: true,
  estimatedDeliveryDaysMin: 2,
  estimatedDeliveryDaysMax: 4,
  primaryCourier: 'tcs',
  allowCustomerPickup: false,
  warehouseCity: 'Lahore',

  // 7. Cash on Delivery
  enableCOD: true,
  codMaxLimit: 100000,
  enableEasyPaisa: false,
  easypaisaAccountTitle: '',
  easypaisaAccountNumber: '',
  enableJazzCash: false,
  jazzcashAccountTitle: '',
  jazzcashAccountNumber: '',

  // 8. Inventory & Order Controls
  lowStockThreshold: 5,
  outOfStockAction: 'show_badge',
  minOrderAmount: 500,
  maxOrderQuantityPerItem: 10,
  autoCancelUnpaidMinutes: 1440,
  customerCancellationHours: 36,

  // 9. Storefront Notice & Maintenance Mode
  maintenanceMode: false,
  maintenanceMessage: 'We are currently conducting scheduled vault inventory maintenance. We will be back online shortly.',
  announcementBarActive: true,
  announcementText: '⚡ Ramadan Luxury Gala: Complimentary armored insured delivery across Pakistan on orders over PKR 3,500!',
  announcementTheme: 'amber',
  announcementLink: '/shop',

  // 10. Social Media & SEO
  facebookUrl: 'https://facebook.com/uknowcart',
  instagramUrl: 'https://instagram.com/uknowcart.official',
  tiktokUrl: 'https://tiktok.com/@uknowcart',
  youtubeUrl: 'https://youtube.com/@uknowcart',
  metaTitle: "U-KNOW CART — Pakistan's Multi-Vendor Online Marketplace",
  metaDescription: 'Shop every category from trusted vendors — electronics, fashion, watches, jewellery, beauty, home and more. Secure checkout and nationwide delivery across Pakistan.'
};

const STORAGE_KEY = 'atelier_uknow_settings_v5';

@Injectable({
  providedIn: 'root'
})
export class SettingsService {
  private api = inject(ApiService);

  settings = signal<StoreSettings>(this.loadInitialSettings());
  backendSyncStatus = signal<'synced' | 'saving' | 'error' | 'idle'>('synced');
  lastSyncTimestamp = signal<string>(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

  // Computed shortcuts for components across the app
  isMaintenanceMode = computed(() => this.settings().maintenanceMode);
  announcementBar = computed(() => ({
    active: this.settings().announcementBarActive,
    text: this.settings().announcementText,
    theme: this.settings().announcementTheme,
    link: this.settings().announcementLink
  }));
  orderPrefix = computed(() => this.settings().orderPrefix);
  lowStockThreshold = computed(() => this.settings().lowStockThreshold);
  shippingRules = computed(() => ({
    standardFee: this.settings().standardShippingFee,
    freeThreshold: this.settings().freeShippingThreshold,
    freeEnabled: this.settings().enableFreeShipping,
    urgentFee: this.settings().urgentShippingFee,
    urgentEnabled: this.settings().enableUrgentShipping,
    primaryCourier: this.settings().primaryCourier
  }));

  // Real-time evaluation of whether store is currently open
  isStoreOpenNow = computed(() => {
    const s = this.settings();
    if (s.operatingStatus === 'always_open') return true;
    if (s.operatingStatus === 'temporarily_paused') return false;
    
    // Check local time
    const now = new Date();
    const currentHour = now.getHours();
    // Default open 9 AM to 10 PM
    return currentHour >= 9 && currentHour < 22;
  });

  private loadInitialSettings(): StoreSettings {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          for (const key of [
            'requireAdvanceForHighValue', 'advancePaymentThreshold', 'advancePaymentPercent',
            'enableCardPayments', 'enableBankTransfer', 'bankName', 'bankAccountTitle', 'bankIban', 'bankBranchCode'
          ]) {
            delete parsed[key];
          }
          return { ...DEFAULT_SETTINGS, ...parsed };
        }
      } catch (err) {
        console.warn('Failed to load store settings from storage', err);
      }
    }
    return { ...DEFAULT_SETTINGS };
  }

  /**
   * Save settings with full backend persistence.
   * Updates state, writes to storage, and binds to backend.
   */
  async saveSettingsToServer(newSettings: StoreSettings): Promise<{ success: boolean; message: string; timestamp: string }> {
    this.backendSyncStatus.set('saving');

    try {
      const response = await this.api.updateSettings(newSettings);
      if (!response?.success) throw new Error(response?.message || 'The backend did not save store settings.');
      this.settings.set(newSettings);
      this.persist(newSettings);

      const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      this.lastSyncTimestamp.set(nowStr);
      this.backendSyncStatus.set('synced');

      return {
        success: true,
        message: 'Store settings successfully synced with the live MySQL backend database!',
        timestamp: nowStr
      };
    } catch (err: any) {
      this.backendSyncStatus.set('error');
      return {
        success: false,
        message: err?.message || 'Failed to sync settings with backend',
        timestamp: new Date().toLocaleTimeString()
      };
    }
  }

  async loadLiveSettings(): Promise<void> {
    try {
      const res = await this.api.getSettings();
      if (!res?.success || !res?.settings) throw new Error('The backend returned no store settings.');
      this.settings.set({ ...this.settings(), ...res.settings });
      this.persist(this.settings());
      this.backendSyncStatus.set('synced');
    } catch (e) {
      this.backendSyncStatus.set('error');
      console.error('Failed to fetch live settings from the backend:', e);
      throw e;
    }
  }

  updateSettings(partial: Partial<StoreSettings>) {
    this.settings.update(curr => {
      const updated = { ...curr, ...partial };
      this.persist(updated);
      return updated;
    });
  }

  resetToDefaults() {
    this.settings.set({ ...DEFAULT_SETTINGS });
    this.persist(DEFAULT_SETTINGS);
    this.backendSyncStatus.set('synced');
    this.lastSyncTimestamp.set(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  }

  private persist(data: StoreSettings) {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (err) {
        console.warn('Failed to save store settings to localStorage', err);
      }
    }
  }
}
