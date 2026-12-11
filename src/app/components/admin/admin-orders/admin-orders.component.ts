import { Component, inject, signal, computed, effect, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { StoreService } from '../../../services/store.service';
import { WhatsappService } from '../../../services/whatsapp.service';
import { Order, OrderStatus } from '../../../models/order.model';
import { Product } from '../../../models/product.model';
import { ApiService, CourierProvider } from '../../../services/api.service';
import { SettingsService } from '../../../services/settings.service';

export type AdminOrderFilter = 'all' | 'advance_pending' | 'pending' | 'placed' | 'confirmed' | 'processing' | 'courier_assigned' | 'shipped' | 'delivered' | 'cancelled' | 'returned' | 'expired' | 'payment_review';

type EditablePaymentStatus = 'pending' | 'partially_paid' | 'paid' | 'failed' | 'refunded' | 'reversed' | 'disputed';

function isEditablePaymentStatus(status: string): status is EditablePaymentStatus {
  return ['pending', 'partially_paid', 'paid', 'failed', 'refunded', 'reversed', 'disputed'].includes(status);
}

@Component({
  selector: 'app-admin-orders',
  imports: [CommonModule],
  templateUrl: './admin-orders.component.html',
  styleUrl: './admin-orders.component.css'
})
export class AdminOrdersComponent implements OnDestroy {
  store = inject(StoreService);
  whatsapp = inject(WhatsappService);
  router = inject(Router);
  api = inject(ApiService);
  settings = inject(SettingsService);
  postExDrafts = signal<Record<string, Record<string, unknown>>>({});
  courierProviders = signal<CourierProvider[]>([]);
  courierSelection: Record<string, string> = {};
  courierBusy = signal<Record<string, string>>({});
  courierTracking = signal<Record<string, any>>({});
  proofImageUrls = signal<Record<string, string>>({});
  proofImageLoading = signal<Record<string, boolean>>({});
  zoomedProofImage = signal<string | null>(null);
  adminPage = signal(Math.max(1, this.store.adminOrderPage().page || 1));

  // WhatsApp image sharing state (per order)
  imageShareBusy = signal<Record<string, boolean>>({});
  imageShareNote = signal<Record<string, string>>({});
  imageShareProofOptIn = signal<Record<string, boolean>>({});
  private searchTimer?: ReturnType<typeof setTimeout>;

  // Search input query
  searchQuery = signal<string>('');

  // Selected filter follows the backend order lifecycle.
  selectedStatusFilter = signal<AdminOrderFilter>('all');

  constructor() {
    // Apply any deep-link search (e.g. from an order notification) before the
    // first request so the table never briefly loads the unfiltered list.
    this.searchQuery.set(this.store.adminOrderSearchQuery().trim());
    const initialStatus = this.store.adminOrderStatusFilter() as AdminOrderFilter;
    if (initialStatus) this.selectedStatusFilter.set(initialStatus);
    // Returning to this tab within the cache window keeps the current table and
    // counts instantly; filters/search/page changes still fetch fresh data.
    const canReuse = !this.searchQuery().trim() &&
      initialStatus === 'all' &&
      this.store.hasFreshAdminOrders();
    if (!canReuse) void this.loadServerOrders();
    void this.loadCourierProviders();
    effect(() => {
      const q = this.store.adminOrderSearchQuery();
      const st = this.store.adminOrderStatusFilter() as AdminOrderFilter;
      const changedStatus = st && this.selectedStatusFilter() !== st;
      if (changedStatus) {
        this.selectedStatusFilter.set(st);
      }
      if (this.searchQuery() !== q) {
        this.searchQuery.set(q);
        this.adminPage.set(1);
        // Notification deep-links arrive after this component is constructed;
        // reload so an order outside the current page is fetched too.
        if (q) void this.loadServerOrders();
      }
    });
  }

  // Selected city filter ('all' or specific city like 'Karachi')
  selectedCityFilter = signal<string>('all');

  // Dynamic available cities list
  availableCities = computed(() => {
    const orderCities = this.store.orders().map(o => o.customer.city).filter(Boolean);
    const set = new Set(orderCities);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  // Status counts
  allCount = computed(() => this.store.adminOrderPage().statusCounts['active'] || 0);
  advancePendingCount = computed(() => this.store.adminOrderPage().statusCounts['advance_pending'] || 0);
  pendingCount = computed(() => this.store.adminOrderPage().statusCounts['pending'] || 0);
  placedCount = computed(() => this.store.adminOrderPage().statusCounts['placed'] || 0);
  processingCount = computed(() => this.store.adminOrderPage().statusCounts['processing'] || 0);
  courierAssignedCount = computed(() => this.store.adminOrderPage().statusCounts['courier_assigned'] || 0);
  shippedCount = computed(() => this.store.adminOrderPage().statusCounts['shipped'] || 0);
  deliveredCount = computed(() => this.store.adminOrderPage().statusCounts['delivered'] || 0);
  cancelledCount = computed(() => this.store.adminOrderPage().statusCounts['cancelled'] || 0);
  returnedCount = computed(() => this.store.adminOrderPage().statusCounts['returned'] || 0);
  expiredCount = computed(() => this.store.adminOrderPage().statusCounts['expired'] || 0);
  paymentReviewCount = computed(() => this.store.adminOrderPage().statusCounts['payment_review'] || 0);

  // Filtered orders with search and city filter working across all views
  filteredOrders = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const statusFilter = this.selectedStatusFilter();
    const cityFilter = this.selectedCityFilter().trim().toLowerCase();
    // An exact order-ID search (typed or from a notification) must always reveal
    // that order, even when it is delivered/cancelled/awaiting advance.
    const exactOrderIdSearch = query.length > 0 && this.store.orders().some(order => order.id.toLowerCase() === query);

    return this.store.orders().filter(order => {
      const isUnconfirmedAdv = this.isUnconfirmedAdvance(order);

      if (exactOrderIdSearch) {
        return order.id.toLowerCase() === query;
      }

      // 1. Status Filter
      if (statusFilter === 'all') {
        // Unconfirmed advance orders are hidden from All Orders until manually confirmed by admin!
        if (isUnconfirmedAdv) return false;
        // The store now loads every status for dashboard accuracy; keep the
        // "All Orders" tab limited to active orders like the backend's 'all' filter.
        if (['delivered', 'cancelled', 'returned', 'expired'].includes(order.orderStatus)) return false;
      } else if (statusFilter === 'advance_pending') {
        // Dedicated Advance Payment view: only shows orders waiting for manual advance confirmation
        if (!isUnconfirmedAdv) return false;
      } else if (statusFilter === 'pending') {
        if (isUnconfirmedAdv) return false;
        if (!['placed', 'confirmed', 'processing', 'courier_assigned'].includes(order.orderStatus)) {
          return false;
        }
      } else if (statusFilter === 'placed') {
        if (isUnconfirmedAdv) return false;
        if (order.orderStatus !== 'placed') return false;
      } else if (statusFilter === 'payment_review') {
        if (!order.paymentReview) return false;
      } else if (order.orderStatus !== statusFilter) {
        return false;
      }

      // 2. City Filter (Karachi, Lahore, etc.)
      if (cityFilter !== 'all') {
        const orderCity = (order.customer.city || '').trim().toLowerCase();
        if (orderCity !== cityFilter) {
          return false;
        }
      }

      // 3. Search query filter (matches customer name, phone, city, address, order ID, item names/SKU)
      if (query) {
        const matchesId = order.id.toLowerCase().includes(query);
        const matchesName = order.customer.name.toLowerCase().includes(query);
        const matchesPhone = order.customer.phone.toLowerCase().includes(query);
        const matchesCity = order.customer.city.toLowerCase().includes(query);
        const matchesAddress = order.customer.address.toLowerCase().includes(query);
        const matchesCourier = order.courierPartner?.toLowerCase().includes(query) ?? false;
        const matchesItems = order.items.some(
          it => it.product.name.toLowerCase().includes(query) || it.product.sku?.toLowerCase().includes(query)
        );

        if (!matchesId && !matchesName && !matchesPhone && !matchesCity && !matchesAddress && !matchesCourier && !matchesItems) {
          return false;
        }
      }

      return true;
    });
  });

  async loadServerOrders() {
    const search = this.searchQuery().trim();
    // Full order IDs need every status (including delivered/cancelled), otherwise
    // a notification for an older order would return an empty table.
    const status = /^[A-Z]{2,}-/i.test(search) ? 'everything' : this.selectedStatusFilter();
    await this.store.refreshAdminOrders({
      status,
      page: this.adminPage(),
      limit: 25,
      search: search || undefined,
      city: this.selectedCityFilter() === 'all' ? undefined : this.selectedCityFilter()
    });
  }

  changePage(delta: number) {
    const next = Math.min(this.store.adminOrderPage().pages, Math.max(1, this.adminPage() + delta));
    if (next === this.adminPage()) return;
    this.adminPage.set(next);
    void this.loadServerOrders();
  }

  setStatusFilter(filter: AdminOrderFilter) {
    this.selectedStatusFilter.set(filter);
    this.store.adminOrderStatusFilter.set(filter);
    this.adminPage.set(1);
    void this.loadServerOrders();
  }

  setCityFilter(city: string) {
    this.selectedCityFilter.set(city);
    this.adminPage.set(1);
    void this.loadServerOrders();
  }

  onFilterDropdownChange(event: Event) {
    const val = (event.target as HTMLSelectElement).value as AdminOrderFilter;
    this.selectedStatusFilter.set(val);
    this.store.adminOrderStatusFilter.set(val);
    this.adminPage.set(1);
    void this.loadServerOrders();
  }

  onCityDropdownChange(event: Event) {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedCityFilter.set(val);
    this.adminPage.set(1);
    void this.loadServerOrders();
  }

  async onPaymentStatusChange(order: Order, event: Event) {
    const select = event.target as HTMLSelectElement;
    const paymentStatusValue = select.value;
    if (!isEditablePaymentStatus(paymentStatusValue)) {
      select.value = order.paymentStatus || 'pending';
      return;
    }
    const paymentStatus = paymentStatusValue;
    const verifiedManually = paymentStatus === 'paid' || paymentStatus === 'partially_paid';
    if (verifiedManually && !window.confirm('Only confirm payment after verifying the funds in your merchant/bank account.')) {
      select.value = order.paymentStatus || 'pending';
      return;
    }
    const reason = window.prompt('Verification/reconciliation note:') || '';
    if (!reason.trim()) {
      select.value = order.paymentStatus || 'pending';
      return;
    }
    const reference = window.prompt('Transaction reference (optional):') || '';
    try {
      const result = await this.api.updateOrderPaymentStatus(order.id, {
        paymentStatus,
        reference,
        reason,
        verifiedManually
      });
      this.store.orders.update(orders => orders.map(item => item.id === order.id
        ? {
          ...item,
          paymentStatus: result.paymentStatus as Order['paymentStatus'],
          orderStatus: result.orderStatus as OrderStatus,
          paymentReview: result.paymentReview
        }
        : item));
      this.store.addNotification('Payment Status Recorded', `Order ${order.id}: ${result.paymentStatus}.`);
    } catch (error) {
      select.value = order.paymentStatus || 'pending';
      this.store.addNotification('Payment Status Update Failed', this.getRequestErrorMessage(error));
    }
  }

  async releasePaymentReview(order: Order) {
    try {
      const result = await this.api.releaseOrderPaymentReview(order.id);
      this.store.orders.update(orders => orders.map(item => item.id === order.id
        ? { ...item, orderStatus: result.orderStatus as OrderStatus, paymentReview: result.paymentReview }
        : item));
      this.store.addNotification('Payment Review Released', `Order ${order.id} is ready for its previous fulfillment stage.`);
    } catch (error) {
      this.store.addNotification('Payment Review Not Released', this.getRequestErrorMessage(error));
    }
  }

  getCityOrderCount(city: string): number {
    return this.store.orders().filter(o => (o.customer.city || '').trim().toLowerCase() === city.trim().toLowerCase()).length;
  }

  onSearchInput(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.searchQuery.set(val);
    this.store.adminOrderSearchQuery.set(val);
    this.adminPage.set(1);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadServerOrders(), 300);
  }

  clearSearch() {
    this.searchQuery.set('');
    this.store.adminOrderSearchQuery.set('');
    this.store.adminSelectedOrderId.set(null);
    this.adminPage.set(1);
    void this.loadServerOrders();
  }

  viewProductInStore(product: Product) {
    this.store.selectedProduct.set(product);
    this.store.setActiveView('product-detail');
    this.router.navigate(['/']);
  }

  editProductInCatalog(product: Product) {
    this.store.openProductModal(product);
  }

  onUrgentFeeChange(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    const fee = Number(val);
    if (!isNaN(fee) && fee >= 0) {
      this.store.setUrgentDeliveryFee(fee);
    }
  }

  commonCouriers = [
    'TCS Express Courier',
    'Leopards Courier',
    'Trax Logistics',
    'M&P Express',
    'PostEx',
    'Call Courier',
    'Rider Pakistan',
    'Pakistan Post',
    'DHL Express'
  ];

  onCourierPartnerChange(orderId: string, event: Event) {
    const partner = (event.target as HTMLSelectElement).value;
    if (partner && partner !== 'custom') {
      this.store.updateOrderTracking(orderId, '', partner);
    }
  }

  onCustomCourierInput(orderId: string, event: Event) {
    const partner = (event.target as HTMLInputElement).value;
    this.store.updateOrderTracking(orderId, '', partner);
  }

  onTrackingNumberChange(orderId: string, event: Event) {
    const trk = (event.target as HTMLInputElement).value;
    this.store.updateOrderTracking(orderId, trk);
  }

  markAsHandedOverToCourier(order: Order) {
    const partner = order.courierPartner || 'TCS Express Courier';
    const note = `Aap ki product courier wale (${partner}) ke paas ja chuki hai. Dispatch verified.`;
    this.store.updateOrderStatus(order.id, 'shipped', partner, note);
  }

  async onStatusChange(orderId: string, event: Event) {
    const select = event.target as HTMLSelectElement;
    const val = select.value as OrderStatus;
    const ok = await this.store.updateOrderStatus(orderId, val);
    if (!ok) {
      const order = this.store.orders().find(o => o.id === orderId);
      if (order) select.value = order.orderStatus;
    }
  }

  async deleteOrder(order: Order) {
    const confirmed = window.confirm(`Permanently delete order #${order.id}? Its stock will be restored.`);
    if (confirmed) {
      await this.store.deleteOrder(order.id);
    }
  }

  async loadPaymentProofImage(order: Order) {
    const proof = order.adminAdvancePayment?.hasImage
      ? order.adminAdvancePayment
      : order.paymentProof?.hasImage
        ? order.paymentProof
        : order.adminAdvancePayment || order.paymentProof;
    if (!proof || this.proofImageLoading()[order.id]) return;
    if (this.proofImageUrls()[order.id]) return;
    this.proofImageLoading.update(loading => ({ ...loading, [order.id]: true }));
    try {
      const blob = await this.api.getOrderPaymentProofImage(order.id, proof.id);
      this.proofImageUrls.update(urls => ({ ...urls, [order.id]: URL.createObjectURL(blob) }));
    } catch (error) {
      this.store.addNotification('Proof Image Unavailable', this.getRequestErrorMessage(error));
    } finally {
      this.proofImageLoading.update(loading => ({ ...loading, [order.id]: false }));
    }
  }

  onAdvanceDetailsToggle(event: Event, order: Order): void {
    const details = event.target as HTMLDetailsElement;
    if (details.open && (order.adminAdvancePayment?.hasImage || order.paymentProof?.hasImage)) {
      void this.loadPaymentProofImage(order);
    }
  }

  togglePaymentProofImage(order: Order): void {
    const url = this.proofImageUrls()[order.id];
    if (!url) {
      void this.loadPaymentProofImage(order);
      return;
    }
    URL.revokeObjectURL(url);
    this.proofImageUrls.update(urls => {
      const next = { ...urls };
      delete next[order.id];
      return next;
    });
  }

  openProofZoom(url: string | null | undefined): void {
    if (url) this.zoomedProofImage.set(url);
  }

  closeProofZoom(): void {
    this.zoomedProofImage.set(null);
  }

  async reviewPaymentProof(order: Order, status: 'verified' | 'rejected') {
    const proof = order.adminAdvancePayment || order.paymentProof;
    if (!proof) return;
    const reason = status === 'rejected'
      ? window.prompt('Reason the proof is rejected (required):')?.trim() || ''
      : window.prompt('Manual verification note (optional):')?.trim() || '';
    if (status === 'rejected' && !reason) return;
    if (status === 'verified' && !window.confirm(`Confirm that PKR ${proof.amount} was received for order ${order.id}?`)) return;
    try {
      const result = await this.api.reviewOrderPaymentProof(order.id, proof.id, status, reason);
      this.store.orders.update(orders => orders.map(item => item.id === order.id
        ? {
          ...item,
          paymentStatus: result.paymentStatus as Order['paymentStatus'],
          advanceStatus: status,
          adminAdvancePayment: item.adminAdvancePayment
            ? { ...item.adminAdvancePayment, status, rejectionReason: status === 'rejected' ? reason : undefined }
            : item.adminAdvancePayment,
          paymentProof: { ...proof, status, rejectionReason: status === 'rejected' ? reason : undefined }
        }
        : item));
      this.store.addNotification(status === 'verified' ? 'Payment Verified' : 'Proof Rejected', `Order ${order.id}: ${result.paymentStatus}.`);
    } catch (error) {
      this.store.addNotification('Payment Review Failed', this.getRequestErrorMessage(error));
    }
  }

  async preparePostExShipment(order: Order) {
    try {
      const response = await this.api.preparePostExShipment(order.id);
      this.postExDrafts.update(drafts => ({ ...drafts, [order.id]: response.shipment }));
      this.store.addNotification('PostEx Draft Prepared', 'Shipment details are ready for review. No booking was sent to PostEx.');
    } catch (error) {
      console.error('[PostEx API] Failed to prepare shipment draft', error);
      this.store.addNotification('PostEx Preparation Failed', this.getRequestErrorMessage(error));
    }
  }

  private async loadCourierProviders() {
    try {
      const response = await this.api.getCourierProviders();
      this.courierProviders.set((response.providers || []).filter(provider => provider.enabled && provider.configured));
    } catch (error) {
      console.error('[Courier API] Failed to load courier integrations', error);
    }
  }

  defaultCourierKey(): string {
    return this.courierProviders().find(provider => provider.isDefault)?.providerKey
      || this.courierProviders()[0]?.providerKey
      || '';
  }

  selectedCourierKey(order: Order): string {
    return this.courierSelection[order.id] || this.defaultCourierKey();
  }

  onCourierProviderSelect(orderId: string, event: Event) {
    this.courierSelection[orderId] = (event.target as HTMLSelectElement).value;
  }

  courierActionFor(orderId: string): string {
    return this.courierBusy()[orderId] || '';
  }

  private setCourierAction(orderId: string, action: string) {
    this.courierBusy.update(current => ({ ...current, [orderId]: action }));
  }

  private clearCourierAction(orderId: string) {
    this.courierBusy.update(current => {
      const next = { ...current };
      delete next[orderId];
      return next;
    });
  }

  async bookWithCourier(order: Order) {
    const providerKey = this.selectedCourierKey(order);
    if (!providerKey) {
      this.store.addNotification('No courier enabled', 'Enable a courier in Admin → Couriers and add its API key first.');
      return;
    }
    this.setCourierAction(order.id, 'booking');
    try {
      const result = await this.api.bookOrderShipment(order.id, providerKey);
      this.store.addNotification('Shipment Booked', result.message || 'Courier booking created.');
      await this.loadServerOrders();
    } catch (error) {
      console.error('[Courier API] Booking failed', error);
      this.store.addNotification('Courier Booking Failed', this.getRequestErrorMessage(error));
    } finally {
      this.clearCourierAction(order.id);
    }
  }

  async refreshCourierTracking(order: Order) {
    this.setCourierAction(order.id, 'tracking');
    try {
      const result = await this.api.trackOrderShipment(order.id, this.selectedCourierKey(order));
      this.courierTracking.update(current => ({ ...current, [order.id]: result.tracking }));
      this.store.addNotification('Tracking Updated', result.message || 'Courier tracking refreshed.');
      await this.loadServerOrders();
    } catch (error) {
      console.error('[Courier API] Tracking refresh failed', error);
      this.store.addNotification('Tracking Refresh Failed', this.getRequestErrorMessage(error));
    } finally {
      this.clearCourierAction(order.id);
    }
  }

  async openCourierLabel(order: Order) {
    this.setCourierAction(order.id, 'label');
    try {
      const result = await this.api.getOrderShipmentLabel(order.id);
      const url = result?.labelUrl || (result?.pdfBase64 ? `data:application/pdf;base64,${result.pdfBase64}` : '');
      if (!url) throw new Error('The courier did not return a printable label.');
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.click();
    } catch (error) {
      this.store.addNotification('Label Unavailable', this.getRequestErrorMessage(error));
    } finally {
      this.clearCourierAction(order.id);
    }
  }

  async cancelCourierBooking(order: Order) {
    if (!window.confirm(`Cancel the courier booking for order ${order.id}?`)) return;
    this.setCourierAction(order.id, 'cancel');
    try {
      await this.api.cancelOrderShipment(order.id, 'Cancelled from admin panel');
      this.store.addNotification('Booking Cancelled', 'The courier booking was cancelled.');
      await this.loadServerOrders();
    } catch (error) {
      this.store.addNotification('Cancellation Failed', this.getRequestErrorMessage(error));
    } finally {
      this.clearCourierAction(order.id);
    }
  }

  isUnconfirmedAdvance(order: Order): boolean {
    const advance = order.adminAdvancePayment || order.paymentProof;
    return Boolean(advance) &&
      ['awaiting_proof', 'verification_pending', 'rejected'].includes(advance!.status) &&
      !['cancelled', 'expired', 'returned'].includes(order.orderStatus);
  }

  isConfirmedAdvance(order: Order): boolean {
    const advance = order.adminAdvancePayment || order.paymentProof;
    return Boolean(advance) && advance!.status === 'verified';
  }

  advanceDueForAdmin(order: Order): number {
    return Number(order.adminAdvancePayment?.amountDue ?? order.advancePaymentDue ?? 0);
  }

  // Advance Payment Manual Confirmation Modal
  activeConfirmModal = signal<Order | null>(null);
  confirmBankName = signal<string>('Meezan Bank');
  confirmAccountHolder = signal<string>('');
  confirmTransactionId = signal<string>('');
  confirmAmount = signal<number>(0);
  confirmNote = signal<string>('');
  isSubmittingConfirm = signal<boolean>(false);

  popularBanks = [
    'Meezan Bank',
    'Habib Bank Limited (HBL)',
    'Bank Alfalah',
    'United Bank Limited (UBL)',
    'MCB Bank',
    'Allied Bank Limited (ABL)',
    'Faysal Bank',
    'Standard Chartered',
    'Easypaisa',
    'JazzCash',
    'Nayapay',
    'Sadapay',
    'Other Bank / Cash Deposit'
  ];

  openConfirmModal(order: Order) {
    const advance = order.adminAdvancePayment || order.paymentProof;
    this.activeConfirmModal.set(order);
    this.confirmBankName.set(advance?.paymentPlatform || order.paymentPlatform || 'Meezan Bank');
    this.confirmAccountHolder.set(advance?.accountHolderName || order.accountHolderName || order.customer.name || '');
    this.confirmTransactionId.set(advance?.transactionReference || order.transactionReference || '');
    const advanceAmount = advance && 'amountDue' in advance ? advance.amountDue : advance?.amount;
    this.confirmAmount.set(Number(advanceAmount ?? order.advancePaymentDue ?? 0));
    this.confirmNote.set('');
  }

  closeConfirmModal() {
    this.activeConfirmModal.set(null);
  }

  async submitConfirmAdvancePayment() {
    const order = this.activeConfirmModal();
    if (!order) return;

    const bankName = this.confirmBankName().trim();
    const accountHolder = this.confirmAccountHolder().trim();
    const transactionId = this.confirmTransactionId().trim();

    if (!bankName) {
      this.store.addNotification('Bank Name Required', 'Please select or enter the bank name.');
      return;
    }
    if (!accountHolder) {
      this.store.addNotification('Bande Ka Naam Required', 'Please enter sender / account holder name.');
      return;
    }
    if (!transactionId) {
      this.store.addNotification('Transaction ID Required', 'Please enter transaction reference / ID.');
      return;
    }

    this.isSubmittingConfirm.set(true);
    try {
      const res = await this.api.confirmOrderAdvancePayment(order.id, {
        paymentPlatform: bankName,
        accountHolderName: accountHolder,
        transactionReference: transactionId,
        amount: this.confirmAmount() || this.advanceDueForAdmin(order),
        note: this.confirmNote().trim() || 'Manual verification by admin'
      });

      this.store.orders.update(orders => orders.map(item => item.id === order.id
        ? {
            ...item,
            paymentStatus: res.paymentStatus,
            orderStatus: res.orderStatus || 'confirmed',
            advanceStatus: 'verified',
            transactionReference: res.transactionReference || transactionId,
            accountHolderName: res.accountHolderName || accountHolder,
            paymentPlatform: res.paymentPlatform || bankName,
            customerDetailsLocked: false,
            adminAdvancePayment: item.adminAdvancePayment
              ? {
                  ...item.adminAdvancePayment,
                  status: 'verified',
                  transactionReference: res.transactionReference || transactionId,
                  accountHolderName: res.accountHolderName || accountHolder,
                  paymentPlatform: res.paymentPlatform || bankName,
                  amount: res.amount || this.advanceDueForAdmin(order)
                }
              : item.adminAdvancePayment,
            paymentProof: {
              id: res.proofId || 'proof-manual',
              status: 'verified',
              accountHolderName: res.accountHolderName || accountHolder,
              paymentPlatform: res.paymentPlatform || bankName,
              transactionReference: res.transactionReference || transactionId,
              amount: res.amount || this.advanceDueForAdmin(order)
            }
          }
        : item));

      this.closeConfirmModal();
      this.store.addNotification(
        'Advance Payment Confirmed',
        `Order #${order.id} advance payment verified! Order moved to All Orders.`
      );
      void this.loadServerOrders();
    } catch (err: any) {
      this.store.addNotification('Confirmation Failed', this.getRequestErrorMessage(err));
    } finally {
      this.isSubmittingConfirm.set(false);
    }
  }

  private getRequestErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
      const requestError = error as { message?: unknown; error?: { message?: unknown } };
      if (typeof requestError.error?.message === 'string') return requestError.error.message;
      if (typeof requestError.message === 'string') return requestError.message;
    }
    return 'The request could not be completed.';
  }

  // ---------- Invoice / order slip printing -------------------------------

  slipSelectionMode = signal<boolean>(false);
  selectedSlipOrderIds = signal<Set<string>>(new Set());

  toggleSlipSelectionMode(): void {
    const next = !this.slipSelectionMode();
    this.slipSelectionMode.set(next);
    if (!next) this.selectedSlipOrderIds.set(new Set());
  }

  isSlipSelected(orderId: string): boolean {
    return this.selectedSlipOrderIds().has(orderId);
  }

  toggleSlipSelection(orderId: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedSlipOrderIds.update(current => {
      const next = new Set(current);
      if (checked) next.add(orderId);
      else next.delete(orderId);
      return next;
    });
  }

  selectAllSlips(): void {
    this.selectedSlipOrderIds.set(new Set(this.filteredOrders().map(order => order.id)));
  }

  clearSlipSelection(): void {
    this.selectedSlipOrderIds.set(new Set());
  }

  printSelectedSlips(): void {
    const selected = this.filteredOrders().filter(order => this.selectedSlipOrderIds().has(order.id));
    if (selected.length === 0) {
      this.store.addNotification('No Orders Selected', 'Tick at least one order before printing the slips.');
      return;
    }
    this.openInvoicePrintWindow(selected);
  }

  printProductSlips(order: Order): void {
    this.openInvoicePrintWindow([order]);
  }

  /** Opens one print window with compact invoice slips, two per A4 sheet. */
  private openInvoicePrintWindow(orders: Order[]): void {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.store.addNotification('Print Window Blocked', 'Allow pop-ups to print or save the invoice slips as a PDF.');
      return;
    }

    const escapeHtml = (value: unknown) => String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString()}`;
    const storeSettings = this.settings.settings();
    const storeName = escapeHtml(storeSettings.storeName || 'U-KNOW CART');
    const logoUrl = storeSettings.storeLogoLightUrl || storeSettings.storeLogoUrl || '';
    const logo = logoUrl
      ? `<img src="${escapeHtml(logoUrl)}" alt="${storeName}" style="width:34px;height:34px;object-fit:contain">`
      : '';

    const slips = orders.map(order => {
      const rows = order.items.map(item => {
        const unitPrice = item.unitPriceSnapshot ?? item.selectedVariant?.price ?? item.product.price;
        return `<tr>
          <td>${escapeHtml(item.product.name)}${item.selectedVariant?.name ? `<br><span class="muted">${escapeHtml(item.selectedVariant.name)}</span>` : ''}</td>
          <td class="c">${escapeHtml(item.selectedVariant?.sku || item.product.sku || 'N/A')}</td>
          <td class="c">${escapeHtml(item.quantity)}</td>
          <td class="r">${escapeHtml(money(unitPrice))}</td>
          <td class="r">${escapeHtml(money(unitPrice * item.quantity))}</td>
        </tr>`;
      }).join('');

      return `
        <section class="slip">
          <header>
            <div class="brand">${logo}<span>${storeName}</span></div>
            <div class="title">ORDER INVOICE / DISPATCH SLIP</div>
            <div class="no">#${escapeHtml(order.id)}<br><span class="muted">${escapeHtml(new Date(order.createdAt).toLocaleDateString())}</span></div>
          </header>
          <table class="info">
            <tr>
              <td>
                <div class="head">Consignee Information</div>
                <div><b>Name:</b> ${escapeHtml(order.customer.name)}</div>
                <div><b>Phone:</b> ${escapeHtml(order.customer.phone)}</div>
                <div><b>Address:</b> ${escapeHtml(order.customer.address)}${order.customer.postalCode ? ' - ' + escapeHtml(order.customer.postalCode) : ''}</div>
                <div><b>Destination:</b> ${escapeHtml((order.customer.city || '').toUpperCase())}</div>
              </td>
              <td>
                <div class="head">Shipper Information</div>
                <div><b>${storeName}</b></div>
                <div><b>Phone:</b> ${escapeHtml(storeSettings.supportPhone || '')}</div>
                <div><b>Warehouse:</b> ${escapeHtml(storeSettings.warehouseAddress || storeSettings.storeAddress || '')}</div>
                <div><b>City:</b> ${escapeHtml((storeSettings.warehouseCity || storeSettings.city || '').toUpperCase())}</div>
              </td>
              <td>
                <div class="head">Parcel Information</div>
                <div><b>Order ID:</b> ${escapeHtml(order.id)}</div>
                <div><b>Courier:</b> ${escapeHtml(order.courierPartner || 'To be assigned')}</div>
                <div><b>Tracking:</b> ${escapeHtml(order.trackingNumber || 'Pending')}</div>
                <div><b>Pieces:</b> ${escapeHtml(order.items.reduce((sum, item) => sum + item.quantity, 0))} &nbsp; <b>Payment:</b> ${escapeHtml((order.paymentMethod || 'cod').toUpperCase())}</div>
              </td>
            </tr>
          </table>
          <table class="items">
            <thead><tr><th>Item / Variant</th><th class="c">SKU</th><th class="c">Qty</th><th class="r">Price</th><th class="r">Total</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="totals">
            <div><span>Subtotal:</span><b>${escapeHtml(money(order.subtotal))}</b></div>
            <div><span>Delivery:</span><b>${escapeHtml(money(order.shipping || 0))}</b></div>
            ${order.advancePaymentDue ? `<div><span>Advance Paid/Due:</span><b>${escapeHtml(money(order.advancePaymentDue))}</b></div>` : ''}
            ${order.codRemainingDue ? `<div><span>COD on Delivery:</span><b>${escapeHtml(money(order.codRemainingDue))}</b></div>` : ''}
            <div class="grand"><span>Total Amount:</span><b>${escapeHtml(money(order.total))}</b></div>
          </div>
          <footer>
            <span><b>Status:</b> ${escapeHtml((order.orderStatus || '').toUpperCase())}</span>
            <span><b>Remark:</b> ${escapeHtml(order.notes || (order.courierStatusNote || 'Must call before delivery'))}</span>
            <span class="ref">Ref #${escapeHtml(order.id)} • Merchant invoice slip</span>
          </footer>
        </section>`;
    }).join('');

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
      <html><head><title>Order invoice slips</title>
      <style>
        @page { size: A4; margin: 6mm; }
        * { box-sizing: border-box; }
        body { margin: 0; color: #111827; font: 11px Arial, sans-serif; }
        .slip { height: 139mm; border: 1.5px solid #111827; margin: 0 0 2mm; padding: 3mm; display: flex; flex-direction: column; page-break-inside: avoid; break-inside: avoid; overflow: hidden; }
        .slip:nth-child(2n) { margin-bottom: 0; }
        header { display: flex; justify-content: space-between; align-items: center; gap: 8px; border-bottom: 2px solid #b45309; padding-bottom: 2mm; }
        .brand { display: flex; align-items: center; gap: 6px; font-weight: 700; font-size: 13px; }
        .title { font-size: 10px; letter-spacing: .08em; font-weight: 700; color: #7c2d12; }
        .no { text-align: right; font-weight: 700; font-size: 11px; }
        .muted { color: #57534e; font-weight: 400; font-size: 9px; }
        table { width: 100%; border-collapse: collapse; }
        .info { margin-top: 2mm; }
        .info td { width: 33.33%; border: 1px solid #44403c; padding: 1.5mm 2mm; vertical-align: top; font-size: 9.5px; line-height: 1.35; }
        .info .head { font-weight: 700; text-align: center; border-bottom: 1px solid #a8a29e; margin-bottom: 1mm; padding-bottom: .6mm; text-transform: uppercase; font-size: 9px; }
        .items { margin-top: 2mm; }
        .items th, .items td { border: 1px solid #44403c; padding: 1.2mm 1.6mm; font-size: 9.5px; }
        .items th { background: #f5f5f4; text-transform: uppercase; font-size: 8.5px; }
        .c { text-align: center; } .r { text-align: right; }
        .totals { margin-top: 1.5mm; margin-left: auto; width: 62mm; font-size: 10px; }
        .totals div { display: flex; justify-content: space-between; padding: .4mm 0; }
        .totals .grand { border-top: 1px solid #111827; margin-top: .8mm; padding-top: .8mm; font-size: 12px; }
        footer { margin-top: auto; border-top: 1px solid #a8a29e; padding-top: 1mm; display: flex; flex-wrap: wrap; gap: 2mm 5mm; font-size: 8.5px; color: #44403c; }
        footer .ref { margin-left: auto; }
        @media print { .slip { break-inside: avoid; } }
      </style></head><body>${slips}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true });
    printWindow.print();
  }

  // Mirrors the backend state machine so only reachable statuses are offered.
  private readonly nextStatuses: Record<OrderStatus, OrderStatus[]> = {
    placed: ['confirmed', 'processing', 'courier_assigned', 'delivered', 'cancelled'],
    confirmed: ['processing', 'courier_assigned', 'shipped', 'delivered', 'cancelled'],
    processing: ['confirmed', 'courier_assigned', 'shipped', 'delivered', 'cancelled'],
    courier_assigned: ['shipped', 'delivered', 'cancelled'],
    shipped: ['delivered'],
    delivered: ['returned'],
    returned: [],
    cancelled: [],
    expired: []
  };

  private readonly statusOptionLabels: Record<OrderStatus, string> = {
    placed: 'Order Placed',
    confirmed: 'Confirmed',
    processing: 'Packing / Processing',
    courier_assigned: 'Courier Assigned',
    shipped: 'Shipped to Courier',
    delivered: 'Delivered (History)',
    cancelled: 'Cancelled',
    returned: 'Returned',
    expired: 'Expired'
  };

  statusOptionsFor(order: Order): Array<{ value: OrderStatus; label: string }> {
    const values: OrderStatus[] = [order.orderStatus, ...(this.nextStatuses[order.orderStatus] || [])];
    return values.map(value => ({ value, label: this.statusOptionLabels[value] }));
  }

  isTerminalStatus(order: Order): boolean {
    return order.orderStatus === 'returned' || order.orderStatus === 'cancelled' || order.orderStatus === 'expired';
  }

  hasCustomerWhatsApp(order: Order): boolean {
    return Boolean(this.whatsapp.normalizeWhatsAppPhone(order.customer.phone));
  }

  getWhatsAppStatusLink(order: Order): string {
    if (!this.hasCustomerWhatsApp(order)) return '';
    const msg = this.whatsapp.generateStatusWhatsAppMessage(order);
    return this.whatsapp.getWhatsAppUrl(order.customer.phone, msg);
  }

  getWhatsAppFullOrderLink(order: Order): string {
    if (!this.hasCustomerWhatsApp(order)) return '';
    const msg = this.whatsapp.generateOrderWhatsAppMessage(order);
    return this.whatsapp.getWhatsAppUrl(order.customer.phone, msg);
  }

  /** Payment proof image available for this order (only when the admin may view it). */
  paymentProofForShare(order: Order): { id: string } | null {
    return this.whatsapp.getPaymentProofForShare(order);
  }

  includeProofForShare(order: Order): boolean {
    return this.imageShareProofOptIn()[order.id] === true;
  }

  toggleProofForShare(order: Order, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.imageShareProofOptIn.update(current => ({ ...current, [order.id]: checked }));
  }

  private setImageShareNote(orderId: string, note: string): void {
    this.imageShareNote.update(notes => ({ ...notes, [orderId]: note }));
    setTimeout(() => {
      this.imageShareNote.update(notes => {
        if (notes[orderId] !== note) return notes;
        const next = { ...notes };
        delete next[orderId];
        return next;
      });
    }, 15000);
  }

  /**
   * Shares the order status message together with product images (and optionally
   * the private payment proof). Native share sheet on supporting browsers,
   * download + wa.me text fallback everywhere else.
   */
  async shareOrderWithImages(order: Order): Promise<void> {
    if (this.imageShareBusy()[order.id]) return;
    this.imageShareBusy.update(busy => ({ ...busy, [order.id]: true }));
    this.imageShareNote.update(notes => {
      const next = { ...notes };
      delete next[order.id];
      return next;
    });

    try {
      const result = await this.whatsapp.shareOrderWithImages(order, {
        message: this.whatsapp.generateInvoiceWhatsAppMessage(order),
        includePaymentProof: this.includeProofForShare(order)
      });

      // Cancelling the native share sheet is not an error: stay silent.
      if (result.outcome === 'cancelled') return;

      if (result.outcome === 'shared') {
        this.setImageShareNote(
          order.id,
          `Shared the message with ${result.imageCount} image${result.imageCount === 1 ? '' : 's'} through the device share sheet. Pick WhatsApp there to send it.`
        );
        return;
      }

      const opened = result.whatsappUrl
        ? Boolean(window.open(result.whatsappUrl, '_blank', 'noopener,noreferrer'))
        : false;
      const skippedNote = result.skippedCount > 0
        ? ` ${result.skippedCount} image${result.skippedCount === 1 ? '' : 's'} could not be prepared and were left out.`
        : '';
      const openNote = opened ? '' : ' WhatsApp could not be opened automatically — use the WhatsApp Update button.';

      if (result.outcome === 'downloaded') {
        this.setImageShareNote(
          order.id,
          `${result.downloadedCount} image${result.downloadedCount === 1 ? '' : 's'} downloaded to this device. Attach ${result.downloadedCount === 1 ? 'it' : 'them'} in WhatsApp — wa.me cannot attach files automatically.${skippedNote}${openNote}`
        );
      } else {
        this.setImageShareNote(
          order.id,
          `No product image could be prepared, so WhatsApp opened with the text message only.${skippedNote}${openNote}`
        );
      }
    } catch {
      this.setImageShareNote(order.id, 'Image sharing failed. Use the WhatsApp Update button for text-only sharing.');
    } finally {
      this.imageShareBusy.update(busy => ({ ...busy, [order.id]: false }));
    }
  }

  getStatusBadgeClass(status: OrderStatus): string {
    switch (status) {
      case 'placed':
        return 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700';
      case 'processing':
        return 'bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-300 border-blue-300 dark:border-blue-700';
      case 'confirmed':
        return 'bg-sky-100 dark:bg-sky-950/70 text-sky-900 dark:text-sky-300 border-sky-300 dark:border-sky-700';
      case 'courier_assigned':
        return 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-900 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700';
      case 'shipped':
        return 'bg-purple-100 dark:bg-purple-950/70 text-purple-900 dark:text-purple-300 border-purple-300 dark:border-purple-700';
      case 'delivered':
        return 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
      case 'cancelled':
        return 'bg-rose-100 dark:bg-rose-950/70 text-rose-900 dark:text-rose-300 border-rose-300 dark:border-rose-700';
      case 'returned':
        return 'bg-orange-100 dark:bg-orange-950/70 text-orange-900 dark:text-orange-300 border-orange-300 dark:border-orange-700';
      case 'expired':
        return 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-300 dark:border-stone-700';
      default:
        return 'bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-300 border-stone-300';
    }
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    Object.values(this.proofImageUrls()).forEach(url => URL.revokeObjectURL(url));
  }

  getStatusLabel(status: OrderStatus): string {
    switch (status) {
      case 'placed': return 'Order Placed';
      case 'processing': return 'Packing & Processing';
      case 'shipped': return 'Shipped to Courier';
      case 'delivered': return 'Delivered';
      case 'cancelled': return 'Cancelled';
      case 'returned': return 'Returned';
      case 'expired': return 'Expired';
      default: return status;
    }
  }
}
