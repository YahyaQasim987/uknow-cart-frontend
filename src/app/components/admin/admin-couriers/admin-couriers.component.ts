import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, CourierProvider } from '../../../services/api.service';
import { StoreService } from '../../../services/store.service';

@Component({
  selector: 'app-admin-couriers',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 pb-16 font-luxury-body">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs">
        <div>
          <span class="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold text-xs font-mono uppercase tracking-wider">
            Logistics Automation
          </span>
          <h1 class="text-2xl font-bold font-luxury-display text-stone-900 dark:text-stone-100 mt-1.5">
            Couriers & Shipment Booking (کورئیر انٹیگریشن)
          </h1>
          <p class="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-3xl">
            Trax is pre-configured. Paste the API key from the courier portal and bookings, tracking, labels and cancellation
            run from the Orders screen. A second courier only needs its base URL, API key and endpoint paths here — no code change.
          </p>
        </div>
        <div class="flex items-center gap-2 self-start sm:self-auto">
          <button type="button" (click)="reload()" class="px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer">
            ↻ Reload
          </button>
          <button type="button" (click)="showAdd.set(!showAdd())" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer">
            + Add Courier
          </button>
        </div>
      </div>

      @if (showAdd()) {
        <div class="p-5 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 space-y-3">
          <h2 class="text-sm font-bold text-stone-900 dark:text-stone-100">Add another courier</h2>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
              Courier name
              <input [(ngModel)]="addForm.displayName" placeholder="e.g. PostEx" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-normal" />
            </label>
            <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
              Key (short code)
              <input [(ngModel)]="addForm.providerKey" placeholder="e.g. postex" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
            </label>
            <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
              API base URL
              <input [(ngModel)]="addForm.apiBaseUrl" placeholder="https://api.example.com/v1" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
            </label>
          </div>
          <div class="flex gap-2">
            <button type="button" (click)="addCourier()" [disabled]="adding() || !addForm.displayName.trim()" class="px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-bold disabled:opacity-50 cursor-pointer">
              {{ adding() ? 'Adding…' : 'Create courier' }}
            </button>
            <button type="button" (click)="showAdd.set(false)" class="px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold cursor-pointer">Cancel</button>
          </div>
        </div>
      }

      @if (loading()) {
        <div class="p-8 text-center text-sm text-stone-500 dark:text-stone-400">Loading courier integrations…</div>
      } @else if (providers().length === 0) {
        <div class="p-8 text-center text-sm text-stone-500 dark:text-stone-400">No courier configured yet. Use “Add Courier”.</div>
      }

      @for (p of providers(); track p.providerKey) {
        @let d = drafts[p.providerKey];
        <div class="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs overflow-hidden">
          <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40">
            <div class="flex items-center gap-3 min-w-0">
              <span class="text-xl">🚚</span>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">{{ p.displayName }}</h2>
                  <span class="px-2 py-0.5 rounded-full text-[0.625rem] font-mono font-bold bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300">{{ p.providerKey }}</span>
                  @if (p.isDefault) {
                    <span class="px-2 py-0.5 rounded-full text-[0.625rem] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">DEFAULT</span>
                  }
                </div>
                <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400 mt-0.5">
                  {{ p.configured ? 'API key & endpoints configured' : 'Waiting for API key / base URL' }} · {{ p.apiKeyPreview || 'no key saved' }}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-3 flex-wrap">
              <label class="flex items-center gap-2 text-xs font-bold text-stone-600 dark:text-stone-300 cursor-pointer">
                <input type="checkbox" [(ngModel)]="d.enabled" class="w-4 h-4 accent-amber-600" />
                Enabled
              </label>
              <button type="button" (click)="setDefault(p)" class="text-[0.6875rem] font-bold px-2.5 py-1 rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer">
                Set default
              </button>
            </div>
          </div>

          <div class="p-5 space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Display name
                <input [(ngModel)]="d.displayName" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                API base URL
                <input [(ngModel)]="d.apiBaseUrl" placeholder="https://sonic.pk/api/v1" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                API key {{ p.apiKeySet ? '(saved — leave blank to keep)' : '' }}
                <input type="password" [(ngModel)]="d.apiKey" [placeholder]="p.apiKeySet ? '••••••••' : 'Paste API key'" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Auth header
                <input [(ngModel)]="d.authHeader" placeholder="Authorization" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Auth scheme
                <input [(ngModel)]="d.authScheme" placeholder="Bearer" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Pickup address ID
                <input [(ngModel)]="d.pickupAddressId" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Service code
                <input [(ngModel)]="d.serviceCode" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Weight per item (kg)
                <input type="number" min="0.1" step="0.1" [(ngModel)]="d.defaultWeightKg" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-normal" />
              </label>
              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Extra headers (JSON)
                <input [(ngModel)]="d.extraHeaders" placeholder='{"X-Client":"uknow"}' class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
              </label>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Book method
                  <select [(ngModel)]="d.bookMethod" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal">
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                  </select>
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Book path
                  <input [(ngModel)]="d.bookPath" placeholder="/book" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Track path
                  <input [(ngModel)]="d.trackPath" placeholder="/track/:trackingNumber" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Cancel path
                  <input [(ngModel)]="d.cancelPath" placeholder="/cancel" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Label path
                  <input [(ngModel)]="d.labelPath" placeholder="/label/:trackingNumber" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Tracking field (response path)
                  <input [(ngModel)]="d.trackingField" placeholder="data.tracking_number" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Status field
                  <input [(ngModel)]="d.statusField" placeholder="data.status" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Events field
                  <input [(ngModel)]="d.eventsField" placeholder="data.events" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
                <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                  Label field
                  <input [(ngModel)]="d.labelField" placeholder="data.label_url" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 font-mono font-normal" />
                </label>
              </div>

              <label class="text-xs font-bold text-stone-600 dark:text-stone-300">
                Booking payload template (JSON)
                <textarea [(ngModel)]="d.payloadTemplate" rows="14" spellcheck="false" class="mt-1 w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-600 bg-stone-950 text-emerald-200 font-mono text-[0.6875rem] leading-relaxed"></textarea>
                <span class="block mt-1 text-[0.625rem] font-normal text-stone-500 dark:text-stone-400">
                  Placeholders: orderId, customerName, customerPhone, customerEmail, customerCity, customerAddress,
                  postalCode, itemsJson, itemCount, weight, orderTotal, codAmount, paymentType, pickupAddressId,
                  serviceCode, note. Do not wrap placeholders in quotes.
                </span>
              </label>
            </div>

            @if (p.notes) {
              <p class="text-[0.6875rem] text-stone-500 dark:text-stone-400">{{ p.notes }}</p>
            }

            @if (testResults()[p.providerKey]; as result) {
              <div class="p-3 rounded-xl text-xs border" [class.bg-emerald-50]="result.reachable" [class.dark:bg-emerald-950/30]="result.reachable" [class.border-emerald-300]="result.reachable" [class.bg-rose-50]="!result.reachable" [class.border-rose-300]="!result.reachable">
                <strong>{{ result.reachable ? 'Reachable' : 'Unreachable' }}</strong>
                (HTTP {{ result.httpStatus }}, {{ result.durationMs }} ms) — {{ result.note }}
              </div>
            }

            <div class="flex flex-wrap items-center gap-2 pt-1">
              <button type="button" (click)="save(p)" [disabled]="saving() === p.providerKey" class="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold disabled:opacity-60 cursor-pointer">
                {{ saving() === p.providerKey ? 'Saving…' : '💾 Save courier' }}
              </button>
              <button type="button" (click)="test(p)" [disabled]="testing() === p.providerKey" class="px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-60 cursor-pointer">
                {{ testing() === p.providerKey ? 'Testing…' : '⚡ Test connection' }}
              </button>
              @if (!p.isDefault) {
                <button type="button" (click)="remove(p)" class="px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer">
                  Delete
                </button>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `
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
