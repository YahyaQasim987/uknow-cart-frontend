import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { AdminAreaChartComponent, ChartDataPoint } from '../admin-charts/admin-area-chart/admin-area-chart.component';
import { AdminBarChartComponent, BarChartItem } from '../admin-charts/admin-bar-chart/admin-bar-chart.component';

@Component({
  selector: 'app-admin-analytics',
  imports: [CommonModule, FormsModule, AdminAreaChartComponent, AdminBarChartComponent],
  templateUrl: './admin-analytics.component.html',
  styleUrl: './admin-analytics.component.css'
})
export class AdminAnalyticsComponent {
  store = inject(StoreService);

  activeMetricTab = signal<'all' | 'trends' | 'cities'>('all');
  citySearchTerm = '';
  manualCityName = '';
  manualReason = '';

  deliveredRevenue = computed(() =>
    Number(this.store.adminAnalyticsOverview()?.['totalRevenue']) || 0
  );

  topRevenueCategory = computed(() =>
    [...this.store.categoryPerformanceData()].sort((a, b) => b.sales - a.sales)[0]
  );

  topDeliveredCity = computed(() =>
    [...this.store.cityStats()].sort((a, b) => b.deliveredOrders - a.deliveredOrders)[0]
  );

  monthlySalesPoints = computed<ChartDataPoint[]>(() => {
    const raw = this.store.monthlySalesData();
    return raw.map(item => ({
      label: item.month,
      value: item.sales,
      secondaryValue: item.profit,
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

  cityBarItems = computed<BarChartItem[]>(() => {
    const stats = this.store.cityStats().slice(0, 8);
    return stats.map(c => ({
      label: c.city,
      value: c.totalOrders,
      color: c.riskLevel === 'high' ? '#ef4444' : (c.riskLevel === 'medium' ? '#f59e0b' : '#3b82f6'),
      sublabel: `${c.riskLevel.toUpperCase()} Risk • ${c.fraudOrders} cancelled`
    }));
  });

  filteredCityStats = () => {
    const list = this.store.cityStats();
    if (!this.citySearchTerm.trim()) return list;
    const q = this.citySearchTerm.toLowerCase();
    return list.filter(c => c.city.toLowerCase().includes(q));
  };

  addCustomBlacklist() {
    if (!this.manualCityName.trim()) return;
    this.store.blacklistCity(
      this.manualCityName.trim(), 
      this.manualReason.trim() || 'Manual admin restriction due to fraud risk'
    );
    this.manualCityName = '';
    this.manualReason = '';
  }
}
