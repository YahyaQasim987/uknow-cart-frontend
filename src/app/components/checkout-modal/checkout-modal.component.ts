import { Component, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { StoreService, BlacklistedCity } from '../../services/store.service';
import { ApiService } from '../../services/api.service';
import { WhatsappService } from '../../services/whatsapp.service';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-checkout-modal',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './checkout-modal.component.html',
  styleUrl: './checkout-modal.component.css'
})
export class CheckoutModalComponent {
  store = inject(StoreService);
  api = inject(ApiService);
  whatsapp = inject(WhatsappService);

  isCityRestricted = signal<boolean>(false);
  restrictedCityInfo = signal<BlacklistedCity | null>(null);
  checkoutPricing = signal<any>(null);
  private pricingRequestId = 0;

  // Anti-fraud item city restriction errors
  cartCityBlockedItems = signal<Array<{ product: Product; allowedCities: string[] }>>([]);

  // Optional seller-wise proof drafts; submitted after the order is created.
  advanceProofDrafts = signal<Record<string, {
    accountHolderName: string;
    paymentPlatform: string;
    transactionReference: string;
    image: File | null;
  }>>({});

  checkoutForm = new FormGroup({
    customerName: new FormControl('', [Validators.required, Validators.minLength(2)]),
    customerPhone: new FormControl('', [Validators.required, Validators.pattern(/^[0-9+\-\s]{10,15}$/)]),
    customerCity: new FormControl('Karachi', [Validators.required]),
    postalCode: new FormControl('', [Validators.required, Validators.pattern(/^[0-9]{4,6}$/)]),
    deliverySpeed: new FormControl<'standard' | 'urgent'>('standard'),
    customerAddress: new FormControl('', [Validators.required, Validators.minLength(5)]),
    paymentMethod: new FormControl<'cod'>('cod', [Validators.required])
  });

  constructor() {
    this.checkCity(this.checkoutForm.controls.customerCity.value || 'Karachi');

    this.checkoutForm.controls.customerCity.valueChanges.subscribe(val => {
      this.checkCity(val || '');
      void this.refreshCheckoutPricing();
    });
    this.checkoutForm.valueChanges.subscribe(() => void this.refreshCheckoutPricing());
    effect(() => {
      const open = this.store.isCheckoutOpen();
      this.store.selectedCartItems();
      this.store.activeCoupon();
      if (open) void this.refreshCheckoutPricing();
    });
  }

  /** Server-authoritative totals so city/global advance policies apply in the quick modal too. */
  private async refreshCheckoutPricing(): Promise<void> {
    if (!this.store.isCheckoutOpen()) return;
    const requestId = ++this.pricingRequestId;
    const items = this.store.selectedCartItems();
    if (!items.length) {
      this.checkoutPricing.set(null);
      return;
    }
    try {
      const response = await this.api.calculatePricing({
        items: items.map(item => ({
          productId: item.product.parentProductId || item.product.id,
          variantId: item.selectedVariant?.id,
          quantity: item.quantity
        })),
        couponCode: this.store.activeCoupon() || undefined,
        deliverySpeed: this.checkoutForm.controls.deliverySpeed.value || 'standard',
        city: this.checkoutForm.controls.customerCity.value || undefined
      });
      if (requestId !== this.pricingRequestId) return;
      this.checkoutPricing.set(response?.success ? response : null);
    } catch (error) {
      if (requestId === this.pricingRequestId) this.checkoutPricing.set(null);
    }
  }

  checkCity(cityName: string) {
    if (!cityName.trim()) {
      this.isCityRestricted.set(false);
      this.restrictedCityInfo.set(null);
      this.cartCityBlockedItems.set([]);
      return;
    }

    // 1. Blacklist check
    const isBlocked = this.store.isCityBlacklisted(cityName);
    this.isCityRestricted.set(isBlocked);
    if (isBlocked) {
      const info = this.store.getCityBlacklistInfo(cityName) || null;
      this.restrictedCityInfo.set(info);
      this.store.addNotification(
        '⚠️ Restricted Delivery City',
        `"${cityName}" is in restricted delivery zone: ${info?.reason || 'High order fraud'}.`
      );
    } else {
      this.restrictedCityInfo.set(null);
    }

    // 2. Anti-fraud product specific city restrictions
    const validation = this.store.validateCartCityRestrictions(cityName);
    this.cartCityBlockedItems.set(validation.blockedItems);
    if (validation.hasError) {
      const names = validation.blockedItems.map(b => b.product.name).join(', ');
      this.store.addNotification(
        '🛡️ Anti-Fraud City Restriction',
        `Item(s) [${names}] can only be dispatched to specific verified cities. Delivery to "${cityName}" is not available.`
      );
    }
  }

  getBaseDeliveryFee(): number {
    const items = this.store.selectedCartItems();
    if (items.length === 0) return this.store.standardDeliveryFee();
    let customFound = false;
    const baseFee = items.reduce((max, it) => {
      const fee = Number(it.product.deliveryCharges);
      if (Number.isFinite(fee) && fee > 0) {
        customFound = true;
        return Math.max(max, fee);
      }
      return max;
    }, 0);
    return customFound ? baseFee : this.store.standardDeliveryFee();
  }

  getUrgentDeliveryFee(): number {
    return this.getBaseDeliveryFee() + (this.store.urgentDeliveryFee() || 600);
  }

  getDeliveryFee(): number {
    const serverFee = Number(this.checkoutPricing()?.totalShipping);
    if (Number.isFinite(serverFee) && serverFee > 0) return serverFee;
    return this.checkoutForm.controls.deliverySpeed.value === 'urgent'
      ? this.getUrgentDeliveryFee()
      : this.getBaseDeliveryFee();
  }

  requiresAdvancePayment(): boolean {
    return this.getAdvancePaymentDue() > 0;
  }

  /** Delivery advance configured on the product (standard or urgent). */
  getDeliveryAdvanceDue(): number {
    const serverDue = Number(this.checkoutPricing()?.deliveryAdvanceDue);
    if (Number.isFinite(serverDue)) return serverDue;
    const shipping = this.getDeliveryFee();
    if (!(shipping > 0)) return 0;
    const urgent = this.checkoutForm.controls.deliverySpeed.value === 'urgent';
    let best = 0;
    for (const item of this.store.selectedCartItems()) {
      const p = item.selectedVariant || item.product;
      const rules: Array<{ type?: 'percentage' | 'fixed'; value?: number }> = [];
      if (urgent && p.urgentDeliveryAdvanceRequired) {
        rules.push({ type: p.urgentDeliveryAdvanceType, value: p.urgentDeliveryAdvanceValue });
      }
      if (p.deliveryAdvanceRequired) {
        rules.push({ type: p.deliveryAdvanceType, value: p.deliveryAdvanceValue });
      }
      for (const rule of rules) {
        const value = Number(rule.value);
        if (!Number.isFinite(value) || value <= 0) continue;
        const amount = rule.type === 'fixed'
          ? Math.min(value, shipping)
          : shipping * (Math.min(value, 100) / 100);
        best = Math.max(best, amount);
      }
    }
    return Math.round(Math.min(shipping, best));
  }

  getAdvancePaymentDue(): number {
    const serverDue = Number(this.checkoutPricing()?.advancePaymentDue);
    if (Number.isFinite(serverDue)) return serverDue;
    return this.getProductAdvanceDue() + this.getDeliveryAdvanceDue();
  }

  getProductAdvanceDue(): number {
    const serverDue = Number(this.checkoutPricing()?.productAdvanceDue);
    if (Number.isFinite(serverDue)) return serverDue;
    return this.store.selectedCartItems().reduce((sum, item) => {
      const p = item.selectedVariant || item.product;
      if (!p.advancePaymentRequired) return sum;
      const unitPrice = item.selectedVariant?.price ?? item.product.price;
      const advType = p.advancePaymentType || 'percentage';
      let unitAdvance = 0;
      if (advType === 'percentage') {
        const percent = Number(p.advancePaymentValue ?? p.advancePaymentPercent);
        if (Number.isFinite(percent) && percent > 0) {
          unitAdvance = Math.min(unitPrice, Math.round(unitPrice * (Math.min(percent, 100) / 100)));
        }
      } else {
        unitAdvance = Math.min(Number(p.advancePaymentValue ?? p.advancePaymentAmount) || 0, unitPrice);
      }
      return sum + unitAdvance * item.quantity;
    }, 0);
  }

  getCodRemainingDue(): number {
    return Math.max(0, this.getTotalOrderAmount() - this.getAdvancePaymentDue());
  }

  checkoutAdvanceSellers(): Array<{
    adminId: string;
    sellerName: string;
    bankName: string;
    bankAccountTitle: string;
    bankAccountNumber: string;
    amountDue: number;
  }> {
    const grouped = new Map<string, { adminId: string; sellerName: string; bankName: string; bankAccountTitle: string; bankAccountNumber: string; amountDue: number }>();
    const items = this.store.selectedCartItems().length ? this.store.selectedCartItems() : this.store.cart();
    const pricedItems = Array.isArray(this.checkoutPricing()?.items) ? this.checkoutPricing()!.items : [];
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const product = item.product;
      const adminId = product.adminId || product.ownerId;
      if (!adminId) continue;
      const p = item.selectedVariant || product;
      const pricedLineAdvance = Number(pricedItems[index]?.lineAdvance);
      let due = Number.isFinite(pricedLineAdvance) && pricedLineAdvance > 0 ? pricedLineAdvance : 0;
      if (!(due > 0)) {
        if (!p.advancePaymentRequired) continue;
        const unitPrice = item.selectedVariant?.price ?? product.price;
        const advType = p.advancePaymentType || 'percentage';
        let unitAdvance = 0;
        if (advType === 'percentage') {
          const percent = Number(p.advancePaymentValue ?? p.advancePaymentPercent);
          if (Number.isFinite(percent) && percent > 0) {
            unitAdvance = Math.min(unitPrice, Math.round(unitPrice * (Math.min(percent, 100) / 100)));
          }
        } else {
          unitAdvance = Math.min(Number(p.advancePaymentValue ?? p.advancePaymentAmount) || 0, unitPrice);
        }
        due = unitAdvance * item.quantity;
      }
      if (!(due > 0)) continue;
      const current = grouped.get(adminId) || {
        adminId,
        sellerName: product.ownerName || 'Seller',
        bankName: product.ownerBankName || '',
        bankAccountTitle: product.ownerBankAccountTitle || '',
        bankAccountNumber: product.ownerBankAccountNumber || '',
        amountDue: 0
      };
      current.amountDue += due;
      grouped.set(adminId, current);
    }
        const sellers = [...grouped.values()];
    // Without server pricing, add the locally known product-level delivery advance.
    if (!pricedItems.length) {
      const deliveryAdvance = this.getDeliveryAdvanceDue();
      if (deliveryAdvance > 0) {
        if (sellers.length) {
          sellers[0].amountDue += deliveryAdvance;
        } else {
          const first = items.find(item => item.product.adminId || item.product.ownerId);
          if (first) {
            const adminId = (first.product.adminId || first.product.ownerId)!;
            sellers.push({
              adminId,
              sellerName: first.product.ownerName || 'Seller',
              bankName: first.product.ownerBankName || '',
              bankAccountTitle: first.product.ownerBankAccountTitle || '',
              bankAccountNumber: first.product.ownerBankAccountNumber || '',
              amountDue: deliveryAdvance
            });
          }
        }
      }
    }
    if (sellers.length === 1) {
      sellers[0].amountDue = this.getAdvancePaymentDue();
    } else if (sellers.length > 1) {
      const computed = sellers.reduce((sum, seller) => sum + seller.amountDue, 0);
      const serverDue = this.getAdvancePaymentDue();
      if (serverDue > 0 && Math.abs(serverDue - computed) > 0.01) {
        sellers[sellers.length - 1].amountDue = Math.max(0, sellers[sellers.length - 1].amountDue + (serverDue - computed));
      }
    }

    return sellers;
  }

  getTotalOrderAmount(): number {
    const serverTotal = Number(this.checkoutPricing()?.total);
    if (Number.isFinite(serverTotal)) return serverTotal;
    return this.store.selectedCartSubtotal() + this.getDeliveryFee();
  }

  getAdvanceProofDraft(adminId: string) {
    return this.advanceProofDrafts()[adminId] || {
      accountHolderName: this.checkoutForm.controls.customerName.value || this.store.currentUser()?.name || '',
      paymentPlatform: 'Bank Transfer',
      transactionReference: '',
      image: null
    };
  }

  updateAdvanceProofField(adminId: string, field: 'accountHolderName' | 'paymentPlatform' | 'transactionReference', value: string) {
    this.advanceProofDrafts.update(drafts => ({
      ...drafts,
      [adminId]: { ...this.getAdvanceProofDraft(adminId), [field]: value }
    }));
  }

  onAdvanceProofImageSelected(adminId: string, event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.store.addNotification('Invalid Proof Image', 'Choose one JPG, PNG, or WEBP image up to 5 MB.', 'system');
      input.value = '';
      return;
    }
    this.advanceProofDrafts.update(drafts => ({
      ...drafts,
      [adminId]: { ...this.getAdvanceProofDraft(adminId), image: file }
    }));
  }

  private async submitAdvanceProofs(
    orderId: string,
    sellers: ReturnType<CheckoutModalComponent['checkoutAdvanceSellers']>,
    drafts: Record<string, { accountHolderName: string; paymentPlatform: string; transactionReference: string; image: File | null }>
  ) {
    let submitted = 0;
    let failed = 0;
    for (const seller of sellers) {
      const draft = drafts[seller.adminId];
      if (!draft?.image) continue;
      const accountHolderName = draft.accountHolderName.trim();
      const transactionReference = draft.transactionReference.trim();
      if (!accountHolderName || !transactionReference) continue;
      try {
        await this.api.submitOrderPaymentProof(orderId, {
          adminId: seller.adminId,
          accountHolderName,
          paymentPlatform: draft.paymentPlatform.trim() || 'Bank Transfer',
          transactionReference,
          amount: seller.amountDue,
          image: draft.image
        });
        submitted += 1;
      } catch (error) {
        failed += 1;
      }
    }
    if (submitted) {
      this.store.addNotification('Proof Submitted', `${submitted} seller payment proof(s) sent for manual verification.`, 'system');
    }
    if (failed) {
      this.store.addNotification('Some Proofs Not Submitted', `${failed} proof(s) could not be submitted. Use My Orders to retry.`, 'system');
    }
  }

  setPaymentMethod(method: 'cod') {
    this.checkoutForm.controls.paymentMethod.setValue(method);
  }

  async placeOrder() {
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      this.store.addNotification('Required Fields', 'Please provide your full name, phone number, and street address.');
      return;
    }

    if (this.cartCityBlockedItems().length > 0) {
      this.store.addNotification(
        '⚠️ Cannot Place Order',
        `Some items in your cart have anti-fraud city restrictions and cannot be dispatched to "${this.checkoutForm.value.customerCity}".`
      );
      return;
    }

    const val = this.checkoutForm.value;
    const isAdv = this.requiresAdvancePayment();
    const advanceSellers = isAdv ? this.checkoutAdvanceSellers() : [];
    const advanceDrafts = this.advanceProofDrafts();
    const order = await this.store.placeOrder({
      name: val.customerName || '',
      phone: val.customerPhone || '',
      city: val.customerCity || '',
      postalCode: val.postalCode || '',
      deliverySpeed: val.deliverySpeed || 'standard',
      address: val.customerAddress || '',
      paymentMethod: isAdv ? 'bank_transfer' : 'cod'
    });

    if (!order) return;

    if (advanceSellers.length) {
      await this.submitAdvanceProofs(order.id, advanceSellers, advanceDrafts);
      this.advanceProofDrafts.set({});
    }

    this.checkoutForm.reset({
      customerName: '',
      customerPhone: '',
      customerCity: 'Karachi',
      postalCode: '',
      deliverySpeed: 'standard',
      customerAddress: '',
      paymentMethod: 'cod'
    });

    this.store.isCheckoutOpen.set(false);
    if (isAdv) {
      this.store.addNotification(
        'Advance Payment Required',
        `Order #${order.id} placed! Please go to My Orders to submit payment proof.`
      );
      this.store.openOrderHistory();
    } else {
      this.store.addNotification('Dispatch Logged', `Order #${order.id} placed. Our concierge is preparing your parcel.`);
    }
  }
}
