import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Film,
  Search,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CategoryIcon } from '../ui/CategoryIcon';
import {
  CURRENCY_SYMBOLS,
  getTodayLocalISO,
  paiseToInputString,
  parseAmountToPaise,
} from '../../lib/money';
import { addDaysISO } from '../../lib/analytics';
import {
  MEAL_SLOTS,
  PAYMENT_METHODS,
  QUICK_EXPENSE_SUGGESTIONS,
  getDefaultMealSlotByHour,
  isFoodCategory,
  isMovieCategory,
} from '../../lib/constants';
import type { MealSlot } from '../../types/finance';

export const ExpenseModal: React.FC = () => {
  const {
    user,
    categories,
    activeCategories,
    transactions,
    expenseModal,
    closeExpenseModal,
    createExpense,
    updateTransaction,
    formatCurrency,
    setActivePage,
  } = useFinance();

  const { open, editingTransaction, defaultCategoryId } = expenseModal;
  const isEditing = Boolean(editingTransaction);

  const [categoryId, setCategoryId] = useState<string>(
    () => editingTransaction?.categoryId || defaultCategoryId || ''
  );
  const [categorySearch, setCategorySearch] = useState<string>('');
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState<boolean>(false);

  const [title, setTitle] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');
  const [transactionDate, setTransactionDate] = useState<string>(getTodayLocalISO());
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI');
  const [mealSlot, setMealSlot] = useState<MealSlot>(getDefaultMealSlotByHour());
  const [placeName, setPlaceName] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [keepOpen, setKeepOpen] = useState<boolean>(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const availableCategories = useMemo(() => {
    const list = Array.isArray(categories) ? categories : [];
    if (isEditing && editingTransaction?.categoryId) {
      return list.filter(
        (c) => c && (!c.isArchived || c.id === editingTransaction.categoryId)
      );
    }
    return Array.isArray(activeCategories) ? activeCategories : [];
  }, [isEditing, editingTransaction, categories, activeCategories]);

  const showPaymentMethod = Boolean(user?.enablePaymentMethod);
  const paymentMethodOptions = useMemo(() => {
    const list =
      user?.paymentMethods && Array.isArray(user.paymentMethods) && user.paymentMethods.length > 0
        ? user.paymentMethods
        : PAYMENT_METHODS;
    return (list || []).filter((m) => typeof m === 'string' && m.trim().length > 0);
  }, [user?.paymentMethods]);

  useEffect(() => {
    if (!open) return;

    setFieldErrors({});
    setServerError(null);
    setDuplicateWarning(null);
    setCategorySearch('');
    setCategoryDropdownOpen(false);

    if (editingTransaction) {
      setCategoryId(editingTransaction.categoryId || availableCategories[0]?.id || '');
      setTitle(editingTransaction.title);
      setAmountInput(paiseToInputString(editingTransaction.amountPaise));
      setTransactionDate(editingTransaction.transactionDate);
      setPaymentMethod(
        editingTransaction.paymentMethod ||
          (showPaymentMethod ? paymentMethodOptions[0] || 'UPI' : '')
      );
      setMealSlot(editingTransaction.mealSlot || getDefaultMealSlotByHour());
      setPlaceName(editingTransaction.placeName || '');
      setNotes(editingTransaction.notes || '');
    } else {
      const initialCat =
        defaultCategoryId ||
        availableCategories.find((c) => c.slug === 'food')?.id ||
        availableCategories[0]?.id ||
        '';
      setCategoryId(initialCat);
      setTitle('');
      setAmountInput('');
      setTransactionDate(getTodayLocalISO());
      setPaymentMethod(showPaymentMethod ? paymentMethodOptions[0] || 'UPI' : '');
      setMealSlot(getDefaultMealSlotByHour());
      setPlaceName('');
      setNotes('');
    }

    setTimeout(() => {
      titleInputRef.current?.focus();
    }, 40);
  }, [
    open,
    editingTransaction,
    defaultCategoryId,
    availableCategories,
    showPaymentMethod,
    paymentMethodOptions,
  ]);

  // Close category dropdown on outside click
  useEffect(() => {
    if (!categoryDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCategoryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [categoryDropdownOpen]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (categoryDropdownOpen) {
          setCategoryDropdownOpen(false);
        } else {
          closeExpenseModal();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, categoryDropdownOpen, closeExpenseModal]);

  const selectedCategory = useMemo(() => {
    if (!availableCategories || availableCategories.length === 0) return null;
    return availableCategories.find((c) => c && c.id === categoryId) || availableCategories[0] || null;
  }, [availableCategories, categoryId]);

  const filteredCategories = useMemo(() => {
    const list = availableCategories || [];
    const q = categorySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) => c && (c.name || '').toLowerCase().includes(q));
  }, [availableCategories, categorySearch]);

  const parsedPaise = useMemo(() => parseAmountToPaise(amountInput), [amountInput]);
  const currencySymbol = CURRENCY_SYMBOLS[user?.currency || 'INR'] || '₹';

  const todayISO = getTodayLocalISO();
  const yesterdayISO = addDaysISO(todayISO, -1);

  const isSelectedFood = useMemo(
    () => isFoodCategory(selectedCategory),
    [selectedCategory]
  );

  const isSelectedMovie = useMemo(
    () => isMovieCategory(selectedCategory),
    [selectedCategory]
  );

  const recentPlaces = useMemo(() => {
    if (!transactions) return [];
    const target = isSelectedFood ? 'food' : isSelectedMovie ? 'movie' : null;
    if (!target) return [];

    const counts = new Map<string, number>();
    for (const t of transactions) {
      if (t.type !== 'expense' || !t.placeName) continue;
      const cat = categories.find((c) => c.id === t.categoryId);
      const isMatch =
        (target === 'food' && isFoodCategory(cat)) ||
        (target === 'movie' && isMovieCategory(cat));
      if (isMatch) {
        const name = t.placeName.trim();
        if (name) counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name);
  }, [transactions, categories, isSelectedFood, isSelectedMovie]);

  const selectedCategoryBudgetInfo = useMemo(() => {
    if (!selectedCategory?.monthlyBudgetPaise) return null;
    const currentMonthPrefix = getTodayLocalISO().slice(0, 7);
    const spentThisMonth = (transactions || [])
      .filter(
        (t) =>
          t.type === 'expense' &&
          t.categoryId === selectedCategory.id &&
          t.transactionDate.startsWith(currentMonthPrefix)
      )
      .reduce((sum, t) => sum + t.amountPaise, 0);

    const budget = selectedCategory.monthlyBudgetPaise;
    const remaining = budget - spentThisMonth;
    const pct = Math.round((spentThisMonth / budget) * 100);
    return { spentThisMonth, budget, remaining, pct };
  }, [selectedCategory, transactions]);

  const quickSuggestions = useMemo(() => {
    const list =
      user?.quickExpenseSuggestions &&
      Array.isArray(user.quickExpenseSuggestions) &&
      user.quickExpenseSuggestions.length > 0
        ? user.quickExpenseSuggestions
        : QUICK_EXPENSE_SUGGESTIONS;

    return (list || [])
      .map((item) => {
        if (typeof item === 'string') {
          return {
            title: item,
            categorySlug: 'food',
            mealSlot: undefined,
          };
        }
        return {
          title: item?.title || '',
          categorySlug: item?.categorySlug || 'food',
          mealSlot: item?.mealSlot,
        };
      })
      .filter((item) => item.title.trim().length > 0);
  }, [user?.quickExpenseSuggestions]);

  const applyQuickSuggestion = (
    suggestionTitle: string,
    categorySlug: string,
    suggestedMealSlot?: MealSlot
  ) => {
    setTitle(suggestionTitle);
    const matchingCat = availableCategories.find(
      (c) => c.slug === categorySlug || c.id === categorySlug
    );
    if (matchingCat) {
      setCategoryId(matchingCat.id);
    }
    if (suggestedMealSlot) {
      setMealSlot(suggestedMealSlot);
    }
    setFieldErrors((prev) => ({ ...prev, title: '', categoryId: '' }));
    setDuplicateWarning(null);
  };

  const handleSubmit = async (e: React.FormEvent, forceAllowDuplicate = false) => {
    e.preventDefault();
    if (isSubmitting) return;

    const errors: Record<string, string> = {};
    if (!categoryId) {
      errors.categoryId = 'Please choose a category.';
    }
    if (!title.trim()) {
      errors.title = 'Please enter what this expense was for (e.g., Lunch, Petrol).';
    } else if (title.trim().length > 160) {
      errors.title = 'Title must be 160 characters or fewer.';
    }
    if (parsedPaise === null || parsedPaise <= 0) {
      errors.amount = 'Enter a valid positive amount (e.g., 250 or 1450.50).';
    }
    if (!transactionDate || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) {
      errors.transactionDate = 'Please select a valid expense date.';
    }
    if (showPaymentMethod && !paymentMethod.trim()) {
      errors.paymentMethod = 'Please select a payment method.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setServerError(null);
    setIsSubmitting(true);

    try {
      const effectiveMealSlot = isSelectedFood ? mealSlot : null;
      const effectivePlaceName =
        isSelectedFood || isSelectedMovie || placeName.trim()
          ? placeName.trim() || null
          : null;
      const effectivePaymentMethod = showPaymentMethod ? paymentMethod.trim() : null;
      if (isEditing && editingTransaction) {
        const res = await updateTransaction(editingTransaction.id, {
          type: 'expense',
          categoryId,
          title: title.trim(),
          amountPaise: parsedPaise!,
          transactionDate,
          paymentMethod: effectivePaymentMethod,
          mealSlot: effectiveMealSlot,
          placeName: effectivePlaceName,
          notes: notes.trim() || null,
        });
        if (!res.ok) {
          setServerError(res.error || 'Could not update expense');
        } else {
          closeExpenseModal();
        }
      } else {
        const res = await createExpense({
          categoryId,
          title: title.trim(),
          amountPaise: parsedPaise!,
          transactionDate,
          paymentMethod: effectivePaymentMethod,
          mealSlot: effectiveMealSlot,
          placeName: effectivePlaceName,
          notes: notes.trim() || null,
          allowDuplicate: forceAllowDuplicate,
        });

        if (res.duplicateWarning) {
          setDuplicateWarning(
            res.error ||
              'A matching expense with the same title, amount, category, and date was just entered.'
          );
          return;
        }

        if (!res.ok) {
          setServerError(res.error || 'Could not save expense');
          return;
        }

        setDuplicateWarning(null);
        if (keepOpen) {
          setTitle('');
          setAmountInput('');
          setPlaceName('');
          setNotes('');
          titleInputRef.current?.focus();
        } else {
          closeExpenseModal();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/60 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#14161B] border-t sm:border border-stone-200 dark:border-stone-800 shadow-elevated flex flex-col max-h-[92vh] sm:max-h-[90vh] my-0 sm:my-8">
        {/* Mobile Drag Indicator */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-stone-300 dark:bg-stone-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200/80 dark:border-stone-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <h2
              id="expense-modal-title"
              className="text-base font-semibold text-stone-900 dark:text-stone-100"
            >
              {isEditing ? 'Edit Expense' : 'Add Expense'}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeExpenseModal}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => handleSubmit(e, false)} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1 overscroll-contain" noValidate>
          {/* Quick-Entry Chips (when adding new) */}
          {!isEditing && (
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-stone-500 dark:text-stone-400 mb-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Quick fill</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    closeExpenseModal();
                    setActivePage('settings');
                  }}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  Customize
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickSuggestions.map((item, idx) => (
                  <button
                    key={`${item.title}-${idx}`}
                    type="button"
                    onClick={() =>
                      applyQuickSuggestion(
                        item.title,
                        item.categorySlug,
                        item.mealSlot
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      title === item.title
                        ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100'
                        : 'bg-stone-50 dark:bg-stone-800/60 text-stone-600 dark:text-stone-300 border-stone-200/80 dark:border-stone-700/70 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Amount + Spend-for Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* Spend-for / Title */}
            <div className="sm:col-span-7">
              <label
                htmlFor="expense-title-input"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Spend For / Title <span className="text-rose-500">*</span>
              </label>
              <input
                ref={titleInputRef}
                id="expense-title-input"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (fieldErrors.title) setFieldErrors({ ...fieldErrors, title: '' });
                  setDuplicateWarning(null);
                }}
                placeholder="e.g., Lunch, Petrol, Room Rent"
                className={`w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-stone-50/70 dark:bg-[#1C1F26] border text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-[#1C1F26] transition-all ${
                  fieldErrors.title
                    ? 'border-rose-400 focus:ring-rose-500/20'
                    : 'border-stone-200 dark:border-stone-700/80 focus:border-stone-900 dark:focus:border-stone-400 focus:ring-stone-900/10'
                }`}
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.title}
                </p>
              )}
            </div>

            {/* Amount (INR / ₹) */}
            <div className="sm:col-span-5">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="expense-amount-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400"
                >
                  Amount ({currencySymbol}) <span className="text-rose-500">*</span>
                </label>
                {parsedPaise !== null && parsedPaise > 0 && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatCurrency(parsedPaise)}
                  </span>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-stone-500 dark:text-stone-400 select-none">
                  {currencySymbol}
                </span>
                <input
                  id="expense-amount-input"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (fieldErrors.amount) setFieldErrors({ ...fieldErrors, amount: '' });
                    setDuplicateWarning(null);
                  }}
                  placeholder="0.00"
                  className={`w-full pl-8 pr-3.5 py-2.5 rounded-xl text-base sm:text-sm font-semibold tabular-nums bg-stone-50/70 dark:bg-[#1C1F26] border text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-[#1C1F26] transition-all ${
                    fieldErrors.amount
                      ? 'border-rose-400 focus:ring-rose-500/20'
                      : 'border-stone-200 dark:border-stone-700/80 focus:border-stone-900 dark:focus:border-stone-400 focus:ring-stone-900/10'
                  }`}
                />
              </div>
              {fieldErrors.amount && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.amount}
                </p>
              )}
            </div>
          </div>

          {/* Searchable Category Selector + Expense Date Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {/* Searchable Category Selector */}
            <div className="sm:col-span-7 relative" ref={dropdownRef}>
              <label
                htmlFor="expense-category-trigger"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
              >
                Category <span className="text-rose-500">*</span>
              </label>
              <button
                id="expense-category-trigger"
                type="button"
                onClick={() => setCategoryDropdownOpen((o) => !o)}
                aria-expanded={categoryDropdownOpen}
                aria-haspopup="listbox"
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm bg-stone-50/70 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700/80 text-stone-900 dark:text-stone-100 hover:border-stone-300 dark:hover:border-stone-600 focus:outline-none focus:ring-2 focus:ring-stone-900/10 transition-all"
              >
                {selectedCategory ? (
                  <span className="flex items-center gap-2.5 truncate">
                    <CategoryIcon
                      name={selectedCategory.icon || 'Layers'}
                      color={selectedCategory.color || '#059669'}
                      withBadge
                      badgeSize="sm"
                    />
                    <span className="font-medium truncate">{selectedCategory.name || 'Category'}</span>
                  </span>
                ) : (
                  <span className="text-stone-400">Select category…</span>
                )}
                <ChevronDown className="w-4 h-4 text-stone-400 shrink-0" />
              </button>

              {categoryDropdownOpen && (
                <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl bg-white dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 shadow-elevated overflow-hidden">
                  <div className="p-2 border-b border-stone-100 dark:border-stone-800">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        placeholder="Search categories…"
                        aria-label="Search categories"
                        autoFocus
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-stone-50 dark:bg-stone-900/70 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none"
                      />
                    </div>
                  </div>
                  <ul
                    role="listbox"
                    className="max-h-56 overflow-y-auto p-1.5 space-y-0.5"
                  >
                    {filteredCategories.length === 0 ? (
                      <li className="px-3 py-2 text-xs text-stone-400 text-center">
                        No matching categories found
                      </li>
                    ) : (
                      filteredCategories.map((cat) => {
                        const isSelected = cat.id === categoryId;
                        return (
                          <li key={cat.id} role="option" aria-selected={isSelected}>
                            <button
                              type="button"
                              onClick={() => {
                                setCategoryId(cat.id);
                                setCategoryDropdownOpen(false);
                                setCategorySearch('');
                                setDuplicateWarning(null);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                                isSelected
                                  ? 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                                  : 'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800/70'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 truncate">
                                <CategoryIcon
                                  name={cat.icon}
                                  color={cat.color}
                                  withBadge
                                  badgeSize="sm"
                                />
                                <span className="truncate">{cat.name}</span>
                              </span>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </div>
              )}
              {fieldErrors.categoryId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.categoryId}
                </p>
              )}

              {selectedCategoryBudgetInfo && !fieldErrors.categoryId && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] px-1">
                  <span className="text-stone-500 dark:text-stone-400">
                    Monthly budget: {selectedCategoryBudgetInfo.pct}% used
                  </span>
                  <span
                    className={`font-semibold ${
                      selectedCategoryBudgetInfo.remaining < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : selectedCategoryBudgetInfo.pct >= 85
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {selectedCategoryBudgetInfo.remaining >= 0
                      ? `${formatCurrency(selectedCategoryBudgetInfo.remaining)} left`
                      : `${formatCurrency(Math.abs(selectedCategoryBudgetInfo.remaining))} over`}
                  </span>
                </div>
              )}
            </div>

            {/* Expense Date */}
            <div className="sm:col-span-5">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="expense-date-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400"
                >
                  Expense Date <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setTransactionDate(todayISO)}
                    className={`text-[11px] px-1.5 py-0.5 rounded font-medium transition-colors ${
                      transactionDate === todayISO
                        ? 'bg-stone-900 text-white dark:bg-stone-200 dark:text-stone-900'
                        : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransactionDate(yesterdayISO)}
                    className={`text-[11px] px-1.5 py-0.5 rounded font-medium transition-colors ${
                      transactionDate === yesterdayISO
                        ? 'bg-stone-900 text-white dark:bg-stone-200 dark:text-stone-900'
                        : 'text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    Yest
                  </button>
                </div>
              </div>
              <div className="relative">
                <Calendar className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="expense-date-input"
                  type="date"
                  value={transactionDate}
                  onChange={(e) => {
                    setTransactionDate(e.target.value);
                    setDuplicateWarning(null);
                  }}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-base sm:text-sm bg-stone-50/70 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700/80 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
                />
              </div>
              {fieldErrors.transactionDate && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.transactionDate}
                </p>
              )}
            </div>
          </div>

          {/* Restaurant Name for Food category */}
          {isSelectedFood && (
            <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="restaurant-name-input"
                  className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-900 dark:text-amber-300"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Restaurant / Cafe Name</span>
                </label>
                <span className="text-[11px] text-amber-700/80 dark:text-amber-400">
                  Optional
                </span>
              </div>
              <input
                id="restaurant-name-input"
                type="text"
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                placeholder="e.g. Meghana Foods, Starbucks, Empire, Subway…"
                className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#1C1F26] border border-amber-200 dark:border-amber-800/80 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition-all"
              />
              {recentPlaces.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-amber-800 dark:text-amber-400 font-semibold mr-1">
                    Recent:
                  </span>
                  {recentPlaces.map((place) => (
                    <button
                      key={place}
                      type="button"
                      onClick={() => setPlaceName(place)}
                      className={`px-2 py-0.5 rounded-lg text-xs font-medium transition-colors ${
                        placeName.toLowerCase() === place.toLowerCase()
                          ? 'bg-amber-600 text-white'
                          : 'bg-white dark:bg-[#1C1F26] text-stone-700 dark:text-stone-300 border border-amber-200 dark:border-amber-900/60 hover:bg-amber-100 dark:hover:bg-amber-950/60'
                      }`}
                    >
                      {place}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Theater Name for Movie category */}
          {isSelectedMovie && (
            <div className="p-3.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-800/50 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="theater-name-input"
                  className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-900 dark:text-purple-300"
                >
                  <Film className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                  <span>Theater Name</span>
                </label>
                <span className="text-[11px] text-purple-700/80 dark:text-purple-400">
                  Optional • Cinema / Multiplex
                </span>
              </div>
              <input
                id="theater-name-input"
                type="text"
                value={placeName}
                onChange={(e) => setPlaceName(e.target.value)}
                placeholder="e.g. PVR Cinemas, INOX, Cinepolis, IMAX…"
                className="w-full px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#1C1F26] border border-purple-200 dark:border-purple-800/80 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition-all"
              />
              {recentPlaces.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-purple-800 dark:text-purple-400 font-semibold mr-1">
                    Recent:
                  </span>
                  {recentPlaces.map((place) => (
                    <button
                      key={place}
                      type="button"
                      onClick={() => setPlaceName(place)}
                      className={`px-2 py-0.5 rounded-lg text-xs font-medium transition-colors ${
                        placeName.toLowerCase() === place.toLowerCase()
                          ? 'bg-purple-600 text-white'
                          : 'bg-white dark:bg-[#1C1F26] text-stone-700 dark:text-stone-300 border border-purple-200 dark:border-purple-900/60 hover:bg-purple-100 dark:hover:bg-purple-950/60'
                      }`}
                    >
                      {place}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Food Meal Time Selector (Morning / Noon / Evening / Night) */}
          {isSelectedFood && (
            <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50">
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Food Meal Time</span>
                </label>
                <span className="text-[11px] text-amber-700 dark:text-amber-400">
                  Morning, Noon, Evening, Night, or Mess
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {MEAL_SLOTS.map((slot) => {
                  const active = mealSlot === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setMealSlot(slot.id)}
                      className={`p-2 rounded-xl text-left border transition-all ${
                        slot.id === 'mess' ? 'col-span-2 sm:col-span-1' : ''
                      } ${
                        active
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-white dark:bg-[#1C1F26] text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-amber-400'
                      }`}
                    >
                      <p className="text-xs font-bold leading-tight">{slot.label}</p>
                      <p
                        className={`text-[10px] mt-0.5 truncate ${
                          active ? 'text-amber-100' : 'text-stone-400'
                        }`}
                      >
                        {slot.sublabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Payment Method Pills (shown & required only when enabled in Settings) */}
          {showPaymentMethod && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  Payment Method <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    closeExpenseModal();
                    setActivePage('settings');
                  }}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  Customize
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {paymentMethodOptions.map((method) => {
                  const active = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(method);
                        if (fieldErrors.paymentMethod) {
                          setFieldErrors({ ...fieldErrors, paymentMethod: '' });
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-stone-50/80 dark:bg-[#1C1F26] text-stone-600 dark:text-stone-300 border-stone-200 dark:border-stone-700/80 hover:bg-stone-100 dark:hover:bg-stone-800'
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.paymentMethod && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.paymentMethod}
                </p>
              )}
            </div>
          )}

          {/* Optional Note */}
          <div>
            <label
              htmlFor="expense-note-input"
              className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5"
            >
              Note <span className="text-stone-400 font-normal">(Optional)</span>
            </label>
            <input
              id="expense-note-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add merchant, bill reference, or context…"
              className="w-full px-3.5 py-2 rounded-xl text-base sm:text-sm bg-stone-50/70 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700/80 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
            />
          </div>

          {/* Duplicate Entry Warning Banner */}
          {duplicateWarning && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-amber-900 dark:text-amber-200">
                <p className="font-semibold">Possible duplicate expense detected</p>
                <p className="mt-0.5 text-amber-700 dark:text-amber-300 leading-relaxed">
                  {duplicateWarning}
                </p>
                <button
                  type="button"
                  onClick={(e) => handleSubmit(e, true)}
                  className="mt-2 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold transition-colors"
                >
                  Save Anyway
                </button>
              </div>
            </div>
          )}

          {/* Server Error */}
          {serverError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {serverError}
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-2 border-t border-stone-200/80 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
            {!isEditing ? (
              <label className="inline-flex items-center gap-2 text-xs text-stone-600 dark:text-stone-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepOpen}
                  onChange={(e) => setKeepOpen(e.target.checked)}
                  className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Keep open to add another</span>
              </label>
            ) : (
              <span className="text-[11px] text-stone-400">
                Created at {new Date(editingTransaction!.createdAt).toLocaleString()}
              </span>
            )}

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={closeExpenseModal}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 dark:hover:bg-stone-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors disabled:opacity-50 shadow-sm"
              >
                {isSubmitting
                  ? 'Saving…'
                  : isEditing
                    ? 'Save Changes'
                    : 'Save Expense'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

