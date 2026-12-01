import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../../services/store.service';
import { AdvancePaymentPolicy, CityAdvancePaymentPolicy } from '../../../services/api.service';

interface CityRuleDraft {
  id: string | null;
  cityName: string;
  productAdvanceEnabled: boolean;
  productAdvanceType: 'percentage' | 'fixed';
  productAdvanceValue: number | null;
  deliveryAdvanceEnabled: boolean;
  deliveryAdvanceType: 'percentage' | 'fixed';
  deliveryAdvanceValue: number | null;
  applyDeliveryAdvanceToUrgent: boolean;
  isActive: boolean;
}

const emptyCityRule = (): CityRuleDraft => ({
  id: null,
  cityName: '',
  productAdvanceEnabled: false,
  productAdvanceType: 'percentage',
  productAdvanceValue: null,
  deliveryAdvanceEnabled: false,
  deliveryAdvanceType: 'percentage',
  deliveryAdvanceValue: null,
  applyDeliveryAdvanceToUrgent: true,
  isActive: true
});

@Component({
  selector: 'app-admin-payment-policies',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-xl sm:text-2xl font-black font-luxury-display text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <span>💳</span>
            <span>Advance Payment Policies</span>
          </h1>
          <p class="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-3xl">
            Product payment and delivery payment are separate. These rules apply only to products owned by your
            administrator account (vendor-wise), either globally or for selected cities.
          </p>
        </div>
        <button
          type="button"
          (click)="store.loadPaymentPolicies()"
          class="px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
        >
          Refresh
        </button>
      </div>

      @if (store.paymentPoliciesLoading()) {
        <div class="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs text-stone-500">
          Loading your payment policies…
        </div>
      }

      <!-- GLOBAL POLICY -->
      <section class="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs overflow-hidden">
        <div class="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-black text-stone-900 dark:text-stone-100">Global Policy — All My Products</h2>
            <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400 mt-0.5">
              Applies to every order containing your products, unless a product or city rule overrides it.
            </p>
          </div>
          <span class="text-[0.625rem] font-bold uppercase tracking-wider px-2 py-1 rounded-full"
            [class]="globalEnabled() ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'">
            {{ globalEnabled() ? 'Active' : 'Off' }}
          </span>
        </div>

        <div class="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <!-- Product advance -->
          <div class="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-3">
            <label class="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div class="text-xs font-black text-stone-900 dark:text-stone-100">Product Advance Payment</div>
                <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400 mt-0.5">Collect an advance on the product price for every order.</p>
              </div>
              <input type="checkbox" class="w-4 h-4 mt-1 accent-amber-600"
                [checked]="global().productAdvanceEnabled"
                (change)="updateGlobal('productAdvanceEnabled', $any($event.target).checked)" />
            </label>
            @if (global().productAdvanceEnabled) {
              <div class="grid grid-cols-2 gap-2">
                <select class="px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold"
                  [value]="global().productAdvanceType"
                  (change)="updateGlobal('productAdvanceType', $any($event.target).value)">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (PKR)</option>
                </select>
                <input type="number" min="0.01" class="px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs"
                  [value]="global().productAdvanceValue ?? ''"
                  (input)="updateGlobal('productAdvanceValue', $any($event.target).value)"
                  [placeholder]="global().productAdvanceType === 'percentage' ? 'e.g. 20' : 'e.g. 1000'" />
              </div>
              <p class="text-[0.625rem] text-stone-500 dark:text-stone-400">
                {{ global().productAdvanceType === 'percentage'
                  ? 'Percentage is calculated on each product price.'
                  : 'Fixed amount is charged per unit, capped at the product price.' }}
              </p>
            }
          </div>

          <!-- Delivery advance -->
          <div class="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 space-y-3">
            <label class="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div class="text-xs font-black text-stone-900 dark:text-stone-100">Delivery Advance Payment</div>
                <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400 mt-0.5">Collect part or all of the delivery fee before dispatch.</p>
              </div>
              <input type="checkbox" class="w-4 h-4 mt-1 accent-emerald-600"
                [checked]="global().deliveryAdvanceEnabled"
                (change)="updateGlobal('deliveryAdvanceEnabled', $any($event.target).checked)" />
            </label>
            @if (global().deliveryAdvanceEnabled) {
              <div class="grid grid-cols-2 gap-2">
                <select class="px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold"
                  [value]="global().deliveryAdvanceType"
                  (change)="updateGlobal('deliveryAdvanceType', $any($event.target).value)">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (PKR)</option>
                </select>
                <input type="number" min="0.01" class="px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs"
                  [value]="global().deliveryAdvanceValue ?? ''"
                  (input)="updateGlobal('deliveryAdvanceValue', $any($event.target).value)"
                  [placeholder]="global().deliveryAdvanceType === 'percentage' ? 'e.g. 50' : 'e.g. 350'" />
              </div>
              <label class="flex items-center gap-2 text-[0.6875rem] text-stone-600 dark:text-stone-300 cursor-pointer">
                <input type="checkbox" class="w-4 h-4 accent-emerald-600"
                  [checked]="global().applyDeliveryAdvanceToUrgent"
                  (change)="updateGlobal('applyDeliveryAdvanceToUrgent', $any($event.target).checked)" />
                Also apply to urgent delivery orders
              </label>
            }
          </div>
        </div>

        <div class="px-5 pb-5 flex flex-wrap items-center justify-between gap-3">
          <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400">
            Delivery advance is calculated on the delivery fee (Rs. 350 standard / custom product rate), never on the product price.
          </p>
          <button type="button" (click)="saveGlobal()" [disabled]="savingGlobal()"
            class="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-stone-950 text-xs font-black uppercase tracking-wider disabled:opacity-60 cursor-pointer">
            {{ savingGlobal() ? 'Saving…' : 'Save Global Policy' }}
          </button>
        </div>
      </section>

      <!-- CITY RULES -->
      <section class="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <div class="xl:col-span-2 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs p-5 space-y-4">
          <div>
            <h2 class="text-sm font-black text-stone-900 dark:text-stone-100">City-Targeted Rule</h2>
            <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400 mt-0.5">
              Force advance payment for every order delivered to a specific city.
            </p>
          </div>

          <label class="block space-y-1">
            <span class="text-[0.6875rem] font-bold text-stone-600 dark:text-stone-400">City Name *</span>
            <input type="text" list="city-policy-suggestions"
              class="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs"
              placeholder="e.g. Karachi"
              [value]="cityDraft().cityName"
              (input)="updateCity('cityName', $any($event.target).value)" />
            <datalist id="city-policy-suggestions">
              @for (city of citySuggestions; track city) {
                <option [value]="city"></option>
              }
            </datalist>
          </label>

          <div class="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/50 space-y-2">
            <label class="flex items-center justify-between gap-2 cursor-pointer">
              <span class="text-[0.6875rem] font-bold text-stone-700 dark:text-stone-300">Product Advance for this city</span>
              <input type="checkbox" class="w-4 h-4 accent-amber-600"
                [checked]="cityDraft().productAdvanceEnabled"
                (change)="updateCity('productAdvanceEnabled', $any($event.target).checked)" />
            </label>
            @if (cityDraft().productAdvanceEnabled) {
              <div class="grid grid-cols-2 gap-2">
                <select class="px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs"
                  [value]="cityDraft().productAdvanceType"
                  (change)="updateCity('productAdvanceType', $any($event.target).value)">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (PKR)</option>
                </select>
                <input type="number" min="0.01" class="px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs"
                  [value]="cityDraft().productAdvanceValue ?? ''"
                  (input)="updateCity('productAdvanceValue', $any($event.target).value)"
                  placeholder="Value" />
              </div>
            }
          </div>

          <div class="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-2">
            <label class="flex items-center justify-between gap-2 cursor-pointer">
              <span class="text-[0.6875rem] font-bold text-stone-700 dark:text-stone-300">Delivery Advance for this city</span>
              <input type="checkbox" class="w-4 h-4 accent-emerald-600"
                [checked]="cityDraft().deliveryAdvanceEnabled"
                (change)="updateCity('deliveryAdvanceEnabled', $any($event.target).checked)" />
            </label>
            @if (cityDraft().deliveryAdvanceEnabled) {
              <div class="grid grid-cols-2 gap-2">
                <select class="px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs"
                  [value]="cityDraft().deliveryAdvanceType"
                  (change)="updateCity('deliveryAdvanceType', $any($event.target).value)">
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (PKR)</option>
                </select>
                <input type="number" min="0.01" class="px-2.5 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs"
                  [value]="cityDraft().deliveryAdvanceValue ?? ''"
                  (input)="updateCity('deliveryAdvanceValue', $any($event.target).value)"
                  placeholder="Value" />
              </div>
              <label class="flex items-center gap-2 text-[0.625rem] text-stone-600 dark:text-stone-300 cursor-pointer">
                <input type="checkbox" class="w-3.5 h-3.5 accent-emerald-600"
                  [checked]="cityDraft().applyDeliveryAdvanceToUrgent"
                  (change)="updateCity('applyDeliveryAdvanceToUrgent', $any($event.target).checked)" />
                Also urgent orders
              </label>
            }
          </div>

          <label class="flex items-center gap-2 text-[0.6875rem] text-stone-600 dark:text-stone-300 cursor-pointer">
            <input type="checkbox" class="w-4 h-4 accent-stone-700"
              [checked]="cityDraft().isActive"
              (change)="updateCity('isActive', $any($event.target).checked)" />
            Rule active
          </label>

          <div class="flex items-center gap-2">
            <button type="button" (click)="saveCity()" [disabled]="savingCity()"
              class="flex-1 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black uppercase tracking-wider disabled:opacity-60 cursor-pointer">
              {{ savingCity() ? 'Saving…' : (cityDraft().id ? 'Update City Rule' : 'Add City Rule') }}
            </button>
            @if (cityDraft().id) {
              <button type="button" (click)="resetCityDraft()"
                class="px-3 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold cursor-pointer">
                Cancel
              </button>
            }
          </div>
        </div>

        <div class="xl:col-span-3 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs overflow-hidden">
          <div class="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
            <h2 class="text-sm font-black text-stone-900 dark:text-stone-100">Active City Rules</h2>
            <span class="text-[0.625rem] font-mono font-bold text-stone-500">{{ cityRules().length }} rules</span>
          </div>

          @if (cityRules().length === 0) {
            <div class="p-8 text-center text-xs text-stone-500 dark:text-stone-400">
              No city-targeted rules yet. Add a city on the left to require advance payment from that city's orders.
            </div>
          } @else {
            <div class="divide-y divide-stone-100 dark:divide-stone-800">
              @for (rule of cityRules(); track rule.id) {
                <div class="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="text-sm font-black text-stone-900 dark:text-stone-100">{{ rule.cityName }}</span>
                      <span class="text-[0.5625rem] font-bold uppercase px-1.5 py-0.5 rounded-full"
                        [class]="rule.isActive ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400'">
                        {{ rule.isActive ? 'Active' : 'Paused' }}
                      </span>
                    </div>
                    <div class="text-[0.6875rem] text-stone-500 dark:text-stone-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      @if (rule.productAdvanceEnabled) {
                        <span>Product: {{ rule.productAdvanceValue }}{{ rule.productAdvanceType === 'percentage' ? '%' : ' PKR' }}</span>
                      }
                      @if (rule.deliveryAdvanceEnabled) {
                        <span>Delivery: {{ rule.deliveryAdvanceValue }}{{ rule.deliveryAdvanceType === 'percentage' ? '%' : ' PKR' }}</span>
                      }
                      @if (!rule.productAdvanceEnabled && !rule.deliveryAdvanceEnabled) {
                        <span>No rule enabled</span>
                      }
                    </div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button type="button" (click)="editCity(rule)"
                      class="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-[0.6875rem] font-bold hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer">
                      Edit
                    </button>
                    <button type="button" (click)="deleteCity(rule)"
                      class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[0.6875rem] font-bold cursor-pointer">
                      Delete
                    </button>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </section>

      <div class="p-4 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-[0.6875rem] text-stone-600 dark:text-stone-400 leading-relaxed">
        <strong class="text-stone-900 dark:text-stone-100">Priority order:</strong>
        product-level advance settings override these rules. A city rule overrides the global rule. The checkout advance is
        the product advance plus the delivery advance, and the delivery advance can never exceed the delivery fee.
      </div>
    </div>
  `
})
export class AdminPaymentPoliciesComponent {
  store = inject(StoreService);

  global = signal<AdvancePaymentPolicy>({
    productAdvanceEnabled: false,
    productAdvanceType: 'percentage',
    productAdvanceValue: null,
    deliveryAdvanceEnabled: false,
    deliveryAdvanceType: 'percentage',
    deliveryAdvanceValue: null,
    applyDeliveryAdvanceToUrgent: true
  });
  cityDraft = signal<CityRuleDraft>(emptyCityRule());
  savingGlobal = signal(false);
  savingCity = signal(false);

  cityRules = computed(() => this.store.paymentPolicies().cityPolicies);
  globalEnabled = computed(() => {
    const policy = this.global();
    return policy.productAdvanceEnabled || policy.deliveryAdvanceEnabled;
  });

  citySuggestions = [
    'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan',
    'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Sukkur',
    'Bahawalpur', 'Abbottabad', 'Mardan', 'Sargodha'
  ];

  constructor() {
    void this.store.loadPaymentPolicies().then(() => this.syncFromStore());
  }

  private syncFromStore() {
    const policy = this.store.paymentPolicies().globalPolicy;
    if (policy) this.global.set({ ...policy });
  }

  updateGlobal<K extends keyof AdvancePaymentPolicy>(key: K, value: unknown) {
    this.global.update(current => {
      const next = { ...current, [key]: key.endsWith('Value') ? this.toNumberOrNull(value) : value } as AdvancePaymentPolicy;
      if (key === 'productAdvanceType' || key === 'deliveryAdvanceType') {
        next[key] = (value === 'fixed' ? 'fixed' : 'percentage') as AdvancePaymentPolicy[K];
      }
      return next;
    });
  }

  private toNumberOrNull(value: unknown): number | null {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  async saveGlobal() {
    const policy = this.global();
    const problems: string[] = [];
    if (policy.productAdvanceEnabled && !(Number(policy.productAdvanceValue) > 0)) problems.push('a product advance value');
    if (policy.deliveryAdvanceEnabled && !(Number(policy.deliveryAdvanceValue) > 0)) problems.push('a delivery advance value');
    if (problems.length) {
      this.store.addNotification('Policy Incomplete', `Enter ${problems.join(' and ')}.`);
      return;
    }
    this.savingGlobal.set(true);
    const saved = await this.store.saveGlobalPaymentPolicy(policy);
    this.savingGlobal.set(false);
    if (saved) this.syncFromStore();
  }

  updateCity<K extends keyof CityRuleDraft>(key: K, value: unknown) {
    this.cityDraft.update(current => {
      const next = { ...current } as CityRuleDraft;
      if (key === 'productAdvanceValue' || key === 'deliveryAdvanceValue') {
        next[key] = this.toNumberOrNull(value) as CityRuleDraft[K];
      } else if (key === 'productAdvanceType' || key === 'deliveryAdvanceType') {
        next[key] = (value === 'fixed' ? 'fixed' : 'percentage') as CityRuleDraft[K];
      } else if (key === 'cityName') {
        next.cityName = String(value || '');
      } else {
        next[key] = (value === true) as CityRuleDraft[K];
      }
      return next;
    });
  }

  async saveCity() {
    const draft = this.cityDraft();
    if (!draft.cityName.trim()) {
      this.store.addNotification('City Required', 'Enter the city this rule should target.');
      return;
    }
    if (!draft.productAdvanceEnabled && !draft.deliveryAdvanceEnabled) {
      this.store.addNotification('Rule Needed', 'Enable a product advance, a delivery advance, or both for this city.');
      return;
    }
    if (draft.productAdvanceEnabled && !(Number(draft.productAdvanceValue) > 0)) {
      this.store.addNotification('Product Advance Missing', 'Enter a positive product advance value.');
      return;
    }
    if (draft.deliveryAdvanceEnabled && !(Number(draft.deliveryAdvanceValue) > 0)) {
      this.store.addNotification('Delivery Advance Missing', 'Enter a positive delivery advance value.');
      return;
    }
    this.savingCity.set(true);
    const saved = await this.store.saveCityPaymentPolicy({
      id: draft.id || undefined,
      cityName: draft.cityName.trim(),
      productAdvanceEnabled: draft.productAdvanceEnabled,
      productAdvanceType: draft.productAdvanceType,
      productAdvanceValue: draft.productAdvanceValue,
      deliveryAdvanceEnabled: draft.deliveryAdvanceEnabled,
      deliveryAdvanceType: draft.deliveryAdvanceType,
      deliveryAdvanceValue: draft.deliveryAdvanceValue,
      applyDeliveryAdvanceToUrgent: draft.applyDeliveryAdvanceToUrgent,
      isActive: draft.isActive
    });
    this.savingCity.set(false);
    if (saved) this.resetCityDraft();
  }

  editCity(rule: CityAdvancePaymentPolicy) {
    this.cityDraft.set({
      id: rule.id || null,
      cityName: rule.cityName,
      productAdvanceEnabled: rule.productAdvanceEnabled,
      productAdvanceType: rule.productAdvanceType,
      productAdvanceValue: rule.productAdvanceValue,
      deliveryAdvanceEnabled: rule.deliveryAdvanceEnabled,
      deliveryAdvanceType: rule.deliveryAdvanceType,
      deliveryAdvanceValue: rule.deliveryAdvanceValue,
      applyDeliveryAdvanceToUrgent: rule.applyDeliveryAdvanceToUrgent,
      isActive: rule.isActive
    });
  }

  resetCityDraft() {
    this.cityDraft.set(emptyCityRule());
  }

  async deleteCity(rule: CityAdvancePaymentPolicy) {
    if (!rule.id) return;
    await this.store.deleteCityPaymentPolicy(rule.id);
    if (this.cityDraft().id === rule.id) this.resetCityDraft();
  }
}
