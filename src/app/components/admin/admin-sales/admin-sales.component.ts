import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../../services/store.service';
import { AdminAreaChartComponent, ChartDataPoint } from '../admin-charts/admin-area-chart/admin-area-chart.component';
import { AdminBarChartComponent, BarChartItem } from '../admin-charts/admin-bar-chart/admin-bar-chart.component';

@Component({
  selector: 'app-admin-sales',
  imports: [CommonModule, AdminAreaChartComponent, AdminBarChartComponent],
  templateUrl: './admin-sales.component.html',
  styleUrl: './admin-sales.component.css'
})
export class AdminSalesComponent {
  store = inject(StoreService);

  averageOrderValue = computed(() => {
    const orders = this.store.orders().filter(o => o.orderStatus === 'delivered');
    if (orders.length === 0) return 0;
    const total = orders.reduce((sum, o) => sum + o.total, 0);
    return Math.round(total / orders.length);
  });

  monthlySalesPoints = computed<ChartDataPoint[]>(() => {
    const raw = this.store.monthlySalesData();
    return raw.map(item => ({
      label: item.month,
      value: item.sales,
      secondaryValue: item.orders,
      hint: `${item.orders} delivered orders`
    }));
  });

  categoryBarItems = computed<BarChartItem[]>(() => {
    const raw = this.store.categoryPerformanceData();
    const colors = ['#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#6366f1'];
    return raw.map((item, idx) => ({
      label: item.category,
      value: item.units,
      color: colors[idx % colors.length],
      sublabel: `Rs. ${item.sales.toLocaleString()} sales`
    }));
  });
}
