import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { SettingsService, StoreSettings } from '../../../services/settings.service';
import { ExternalProductComparisonService } from '../../../services/external-comparison.service';
import { ApiService } from '../../../services/api.service';

type SettingsTab = 
  | 'general' 
  | 'contact' 
  | 'currency' 
  | 'operations' 
  | 'address' 
  | 'shipping' 
  | 'payments' 
  | 'inventory' 
  | 'storefront' 
  | 'comparison';

@Component({
  selector: 'app-admin-settings',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-settings.component.html',
  styleUrl: './admin-settings.component.css'
})
export class AdminSettingsComponent implements OnInit {
  store = inject(StoreService);
  settingsService = inject(SettingsService);
  comparisonService = inject(ExternalProductComparisonService);
  api = inject(ApiService);

  activeTab = signal<SettingsTab>('general');
  isSaving = signal<boolean>(false);
  saveSuccessMessage = signal<string>('');

  // Each admin/seller has their own bank account. These details are attached to
  // the seller-wise advance-payment row of every order containing their products.
  sellerBankName = signal<string>(this.store.currentUser()?.bankName || '');
  sellerBankAccountTitle = signal<string>(this.store.currentUser()?.bankAccountTitle || '');
  sellerBankAccountNumber = signal<string>(this.store.currentUser()?.bankAccountNumber || '');
  sellerBankSaving = signal<boolean>(false);

  // Local working copy of the settings form
  form: StoreSettings = { ...this.settingsService.settings() };

  ngOnInit() {
    const user = this.store.currentUser();
    if (user) {
      this.sellerBankName.set(user.bankName || '');
      this.sellerBankAccountTitle.set(user.bankAccountTitle || '');
      this.sellerBankAccountNumber.set(user.bankAccountNumber || '');
    }
  }

  cleanPhone(phone: string): string {
    return (phone || '').replace(/[^0-9]/g, '');
  }

  async saveSellerBankDetails() {
    const bankName = this.sellerBankName().trim();
    const bankAccountTitle = this.sellerBankAccountTitle().trim();
    const bankAccountNumber = this.sellerBankAccountNumber().trim();
    if (!bankName || !bankAccountTitle || !bankAccountNumber) {
      this.store.addNotification('Bank Details Required', 'Bank name, account holder name, and account number are required.', 'system');
      return;
    }
    this.sellerBankSaving.set(true);
    try {
      const response = await this.api.updateProfile({ bankName, bankAccountTitle, bankAccountNumber });
      if (!response?.success || !response.user) {
        throw new Error(response?.message || 'The backend did not save your bank details.');
      }
      this.store.currentUser.update(user => user ? {
        ...user,
        bankName: response.user?.bankName,
        bankAccountTitle: response.user?.bankAccountTitle,
        bankAccountNumber: response.user?.bankAccountNumber
      } : user);
      this.store.addNotification('Bank Details Saved', 'Your seller bank details will now appear on orders for your products.', 'system');
    } catch (error) {
      this.store.addNotification('Bank Details Failed', error instanceof Error ? error.message : 'Could not save your bank details.', 'system');
    } finally {
      this.sellerBankSaving.set(false);
    }
  }

  async saveChanges() {
    this.isSaving.set(true);

    try {
      const res = await this.settingsService.saveSettingsToServer(this.form);
      
      // Update store service currency if default currency was modified
      if (this.store.currency() !== this.form.defaultCurrency) {
        this.store.setCurrency(this.form.defaultCurrency);
      }

      this.saveSuccessMessage.set('All Store Settings successfully saved to backend database! All customer storefront channels updated.');
      
      // Add notification in admin toast
      this.store.addNotification(
        'Store Settings Saved',
        `Store identity, contact info, operational hours and address saved to backend database successfully.`,
        'system'
      );

      setTimeout(() => {
        this.saveSuccessMessage.set('');
      }, 5000);
    } catch (err: any) {
      this.store.addNotification('Save Error', err?.message || 'Failed to sync with backend', 'system');
    } finally {
      this.isSaving.set(false);
    }
  }

  testBackendBinding() {
    this.saveChanges();
  }

  resetDefaults() {
    if (confirm('Are you sure you want to reset all store settings to default factory values?')) {
      this.settingsService.resetToDefaults();
      this.form = { ...this.settingsService.settings() };
      this.store.addNotification('Settings Reset', 'All store configurations reverted to default values.', 'system');
    }
  }
}
