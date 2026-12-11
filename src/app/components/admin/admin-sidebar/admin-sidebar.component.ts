import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService } from '../../../services/store.service';
import { SettingsService } from '../../../services/settings.service';
import { AdsService } from '../../../services/ads.service';

export type AdminSectionId = 
  | 'overview' 
  | 'products' 
  | 'banners_promo'
  | 'ads_manager'
  | 'orders' 
  | 'expense_calculator'
  | 'categories' 
  | 'variants' 
  | 'discounts' 
  | 'deals'
  | 'inventory' 
  | 'sales' 
  | 'fraud'
  | 'analytics'
  | 'customers' 
  | 'reviews'
  | 'partners_tax'
  | 'broadcast' 
  | 'settings'
  | 'couriers'
  | 'payment_policies'
  | 'seo';

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  icon: string;
  badge?: string | number;
  badgeColor?: string;
}

export interface AdminNavGroup {
  groupTitle: string;
  items: AdminNavItem[];
}

@Component({
  selector: 'app-admin-sidebar',
  imports: [CommonModule],
  templateUrl: './admin-sidebar.component.html',
  styleUrl: './admin-sidebar.component.css',
  host: {
    class: 'block shrink-0 lg:transition-[width] lg:duration-300',
    '[class.lg:w-72]': '!isCollapsed()',
    '[class.lg:w-20]': 'isCollapsed()'
  }
})
export class AdminSidebarComponent {
  store = inject(StoreService);
  settings = inject(SettingsService);
  router = inject(Router);
  adsService = inject(AdsService);

  // Angular Inputs matching React props (with fallback to store state)
  activeSection = input<AdminSectionId>();
  isCollapsedInput = input<boolean | undefined>(undefined, { alias: 'isCollapsed' });
  isMobileOpenInput = input<boolean | undefined>(undefined, { alias: 'isMobileOpen' });
  pendingOrdersCount = input<number | undefined>(undefined);
  lowStockCount = input<number | undefined>(undefined);
  totalProductsCount = input<number | undefined>(undefined);

  // Angular Outputs matching React callbacks
  selectSection = output<AdminSectionId>();
  toggleCollapse = output<void>();
  closeMobile = output<void>();

  // Internal Signals for local overrides
  localCollapsed = signal<boolean>(false);
  isDesktop = signal<boolean>(typeof window !== 'undefined' ? window.innerWidth >= 1024 : true);

  constructor() {
    if (typeof window !== 'undefined') {
      const updateDesktop = () => {
        this.isDesktop.set(window.innerWidth >= 1024);
      };
      updateDesktop();
      window.addEventListener('resize', updateDesktop);
    }

    // Mobile/tablet drawer khula ho to peeche ka page scroll na ho
    effect((onCleanup) => {
      if (typeof document === 'undefined') return;
      if (this.isMobileOpen() && !this.isDesktop()) {
        document.body.style.overflow = 'hidden';
        onCleanup(() => (document.body.style.overflow = ''));
      }
    });
  }

  isCollapsed = computed<boolean>(() => {
    // Crucial: On mobile / drawer view, the sidebar must NEVER be collapsed.
    // It must always show full width with titles, labels, badges, and actions!
    if (!this.isDesktop() || this.isMobileOpen()) {
      return false;
    }
    const prop = this.isCollapsedInput();
    return prop !== undefined ? prop : this.localCollapsed();
  });

  isMobileOpen = computed<boolean>(() => {
    const prop = this.isMobileOpenInput();
    return prop !== undefined ? prop : this.store.adminSidebarOpen();
  });

  currentSection = computed<AdminSectionId>(() => {
    if (this.activeSection()) {
      return this.activeSection()!;
    }
    const tab = this.store.adminTab();
    if (tab === 'tax') return 'partners_tax';
    return tab as AdminSectionId;
  });

  pendingOrders = computed<number>(() => {
    return this.pendingOrdersCount() ?? this.store.pendingOrdersCount();
  });

  lowStock = computed<number>(() => {
    if (this.lowStockCount() !== undefined) return this.lowStockCount()!;
    return this.store.inventoryLevels().filter(item => Number(item.available_stock) <= 5).length;
  });

  totalProducts = computed<number>(() => {
    if (this.totalProductsCount() !== undefined) return this.totalProductsCount()!;
    return this.store.inventoryLevels().filter(item => item.item_type === 'product').length;
  });

  navGroups = computed<AdminNavGroup[]>(() => {
    const productsCount = this.totalProducts();
    const lowStock = this.lowStock();
    const pendingOrders = this.pendingOrders();
    const saleItemsCount = this.store.products().filter(p => p.originalPrice && p.originalPrice > p.price).length;

    return [
      {
        groupTitle: 'CORE',
        items: [
          {
            id: 'overview',
            label: 'Dashboard',
            icon: 'layout-dashboard'
          }
        ]
      },
      {
        groupTitle: 'CATALOG',
        items: [
          {
            id: 'products',
            label: 'Products',
            icon: 'package',
            badge: productsCount,
            badgeColor: 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300'
          },
          {
            id: 'categories',
            label: 'Categories & Brands',
            icon: 'tag'
          },
          {
            id: 'variants',
            label: 'Variant Manager',
            icon: 'layers'
          },
          {
            id: 'inventory',
            label: 'Inventory',
            icon: 'alert-triangle',
            badge: lowStock > 0 ? `${lowStock} Low` : undefined,
            badgeColor: 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold'
          }
        ]
      },
      {
        groupTitle: 'SALES',
        items: [
          {
            id: 'orders',
            label: 'Orders',
            icon: 'shopping-bag',
            badge: pendingOrders > 0 ? `${pendingOrders} New` : undefined,
            badgeColor: 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold animate-pulse'
          },
          {
            id: 'expense_calculator',
            label: 'Expense Calculator',
            icon: 'calculator'
          },
          {
            id: 'reviews',
            label: 'Client Reviews',
            icon: 'image'
          }
        ]
      },
      {
        groupTitle: 'MARKETING',
        items: [
          {
            id: 'ads_manager',
            label: 'Ads Manager 🎯',
            icon: 'target',
            badge: `${this.adsService.ads().filter(a => a.status === 'active').length} Live`,
            badgeColor: 'bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 font-bold'
          },
          {
            id: 'banners_promo',
            label: 'Banners & Promos',
            icon: 'image',
            badge: `${this.store.promoCards().length} Cards`,
            badgeColor: 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
          },
          {
            id: 'discounts',
            label: 'Discounts',
            icon: 'percent',
            badge: saleItemsCount > 0 ? `${saleItemsCount} Sale` : undefined,
            badgeColor: 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold'
          },
          {
            id: 'deals',
            label: 'Bundle Deals 🎁',
            icon: 'percent'
          },
          {
            id: 'seo',
            label: 'SEO Control Center 🚀',
            icon: 'search',
            badge: 'Audit 96%',
            badgeColor: 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold'
          }
        ]
      },
      {
        groupTitle: 'CUSTOMERS',
        items: [
          {
            id: 'customers',
            label: 'Customers & VIPs',
            icon: 'users',
            badge: `${this.store.orders().length} Buyers`,
            badgeColor: 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
          }
        ]
      },
      {
        groupTitle: 'FINANCE',
        items: [
          {
            id: 'sales',
            label: 'Sales',
            icon: 'bar-chart-3'
          },
          {
            id: 'partners_tax',
            label: 'Tax Calculator (FBR) ⚖️',
            icon: 'scale',
            badge: 'PKR 600K Free',
            badgeColor: 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold text-[0.5625rem]'
          }
        ]
      },
      {
        groupTitle: 'PAYMENTS',
        items: [
          {
            id: 'payment_policies',
            label: 'Advance Policies 💳',
            icon: 'credit-card',
            badge: this.store.paymentPolicies().cityPolicies.length > 0
              ? `${this.store.paymentPolicies().cityPolicies.length} Cities`
              : 'Global',
            badgeColor: 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold'
          }
        ]
      },
      {
        groupTitle: 'ANALYTICS & SECURITY',
        items: [
          {
            id: 'analytics',
            label: 'Analytics',
            icon: 'bar-chart-3'
          },
          {
            id: 'fraud',
            label: 'Fraud Radar',
            icon: 'shield',
            badge: `${this.store.blacklistedCities().length} Blocked`,
            badgeColor: 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 font-bold'
          }
        ]
      },
      {
        groupTitle: 'SYSTEM',
        items: [
          {
            id: 'broadcast',
            label: 'Push Broadcaster',
            icon: 'bell'
          },
          {
            id: 'couriers',
            label: 'Couriers',
            icon: 'truck'
          },
          {
            id: 'settings',
            label: 'Store Settings',
            icon: 'settings'
          }
        ]
      }
    ];
  });

  handleNavClick(id: AdminSectionId) {
    this.selectSection.emit(id);
    this.handleCloseMobile();

    // Route to store tabs and update URL: /u-know/admin-panel/:tab
    if (id === 'overview') {
      this.store.setAdminTab('overview');
    } else if (id === 'products') {
      this.store.setAdminTab('products');
    } else if (id === 'ads_manager') {
      this.store.setAdminTab('ads_manager');
      this.store.addNotification('Ads Manager 🎯', 'Storefront promotional placements, schedules and ad campaigns');
    } else if (id === 'banners_promo') {
      this.store.setAdminTab('banners_promo');
      this.store.addNotification('Banners & Promos Studio 🎨', 'Homepage banners and dual promo cards manager opened');
    } else if (id === 'orders') {
      this.store.setAdminTab('orders');
    } else if (id === 'expense_calculator') {
      this.store.setAdminTab('expense_calculator');
      this.store.addNotification('Expense Calculator 🧮', 'Business expenses, additional income & net profit calculator loaded');
    } else if (id === 'reviews') {
      this.store.setAdminTab('reviews');
    } else if (id === 'categories') {
      this.store.setAdminTab('categories');
      this.store.addNotification('Categories & Brands', 'Catalog departments and brand houses manager');
    } else if (id === 'variants') {
      this.store.setAdminTab('variants');
      this.store.addNotification('Variant Manager', 'Product Edition & Multi-Variant Manager loaded');
    } else if (id === 'discounts') {
      this.store.setAdminTab('discounts');
      this.store.addNotification('Discount Engine', 'Product-specific and bulk discount calculator loaded');
    } else if (id === 'deals') {
      this.store.setAdminTab('deals');
      this.store.addNotification('Bundle Deals 🎁', 'Multi-product combo deals builder loaded');
    } else if (id === 'inventory') {
      this.store.setAdminTab('inventory');
    } else if (id === 'sales') {
      this.store.setAdminTab('sales');
      this.store.addNotification('Sales Analytics', 'Revenue trends and commercial intelligence loaded');
    } else if (id === 'fraud') {
      this.store.setAdminTab('fraud');
      this.store.addNotification('Fraud Radar 🛡️', 'Pakistan city delivery risk and courier RTO monitoring');
    } else if (id === 'analytics') {
      this.store.setAdminTab('analytics');
      this.store.addNotification('Business Analytics', 'Comprehensive sales trends, category shares and city delivery metrics');
    } else if (id === 'partners_tax') {
      this.store.setAdminTab('tax');
    } else if (id === 'customers') {
      this.store.setAdminTab('customers');
      this.store.addNotification('Customers & CRM 👥', 'Executive client and VIP buyer profiles loaded');
    } else if (id === 'broadcast') {
      this.store.setAdminTab('broadcast');
      this.store.addNotification('Push Broadcaster 📢', 'Push notification broadcast module ready');
    } else if (id === 'couriers') {
      this.store.setAdminTab('couriers');
      this.store.addNotification('Courier Integrations 🚚', 'Trax booking, tracking, labels and additional courier APIs');
    } else if (id === 'settings') {
      this.store.setAdminTab('settings');
      this.store.addNotification('Store Rules & Admins ⚙️', 'Store administrative credentials and security settings');
    } else if (id === 'payment_policies') {
      this.store.setAdminTab('payment_policies');
      this.store.addNotification('Advance Policies 💳', 'Global and city-wise product / delivery advance payment rules');
    } else if (id === 'seo') {
      this.store.setAdminTab('seo');
      this.store.addNotification('SEO Control Center 🚀', 'Manage On-Page, Image, Technical SEO & Google Search integrations');
    }
  }

  handleToggleCollapse() {
    this.localCollapsed.update(val => !val);
    this.toggleCollapse.emit();
  }

  handleCloseMobile() {
    this.store.adminSidebarOpen.set(false);
    this.closeMobile.emit();
  }

  goToStore() {
    this.store.activeView.set('store');
    this.handleCloseMobile();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  handleLogout() {
    this.store.logout();
    this.store.activeView.set('store');
    this.handleCloseMobile();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}