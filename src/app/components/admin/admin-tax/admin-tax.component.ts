import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TaxService } from '../../../services/tax.service';
import { StoreService } from '../../../services/store.service';

@Component({
  selector: 'app-admin-tax',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-tax.component.html',
  styleUrl: './admin-tax.component.css'
})
export class AdminTaxComponent {
  taxService = inject(TaxService);
  store = inject(StoreService);

  customAmount: number = 1500000;
  simulatedResult = this.taxService.calculateFBRTax(1500000);

  get currentTax() {
    return this.taxService.calculateFBRTax(this.store.storeProfitPKR());
  }

  getExemptionPercent(): number {
    const profit = this.store.storeProfitPKR();
    return Math.min(100, Math.round((profit / 600000) * 100));
  }

  onCustomAmountChange() {
    this.simulatedResult = this.taxService.calculateFBRTax(this.customAmount || 0);
  }
}
