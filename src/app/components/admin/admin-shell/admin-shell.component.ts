import { Component, inject, input, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../../services/store.service';
import { AdminTab } from '../../../models/product.model';
import { AdminHeaderComponent } from '../admin-header/admin-header.component';
import { AdminSidebarComponent } from '../admin-sidebar/admin-sidebar.component';
import { AdminOverviewComponent } from '../admin-overview/admin-overview.component';
import { AdminProductsComponent } from '../admin-products/admin-products.component';
import { AdminProductModalComponent } from '../admin-product-modal/admin-product-modal.component';
import { AdminOrdersComponent } from '../admin-orders/admin-orders.component';
import { AdminReviewsComponent } from '../admin-reviews/admin-reviews.component';
import { AdminTaxComponent } from '../admin-tax/admin-tax.component';
import { AdminInventoryComponent } from '../admin-inventory/admin-inventory.component';
import { AdminVariantsComponent } from '../admin-variants/admin-variants.component';
import { AdminBannersPromoComponent } from '../admin-banners-promo/admin-banners-promo.component';
import { AdminSalesComponent } from '../admin-sales/admin-sales.component';
import { AdminFraudComponent } from '../admin-fraud/admin-fraud.component';
import { AdminDiscountsComponent } from '../admin-discounts/admin-discounts.component';
import { AdminDealsComponent } from '../admin-deals/admin-deals.component';import { AdminCategoriesComponent } from '../admin-categories/admin-categories.component';
import { AdminAnalyticsComponent } from '../admin-analytics/admin-analytics.component';
import { AdminAdsManagerComponent } from '../admin-ads-manager/admin-ads-manager.component';
import { AdminCustomersComponent } from '../admin-customers/admin-customers.component';
import { AdminBroadcastComponent } from '../admin-broadcast/admin-broadcast.component';
import { AdminSettingsComponent } from '../admin-settings/admin-settings.component';
import { AdminSeoComponent } from '../admin-seo/admin-seo.component';
import { AdminExpenseCalculatorComponent } from '../admin-expense-calculator/admin-expense-calculator.component';
import { AdminPaymentPoliciesComponent } from '../admin-payment-policies/admin-payment-policies.component';
import { AdminCouriersComponent } from '../admin-couriers/admin-couriers.component';

@Component({
  selector: 'app-admin-shell',
  imports: [
    CommonModule,
    AdminHeaderComponent,
    AdminSidebarComponent,
    AdminOverviewComponent,
    AdminSalesComponent,
    AdminAnalyticsComponent,
    AdminFraudComponent,
    AdminDiscountsComponent,
    AdminDealsComponent,
    AdminCategoriesComponent,
    AdminProductsComponent,
    AdminProductModalComponent,
    AdminOrdersComponent,
    AdminExpenseCalculatorComponent,
    AdminReviewsComponent,
    AdminTaxComponent,
    AdminInventoryComponent,
    AdminVariantsComponent,
    AdminBannersPromoComponent,
    AdminAdsManagerComponent,
    AdminCustomersComponent,
    AdminBroadcastComponent,
    AdminSettingsComponent,
    AdminSeoComponent,
    AdminPaymentPoliciesComponent,
    AdminCouriersComponent
  ],
  templateUrl: './admin-shell.component.html',
  styleUrl: './admin-shell.component.css'
})
export class AdminShellComponent {
  store = inject(StoreService);

  // Router input e.g. /u-know/admin-panel/:tab
  tab = input<string>();

  constructor() {
    void this.store.loadAdminData().catch(error => {
      console.error('[Admin API] Admin panel initialization failed', error);
      this.store.addNotification(
        'Admin Data Unavailable',
        error instanceof Error ? error.message : 'The admin panel could not load backend data.'
      );
    });
    effect(() => {
      const t = this.tab();
      if (t) {
        const validTabs: AdminTab[] = [
          'overview', 'products', 'banners_promo', 'ads_manager', 'orders', 'expense_calculator', 'categories',
          'reviews', 'variants', 'discounts', 'deals', 'inventory', 'sales', 'fraud', 'analytics', 'tax',
          'customers', 'broadcast', 'settings', 'couriers', 'payment_policies', 'seo'
        ];
        const normalized = t === 'dashboard' ? 'overview' : (t as AdminTab);
        if (validTabs.includes(normalized) && this.store.adminTab() !== normalized) {
          this.store.adminTab.set(normalized);
        }
        // Tools that need every product for selectors load the catalog lazily.
        // The Products table and Overview never trigger this full download.
        const fullCatalogTabs: AdminTab[] = [
          'banners_promo', 'ads_manager', 'categories', 'variants',
          'discounts', 'deals', 'sales', 'broadcast', 'seo'
        ];
        if (fullCatalogTabs.includes(normalized)) {
          void this.store.ensureAdminCatalog();
        }
      }
    });
  }
}
