import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { Product } from '../../../models/product.model';

export interface SentBroadcast {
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

interface QuickTemplate {
  name: string;
  title: string;
  message: string;
  audience: string;
  actionText: string;
  imageUrl?: string;
}

@Component({
  selector: 'app-admin-broadcast',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 pb-12">
      <!-- Title & Header Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs">
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold text-xs font-mono uppercase tracking-wider">
              Communication Center
            </span>
            <span class="text-xs text-stone-400 font-medium">• Push Notification Radar</span>
          </div>
          <h1 class="text-2xl font-bold font-luxury-display text-stone-900 dark:text-stone-100 mt-1">
            Push Broadcaster & Campaign Manager (پش نوٹیفکیشن براڈکاسٹر)
          </h1>
          <p class="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            Dispatch high-impact promotional announcements, flash sales, inventory drops, and delivery notices with live mobile device previews.
          </p>
        </div>

        <div class="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <button
            type="button"
            (click)="testSendToAdmin()"
            id="test-push-notification-btn"
            class="px-3.5 py-2 rounded-xl border border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
            title="Fire a test notification to your current screen"
          >
            <span>🔔 Test On My Screen</span>
          </button>
        </div>
      </div>

      <!-- Quick 1-Click Templates Bar -->
      <div class="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold uppercase tracking-wider font-mono text-stone-500 dark:text-stone-400">
            ⚡ Quick 1-Click Campaign Templates (فوری ٹیمپلیٹس)
          </span>
          <span class="text-[0.6875rem] text-stone-400">Click any preset to load into composer</span>
        </div>
        <div class="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          @for (tpl of quickTemplates; track tpl.name) {
            <button
              type="button"
              (click)="applyTemplate(tpl)"
              class="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-amber-500/10 hover:border-amber-500/40 border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-800 dark:text-stone-200 whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5"
            >
              <span>{{ tpl.name }}</span>
            </button>
          }
        </div>
      </div>

      <!-- Main Studio Layout: Composer (Left) & Live Device Preview + History (Right) -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6">
        
        <!-- LEFT COLUMN: The Rich Composer (7 cols on XL) -->
        <div class="xl:col-span-7 space-y-6">
          <div class="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-5">
            <div class="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
              <h3 class="font-bold text-stone-900 dark:text-stone-100 text-sm font-luxury-display flex items-center gap-2">
                <span>📢 Compose Push Notification</span>
              </h3>
              <span class="text-xs font-mono px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
                Estimated Reach: ~{{ estimatedAudienceReach().toLocaleString() }} Shoppers
              </span>
            </div>

            <!-- Target Audience Selector -->
            <div>
              <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                Target Audience Segment (کس کو بھیجنا ہے)
              </label>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                @for (seg of audienceOptions(); track seg.id) {
                  <button
                    type="button"
                    (click)="targetAudience.set(seg.id)"
                    class="p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between"
                    [class.border-amber-500]="targetAudience() === seg.id"
                    [class.bg-amber-500/10]="targetAudience() === seg.id"
                    [class.border-stone-200]="targetAudience() !== seg.id"
                    [class.dark:border-stone-700]="targetAudience() !== seg.id"
                    [class.hover:bg-stone-50]="targetAudience() !== seg.id"
                    [class.dark:hover:bg-stone-800]="targetAudience() !== seg.id"
                  >
                    <div>
                      <div class="font-bold text-stone-900 dark:text-stone-100">{{ seg.label }}</div>
                      <div class="text-[0.625rem] text-stone-500 dark:text-stone-400">{{ seg.desc }}</div>
                    </div>
                    <span class="text-[0.625rem] font-mono font-bold text-amber-700 dark:text-amber-400 shrink-0 ml-2">
                      {{ seg.count }}
                    </span>
                  </button>
                }
              </div>
            </div>

            <!-- Headline Title -->
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Notification Title / Headline *
                </label>
                <span class="text-[0.625rem] font-mono text-stone-400" [class.text-rose-500]="broadcastTitle().length > 60">
                  {{ broadcastTitle().length }}/65 chars
                </span>
              </div>
              <input
                type="text"
                [ngModel]="broadcastTitle()"
                (ngModelChange)="broadcastTitle.set($event)"
                placeholder="e.g. 🌙 Flash Vault Drop: 40% Off Certified Swiss Timepieces"
                maxlength="65"
                class="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3.5 py-2.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-amber-500 font-semibold"
              />
            </div>

            <!-- Message Body -->
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="text-xs font-bold text-stone-700 dark:text-stone-300">
                  Broadcast Message Body *
                </label>
                <span class="text-[0.625rem] font-mono text-stone-400" [class.text-rose-500]="broadcastMessage().length > 170">
                  {{ broadcastMessage().length }}/180 chars
                </span>
              </div>
              <textarea
                rows="3"
                [ngModel]="broadcastMessage()"
                (ngModelChange)="broadcastMessage.set($event)"
                placeholder="Enter compelling offer copy, promo codes, or courier status details..."
                maxlength="180"
                class="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3.5 py-2 text-xs text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-amber-500 font-normal"
              ></textarea>
            </div>

            <!-- Rich Banner Image URL -->
            <div>
              <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                Rich Banner Image URL (Optional Media Preview)
              </label>
              <input
                type="url"
                [ngModel]="bannerImageUrl()"
                (ngModelChange)="bannerImageUrl.set($event)"
                placeholder="https://images.unsplash.com/photo-..."
                class="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3.5 py-2 text-xs text-stone-900 dark:text-stone-100 focus:outline-hidden focus:border-amber-500 font-mono"
              />
            </div>

            <!-- Deep-link destination & Action Button -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  On-Tap Action / Deep Link
                </label>
                <select
                  [ngModel]="destinationType()"
                  (ngModelChange)="onDestinationChange($event)"
                  class="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-900 dark:text-stone-100 cursor-pointer"
                >
                  <option value="storefront">🏠 Main Storefront (Homepage)</option>
                  <option value="discounts">🏷️ Flash Deals & Discounts Page</option>
                  <option value="product">🛍️ Specific Featured Product</option>
                  <option value="cart">🛒 Customer Cart</option>
                  <option value="orders">🚚 Order History & Courier Tracker</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Action Button Label
                </label>
                <input
                  type="text"
                  [ngModel]="actionButtonText()"
                  (ngModelChange)="actionButtonText.set($event)"
                  placeholder="Shop Now 🛍️"
                  class="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>

            <!-- If Specific Product selected, show product picker -->
            @if (destinationType() === 'product') {
              <div class="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 space-y-2">
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Select Link Product:
                </label>
                <select
                  [ngModel]="selectedProductId()"
                  (ngModelChange)="onProductSelected($event)"
                  class="w-full bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                >
                  <option value="">-- Choose from Catalog --</option>
                  @for (prod of store.products(); track prod.id) {
                    <option [value]="prod.id">{{ prod.name }} (PKR {{ prod.price.toLocaleString() }})</option>
                  }
                </select>
              </div>
            }

            <!-- Priority & Delivery Timing -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-100 dark:border-stone-800">
              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Urgency & Notification Priority
                </label>
                <select
                  [ngModel]="notificationPriority()"
                  (ngModelChange)="notificationPriority.set($event)"
                  class="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-900 dark:text-stone-100 cursor-pointer"
                >
                  <option value="normal">Standard Priority (Regular Delivery)</option>
                  <option value="high">High Priority (Immediate Alert Sound)</option>
                  <option value="urgent">Critical Urgency (High Visibility Pin)</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Dispatch Schedule
                </label>
                <div class="w-full bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl px-3 py-2 text-xs text-stone-700 dark:text-stone-300">
                  Sent immediately to the selected registered-customer audience
                </div>
              </div>
            </div>

            <!-- Send Action Button -->
            <div class="pt-2">
              <button
                type="button"
                (click)="sendBroadcast()"
                [disabled]="!broadcastTitle().trim() || !broadcastMessage().trim() || isSending()"
                id="dispatch-broadcast-btn"
                class="w-full py-3.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-bold text-sm shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                @if (isSending()) {
                  <span class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Transmitting to {{ estimatedAudienceReach().toLocaleString() }} Shoppers...</span>
                } @else {
                  <span>🚀 Dispatch Push Broadcast to {{ estimatedAudienceReach().toLocaleString() }} Devices</span>
                }
              </button>
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN: Device Live Simulation & Broadcast Log (5 cols on XL) -->
        <div class="xl:col-span-5 space-y-6">
          
          <!-- Live Device Preview Card -->
          <div class="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-stone-900 dark:text-stone-100 text-xs font-luxury-display uppercase tracking-wider">
                📱 Live Shopper Device Simulation
              </h3>
              <div class="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-0.5 rounded-lg text-[0.625rem] font-bold">
                <button
                  type="button"
                  (click)="previewDevice.set('mobile')"
                  class="px-2 py-0.5 rounded-md transition-all cursor-pointer"
                  [class.bg-white]="previewDevice() === 'mobile'"
                  [class.dark:bg-stone-700]="previewDevice() === 'mobile'"
                  [class.shadow-2xs]="previewDevice() === 'mobile'"
                >
                  iPhone
                </button>
                <button
                  type="button"
                  (click)="previewDevice.set('android')"
                  class="px-2 py-0.5 rounded-md transition-all cursor-pointer"
                  [class.bg-white]="previewDevice() === 'android'"
                  [class.dark:bg-stone-700]="previewDevice() === 'android'"
                  [class.shadow-2xs]="previewDevice() === 'android'"
                >
                  Android
                </button>
              </div>
            </div>

            <!-- Mock Phone Lock Screen Notification Card -->
            <div class="bg-stone-950 text-white p-4 rounded-3xl shadow-xl border border-stone-800 relative overflow-hidden">
              <!-- Notch & Clock Header -->
              <div class="flex items-center justify-between text-[0.6875rem] text-stone-400 pb-3 border-b border-stone-800/80 font-mono">
                <span>9:41</span>
                <div class="w-16 h-3.5 bg-stone-900 rounded-full mx-auto"></div>
                <span>5G 100%</span>
              </div>

              <!-- Push Notification Popup Card -->
              <div class="mt-4 p-3.5 rounded-2xl bg-stone-900/90 backdrop-blur-md border border-stone-700/80 shadow-2xl space-y-2">
                <!-- App header -->
                <div class="flex items-center justify-between">
                  <div class="flex items-center gap-2">
                    <div class="w-5 h-5 rounded-md bg-amber-500 text-stone-950 font-black text-[0.5625rem] flex items-center justify-center">
                      UK
                    </div>
                    <span class="text-xs font-bold uppercase tracking-wider text-stone-200">U-KNOW CART</span>
                  </div>
                  <span class="text-[0.625rem] text-stone-400 font-mono">Just now</span>
                </div>

                <!-- Title & Body -->
                <div>
                  <div class="text-xs font-bold text-white line-clamp-1">
                    {{ broadcastTitle() || '🌙 Notification Headline Preview' }}
                  </div>
                  <div class="text-[0.6875rem] text-stone-300 mt-0.5 line-clamp-2">
                    {{ broadcastMessage() || 'Your broadcast body copy will render here in real-time across customer lock screens.' }}
                  </div>
                </div>

                <!-- Rich Media Banner Image Attachment -->
                @if (bannerImageUrl()) {
                  <div class="rounded-xl overflow-hidden aspect-video w-full bg-stone-800 relative">
                    <img
                      [src]="bannerImageUrl()"
                      alt="Banner Preview"
                      class="w-full h-full object-cover"
                      referrerpolicy="no-referrer"
                    />
                  </div>
                }

                <!-- Action Button in notification -->
                @if (actionButtonText()) {
                  <div class="pt-1 flex justify-end">
                    <span class="px-3 py-1 rounded-lg bg-amber-500 text-stone-950 text-[0.625rem] font-bold uppercase tracking-wider">
                      {{ actionButtonText() }}
                    </span>
                  </div>
                }
              </div>

              <div class="text-center pt-4 text-[0.625rem] text-stone-500">
                Swipe up or tap to open in U-KNOW CART
              </div>
            </div>

            <!-- Projected Delivery Meter -->
            <div class="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <span class="text-[0.625rem] text-stone-400 block">Deliverability</span>
                <strong class="text-emerald-600 dark:text-emerald-400 font-mono">98.8%</strong>
              </div>
              <div>
                <span class="text-[0.625rem] text-stone-400 block">Projected CTR</span>
                <strong class="text-amber-600 dark:text-amber-400 font-mono">11.4%</strong>
              </div>
              <div>
                <span class="text-[0.625rem] text-stone-400 block">Speed</span>
                <strong class="text-stone-700 dark:text-stone-300 font-mono">&lt; 3.2s</strong>
              </div>
            </div>
          </div>

          <!-- Sent History & Campaign Analytics -->
          <div class="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="font-bold text-stone-900 dark:text-stone-100 text-sm font-luxury-display">
                  Dispatched Campaigns Log (براڈکاسٹ ہسٹری)
                </h3>
                <span class="text-xs text-stone-400 font-mono">{{ broadcastHistory().length }} Campaigns Sent</span>
              </div>
            </div>

            <div class="space-y-3 max-h-[28.75rem] overflow-y-auto no-scrollbar">
              @for (item of broadcastHistory(); track item.id) {
                <div class="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800 space-y-2">
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="font-bold text-stone-900 dark:text-stone-100 text-xs truncate">
                        {{ item.title }}
                      </div>
                      <span class="text-[0.625rem] text-stone-400 font-mono">{{ item.sentAt }}</span>
                    </div>
                    <span
                      class="px-2 py-0.5 rounded-md text-[0.5625rem] font-mono font-bold uppercase shrink-0"
                      [class.bg-rose-100]="item.priority === 'urgent'"
                      [class.text-rose-800]="item.priority === 'urgent'"
                      [class.bg-amber-100]="item.priority === 'high'"
                      [class.text-amber-800]="item.priority === 'high'"
                      [class.bg-stone-200]="item.priority === 'normal'"
                      [class.text-stone-700]="item.priority === 'normal'"
                    >
                      {{ item.priority }}
                    </span>
                  </div>

                  <p class="text-xs text-stone-600 dark:text-stone-300 line-clamp-2">
                    {{ item.message }}
                  </p>

                  <div class="flex items-center justify-between pt-1 border-t border-stone-200 dark:border-stone-800 text-[0.625rem] font-mono">
                    <span class="text-stone-500">
                      Audience: <strong class="text-stone-700 dark:text-stone-300">{{ item.audienceLabel }}</strong>
                    </span>
                    <span class="text-emerald-700 dark:text-emerald-400">
                      {{ item.recipientsCount.toLocaleString() }} Sent • {{ item.clicksCount }} Clicks ({{ item.clickThroughRate }})
                    </span>
                  </div>

                  <!-- Quick Action: Resend / Duplicate -->
                  <div class="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      (click)="duplicateCampaign(item)"
                      class="px-2.5 py-1 rounded-lg bg-stone-200 dark:bg-stone-700 text-stone-800 dark:text-stone-200 hover:bg-amber-500 hover:text-white text-[0.625rem] font-bold transition-all cursor-pointer"
                      title="Load this campaign into composer to resend"
                    >
                      ↺ Duplicate
                    </button>
                    <button
                      type="button"
                      (click)="deleteHistoryItem(item.id)"
                      class="px-2.5 py-1 rounded-lg text-stone-400 hover:text-rose-600 text-[0.625rem] transition-all cursor-pointer"
                      title="Delete log entry"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class AdminBroadcastComponent {
  store = inject(StoreService);

  // Form State
  broadcastTitle = signal<string>('');
  broadcastMessage = signal<string>('');
  bannerImageUrl = signal<string>('');
  targetAudience = signal<string>('all');
  destinationType = signal<string>('discounts');
  selectedProductId = signal<string>('');
  actionButtonText = signal<string>('Shop Vault 🛍️');
  notificationPriority = signal<'normal' | 'high' | 'urgent'>('high');
  previewDevice = signal<'mobile' | 'android'>('mobile');
  isSending = signal<boolean>(false);

  // Audience Segments
  audienceOptions = computed(() => {
    const counts = this.store.adminBroadcastAudienceCounts();
    return [
      { id: 'all', label: 'All Registered Customers', desc: 'Active customer accounts', count: counts['all'] ?? 0 },
      { id: 'vip', label: 'Royal Patrons & High VIPs', desc: 'Customers with lifetime spend of at least PKR 50,000', count: counts['vip'] ?? 0 },
      { id: 'active_orders', label: 'Active In-Transit Buyers', desc: 'Customers with an order awaiting delivery', count: counts['active_orders'] ?? 0 },
      { id: 'abandoned_cart', label: 'Cart Abandoners', desc: 'Signed-in customers with cart items', count: counts['abandoned_cart'] ?? 0 },
      { id: 'karachi_lahore', label: 'Metro Hubs (KHI / LHR / ISB)', desc: 'Customers in Karachi, Lahore, or Islamabad', count: counts['karachi_lahore'] ?? 0 }
    ];
  });

  quickTemplates: QuickTemplate[] = [
    {
      name: '⚡ Flash Sale 40% Off',
      title: '⚡ Midnight Gala: Up to 40% Off Select Vault Chronographs',
      message: 'Limited inventory released for the next 6 hours. Complimentary nationwide insured delivery applies.',
      audience: 'all',
      actionText: 'View Flash Deals ⚡',
      imageUrl: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?q=80&w=1200&auto=format&fit=crop'
    },
    {
      name: '🚚 Free Armored Delivery',
      title: '🚚 Free Nationwide Insured Delivery All Weekend',
      message: 'Zero shipping fees across Karachi, Lahore, Islamabad, and 200+ cities in Pakistan on orders over PKR 2,500.',
      audience: 'all',
      actionText: 'Shop Essentials 🛍️'
    },
    {
      name: '🛒 Abandoned Cart Voucher',
      title: '🛒 Did you forget your luxury items?',
      message: 'Your selected pieces are reserved in your basket. Complete checkout today to secure current vault prices.',
      audience: 'abandoned_cart',
      actionText: 'Checkout Now 💳'
    },
    {
      name: '💎 Antwerp Diamonds Drop',
      title: '💎 Exclusive Antwerp Solitaires Restocked',
      message: 'New certified 18K white gold diamond pendants and solitaires now in our private VIP salon.',
      audience: 'vip',
      actionText: 'Private Viewing 💎',
      imageUrl: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?q=80&w=1200&auto=format&fit=crop'
    },
    {
      name: '🌙 Ramadan Mubarak Gift',
      title: '🌙 Ramadan Kareem from U-KNOW CART',
      message: 'Receive a complimentary artisanal Oud sample decant with every luxury watch or fragrance order.',
      audience: 'all',
      actionText: 'Claim Gift 🎁'
    }
  ];

  broadcastHistory = computed(() => this.store.adminBroadcasts());

  estimatedAudienceReach = computed(() => {
    return this.store.adminBroadcastAudienceCounts()[this.targetAudience()] || 0;
  });

  applyTemplate(tpl: QuickTemplate) {
    this.broadcastTitle.set(tpl.title);
    this.broadcastMessage.set(tpl.message);
    this.targetAudience.set(tpl.audience);
    this.actionButtonText.set(tpl.actionText);
    if (tpl.imageUrl) {
      this.bannerImageUrl.set(tpl.imageUrl);
    } else {
      this.bannerImageUrl.set('');
    }
    this.store.addNotification('Template Loaded ⚡', `"${tpl.name}" loaded into composer.`);
  }

  onDestinationChange(dest: string) {
    this.destinationType.set(dest);
    if (dest === 'storefront') this.actionButtonText.set('Visit Storefront 🏠');
    else if (dest === 'discounts') this.actionButtonText.set('Claim Deal 🏷️');
    else if (dest === 'cart') this.actionButtonText.set('Open Cart 🛒');
    else if (dest === 'orders') this.actionButtonText.set('Track Courier 🚚');
    else if (dest === 'product') this.actionButtonText.set('Buy Now 🛍️');
  }

  onProductSelected(prodId: string) {
    this.selectedProductId.set(prodId);
    const prod = this.store.products().find(p => p.id === prodId);
    if (prod) {
      this.broadcastTitle.set(`✨ ${prod.name} Featured Special`);
      this.actionButtonText.set(`Shop PKR ${prod.price.toLocaleString()} 🛍️`);
      if (prod.images && prod.images.length > 0) {
        this.bannerImageUrl.set(prod.images[0]);
      }
    }
  }

  testSendToAdmin() {
    const title = this.broadcastTitle().trim() || '🔔 Test Broadcast';
    const msg = this.broadcastMessage().trim() || 'This is a test notification fired directly to your admin screen.';
    this.store.addNotification(title, msg, { type: 'announcement', audience: 'all' });
  }

  async sendBroadcast() {
    const title = this.broadcastTitle().trim();
    const msg = this.broadcastMessage().trim();
    if (!title || !msg) return;

    this.isSending.set(true);
    try {
      const audience = this.targetAudience();
      const selectedProduct = this.store.products().find(product => product.id === this.selectedProductId());
      const actionUrl = this.destinationType() === 'product' && selectedProduct
        ? `/products/${selectedProduct.id}`
        : this.destinationType() === 'cart'
          ? '/cart'
          : this.destinationType() === 'orders'
            ? '/profile?tab=orders'
            : '/shop';
      await this.store.sendAdminBroadcast({
        title,
        message: msg,
        audience,
        audienceLabel: this.audienceOptions().find(option => option.id === audience)?.label || 'Registered customers',
        priority: this.notificationPriority(),
        imageUrl: this.bannerImageUrl().trim() || undefined,
        actionText: this.actionButtonText().trim() || undefined,
        actionUrl
      });
    } finally {
      this.isSending.set(false);
    }
  }

  duplicateCampaign(item: SentBroadcast) {
    this.broadcastTitle.set(item.title);
    this.broadcastMessage.set(item.message);
    this.targetAudience.set(item.audience);
    this.notificationPriority.set(item.priority);
    if (item.imageUrl) this.bannerImageUrl.set(item.imageUrl);
    if (item.actionText) this.actionButtonText.set(item.actionText);
    this.store.addNotification('Campaign Duplicated', 'Campaign parameters loaded into composer for editing or resending.');
  }

  async deleteHistoryItem(id: string) {
    await this.store.deleteAdminBroadcast(id);
  }
}
