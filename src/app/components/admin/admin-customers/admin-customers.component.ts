import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../../services/store.service';

@Component({
  selector: 'app-admin-customers',
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs">
        <div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold text-xs font-mono uppercase tracking-wider">
              CRM & VIP Registry
            </span>
            <span class="text-xs text-stone-400 font-medium">• Haute Client Profiles</span>
          </div>
          <h1 class="text-2xl font-bold font-luxury-display text-stone-900 dark:text-stone-100 mt-1">
            Executive Customers (معزز صارفین)
          </h1>
          <p class="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            Monitor client order histories, advance deposits, lifetime value, and VIP tier statuses.
          </p>
        </div>

        <div class="flex items-center gap-2 font-mono text-xs text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 px-3.5 py-2 rounded-xl">
          <span>Total Buyers:</span>
          <strong class="text-amber-600 dark:text-amber-400">{{ customerList().length }}</strong>
        </div>
      </div>

      <!-- Customers Table -->
      <div class="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-850 text-stone-500 dark:text-stone-400 uppercase font-mono text-[0.625rem]">
                <th class="p-3.5 pl-5">Client</th>
                <th class="p-3.5">Contact & City</th>
                <th class="p-3.5">Orders Count</th>
                <th class="p-3.5">Lifetime Value (LTV)</th>
                <th class="p-3.5">VIP Tier</th>
                <th class="p-3.5 pr-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-100 dark:divide-stone-800/80">
              @for (cust of customerList(); track cust.phone) {
                <tr class="hover:bg-stone-50/70 dark:hover:bg-stone-850/50 transition-colors">
                  <td class="p-3.5 pl-5">
                    <div class="font-bold text-stone-900 dark:text-stone-100 text-sm">{{ cust.name }}</div>
                    <div class="text-[0.6875rem] text-stone-400 font-mono">{{ cust.email }}</div>
                  </td>
                  <td class="p-3.5">
                    <div class="font-mono text-stone-700 dark:text-stone-300">{{ cust.phone }}</div>
                    <div class="text-[0.6875rem] text-amber-700 dark:text-amber-400">{{ cust.city }}</div>
                  </td>
                  <td class="p-3.5 font-mono font-bold text-stone-900 dark:text-stone-100">
                    {{ cust.orderCount }} order(s)
                  </td>
                  <td class="p-3.5 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    {{ store.formatPrice(cust.totalSpend) }}
                  </td>
                  <td class="p-3.5">
                    <span 
                      class="px-2.5 py-1 rounded-full text-[0.625rem] font-bold uppercase tracking-wider font-mono border"
                      [class.bg-amber-100]="cust.totalSpend >= 200000"
                      [class.text-amber-900]="cust.totalSpend >= 200000"
                      [class.border-amber-300]="cust.totalSpend >= 200000"
                      [class.dark:bg-amber-950]="cust.totalSpend >= 200000"
                      [class.dark:text-amber-300]="cust.totalSpend >= 200000"
                      [class.bg-purple-100]="cust.totalSpend < 200000 && cust.totalSpend >= 80000"
                      [class.text-purple-900]="cust.totalSpend < 200000 && cust.totalSpend >= 80000"
                      [class.border-purple-300]="cust.totalSpend < 200000 && cust.totalSpend >= 80000"
                      [class.dark:bg-purple-950]="cust.totalSpend < 200000 && cust.totalSpend >= 80000"
                      [class.dark:text-purple-300]="cust.totalSpend < 200000 && cust.totalSpend >= 80000"
                      [class.bg-stone-100]="cust.totalSpend < 80000"
                      [class.text-stone-700]="cust.totalSpend < 80000"
                      [class.border-stone-200]="cust.totalSpend < 80000"
                      [class.dark:bg-stone-800]="cust.totalSpend < 80000"
                      [class.dark:text-stone-300]="cust.totalSpend < 80000"
                    >
                      {{ cust.totalSpend >= 200000 ? '👑 Royal Patron' : cust.totalSpend >= 80000 ? '💎 High VIP' : '✦ Verified Client' }}
                    </span>
                  </td>
                  <td class="p-3.5 pr-5 text-right font-mono text-[0.6875rem] text-emerald-600 dark:text-emerald-400 font-bold">
                    Active Verified
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="p-8 text-center text-stone-400">
                    No customers registered in order logs yet.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class AdminCustomersComponent {
  store = inject(StoreService);

  customerList = computed(() => {
    return this.store.adminCustomers();
  });
}
