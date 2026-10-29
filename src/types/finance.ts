export type TransactionType = 'expense' | 'income';

export type MealSlot = 'morning' | 'noon' | 'evening' | 'night' | 'mess';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type NumberFormatLocale = 'en-IN' | 'en-US';
export type DateFormatOption = 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
export type ThemeMode = 'light' | 'dark' | 'system';

export type PaymentMethod =
  | 'UPI'
  | 'Credit Card'
  | 'Debit Card'
  | 'Net Banking'
  | 'Cash'
  | 'Bank Transfer'
  | 'Other';

export interface QuickExpenseSuggestion {
  title: string;
  categorySlug: string;
  mealSlot?: MealSlot;
}

export interface QuickIncomeSuggestion {
  title: string;
  source: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  currency: CurrencyCode;
  numberFormat: NumberFormatLocale;
  dateFormat: DateFormatOption;
  theme: ThemeMode;
  openingBalancePaise: number;
  openingBalanceDate: string; // YYYY-MM-DD
  quickExpenseSuggestions: QuickExpenseSuggestion[];
  quickIncomeSuggestions?: QuickIncomeSuggestion[];
  incomeSources: string[];
  enablePaymentMethod: boolean;
  enableDepositMethod: boolean;
  paymentMethods: string[];
  createdAt: string;
  updatedAt: string;
}

export type BudgetBucket = 'needs' | 'wants' | 'savings';

export interface Category {
  id: string;
  userId: string;
  name: string;
  slug: string;
  color: string;
  icon: string;
  type: TransactionType;
  monthlyBudgetPaise: number | null;
  budgetBucket?: BudgetBucket;
  isDefault: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  // Computed in API or selector when helpful
  transactionCount?: number;
  totalSpentPaise?: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  title: string;
  amountPaise: number; // Always positive integer paise (1 INR = 100 paise)
  transactionDate: string; // YYYY-MM-DD (expense_date / income_date)
  categoryId: string | null;
  categoryName?: string;
  categoryColor?: string;
  categoryIcon?: string;
  incomeSource: string | null;
  paymentMethod: string | null;
  mealSlot: MealSlot | null;
  placeName?: string | null; // Restaurant name (Food), Theater name (Movie), etc.
  notes: string | null;
  createdAt: string; // Trusted server/DB ISO UTC timestamp
  updatedAt: string;
}

export interface CreateExpenseInput {
  categoryId: string;
  title: string;
  amountPaise: number;
  transactionDate: string; // YYYY-MM-DD
  paymentMethod?: string | null;
  mealSlot?: MealSlot | null;
  placeName?: string | null;
  notes?: string | null;
  allowDuplicate?: boolean;
}

export interface CreateIncomeInput {
  incomeSource: string;
  title?: string;
  amountPaise: number;
  transactionDate: string; // YYYY-MM-DD
  paymentMethod?: string | null;
  notes?: string | null;
}

export interface UpdateTransactionInput {
  type?: TransactionType;
  categoryId?: string | null;
  incomeSource?: string | null;
  title?: string;
  amountPaise?: number;
  transactionDate?: string;
  paymentMethod?: string | null;
  mealSlot?: MealSlot | null;
  placeName?: string | null;
  notes?: string | null;
}

export interface CreateCategoryInput {
  name: string;
  color: string;
  icon: string;
  monthlyBudgetPaise?: number | null;
  budgetBucket?: BudgetBucket;
}

export interface UpdateCategoryInput {
  name?: string;
  color?: string;
  icon?: string;
  monthlyBudgetPaise?: number | null;
  budgetBucket?: BudgetBucket;
  isArchived?: boolean;
}

export type DateRangePreset =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'this_quarter'
  | 'this_year'
  | 'all_time'
  | 'custom';

export interface DateRangeFilter {
  preset: DateRangePreset;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  label: string;
}

export interface TransactionFilterState {
  search: string;
  type: 'all' | TransactionType;
  categoryId: string; // 'all' or specific categoryId
  mealSlot: 'all' | MealSlot;
  incomeSource: string; // 'all' or specific source
  paymentMethod: string; // 'all' or specific method
  startDate: string;
  endDate: string;
  sortBy: 'transactionDate' | 'amountPaise' | 'title' | 'createdAt';
  sortOrder: 'asc' | 'desc';
}

export interface PeriodSummaryMetrics {
  totalIncomePaise: number;
  totalExpensePaise: number;
  netCashFlowPaise: number;
  availableBalancePaise: number;
  openingBalancePaise: number;
  openingBalanceEffective: boolean;
  incomeCount: number;
  expenseCount: number;
  savingsRatePercent: number | null; // null if totalIncomePaise === 0
  previousPeriod: {
    startDate: string;
    endDate: string;
    totalIncomePaise: number;
    totalExpensePaise: number;
    netCashFlowPaise: number;
    incomeChangePercent: number | null;
    expenseChangePercent: number | null;
    netCashFlowChangePercent: number | null;
  } | null;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amountPaise: number;
  transactionCount: number;
  percentageOfTotal: number;
  monthlyBudgetPaise: number | null;
}

export interface TimeSeriesPoint {
  bucketKey: string; // e.g. '2026-10-15' or '2026-10'
  label: string; // e.g. '15 Oct' or 'Oct 2026'
  startDate: string;
  endDate: string;
  incomePaise: number;
  expensePaise: number;
  netPaise: number;
  cumulativeExpensePaise: number;
}

export type AssetCategory =
  | 'bank_account'
  | 'cash'
  | 'emergency_fund'
  | 'stocks_mutual_funds'
  | 'provident_fund_epf_ppf'
  | 'fixed_deposit'
  | 'gold_precious_metals'
  | 'real_estate'
  | 'crypto'
  | 'other';

export type LiabilityCategory =
  | 'credit_card'
  | 'bnpl'
  | 'personal_loan'
  | 'education_loan'
  | 'vehicle_loan'
  | 'home_loan'
  | 'borrowed_from_peer'
  | 'other';

export interface Asset {
  id: string;
  userId: string;
  name: string;
  category: AssetCategory;
  institutionOrPlatform?: string | null;
  valuePaise: number;
  isLiquid: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAssetInput {
  name: string;
  category: AssetCategory;
  institutionOrPlatform?: string | null;
  valuePaise: number;
  isLiquid?: boolean;
  notes?: string | null;
}

export interface UpdateAssetInput {
  name?: string;
  category?: AssetCategory;
  institutionOrPlatform?: string | null;
  valuePaise?: number;
  isLiquid?: boolean;
  notes?: string | null;
}

export interface Liability {
  id: string;
  userId: string;
  name: string;
  category: LiabilityCategory;
  lenderOrInstitution?: string | null;
  currentBalancePaise: number;
  originalAmountPaise?: number | null;
  interestRatePercent?: number | null;
  monthlyEmiPaise?: number | null;
  dueDateDay?: number | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLiabilityInput {
  name: string;
  category: LiabilityCategory;
  lenderOrInstitution?: string | null;
  currentBalancePaise: number;
  originalAmountPaise?: number | null;
  interestRatePercent?: number | null;
  monthlyEmiPaise?: number | null;
  dueDateDay?: number | null;
  notes?: string | null;
}

export interface UpdateLiabilityInput {
  name?: string;
  category?: LiabilityCategory;
  lenderOrInstitution?: string | null;
  currentBalancePaise?: number;
  originalAmountPaise?: number | null;
  interestRatePercent?: number | null;
  monthlyEmiPaise?: number | null;
  dueDateDay?: number | null;
  notes?: string | null;
}

export interface NetWorthSummary {
  totalAssetsPaise: number;
  totalLiabilitiesPaise: number;
  netWorthPaise: number;
  liquidAssetsPaise: number;
  liquidNetWorthPaise: number;
  debtToAssetRatioPercent: number | null;
  runwayMonths: number | null;
}

