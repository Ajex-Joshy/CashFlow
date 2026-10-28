import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  supabaseBootstrap,
  supabaseLoginWithGoogle,
  supabaseRegister,
  supabaseLogin,
  supabaseCreateExpense,
  supabaseCreateIncome,
  supabaseUpdateTransaction,
  supabaseDeleteTransaction,
  supabaseCreateCategory,
  supabaseUpdateCategory,
  supabaseDeleteCategory,
  supabaseUpdateProfile,
  supabaseResetData,
  supabaseLogout,
} from '../lib/supabaseService';
import {
  Category,
  CreateCategoryInput,
  CreateExpenseInput,
  CreateIncomeInput,
  DateRangeFilter,
  DateRangePreset,
  Transaction,
  TransactionFilterState,
  UpdateCategoryInput,
  UpdateTransactionInput,
  UserProfile,
} from '../types/finance';
import { getDateRangeFromPreset } from '../lib/analytics';
import { formatDateDisplay, formatMoney, getTodayLocalISO } from '../lib/money';

export type NavPage =
  | 'dashboard'
  | 'expenses'
  | 'income'
  | 'transactions'
  | 'categories'
  | 'reports'
  | 'settings';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface ExpenseModalState {
  open: boolean;
  editingTransaction: Transaction | null;
  defaultCategoryId?: string;
}

interface IncomeModalState {
  open: boolean;
  editingTransaction: Transaction | null;
}

interface FinanceContextValue {
  user: UserProfile | null;
  categories: Category[];
  activeCategories: Category[];
  transactions: Transaction[];
  googleClientId: string;
  loading: boolean;
  error: string | null;

  activePage: NavPage;
  setActivePage: (page: NavPage) => void;

  dateRange: DateRangeFilter;
  setPresetDateRange: (preset: DateRangePreset) => void;
  setCustomDateRange: (startDate: string, endDate: string) => void;

  transactionFilters: TransactionFilterState;
  setTransactionFilters: React.Dispatch<React.SetStateAction<TransactionFilterState>>;
  resetTransactionFilters: () => void;
  navigateToFilteredTransactions: (partial: Partial<TransactionFilterState>) => void;

  formatCurrency: (
    paise: number,
    opts?: { showSign?: boolean; compact?: boolean; alwaysShowDecimals?: boolean }
  ) => string;
  formatDate: (dateStr: string) => string;

  expenseModal: ExpenseModalState;
  openAddExpense: (defaultCategoryId?: string) => void;
  openEditExpense: (tx: Transaction) => void;
  closeExpenseModal: () => void;

  incomeModal: IncomeModalState;
  openAddIncome: () => void;
  openEditIncome: (tx: Transaction) => void;
  closeIncomeModal: () => void;

  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  refreshBootstrap: () => Promise<void>;
  createExpense: (
    input: CreateExpenseInput
  ) => Promise<{ ok: boolean; duplicateWarning?: boolean; error?: string }>;
  createIncome: (input: CreateIncomeInput) => Promise<{ ok: boolean; error?: string }>;
  updateTransaction: (
    id: string,
    input: UpdateTransactionInput
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteTransaction: (id: string) => Promise<{ ok: boolean; error?: string }>;

  createCategory: (input: CreateCategoryInput) => Promise<{ ok: boolean; error?: string }>;
  updateCategory: (
    id: string,
    input: UpdateCategoryInput
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteOrArchiveCategory: (
    id: string,
    opts: { reassignToCategoryId?: string; archiveInstead?: boolean }
  ) => Promise<{
    ok: boolean;
    inUseCount?: number;
    error?: string;
  }>;

  updateProfile: (patch: Partial<UserProfile>) => Promise<{ ok: boolean; error?: string }>;
  resetAllData: (confirmText: string) => Promise<{ ok: boolean; error?: string }>;

  registerUser: (
    email: string,
    fullName: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  loginUser: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: (payload: {
    credential?: string;
    accessToken?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  saveGoogleClientId: (clientId: string) => Promise<{ ok: boolean; error?: string }>;
  logoutUser: () => Promise<void>;
}

const SESSION_STORAGE_KEY = 'ledgerly_session_token';

const DEFAULT_FILTERS: TransactionFilterState = {
  search: '',
  type: 'all',
  categoryId: 'all',
  mealSlot: 'all',
  incomeSource: 'all',
  paymentMethod: 'all',
  startDate: '',
  endDate: '',
  sortBy: 'transactionDate',
  sortOrder: 'desc',
};

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [googleClientId, setGoogleClientId] = useState<string>(
    (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string) || ''
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [dateRange, setDateRange] = useState<DateRangeFilter>(() =>
    getDateRangeFromPreset('this_month', getTodayLocalISO())
  );

  const [transactionFilters, setTransactionFilters] =
    useState<TransactionFilterState>(DEFAULT_FILTERS);

  const [expenseModal, setExpenseModal] = useState<ExpenseModalState>({
    open: false,
    editingTransaction: null,
  });
  const [incomeModal, setIncomeModal] = useState<IncomeModalState>({
    open: false,
    editingTransaction: null,
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const getHeaders = useCallback((): Record<string, string> => {
    const token = localStorage.getItem(SESSION_STORAGE_KEY);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Handle OAuth 2.0 callback ?session_token=...
      const params = new URLSearchParams(window.location.search);
      const callbackToken = params.get('session_token');
      if (callbackToken) {
        localStorage.setItem(SESSION_STORAGE_KEY, callbackToken);
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      const token = localStorage.getItem(SESSION_STORAGE_KEY);

      if (isSupabaseConfigured) {
        const data = await supabaseBootstrap(token);
        if (data.googleClientId) {
          setGoogleClientId(data.googleClientId);
        }
        if (data.user && data.sessionToken) {
          localStorage.setItem(SESSION_STORAGE_KEY, data.sessionToken);
          setUser(data.user);
          setCategories(data.categories || []);
          setTransactions(data.transactions || []);
        } else {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          setUser(null);
          setCategories([]);
          setTransactions([]);
        }
        return;
      }

      const res = await fetch('/api/bootstrap', {
        headers: getHeaders(),
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        // Fallback for static hosts (e.g. Vercel)
        if (isSupabaseConfigured) {
          const supData = await supabaseBootstrap(token);
          if (supData.googleClientId) setGoogleClientId(supData.googleClientId);
          if (supData.user && supData.sessionToken) {
            localStorage.setItem(SESSION_STORAGE_KEY, supData.sessionToken);
            setUser(supData.user);
            setCategories(supData.categories || []);
            setTransactions(supData.transactions || []);
          } else {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            setUser(null);
            setCategories([]);
            setTransactions([]);
          }
          return;
        }
        throw new Error('Unable to connect to database server');
      }

      if (data.googleClientId) {
        setGoogleClientId(data.googleClientId);
      }
      if (data.user && data.sessionToken) {
        localStorage.setItem(SESSION_STORAGE_KEY, data.sessionToken);
        setUser(data.user);
        setCategories(data.categories || []);
        setTransactions(data.transactions || []);
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        setUser(null);
        setCategories([]);
        setTransactions([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to database server');
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  // Apply theme to document.documentElement
  useEffect(() => {
    const theme = user?.theme || 'light';
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'light') {
      root.classList.remove('dark');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', prefersDark);
    }
  }, [user?.theme]);

  // Global keyboard shortcuts ('e' for Add Expense, 'i' for Add Income) when signed in
  useEffect(() => {
    if (!user) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (expenseModal.open || incomeModal.open) return;

      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        setExpenseModal({ open: true, editingTransaction: null });
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        setIncomeModal({ open: true, editingTransaction: null });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user, expenseModal.open, incomeModal.open]);

  const activeCategories = useMemo(
    () => categories.filter((c) => !c.isArchived),
    [categories]
  );

  const setPresetDateRange = useCallback((preset: DateRangePreset) => {
    setDateRange(getDateRangeFromPreset(preset, getTodayLocalISO()));
  }, []);

  const setCustomDateRange = useCallback((startDate: string, endDate: string) => {
    setDateRange(
      getDateRangeFromPreset('custom', getTodayLocalISO(), { startDate, endDate })
    );
  }, []);

  const resetTransactionFilters = useCallback(() => {
    setTransactionFilters(DEFAULT_FILTERS);
  }, []);

  const navigateToFilteredTransactions = useCallback(
    (partial: Partial<TransactionFilterState>) => {
      setTransactionFilters({
        ...DEFAULT_FILTERS,
        ...partial,
      });
      setActivePage('transactions');
    },
    []
  );

  const formatCurrency = useCallback(
    (
      paise: number,
      opts?: { showSign?: boolean; compact?: boolean; alwaysShowDecimals?: boolean }
    ) => {
      return formatMoney(paise, {
        currency: user?.currency || 'INR',
        numberFormat: user?.numberFormat || 'en-IN',
        ...opts,
      });
    },
    [user?.currency, user?.numberFormat]
  );

  const formatDate = useCallback(
    (dateStr: string) => {
      return formatDateDisplay(dateStr, user?.dateFormat || 'DD MMM YYYY');
    },
    [user?.dateFormat]
  );

  const openAddExpense = useCallback((defaultCategoryId?: string) => {
    setExpenseModal({ open: true, editingTransaction: null, defaultCategoryId });
  }, []);

  const openEditExpense = useCallback((tx: Transaction) => {
    setExpenseModal({ open: true, editingTransaction: tx });
  }, []);

  const closeExpenseModal = useCallback(() => {
    setExpenseModal({ open: false, editingTransaction: null });
  }, []);

  const openAddIncome = useCallback(() => {
    setIncomeModal({ open: true, editingTransaction: null });
  }, []);

  const openEditIncome = useCallback((tx: Transaction) => {
    setIncomeModal({ open: true, editingTransaction: tx });
  }, []);

  const closeIncomeModal = useCallback(() => {
    setIncomeModal({ open: false, editingTransaction: null });
  }, []);

  const createExpense = useCallback(
    async (input: CreateExpenseInput) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseCreateExpense(user.id, input, categories);
        if (!res.ok || !res.transaction) {
          return { ok: false, error: res.error || 'Failed to save expense' };
        }
        setTransactions((prev) => [res.transaction!, ...prev]);
        addToast({
          type: 'success',
          title: 'Expense recorded',
          description: `${input.title} (${formatCurrency(input.amountPaise)}) saved.`,
        });
        return { ok: true };
      }

      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ ...input, type: 'expense' }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === 'DUPLICATE_WARNING') {
        return { ok: false, duplicateWarning: true, error: data.error };
      }
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to save expense' };
      }
      setTransactions(data.transactions);
      if (data.categories) setCategories(data.categories);
      addToast({
        type: 'success',
        title: 'Expense recorded',
        description: `${input.title} (${formatCurrency(input.amountPaise)}) saved.`,
      });
      return { ok: true };
    },
    [getHeaders, addToast, formatCurrency, user, categories]
  );

  const createIncome = useCallback(
    async (input: CreateIncomeInput) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseCreateIncome(user.id, input, categories);
        if (!res.ok || !res.transaction) {
          return { ok: false, error: res.error || 'Failed to save income' };
        }
        setTransactions((prev) => [res.transaction!, ...prev]);
        addToast({
          type: 'success',
          title: 'Income recorded',
          description: `${input.incomeSource} (+${formatCurrency(input.amountPaise)}) added.`,
        });
        return { ok: true };
      }

      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ ...input, type: 'income' }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to save income' };
      }
      setTransactions(data.transactions);
      addToast({
        type: 'success',
        title: 'Income recorded',
        description: `${input.incomeSource} (+${formatCurrency(input.amountPaise)}) added.`,
      });
      return { ok: true };
    },
    [getHeaders, addToast, formatCurrency, user, categories]
  );

  const updateTransaction = useCallback(
    async (id: string, input: UpdateTransactionInput) => {
      if (isSupabaseConfigured) {
        const res = await supabaseUpdateTransaction(id, input, categories);
        if (!res.ok || !res.transaction) {
          return { ok: false, error: res.error || 'Failed to update transaction' };
        }
        setTransactions((prev) =>
          prev.map((t) => (t.id === id ? res.transaction! : t))
        );
        addToast({
          type: 'success',
          title: 'Transaction updated',
          description: 'Changes have been saved and analytics refreshed.',
        });
        return { ok: true };
      }

      const res = await fetch(`/api/transactions/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to update transaction' };
      }
      setTransactions(data.transactions);
      if (data.categories) setCategories(data.categories);
      addToast({
        type: 'success',
        title: 'Transaction updated',
        description: 'Changes have been saved and analytics refreshed.',
      });
      return { ok: true };
    },
    [getHeaders, addToast, categories]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      if (isSupabaseConfigured) {
        const res = await supabaseDeleteTransaction(id);
        if (!res.ok) {
          return { ok: false, error: res.error || 'Failed to delete transaction' };
        }
        setTransactions((prev) => prev.filter((t) => t.id !== id));
        addToast({
          type: 'info',
          title: 'Transaction deleted',
          description: 'The entry was removed from your ledger.',
        });
        return { ok: true };
      }

      const res = await fetch(`/api/transactions/${id}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to delete transaction' };
      }
      setTransactions(data.transactions);
      if (data.categories) setCategories(data.categories);
      addToast({
        type: 'info',
        title: 'Transaction deleted',
        description: 'The entry was removed from your ledger.',
      });
      return { ok: true };
    },
    [getHeaders, addToast]
  );

  const createCategory = useCallback(
    async (input: CreateCategoryInput) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseCreateCategory(user.id, input);
        if (!res.ok || !res.category) {
          return { ok: false, error: res.error || 'Failed to create category' };
        }
        setCategories((prev) => [...prev, res.category!]);
        addToast({
          type: 'success',
          title: 'Category created',
          description: `"${input.name}" is now available for expenses.`,
        });
        return { ok: true };
      }

      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to create category' };
      }
      setCategories(data.categories);
      addToast({
        type: 'success',
        title: 'Category created',
        description: `"${input.name}" is now available for expenses.`,
      });
      return { ok: true };
    },
    [getHeaders, addToast, user]
  );

  const updateCategory = useCallback(
    async (id: string, input: UpdateCategoryInput) => {
      if (isSupabaseConfigured) {
        const res = await supabaseUpdateCategory(id, input);
        if (!res.ok || !res.category) {
          return { ok: false, error: res.error || 'Failed to update category' };
        }
        setCategories((prev) =>
          prev.map((c) => (c.id === id ? res.category! : c))
        );
        addToast({
          type: 'success',
          title: 'Category updated',
        });
        return { ok: true };
      }

      const res = await fetch(`/api/categories/${id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to update category' };
      }
      setCategories(data.categories);
      if (data.transactions) setTransactions(data.transactions);
      addToast({
        type: 'success',
        title: 'Category updated',
      });
      return { ok: true };
    },
    [getHeaders, addToast]
  );

  const deleteOrArchiveCategory = useCallback(
    async (
      id: string,
      opts: { reassignToCategoryId?: string; archiveInstead?: boolean }
    ) => {
      if (isSupabaseConfigured) {
        if (opts.archiveInstead) {
          await supabaseUpdateCategory(id, { isArchived: true });
          setCategories((prev) =>
            prev.map((c) => (c.id === id ? { ...c, isArchived: true } : c))
          );
        } else {
          await supabaseDeleteCategory(id, opts.reassignToCategoryId);
          setCategories((prev) => prev.filter((c) => c.id !== id));
          if (opts.reassignToCategoryId) {
            setTransactions((prev) =>
              prev.map((t) =>
                t.categoryId === id
                  ? { ...t, categoryId: opts.reassignToCategoryId! }
                  : t
              )
            );
          }
        }
        addToast({
          type: 'info',
          title: opts.archiveInstead ? 'Category archived' : 'Category deleted',
        });
        return { ok: true };
      }

      const res = await fetch(`/api/categories/${id}/delete`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(opts),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === 'CATEGORY_IN_USE') {
        return {
          ok: false,
          inUseCount: Number(data.transactionCount || 0),
          error: data.error,
        };
      }
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to delete category' };
      }
      setCategories(data.categories);
      if (data.transactions) setTransactions(data.transactions);
      addToast({
        type: 'info',
        title: data.action === 'archived' ? 'Category archived' : 'Category deleted',
        description:
          data.action === 'archived'
            ? 'Historical transactions remain linked to this category.'
            : 'Category removed safely.',
      });
      return { ok: true };
    },
    [getHeaders, addToast]
  );

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseUpdateProfile(user.id, patch);
        if (!res.ok || !res.user) {
          return { ok: false, error: res.error || 'Failed to update settings' };
        }
        setUser(res.user);
        addToast({
          type: 'success',
          title: 'Settings saved',
          description: 'Your preferences have been updated.',
        });
        return { ok: true };
      }

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to update settings' };
      }
      setUser(data.user);
      addToast({
        type: 'success',
        title: 'Settings saved',
        description: 'Your preferences have been updated.',
      });
      return { ok: true };
    },
    [getHeaders, addToast, user]
  );

  const resetAllData = useCallback(
    async (confirmText: string) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseResetData(user.id);
        setCategories(res.categories);
        setTransactions([]);
        addToast({
          type: 'info',
          title: 'Workspace reset complete',
          description: 'All transactions cleared and default categories restored.',
        });
        return { ok: true };
      }

      const res = await fetch('/api/data/reset', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ confirmText }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to reset data' };
      }
      setUser(data.user);
      setCategories(data.categories);
      setTransactions(data.transactions);
      addToast({
        type: 'info',
        title: 'Workspace reset complete',
        description: 'All transactions cleared and default categories restored.',
      });
      return { ok: true };
    },
    [getHeaders, addToast, user]
  );

  const registerUser = useCallback(
    async (email: string, fullName: string, password: string) => {
      if (isSupabaseConfigured) {
        const res = await supabaseRegister(email, fullName, password);
        if (!res.ok || !res.user || !res.sessionToken) {
          return { ok: false, error: res.error || 'Registration failed' };
        }
        localStorage.setItem(SESSION_STORAGE_KEY, res.sessionToken);
        setUser(res.user);
        setCategories(res.categories);
        setTransactions(res.transactions);
        addToast({
          type: 'success',
          title: `Welcome, ${res.user.fullName}`,
          description: 'Your personal finance workspace is ready.',
        });
        return { ok: true };
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, fullName, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Registration failed' };
      }
      localStorage.setItem(SESSION_STORAGE_KEY, data.sessionToken);
      setUser(data.user);
      setCategories(data.categories);
      setTransactions(data.transactions);
      addToast({
        type: 'success',
        title: `Welcome, ${data.user.fullName}`,
        description: 'Your personal finance workspace is ready.',
      });
      return { ok: true };
    },
    [addToast]
  );

  const loginUser = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseConfigured) {
        const res = await supabaseLogin(email, password);
        if (!res.ok || !res.user || !res.sessionToken) {
          return { ok: false, error: res.error || 'Sign in failed' };
        }
        localStorage.setItem(SESSION_STORAGE_KEY, res.sessionToken);
        setUser(res.user);
        setCategories(res.categories);
        setTransactions(res.transactions);
        addToast({
          type: 'success',
          title: `Signed in as ${res.user.fullName}`,
        });
        return { ok: true };
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Sign in failed' };
      }
      localStorage.setItem(SESSION_STORAGE_KEY, data.sessionToken);
      setUser(data.user);
      setCategories(data.categories);
      setTransactions(data.transactions);
      addToast({
        type: 'success',
        title: `Signed in as ${data.user.fullName}`,
      });
      return { ok: true };
    },
    [addToast]
  );

  const loginWithGoogle = useCallback(
    async (payload: { credential?: string; accessToken?: string }) => {
      if (isSupabaseConfigured && payload.credential) {
        const res = await supabaseLoginWithGoogle(payload.credential);
        if (!res.ok || !res.user || !res.sessionToken) {
          return { ok: false, error: res.error || 'Google Sign-In failed' };
        }
        localStorage.setItem(SESSION_STORAGE_KEY, res.sessionToken);
        setUser(res.user);
        setCategories(res.categories);
        setTransactions(res.transactions);
        addToast({
          type: 'success',
          title: `Signed in with Google as ${res.user.fullName}`,
        });
        return { ok: true };
      }

      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Google Sign-In failed' };
      }
      localStorage.setItem(SESSION_STORAGE_KEY, data.sessionToken);
      setUser(data.user);
      setCategories(data.categories);
      setTransactions(data.transactions);
      addToast({
        type: 'success',
        title: `Signed in with Google as ${data.user.fullName}`,
      });
      return { ok: true };
    },
    [addToast]
  );

  const saveGoogleClientId = useCallback(
    async (clientId: string) => {
      const res = await fetch('/api/auth/google-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to save Google Client ID' };
      }
      setGoogleClientId(data.googleClientId);
      addToast({
        type: 'success',
        title: 'Google OAuth Client ID saved',
        description: 'Saved to .env and database. Google Sign-In is now active.',
      });
      return { ok: true };
    },
    [addToast]
  );

  const logoutUser = useCallback(async () => {
    const token = localStorage.getItem(SESSION_STORAGE_KEY);
    if (isSupabaseConfigured && token) {
      await supabaseLogout(token);
    } else {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: getHeaders(),
      });
    }
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setUser(null);
    setCategories([]);
    setTransactions([]);
    addToast({
      type: 'info',
      title: 'Signed out',
    });
  }, [getHeaders, addToast]);

  return (
    <FinanceContext.Provider
      value={{
        user,
        categories,
        activeCategories,
        transactions,
        googleClientId,
        loading,
        error,
        activePage,
        setActivePage,
        dateRange,
        setPresetDateRange,
        setCustomDateRange,
        transactionFilters,
        setTransactionFilters,
        resetTransactionFilters,
        navigateToFilteredTransactions,
        formatCurrency,
        formatDate,
        expenseModal,
        openAddExpense,
        openEditExpense,
        closeExpenseModal,
        incomeModal,
        openAddIncome,
        openEditIncome,
        closeIncomeModal,
        toasts,
        addToast,
        dismissToast,
        refreshBootstrap,
        createExpense,
        createIncome,
        updateTransaction,
        deleteTransaction,
        createCategory,
        updateCategory,
        deleteOrArchiveCategory,
        updateProfile,
        resetAllData,
        registerUser,
        loginUser,
        loginWithGoogle,
        saveGoogleClientId,
        logoutUser,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return ctx;
}
