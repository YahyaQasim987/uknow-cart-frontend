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
  templateUrl: './admin-broadcast.component.html',
  styleUrl: './admin-broadcast.component.css'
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
