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
  templateUrl: './admin-payment-policies.component.html',
  styleUrl: './admin-payment-policies.component.css'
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
