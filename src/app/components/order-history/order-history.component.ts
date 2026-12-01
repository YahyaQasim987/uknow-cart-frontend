import { Component, inject, signal, computed, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { AdvancePayment, Order, OrderStatus } from '../../models/order.model';
import { Product } from '../../models/product.model';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-order-history',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './order-history.component.html',
  styleUrl: './order-history.component.css'
})
export class OrderHistoryComponent implements OnDestroy, OnInit {
  store = inject(StoreService);
  api = inject(ApiService);

  // Status Filter
  selectedStatus = signal<string>('all');
  searchQuery = signal<string>('');
  selectedInvoiceOrder = signal<Order | null>(null);

  // Cancellation Modal & Reason state
  cancellingOrder = signal<Order | null>(null);
  selectedCancelReason = signal<string>('Changed my mind / Need to modify items');
  customCancelReason = signal<string>('');
  isSubmittingCancel = signal<boolean>(false);
  proofOrderId = signal<string | null>(null);
  proofAdminId = signal<string | null>(null);
  proofAccountHolderName = signal('');
  proofPaymentPlatform = signal('');
  proofTransactionReference = signal('');
  proofAmount = signal<number | null>(null);
  proofImage = signal<File | null>(null);
  proofImagePreview = signal<string | null>(null);
  proofImageUrls = signal<Record<string, string>>({});
  proofImageLoading = signal<Record<string, boolean>>({});
  zoomedProofImage = signal<string | null>(null);
  proofSubmitting = signal(false);

  ngOnInit() {
    // Admin buyers also use My Orders. Load their own purchases when the page opens,
    // without overwriting admin-panel order data during login.
    if (this.store.currentUser()?.role === 'admin') {
      void this.store.loadCustomerData();
    }
  }

  cancelReasonsList = [
    'Changed my mind / Need to modify items',
    'Placed duplicate order by mistake',
    'Delivery address or contact details need correction',
    'Found alternative item in store',
    'Prefer different payment option',
    'Other reason'
  ];

  // Filtered orders list
  filteredOrders = computed<Order[]>(() => {
    const all = this.store.orders();
    const status = this.selectedStatus();
    const q = this.searchQuery().trim().toLowerCase();

    return all.filter(order => {
      const matchesStatus = status === 'all' || order.orderStatus === status;
      
      const matchesQuery = !q || 
        order.id.toLowerCase().includes(q) ||
        order.trackingNumber.toLowerCase().includes(q) ||
        (order.courierPartner && order.courierPartner.toLowerCase().includes(q)) ||
        (order.customer.name && order.customer.name.toLowerCase().includes(q)) ||
        (order.customer.city && order.customer.city.toLowerCase().includes(q)) ||
        order.items.some(it => it.product.name.toLowerCase().includes(q));

      return matchesStatus && matchesQuery;
    });
  });

  // Aggregate Metrics
  totalOrdersCount = computed(() => this.store.orders().length);
  deliveredOrdersCount = computed(() => this.store.orders().filter(o => o.orderStatus === 'delivered').length);
  pendingOrdersCount = computed(() => this.store.orders().filter(o => o.orderStatus === 'placed' || o.orderStatus === 'processing' || o.orderStatus === 'confirmed').length);
  inTransitOrdersCount = computed(() => this.store.orders().filter(o => o.orderStatus === 'shipped').length);
  cancelledOrdersCount = computed(() => this.store.orders().filter(o => o.orderStatus === 'cancelled').length);
  activeTransitOrdersCount = computed(() => this.store.orders().filter(o => o.orderStatus === 'shipped' || o.orderStatus === 'processing' || o.orderStatus === 'placed').length);
  totalLifetimeSpent = computed(() => this.store.orders().reduce((sum, o) => sum + (o.orderStatus === 'delivered' ? o.total : 0), 0));

  // Option 1 (Uper ki taraf): Top Selector for Purchased Products 30s Video Review
  purchasedProducts = computed(() => this.store.getPurchasedProducts());
  topSelectedProductId = signal<string>('');

  topSelectedProduct = computed(() => {
    const list = this.purchasedProducts();
    if (list.length === 0) return null;
    const id = this.topSelectedProductId();
    if (!id) return list[0].product;
    return list.find(item => item.product.id === id)?.product || list[0].product;
  });

  selectTopProduct(prod: Product) {
    this.topSelectedProductId.set(prod.id);
  }

  openTopSelectedProductReview() {
    const p = this.topSelectedProduct();
    if (p) {
      this.giveVideoReview(p);
    }
  }

  canCancel(order: Order): { cancellable: boolean; reason?: string; hoursRemaining?: number } {
    return this.store.canCustomerCancelOrder(order);
  }

  openCancelModal(order: Order) {
    this.cancellingOrder.set(order);
    this.selectedCancelReason.set(this.cancelReasonsList[0]);
    this.customCancelReason.set('');
  }

  closeCancelModal() {
    this.cancellingOrder.set(null);
    this.isSubmittingCancel.set(false);
  }

  async confirmCancelOrder() {
    const order = this.cancellingOrder();
    if (!order) return;

    this.isSubmittingCancel.set(true);
    const finalReason = this.selectedCancelReason() === 'Other reason' && this.customCancelReason().trim()
      ? this.customCancelReason().trim()
      : this.selectedCancelReason();

    try {
      const success = await this.store.cancelCustomerOrder(order.id, finalReason);
      if (success) this.cancellingOrder.set(null);
    } finally {
      this.isSubmittingCancel.set(false);
    }
  }

  manualPaymentMethods(): Array<{ id: string; label: string }> {
    return [
      { id: 'Bank Transfer', label: 'Bank Transfer' },
      { id: 'EasyPaisa', label: 'EasyPaisa' },
      { id: 'JazzCash', label: 'JazzCash' }
    ];
  }

  /** Seller-wise rows with a legacy single-proof fallback for older orders. */
  advanceRows(order: Order): AdvancePayment[] {
    if (Array.isArray(order.advancePayments) && order.advancePayments.length) {
      return order.advancePayments;
    }
    if (order.paymentProof) {
      return [{
        id: order.paymentProof.id,
        adminId: order.items?.[0]?.product?.adminId || order.items?.[0]?.product?.ownerId,
        sellerName: 'Seller',
        amountDue: Number(order.advancePaymentDue || order.paymentProof.amount || 0),
        amount: order.paymentProof.amount ?? null,
        status: order.paymentProof.status,
        paymentPlatform: order.paymentProof.paymentPlatform,
        accountHolderName: order.paymentProof.accountHolderName,
        transactionReference: order.paymentProof.transactionReference,
        rejectionReason: order.paymentProof.rejectionReason,
        submittedAt: order.paymentProof.submittedAt
      }];
    }
    return [];
  }

  actionableAdvanceRows(order: Order): AdvancePayment[] {
    return this.advanceRows(order).filter(row => ['awaiting_proof', 'rejected'].includes(row.status));
  }

  isAdvanceAwaitingProof(order: Order): boolean {
    return this.actionableAdvanceRows(order).length > 0;
  }

  isAdvanceVerificationPending(order: Order): boolean {
    return this.advanceRows(order).some(row => row.status === 'verification_pending');
  }

  isAdvanceConfirmed(order: Order): boolean {
    const rows = this.advanceRows(order);
    if (rows.length) return rows.every(row => row.status === 'verified');
    return Boolean(order.advancePaymentDue && order.advancePaymentDue > 0 &&
      (order.paymentProof?.status === 'verified' || order.paymentStatus === 'partially_paid' || order.paymentStatus === 'paid'));
  }

  isAdvanceExpired(order: Order): boolean {
    return order.orderStatus === 'expired' || this.advanceRows(order).every(row => row.status === 'expired');
  }

  advanceStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      awaiting_proof: 'Awaiting Proof',
      verification_pending: 'Manual Verification Pending',
      verified: 'Verified',
      rejected: 'Rejected',
      expired: 'Expired'
    };
    return labels[status] || status;
  }

  openPaymentProofForm(order: Order, advance?: AdvancePayment) {
    const target = advance || this.actionableAdvanceRows(order)[0] || this.advanceRows(order)[0];
    if (!target?.adminId) {
      this.store.addNotification('Seller Missing', 'Is order ke seller ki bank details mojood nahi hain. Support se rabta karein.');
      return;
    }
    this.proofOrderId.set(order.id);
    this.proofAdminId.set(target.adminId);
    this.proofAccountHolderName.set(order.customer?.name || this.store.currentUser()?.name || '');
    this.proofPaymentPlatform.set(target.paymentPlatform || 'Bank Transfer');
    this.proofTransactionReference.set('');
    this.proofAmount.set(Number(target.amountDue || 0));
    this.proofImage.set(null);
  }

  closePaymentProofForm() {
    this.proofOrderId.set(null);
    this.proofAdminId.set(null);
    this.proofImage.set(null);
    this.clearProofImagePreview();
  }

  onProofImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.store.addNotification('Invalid Proof Image', 'Choose one JPG, PNG, or WEBP image up to 5 MB.');
      input.value = '';
      return;
    }
    this.clearProofImagePreview();
    this.proofImage.set(file);
    if (typeof URL !== 'undefined') {
      this.proofImagePreview.set(URL.createObjectURL(file));
    }
  }

  proofImageKey(orderId: string, advanceId: string): string {
    return `${orderId}:${advanceId}`;
  }

  onAdvanceDetailsToggle(event: Event, order: Order): void {
    const details = event.target as HTMLDetailsElement;
    if (!details.open) return;
    for (const advance of this.advanceRows(order)) {
      if (advance.hasImage && ['verified', 'verification_pending'].includes(advance.status)) {
        void this.loadProofImage(order, advance);
      }
    }
  }

  async loadProofImage(order: Order, advance: AdvancePayment): Promise<void> {
    const key = this.proofImageKey(order.id, advance.id);
    if (this.proofImageUrls()[key] || this.proofImageLoading()[key]) return;
    this.proofImageLoading.update(loading => ({ ...loading, [key]: true }));
    try {
      const blob = await this.api.getOrderPaymentProofImage(order.id, advance.id);
      if (typeof URL === 'undefined') return;
      this.proofImageUrls.update(urls => ({ ...urls, [key]: URL.createObjectURL(blob) }));
    } catch (error) {
      const message = typeof error === 'object' && error !== null && 'error' in error
        ? (error as { error?: { message?: string } }).error?.message
        : undefined;
      this.store.addNotification('Proof Image Unavailable', message || 'Payment screenshot load nahi ho saka.');
    } finally {
      this.proofImageLoading.update(loading => ({ ...loading, [key]: false }));
    }
  }

  openProofImage(url: string | null | undefined): void {
    if (url) this.zoomedProofImage.set(url);
  }

  closeProofImage(): void {
    this.zoomedProofImage.set(null);
  }

  private clearProofImagePreview(): void {
    const preview = this.proofImagePreview();
    if (preview && typeof URL !== 'undefined') URL.revokeObjectURL(preview);
    this.proofImagePreview.set(null);
  }

  async submitPaymentProof(order: Order) {
    const image = this.proofImage();
    const adminId = this.proofAdminId();
    const accountHolderName = this.proofAccountHolderName().trim();
    const paymentPlatform = this.proofPaymentPlatform().trim() || 'Bank Transfer';
    const transactionReference = this.proofTransactionReference().trim();
    const amount = Number(this.proofAmount());
    if (!adminId || !image || !accountHolderName || !paymentPlatform || !transactionReference || !Number.isFinite(amount)) {
      this.store.addNotification('Adhura Data', 'Baraye meharbani seller, bande ka naam, bank ka naam, transaction ID, amount aur screenshot mukammal karein.');
      return;
    }

    this.proofSubmitting.set(true);
    try {
      await this.api.submitOrderPaymentProof(order.id, {
        adminId,
        accountHolderName,
        paymentPlatform,
        transactionReference,
        amount,
        image
      });
      this.proofOrderId.set(null);
      this.proofAdminId.set(null);
      this.proofImage.set(null);
      this.clearProofImagePreview();
      await this.store.loadCustomerData();
      this.store.addNotification('Details Mosool Ho Gayi Hain', 'Aap ki advance payment ki details bhaij di gayi hain. Seller manual verification ke baad order confirm karega.');
    } catch (error) {
      const message = typeof error === 'object' && error !== null && 'error' in error
        ? (error as { error?: { message?: string } }).error?.message
        : undefined;
      this.store.addNotification('Submission Failed', message || 'Payment proof submit nahi ho saka.');
    } finally {
      this.proofSubmitting.set(false);
    }
  }

  async hideCancelledOrder(order: Order) {
    if (!window.confirm(`Hide cancelled order ${order.id} from your order list?`)) return;
    try {
      await this.api.hideCancelledCustomerOrder(order.id);
      this.store.orders.update(orders => orders.filter(item => item.id !== order.id));
    } catch (error) {
      const message = typeof error === 'object' && error !== null && 'error' in error
        ? (error as { error?: { message?: string } }).error?.message
        : undefined;
      this.store.addNotification('Order Not Hidden', message || 'The cancelled order could not be hidden.');
    }
  }

  getStatusBadgeClass(status: OrderStatus): string {
    switch (status) {
      case 'delivered':
        return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'shipped':
        return 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30';
      case 'processing':
      case 'confirmed':
        return 'bg-amber-500-10 text-amber-700 dark:text-amber-400 border-amber-500/30';
      case 'placed':
        return 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/30';
      case 'cancelled':
        return 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30';
      default:
        return 'bg-stone-500/10 text-stone-700 dark:text-stone-300 border-stone-500/30';
    }
  }

  getStatusStepIndex(status: OrderStatus): number {
    switch (status) {
      case 'placed': return 1;
      case 'confirmed': return 2;
      case 'processing': return 2;
      case 'shipped': return 3;
      case 'delivered': return 4;
      case 'cancelled': return 0;
      default: return 1;
    }
  }

  reorder(order: Order) {
    let addedCount = 0;
    order.items.forEach(it => {
      this.store.addToCart(it.product, it.quantity, it.selectedVariant);
      addedCount += it.quantity;
    });
    this.store.addNotification('Items Added to Cart 🛒', `Re-added ${addedCount} items to your cart.`);
    this.store.setActiveView('cart');
  }

  viewInvoice(order: Order) {
    this.selectedInvoiceOrder.set(order);
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
  }

  closeInvoice() {
    this.selectedInvoiceOrder.set(null);
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  }

  ngOnDestroy() {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    this.clearProofImagePreview();
    if (typeof URL !== 'undefined') {
      Object.values(this.proofImageUrls()).forEach(url => URL.revokeObjectURL(url));
    }
  }

  printInvoice() {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  openProduct(product: Product) {
    this.store.openProductPage(product);
  }

  giveVideoReview(product: Product, order?: Order) {
    this.store.reviewTargetProduct.set(product);
    this.store.isFeedbackOpen.set(true);
    this.store.addNotification(
      'Reviewing Purchased Item 🎥',
      `You can now record or upload your 30-second video review for ${product.name}.`
    );
  }

  goToCatalog() {
    this.store.setActiveView('store');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
