import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  Check,
  CheckCircle2,
  Cloud,
  CreditCard,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  Globe,
  Landmark,
  Loader2,
  LogOut,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ImportCSVModal } from '../components/modals/ImportCSVModal';
import { RestoreBackupModal } from '../components/modals/RestoreBackupModal';
import { DriveRestoreModal } from '../components/modals/DriveRestoreModal';
import {
  getActiveGoogleClientId,
  getStoredSyncState,
  getValidDriveAccessToken,
  GoogleDriveSyncState,
  listDriveBackups,
  requestGoogleDriveAccessToken,
  saveStoredSyncState,
  uploadBackupToDrive,
} from '../lib/googleDriveService';
import {
  CurrencyCode,
  DateFormatOption,
  MealSlot,
  NumberFormatLocale,
  QuickExpenseSuggestion,
  QuickIncomeSuggestion,
  ThemeMode,
} from '../types/finance';
import {
  getTodayLocalISO,
  paiseToInputString,
  parseAmountToPaise,
} from '../lib/money';
import {
  DEFAULT_QUICK_INCOME_SUGGESTIONS,
  INCOME_SOURCES,
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  PAYMENT_METHODS,
  QUICK_EXPENSE_SUGGESTIONS,
  isFoodCategory,
} from '../lib/constants';
import { transactionsToCSV } from '../lib/analytics';

export const SettingsPage: React.FC = () => {
  const {
    user,
    categories,
    activeCategories,
    transactions,
    assets,
    liabilities,
    formatCurrency,
    updateProfile,
    resetAllData,
    logoutUser,
    googleClientId,
    addToast,
  } = useFinance();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [currency, setCurrency] = useState<CurrencyCode>(user?.currency || 'INR');
  const [numberFormat, setNumberFormat] = useState<NumberFormatLocale>(
    user?.numberFormat || 'en-IN'
  );
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(
    user?.dateFormat || 'DD MMM YYYY'
  );
  const [theme, setTheme] = useState<ThemeMode>(user?.theme || 'light');
  const [openingBalanceInput, setOpeningBalanceInput] = useState(
    paiseToInputString(user?.openingBalancePaise || 0)
  );
  const [openingBalanceDate, setOpeningBalanceDate] = useState(
    user?.openingBalanceDate || '2026-01-01'
  );

  // Customizable Quick-Fill Expense Suggestions
  const [quickSuggestions, setQuickSuggestions] = useState<QuickExpenseSuggestion[]>(
    user?.quickExpenseSuggestions?.length
      ? user.quickExpenseSuggestions
      : QUICK_EXPENSE_SUGGESTIONS
  );
  const [qfTitle, setQfTitle] = useState('');
  const [qfCategorySlug, setQfCategorySlug] = useState('food');
  const [qfMealSlot, setQfMealSlot] = useState<'' | MealSlot>('');
  const [editingQfIndex, setEditingQfIndex] = useState<number | null>(null);
  const [qfError, setQfError] = useState<string | null>(null);

  // Customizable Quick-Fill Income Suggestions
  const [quickIncomeSuggestions, setQuickIncomeSuggestions] = useState<QuickIncomeSuggestion[]>(
    user?.quickIncomeSuggestions?.length
      ? user.quickIncomeSuggestions
      : DEFAULT_QUICK_INCOME_SUGGESTIONS
  );
  const [qfIncomeTitle, setQfIncomeTitle] = useState('');
  const [qfIncomeSource, setQfIncomeSource] = useState('Salary');
  const [editingQfIncomeIndex, setEditingQfIncomeIndex] = useState<number | null>(null);
  const [qfIncomeError, setQfIncomeError] = useState<string | null>(null);

  // Customizable Income Sources
  const [incomeSources, setIncomeSources] = useState<string[]>(
    user?.incomeSources?.length ? user.incomeSources : INCOME_SOURCES
  );
  const [newIncomeSource, setNewIncomeSource] = useState('');
  const [editingSourceIndex, setEditingSourceIndex] = useState<number | null>(null);
  const [incomeSourceError, setIncomeSourceError] = useState<string | null>(null);

  // Payment & Deposit Method Tracking Toggles & Customization
  const [enablePaymentMethod, setEnablePaymentMethod] = useState<boolean>(
    Boolean(user?.enablePaymentMethod)
  );
  const [enableDepositMethod, setEnableDepositMethod] = useState<boolean>(
    Boolean(user?.enableDepositMethod)
  );
  const [paymentMethods, setPaymentMethods] = useState<string[]>(
    user?.paymentMethods?.length ? user.paymentMethods : PAYMENT_METHODS
  );
  const [newPaymentMethod, setNewPaymentMethod] = useState('');
  const [editingMethodIndex, setEditingMethodIndex] = useState<number | null>(null);
  const [paymentMethodError, setPaymentMethodError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  // Import / Restore Modals
  const [importCsvOpen, setImportCsvOpen] = useState(false);
  const [restoreBackupOpen, setRestoreBackupOpen] = useState(false);

  // Google Drive Cloud Auto-Backup State
  const [driveSyncState, setDriveSyncState] = useState<GoogleDriveSyncState>(getStoredSyncState);
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);
  const [isBackingUpDrive, setIsBackingUpDrive] = useState(false);
  const [driveRestoreOpen, setDriveRestoreOpen] = useState(false);

  const effectiveGoogleClientId = getActiveGoogleClientId(googleClientId);

  const handleConnectDrive = async () => {
    setIsConnectingDrive(true);
    try {
      const res = await requestGoogleDriveAccessToken(effectiveGoogleClientId, user?.email, 'consent');
      if (res.token) {
        const nextState = saveStoredSyncState({
          enabled: true,
          connectedEmail: user?.email || 'Google Account',
        });
        setDriveSyncState(nextState);

        // Check if existing backups exist in Google Drive
        let existingBackups: any[] = [];
        try {
          existingBackups = await listDriveBackups(res.token);
        } catch {
          existingBackups = [];
        }

        if (existingBackups.length > 0) {
          addToast({
            type: 'info',
            title: 'Drive Connected • Existing Backups Found',
            description: `Found ${existingBackups.length} backup file${
              existingBackups.length === 1 ? '' : 's'
            } in Google Drive. You can restore your data now.`,
          });
          setDriveRestoreOpen(true);
        } else {
          // No prior backups in Drive: upload initial baseline backup
          const backupPayload = {
            exportedAt: new Date().toISOString(),
            user,
            categories,
            transactions,
            assets,
            liabilities,
          };
          await uploadBackupToDrive(res.token, backupPayload, effectiveGoogleClientId);
          setDriveSyncState(getStoredSyncState());

          addToast({
            type: 'success',
            title: 'Google Drive Connected',
            description: 'Created "CashFlow Backups" folder and saved initial backup.',
          });
        }
      }
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Connection Failed',
        description: err?.message || 'Could not connect Google Drive.',
      });
    } finally {
      setIsConnectingDrive(false);
    }
  };

  const handleBackupNowDrive = async () => {
    if (isBackingUpDrive) return;
    setIsBackingUpDrive(true);
    try {
      const token = await getValidDriveAccessToken(effectiveGoogleClientId, user?.email);
      const backupPayload = {
        exportedAt: new Date().toISOString(),
        user,
        categories,
        transactions,
        assets,
        liabilities,
      };
      const result = await uploadBackupToDrive(token, backupPayload, effectiveGoogleClientId);
      setDriveSyncState(getStoredSyncState());
      addToast({
        type: 'success',
        title: 'Backup Uploaded',
        description: `Successfully saved ${result.fileName} in Google Drive.`,
      });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Backup Failed',
        description: err?.message || 'Could not upload backup to Google Drive.',
      });
    } finally {
      setIsBackingUpDrive(false);
    }
  };

  const handleToggleAutoBackup = (enabled: boolean) => {
    const nextState = saveStoredSyncState({ enabled });
    setDriveSyncState(nextState);
  };

  const handleChangeCadence = (cadence: 'daily' | 'weekly') => {
    const nextState = saveStoredSyncState({ cadence });
    setDriveSyncState(nextState);
  };

  const handleDisconnectDrive = () => {
    const nextState = saveStoredSyncState({
      enabled: false,
      connectedEmail: null,
      folderId: null,
    });
    localStorage.removeItem('cashflow_gdrive_access_token');
    localStorage.removeItem('cashflow_gdrive_token_expiry');
    setDriveSyncState(nextState);
    addToast({
      type: 'info',
      title: 'Google Drive Disconnected',
      description: 'Auto-backup disabled. Existing files in your Drive were not deleted.',
    });
  };

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setCurrency(user.currency);
    setNumberFormat(user.numberFormat);
    setDateFormat(user.dateFormat);
    setTheme(user.theme);
    setOpeningBalanceInput(paiseToInputString(user.openingBalancePaise));
    setOpeningBalanceDate(user.openingBalanceDate);
    setQuickSuggestions(
      user.quickExpenseSuggestions?.length
        ? user.quickExpenseSuggestions
        : QUICK_EXPENSE_SUGGESTIONS
    );
    setQuickIncomeSuggestions(
      user.quickIncomeSuggestions?.length
        ? user.quickIncomeSuggestions
        : DEFAULT_QUICK_INCOME_SUGGESTIONS
    );
    setIncomeSources(
      user.incomeSources?.length ? user.incomeSources : INCOME_SOURCES
    );
    setEnablePaymentMethod(Boolean(user.enablePaymentMethod));
    setEnableDepositMethod(Boolean(user.enableDepositMethod));
    setPaymentMethods(
      user.paymentMethods?.length ? user.paymentMethods : PAYMENT_METHODS
    );
  }, [user]);

  useEffect(() => {
    if (activeCategories.length > 0 && !qfCategorySlug) {
      setQfCategorySlug(activeCategories[0].slug);
    }
  }, [activeCategories, qfCategorySlug]);

  const selectedQfCategory = useMemo(
    () =>
      activeCategories.find(
        (c) => c.slug === qfCategorySlug || c.id === qfCategorySlug
      ) || activeCategories[0],
    [activeCategories, qfCategorySlug]
  );

  const isSelectedQfFood = useMemo(
    () => isFoodCategory(selectedQfCategory),
    [selectedQfCategory]
  );

  const handleSaveQuickSuggestions = async (nextList: QuickExpenseSuggestion[]) => {
    setQuickSuggestions(nextList);
    await updateProfile({ quickExpenseSuggestions: nextList });
  };

  const handleAddOrUpdateQuickSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = qfTitle.trim();
    if (!trimmed) {
      setQfError('Please enter a quick-fill title (e.g., Lunch, Petrol).');
      return;
    }
    if (trimmed.length > 50) {
      setQfError('Title must be 50 characters or fewer.');
      return;
    }
    const targetSlug = selectedQfCategory?.slug || qfCategorySlug || 'food';
    const item: QuickExpenseSuggestion = {
      title: trimmed,
      categorySlug: targetSlug,
      ...(isSelectedQfFood && qfMealSlot ? { mealSlot: qfMealSlot } : {}),
    };

    const duplicateIdx = quickSuggestions.findIndex(
      (s, idx) =>
        idx !== editingQfIndex && s.title.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicateIdx !== -1) {
      setQfError(`"${trimmed}" is already in your Quick Fill list.`);
      return;
    }

    setQfError(null);
    let nextList: QuickExpenseSuggestion[];
    if (editingQfIndex !== null) {
      nextList = quickSuggestions.map((existing, idx) =>
        idx === editingQfIndex ? item : existing
      );
      setEditingQfIndex(null);
    } else {
      nextList = [...quickSuggestions, item];
    }

    setQfTitle('');
    setQfMealSlot('');
    await handleSaveQuickSuggestions(nextList);
  };

  const handleStartEditQuickSuggestion = (index: number) => {
    const item = quickSuggestions[index];
    if (!item) return;
    setEditingQfIndex(index);
    setQfTitle(item.title);
    setQfCategorySlug(item.categorySlug);
    setQfMealSlot(item.mealSlot || '');
    setQfError(null);
  };

  const handleDeleteQuickSuggestion = async (index: number) => {
    const nextList = quickSuggestions.filter((_, idx) => idx !== index);
    if (editingQfIndex === index) {
      setEditingQfIndex(null);
      setQfTitle('');
      setQfMealSlot('');
    }
    await handleSaveQuickSuggestions(nextList);
  };

  const handleRestoreDefaultQuickSuggestions = async () => {
    setEditingQfIndex(null);
    setQfTitle('');
    setQfMealSlot('');
    setQfError(null);
    await handleSaveQuickSuggestions(QUICK_EXPENSE_SUGGESTIONS);
  };

  const handleSaveQuickIncomeSuggestions = async (nextList: QuickIncomeSuggestion[]) => {
    setQuickIncomeSuggestions(nextList);
    try {
      localStorage.setItem('cashflow_quick_income', JSON.stringify(nextList));
    } catch {
      // ignore local storage error
    }
    await updateProfile({ quickIncomeSuggestions: nextList });
  };

  const handleAddOrUpdateQuickIncomeSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = qfIncomeTitle.trim();
    if (!trimmed) {
      setQfIncomeError('Please enter an income quick-fill title (e.g., Monthly Allowance).');
      return;
    }
    if (trimmed.length > 50) {
      setQfIncomeError('Title must be 50 characters or fewer.');
      return;
    }
    const source = (qfIncomeSource || incomeSources[0] || 'Salary').trim();
    const isDuplicate = quickIncomeSuggestions.some(
      (item, idx) =>
        idx !== editingQfIncomeIndex &&
        item.title.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setQfIncomeError('A quick-fill income option with this title already exists.');
      return;
    }

    let nextList: QuickIncomeSuggestion[];
    if (editingQfIncomeIndex !== null) {
      nextList = quickIncomeSuggestions.map((item, idx) =>
        idx === editingQfIncomeIndex
          ? { title: trimmed, source }
          : item
      );
    } else {
      nextList = [...quickIncomeSuggestions, { title: trimmed, source }];
    }

    setQfIncomeTitle('');
    setEditingQfIncomeIndex(null);
    setQfIncomeError(null);
    await handleSaveQuickIncomeSuggestions(nextList);
  };

  const handleDeleteQuickIncomeSuggestion = async (index: number) => {
    const nextList = quickIncomeSuggestions.filter((_, idx) => idx !== index);
    if (editingQfIncomeIndex === index) {
      setEditingQfIncomeIndex(null);
      setQfIncomeTitle('');
    }
    await handleSaveQuickIncomeSuggestions(nextList);
  };

  const handleStartEditQuickIncomeSuggestion = (index: number) => {
    const item = quickIncomeSuggestions[index];
    if (!item) return;
    setEditingQfIncomeIndex(index);
    setQfIncomeTitle(item.title);
    setQfIncomeSource(item.source || incomeSources[0] || 'Salary');
    setQfIncomeError(null);
  };

  const handleRestoreDefaultQuickIncomeSuggestions = async () => {
    setEditingQfIncomeIndex(null);
    setQfIncomeTitle('');
    setQfIncomeError(null);
    await handleSaveQuickIncomeSuggestions(DEFAULT_QUICK_INCOME_SUGGESTIONS);
  };

  const handleSaveIncomeSources = async (nextSources: string[]) => {
    setIncomeSources(nextSources);
    await updateProfile({ incomeSources: nextSources });
  };

  const handleAddOrUpdateIncomeSource = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newIncomeSource.trim();
    if (!trimmed) {
      setIncomeSourceError('Please enter an income source name.');
      return;
    }
    if (trimmed.length > 45) {
      setIncomeSourceError('Income source must be 45 characters or fewer.');
      return;
    }
    const duplicateIdx = incomeSources.findIndex(
      (s, idx) =>
        idx !== editingSourceIndex && s.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicateIdx !== -1) {
      setIncomeSourceError(`"${trimmed}" already exists in your Income Sources.`);
      return;
    }

    setIncomeSourceError(null);
    let nextSources: string[];
    if (editingSourceIndex !== null) {
      nextSources = incomeSources.map((s, idx) =>
        idx === editingSourceIndex ? trimmed : s
      );
      setEditingSourceIndex(null);
    } else {
      nextSources = [...incomeSources, trimmed];
    }
    setNewIncomeSource('');
    await handleSaveIncomeSources(nextSources);
  };

  const handleStartEditIncomeSource = (index: number) => {
    const src = incomeSources[index];
    if (!src) return;
    setEditingSourceIndex(index);
    setNewIncomeSource(src);
    setIncomeSourceError(null);
  };

  const handleDeleteIncomeSource = async (index: number) => {
    if (incomeSources.length <= 1) {
      setIncomeSourceError('Keep at least one income source preset.');
      return;
    }
    const nextSources = incomeSources.filter((_, idx) => idx !== index);
    if (editingSourceIndex === index) {
      setEditingSourceIndex(null);
      setNewIncomeSource('');
    }
    setIncomeSourceError(null);
    await handleSaveIncomeSources(nextSources);
  };

  const handleRestoreDefaultIncomeSources = async () => {
    setEditingSourceIndex(null);
    setNewIncomeSource('');
    setIncomeSourceError(null);
    await handleSaveIncomeSources(INCOME_SOURCES);
  };

  const handleTogglePaymentMethod = async (enabled: boolean) => {
    setEnablePaymentMethod(enabled);
    await updateProfile({ enablePaymentMethod: enabled });
  };

  const handleToggleDepositMethod = async (enabled: boolean) => {
    setEnableDepositMethod(enabled);
    await updateProfile({ enableDepositMethod: enabled });
  };

  const handleSavePaymentMethods = async (nextMethods: string[]) => {
    setPaymentMethods(nextMethods);
    await updateProfile({ paymentMethods: nextMethods });
  };

  const handleAddOrUpdatePaymentMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPaymentMethod.trim();
    if (!trimmed) {
      setPaymentMethodError('Please enter a payment method name.');
      return;
    }
    if (trimmed.length > 35) {
      setPaymentMethodError('Method name must be 35 characters or fewer.');
      return;
    }
    const duplicateIdx = paymentMethods.findIndex(
      (m, idx) =>
        idx !== editingMethodIndex && m.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicateIdx !== -1) {
      setPaymentMethodError(`"${trimmed}" already exists in the list.`);
      return;
    }

    setPaymentMethodError(null);
    let nextMethods: string[];
    if (editingMethodIndex !== null) {
      nextMethods = paymentMethods.map((m, idx) =>
        idx === editingMethodIndex ? trimmed : m
      );
      setEditingMethodIndex(null);
    } else {
      nextMethods = [...paymentMethods, trimmed];
    }
    setNewPaymentMethod('');
    await handleSavePaymentMethods(nextMethods);
  };

  const handleStartEditPaymentMethod = (index: number) => {
    const m = paymentMethods[index];
    if (!m) return;
    setEditingMethodIndex(index);
    setNewPaymentMethod(m);
    setPaymentMethodError(null);
  };

  const handleDeletePaymentMethod = async (index: number) => {
    if (paymentMethods.length <= 1) {
      setPaymentMethodError('Keep at least one payment method option.');
      return;
    }
    const nextMethods = paymentMethods.filter((_, idx) => idx !== index);
    if (editingMethodIndex === index) {
      setEditingMethodIndex(null);
      setNewPaymentMethod('');
    }
    setPaymentMethodError(null);
    await handleSavePaymentMethods(nextMethods);
  };

  const handleRestoreDefaultPaymentMethods = async () => {
    setEditingMethodIndex(null);
    setNewPaymentMethod('');
    setPaymentMethodError(null);
    await handleSavePaymentMethods(PAYMENT_METHODS);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const parsedOpening = parseAmountToPaise(openingBalanceInput || '0', {
      allowZero: true,
    });

    setSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim() || 'Personal Workspace',
        currency,
        numberFormat,
        dateFormat,
        theme,
        openingBalancePaise: parsedOpening !== null ? parsedOpening : 0,
        openingBalanceDate,
        quickExpenseSuggestions: quickSuggestions,
        quickIncomeSuggestions: quickIncomeSuggestions,
        incomeSources,
        enablePaymentMethod,
        enableDepositMethod,
        paymentMethods,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportJSON = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      user,
      categories,
      transactions,
      assets,
      liabilities,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerly-backup-${getTodayLocalISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const csv = transactionsToCSV(transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerly-all-transactions-${getTodayLocalISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetConfirmText !== 'RESET') {
      setResetError('Please type RESET in uppercase to confirm.');
      return;
    }
    setIsResetting(true);
    setResetError(null);
    try {
      const res = await resetAllData('RESET');
      if (!res.ok) {
        setResetError(res.error || 'Reset failed');
      } else {
        setResetModalOpen(false);
        setResetConfirmText('');
      }
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* 1. Customize Expense Quick-Fill Chips */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Expense Quick-Fill Options
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Customize the one-click Quick Fill chips shown in the Add Expense modal, including default category and Food meal time.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleRestoreDefaultQuickSuggestions()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>
        </div>

        {/* Current Quick Fill Items */}
        <div className="flex flex-wrap gap-2">
          {quickSuggestions.length === 0 ? (
            <p className="text-xs text-stone-400 py-2">
              No quick-fill chips configured. Add one below or restore defaults.
            </p>
          ) : (
            quickSuggestions.map((item, idx) => {
              const cat = categories.find(
                (c) => c.slug === item.categorySlug || c.id === item.categorySlug
              );
              const isEditingThis = editingQfIndex === idx;
              return (
                <div
                  key={`${item.title}-${idx}`}
                  className={`inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl border text-xs transition-all ${
                    isEditingThis
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-400 text-stone-900 dark:text-white'
                      : 'bg-stone-50/90 dark:bg-[#1C1F26] border-stone-200/90 dark:border-stone-700/80 text-stone-800 dark:text-stone-200'
                  }`}
                >
                  {cat && (
                    <CategoryIcon
                      name={cat.icon}
                      color={cat.color}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                  )}
                  <span className="font-semibold">{item.title}</span>
                  {cat && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-200/70 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
                      {cat.name}
                    </span>
                  )}
                  {item.mealSlot && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                      {MEAL_SLOT_LABELS[item.mealSlot]}
                    </span>
                  )}
                  <div className="flex items-center gap-0.5 ml-0.5">
                    <button
                      type="button"
                      onClick={() => handleStartEditQuickSuggestion(idx)}
                      aria-label={`Edit ${item.title}`}
                      className="p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700/60"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQuickSuggestion(idx)}
                      aria-label={`Remove ${item.title}`}
                      className="p-1 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Add / Edit Quick Fill Form */}
        <form
          onSubmit={handleAddOrUpdateQuickSuggestion}
          className="p-4 rounded-xl bg-stone-50/80 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label
                htmlFor="qf-title-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1"
              >
                Quick Fill Label
              </label>
              <input
                id="qf-title-input"
                type="text"
                value={qfTitle}
                onChange={(e) => {
                  setQfTitle(e.target.value);
                  if (qfError) setQfError(null);
                }}
                placeholder="e.g., Filter Coffee, Metro, Gym"
                className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="qf-category-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1"
              >
                Linked Category
              </label>
              <select
                id="qf-category-select"
                value={qfCategorySlug}
                onChange={(e) => setQfCategorySlug(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              >
                {activeCategories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {isSelectedQfFood ? (
              <div className="sm:col-span-2">
                <label
                  htmlFor="qf-mealslot-select"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1"
                >
                  Meal Time
                </label>
                <select
                  id="qf-mealslot-select"
                  value={qfMealSlot}
                  onChange={(e) => setQfMealSlot(e.target.value as '' | MealSlot)}
                  className="w-full px-2.5 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-amber-300 dark:border-amber-800 text-stone-900 dark:text-stone-100"
                >
                  <option value="">Auto by hour</option>
                  {MEAL_SLOTS.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div
              className={`${
                isSelectedQfFood ? 'sm:col-span-2' : 'sm:col-span-4'
              } flex items-center gap-1.5`}
            >
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors"
              >
                {editingQfIndex !== null ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Update</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Option</span>
                  </>
                )}
              </button>
              {editingQfIndex !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingQfIndex(null);
                    setQfTitle('');
                    setQfMealSlot('');
                    setQfError(null);
                  }}
                  className="px-2.5 py-2 rounded-xl text-xs font-medium bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
          {qfError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {qfError}
            </p>
          )}
        </form>
      </section>

      {/* 2. Customize Income Quick-Fill Chips */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Income Quick-Fill Options
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Customize the one-click Quick Fill chips shown in the Add Income modal, including default title and source.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleRestoreDefaultQuickIncomeSuggestions()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>
        </div>

        {/* Current Income Quick Fill Items */}
        <div className="flex flex-wrap gap-2">
          {quickIncomeSuggestions.length === 0 ? (
            <p className="text-xs text-stone-400 py-2">
              No income quick-fill chips configured. Add one below or restore defaults.
            </p>
          ) : (
            quickIncomeSuggestions.map((item, idx) => {
              const isEditingThis = editingQfIncomeIndex === idx;
              return (
                <div
                  key={`${item.title}-${idx}`}
                  className={`inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-xl border text-xs transition-all ${
                    isEditingThis
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500 text-stone-900 dark:text-white'
                      : 'bg-stone-50/90 dark:bg-[#1C1F26] border-stone-200/90 dark:border-stone-700/80 text-stone-800 dark:text-stone-200'
                  }`}
                >
                  <span className="font-semibold">{item.title}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium">
                    {item.source}
                  </span>
                  <div className="flex items-center gap-0.5 ml-0.5">
                    <button
                      type="button"
                      onClick={() => handleStartEditQuickIncomeSuggestion(idx)}
                      aria-label={`Edit ${item.title}`}
                      className="p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700/60"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQuickIncomeSuggestion(idx)}
                      aria-label={`Remove ${item.title}`}
                      className="p-1 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Add / Edit Income Quick Fill Form */}
        <form
          onSubmit={handleAddOrUpdateQuickIncomeSuggestion}
          className="p-4 rounded-xl bg-stone-50/80 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <label
                htmlFor="qf-income-title-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1"
              >
                Quick Fill Title
              </label>
              <input
                id="qf-income-title-input"
                type="text"
                value={qfIncomeTitle}
                onChange={(e) => {
                  setQfIncomeTitle(e.target.value);
                  if (qfIncomeError) setQfIncomeError(null);
                }}
                placeholder="e.g., Monthly Allowance, Freelance Payout"
                className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="qf-income-source-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-1"
              >
                Linked Income Source
              </label>
              <select
                id="qf-income-source-select"
                value={qfIncomeSource}
                onChange={(e) => setQfIncomeSource(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              >
                {incomeSources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex items-center gap-1.5">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
              >
                {editingQfIncomeIndex !== null ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Update</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Option</span>
                  </>
                )}
              </button>
              {editingQfIncomeIndex !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingQfIncomeIndex(null);
                    setQfIncomeTitle('');
                    setQfIncomeError(null);
                  }}
                  className="px-2.5 py-2 rounded-xl text-xs font-medium bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
          {qfIncomeError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {qfIncomeError}
            </p>
          )}
        </form>
      </section>

      {/* 3. Customize Income Source Presets */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Income Source Options
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Customize the preset Income Source chips shown when recording income and filtering income history.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleRestoreDefaultIncomeSources()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>
        </div>

        {/* Current Income Source Chips */}
        <div className="flex flex-wrap gap-2">
          {incomeSources.map((src, idx) => {
            const isEditingThis = editingSourceIndex === idx;
            return (
              <div
                key={`${src}-${idx}`}
                className={`inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                  isEditingThis
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                    : 'bg-stone-50/90 dark:bg-[#1C1F26] border-stone-200/90 dark:border-stone-700/80 text-stone-800 dark:text-stone-200'
                }`}
              >
                <span>{src}</span>
                <button
                  type="button"
                  onClick={() => handleStartEditIncomeSource(idx)}
                  aria-label={`Edit ${src}`}
                  className="p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700/60"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteIncomeSource(idx)}
                  aria-label={`Delete ${src}`}
                  className="p-1 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Add / Edit Income Source Form */}
        <form
          onSubmit={handleAddOrUpdateIncomeSource}
          className="p-4 rounded-xl bg-stone-50/80 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800 space-y-2"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newIncomeSource}
              onChange={(e) => {
                setNewIncomeSource(e.target.value);
                if (incomeSourceError) setIncomeSourceError(null);
              }}
              placeholder="Add custom income source (e.g., Consulting, Youtube, Stipend)…"
              aria-label="Income source name"
              className="flex-1 px-3.5 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
              >
                {editingSourceIndex !== null ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Update Source</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Income Source</span>
                  </>
                )}
              </button>
              {editingSourceIndex !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSourceIndex(null);
                    setNewIncomeSource('');
                    setIncomeSourceError(null);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-medium bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
          {incomeSourceError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {incomeSourceError}
            </p>
          )}
        </form>
      </section>

      {/* 3. Payment & Deposit Method Toggle & Options */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Payment & Deposit Method Tracking
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Off by default to keep daily entry fast. When turned on, selecting a payment or deposit method becomes required. When off, the field is completely hidden.
              </p>
            </div>
          </div>
          {(enablePaymentMethod || enableDepositMethod) && (
            <button
              type="button"
              onClick={() => void handleRestoreDefaultPaymentMethods()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Default Methods</span>
            </button>
          )}
        </div>

        {/* Toggle Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Expense Payment Method Toggle */}
          <div className="p-4 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/60 dark:bg-[#1C1F26] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-stone-900 dark:text-white">
                Expense Payment Method
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                {enablePaymentMethod
                  ? 'Required field in Add Expense'
                  : 'Hidden from Add Expense (Default: Off)'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enablePaymentMethod}
              onClick={() => void handleTogglePaymentMethod(!enablePaymentMethod)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                enablePaymentMethod ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-stone-700'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  enablePaymentMethod ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Income Deposit Method Toggle */}
          <div className="p-4 rounded-xl border border-stone-200/80 dark:border-stone-800 bg-stone-50/60 dark:bg-[#1C1F26] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-stone-900 dark:text-white">
                Income Deposit Method
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                {enableDepositMethod
                  ? 'Required field in Record Income'
                  : 'Hidden from Record Income (Default: Off)'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enableDepositMethod}
              onClick={() => void handleToggleDepositMethod(!enableDepositMethod)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                enableDepositMethod ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-stone-700'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  enableDepositMethod ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Show Customizable Methods List when at least one toggle is turned ON */}
        {(enablePaymentMethod || enableDepositMethod) && (
          <div className="pt-2 border-t border-stone-200/80 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Configured Methods (Shown when turned ON)
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {paymentMethods.map((method, idx) => {
                const isEditingThis = editingMethodIndex === idx;
                return (
                  <div
                    key={`${method}-${idx}`}
                    className={`inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      isEditingThis
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                        : 'bg-stone-50/90 dark:bg-[#1C1F26] border-stone-200/90 dark:border-stone-700/80 text-stone-800 dark:text-stone-200'
                    }`}
                  >
                    <span>{method}</span>
                    <button
                      type="button"
                      onClick={() => handleStartEditPaymentMethod(idx)}
                      aria-label={`Edit ${method}`}
                      className="p-1 rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700/60"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePaymentMethod(idx)}
                      aria-label={`Delete ${method}`}
                      className="p-1 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Add / Edit Method Form */}
            <form
              onSubmit={handleAddOrUpdatePaymentMethod}
              className="p-4 rounded-xl bg-stone-50/80 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800 space-y-2"
            >
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={newPaymentMethod}
                  onChange={(e) => {
                    setNewPaymentMethod(e.target.value);
                    if (paymentMethodError) setPaymentMethodError(null);
                  }}
                  placeholder="Add custom method (e.g., Sodexo, Forex Card, Cheque)…"
                  aria-label="Payment method name"
                  className="flex-1 px-3.5 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors"
                  >
                    {editingMethodIndex !== null ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Update Method</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Method</span>
                      </>
                    )}
                  </button>
                  {editingMethodIndex !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMethodIndex(null);
                        setNewPaymentMethod('');
                        setPaymentMethodError(null);
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-medium bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
              {paymentMethodError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                  {paymentMethodError}
                </p>
              )}
            </form>
          </div>
        )}
      </section>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Regional, Currency & Formatting */}
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-5">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Currency, Indian Numbering & Date Formatting
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                India / INR (₹) with Indian numbering (1,23,456) is the default. All values are stored internally as integer paise.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="setting-currency"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Currency
              </label>
              <select
                id="setting-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              >
                <option value="INR">Indian Rupee (INR / ₹)</option>
                <option value="USD">US Dollar (USD / $)</option>
                <option value="EUR">Euro (EUR / €)</option>
                <option value="GBP">British Pound (GBP / £)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="setting-num-format"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Number Grouping
              </label>
              <select
                id="setting-num-format"
                value={numberFormat}
                onChange={(e) =>
                  setNumberFormat(e.target.value as NumberFormatLocale)
                }
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              >
                <option value="en-IN">Indian (1,23,45,678)</option>
                <option value="en-US">International (12,345,678)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="setting-date-format"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Date Format
              </label>
              <select
                id="setting-date-format"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              >
                <option value="DD MMM YYYY">29 Oct 2026 (DD MMM YYYY)</option>
                <option value="DD/MM/YYYY">29/10/2026 (DD/MM/YYYY)</option>
                <option value="YYYY-MM-DD">2026-10-29 (YYYY-MM-DD)</option>
              </select>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/70 dark:border-stone-800 flex items-center justify-between text-xs">
            <span className="text-stone-500">Live Formatting Preview:</span>
            <span className="font-bold text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(12345650)}
            </span>
          </div>
        </section>

        {/* Opening Balance Configuration */}
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-4">
          <div className="flex items-center gap-2.5">
            <Landmark className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Opening Balance & Effective Date
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Available Balance = Opening Balance + Cumulative Income − Cumulative Expenses from the effective date onward. Opening balance is never counted as period income.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="setting-opening-balance"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Opening Balance Amount
              </label>
              <input
                id="setting-opening-balance"
                type="text"
                inputMode="decimal"
                value={openingBalanceInput}
                onChange={(e) => setOpeningBalanceInput(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold tabular-nums bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label
                htmlFor="setting-opening-date"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Effective Date
              </label>
              <input
                id="setting-opening-date"
                type="date"
                value={openingBalanceDate}
                onChange={(e) => setOpeningBalanceDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>
        </section>

        {/* Appearance & Account Profile */}
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-4">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Appearance & Profile
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Customize display theme and your profile name
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="setting-fullname"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Profile Name
              </label>
              <input
                id="setting-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label
                htmlFor="setting-theme"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Interface Theme
              </label>
              <select
                id="setting-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeMode)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              >
                <option value="light">Light (Warm Alabaster)</option>
                <option value="dark">Dark (Obsidian Slate)</option>
                <option value="system">System Preference</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-sm transition-colors"
            >
              {saving ? 'Saving Preferences…' : 'Save All Settings'}
            </button>
          </div>
        </section>
      </form>

      {/* Google Drive Cloud Auto-Backup */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-stone-900 dark:text-white">
                  Google Drive Cloud Auto-Backup
                </h2>
                {driveSyncState.connectedEmail ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3 h-3" />
                    Connected
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-500">
                    Not Connected
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Automatically back up your transactions, custom categories, and net worth ledger to a dedicated private folder in your Google Drive.
              </p>
            </div>
          </div>

          {!driveSyncState.connectedEmail && (
            <button
              type="button"
              onClick={handleConnectDrive}
              disabled={isConnectingDrive}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition active:scale-95 disabled:opacity-50"
            >
              {isConnectingDrive ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Cloud className="w-4 h-4" />
              )}
              <span>{isConnectingDrive ? 'Connecting Drive...' : 'Connect Google Drive'}</span>
            </button>
          )}
        </div>

        {driveSyncState.connectedEmail ? (
          <div className="space-y-4 pt-2 border-t border-stone-100 dark:border-stone-800">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Account Card */}
              <div className="p-3.5 rounded-xl bg-stone-50/80 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Target Account
                </span>
                <p className="text-xs font-bold text-stone-900 dark:text-white mt-1 truncate">
                  {driveSyncState.connectedEmail}
                </p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Folder: CashFlow Backups
                </p>
              </div>

              {/* Status & Cadence */}
              <div className="p-3.5 rounded-xl bg-stone-50/80 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    Backup Cadence
                  </span>
                  <select
                    value={driveSyncState.cadence}
                    onChange={(e) => handleChangeCadence(e.target.value as 'daily' | 'weekly')}
                    className="text-[11px] font-semibold bg-transparent text-emerald-700 dark:text-emerald-400 border-none p-0 focus:ring-0 cursor-pointer"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs font-bold text-stone-900 dark:text-white">
                    {driveSyncState.enabled ? 'Auto-Sync Active' : 'Auto-Sync Paused'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={driveSyncState.enabled}
                    onClick={() => handleToggleAutoBackup(!driveSyncState.enabled)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      driveSyncState.enabled ? 'bg-emerald-600' : 'bg-stone-300 dark:bg-stone-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition ${
                        driveSyncState.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Last Backup Snapshot */}
              <div className="p-3.5 rounded-xl bg-stone-50/80 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                  Last Cloud Snapshot
                </span>
                <p className="text-xs font-bold text-stone-900 dark:text-white mt-1">
                  {driveSyncState.lastBackupTime
                    ? new Date(driveSyncState.lastBackupTime).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'No snapshot taken yet'}
                </p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Rolling retention: 10 files
                </p>
              </div>
            </div>

            {/* Actions: Backup Now / View & Restore / Disconnect */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBackupNowDrive}
                  disabled={isBackingUpDrive}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition active:scale-95 disabled:opacity-50"
                >
                  {isBackingUpDrive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" />
                  )}
                  <span>{isBackingUpDrive ? 'Uploading to Drive...' : 'Back Up to Drive Now'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDriveRestoreOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 transition"
                >
                  <Cloud className="w-3.5 h-3.5 text-blue-500" />
                  <span>View / Restore from Drive</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleDisconnectDrive}
                className="text-xs font-medium text-stone-400 hover:text-rose-600 transition"
              >
                Disconnect Drive
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/40 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
            <p className="leading-relaxed">
              <strong>Zero Privacy Compromise:</strong> CashFlow requests only the restricted{' '}
              <code className="text-[11px] px-1 py-0.5 rounded bg-blue-100 dark:bg-blue-900 font-mono">drive.file</code> scope. It can only see and write files it creates. Your personal Google Drive files, photos, and spreadsheets remain completely private and inaccessible.
            </p>
          </div>
        )}
      </section>

      {/* Data Export & Import */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Safe Data Export */}
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2.5">
              <Download className="w-5 h-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-stone-900 dark:text-white">
                  Data Export
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Export complete database records in CSV or JSON format.
                </p>
              </div>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-3 leading-relaxed">
              Download your transactions ledger as a spreadsheet CSV or create a complete JSON workspace backup including categories, transactions, and net worth balance sheet items.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-850 hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJSON}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-850 hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Full Backup (JSON)</span>
            </button>
          </div>
        </section>

        {/* Safe Data Import */}
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2.5">
              <Upload className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <div>
                <h2 className="text-base font-bold text-stone-900 dark:text-white">
                  Data Import & Restore
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Import transactions from CSV or restore a JSON backup.
                </p>
              </div>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-3 leading-relaxed">
              Bulk-upload transactions with automatic category matching, or restore an entire workspace backup file with Merge or Full Replace options.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setImportCsvOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Import CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setRestoreBackupOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50 transition-colors"
            >
              <Database className="w-4 h-4" />
              <span>Restore Backup</span>
            </button>
          </div>
        </section>
      </div>

      {/* Account & Danger Zone */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-6 shadow-subtle flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <UserCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Signed-In Account
              </h2>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              Signed in as <strong>{user?.email}</strong> ({user?.fullName}).
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => void logoutUser()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </section>

        {/* Danger Zone */}
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-rose-200 dark:border-rose-900/50 p-6 shadow-subtle flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-5 h-5" />
              <h2 className="text-base font-bold">Danger Zone</h2>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              Permanently delete all transactions, custom categories, and balance sheet assets & liabilities for this account and restore the 12 default categories. Export a backup before proceeding.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => {
                setResetConfirmText('');
                setResetError(null);
                setResetModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
            >
              Reset Workspace Data…
            </button>
          </div>
        </section>
      </div>

      {/* Reset Workspace Confirmation Modal */}
      {resetModalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-800 shadow-elevated p-6">
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 id="reset-modal-title" className="text-base font-bold">
                Irreversible Data Deletion
              </h3>
            </div>
            <p className="mt-2 text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              This will permanently delete all <strong>{transactions.length}</strong> transactions, reset categories, and remove balance sheet assets and liabilities. Type <strong>RESET</strong> below to confirm.
            </p>
            <form onSubmit={handleConfirmReset} className="mt-4 space-y-4">
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Type RESET to confirm"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
              {resetError && (
                <p className="text-xs text-rose-600 font-medium">{resetError}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isResetting || resetConfirmText !== 'RESET'}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40"
                >
                  {isResetting ? 'Deleting…' : 'Permanently Reset Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Transaction Import Modal */}
      <ImportCSVModal
        isOpen={importCsvOpen}
        onClose={() => setImportCsvOpen(false)}
      />

      {/* JSON Workspace Restore Modal */}
      <RestoreBackupModal
        isOpen={restoreBackupOpen}
        onClose={() => setRestoreBackupOpen(false)}
      />

      {/* Google Drive Restore Modal */}
      <DriveRestoreModal
        isOpen={driveRestoreOpen}
        onClose={() => setDriveRestoreOpen(false)}
        clientId={effectiveGoogleClientId}
      />
    </div>
  );
};
