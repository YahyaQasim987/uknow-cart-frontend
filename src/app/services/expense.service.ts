import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import {
  ExpenseTransaction,
  FinancialSummary,
  CategoryBreakdownItem,
  FinancialSummaryResponse,
  ExpenseListResponse,
  OrderSearchResult,
  ExpenseFilterParams,
  TransactionFormData
} from '../models/expense.model';

@Injectable({
  providedIn: 'root'
})
export class ExpenseService {
  private http = inject(HttpClient);
  private api = inject(ApiService);
  private readonly baseUrl = '/api/v1/expenses';

  // Reactive state signals
  summary = signal<FinancialSummary | null>(null);
  expenseCategories = signal<CategoryBreakdownItem[]>([]);
  incomeCategories = signal<CategoryBreakdownItem[]>([]);
  transactions = signal<ExpenseTransaction[]>([]);
  totalRecords = signal<number>(0);
  currentPage = signal<number>(1);
  totalPages = signal<number>(1);
  loading = signal<boolean>(false);
  saving = signal<boolean>(false);
  error = signal<string | null>(null);

  // Active filters
  filters = signal<ExpenseFilterParams>({
    type: 'all',
    search: '',
    category: '',
    page: 1,
    limit: 50
  });

  // Default Categories
  readonly EXPENSE_CATEGORIES = [
    'Courier Charges',
    'Packaging / Boxes',
    'Advertising / Marketing',
    'Delivery Expenses',
    'Product Handling',
    'Website Maintenance',
    'Office & Utilities',
    'Other Expenses'
  ];

  readonly INCOME_CATEGORIES = [
    'Courier Compensation',
    'Supplier Refund',
    'Packaging Material Refund',
    'Scrap / Waste Sale',
    'Other Business Income'
  ];

  private getAuthHeaders(isFormData = false): HttpHeaders {
    let headers = new HttpHeaders();
    if (!isFormData) {
      headers = headers.set('Content-Type', 'application/json');
    }
    const token = this.api.token();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  /**
   * Load authoritative financial summary from backend
   */
  async loadSummary(filterParams?: ExpenseFilterParams): Promise<void> {
    try {
      let params = new HttpParams();
      const p = filterParams || this.filters();
      if (p.startDate) params = params.set('startDate', p.startDate);
      if (p.endDate) params = params.set('endDate', p.endDate);
      if (p.month) params = params.set('month', p.month);
      if (p.year) params = params.set('year', p.year);

      const res = await firstValueFrom(
        this.http.get<FinancialSummaryResponse>(`${this.baseUrl}/summary`, {
          headers: this.getAuthHeaders(),
          params
        })
      );

      if (res?.success && res.data) {
        this.summary.set(res.data.summary);
        this.expenseCategories.set(res.data.expenseCategories || []);
        this.incomeCategories.set(res.data.incomeCategories || []);
      }
    } catch (err: any) {
      console.error('[Expense API] Failed to load financial summary:', err);
      this.error.set(err?.error?.message || 'Failed to load financial summary.');
    }
  }

  /**
   * Load transaction records with pagination & search
   */
  async loadTransactions(filterParams?: ExpenseFilterParams): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const p = { ...this.filters(), ...(filterParams || {}) };
      this.filters.set(p);

      let params = new HttpParams();
      if (p.type && p.type !== 'all') params = params.set('type', p.type);
      if (p.category) params = params.set('category', p.category);
      if (p.search) params = params.set('search', p.search);
      if (p.orderId) params = params.set('orderId', p.orderId);
      if (p.startDate) params = params.set('startDate', p.startDate);
      if (p.endDate) params = params.set('endDate', p.endDate);
      if (p.month) params = params.set('month', p.month);
      if (p.year) params = params.set('year', p.year);
      params = params.set('page', String(p.page || 1));
      params = params.set('limit', String(p.limit || 50));

      const res = await firstValueFrom(
        this.http.get<ExpenseListResponse>(this.baseUrl, {
          headers: this.getAuthHeaders(),
          params
        })
      );

      if (res?.success) {
        this.transactions.set(res.data || []);
        this.totalRecords.set(res.pagination?.total || 0);
        this.currentPage.set(res.pagination?.page || 1);
        this.totalPages.set(res.pagination?.totalPages || 1);
      }
    } catch (err: any) {
      console.error('[Expense API] Failed to load transactions:', err);
      this.error.set(err?.error?.message || 'Failed to load expense records.');
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Refresh all data (summary + records)
   */
  async refreshAll(): Promise<void> {
    await Promise.all([
      this.loadSummary(),
      this.loadTransactions()
    ]);
  }

  /**
   * Record a new Expense or Income transaction
   */
  async createTransaction(form: TransactionFormData): Promise<ExpenseTransaction> {
    this.saving.set(true);
    try {
      const formData = new FormData();
      formData.append('type', form.type);
      formData.append('category', form.category);
      formData.append('amount', String(form.amount));
      formData.append('description', form.description);
      if (form.orderId) formData.append('orderId', form.orderId);
      if (form.transactionDate) formData.append('transactionDate', form.transactionDate);
      if (form.receipt) formData.append('receipt', form.receipt);

      const res = await firstValueFrom(
        this.http.post<{ success: boolean; data: ExpenseTransaction; message: string }>(
          this.baseUrl,
          formData,
          { headers: this.getAuthHeaders(true) }
        )
      );

      if (!res.success) {
        throw new Error(res.message || 'Failed to save transaction.');
      }

      await this.refreshAll();
      return res.data;
    } finally {
      this.saving.set(false);
    }
  }

  /**
   * Update an existing transaction
   */
  async updateTransaction(id: string, form: TransactionFormData): Promise<ExpenseTransaction> {
    this.saving.set(true);
    try {
      const formData = new FormData();
      formData.append('type', form.type);
      formData.append('category', form.category);
      formData.append('amount', String(form.amount));
      formData.append('description', form.description);
      if (form.orderId !== undefined) formData.append('orderId', form.orderId || '');
      if (form.transactionDate) formData.append('transactionDate', form.transactionDate);
      if (form.receipt) formData.append('receipt', form.receipt);
      if (form.removeReceipt) formData.append('removeReceipt', 'true');

      const res = await firstValueFrom(
        this.http.put<{ success: boolean; data: ExpenseTransaction; message: string }>(
          `${this.baseUrl}/${encodeURIComponent(id)}`,
          formData,
          { headers: this.getAuthHeaders(true) }
        )
      );

      if (!res.success) {
        throw new Error(res.message || 'Failed to update transaction.');
      }

      await this.refreshAll();
      return res.data;
    } finally {
      this.saving.set(false);
    }
  }

  /**
   * Soft-delete a transaction with audit trail preserved
   */
  async deleteTransaction(id: string): Promise<void> {
    this.saving.set(true);
    try {
      const res = await firstValueFrom(
        this.http.delete<{ success: boolean; message: string }>(
          `${this.baseUrl}/${encodeURIComponent(id)}`,
          { headers: this.getAuthHeaders() }
        )
      );

      if (!res.success) {
        throw new Error(res.message || 'Failed to delete transaction.');
      }

      await this.refreshAll();
    } finally {
      this.saving.set(false);
    }
  }

  /**
   * Search orders for related order autocomplete
   */
  async searchOrders(query: string): Promise<OrderSearchResult[]> {
    try {
      const params = new HttpParams().set('q', query.trim());
      const res = await firstValueFrom(
        this.http.get<{ success: boolean; data: OrderSearchResult[] }>(
          `${this.baseUrl}/orders/search`,
          {
            headers: this.getAuthHeaders(),
            params
          }
        )
      );
      return res?.success ? res.data : [];
    } catch {
      return [];
    }
  }
}
