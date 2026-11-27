import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExpenseService } from '../../../services/expense.service';
import { StoreService } from '../../../services/store.service';
import {
  ExpenseTransaction,
  ExpenseType,
  OrderSearchResult,
  TransactionFormData
} from '../../../models/expense.model';

@Component({
  selector: 'app-admin-expense-calculator',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-expense-calculator.component.html',
  styleUrl: './admin-expense-calculator.component.css'
})
export class AdminExpenseCalculatorComponent implements OnInit {
  expenseService = inject(ExpenseService);
  store = inject(StoreService);

  // Period filter state
  selectedPeriod = signal<'all' | 'this_month' | 'last_month' | 'this_year' | 'custom'>('all');
  customStartDate = signal<string>('');
  customEndDate = signal<string>('');

  // Table filter state
  tableTypeFilter = signal<'all' | 'expense' | 'income'>('all');
  tableCategoryFilter = signal<string>('');
  tableSearchQuery = signal<string>('');

  // Form Modal State
  isFormModalOpen = signal<boolean>(false);
  editingTransaction = signal<ExpenseTransaction | null>(null);

  // Form Fields
  formType = signal<ExpenseType>('expense');
  formCategory = signal<string>('Courier Charges');
  customCategory = signal<string>('');
  isCustomCategory = signal<boolean>(false);
  formAmount = signal<number | null>(null);
  formDescription = signal<string>('');
  formOrderId = signal<string>('');
  formTransactionDate = signal<string>(new Date().toISOString().split('T')[0]);
  formReceiptFile = signal<File | null>(null);
  formReceiptPreview = signal<string | null>(null);
  removeExistingReceipt = signal<boolean>(false);
  formError = signal<string | null>(null);

  // Order search autocomplete
  orderSearchQuery = signal<string>('');
  orderSearchResults = signal<OrderSearchResult[]>([]);
  searchingOrders = signal<boolean>(false);
  showOrderDropdown = signal<boolean>(false);

  // Delete Confirmation Modal State
  isDeleteModalOpen = signal<boolean>(false);
  transactionToDelete = signal<ExpenseTransaction | null>(null);

  // Receipt Preview Modal State
  isReceiptModalOpen = signal<boolean>(false);
  receiptModalUrl = signal<string | null>(null);
  receiptModalTitle = signal<string>('');

  // Available categories based on active type
  availableCategories = computed<string[]>(() => {
    return this.formType() === 'expense'
      ? this.expenseService.EXPENSE_CATEGORIES
      : this.expenseService.INCOME_CATEGORIES;
  });

  // All known categories for table filtering
  allCategories = computed<string[]>(() => {
    const set = new Set<string>([
      ...this.expenseService.EXPENSE_CATEGORIES,
      ...this.expenseService.INCOME_CATEGORIES
    ]);
    this.expenseService.transactions().forEach(t => set.add(t.category));
    return Array.from(set).sort();
  });

  ngOnInit(): void {
    void this.expenseService.refreshAll();
  }

  // Quick period change handler
  setPeriod(period: 'all' | 'this_month' | 'last_month' | 'this_year' | 'custom') {
    this.selectedPeriod.set(period);
    const now = new Date();
    let startDate: string | undefined;
    let endDate: string | undefined;
    let month: string | undefined;
    let year: string | undefined;

    if (period === 'this_month') {
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      month = `${y}-${m}`;
    } else if (period === 'last_month') {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      month = `${y}-${m}`;
    } else if (period === 'this_year') {
      year = String(now.getFullYear());
    } else if (period === 'custom') {
      startDate = this.customStartDate() || undefined;
      endDate = this.customEndDate() || undefined;
    }

    void this.expenseService.loadSummary({ startDate, endDate, month, year });
    void this.expenseService.loadTransactions({
      type: this.tableTypeFilter(),
      category: this.tableCategoryFilter(),
      search: this.tableSearchQuery(),
      startDate,
      endDate,
      month,
      year,
      page: 1
    });
  }

  applyCustomDateRange() {
    if (this.customStartDate() && this.customEndDate()) {
      this.setPeriod('custom');
    }
  }

  // Filter change handler
  onTableFilterChange() {
    const period = this.selectedPeriod();
    const now = new Date();
    let month: string | undefined;
    let year: string | undefined;
    let startDate: string | undefined;
    let endDate: string | undefined;

    if (period === 'this_month') {
      month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    } else if (period === 'last_month') {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    } else if (period === 'this_year') {
      year = String(now.getFullYear());
    } else if (period === 'custom') {
      startDate = this.customStartDate() || undefined;
      endDate = this.customEndDate() || undefined;
    }

    void this.expenseService.loadTransactions({
      type: this.tableTypeFilter(),
      category: this.tableCategoryFilter(),
      search: this.tableSearchQuery(),
      startDate,
      endDate,
      month,
      year,
      page: 1
    });
  }

  // Open modal to add a new transaction
  openAddModal(type: ExpenseType = 'expense') {
    this.editingTransaction.set(null);
    this.formType.set(type);
    this.formCategory.set(type === 'expense' ? 'Courier Charges' : 'Supplier Refund');
    this.isCustomCategory.set(false);
    this.customCategory.set('');
    this.formAmount.set(null);
    this.formDescription.set('');
    this.formOrderId.set('');
    this.formTransactionDate.set(new Date().toISOString().split('T')[0]);
    this.formReceiptFile.set(null);
    this.formReceiptPreview.set(null);
    this.removeExistingReceipt.set(false);
    this.formError.set(null);
    this.orderSearchQuery.set('');
    this.orderSearchResults.set([]);
    this.showOrderDropdown.set(false);
    this.isFormModalOpen.set(true);
  }

  // Open modal to edit an existing transaction
  openEditModal(item: ExpenseTransaction) {
    this.editingTransaction.set(item);
    this.formType.set(item.type);
    const isStandard = (item.type === 'expense'
      ? this.expenseService.EXPENSE_CATEGORIES
      : this.expenseService.INCOME_CATEGORIES
    ).includes(item.category);

    if (isStandard) {
      this.formCategory.set(item.category);
      this.isCustomCategory.set(false);
      this.customCategory.set('');
    } else {
      this.formCategory.set('__custom__');
      this.isCustomCategory.set(true);
      this.customCategory.set(item.category);
    }

    this.formAmount.set(item.amount);
    this.formDescription.set(item.description);
    this.formOrderId.set(item.orderId || '');
    this.formTransactionDate.set(item.transactionDate);
    this.formReceiptFile.set(null);
    this.formReceiptPreview.set(item.receiptUrl || null);
    this.removeExistingReceipt.set(false);
    this.formError.set(null);
    this.orderSearchQuery.set(item.orderId || '');
    this.orderSearchResults.set([]);
    this.showOrderDropdown.set(false);
    this.isFormModalOpen.set(true);
  }

  // Switch type inside form
  setFormType(type: ExpenseType) {
    this.formType.set(type);
    if (!this.isCustomCategory()) {
      this.formCategory.set(type === 'expense' ? 'Courier Charges' : 'Supplier Refund');
    }
  }

  // Handle category selection
  onCategorySelectChange(val: string) {
    if (val === '__custom__') {
      this.isCustomCategory.set(true);
    } else {
      this.isCustomCategory.set(false);
      this.formCategory.set(val);
    }
  }

  // File upload handling
  onReceiptFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      if (file.size > 10 * 1024 * 1024) {
        this.formError.set('Receipt file size must be less than 10 MB.');
        return;
      }
      this.formReceiptFile.set(file);
      this.removeExistingReceipt.set(false);

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          this.formReceiptPreview.set(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        this.formReceiptPreview.set(null);
      }
    }
  }

  removeReceipt() {
    this.formReceiptFile.set(null);
    this.formReceiptPreview.set(null);
    this.removeExistingReceipt.set(true);
  }

  // Order search autocomplete
  async onOrderSearchInput(query: string) {
    this.orderSearchQuery.set(query);
    this.formOrderId.set(query);
    if (!query || query.trim().length < 2) {
      this.orderSearchResults.set([]);
      this.showOrderDropdown.set(false);
      return;
    }

    this.searchingOrders.set(true);
    try {
      const results = await this.expenseService.searchOrders(query);
      this.orderSearchResults.set(results);
      this.showOrderDropdown.set(results.length > 0);
    } finally {
      this.searchingOrders.set(false);
    }
  }

  selectOrder(order: OrderSearchResult) {
    this.formOrderId.set(order.id);
    this.orderSearchQuery.set(order.id);
    this.showOrderDropdown.set(false);
  }

  clearSelectedOrder() {
    this.formOrderId.set('');
    this.orderSearchQuery.set('');
    this.showOrderDropdown.set(false);
  }

  // Submit Add / Edit Form
  async submitForm() {
    this.formError.set(null);

    const amount = Number(this.formAmount());
    if (!amount || isNaN(amount) || amount <= 0) {
      this.formError.set('Please enter a valid positive amount in PKR.');
      return;
    }

    const description = this.formDescription()?.trim();
    if (!description) {
      this.formError.set('Please enter a reason / description for this transaction.');
      return;
    }

    const category = this.isCustomCategory()
      ? this.customCategory()?.trim()
      : this.formCategory()?.trim();

    if (!category) {
      this.formError.set('Please select or specify a category.');
      return;
    }

    const date = this.formTransactionDate()?.trim() || new Date().toISOString().split('T')[0];

    const formData: TransactionFormData = {
      type: this.formType(),
      category,
      amount,
      description,
      orderId: this.formOrderId()?.trim() || undefined,
      transactionDate: date,
      receipt: this.formReceiptFile(),
      removeReceipt: this.removeExistingReceipt()
    };

    try {
      const editing = this.editingTransaction();
      if (editing) {
        await this.expenseService.updateTransaction(editing.id, formData);
        this.store.addNotification('Transaction Updated ✅', `Transaction #${editing.id} updated successfully.`);
      } else {
        await this.expenseService.createTransaction(formData);
        this.store.addNotification(
          this.formType() === 'expense' ? 'Expense Recorded 📉' : 'Income Recorded 📈',
          `Rs. ${amount.toLocaleString()} ${this.formType() === 'expense' ? 'deducted from' : 'added to'} business calculations.`
        );
      }
      this.isFormModalOpen.set(false);
    } catch (err: any) {
      this.formError.set(err?.error?.message || err?.message || 'Failed to save transaction.');
    }
  }

  // Delete Confirmation
  openDeleteModal(item: ExpenseTransaction) {
    this.transactionToDelete.set(item);
    this.isDeleteModalOpen.set(true);
  }

  async confirmDelete() {
    const item = this.transactionToDelete();
    if (!item) return;

    try {
      await this.expenseService.deleteTransaction(item.id);
      this.store.addNotification('Transaction Deleted 🗑️', `Transaction #${item.id} has been removed from active profit calculations.`);
      this.isDeleteModalOpen.set(false);
      this.transactionToDelete.set(null);
    } catch (err: any) {
      this.store.addNotification('Delete Failed ❌', err?.error?.message || 'Could not delete transaction.');
    }
  }

  // Receipt Preview Modal
  openReceiptModal(item: ExpenseTransaction) {
    if (!item.receiptUrl) return;
    this.receiptModalUrl.set(item.receiptUrl);
    this.receiptModalTitle.set(`${item.type === 'expense' ? 'Expense' : 'Income'} Receipt: ${item.category} (Rs. ${item.amount.toLocaleString()})`);
    this.isReceiptModalOpen.set(true);
  }

  closeReceiptModal() {
    this.isReceiptModalOpen.set(false);
    this.receiptModalUrl.set(null);
  }

  // Pagination
  goToPage(p: number) {
    if (p < 1 || p > this.expenseService.totalPages()) return;
    this.expenseService.loadTransactions({ page: p });
  }

  formatPKR(num: number): string {
    return 'Rs. ' + Math.round(num || 0).toLocaleString();
  }
}
