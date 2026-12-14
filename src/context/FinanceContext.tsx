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
  supabaseCreateAsset,
  supabaseUpdateAsset,
  supabaseDeleteAsset,
  supabaseCreateLiability,
  supabaseUpdateLiability,
  supabaseDeleteLiability,
  supabaseImportTransactions,
  supabaseRestoreBackup,
} from '../lib/supabaseService';
import { getActiveGoogleClientId } from '../lib/googleDriveService';
import {
  Asset,
  Category,
  CreateAssetInput,
  CreateCategoryInput,
  CreateExpenseInput,
  CreateIncomeInput,
  CreateLiabilityInput,
  DateRangeFilter,
  DateRangePreset,
  Liability,
  Transaction,
  TransactionFilterState,
  UpdateAssetInput,
  UpdateCategoryInput,
  UpdateLiabilityInput,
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
  | 'budgets'
  | 'networth'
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

  assets: Asset[];
  liabilities: Liability[];
  createAsset: (input: CreateAssetInput) => Promise<{ ok: boolean; error?: string }>;
  updateAsset: (id: string, input: UpdateAssetInput) => Promise<{ ok: boolean; error?: string }>;
  deleteAsset: (id: string) => Promise<{ ok: boolean; error?: string }>;
  createLiability: (input: CreateLiabilityInput) => Promise<{ ok: boolean; error?: string }>;
  updateLiability: (id: string, input: UpdateLiabilityInput) => Promise<{ ok: boolean; error?: string }>;
  deleteLiability: (id: string) => Promise<{ ok: boolean; error?: string }>;

  assetModal: { open: boolean; editingAsset: Asset | null };
  openAddAsset: () => void;
  openEditAsset: (asset: Asset) => void;
  closeAssetModal: () => void;

  liabilityModal: { open: boolean; editingLiability: Liability | null };
  openAddLiability: () => void;
  openEditLiability: (liability: Liability) => void;
  closeLiabilityModal: () => void;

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
  importTransactions: (
    transactions: Array<{
      type: 'expense' | 'income';
      title: string;
      amountPaise: number;
      transactionDate: string;
      categoryId?: string | null;
      incomeSource?: string | null;
      paymentMethod?: string | null;
      mealSlot?: string | null;
      notes?: string | null;
    }>
  ) => Promise<{ ok: boolean; count?: number; error?: string }>;
  restoreWorkspace: (
    backup: any,
    mode?: 'merge' | 'replace'
  ) => Promise<{ ok: boolean; error?: string }>;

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
  const [googleClientId, setGoogleClientId] = useState<string>(() =>
    getActiveGoogleClientId(import.meta.env?.VITE_GOOGLE_CLIENT_ID)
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
  const [assets, setAssets] = useState<Asset[]>([]);
  const [liabilities, setLiabilities] = useState<Liability[]>([]);
  const [assetModal, setAssetModal] = useState<{ open: boolean; editingAsset: Asset | null }>({
    open: false,
    editingAsset: null,
  });
  const [liabilityModal, setLiabilityModal] = useState<{ open: boolean; editingLiability: Liability | null }>({
    open: false,
    editingLiability: null,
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
          setGoogleClientId(getActiveGoogleClientId(data.googleClientId));
        }
        if ('connectionError' in data && data.connectionError) {
          throw new Error(data.connectionError);
        }
        if (data.user && data.sessionToken) {
          localStorage.setItem(SESSION_STORAGE_KEY, data.sessionToken);
          setUser(data.user);
          setCategories(data.categories || []);
          setTransactions(data.transactions || []);
          setAssets(data.assets || []);
          setLiabilities(data.liabilities || []);
        } else {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          setUser(null);
          setCategories([]);
          setTransactions([]);
          setAssets([]);
          setLiabilities([]);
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
          if (supData.googleClientId) setGoogleClientId(getActiveGoogleClientId(supData.googleClientId));
          if (supData.user && supData.sessionToken) {
            localStorage.setItem(SESSION_STORAGE_KEY, supData.sessionToken);
            setUser(supData.user);
            setCategories(supData.categories || []);
            setTransactions(supData.transactions || []);
            setAssets(supData.assets || []);
            setLiabilities(supData.liabilities || []);
          } else {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            setUser(null);
            setCategories([]);
            setTransactions([]);
            setAssets([]);
            setLiabilities([]);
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
        setAssets(data.assets || []);
        setLiabilities(data.liabilities || []);
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        setUser(null);
        setCategories([]);
        setTransactions([]);
        setAssets([]);
        setLiabilities([]);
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

  const openAddAsset = useCallback(() => {
    setAssetModal({ open: true, editingAsset: null });
  }, []);

  const openEditAsset = useCallback((asset: Asset) => {
    setAssetModal({ open: true, editingAsset: asset });
  }, []);

  const closeAssetModal = useCallback(() => {
    setAssetModal({ open: false, editingAsset: null });
  }, []);

  const openAddLiability = useCallback(() => {
    setLiabilityModal({ open: true, editingLiability: null });
  }, []);

  const openEditLiability = useCallback((liability: Liability) => {
    setLiabilityModal({ open: true, editingLiability: liability });
  }, []);

  const closeLiabilityModal = useCallback(() => {
    setLiabilityModal({ open: false, editingLiability: null });
  }, []);

  const createAsset = useCallback(
    async (input: CreateAssetInput) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseCreateAsset(user.id, input);
        if (res.ok && res.asset) {
          setAssets((prev) => [res.asset!, ...prev]);
          addToast({
            type: 'success',
            title: 'Asset Added',
            description: `${input.name} has been added to your balance sheet.`,
          });
          return { ok: true };
        }
        return { ok: false, error: res.error || 'Failed to save asset' };
      }

      try {
        const res = await fetch('/api/assets', {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Failed to save asset' };
        setAssets((prev) => [data.asset, ...prev]);
        addToast({
          type: 'success',
          title: 'Asset Added',
          description: `${input.name} has been added.`,
        });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to save asset' };
      }
    },
    [user, getHeaders, addToast]
  );

  const updateAsset = useCallback(
    async (id: string, input: UpdateAssetInput) => {
      if (isSupabaseConfigured) {
        const res = await supabaseUpdateAsset(id, input);
        if (res.ok && res.asset) {
          setAssets((prev) => prev.map((a) => (a.id === id ? res.asset! : a)));
          addToast({
            type: 'success',
            title: 'Asset Updated',
            description: 'Asset valuation saved successfully.',
          });
          return { ok: true };
        }
        return { ok: false, error: res.error || 'Failed to update asset' };
      }

      try {
        const res = await fetch(`/api/assets/${id}`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Failed to update asset' };
        setAssets((prev) => prev.map((a) => (a.id === id ? data.asset : a)));
        addToast({
          type: 'success',
          title: 'Asset Updated',
          description: 'Asset valuation saved successfully.',
        });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to update asset' };
      }
    },
    [getHeaders, addToast]
  );

  const deleteAsset = useCallback(
    async (id: string) => {
      if (isSupabaseConfigured) {
        const res = await supabaseDeleteAsset(id);
        if (res.ok) {
          setAssets((prev) => prev.filter((a) => a.id !== id));
          addToast({
            type: 'info',
            title: 'Asset Removed',
            description: 'Asset removed from your balance sheet.',
          });
          return { ok: true };
        }
        return { ok: false, error: res.error || 'Failed to delete asset' };
      }

      try {
        const res = await fetch(`/api/assets/${id}`, {
          method: 'DELETE',
          headers: getHeaders(),
        });
        if (!res.ok) {
          const data = await res.json();
          return { ok: false, error: data.error || 'Failed to delete asset' };
        }
        setAssets((prev) => prev.filter((a) => a.id !== id));
        addToast({
          type: 'info',
          title: 'Asset Removed',
        });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to delete asset' };
      }
    },
    [getHeaders, addToast]
  );

  const createLiability = useCallback(
    async (input: CreateLiabilityInput) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseCreateLiability(user.id, input);
        if (res.ok && res.liability) {
          setLiabilities((prev) => [res.liability!, ...prev]);
          addToast({
            type: 'success',
            title: 'Liability Added',
            description: `${input.name} has been recorded in your liabilities.`,
          });
          return { ok: true };
        }
        return { ok: false, error: res.error || 'Failed to save liability' };
      }

      try {
        const res = await fetch('/api/liabilities', {
          method: 'POST',
          headers: getHeaders(),
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Failed to save liability' };
        setLiabilities((prev) => [data.liability, ...prev]);
        addToast({
          type: 'success',
          title: 'Liability Added',
          description: `${input.name} has been recorded.`,
        });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to save liability' };
      }
    },
    [user, getHeaders, addToast]
  );

  const updateLiability = useCallback(
    async (id: string, input: UpdateLiabilityInput) => {
      if (isSupabaseConfigured) {
        const res = await supabaseUpdateLiability(id, input);
        if (res.ok && res.liability) {
          setLiabilities((prev) => prev.map((l) => (l.id === id ? res.liability! : l)));
          addToast({
            type: 'success',
            title: 'Liability Updated',
            description: 'Changes saved successfully.',
          });
          return { ok: true };
        }
        return { ok: false, error: res.error || 'Failed to update liability' };
      }

      try {
        const res = await fetch(`/api/liabilities/${id}`, {
          method: 'PUT',
          headers: getHeaders(),
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error || 'Failed to update liability' };
        setLiabilities((prev) => prev.map((l) => (l.id === id ? data.liability : l)));
        addToast({
          type: 'success',
          title: 'Liability Updated',
        });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to update liability' };
      }
    },
    [getHeaders, addToast]
  );

  const deleteLiability = useCallback(
    async (id: string) => {
      if (isSupabaseConfigured) {
        const res = await supabaseDeleteLiability(id);
        if (res.ok) {
          setLiabilities((prev) => prev.filter((l) => l.id !== id));
          addToast({
            type: 'info',
            title: 'Liability Removed',
            description: 'Liability removed from your balance sheet.',
          });
          return { ok: true };
        }
        return { ok: false, error: res.error || 'Failed to delete liability' };
      }

      try {
        const res = await fetch(`/api/liabilities/${id}`, {
          method: 'DELETE',
          headers: getHeaders(),
        });
        if (!res.ok) {
          const data = await res.json();
          return { ok: false, error: data.error || 'Failed to delete liability' };
        }
        setLiabilities((prev) => prev.filter((l) => l.id !== id));
        addToast({
          type: 'info',
          title: 'Liability Removed',
        });
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Failed to delete liability' };
      }
    },
    [getHeaders, addToast]
  );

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
          setTransactions((prev) =>
            prev.map((t) =>
              t.categoryId === id
                ? { ...t, categoryId: opts.reassignToCategoryId || null }
                : t
            )
          );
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
        setAssets([]);
        setLiabilities([]);
        setUser((prev) => (prev ? { ...prev, openingBalancePaise: 0 } : null));
        addToast({
          type: 'info',
          title: 'Workspace reset complete',
          description: 'All transactions, categories, and balance sheet data have been reset.',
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
      setTransactions(data.transactions || []);
      setAssets([]);
      setLiabilities([]);
      addToast({
        type: 'info',
        title: 'Workspace reset complete',
        description: 'All transactions, categories, and balance sheet data have been reset.',
      });
      return { ok: true };
    },
    [getHeaders, addToast, user]
  );

  const importTransactions = useCallback(
    async (
      txList: Array<{
        type: 'expense' | 'income';
        title: string;
        amountPaise: number;
        transactionDate: string;
        categoryId?: string | null;
        incomeSource?: string | null;
        paymentMethod?: string | null;
        mealSlot?: string | null;
        notes?: string | null;
      }>
    ) => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseImportTransactions(user.id, txList);
        if (!res.ok) {
          return { ok: false, error: res.error || 'Failed to import transactions' };
        }
        await refreshBootstrap();
        addToast({
          type: 'success',
          title: 'Import Successful',
          description: `Imported ${res.count || txList.length} transaction(s) into your ledger.`,
        });
        return { ok: true, count: res.count || txList.length };
      }

      const res = await fetch('/api/transactions/import', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ transactions: txList }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to import transactions' };
      }
      await refreshBootstrap();
      addToast({
        type: 'success',
        title: 'Import Successful',
        description: `Imported ${data.count || txList.length} transaction(s) into your ledger.`,
      });
      return { ok: true, count: data.count || txList.length };
    },
    [getHeaders, addToast, user, refreshBootstrap]
  );

  const restoreWorkspace = useCallback(
    async (backup: any, mode: 'merge' | 'replace' = 'merge') => {
      if (isSupabaseConfigured && user) {
        const res = await supabaseRestoreBackup(user.id, backup, mode);
        if (!res.ok) {
          return { ok: false, error: res.error || 'Failed to restore backup' };
        }
        await refreshBootstrap();
        addToast({
          type: 'success',
          title: 'Workspace Restored',
          description: `Successfully restored workspace (${mode === 'replace' ? 'Full Replace' : 'Merged'}).`,
        });
        return { ok: true };
      }

      const res = await fetch('/api/data/restore', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ backup, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Failed to restore backup' };
      }
      await refreshBootstrap();
      addToast({
        type: 'success',
        title: 'Workspace Restored',
        description: `Successfully restored workspace (${mode === 'replace' ? 'Full Replace' : 'Merged'}).`,
      });
      return { ok: true };
    },
    [getHeaders, addToast, user, refreshBootstrap]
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
    setAssets([]);
    setLiabilities([]);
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
        assets,
        liabilities,
        createAsset,
        updateAsset,
        deleteAsset,
        createLiability,
        updateLiability,
        deleteLiability,
        assetModal,
        openAddAsset,
        openEditAsset,
        closeAssetModal,
        liabilityModal,
        openAddLiability,
        openEditLiability,
        closeLiabilityModal,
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
        importTransactions,
        restoreWorkspace,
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
