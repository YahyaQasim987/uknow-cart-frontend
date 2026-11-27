export type ExpenseType = 'expense' | 'income';

export interface ExpenseTransaction {
  id: string;
  type: ExpenseType;
  category: string;
  amount: number;
  description: string;
  orderId?: string | null;
  transactionDate: string;
  hasReceipt: boolean;
  receiptUrl?: string | null;
  createdByName: string;
  updatedByName?: string | null;
  createdAt: string;
  updatedAt?: string;
  order?: {
    id: string;
    total: number;
    status: string;
    customerName: string;
  } | null;
}

export interface FinancialSummary {
  grossSales: number;
  totalDiscounts: number;
  totalReturns: number;
  netSales: number;
  totalProductCost: number;
  grossProfit: number;
  totalExpenses: number;
  additionalIncome: number;
  netProfit: number;
  grossMarginPercent: number;
  netMarginPercent: number;
  deliveredOrdersCount: number;
  returnedOrdersCount: number;
  expenseCount: number;
  incomeCount: number;
}

export interface CategoryBreakdownItem {
  category: string;
  total_amount: number;
  transaction_count: number;
}

export interface FinancialSummaryResponse {
  success: boolean;
  data: {
    period: {
      startDate: string | null;
      endDate: string | null;
      month: string | null;
      year: string | null;
    };
    summary: FinancialSummary;
    expenseCategories: CategoryBreakdownItem[];
    incomeCategories: CategoryBreakdownItem[];
  };
}

export interface ExpenseListResponse {
  success: boolean;
  data: ExpenseTransaction[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface OrderSearchResult {
  id: string;
  customerName: string;
  orderStatus: string;
  paymentStatus: string;
  total: number;
  date: string;
}

export interface ExpenseFilterParams {
  type?: 'all' | 'expense' | 'income';
  category?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  month?: string;
  year?: string;
  orderId?: string;
  page?: number;
  limit?: number;
}

export interface TransactionFormData {
  type: ExpenseType;
  category: string;
  amount: number;
  description: string;
  orderId?: string;
  transactionDate: string;
  receipt?: File | null;
  removeReceipt?: boolean;
}
