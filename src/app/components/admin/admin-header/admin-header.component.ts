import { Component, inject, signal, computed, effect, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { StoreService } from '../../../services/store.service';
import { AppNotification } from '../../../models/product.model';

@Component({
  selector: 'app-admin-header',
  imports: [CommonModule, RouterLink],
  templateUrl: './admin-header.component.html',
  styleUrl: './admin-header.component.css',
  host: {
    '(document:click)': 'onDocumentClick($event)'
  }
})
export class AdminHeaderComponent implements OnDestroy {
  store = inject(StoreService);
  router = inject(Router);

  isNotifDropdownOpen = signal<boolean>(false);
  activeNotifFilter = signal<'all' | 'orders'>('all');

  filteredNotifications = computed(() => {
    const list = this.store.notifications();
    if (this.activeNotifFilter() === 'orders') {
      return list.filter(n => n.type === 'order');
    }
    return list;
  });

  constructor() {
    effect(() => {
      const open = this.isNotifDropdownOpen();
      if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        const isMobileOrTablet = window.innerWidth < 1024;
        if (open && isMobileOrTablet) {
          document.body.style.overflow = 'hidden';
          document.documentElement.style.overflow = 'hidden';
          document.body.style.touchAction = 'none';
        } else {
          document.body.style.overflow = '';
          document.documentElement.style.overflow = '';
          document.body.style.touchAction = '';
        }
      }
    });
  }

  ngOnDestroy() {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.style.touchAction = '';
    }
  }

  toggleNotifDropdown(event: Event) {
    event.stopPropagation();
    this.isNotifDropdownOpen.update(v => !v);
  }

  closeNotifDropdown() {
    this.isNotifDropdownOpen.set(false);
    if (typeof window !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    if (target && !target.closest('#admin-notif-container') && !target.closest('#admin-notif-modal')) {
      this.closeNotifDropdown();
    }
  }

  viewOrder(notif: AppNotification) {
    void this.store.markNotificationRead(notif.id);
    this.closeNotifDropdown();
    if (!notif.orderId) return;

    // Jump straight to the Orders tab with this order typed into the search box,
    // so the table narrows to that single order.
    this.store.adminOrderSearchQuery.set(notif.orderId);
    this.store.adminOrderStatusFilter.set('all');
    this.store.adminSelectedOrderId.set(notif.orderId);
    this.store.adminTab.set('orders');
    this.store.activeView.set('admin');
    void this.router.navigate(['/u-know/admin-panel/orders']);
  }

  markAllRead() {
    this.store.markAllNotificationsRead();
  }

  clearAll() {
    this.store.clearAllNotifications();
  }

  refreshCurrentPage() {
    void this.store.refreshAdminTab();
  }

  goToStorefront() {
    this.store.setActiveView('store');
    this.router.navigate(['/']);
  }
}
