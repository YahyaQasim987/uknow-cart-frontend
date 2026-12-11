import { Component, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { StoreService, BlacklistedCity } from '../../services/store.service';
import { Product } from '../../models/product.model';
import { ApiService } from '../../services/api.service';

type CheckoutStep = 'shipping' | 'success';

@Component({
  selector: 'app-checkout-page',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './checkout-page.component.html',
  styleUrl: './checkout-page.component.css'
})
export class CheckoutPageComponent {
  store = inject(StoreService);
  api = inject(ApiService);

  isSubmitting = signal<boolean>(false);
  orderPlacedId = signal<string | null>(null);
  placedPaymentStatus = signal<string>('pending');
  checkoutPricing = signal<any | null>(null);
  pricingError = signal<string | null>(null);
  private pricingRequestId = 0;

  // Optional proof drafts, keyed by seller (adminId). They are submitted after the order exists.
  advanceProofDrafts = signal<Record<string, {
    accountHolderName: string;
    paymentPlatform: string;
    transactionReference: string;
    image: File | null;
  }>>({});

  currentStep = signal<CheckoutStep>('shipping');

  isCityRestricted = signal<boolean>(false);
  restrictedCityInfo = signal<BlacklistedCity | null>(null);

  // Anti-fraud item city restriction errors
  cartCityBlockedItems = signal<Array<{ product: Product; allowedCities: string[] }>>([]);

  checkoutForm = new FormGroup({
    name: new FormControl('', [Validators.required, Validators.minLength(3)]),
    phone: new FormControl('', [Validators.required, Validators.pattern(/^[0-9+ ]{10,15}$/)]),
    email: new FormControl('', [Validators.email]),
    city: new FormControl('Karachi', [Validators.required]),
    postalCode: new FormControl('', [Validators.required, Validators.pattern(/^[0-9]{4,6}$/)]),
    deliverySpeed: new FormControl<'standard' | 'urgent'>('standard'),
    address: new FormControl('', [Validators.required, Validators.minLength(6)]),
    paymentMethod: new FormControl<'cod' | 'bank_transfer'>('cod'),
    notes: new FormControl('')
  });

  pakistanCities = [
    'Karachi',
    'Lahore',
    'Islamabad',
    'Rawalpindi',
    'Faisalabad',
    'Multan',
    'Peshawar',
    'Quetta',
    'Sialkot',
    'Gujranwala',
    'Hyderabad',
    'Abbottabad',
    'Bahawalpur',
    'Sukkur',
    'Gwadar'
  ];

  constructor() {
    this.checkCityRestrictions(this.checkoutForm.controls.city.value || 'Karachi');

    this.checkoutForm.controls.city.valueChanges.subscribe(val => {
      this.store.setDeliveryCity(val || '');
      this.checkCityRestrictions(val || '');
    });
    this.checkoutForm.valueChanges.subscribe(() => void this.refreshCheckoutPricing());
    effect(() => {
      this.store.checkoutItems();
      this.store.activeCoupon();
      void this.refreshCheckoutPricing();
    });

    effect(() => {
      const user = this.store.currentUser();
      if (user) {
        if (!this.checkoutForm.controls.name.value && user.name) {
          this.checkoutForm.patchValue({ name: user.name });
        }
        if (!this.checkoutForm.controls.phone.value && user.phone) {
          this.checkoutForm.patchValue({ phone: user.phone });
        }
        if (!this.checkoutForm.controls.email.value && user.email) {
          this.checkoutForm.patchValue({ email: user.email });
        }
        if (user.city) {
          this.checkoutForm.patchValue({ city: user.city });
        }
        if (!this.checkoutForm.controls.address.value && user.address) {
          this.checkoutForm.patchValue({ address: user.address });
        }
      }
    });

    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to proceed with checkout.');
    }
  }

  private async refreshCheckoutPricing(): Promise<void> {
      const requestId = ++this.pricingRequestId;
      const items = this.store.checkoutItems();
      if (!items.length) {
        this.checkoutPricing.set(null);
        this.pricingError.set(null);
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
          city: this.checkoutForm.controls.city.value || undefined
        });
        if (requestId !== this.pricingRequestId) return;
        if (!response?.success) throw new Error(response?.message || 'Checkout pricing could not be verified.');
        this.checkoutPricing.set(response);
        this.pricingError.set(null);
      } catch (error) {
        if (requestId !== this.pricingRequestId) return;
        this.checkoutPricing.set(null);
        this.pricingError.set(error instanceof Error ? error.message : 'Checkout pricing could not be verified.');
      }
    }

  requiresAdvancePayment(): boolean {
    const serverDue = Number(this.checkoutPricing()?.advancePaymentDue);
    if (Number.isFinite(serverDue)) return serverDue > 0;
    return this.store.checkoutItems().some(item => {
      const p = item.selectedVariant || item.product;
      if (!p.advancePaymentRequired) return false;
      const advType = p.advancePaymentType || 'percentage';
      if (advType === 'percentage') {
        return (Number(p.advancePaymentValue ?? p.advancePaymentPercent) || 0) > 0;
      }
      return (Number(p.advancePaymentValue ?? p.advancePaymentAmount) || 0) > 0;
    });
  }

  getAdvancePaymentDue(): number {
    const serverDue = Number(this.checkoutPricing()?.advancePaymentDue);
    if (Number.isFinite(serverDue)) return serverDue;
    return this.store.checkoutItems().reduce((sum, item) => {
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
      const serverDue = Number(this.checkoutPricing()?.codRemainingDue);
      if (Number.isFinite(serverDue)) return serverDue;
      return Math.max(0, this.getTotalPayable() - this.getAdvancePaymentDue());
    }

  private checkoutItems() {
    const selected = this.store.checkoutItems();
    return selected.length ? selected : this.store.cart();
  }

  private itemAdvance(item: ReturnType<CheckoutPageComponent['checkoutItems']>[number]): number {
    const p = item.selectedVariant || item.product;
    if (!p.advancePaymentRequired) return 0;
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
    return unitAdvance * item.quantity;
  }

  /** Product-level delivery advance estimate used before server pricing arrives. */
  private itemDeliveryAdvance(item: ReturnType<CheckoutPageComponent['checkoutItems']>[number]): number {
    const p = item.selectedVariant || item.product;
    if (!p.deliveryAdvanceRequired) return 0;
    const value = Number(p.deliveryAdvanceValue);
    if (!Number.isFinite(value) || value <= 0) return 0;
    const customFee = Number(p.deliveryCharges);
    const shipping = Number.isFinite(customFee) && customFee > 0
      ? customFee
      : this.store.standardDeliveryFeeForCity(this.checkoutForm.controls.city.value || '');
    const amount = p.deliveryAdvanceType === 'fixed'
      ? Math.min(value, shipping)
      : shipping * (Math.min(value, 100) / 100);
    return Math.round(amount);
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
    const items = this.checkoutItems();
    const pricedItems = Array.isArray(this.checkoutPricing()?.items) ? this.checkoutPricing()!.items : [];
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const product = item.product;
      const adminId = product.adminId || product.ownerId;
      if (!adminId) continue;
      // The server line advance already contains product + delivery advance
      // (including city/global policies); fall back to local product-level rules.
      const pricedLineAdvance = Number(pricedItems[index]?.lineAdvance);
      const due = Number.isFinite(pricedLineAdvance) && pricedLineAdvance > 0
        ? pricedLineAdvance
        : this.itemAdvance(item) + this.itemDeliveryAdvance(item);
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

  getAdvanceProofDraft(adminId: string) {
    return this.advanceProofDrafts()[adminId] || {
      accountHolderName: this.checkoutForm.controls.name.value || this.store.currentUser()?.name || '',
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

  onCheckoutProofImageSelected(adminId: string, event: Event) {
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

  private async submitCheckoutProofs(
    orderId: string,
    sellers: ReturnType<CheckoutPageComponent['checkoutAdvanceSellers']>,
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

  getActiveManualPaymentMethods(): Array<{ id: string; label: string; title: string; account: string }> {
      const settings = this.store.settingsService.settings();
      const methods: Array<{ id: string; label: string; title: string; account: string }> = [];
      if (settings.enableEasyPaisa && settings.easypaisaAccountNumber) {
        methods.push({
          id: 'EasyPaisa',
          label: 'EasyPaisa',
          title: settings.easypaisaAccountTitle,
          account: settings.easypaisaAccountNumber
        });
      }
      if (settings.enableJazzCash && settings.jazzcashAccountNumber) {
        methods.push({
          id: 'JazzCash',
          label: 'JazzCash',
          title: settings.jazzcashAccountTitle,
          account: settings.jazzcashAccountNumber
        });
      }
      return methods;
  }

  checkCityRestrictions(cityName: string) {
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
    } else {
      this.restrictedCityInfo.set(null);
    }

    // 2. Specific product anti-fraud city restrictions
    const validation = this.store.validateCartCityRestrictions(cityName);
    this.cartCityBlockedItems.set(validation.blockedItems);
    if (validation.hasError) {
      const names = validation.blockedItems.map(b => b.product.name).join(', ');
      this.store.addNotification(
        '🛡️ Fraud Risk City Restriction',
        `Item(s) [${names}] can only be dispatched to specific verified cities. Delivery to "${cityName}" is restricted.`
      );
    }
  }

  // Primary action button from Checkout Form
  async onConfirmOrder() {
    if (this.isSubmitting()) {
      return;
    }

    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to place your order.');
      return;
    }

    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      this.store.addNotification('Incomplete Order Details', 'Please fill in your recipient name, valid Pakistani mobile number, and complete postal address.');
      return;
    }

    if (this.cartCityBlockedItems().length > 0) {
      this.store.addNotification(
        '⚠️ Cannot Place Order',
        `Some items in your cart have anti-fraud city restrictions and cannot be dispatched to "${this.checkoutForm.value.city}". Please change delivery city or remove restricted items.`
      );
      return;
    }

    if (!this.checkoutPricing()) {
      try {
        await this.refreshCheckoutPricing();
      } catch (e) {
        // Fall back gracefully to local calculation without blocking the customer
      }
    }

    this.executeOrderPlacement();
  }

  getBaseDeliveryFee(): number {
    const items = this.store.checkoutItems();
    if (items.length === 0) return this.store.standardDeliveryFee();
    let     customFound = false;
    const cityFee = this.store.standardDeliveryFeeForCity(this.checkoutForm.controls.city.value || '');
    const baseFee = items.reduce((max, it) => {
      const fee = Number(it.product.deliveryCharges);
      if (Number.isFinite(fee) && fee > 0) {
        customFound = true;
        return Math.max(max, fee);
      }
      return max;
    }, 0);
    return customFound ? baseFee : cityFee;
  }

  getProductAdvanceDue(): number {
    const value = Number(this.checkoutPricing()?.productAdvanceDue);
    return Number.isFinite(value) ? value : this.getAdvancePaymentDue();
  }

  getDeliveryAdvanceDue(): number {
    const value = Number(this.checkoutPricing()?.deliveryAdvanceDue);
    return Number.isFinite(value) ? value : 0;
  }

  deliveryChargeSourceLabel(): string {
    const source = this.checkoutPricing()?.deliveryChargeSource;
    if (source === 'custom') return 'Custom product delivery rate applied';
    return `Standard store rate Rs. ${this.getDeliveryFee()}`;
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

  // Calculate grand invoice total
  getTotalPayable(): number {
    const serverTotal = Number(this.checkoutPricing()?.total);
    if (Number.isFinite(serverTotal)) return serverTotal;
    const subtotal = this.store.checkoutSubtotal();
    return subtotal + this.getDeliveryFee();
  }

  async executeOrderPlacement() {
    if (this.isSubmitting()) return;
    this.isSubmitting.set(true);

    if (!this.store.currentUser()) {
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
      this.store.addNotification('Login Required', 'Please sign in to place your order.');
      this.isSubmitting.set(false);
      return;
    }

    const val = this.checkoutForm.value;
    const advanceSellers = this.requiresAdvancePayment() ? this.checkoutAdvanceSellers() : [];
    const advanceDrafts = this.advanceProofDrafts();
    const order = await this.store.placeOrder({
      name: val.name!,
      phone: val.phone!,
      email: val.email || undefined,
      city: val.city!,
      postalCode: val.postalCode || '',
      deliverySpeed: val.deliverySpeed || 'standard',
      address: val.address!,
      paymentMethod: this.requiresAdvancePayment() ? 'bank_transfer' : 'cod'
    });
    if (!order) {
      this.isSubmitting.set(false);
      return;
    }

    if (advanceSellers.length) {
      await this.submitCheckoutProofs(order.id, advanceSellers, advanceDrafts);
      this.advanceProofDrafts.set({});
    }
    this.orderPlacedId.set(order.id);
    this.placedPaymentStatus.set(order.paymentStatus || 'pending');
    this.currentStep.set('success');
    this.isSubmitting.set(false);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

}
