import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { AdminBarChartComponent, BarChartItem } from '../admin-charts/admin-bar-chart/admin-bar-chart.component';

@Component({
  selector: 'app-admin-fraud',
  imports: [CommonModule, FormsModule, AdminBarChartComponent],
  templateUrl: './admin-fraud.component.html',
  styleUrl: './admin-fraud.component.css'
})
export class AdminFraudComponent {
  store = inject(StoreService);

  citySearchTerm = '';
  manualCityName = '';
  manualReason = '';

  cityChartData = computed<BarChartItem[]>(() => {
    const stats = this.store.cityStats().slice(0, 8);
    return stats.map(c => {
      const deliverySuccessRate = Math.round((c.deliveredOrders / (c.totalOrders || 1)) * 100);
      return {
        label: c.city,
        value: deliverySuccessRate,
        color: deliverySuccessRate >= 85 ? '#10b981' : (deliverySuccessRate >= 70 ? '#f59e0b' : '#ef4444'),
        sublabel: `${c.riskLevel.toUpperCase()} Risk • ${c.fraudOrders} Cancelled`
      };
    });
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
