import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService } from '../../../services/store.service';
import { TaxService } from '../../../services/tax.service';
import { Product } from '../../../models/product.model';
import { Order } from '../../../models/order.model';
import { AdminAreaChartComponent, ChartDataPoint } from '../admin-charts/admin-area-chart/admin-area-chart.component';

export type DashboardDateFilterMode = 'entire_year' | 'specific_month' | 'date_range' | 'specific_date' | 'today';

export interface AdminActivityItem {
  id: string;
  adminName: string;
  action: string;
  target: string;
  timestamp: string;
  icon: string;
  badgeColor: string;
}

@Component({
  selector: 'app-admin-overview',
  imports: [CommonModule, AdminAreaChartComponent],
  templateUrl: './admin-overview.component.html',
  styleUrl: './admin-overview.component.css'
})
export class AdminOverviewComponent {
  store = inject(StoreService);
  taxService = inject(TaxService);
  router = inject(Router);

  // Year Selection (Supports current & past years, e.g. 2026, 2025, 2024, 2023)
  selectedYear = signal<number>(2026);
  availableYears = [2026, 2025, 2024, 2023];

  // Granular Filter Scope (Entire Year, Specific Month, Custom Date Range, Specific Calendar Date, Today)
  dateFilterMode = signal<DashboardDateFilterMode>('entire_year');

  // Month Selection (0 = January, 11 = December)
  selectedMonth = signal<number>(new Date().getMonth());
  monthsList = [
    { index: 0, name: 'January' },
    { index: 1, name: 'February' },
    { index: 2, name: 'March' },
    { index: 3, name: 'April' },
    { index: 4, name: 'May' },
    { index: 5, name: 'June' },
    { index: 6, name: 'July' },
    { index: 7, name: 'August' },
    { index: 8, name: 'September' },
    { index: 9, name: 'October' },
    { index: 10, name: 'November' },
    { index: 11, name: 'December' }
  ];

  // Date Range Pickers (YYYY-MM-DD)
  startDate = signal<string>(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  endDate = signal<string>(new Date().toISOString().slice(0, 10));

  // Specific Calendar Date picker (YYYY-MM-DD)
  selectedCalendarDate = signal<string>(new Date().toISOString().slice(0, 10));

  isRefreshing = signal<boolean>(false);
  lastRefreshedTime = signal<string>('Just now');
  activeChartMetric = signal<'revenue' | 'orders'>('revenue');

  // Human-readable formatted date string
  currentFormattedDate = computed<string>(() => {
    const options: Intl.DateTimeFormatOptions = { 
      weekday: 'short', 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    };
    return new Date().toLocaleDateString('en-US', options);
  });

  private orderDate(order: Order): Date {
    const timestamp = order.orderStatus === 'delivered'
      ? order.deliveredAt || order.createdAt
      : order.createdAt;
    return new Date(timestamp);
  }

  private orderProfit(order: Order): number {
    return order.items.reduce((profit, item) => {
      const cost = item.costPriceSnapshot
        ?? item.selectedVariant?.costPrice
        ?? item.product.costPrice
        ?? Math.round(item.product.price * 0.65);
      const salePrice = item.unitPriceSnapshot ?? item.selectedVariant?.price ?? item.product.price;
      return profit + (salePrice - cost) * (item.quantity || 1);
    }, 0);
  }

  private deliveredProfit(orders: Order[]): number {
    return orders
      .filter(order => order.orderStatus === 'delivered')
      .reduce((sum, order) => sum + this.orderProfit(order), 0);
  }

  // Human-friendly label for current active date filter
  activeDateFilterLabel = computed<string>(() => {
    const mode = this.dateFilterMode();
    const yr = this.selectedYear();
    if (mode === 'entire_year') {
      return `Whole Year ${yr}`;
    }
    if (mode === 'specific_month') {
      const mName = this.monthsList[this.selectedMonth()]?.name || '';
      return `${mName} ${yr}`;
    }
    if (mode === 'date_range') {
      return `${this.startDate()} → ${this.endDate()}`;
    }
    if (mode === 'specific_date') {
      return `Date: ${this.selectedCalendarDate()}`;
    }
    return `Today (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`;
  });

  // Base unfiltered store lists. The dashboard reads the lightweight inventory
  // index instead of downloading the full product catalog on admin login.
  allOrders = computed<Order[]>(() => this.store.orders());
  allProducts = computed<Product[]>(() => this.store.inventoryLevels()
    .filter(item => item.item_type === 'product')
    .map(item => ({
      id: String(item.product_id),
      name: item.name,
      subtitle: '',
      category: item.category_id as Product['category'],
      brand: item.brand || '',
      price: Number(item.price) || 0,
      stock: Number(item.stock) || 0,
      sku: item.sku,
      rating: 0,
      reviewsCount: 0,
      images: item.image_url ? [item.image_url] : [],
      description: '',
      tags: []
    } as Product)));

  // Period-Filtered Orders according to Year, Month, Calendar Date, Date Range, or Today
  activeOrders = computed<Order[]>(() => {
    const orders = this.store.orders();
    const mode = this.dateFilterMode();
    const yr = Number(this.selectedYear());
    const mo = Number(this.selectedMonth());
    const calDate = this.selectedCalendarDate();
    const start = this.startDate();
    const end = this.endDate();
    const todayStr = new Date().toISOString().slice(0, 10);

    return orders.filter(o => {
      if (!o.createdAt) return false;
      const d = this.orderDate(o);
      if (isNaN(d.getTime())) return false;
      const orderYr = d.getFullYear();
      const orderMo = d.getMonth();
      const orderDateStr = d.toISOString().slice(0, 10);

      if (mode === 'entire_year') {
        return orderYr === yr;
      }
      if (mode === 'specific_month') {
        return orderYr === yr && orderMo === mo;
      }
      if (mode === 'date_range') {
        if (start && end) {
          return orderDateStr >= start && orderDateStr <= end;
        }
        if (start) return orderDateStr >= start;
        if (end) return orderDateStr <= end;
        return true;
      }
      if (mode === 'specific_date') {
        return orderDateStr === calDate;
      }
      if (mode === 'today') {
        return orderDateStr === todayStr;
      }
      return true;
    });
  });

  // Gross Sales (PKR) for active period — a sale is recognized only once the order is delivered
  grossSales = computed<number>(() => {
    return this.activeOrders()
      .filter(o => o.orderStatus === 'delivered')
      .reduce((sum, o) => sum + (o.total || 0), 0);
  });

  // Total Discounts applied across delivered orders for active period
  totalDiscountsApplied = computed<number>(() => {
    return this.activeOrders()
      .filter(o => o.orderStatus === 'delivered')
      .reduce((sum, o) => {
        const disc = (o.subtotal + (o.shipping || 0)) - o.total;
        return sum + (disc > 0 ? disc : 0);
      }, 0);
  });

  // Total Refunded / Cancelled order value for active period
  refundedAmount = computed<number>(() => {
    return this.activeOrders()
      .filter(o => o.orderStatus === 'cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);
  });

  // Net Sales for active period — delivered sales are final; cancelled orders never enter gross
  netSales = computed<number>(() => {
    return this.grossSales();
  });

  // Estimated Cost of Goods Sold (COGS) for delivered orders in active period
  costOfGoodsSold = computed<number>(() => {
    let cost = 0;
    this.activeOrders()
      .filter(o => o.orderStatus === 'delivered')
      .forEach(o => {
        o.items.forEach(item => {
          const cp = item.costPriceSnapshot
            ?? item.selectedVariant?.costPrice
            ?? item.product.costPrice
            ?? Math.round(item.product.price * 0.65);
          cost += cp * (item.quantity || 1);
        });
      });
    return cost;
  });

  // Net Profit for active period
  netProfit = computed<number>(() => {
    return this.deliveredProfit(this.activeOrders());
  });

  // Net Profit Margin Percentage
  profitMarginPercent = computed<number>(() => {
    const sales = this.netSales();
    if (sales <= 0) return 0;
    return Math.round((this.netProfit() / sales) * 100);
  });

  // Average Order Value (AOV) across delivered orders in active period
  averageOrderValue = computed<number>(() => {
    const validOrders = this.activeOrders().filter(o => o.orderStatus === 'delivered');
    if (!validOrders.length) return 0;
    const total = validOrders.reduce((sum, o) => sum + o.total, 0);
    return Math.round(total / validOrders.length);
  });

  // Customers Analysis from Orders for active period
  customerStats = computed(() => {
    const orders = this.activeOrders();
    const customerMap = new Map<string, { name: string; city: string; phone: string; totalSpent: number; orderCount: number }>();

    orders.forEach(o => {
      if (o.orderStatus === 'cancelled') return;
      const key = (o.customer.phone || o.customer.name || 'guest').toLowerCase().trim();
      const spent = o.orderStatus === 'delivered' ? o.total : 0;
      const existing = customerMap.get(key);
      if (existing) {
        existing.totalSpent += spent;
        existing.orderCount += 1;
      } else {
        customerMap.set(key, {
          name: o.customer.name,
          city: o.customer.city,
          phone: o.customer.phone,
          totalSpent: spent,
          orderCount: 1
        });
      }
    });

    const list = Array.from(customerMap.values());
    const totalCustomers = list.length;
    const repeatCustomers = list.filter(c => c.orderCount > 1).length;
    const newCustomers = totalCustomers - repeatCustomers;
    const avgCustomerSpend = totalCustomers > 0
      ? Math.round(list.reduce((sum, c) => sum + c.totalSpent, 0) / totalCustomers)
      : 0;

    const topVipCustomers = [...list]
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 5);

    return {
      totalCustomers,
      repeatCustomers,
      newCustomers,
      avgCustomerSpend,
      topVipCustomers
    };
  });

  // Payment Breakdown for active period
  paymentOverview = computed(() => {
    const orders = this.activeOrders();
    const statusCounts = {
      paid: orders.filter(o => o.orderStatus === 'delivered' || (o.paymentMethod !== 'cod' && o.orderStatus !== 'cancelled')).length,
      pending: orders.filter(o => (o.orderStatus === 'placed' || o.orderStatus === 'processing' || o.orderStatus === 'shipped') && o.paymentMethod === 'cod').length,
      advance_paid: orders.filter(o => Boolean(o.advancePaymentDue && o.advancePaymentDue > 0)).length,
      failed: orders.filter(o => o.orderStatus === 'cancelled').length
    };

    const methodMap = new Map<string, { count: number; total: number }>();
    orders.forEach(o => {
      const method = o.paymentMethod || 'cod';
      const cur = methodMap.get(method) || { count: 0, total: 0 };
      cur.count += 1;
      cur.total += o.total;
      methodMap.set(method, cur);
    });

    const methodBreakdown = Array.from(methodMap.entries()).map(([method, data]) => ({
      method,
      label: this.formatPaymentMethod(method),
      count: data.count,
      total: data.total,
      percentage: orders.length > 0 ? Math.round((data.count / orders.length) * 100) : 0
    }));

    return {
      statusCounts,
      methodBreakdown
    };
  });

  // Top Selling Products — units count as sold only after delivery
  topProducts = computed(() => {
    const products = this.allProducts();
    const orders = this.activeOrders().filter(o => o.orderStatus === 'delivered');
    const soldTotals = new Map<string, { quantity: number; revenue: number }>();

    orders.forEach(o => {
      o.items.forEach(item => {
        const totals = soldTotals.get(item.product.id) || { quantity: 0, revenue: 0 };
        totals.quantity += item.quantity;
        totals.revenue += (item.unitPriceSnapshot ?? item.selectedVariant?.price ?? item.product.price) * item.quantity;
        soldTotals.set(item.product.id, totals);
      });
    });

    return products
      .map(p => {
        const totals = soldTotals.get(p.id) || { quantity: 0, revenue: 0 };
        return {
          ...p,
          unitsSold: totals.quantity,
          revenue: totals.revenue
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  });

  // Inventory Alerts Breakdown
  inventorySummary = computed(() => {
    const products = this.allProducts();
    const healthy = products.filter(p => p.stock > 5);
    const low = products.filter(p => p.stock > 0 && p.stock <= 5);
    const outOfStock = products.filter(p => p.stock === 0);

    return {
      totalProducts: products.length,
      healthyCount: healthy.length,
      lowStockCount: low.length,
      outOfStockCount: outOfStock.length,
      alertItems: [...outOfStock, ...low].slice(0, 6)
    };
  });

  // Order Lifecycle Summary for active period (cancelled orders excluded from total count)
  orderLifecycle = computed(() => {
    const orders = this.activeOrders();
    return {
      total: orders.filter(o => o.orderStatus !== 'cancelled').length,
      placed: orders.filter(o => o.orderStatus === 'placed').length,
      processing: orders.filter(o => o.orderStatus === 'processing').length,
      shipped: orders.filter(o => o.orderStatus === 'shipped').length,
      delivered: orders.filter(o => o.orderStatus === 'delivered').length,
      cancelled: orders.filter(o => o.orderStatus === 'cancelled').length
    };
  });

  // Dynamic Trajectory Chart Points that react to selected year, month, or date
  dashboardChartPoints = computed<ChartDataPoint[]>(() => {
    const metric = this.activeChartMetric();
    const mode = this.dateFilterMode();
    const yr = this.selectedYear();
    const orders = this.activeOrders();

    if (mode === 'entire_year') {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return monthNames.map((mName, idx) => {
        const monthOrders = orders.filter(o => this.orderDate(o).getMonth() === idx);
        const count = monthOrders.filter(o => o.orderStatus !== 'cancelled').length;
        const deliveredCount = monthOrders.filter(o => o.orderStatus === 'delivered').length;
        const rev = monthOrders.filter(o => o.orderStatus === 'delivered').reduce((sum, o) => sum + (o.total || 0), 0);
        if (metric === 'orders') {
          return {
            label: mName,
            value: count,
            secondaryValue: deliveredCount,
            hint: `${mName} ${yr}: ${count} Orders`
          };
        }
        return {
          label: mName,
          value: rev,
          secondaryValue: this.deliveredProfit(monthOrders),
          hint: `${mName} ${yr}: Rs. ${rev.toLocaleString()} Sales`
        };
      });
    }

    if (mode === 'specific_month') {
      const mName = this.monthsList[this.selectedMonth()]?.name || 'Month';
      const weeks = ['Week 1 (1-7)', 'Week 2 (8-14)', 'Week 3 (15-21)', 'Week 4 (22+)'];
      return weeks.map((wLabel, idx) => {
        const weekOrders = orders.filter(o => {
          const dateNum = this.orderDate(o).getDate();
          if (idx === 0) return dateNum <= 7;
          if (idx === 1) return dateNum > 7 && dateNum <= 14;
          if (idx === 2) return dateNum > 14 && dateNum <= 21;
          return dateNum > 21;
        });
        const count = weekOrders.filter(o => o.orderStatus !== 'cancelled').length;
        const deliveredCount = weekOrders.filter(o => o.orderStatus === 'delivered').length;
        const rev = weekOrders.filter(o => o.orderStatus === 'delivered').reduce((sum, o) => sum + (o.total || 0), 0);
        if (metric === 'orders') {
          return {
            label: `W${idx + 1}`,
            value: count,
            secondaryValue: deliveredCount,
            hint: `${wLabel}: ${count} Orders`
          };
        }
        return {
          label: `W${idx + 1}`,
          value: rev,
          secondaryValue: this.deliveredProfit(weekOrders),
          hint: `${wLabel}: Rs. ${rev.toLocaleString()}`
        };
      });
    }

    if (mode === 'date_range') {
      const start = new Date(`${this.startDate()}T00:00:00`);
      const end = new Date(`${this.endDate()}T00:00:00`);
      const totalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) + 1);
      const intervalCount = Math.min(5, totalDays);
      const bucketSize = Math.ceil(totalDays / intervalCount);
      const intervals = Array.from({ length: intervalCount }, (_, idx) => {
        const from = idx * bucketSize + 1;
        const to = Math.min(totalDays, from + bucketSize - 1);
        return `Day ${from}-${to}`;
      });
      return intervals.map((lbl, idx) => {
        const rangeStart = idx * bucketSize;
        const rangeEnd = Math.min(totalDays, rangeStart + bucketSize);
        const slice = orders.filter(order => {
          const date = this.orderDate(order);
          const orderDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
          const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
          const dayOffset = Math.floor((orderDay - startDay) / 86400000);
          return dayOffset >= rangeStart && dayOffset < rangeEnd;
        });
        const count = slice.filter(o => o.orderStatus !== 'cancelled').length;
        const deliveredCount = slice.filter(o => o.orderStatus === 'delivered').length;
        const rev = slice.filter(o => o.orderStatus === 'delivered').reduce((sum, o) => sum + (o.total || 0), 0);
        if (metric === 'orders') {
          return {
            label: lbl,
            value: count,
            secondaryValue: deliveredCount,
            hint: `${lbl}: ${count} Orders`
          };
        }
        return {
          label: lbl,
          value: rev,
          secondaryValue: this.deliveredProfit(slice),
          hint: `${lbl}: Rs. ${rev.toLocaleString()}`
        };
      });
    }

    // Specific Date or Today: hourly slots (6AM, 9AM, 12PM, 3PM, 6PM, 9PM)
    const hours = ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'];
    return hours.map((h, i) => {
      const slotOrders = orders.filter(o => {
        const hour = this.orderDate(o).getHours();
        return hour >= i * 3 && hour < (i + 1) * 3;
      });
      const count = slotOrders.filter(o => o.orderStatus !== 'cancelled').length;
      const deliveredCount = slotOrders.filter(o => o.orderStatus === 'delivered').length;
      const rev = slotOrders.filter(o => o.orderStatus === 'delivered').reduce((sum, o) => sum + (o.total || 0), 0);
      if (metric === 'orders') {
        return {
          label: h,
          value: count,
          secondaryValue: deliveredCount,
          hint: `${h}: ${count} Orders`
        };
      }
      return {
        label: h,
        value: rev,
        secondaryValue: this.deliveredProfit(slotOrders),
        hint: `${h}: Rs. ${rev.toLocaleString()}`
      };
    });
  });

  // Needs Attention Center Actionable Items with fully functional click triggers
  attentionItems = computed(() => {
    const items = [];
    const pending = this.orderLifecycle().placed + this.orderLifecycle().processing;
    if (pending > 0) {
      items.push({
        id: 'orders-pending',
        title: `${pending} Orders Awaiting Dispatch`,
        description: 'New and processing customer orders ready for courier booking',
        severity: 'high',
        icon: '📦',
        count: pending,
        actionLabel: 'Open Orders',
        action: () => this.openOrdersFilter('pending')
      });
    }

    const lowCount = this.inventorySummary().lowStockCount + this.inventorySummary().outOfStockCount;
    if (lowCount > 0) {
      items.push({
        id: 'inventory-low',
        title: `${lowCount} Products Low or Depleted`,
        description: `${this.inventorySummary().outOfStockCount} out-of-stock and ${this.inventorySummary().lowStockCount} below restock threshold`,
        severity: 'medium',
        icon: '⚠️',
        count: lowCount,
        actionLabel: 'Restock Inventory',
        action: () => this.openRestockInventory()
      });
    }

    const cancelledCount = this.orderLifecycle().cancelled;
    if (cancelledCount > 0) {
      items.push({
        id: 'orders-cancelled',
        title: `${cancelledCount} Cancelled / Return Cases`,
        description: `Rs. ${this.refundedAmount().toLocaleString()} in refunded or cancelled bookings`,
        severity: 'neutral',
        icon: '↩️',
        count: cancelledCount,
        actionLabel: 'Review Returns',
        action: () => this.openOrdersFilter('cancelled')
      });
    }

    const blacklisted = this.store.blacklistedCities().length;
    if (blacklisted > 0) {
      items.push({
        id: 'fraud-cities',
        title: `${blacklisted} High-Risk Delivery Nodes`,
        description: 'Nationwide cities with active checkout restrictions',
        severity: 'warning',
        icon: '🛡️',
        count: blacklisted,
        actionLabel: 'Fraud Radar',
        action: () => this.openFraudRadar()
      });
    }

    return items;
  });

  // Business Insights derived from active numbers
  businessInsights = computed(() => {
    const insights = [];
    const margin = this.profitMarginPercent();
    if (margin >= 35) {
      insights.push({
        type: 'positive',
        title: 'Strong Margins',
        message: `High profit margin of ${margin}% across selected period`,
        icon: '💎'
      });
    }

    const lowCount = this.inventorySummary().lowStockCount;
    if (lowCount > 0) {
      insights.push({
        type: 'warning',
        title: 'Restock Warning',
        message: `${lowCount} items approaching reorder thresholds in warehouse`,
        icon: '⚠️'
      });
    }

    return insights;
  });

  recentActivities = signal<AdminActivityItem[]>([
    {
      id: 'act-1',
      adminName: 'Chief Dispatcher',
      action: 'Assigned TCS Express TRK-9824',
      target: 'Order #ORD-8824 (Lahore)',
      timestamp: '12m ago',
      icon: '🚚',
      badgeColor: 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
    },
    {
      id: 'act-2',
      adminName: 'Inventory Controller',
      action: 'Restocked +12 units',
      target: 'Rolex Submariner Date 41mm',
      timestamp: '45m ago',
      icon: '📦',
      badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
    },
  ]);

  // Date Filter Change Handlers
  onYearChange(event: Event) {
    const val = Number((event.target as HTMLSelectElement).value);
    this.selectedYear.set(val);
    this.triggerStatsFetch();
  }

  onDateFilterModeChange(event: Event) {
    const val = (event.target as HTMLSelectElement).value as DashboardDateFilterMode;
    this.dateFilterMode.set(val);
    if (val === 'today') {
      this.selectedYear.set(new Date().getFullYear());
    }
    this.triggerStatsFetch();
  }

  setPeriodMode(mode: DashboardDateFilterMode) {
    this.dateFilterMode.set(mode);
    if (mode === 'today') {
      this.selectedYear.set(new Date().getFullYear());
    } else if (mode === 'specific_month') {
      this.selectedMonth.set(new Date().getMonth());
    }
    this.triggerStatsFetch();
  }

  setYear(yr: number) {
    this.selectedYear.set(yr);
    this.triggerStatsFetch();
  }

  onMonthChange(event: Event) {
    const val = Number((event.target as HTMLSelectElement).value);
    this.selectedMonth.set(val);
    this.triggerStatsFetch();
  }

  setMonth(monthIndex: number) {
    this.selectedMonth.set(monthIndex);
    this.triggerStatsFetch();
  }

  onCalendarDateChange(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.selectedCalendarDate.set(val);
      this.triggerStatsFetch();
    }
  }

  onStartDateChange(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.startDate.set(val);
      this.triggerStatsFetch();
    }
  }

  onEndDateChange(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    if (val) {
      this.endDate.set(val);
      this.triggerStatsFetch();
    }
  }

  triggerStatsFetch() {
    this.isRefreshing.set(true);
    setTimeout(() => {
      this.isRefreshing.set(false);
      this.lastRefreshedTime.set('Just now');
    }, 250);
  }

  async refreshDashboardData(): Promise<void> {
    if (this.isRefreshing()) return;
    this.isRefreshing.set(true);
    try {
      // Actually reload orders, payments and analytics instead of only animating
      // the spinner - the dashboard is computed from these store signals.
      await this.store.loadAdminData({ force: true });
      this.lastRefreshedTime.set(new Date().toLocaleTimeString());
      this.store.addNotification('Dashboard Synchronized ⚡', 'All commercial revenue metrics, inventory states, and order records updated.');
    } catch (error) {
      this.store.addNotification('Dashboard Refresh Failed', 'The dashboard could not be refreshed. Check the backend connection and try again.');
    } finally {
      this.isRefreshing.set(false);
    }
  }

  // Navigation handlers for Needs Attention Center
  openOrdersFilter(statusFilter?: string) {
    if (statusFilter) {
      this.store.adminOrderStatusFilter.set(statusFilter);
    } else {
      this.store.adminOrderStatusFilter.set('all');
    }
    this.store.adminOrderSearchQuery.set('');
    this.store.adminSelectedOrderId.set(null);
    this.store.adminTab.set('orders');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  navigateToOrders(statusFilter?: string) {
    this.openOrdersFilter(statusFilter);
  }

  openRestockInventory() {
    this.store.adminProductStockFilter.set('low-stock');
    this.store.adminTab.set('inventory');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  openFraudRadar() {
    this.store.adminTab.set('fraud');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Direct Product Catalog management actions
  viewProductInCatalog(product: Product) {
    this.store.adminProductCategoryFilter.set(product.category || 'all');
    this.store.adminProductBrandFilter.set(product.brand || 'all');
    this.store.openProductModal(product);
  }

  navigateToProductManager(product: Product) {
    this.store.adminProductCategoryFilter.set(product.category || 'all');
    this.store.adminProductBrandFilter.set('all');
    this.store.adminTab.set('products');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Manage Order from Recent Bookings: opens Orders tab, filters directly to that order, and highlights it
  viewOrderDetails(order: Order) {
    this.store.adminSelectedOrderId.set(order.id);
    this.store.adminOrderSearchQuery.set(order.id);
    this.store.adminOrderStatusFilter.set('all');
    this.store.adminTab.set('orders');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  viewProductInStore(product: Product) {
    this.store.selectedProduct.set(product);
    this.store.setActiveView('product-detail');
    this.router.navigate(['/']);
  }

  editProductInCatalog(product: Product) {
    this.store.openProductModal(product);
  }

  quickRestock(product: Product) {
    const newStock = product.stock + 5;
    this.store.updateProduct(product.id, { stock: newStock });
    this.store.addNotification('Stock Replenished', `Added +5 units to ${product.name} (Total: ${newStock})`);
  }

  formatPaymentMethod(method: string): string {
    switch (method.toLowerCase()) {
      case 'cod': return 'Cash on Delivery (COD)';
      case 'jazzcash': return 'JazzCash Wallet';
      case 'easypaisa': return 'EasyPaisa Mobile';
      case 'bank_transfer': return 'Direct Bank Transfer';
      case 'card': return 'Debit / Credit Card';
      default: return method.toUpperCase();
    }
  }
}
