import { Injectable, OnDestroy, effect, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { ApiService } from './api.service';
import { StoreService } from './store.service';
import { AdsService } from './ads.service';
import { TaxService } from './tax.service';
import { SettingsService } from './settings.service';
import { OrderStatus } from '../models/order.model';
import { HttpCacheService } from './http-cache.service';

export interface AdminDataChangedEvent {
  resource?: string;
  timestamp?: string;
}

interface OrderStatusEvent {
  orderId: string;
  previousStatus?: string;
  newStatus?: OrderStatus;
  deleted?: boolean;
  reason?: string;
  courierPartner?: string;
  trackingNumber?: string;
  deliveredAt?: string;
  paymentStatus?: string;
  timestamp?: string;
}

// Bridges the backend Socket.IO gateway to the store so customers see admin
// status changes (confirm / packing / courier / delivered / cancelled) live.
@Injectable({ providedIn: 'root' })
export class RealtimeService implements OnDestroy {
  private store = inject(StoreService);
  private api = inject(ApiService);
  private ads = inject(AdsService);
  private tax = inject(TaxService);
  private settings = inject(SettingsService);
  private httpCache = inject(HttpCacheService);
  private socket: Socket | null = null;
  private activeToken: string | null = null;
  private joinedRooms = new Set<string>();
  private pendingRooms = new Set<string>();
  private adminRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private adminRefreshRunning = false;
  private adminRefreshQueued = false;
  private storefrontRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  readonly adminDataChanged = new Subject<AdminDataChangedEvent>();

  constructor() {
    effect(() => {
      const user = this.store.currentUser();
      const token = this.api.token();
      if (typeof window === 'undefined') return;
      this.connect(user && token ? token : null);
    });

    effect(() => {
      const orderIds = this.store.orders().map(o => o.id);
      const role = this.store.currentUser()?.role;
      if (role && role !== 'customer') return;
      this.syncOrderRooms(orderIds);
    });
  }

  private connect(token: string | null): void {
    if (this.socket && this.activeToken === token) return;
    this.disconnect();
    this.activeToken = token;

    const socket = io(window.location.origin, {
      auth: token ? { token } : {},
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 2000
    });
    this.socket = socket;

    socket.on('connect', () => {
      // Reconnected after a network drop: prefer fresh reads over the old cache.
      this.httpCache.clear();
      this.store.invalidateStoreCaches('all');
      this.joinedRooms.clear();
      this.pendingRooms.clear();
      const role = this.store.currentUser()?.role;
      if (role) {
        void this.store.loadNotifications().catch(error => {
          console.error('[Notifications realtime] Failed to load notifications on connect', error);
        });
      }
      if (role === 'customer') {
        this.syncOrderRooms(this.store.orders().map(o => o.id));
        void this.store.refreshCustomerOrders();
      } else if (role === 'admin') {
        this.scheduleAdminRefresh();
      } else {
        this.syncOrderRooms(this.store.orders().map(o => o.id));
      }
    });

    socket.on('orders:status_changed', (payload: OrderStatusEvent) => this.handleStatusChange(payload));
    socket.on('orders:status_changed', () => {
      if (this.store.currentUser()?.role === 'admin') this.scheduleAdminRefresh();
    });
    socket.on('connect_error', error => {
      console.error('[Orders realtime] Socket connection failed', {
        message: error.message,
        origin: window.location.origin
      });
    });

    socket.on('orders:new', () => {
      this.httpCache.invalidateResourceNames(['orders', 'analytics', 'inventory']);
      if (this.store.currentUser()?.role === 'admin') {
        this.scheduleAdminRefresh();
      }
    });
    socket.on('notifications:new', () => {
      this.httpCache.invalidateForResource('notifications');
      void this.store.loadNotifications().catch(error => {
        console.error('[Notifications realtime] Failed to refresh notifications', error);
      });
    });
    // These must stay at socket level - registering them inside the
    // notifications handler above meant they only existed after a notification.
    socket.on('inventory:stock_changed', () => this.scheduleStorefrontRefresh('inventory'));
    socket.on('storefront:data_changed', (event: AdminDataChangedEvent) => {
      this.scheduleStorefrontRefresh(event?.resource || 'products');
    });

    socket.on('admin:data_changed', (event: AdminDataChangedEvent) => {
      if (this.store.currentUser()?.role !== 'admin') return;
      this.adminDataChanged.next(event || {});
      this.scheduleAdminRefresh();
    });
  }

  private scheduleAdminRefresh(): void {
    this.httpCache.clear();
    if (this.adminRefreshTimer) clearTimeout(this.adminRefreshTimer);
    this.adminRefreshTimer = setTimeout(() => {
      this.adminRefreshTimer = null;
      void this.refreshAdminData();
    }, 250);
  }

  private scheduleStorefrontRefresh(resource: string): void {
    this.httpCache.invalidateForResource(resource);
    this.store.invalidateStoreCaches(resource);
    if (this.storefrontRefreshTimer) clearTimeout(this.storefrontRefreshTimer);
    this.storefrontRefreshTimer = setTimeout(() => {
      this.storefrontRefreshTimer = null;
      void this.refreshStorefrontData(resource);
    }, 250);
  }

  private async refreshStorefrontData(resource: string): Promise<void> {
    const tasks: Promise<unknown>[] = [];
    if (['products', 'categories', 'brands', 'discounts', 'reviews', 'inventory'].includes(resource)) {
      tasks.push(this.store.refreshStorefrontCatalog());
    }
    if (['categories', 'brands'].includes(resource)) {
      tasks.push(this.store.loadCatalogMetadata());
    }
    if (resource === 'banners') tasks.push(this.store.loadStorefrontBanners());
    if (resource === 'settings') tasks.push(this.settings.loadLiveSettings());
    if (resource === 'tax') tasks.push(this.tax.loadSlabs());
    if (resource === 'ads') tasks.push(this.ads.loadLiveAds());
    if (resource === 'deals') tasks.push(this.store.loadDeals());
    const results = await Promise.allSettled(tasks);
    results.forEach(result => {
      if (result.status === 'rejected') {
        console.error(`[Storefront realtime] Failed to refresh ${resource}`, result.reason);
      }
    });
  }

  private async refreshAdminData(): Promise<void> {
    if (this.store.currentUser()?.role !== 'admin') return;
    if (this.adminRefreshRunning) {
      this.adminRefreshQueued = true;
      return;
    }

    this.adminRefreshRunning = true;
    try {
      const results = await Promise.allSettled([
        this.store.loadAdminData({ force: true }),
        this.ads.loadLiveAds(),
        this.tax.loadSlabs()
      ]);
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          const resource = ['admin data', 'ads', 'tax slabs'][index];
          console.error(`[Admin realtime] Failed to refresh ${resource}`, result.reason);
        }
      });
    } finally {
      this.adminRefreshRunning = false;
      if (this.adminRefreshQueued) {
        this.adminRefreshQueued = false;
        this.scheduleAdminRefresh();
      }
    }
  }

  private disconnect(): void {
    if (this.adminRefreshTimer) {
      clearTimeout(this.adminRefreshTimer);
      this.adminRefreshTimer = null;
    }
    this.adminRefreshQueued = false;
    if (this.storefrontRefreshTimer) {
      clearTimeout(this.storefrontRefreshTimer);
      this.storefrontRefreshTimer = null;
    }
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.joinedRooms.clear();
    this.pendingRooms.clear();
    this.activeToken = null;
  }

  private syncOrderRooms(orderIds: string[]): void {
    if (!this.socket?.connected) return;
    const desired = new Set(orderIds.map(id => `order:${id}`));
    for (const room of this.joinedRooms) {
      if (!desired.has(room)) {
        this.socket.emit('leave', room);
        this.joinedRooms.delete(room);
        this.pendingRooms.delete(room);
      }
    }
    for (const room of desired) {
      if (!this.joinedRooms.has(room) && !this.pendingRooms.has(room)) {
        this.pendingRooms.add(room);
        const orderId = room.slice('order:'.length);
        const guestToken = this.store.getGuestOrderToken(orderId)?.token;
        this.socket.emit('join', room, { guestToken }, (response: { success?: boolean; message?: string }) => {
          this.pendingRooms.delete(room);
          if (response?.success) {
            if (this.store.orders().some(order => `order:${order.id}` === room)) {
              this.joinedRooms.add(room);
            } else {
              this.socket?.emit('leave', room);
            }
          } else {
            console.error('[Orders realtime] Could not subscribe to order updates', {
              room,
              message: response?.message || 'The server did not confirm the subscription.'
            });
          }
        });
      }
    }
  }

  private handleStatusChange(event: OrderStatusEvent): void {
    this.httpCache.invalidateResourceNames(['orders', 'analytics', 'inventory']);
    const user = this.store.currentUser();
    if (!event?.orderId) return;
    if (event.deleted) {
      if (!user || user.role === 'customer') {
        this.store.applyRealtimeOrderDeleted(event.orderId);
      } else if (user.role === 'admin') {
        this.scheduleAdminRefresh();
      }
      return;
    }
    if (user && user.role !== 'customer') return;
    if (!event.newStatus) return;
    const order = this.store.orders().find(o => o.id === event.orderId);
    if (!order) {
      void this.store.refreshCustomerOrders();
      return;
    }

    this.store.applyRealtimeOrderStatus(event.orderId, event.newStatus, {
      courierPartner: event.courierPartner,
      trackingNumber: event.trackingNumber,
      deliveredAt: event.deliveredAt,
      paymentStatus: event.paymentStatus
    });

    const id = event.orderId;
    const messages: Record<OrderStatus, { title: string; message: string }> = {
      placed: { title: 'Order Placed', message: `Aap ka order #${id} place ho gaya hai.` },
      confirmed: { title: 'Order Confirmed', message: `Aap ka order #${id} accept kar liya gaya hai. Hum jald hi packing shuru karenge.` },
      processing: { title: 'Packing Shuru', message: `Aap ke order #${id} ki packing / processing shuru ho gayi hai.` },
      courier_assigned: { title: 'Courier Assigned', message: `Aap ka order #${id} ${event.courierPartner || 'courier'} ko assign kar diya gaya hai.${event.trackingNumber ? ` Tracking: ${event.trackingNumber}` : ''}` },
      shipped: { title: 'Order Dispatched', message: `Aap ka order #${id} courier ke paas dispatch ho chuka hai — ab raaste mein hai.` },
      delivered: { title: 'Order Delivered', message: `Aap ka order #${id} deliver ho gaya hai! Ab aap is product ka 30-second video review de sakte hain.` },
      cancelled: { title: 'Order Cancelled', message: `Aap ka order #${id} cancel kar diya gaya hai.${event.reason ? ` Wajah: ${event.reason}` : ''}` },
      returned: { title: 'Order Returned', message: `Aap ke order #${id} ki return process ho gayi hai.` },
      expired: { title: 'Order Expired', message: `Aap ka order #${id} payment proof submit na hone ki wajah se expire ho gaya hai.` }
    };
    const notification = messages[event.newStatus];
    if (notification) {
      this.store.addNotification(notification.title, notification.message, {
        type: 'order',
        audience: 'customer',
        orderId: id
      });
    }
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.adminDataChanged.complete();
  }
}