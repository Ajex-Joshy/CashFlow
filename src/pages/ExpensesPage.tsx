import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  Download,
  Edit3,
  Film,
  Filter,
  MapPin,
  Plus,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import {
  calculateFoodMealBreakdown,
  filterAndSortTransactions,
  transactionsToCSV,
} from '../lib/analytics';
import {
  CURRENCY_SYMBOLS,
  getTodayLocalISO,
  parseAmountToPaise,
} from '../lib/money';
import {
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  PAYMENT_METHODS,
  getDefaultMealSlotByHour,
  isFoodCategory,
  isMovieCategory,
} from '../lib/constants';
import { MealSlot, Transaction } from '../types/finance';

export const ExpensesPage: React.FC = () => {
  const {
    user,
    categories,
    activeCategories,
    transactions,
    formatCurrency,
    formatDate,
    openAddExpense,
    openEditExpense,
    createExpense,
    deleteTransaction,
  } = useFinance();

  // Inline Quick-Add Bar State
  const [quickTitle, setQuickTitle] = useState('');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickCategoryId, setQuickCategoryId] = useState('');
  const [quickMealSlot, setQuickMealSlot] = useState<MealSlot>(
    getDefaultMealSlotByHour()
  );
  const [quickPlace, setQuickPlace] = useState('');
  const [quickDate, setQuickDate] = useState(getTodayLocalISO());
  const [quickPayment, setQuickPayment] = useState('UPI');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickSaving, setQuickSaving] = useState(false);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [selectedMealSlot, setSelectedMealSlot] = useState<'all' | MealSlot>('all');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<
    'transactionDate' | 'amountPaise' | 'title' | 'createdAt'
  >('transactionDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const effectiveQuickCategoryId =
    quickCategoryId ||
    activeCategories.find((c) => c.slug === 'food')?.id ||
    activeCategories[0]?.id ||
    '';

  const quickSelectedCategory = useMemo(
    () => activeCategories.find((c) => c.id === effectiveQuickCategoryId),
    [activeCategories, effectiveQuickCategoryId]
  );

  const isQuickFood = useMemo(
    () => isFoodCategory(quickSelectedCategory),
    [quickSelectedCategory]
  );

  const isQuickMovie = useMemo(
    () => isMovieCategory(quickSelectedCategory),
    [quickSelectedCategory]
  );

  const filteredExpenses = useMemo(
    () =>
      filterAndSortTransactions(transactions, {
        type: 'expense',
        search,
        categoryId: selectedCategoryId,
        mealSlot: selectedMealSlot,
        paymentMethod: selectedPaymentMethod,
        startDate,
        endDate,
        sortBy,
        sortOrder,
      }),
    [
      transactions,
      search,
      selectedCategoryId,
      selectedMealSlot,
      selectedPaymentMethod,
      startDate,
      endDate,
      sortBy,
      sortOrder,
    ]
  );

  const foodMealBreakdown = useMemo(
    () =>
      calculateFoodMealBreakdown(transactions, categories, {
        startDate: startDate || '2000-01-01',
        endDate: endDate || '2099-12-31',
      }),
    [transactions, categories, startDate, endDate]
  );

  const metrics = useMemo(() => {
    let total = 0;
    let largest = 0;
    let largestTitle = '';
    for (const tx of filteredExpenses) {
      total += tx.amountPaise;
      if (tx.amountPaise > largest) {
        largest = tx.amountPaise;
        largestTitle = tx.title;
      }
    }
    const avg =
      filteredExpenses.length > 0 ? Math.round(total / filteredExpenses.length) : 0;
    return {
      totalPaise: total,
      count: filteredExpenses.length,
      avgPaise: avg,
      largestPaise: largest,
      largestTitle,
    };
  }, [filteredExpenses]);

  const totalPages = Math.max(1, Math.ceil(filteredExpenses.length / pageSize));
  const paginatedExpenses = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredExpenses.slice(start, start + pageSize);
  }, [filteredExpenses, page]);

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quickSaving) return;

    const paise = parseAmountToPaise(quickAmount);
    if (!quickTitle.trim()) {
      setQuickError('Enter what you spent on (e.g., Lunch, Petrol).');
      return;
    }
    if (!paise || paise <= 0) {
      setQuickError('Enter a valid positive amount.');
      return;
    }
    if (!effectiveQuickCategoryId) {
      setQuickError('Select a category.');
      return;
    }

    setQuickError(null);
    setQuickSaving(true);
    try {
      const res = await createExpense({
        categoryId: effectiveQuickCategoryId,
        title: quickTitle.trim(),
        amountPaise: paise,
        transactionDate: quickDate || getTodayLocalISO(),
        paymentMethod: quickPayment || null,
        mealSlot: isQuickFood ? quickMealSlot : null,
        placeName: (isQuickFood || isQuickMovie || quickPlace.trim()) ? quickPlace.trim() || null : null,
        allowDuplicate: true,
      });
      if (!res.ok) {
        setQuickError(res.error || 'Could not save expense');
      } else {
        setQuickTitle('');
        setQuickAmount('');
        setQuickPlace('');
      }
    } finally {
      setQuickSaving(false);
    }
  };

  const handleExportCSV = () => {
    const csv = transactionsToCSV(filteredExpenses);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerly-expenses-${getTodayLocalISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(deletingTx.id);
      setDeletingTx(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const currencySymbol = CURRENCY_SYMBOLS[user?.currency || 'INR'] || '₹';

  return (
    <div className="space-y-6">
      {/* Fast Inline Expense Entry Strip */}
      <section
        aria-label="Fast Daily Expense Entry"
        className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/90 dark:border-stone-800 p-5 shadow-subtle"
      >
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-white">
              Quick Daily Expense Entry
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Log an expense inline in seconds, or open the full modal for notes and suggestions
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAddExpense()}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Full Form
          </button>
        </div>

        <form
          onSubmit={handleQuickAddSubmit}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start"
        >
          <div className="sm:col-span-3">
            <label htmlFor="quick-exp-title" className="sr-only">
              Spend For / Title
            </label>
            <input
              id="quick-exp-title"
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Spend for (e.g., Lunch, Petrol)"
              className="w-full px-3.5 py-2.5 rounded-xl text-base sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
            />
          </div>

          <div className="sm:col-span-2 relative">
            <label htmlFor="quick-exp-amount" className="sr-only">
              Amount
            </label>
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-400">
              {currencySymbol}
            </span>
            <input
              id="quick-exp-amount"
              type="text"
              inputMode="decimal"
              value={quickAmount}
              onChange={(e) => setQuickAmount(e.target.value)}
              placeholder="Amount"
              className="w-full pl-7 pr-3 py-2.5 rounded-xl text-base sm:text-sm font-semibold tabular-nums bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="quick-exp-category" className="sr-only">
              Category
            </label>
            <select
              id="quick-exp-category"
              value={effectiveQuickCategoryId}
              onChange={(e) => setQuickCategoryId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-base sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none"
            >
              {activeCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="quick-exp-date" className="sr-only">
              Expense Date
            </label>
            <input
              id="quick-exp-date"
              type="date"
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              className="w-full px-2.5 py-2.5 rounded-xl text-xs sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={quickSaving}
              className="w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{quickSaving ? 'Saving…' : 'Log Expense'}</span>
            </button>
          </div>
        </form>

        {/* Inline Food Meal Time Pills (Morning / Noon / Evening / Night) when Food is selected */}
        {isQuickFood && (
          <div className="mt-3 pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-300 mr-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Food Time:</span>
              </span>
              {MEAL_SLOTS.map((slot) => {
                const active = quickMealSlot === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setQuickMealSlot(slot.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                        : 'bg-stone-50 dark:bg-[#1C1F26] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700 hover:border-amber-400'
                    }`}
                  >
                    {slot.label}{' '}
                    <span className={active ? 'text-amber-100 font-normal' : 'text-stone-400 font-normal'}>
                      ({slot.id === 'mess' ? 'Tiffin' : slot.sublabel.split(' ')[0]})
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
                <span>Restaurant:</span>
              </span>
              <input
                type="text"
                value={quickPlace}
                onChange={(e) => setQuickPlace(e.target.value)}
                placeholder="Optional (e.g., Starbucks, Meghana Foods)"
                className="max-w-xs flex-1 px-2.5 py-1 text-xs rounded-lg bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Inline Theater input when Movie is selected */}
        {isQuickMovie && (
          <div className="mt-3 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-purple-800 dark:text-purple-300 shrink-0">
              <Film className="w-3.5 h-3.5 text-purple-600" />
              <span>Theater Name:</span>
            </span>
            <input
              type="text"
              value={quickPlace}
              onChange={(e) => setQuickPlace(e.target.value)}
              placeholder="Optional (e.g., PVR Cinemas, INOX)"
              className="max-w-xs flex-1 px-2.5 py-1 text-xs rounded-lg bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none"
            />
          </div>
        )}

        {quickError && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400 font-medium">
            {quickError}
          </p>
        )}
      </section>

      {/* Summary KPI Cards for Filtered Expenses */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Filtered Expenses Total
          </p>
          <p className="mt-1.5 text-2xl font-bold text-stone-900 dark:text-white tabular-nums">
            {formatCurrency(metrics.totalPaise)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Across {metrics.count} {metrics.count === 1 ? 'record' : 'records'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Average Expense
          </p>
          <p className="mt-1.5 text-2xl font-bold text-stone-900 dark:text-white tabular-nums">
            {formatCurrency(metrics.avgPaise)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Per expense transaction
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Largest Single Outflow
          </p>
          <p className="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatCurrency(metrics.largestPaise)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 truncate">
            {metrics.largestTitle || 'No expenses matching filter'}
          </p>
        </div>
      </div>

      {/* Food Expense Breakdown by Meal Time (Morning / Noon / Evening / Night) */}
      <section
        aria-label="Food Expense Breakdown by Meal Time"
        className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 sm:p-5 shadow-subtle"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-bold text-stone-900 dark:text-white">
              Food Spending by Time of Day
            </h2>
          </div>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            Total Food: <strong className="text-stone-900 dark:text-white tabular-nums">{formatCurrency(foodMealBreakdown.totalFoodPaise)}</strong>
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {foodMealBreakdown.items.map((item) => {
            const isSelected = selectedMealSlot === item.slot;
            return (
              <button
                key={item.slot}
                type="button"
                onClick={() => {
                  setSelectedMealSlot(isSelected ? 'all' : item.slot);
                  setPage(1);
                }}
                className={`p-3 rounded-xl border text-left transition-all ${
                  item.slot === 'mess' ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  isSelected
                    ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-500 shadow-sm'
                    : 'bg-stone-50/60 dark:bg-[#1C1F26] border-stone-200/80 dark:border-stone-800 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-stone-900 dark:text-white">
                    {item.label}
                  </span>
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                    {item.percentageOfFood}%
                  </span>
                </div>
                <p className="mt-1 text-base font-bold text-stone-900 dark:text-white tabular-nums">
                  {formatCurrency(item.amountPaise)}
                </p>
                <p className="text-[11px] text-stone-400">
                  {item.transactionCount} {item.transactionCount === 1 ? 'meal' : 'meals'} • {item.sublabel}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filters & Expense History Table */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 shadow-subtle overflow-hidden">
        {/* Filter Bar */}
        <div className="p-4 sm:p-5 border-b border-stone-200/80 dark:border-stone-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by title, category, note, or payment…"
                aria-label="Search expenses"
                className="w-full pl-9 pr-8 py-2 rounded-xl text-base sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by category"
                value={selectedCategoryId}
                onChange={(e) => {
                  setSelectedCategoryId(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by food meal time"
                value={selectedMealSlot}
                onChange={(e) => {
                  setSelectedMealSlot(e.target.value as 'all' | MealSlot);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              >
                <option value="all">All Meal Times</option>
                {MEAL_SLOTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    Food: {s.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by payment method"
                value={selectedPaymentMethod}
                onChange={(e) => {
                  setSelectedPaymentMethod(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              >
                <option value="all">All Payment Modes</option>
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>

              <input
                type="date"
                aria-label="Start date filter"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              />
              <span className="text-xs text-stone-400">to</span>
              <input
                type="date"
                aria-label="End date filter"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              />

              <button
                type="button"
                onClick={handleExportCSV}
                disabled={filteredExpenses.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200/80 disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-stone-500">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5" />
              <span>
                Showing <strong>{filteredExpenses.length}</strong> expense(s)
              </span>
              {(search ||
                selectedCategoryId !== 'all' ||
                selectedMealSlot !== 'all' ||
                selectedPaymentMethod !== 'all' ||
                startDate ||
                endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategoryId('all');
                    setSelectedMealSlot('all');
                    setSelectedPaymentMethod('all');
                    setStartDate('');
                    setEndDate('');
                    setPage(1);
                  }}
                  className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span>Sort by:</span>
              <select
                aria-label="Sort expenses by"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | 'transactionDate'
                      | 'amountPaise'
                      | 'title'
                      | 'createdAt'
                  )
                }
                className="px-2 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium"
              >
                <option value="transactionDate">Expense Date</option>
                <option value="amountPaise">Amount</option>
                <option value="title">Title</option>
                <option value="createdAt">Created Timestamp</option>
              </select>
              <button
                type="button"
                onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium"
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>{sortOrder === 'asc' ? 'Asc' : 'Desc'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Expense Table / List */}
        {paginatedExpenses.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
              No matching expenses found
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Record a new expense using the quick bar above or click Add Expense.
            </p>
            <button
              type="button"
              onClick={() => openAddExpense()}
              className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold bg-stone-900 text-white dark:bg-emerald-600"
            >
              + Add Expense
            </button>
          </div>
        ) : (
          <>
            {/* Mobile View: Stacked Expense Touch Cards */}
            <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800/80">
              {paginatedExpenses.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 flex items-start justify-between gap-3 active:bg-stone-50/80 dark:active:bg-[#1A1D24] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <CategoryIcon
                      name={tx.categoryIcon || 'Layers'}
                      color={tx.categoryColor || '#64748B'}
                      withBadge
                      badgeSize="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {tx.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        <span className="font-medium text-stone-700 dark:text-stone-300">
                          {tx.categoryName || 'Uncategorized'}
                        </span>
                        {tx.mealSlot && (
                          <>
                            <span>•</span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                              {MEAL_SLOT_LABELS[tx.mealSlot] || tx.mealSlot}
                            </span>
                          </>
                        )}
                        {tx.placeName && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                              {isFoodCategory(categories.find((c) => c.id === tx.categoryId)) ? (
                                <UtensilsCrossed className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                              ) : isMovieCategory(categories.find((c) => c.id === tx.categoryId)) ? (
                                <Film className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />
                              ) : (
                                <MapPin className="w-2.5 h-2.5 text-stone-500" />
                              )}
                              <span>{tx.placeName}</span>
                            </span>
                          </>
                        )}
                        <span>•</span>
                        <span>{formatDate(tx.transactionDate)}</span>
                        {tx.paymentMethod && (
                          <>
                            <span>•</span>
                            <span>{tx.paymentMethod}</span>
                          </>
                        )}
                      </div>
                      {tx.notes && (
                        <p className="text-xs text-stone-400 dark:text-stone-500 mt-1 line-clamp-1 italic">
                          "{tx.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className="text-sm font-bold tabular-nums text-stone-900 dark:text-white whitespace-nowrap">
                      -{formatCurrency(tx.amountPaise)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditExpense(tx)}
                        aria-label={`Edit ${tx.title}`}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 active:bg-stone-200 dark:active:bg-stone-700 transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTx(tx)}
                        aria-label={`Delete ${tx.title}`}
                        className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 active:bg-rose-50 dark:active:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop View: Full Data Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200/80 dark:border-stone-800 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 bg-stone-50/60 dark:bg-[#181B22]">
                    <th className="py-3 px-4">Spend For / Title</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Expense Date</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80 text-sm">
                  {paginatedExpenses.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-stone-50/80 dark:hover:bg-stone-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-stone-900 dark:text-stone-100">
                          {tx.title}
                        </p>
                        {tx.notes && (
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                            {tx.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-2">
                            <CategoryIcon
                              name={tx.categoryIcon || 'Layers'}
                              color={tx.categoryColor || '#64748B'}
                              withBadge
                              badgeSize="sm"
                            />
                            <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                              {tx.categoryName || 'Uncategorized'}
                            </span>
                          </span>
                          {tx.mealSlot && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60">
                              {MEAL_SLOT_LABELS[tx.mealSlot] || tx.mealSlot}
                            </span>
                          )}
                          {tx.placeName && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200/70 dark:border-stone-700">
                              {isFoodCategory(categories.find((c) => c.id === tx.categoryId)) ? (
                                <UtensilsCrossed className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                              ) : isMovieCategory(categories.find((c) => c.id === tx.categoryId)) ? (
                                <Film className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" />
                              ) : (
                                <MapPin className="w-2.5 h-2.5 text-stone-500" />
                              )}
                              <span>{tx.placeName}</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-stone-600 dark:text-stone-300 whitespace-nowrap">
                        <div>{formatDate(tx.transactionDate)}</div>
                        <div
                          className="text-[10px] text-stone-400"
                          title={`Recorded in DB at ${tx.createdAt}`}
                        >
                          Logged {new Date(tx.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-stone-600 dark:text-stone-400 whitespace-nowrap">
                        {tx.paymentMethod ? (
                          <span className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium">
                            {tx.paymentMethod}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums text-stone-900 dark:text-white whitespace-nowrap">
                        -{formatCurrency(tx.amountPaise)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditExpense(tx)}
                            aria-label={`Edit ${tx.title}`}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            aria-label={`Delete ${tx.title}`}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-stone-200/80 dark:border-stone-800 flex items-center justify-between text-xs text-stone-500">
            <span>
              Page <strong>{page}</strong> of <strong>{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 font-medium disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 font-medium disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete Expense?"
        description={
          deletingTx
            ? `Delete "${deletingTx.title}" (${formatCurrency(deletingTx.amountPaise)})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Expense"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
};

