import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, CourierProvider } from '../../../services/api.service';
import { StoreService } from '../../../services/store.service';

@Component({
  selector: 'app-admin-couriers',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-couriers.component.html',
  styleUrl: './admin-couriers.component.css'
})
export class AdminCouriersComponent implements OnInit {
  private api = inject(ApiService);
  private store = inject(StoreService);

  providers = signal<CourierProvider[]>([]);
  testResults = signal<Record<string, any>>({});
  loading = signal(true);
  saving = signal<string | null>(null);
  testing = signal<string | null>(null);
  adding = signal(false);
  showAdd = signal(false);

  drafts: Record<string, any> = {};
  addForm = { displayName: '', providerKey: '', apiBaseUrl: '' };

  ngOnInit() {
    void this.load();
  }

  reload() {
    void this.load();
  }

  private async load() {
    this.loading.set(true);
    try {
      const response = await this.api.getCourierProviders();
      this.apply(response.providers || []);
    } catch (error) {
      this.store.addNotification('Courier integrations unavailable', this.message(error));
    } finally {
      this.loading.set(false);
    }
  }

  private apply(providers: CourierProvider[]) {
    this.providers.set(providers);
    this.drafts = Object.fromEntries(
      providers.map(provider => [provider.providerKey, { ...provider, apiKey: '' }])
    );
  }

  private payloadFor(draft: any) {
    return {
      displayName: draft.displayName,
      enabled: Boolean(draft.enabled),
      isDefault: Boolean(draft.isDefault),
      apiBaseUrl: draft.apiBaseUrl,
      apiKey: draft.apiKey ? String(draft.apiKey).trim() : undefined,
      authHeader: draft.authHeader,
      authScheme: draft.authScheme,
      bookMethod: draft.bookMethod,
      bookPath: draft.bookPath,
      trackMethod: draft.trackMethod,
      trackPath: draft.trackPath,
      cancelMethod: draft.cancelMethod,
      cancelPath: draft.cancelPath,
      labelPath: draft.labelPath,
      pickupAddressId: draft.pickupAddressId,
      serviceCode: draft.serviceCode,
      defaultWeightKg: Number(draft.defaultWeightKg) || 0.5,
      trackingField: draft.trackingField,
      statusField: draft.statusField,
      eventsField: draft.eventsField,
      labelField: draft.labelField,
      extraHeaders: draft.extraHeaders,
      payloadTemplate: draft.payloadTemplate,
      notes: draft.notes
    };
  }

  async save(provider: CourierProvider) {
    this.saving.set(provider.providerKey);
    try {
      await this.api.updateCourierProvider(provider.providerKey, this.payloadFor(this.drafts[provider.providerKey]));
      this.store.addNotification('Courier saved', `${provider.displayName} settings updated.`);
      await this.load();
    } catch (error) {
      this.store.addNotification('Courier could not be saved', this.message(error));
    } finally {
      this.saving.set(null);
    }
  }

  async setDefault(provider: CourierProvider) {
    try {
      await this.api.updateCourierProvider(provider.providerKey, { isDefault: true });
      this.store.addNotification('Default courier updated', `${provider.displayName} is now the default courier.`);
      await this.load();
    } catch (error) {
      this.store.addNotification('Default courier could not be changed', this.message(error));
    }
  }

  async test(provider: CourierProvider) {
    this.testing.set(provider.providerKey);
    try {
      const result = await this.api.testCourierProvider(provider.providerKey);
      this.testResults.update(current => ({ ...current, [provider.providerKey]: result }));
    } catch (error) {
      this.store.addNotification('Connection test failed', this.message(error));
    } finally {
      this.testing.set(null);
    }
  }

  async remove(provider: CourierProvider) {
    if (!window.confirm(`Remove ${provider.displayName}? Past shipments stay in the order history.`)) return;
    try {
      await this.api.deleteCourierProvider(provider.providerKey);
      this.store.addNotification('Courier removed', `${provider.displayName} was deleted.`);
      await this.load();
    } catch (error) {
      this.store.addNotification('Courier could not be deleted', this.message(error));
    }
  }

  async addCourier() {
    this.adding.set(true);
    try {
      await this.api.createCourierProvider({
        providerKey: this.addForm.providerKey.trim() || this.addForm.displayName.trim(),
        displayName: this.addForm.displayName.trim(),
        apiBaseUrl: this.addForm.apiBaseUrl.trim()
      });
      this.store.addNotification('Courier added', `${this.addForm.displayName} is ready for its API details.`);
      this.addForm = { displayName: '', providerKey: '', apiBaseUrl: '' };
      this.showAdd.set(false);
      await this.load();
    } catch (error) {
      this.store.addNotification('Courier could not be added', this.message(error));
    } finally {
      this.adding.set(false);
    }
  }

  private message(error: unknown): string {
    const err = error as { error?: { message?: string }; message?: string };
    return err?.error?.message || err?.message || 'Unexpected courier error.';
  }
}
