import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { SettingsService, StoreSettings } from '../../../services/settings.service';
import { ExternalProductComparisonService } from '../../../services/external-comparison.service';
import { ApiService } from '../../../services/api.service';

type SettingsTab = 
  | 'general' 
  | 'contact' 
  | 'currency' 
  | 'operations' 
  | 'address' 
  | 'shipping' 
  | 'payments' 
  | 'inventory' 
  | 'storefront' 
  | 'comparison';

@Component({
  selector: 'app-admin-settings',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 pb-16 font-luxury-body">
      <!-- Top Title Header & Backend Sync Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs">
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold text-xs font-mono uppercase tracking-wider">
              Core Backend Module
            </span>
            <!-- Live Backend Sync Status Indicator -->
            <span 
              class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[0.6875rem] font-mono font-bold"
              [class.bg-emerald-500-15]="settingsService.backendSyncStatus() === 'synced'"
              [class.text-emerald-700]="settingsService.backendSyncStatus() === 'synced'"
              [class.dark:text-emerald-400]="settingsService.backendSyncStatus() === 'synced'"
              [class.bg-amber-500-15]="settingsService.backendSyncStatus() === 'saving'"
              [class.text-amber-700]="settingsService.backendSyncStatus() === 'saving'"
              [class.dark:text-amber-400]="settingsService.backendSyncStatus() === 'saving'"
              [class.bg-rose-500-15]="settingsService.backendSyncStatus() === 'error'"
              [class.text-rose-700]="settingsService.backendSyncStatus() === 'error'"
            >
              @if (settingsService.backendSyncStatus() === 'saving') {
                <span class="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
                <span>Saving to Backend DB...</span>
              } @else if (settingsService.backendSyncStatus() === 'synced') {
                <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>Backend DB Synced: {{ settingsService.lastSyncTimestamp() }}</span>
              } @else {
                <span class="w-2 h-2 rounded-full bg-rose-500"></span>
                <span>Sync Error — Retry</span>
              }
            </span>
          </div>
          <h1 class="text-2xl font-bold font-luxury-display text-stone-900 dark:text-stone-100 mt-1.5">
            Store Settings & Operations (سٹور سیٹنگز اور پالیسیاں)
          </h1>
          <p class="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            Configure store identity, customer contact channels, multicurrency localization, operational hours, warehouse logistics, and Cash on Delivery settings with real-time backend persistence.
          </p>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            (click)="testBackendBinding()"
            class="px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            title="Verify live data binding between Admin and Backend Store"
          >
            <span>⚡ Verify Backend Binding</span>
          </button>

          <button
            type="button"
            (click)="resetDefaults()"
            class="px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold transition-all cursor-pointer"
            title="Reset all settings to default factory values"
          >
            ↺ Reset Defaults
          </button>
          
          <button
            type="button"
            (click)="saveChanges()"
            id="save-store-settings-btn"
            [disabled]="isSaving()"
            class="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 active:scale-95 text-white font-bold text-xs shadow-md transition-all cursor-pointer flex items-center gap-2 disabled:opacity-60"
          >
            @if (isSaving()) {
              <span class="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              <span>Syncing with Backend...</span>
            } @else {
              <span>💾 Save All Settings</span>
            }
          </button>
        </div>
      </div>

      <!-- Save Success Toast Notification Banner -->
      @if (saveSuccessMessage()) {
        <div class="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/50 text-emerald-900 dark:text-emerald-200 text-xs flex items-center justify-between shadow-xs animate-in slide-in-from-top-2">
          <div class="flex items-center gap-2">
            <span class="text-base">✅</span>
            <span class="font-bold">{{ saveSuccessMessage() }}</span>
            <span class="font-mono text-[0.6875rem] opacity-75">({{ settingsService.lastSyncTimestamp() }})</span>
          </div>
          <button type="button" (click)="saveSuccessMessage.set('')" class="text-emerald-700 hover:text-emerald-900 cursor-pointer font-bold text-xs">✕</button>
        </div>
      }

      <!-- Seller's Own Bank Account -->
      <div class="p-5 rounded-2xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-stone-900 shadow-xs space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 class="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span>🏦</span> My Seller Bank Account
            </h2>
            <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400 mt-1">
              These details are shown only to customers who buy your products. Every admin/seller has their own bank account.
            </p>
          </div>
          <button
            type="button"
            (click)="saveSellerBankDetails()"
            [disabled]="sellerBankSaving()"
            class="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition-all cursor-pointer shrink-0"
          >
            {{ sellerBankSaving() ? 'Saving...' : '💾 Save My Bank Details' }}
          </button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label class="space-y-1">
            <span class="block text-[0.6875rem] font-bold text-stone-700 dark:text-stone-300">Bank Name *</span>
            <input
              type="text"
              [ngModel]="sellerBankName()"
              (ngModelChange)="sellerBankName.set($event)"
              placeholder="e.g. Meezan Bank"
              maxlength="100"
              class="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-xs font-bold outline-hidden"
            />
          </label>
          <label class="space-y-1">
            <span class="block text-[0.6875rem] font-bold text-stone-700 dark:text-stone-300">Account Holder Name *</span>
            <input
              type="text"
              [ngModel]="sellerBankAccountTitle()"
              (ngModelChange)="sellerBankAccountTitle.set($event)"
              placeholder="e.g. Muhammad Ali"
              maxlength="150"
              class="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-xs font-bold outline-hidden"
            />
          </label>
          <label class="space-y-1">
            <span class="block text-[0.6875rem] font-bold text-stone-700 dark:text-stone-300">Bank Account Number *</span>
            <input
              type="text"
              [ngModel]="sellerBankAccountNumber()"
              (ngModelChange)="sellerBankAccountNumber.set($event)"
              placeholder="e.g. 01011006543210"
              maxlength="100"
              class="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-xs font-mono font-bold outline-hidden"
            />
          </label>
        </div>
      </div>

      <!-- Settings Navigation Tabs (All 10 Dedicated Sections) -->
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar border-b border-stone-200 dark:border-stone-800">
        <!-- 1. Store Identity -->
        <button
          type="button"
          (click)="activeTab.set('general')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'general'"
          [class.dark:bg-amber-600]="activeTab() === 'general'"
          [class.text-white]="activeTab() === 'general'"
          [class.text-stone-600]="activeTab() !== 'general'"
          [class.dark:text-stone-400]="activeTab() !== 'general'"
          [class.hover:bg-stone-100]="activeTab() !== 'general'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'general'"
        >
          <span>🏬 Store Identity</span>
        </button>

        <!-- 2. Contact Info -->
        <button
          type="button"
          (click)="activeTab.set('contact')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'contact'"
          [class.dark:bg-amber-600]="activeTab() === 'contact'"
          [class.text-white]="activeTab() === 'contact'"
          [class.text-stone-600]="activeTab() !== 'contact'"
          [class.dark:text-stone-400]="activeTab() !== 'contact'"
          [class.hover:bg-stone-100]="activeTab() !== 'contact'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'contact'"
        >
          <span>📞 Contact & Support</span>
        </button>

        <!-- 3. Currency & Localization -->
        <button
          type="button"
          (click)="activeTab.set('currency')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'currency'"
          [class.dark:bg-amber-600]="activeTab() === 'currency'"
          [class.text-white]="activeTab() === 'currency'"
          [class.text-stone-600]="activeTab() !== 'currency'"
          [class.dark:text-stone-400]="activeTab() !== 'currency'"
          [class.hover:bg-stone-100]="activeTab() !== 'currency'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'currency'"
        >
          <span>💱 Currency & Rates</span>
        </button>

        <!-- 4. Operational Hours -->
        <button
          type="button"
          (click)="activeTab.set('operations')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'operations'"
          [class.dark:bg-amber-600]="activeTab() === 'operations'"
          [class.text-white]="activeTab() === 'operations'"
          [class.text-stone-600]="activeTab() !== 'operations'"
          [class.dark:text-stone-400]="activeTab() !== 'operations'"
          [class.hover:bg-stone-100]="activeTab() !== 'operations'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'operations'"
        >
          <span>⏰ Operational Hours</span>
        </button>

        <!-- 5. Address Configuration -->
        <button
          type="button"
          (click)="activeTab.set('address')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'address'"
          [class.dark:bg-amber-600]="activeTab() === 'address'"
          [class.text-white]="activeTab() === 'address'"
          [class.text-stone-600]="activeTab() !== 'address'"
          [class.dark:text-stone-400]="activeTab() !== 'address'"
          [class.hover:bg-stone-100]="activeTab() !== 'address'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'address'"
        >
          <span>📍 Address & Warehouses</span>
        </button>

        <!-- 6. Shipping & Delivery -->
        <button
          type="button"
          (click)="activeTab.set('shipping')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'shipping'"
          [class.dark:bg-amber-600]="activeTab() === 'shipping'"
          [class.text-white]="activeTab() === 'shipping'"
          [class.text-stone-600]="activeTab() !== 'shipping'"
          [class.dark:text-stone-400]="activeTab() !== 'shipping'"
          [class.hover:bg-stone-100]="activeTab() !== 'shipping'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'shipping'"
        >
          <span>🚚 Shipping & Couriers</span>
        </button>

        <!-- 7. Payments & COD -->
        <button
          type="button"
          (click)="activeTab.set('payments')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'payments'"
          [class.dark:bg-amber-600]="activeTab() === 'payments'"
          [class.text-white]="activeTab() === 'payments'"
          [class.text-stone-600]="activeTab() !== 'payments'"
          [class.dark:text-stone-400]="activeTab() !== 'payments'"
          [class.hover:bg-stone-100]="activeTab() !== 'payments'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'payments'"
        >
          <span>💳 Payments & COD</span>
        </button>

        <!-- 8. Stock & Orders -->
        <button
          type="button"
          (click)="activeTab.set('inventory')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'inventory'"
          [class.dark:bg-amber-600]="activeTab() === 'inventory'"
          [class.text-white]="activeTab() === 'inventory'"
          [class.text-stone-600]="activeTab() !== 'inventory'"
          [class.dark:text-stone-400]="activeTab() !== 'inventory'"
          [class.hover:bg-stone-100]="activeTab() !== 'inventory'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'inventory'"
        >
          <span>📦 Stock & Orders</span>
        </button>

        <!-- 9. Storefront & Notices -->
        <button
          type="button"
          (click)="activeTab.set('storefront')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'storefront'"
          [class.dark:bg-amber-600]="activeTab() === 'storefront'"
          [class.text-white]="activeTab() === 'storefront'"
          [class.text-stone-600]="activeTab() !== 'storefront'"
          [class.dark:text-stone-400]="activeTab() !== 'storefront'"
          [class.hover:bg-stone-100]="activeTab() !== 'storefront'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'storefront'"
        >
          <span>📢 Notices & Maintenance</span>
        </button>

        <!-- 10. Price Comparison -->
        <button
          type="button"
          (click)="activeTab.set('comparison')"
          class="px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
          [class.bg-stone-900]="activeTab() === 'comparison'"
          [class.dark:bg-amber-600]="activeTab() === 'comparison'"
          [class.text-white]="activeTab() === 'comparison'"
          [class.text-stone-600]="activeTab() !== 'comparison'"
          [class.dark:text-stone-400]="activeTab() !== 'comparison'"
          [class.hover:bg-stone-100]="activeTab() !== 'comparison'"
          [class.dark:hover:bg-stone-800]="activeTab() !== 'comparison'"
        >
          <span>🌐 Price Match</span>
        </button>
      </div>

      <!-- ======================================================== -->
      <!-- TAB 1: STORE NAME & BRAND IDENTITY                       -->
      <!-- ======================================================== -->
      @if (activeTab() === 'general') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display flex items-center gap-2">
                  <span>🏬</span>
                  <span>Store Name & Legal Identity (سٹور کی شناخت اور قانونی معلومات)</span>
                </h3>
                <p class="text-xs text-stone-400 mt-0.5">
                  This identity is reflected across website headers, order receipts, tax invoices, and courier packing slips.
                </p>
              </div>
              <span class="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 text-[0.625rem] font-mono font-bold uppercase">
                Binds to Frontend & Invoices
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <!-- Store Public Name -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Store Display Name (سٹور کا نام) *
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.storeName"
                  id="settings-store-name"
                  placeholder="e.g. U-KNOW CART"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Displayed in storefront top header, browser title & customer SMS</span>
              </div>

              <!-- Store Tagline -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Store Slogan / Tagline (سلوگن / ٹیگ لائن)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.storeTagline"
                  id="settings-store-tagline"
                  placeholder="e.g. Pakistan's Multi-Vendor Marketplace for Every Category"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Shows below the logo in hero banners and footer</span>
              </div>

              <!-- Legal Registered Entity Name -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Legal Business Name (کمپنی کا رجسٹرڈ نام)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.legalBusinessName"
                  id="settings-legal-name"
                  placeholder="e.g. U-KNOW CART Pvt. Ltd."
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Official SECP company name for legal tax invoices</span>
              </div>

              <!-- Tax & NTN Registration Number -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  FBR NTN & STRN Registration Number
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.taxRegistrationNumber"
                  id="settings-tax-reg"
                  placeholder="e.g. STRN-7492841-9 / NTN: 948201-1"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Printed on printable tax invoice and customer receipts</span>
              </div>

              <!-- Store Logo URL -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Store Logo URL (لوگو کا لنک)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.storeLogoUrl"
                  id="settings-logo-url"
                  placeholder="https://... (leave blank to use default Atelier Monogram)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                />
              </div>

              <!-- Accent Color -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Brand Primary Accent Color
                </label>
                <div class="flex items-center gap-3">
                  <input
                    type="color"
                    [(ngModel)]="form.brandAccentColor"
                    id="settings-accent-color"
                    class="w-12 h-10 rounded-xl cursor-pointer border border-stone-300 dark:border-stone-700 p-0.5 bg-transparent"
                  />
                  <input
                    type="text"
                    [(ngModel)]="form.brandAccentColor"
                    class="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <!-- Live Preview Card of Store Identity -->
            <div class="mt-4 p-4 rounded-xl bg-linear-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30">
              <div class="text-[0.6875rem] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">
                Live Storefront Brand Header Preview
              </div>
              <div class="flex items-center gap-3 bg-stone-950 p-4 rounded-xl text-white">
                <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-stone-950 flex items-center justify-center font-luxury-display font-black text-sm shrink-0 shadow-sm">
                  UK
                </div>
                <div class="min-w-0">
                  <div class="font-luxury-display text-base font-bold tracking-wider uppercase text-amber-400 truncate">
                    {{ form.storeName || 'U-KNOW CART' }}
                  </div>
                  <div class="text-[0.6875rem] text-stone-300 truncate">
                    {{ form.storeTagline || "Pakistan's Multi-Vendor Marketplace for Every Category" }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 2: CONTACT INFORMATION & SUPPORT                     -->
      <!-- ======================================================== -->
      @if (activeTab() === 'contact') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display flex items-center gap-2">
                  <span>📞</span>
                  <span>Contact Information & Direct Support Channels (رابطہ کی تفصیلات)</span>
                </h3>
                <p class="text-xs text-stone-400 mt-0.5">
                  Customer order notifications, WhatsApp direct dispatch messages, and contact buttons use these official details.
                </p>
              </div>
              <span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 text-[0.625rem] font-mono font-bold uppercase">
                Direct WhatsApp Sync
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <!-- WhatsApp Number -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Official WhatsApp Hotline (واٹس ایپ نمبر - صرف 0300 پر) *</span>
                  <span class="text-emerald-600 dark:text-emerald-400 font-mono text-[0.625rem]">WhatsApp exclusively on 0300</span>
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">💬</span>
                  <input
                    type="text"
                    [(ngModel)]="form.whatsappNumber"
                    id="settings-whatsapp-number"
                    placeholder="+92 300 2232038"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono font-bold focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                  />
                </div>
                <div class="flex items-center justify-between mt-1 text-[0.6875rem]">
                  <span class="text-stone-400">Primary WhatsApp channel for order confirmations & 1-click checkout</span>
                  <a [href]="'https://wa.me/' + cleanPhone(form.whatsappNumber)" target="_blank" class="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">
                    Test Chat Link →
                  </a>
                </div>
              </div>

              <!-- Support Phone -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Primary Customer Support Phone (پرائمری فون نمبر - 0300) *
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">📞</span>
                  <input
                    type="text"
                    [(ngModel)]="form.supportPhone"
                    id="settings-support-phone"
                    placeholder="+92 300 2232038"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono font-bold focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                  />
                </div>
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Primary phone line for inquiries and customer calls (0300)</span>
              </div>

              <!-- Support Email -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Customer Support Email (سپورٹ ای میل) *
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">✉️</span>
                  <input
                    type="email"
                    [(ngModel)]="form.supportEmail"
                    id="settings-support-email"
                    placeholder="qaseeem08@gmail.com"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                  />
                </div>
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Main email for automated order confirmations and customer queries</span>
              </div>

              <!-- Alternate Phone / Landline -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Secondary Phone Number (دوسرا فون نمبر - 0334، صرف کالز کے لیے)
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">☎️</span>
                  <input
                    type="text"
                    [(ngModel)]="form.alternatePhone"
                    id="settings-alternate-phone"
                    placeholder="03340255740"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                  />
                </div>
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Secondary direct line (03340255740) — Calls only (no WhatsApp)</span>
              </div>

              <!-- Complaints Desk Email -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Corporate & Official Email (کارپوریٹ ای میل)
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">⚖️</span>
                  <input
                    type="email"
                    [(ngModel)]="form.complaintsEmail"
                    id="settings-complaints-email"
                    placeholder="qasimabha@bul.com.pk"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                  />
                </div>
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Corporate institutional email for billing & disputes (qasimabha@bul.com.pk)</span>
              </div>

              <!-- Urgent Operations Contact -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Operations Director / Urgent Escalation
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">👤</span>
                  <input
                    type="text"
                    [(ngModel)]="form.urgentContactPerson"
                    id="settings-urgent-contact"
                    placeholder="Muhammad Qasim (Director & Concierge)"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 3: CURRENCY & LOCALIZATION                           -->
      <!-- ======================================================== -->
      @if (activeTab() === 'currency') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display flex items-center gap-2">
                  <span>💱</span>
                  <span>Currency, Exchange Rates & Localization (کرنسی اور ایکسچینج ریٹس)</span>
                </h3>
                <p class="text-xs text-stone-400 mt-0.5">
                  Configure default base currency, exchange rates for overseas shoppers, and order prefix formatting.
                </p>
              </div>
              <span class="px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 text-[0.625rem] font-mono font-bold uppercase">
                Instant Storefront Sync
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
              <!-- Default Currency -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Primary Store Currency (بنیادی کرنسی) *
                </label>
                <select
                  [(ngModel)]="form.defaultCurrency"
                  id="settings-default-currency"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer"
                >
                  <option value="PKR">PKR — Pakistani Rupee (Rs.)</option>
                  <option value="USD">USD — US Dollar ($)</option>
                  <option value="AED">AED — UAE Dirham (AED)</option>
                  <option value="EUR">EUR — Euro (€)</option>
                  <option value="GBP">GBP — British Pound (£)</option>
                </select>
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Base currency used for inventory valuation & accounting</span>
              </div>

              <!-- Currency Symbol Display -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Currency Symbol Label (علامت)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.currencySymbol"
                  id="settings-currency-symbol"
                  placeholder="Rs. or PKR"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <!-- Currency Position -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Symbol Position (علامت کی جگہ)
                </label>
                <select
                  [(ngModel)]="form.currencyPosition"
                  id="settings-currency-position"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer"
                >
                  <option value="prefix">Prefix (e.g. Rs. 14,500)</option>
                  <option value="suffix">Suffix (e.g. 14,500 PKR)</option>
                </select>
              </div>

              <!-- Order Prefix -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Order ID Prefix (آرڈر نمبر پریفکس)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.orderPrefix"
                  id="settings-order-prefix"
                  placeholder="UKM-"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono font-bold uppercase focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Generates invoice numbers like: {{ form.orderPrefix || 'UKM-' }}8492</span>
              </div>

              <!-- Timezone -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Store Timezone (ٹائم زون)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.timezone"
                  id="settings-timezone"
                  placeholder="Asia/Karachi (PKT - UTC+5)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <!-- Weight Unit -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Default Weight Unit (وزن کی اکائی)
                </label>
                <select
                  [(ngModel)]="form.weightUnit"
                  id="settings-weight-unit"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer"
                >
                  <option value="kg">Kilograms (kg)</option>
                  <option value="g">Grams (g)</option>
                  <option value="lb">Pounds (lb)</option>
                </select>
              </div>
            </div>

            <!-- Foreign Exchange Rates Table against PKR -->
            <div class="border-t border-stone-100 dark:border-stone-800 pt-5">
              <h4 class="text-xs font-bold text-stone-900 dark:text-stone-100 uppercase tracking-wider mb-3">
                Live / Custom Foreign Exchange Rates (1 Unit = PKR)
              </h4>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div class="p-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                  <div class="text-[0.625rem] font-bold text-stone-500 dark:text-stone-400">1 USD ($)</div>
                  <div class="flex items-center gap-1 mt-1">
                    <span class="text-xs font-mono text-stone-400">Rs.</span>
                    <input
                      type="number"
                      [(ngModel)]="form.exchangeRateUSD"
                      step="0.5"
                      class="w-full px-2 py-1 bg-white dark:bg-stone-900 rounded border border-stone-300 dark:border-stone-600 text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <div class="p-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                  <div class="text-[0.625rem] font-bold text-stone-500 dark:text-stone-400">1 AED (AED)</div>
                  <div class="flex items-center gap-1 mt-1">
                    <span class="text-xs font-mono text-stone-400">Rs.</span>
                    <input
                      type="number"
                      [(ngModel)]="form.exchangeRateAED"
                      step="0.5"
                      class="w-full px-2 py-1 bg-white dark:bg-stone-900 rounded border border-stone-300 dark:border-stone-600 text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <div class="p-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                  <div class="text-[0.625rem] font-bold text-stone-500 dark:text-stone-400">1 EUR (€)</div>
                  <div class="flex items-center gap-1 mt-1">
                    <span class="text-xs font-mono text-stone-400">Rs.</span>
                    <input
                      type="number"
                      [(ngModel)]="form.exchangeRateEUR"
                      step="0.5"
                      class="w-full px-2 py-1 bg-white dark:bg-stone-900 rounded border border-stone-300 dark:border-stone-600 text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <div class="p-3 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                  <div class="text-[0.625rem] font-bold text-stone-500 dark:text-stone-400">1 GBP (£)</div>
                  <div class="flex items-center gap-1 mt-1">
                    <span class="text-xs font-mono text-stone-400">Rs.</span>
                    <input
                      type="number"
                      [(ngModel)]="form.exchangeRateGBP"
                      step="0.5"
                      class="w-full px-2 py-1 bg-white dark:bg-stone-900 rounded border border-stone-300 dark:border-stone-600 text-xs font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 4: OPERATIONAL HOURS & WEEKLY SCHEDULE               -->
      <!-- ======================================================== -->
      @if (activeTab() === 'operations') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display flex items-center gap-2">
                  <span>⏰</span>
                  <span>Operational Hours & Working Schedule (کاروباری اوقات اور شیڈول)</span>
                </h3>
                <p class="text-xs text-stone-400 mt-0.5">
                  Control store opening hours, Friday Jumma prayer breaks, same-day dispatch cutoffs, and holiday schedules.
                </p>
              </div>

              <!-- Real-time Live Open/Closed Status Badge -->
              <div class="flex items-center gap-2">
                @if (settingsService.isStoreOpenNow()) {
                  <span class="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-1.5 border border-emerald-500/30">
                    <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Store is OPEN NOW</span>
                  </span>
                } @else {
                  <span class="px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold flex items-center gap-1.5 border border-amber-500/30">
                    <span class="w-2 h-2 rounded-full bg-amber-500"></span>
                    <span>Store is CLOSED NOW</span>
                  </span>
                }
              </div>
            </div>

            <!-- Operating Mode Selector -->
            <div>
              <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-2">
                Online Ordering Acceptance Mode (آن لائن آرڈرز قبول کرنے کا طریقہ)
              </label>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label 
                  class="p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3"
                  [class.border-amber-500]="form.operatingStatus === 'always_open'"
                  [class.bg-amber-500-10]="form.operatingStatus === 'always_open'"
                  [class.border-stone-200]="form.operatingStatus !== 'always_open'"
                  [class.dark:border-stone-700]="form.operatingStatus !== 'always_open'"
                >
                  <input
                    type="radio"
                    name="operatingStatus"
                    value="always_open"
                    [(ngModel)]="form.operatingStatus"
                    class="mt-1"
                  />
                  <div>
                    <div class="text-xs font-bold text-stone-900 dark:text-stone-100">24/7 Always Open (Recommended)</div>
                    <div class="text-[0.6875rem] text-stone-400 mt-0.5">Customers can place orders anytime; warehouse dispatches during working hours</div>
                  </div>
                </label>

                <label 
                  class="p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3"
                  [class.border-amber-500]="form.operatingStatus === 'operating_hours_only'"
                  [class.bg-amber-500-10]="form.operatingStatus === 'operating_hours_only'"
                  [class.border-stone-200]="form.operatingStatus !== 'operating_hours_only'"
                  [class.dark:border-stone-700]="form.operatingStatus !== 'operating_hours_only'"
                >
                  <input
                    type="radio"
                    name="operatingStatus"
                    value="operating_hours_only"
                    [(ngModel)]="form.operatingStatus"
                    class="mt-1"
                  />
                  <div>
                    <div class="text-xs font-bold text-stone-900 dark:text-stone-100">Operating Hours Only</div>
                    <div class="text-[0.6875rem] text-stone-400 mt-0.5">Checkout is automatically locked outside scheduled business hours</div>
                  </div>
                </label>

                <label 
                  class="p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3"
                  [class.border-amber-500]="form.operatingStatus === 'temporarily_paused'"
                  [class.bg-amber-500-10]="form.operatingStatus === 'temporarily_paused'"
                  [class.border-stone-200]="form.operatingStatus !== 'temporarily_paused'"
                  [class.dark:border-stone-700]="form.operatingStatus !== 'temporarily_paused'"
                >
                  <input
                    type="radio"
                    name="operatingStatus"
                    value="temporarily_paused"
                    [(ngModel)]="form.operatingStatus"
                    class="mt-1"
                  />
                  <div>
                    <div class="text-xs font-bold text-rose-600 dark:text-rose-400">Temporarily Paused</div>
                    <div class="text-[0.6875rem] text-stone-400 mt-0.5">Orders temporarily halted for emergency stock counting</div>
                  </div>
                </label>
              </div>
            </div>

            <!-- Hours Fields -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
              <!-- Weekday Hours -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Monday to Thursday Hours (پیر تا جمعرات)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.weekdayHours"
                  id="settings-weekday-hours"
                  placeholder="09:00 AM - 10:00 PM (PKT)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <!-- Friday Hours & Jumma Prayer Break -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Friday Working Hours & Jumma Break (جمعہ کے اوقات)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.fridayHours"
                  id="settings-friday-hours"
                  placeholder="09:00 AM - 11:00 PM (PKT)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <input
                  type="text"
                  [(ngModel)]="form.fridayPrayerBreak"
                  placeholder="Prayer Pause: 01:00 PM - 02:30 PM"
                  class="w-full mt-2 px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-400 text-xs focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <!-- Weekend Hours -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Saturday & Sunday Hours (ہفتہ اور اتوار)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.weekendHours"
                  id="settings-weekend-hours"
                  placeholder="10:00 AM - 11:30 PM (PKT)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <!-- Same Day Dispatch Cutoff -->
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Same-Day Courier Dispatch Cutoff (آرڈر کٹ آف ٹائم)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.orderProcessingCutoff"
                  id="settings-cutoff-time"
                  placeholder="05:00 PM (Orders after 5 PM dispatched next business day)"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Informs buyers when their shipment will leave the vault</span>
              </div>

              <!-- Public Summary Display Line -->
              <div class="md:col-span-2">
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Storefront Public Summary Display Line (سٹور پر نظر آنے والا نوٹس)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.businessHours"
                  id="settings-business-hours-summary"
                  placeholder="Mon - Sun: 9:00 AM - 10:00 PM (PKT) • Online Orders 24/7"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">This single line is rendered directly on footer, checkout drawer, and customer invoice</span>
              </div>

              <!-- Holiday Notice -->
              <div class="md:col-span-2">
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Holiday / Festive / Ramadan Schedule Notice
                </label>
                <textarea
                  [(ngModel)]="form.holidayNotice"
                  id="settings-holiday-notice"
                  rows="2"
                  placeholder="e.g. Ramadan Vault Timings: Open 10:00 AM to 01:00 AM. Eid orders dispatch cutoff is 27th Ramadan."
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                ></textarea>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 5: ADDRESS CONFIGURATION & LOGISTICS HUBS            -->
      <!-- ======================================================== -->
      @if (activeTab() === 'address') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
              <div>
                <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display flex items-center gap-2">
                  <span>📍</span>
                  <span>Physical Address & Logistics Warehouses (پتہ اور گودام کی ترتیبات)</span>
                </h3>
                <p class="text-xs text-stone-400 mt-0.5">
                  Configure primary boutique address, courier fulfillment warehouse, returns hub, and Google Maps pin.
                </p>
              </div>
              <span class="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 text-[0.625rem] font-mono font-bold uppercase">
                Courier Waybill Origin
              </span>
            </div>

            <!-- Complete Display Address (Main) -->
            <div>
              <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Complete Boutique & Head Office Address (مکمل پتہ) *
              </label>
              <textarea
                [(ngModel)]="form.storeAddress"
                id="settings-complete-address"
                rows="2"
                placeholder="Plot 42-B, Commercial Avenue, Sector Y, DHA Phase 6, Lahore, Pakistan"
                class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
              ></textarea>
              <span class="text-[0.6875rem] text-stone-400 mt-1 block">Printed on tax invoice header, customer receipts, and website footer</span>
            </div>

            <!-- Detailed Breakup -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Building / Floor / Suite
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.buildingFloor"
                  id="settings-building-floor"
                  placeholder="Executive Commercial Suites, 3rd Floor"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Street Address / Road
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.streetAddress"
                  id="settings-street-address"
                  placeholder="Plot 42-B, Commercial Avenue"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Sector / Area / District
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.areaDistrict"
                  id="settings-area-district"
                  placeholder="Sector Y, DHA Phase 6"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  City (شہر) *
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.city"
                  id="settings-city"
                  placeholder="Lahore"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Province / State (صوبہ)
                </label>
                <select
                  [(ngModel)]="form.stateProvince"
                  id="settings-province"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer"
                >
                  <option value="Punjab">Punjab</option>
                  <option value="Sindh">Sindh</option>
                  <option value="Khyber Pakhtunkhwa">Khyber Pakhtunkhwa (KPK)</option>
                  <option value="Balochistan">Balochistan</option>
                  <option value="Islamabad Capital Territory">Islamabad Capital Territory</option>
                  <option value="Azad Jammu & Kashmir">Azad Jammu & Kashmir</option>
                  <option value="Gilgit-Baltistan">Gilgit-Baltistan</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Postal Code / Zip
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.postalCode"
                  id="settings-postal-code"
                  placeholder="54792"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-mono focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Country (ملک)
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.country"
                  id="settings-country"
                  placeholder="Pakistan"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <!-- Google Maps Link -->
              <div class="md:col-span-2">
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Google Maps Location Pin URL</span>
                  @if (form.googleMapsLocationUrl) {
                    <a [href]="form.googleMapsLocationUrl" target="_blank" class="text-amber-600 dark:text-amber-400 font-bold hover:underline">
                      View On Map ↗
                    </a>
                  }
                </label>
                <input
                  type="text"
                  [(ngModel)]="form.googleMapsLocationUrl"
                  id="settings-maps-url"
                  placeholder="https://maps.google.com/?q=..."
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>

            <!-- Warehouse & Return Facilities -->
            <div class="border-t border-stone-100 dark:border-stone-800 pt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Primary Logistics Warehouse & Dispatch Hub Address
                </label>
                <textarea
                  [(ngModel)]="form.warehouseAddress"
                  id="settings-warehouse-address"
                  rows="2"
                  placeholder="Central Logistics Facility, Warehouse #14, Multan Road Industrial Estate, Lahore"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                ></textarea>
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Origin address used when booking courier pickups with TCS / Leopards</span>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Customer Returns & Quality Inspection Center Address
                </label>
                <textarea
                  [(ngModel)]="form.returnCenterAddress"
                  id="settings-return-address"
                  rows="2"
                  placeholder="U-KNOW CART Quality & Returns Processing Desk, DHA Phase 6, Lahore"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                ></textarea>
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Return shipping address provided to customers who request an exchange</span>
              </div>
            </div>

            <!-- Courier Shipping Label Card Preview -->
            <div class="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 flex items-start gap-3">
              <span class="text-2xl">📦</span>
              <div>
                <div class="text-xs font-bold uppercase tracking-wider text-stone-900 dark:text-stone-100">
                  Courier Pickup Label Preview:
                </div>
                <div class="text-xs text-stone-600 dark:text-stone-300 mt-1 font-mono">
                  <strong>SHIPPER:</strong> {{ form.storeName || 'U-KNOW CART' }}<br />
                  <strong>ADDRESS:</strong> {{ form.storeAddress }}<br />
                  <strong>CONTACT:</strong> {{ form.supportPhone }} | {{ form.supportEmail }}
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 6: SHIPPING & COURIERS                               -->
      <!-- ======================================================== -->
      @if (activeTab() === 'shipping') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display">
                🚚 Nationwide Shipping & Courier Rates (شپنگ ریٹس اور کوریئرز)
              </h3>
              <p class="text-xs text-stone-400 mt-0.5">
                Manage standard rates, urgent surcharges, and partner couriers. Delivery is never free: unset product charges fall back to the standard fee.
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Standard Nationwide Delivery Fee (PKR)
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">Rs.</span>
                  <input
                    type="number"
                    [(ngModel)]="form.standardShippingFee"
                    class="w-full pl-12 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div class="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
                <div class="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider mb-1">
                  🚫 Free Delivery Disabled
                </div>
                <p class="text-[0.6875rem] text-amber-800/80 dark:text-amber-200/80 leading-relaxed">
                  Delivery is never free. Products without a custom delivery charge automatically use the standard Rs. {{ form.standardShippingFee || 350 }} fee, and every custom product charge is shown at checkout.
                </p>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Primary Courier Partner (بنیادی کوریئر پارٹنر)
                </label>
                <select
                  [(ngModel)]="form.primaryCourier"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none cursor-pointer"
                >
                  <option value="tcs">TCS Express (Armored Air / Ground)</option>
                  <option value="leopards">Leopards Courier Service</option>
                  <option value="trax">Trax Logistics (E-Commerce COD Hub)</option>
                  <option value="callcourier">CallCourier Logistics</option>
                  <option value="postex">PostEx Fast COD</option>
                  <option value="mnp">M&P Express Logistics</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Urgent Same-Day / 24h Express Surcharge
                </label>
                <div class="relative">
                  <span class="absolute left-3.5 top-2.5 text-stone-400 font-mono text-sm">Rs.</span>
                  <input
                    type="number"
                    [(ngModel)]="form.urgentShippingFee"
                    class="w-full pl-12 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <label class="flex items-center gap-2 mt-2 text-xs text-stone-600 dark:text-stone-400 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.enableUrgentShipping" />
                  <span>Offer Urgent 24h VIP Delivery in major cities</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 7: PAYMENTS & COD                                    -->
      <!-- ======================================================== -->
      @if (activeTab() === 'payments') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display">
                💵 Cash on Delivery
              </h3>
              <p class="text-xs text-stone-400 mt-0.5">
                Advance payments are collected manually. No gateway or payment verification API is connected.
              </p>
            </div>

            <div class="space-y-4">
              <!-- Cash on Delivery -->
              <div class="p-4 rounded-xl border border-stone-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div class="font-bold text-sm text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <span>💵</span>
                    <span>Cash on Delivery (سی او ڈی)</span>
                  </div>
                  <div class="text-xs text-stone-400 mt-0.5">Allow shoppers to pay cash upon delivery across Pakistan</div>
                </div>
                <label class="flex items-center gap-2 cursor-pointer font-bold text-xs">
                  <input type="checkbox" [(ngModel)]="form.enableCOD" class="w-4 h-4" />
                  <span>{{ form.enableCOD ? 'Enabled' : 'Disabled' }}</span>
                </label>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="p-4 rounded-xl border border-stone-200 dark:border-stone-700 space-y-3">
                    <label class="flex items-center justify-between gap-3 text-xs font-bold text-stone-900 dark:text-stone-100">
                      <span>EasyPaisa manual transfer</span>
                      <input type="checkbox" [(ngModel)]="form.enableEasyPaisa" class="w-4 h-4" />
                    </label>
                    <input [(ngModel)]="form.easypaisaAccountTitle" placeholder="Account title" class="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs text-stone-900 dark:text-stone-100" />
                    <input [(ngModel)]="form.easypaisaAccountNumber" placeholder="Account number" class="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs text-stone-900 dark:text-stone-100" />
                  </div>
                  <div class="p-4 rounded-xl border border-stone-200 dark:border-stone-700 space-y-3">
                    <label class="flex items-center justify-between gap-3 text-xs font-bold text-stone-900 dark:text-stone-100">
                      <span>JazzCash manual transfer</span>
                      <input type="checkbox" [(ngModel)]="form.enableJazzCash" class="w-4 h-4" />
                    </label>
                    <input [(ngModel)]="form.jazzcashAccountTitle" placeholder="Account title" class="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs text-stone-900 dark:text-stone-100" />
                    <input [(ngModel)]="form.jazzcashAccountNumber" placeholder="Account number" class="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs text-stone-900 dark:text-stone-100" />
                  </div>
              </div>

            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 8: STOCK & ORDER CONTROLS                            -->
      <!-- ======================================================== -->
      @if (activeTab() === 'inventory') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display">
                📦 Inventory & Customer Order Rules (اسٹاک اور آرڈرز)
              </h3>
              <p class="text-xs text-stone-400 mt-0.5">
                Set minimum order amounts, customer cancellation policies, and low stock thresholds.
              </p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Low Stock Alert Threshold (units)
                </label>
                <input
                  type="number"
                  [(ngModel)]="form.lowStockThreshold"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <span class="text-[0.6875rem] text-stone-400 mt-1 block">Highlights red warnings when stock falls below this quantity</span>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Customer Cancellation Grace Period (Hours) *
                </label>
                <input
                  type="number"
                  [(ngModel)]="form.customerCancellationHours"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <span class="text-[0.6875rem] text-amber-600 dark:text-amber-400 mt-1 block">Default: 36 hours window before dispatch handover</span>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Minimum Order Amount (Rs.)
                </label>
                <input
                  type="number"
                  [(ngModel)]="form.minOrderAmount"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                  Max Allowed Quantity Per Item
                </label>
                <input
                  type="number"
                  [(ngModel)]="form.maxOrderQuantityPerItem"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 9: STOREFRONT NOTICES & MAINTENANCE                  -->
      <!-- ======================================================== -->
      @if (activeTab() === 'storefront') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display">
                📢 Storefront Announcements & Maintenance (اعلانات اور مینٹیننس موڈ)
              </h3>
            </div>

            <!-- Maintenance Mode -->
            <div class="p-4 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <div class="font-bold text-sm text-rose-800 dark:text-rose-300">Vault Maintenance Mode</div>
                  <div class="text-xs text-rose-600 dark:text-rose-400">Puts the storefront into exclusive maintenance message</div>
                </div>
                <input type="checkbox" [(ngModel)]="form.maintenanceMode" class="w-5 h-5 cursor-pointer" />
              </div>
              @if (form.maintenanceMode) {
                <textarea
                  [(ngModel)]="form.maintenanceMessage"
                  rows="2"
                  class="w-full px-3.5 py-2 rounded-xl border border-rose-300 bg-white dark:bg-stone-800 text-xs"
                ></textarea>
              }
            </div>

            <!-- Announcement Bar -->
            <div class="p-4 rounded-xl border border-stone-200 dark:border-stone-700 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <div class="font-bold text-sm text-stone-900 dark:text-stone-100">Top Header Announcement Bar</div>
                  <div class="text-xs text-stone-400">Broadcast banner visible above header navigation</div>
                </div>
                <input type="checkbox" [(ngModel)]="form.announcementBarActive" class="w-5 h-5 cursor-pointer" />
              </div>
              <textarea
                [(ngModel)]="form.announcementText"
                rows="2"
                placeholder="Announcement banner text..."
                class="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-bold"
              ></textarea>
            </div>
          </div>
        </div>
      }

      <!-- ======================================================== -->
      <!-- TAB 10: PRICE MATCH & EXTERNAL COMPARISON                -->
      <!-- ======================================================== -->
      @if (activeTab() === 'comparison') {
        <div class="space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div class="border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 class="text-base font-bold text-stone-900 dark:text-stone-100 font-luxury-display">
                🌐 Market Price Comparison Adapters (مارکیٹ پرائس میچنگ)
              </h3>
              <p class="text-xs text-stone-400 mt-0.5">
                Enable external market benchmarks against Daraz, Telemart, and PriceOye.
              </p>
            </div>

            <div class="p-4 rounded-xl border border-stone-200 dark:border-stone-700 flex items-center justify-between">
              <div>
                <div class="font-bold text-sm text-stone-900 dark:text-stone-100">External Price Comparison Engine</div>
                <div class="text-xs text-stone-400">Displays real-time Pakistan market price comparison table on product pages</div>
              </div>
              <input
                type="checkbox"
                [ngModel]="comparisonService.isEnabled()"
                (ngModelChange)="comparisonService.toggleEnabled($event)"
                class="w-5 h-5 cursor-pointer"
              />
            </div>
          </div>
        </div>
      }

    </div>
  `
})
export class AdminSettingsComponent implements OnInit {
  store = inject(StoreService);
  settingsService = inject(SettingsService);
  comparisonService = inject(ExternalProductComparisonService);
  api = inject(ApiService);

  activeTab = signal<SettingsTab>('general');
  isSaving = signal<boolean>(false);
  saveSuccessMessage = signal<string>('');

  // Each admin/seller has their own bank account. These details are attached to
  // the seller-wise advance-payment row of every order containing their products.
  sellerBankName = signal<string>(this.store.currentUser()?.bankName || '');
  sellerBankAccountTitle = signal<string>(this.store.currentUser()?.bankAccountTitle || '');
  sellerBankAccountNumber = signal<string>(this.store.currentUser()?.bankAccountNumber || '');
  sellerBankSaving = signal<boolean>(false);

  // Local working copy of the settings form
  form: StoreSettings = { ...this.settingsService.settings() };

  ngOnInit() {
    const user = this.store.currentUser();
    if (user) {
      this.sellerBankName.set(user.bankName || '');
      this.sellerBankAccountTitle.set(user.bankAccountTitle || '');
      this.sellerBankAccountNumber.set(user.bankAccountNumber || '');
    }
  }

  cleanPhone(phone: string): string {
    return (phone || '').replace(/[^0-9]/g, '');
  }

  async saveSellerBankDetails() {
    const bankName = this.sellerBankName().trim();
    const bankAccountTitle = this.sellerBankAccountTitle().trim();
    const bankAccountNumber = this.sellerBankAccountNumber().trim();
    if (!bankName || !bankAccountTitle || !bankAccountNumber) {
      this.store.addNotification('Bank Details Required', 'Bank name, account holder name, and account number are required.', 'system');
      return;
    }
    this.sellerBankSaving.set(true);
    try {
      const response = await this.api.updateProfile({ bankName, bankAccountTitle, bankAccountNumber });
      if (!response?.success || !response.user) {
        throw new Error(response?.message || 'The backend did not save your bank details.');
      }
      this.store.currentUser.update(user => user ? {
        ...user,
        bankName: response.user?.bankName,
        bankAccountTitle: response.user?.bankAccountTitle,
        bankAccountNumber: response.user?.bankAccountNumber
      } : user);
      this.store.addNotification('Bank Details Saved', 'Your seller bank details will now appear on orders for your products.', 'system');
    } catch (error) {
      this.store.addNotification('Bank Details Failed', error instanceof Error ? error.message : 'Could not save your bank details.', 'system');
    } finally {
      this.sellerBankSaving.set(false);
    }
  }

  async saveChanges() {
    this.isSaving.set(true);

    try {
      const res = await this.settingsService.saveSettingsToServer(this.form);
      
      // Update store service currency if default currency was modified
      if (this.store.currency() !== this.form.defaultCurrency) {
        this.store.setCurrency(this.form.defaultCurrency);
      }

      this.saveSuccessMessage.set('All Store Settings successfully saved to backend database! All customer storefront channels updated.');
      
      // Add notification in admin toast
      this.store.addNotification(
        'Store Settings Saved',
        `Store identity, contact info, operational hours and address saved to backend database successfully.`,
        'system'
      );

      setTimeout(() => {
        this.saveSuccessMessage.set('');
      }, 5000);
    } catch (err: any) {
      this.store.addNotification('Save Error', err?.message || 'Failed to sync with backend', 'system');
    } finally {
      this.isSaving.set(false);
    }
  }

  testBackendBinding() {
    this.saveChanges();
  }

  resetDefaults() {
    if (confirm('Are you sure you want to reset all store settings to default factory values?')) {
      this.settingsService.resetToDefaults();
      this.form = { ...this.settingsService.settings() };
      this.store.addNotification('Settings Reset', 'All store configurations reverted to default values.', 'system');
    }
  }
}
