import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpDown,
  Download,
  Edit3,
  Film,
  Filter,
  MapPin,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { filterAndSortTransactions, transactionsToCSV } from '../lib/analytics';
import { getTodayLocalISO } from '../lib/money';
import {
  MEAL_SLOTS,
  MEAL_SLOT_LABELS,
  PAYMENT_METHODS,
  isFoodCategory,
  isMovieCategory,
} from '../lib/constants';
import { MealSlot, Transaction } from '../types/finance';

export const TransactionsPage: React.FC = () => {
  const {
    categories,
    transactions,
    transactionFilters,
    setTransactionFilters,
    resetTransactionFilters,
    formatCurrency,
    formatDate,
    openAddExpense,
    openEditExpense,
    openAddIncome,
    openEditIncome,
    deleteTransaction,
  } = useFinance();

  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredTransactions = useMemo(
    () => filterAndSortTransactions(transactions, transactionFilters),
    [transactions, transactionFilters]
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'income') income += tx.amountPaise;
      else expense += tx.amountPaise;
    }
    return {
      incomePaise: income,
      expensePaise: expense,
      netPaise: income - expense,
    };
  }, [filteredTransactions]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize));
  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, page]);

  const hasActiveFilters = Boolean(
    transactionFilters.search ||
      transactionFilters.type !== 'all' ||
      transactionFilters.categoryId !== 'all' ||
      transactionFilters.mealSlot !== 'all' ||
      transactionFilters.paymentMethod !== 'all' ||
      transactionFilters.startDate ||
      transactionFilters.endDate
  );

  const handleExportCSV = () => {
    const csv = transactionsToCSV(filteredTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerly-transactions-${getTodayLocalISO()}.csv`;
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

  return (
    <div className="space-y-6">
      {/* Filtered Ledger Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Filtered Income
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            +{formatCurrency(summary.incomePaise)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Filtered Expenses
          </p>
          <p className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            -{formatCurrency(summary.expensePaise)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Net Filtered Cash Flow
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              summary.netPaise >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(summary.netPaise, { showSign: true })}
          </p>
        </div>
      </div>

      {/* Main Ledger Card */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 shadow-subtle overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-stone-200/80 dark:border-stone-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Type Segmented Control */}
            <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-stone-900">
              {(['all', 'expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTransactionFilters((prev) => ({ ...prev, type: t }));
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                    transactionFilters.type === t
                      ? 'bg-white dark:bg-[#1C1F26] text-stone-900 dark:text-stone-100 shadow-sm'
                      : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-300'
                  }`}
                >
                  {t === 'all' ? 'All Entries' : `${t}s`}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={transactionFilters.search}
                onChange={(e) => {
                  setTransactionFilters((prev) => ({ ...prev, search: e.target.value }));
                  setPage(1);
                }}
                placeholder="Search title, category, source, note…"
                aria-label="Search transactions"
                className="w-full pl-9 pr-8 py-2 rounded-xl text-base sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
              {transactionFilters.search && (
                <button
                  type="button"
                  onClick={() =>
                    setTransactionFilters((prev) => ({ ...prev, search: '' }))
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Category, Payment, Date & Export */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by category"
                value={transactionFilters.categoryId}
                onChange={(e) => {
                  setTransactionFilters((prev) => ({
                    ...prev,
                    categoryId: e.target.value,
                  }));
                  setPage(1);
                }}
                className="px-3 py-2 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by food meal time"
                value={transactionFilters.mealSlot}
                onChange={(e) => {
                  setTransactionFilters((prev) => ({
                    ...prev,
                    mealSlot: e.target.value as 'all' | MealSlot,
                  }));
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
                value={transactionFilters.paymentMethod}
                onChange={(e) => {
                  setTransactionFilters((prev) => ({
                    ...prev,
                    paymentMethod: e.target.value,
                  }));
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
                aria-label="Start date"
                value={transactionFilters.startDate}
                onChange={(e) => {
                  setTransactionFilters((prev) => ({
                    ...prev,
                    startDate: e.target.value,
                  }));
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              />
              <span className="text-xs text-stone-400">to</span>
              <input
                type="date"
                aria-label="End date"
                value={transactionFilters.endDate}
                onChange={(e) => {
                  setTransactionFilters((prev) => ({ ...prev, endDate: e.target.value }));
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
              />

              <button
                type="button"
                onClick={handleExportCSV}
                disabled={filteredTransactions.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200/80 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Active Filters & Sort Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-stone-500">
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="w-3.5 h-3.5" />
              <span>
                Showing <strong>{filteredTransactions.length}</strong> of{' '}
                {transactions.length} total records
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    resetTransactionFilters();
                    setPage(1);
                  }}
                  className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-semibold hover:underline"
                >
                  Reset all filters
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span>Sort:</span>
              <select
                aria-label="Sort transactions by"
                value={transactionFilters.sortBy}
                onChange={(e) =>
                  setTransactionFilters((prev) => ({
                    ...prev,
                    sortBy: e.target.value as
                      | 'transactionDate'
                      | 'amountPaise'
                      | 'title'
                      | 'createdAt',
                  }))
                }
                className="px-2 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium"
              >
                <option value="transactionDate">Transaction Date</option>
                <option value="amountPaise">Amount</option>
                <option value="title">Title</option>
                <option value="createdAt">Created Timestamp</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setTransactionFilters((prev) => ({
                    ...prev,
                    sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium"
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>{transactionFilters.sortOrder === 'asc' ? 'Asc' : 'Desc'}</span>
              </button>
            </div>
          </div>
        </div>

        {paginated.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
              No transactions match your current filters
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetTransactionFilters}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                >
                  Clear Filters
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openAddExpense()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-900 text-white dark:bg-emerald-600"
                  >
                    + Add Expense
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddIncome()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                  >
                    + Add Income
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Mobile View: Stacked Transaction Touch Cards */}
            <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800/80">
              {paginated.map((tx) => {
                const isExpense = tx.type === 'expense';
                return (
                  <div
                    key={tx.id}
                    className="p-3.5 flex items-start justify-between gap-3 active:bg-stone-50/80 dark:active:bg-[#1A1D24] transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {isExpense ? (
                        <CategoryIcon
                          name={tx.categoryIcon || 'Layers'}
                          color={tx.categoryColor || '#64748B'}
                          withBadge
                          badgeSize="md"
                        />
                      ) : (
                        <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
                          <ArrowDownLeft className="w-4 h-4" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {tx.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                          <span className="font-medium text-stone-700 dark:text-stone-300">
                            {isExpense ? tx.categoryName || 'Uncategorized' : tx.incomeSource || 'Income'}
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
                      <span
                        className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                          isExpense
                            ? 'text-stone-900 dark:text-white'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatCurrency(tx.amountPaise)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => (isExpense ? openEditExpense(tx) : openEditIncome(tx))}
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
                );
              })}
            </div>

            {/* Desktop View: Full Data Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200/80 dark:border-stone-800 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 bg-stone-50/60 dark:bg-[#181B22]">
                    <th className="py-3 px-4">Transaction</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Category / Source</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80 text-sm">
                  {paginated.map((tx) => {
                    const isExpense = tx.type === 'expense';
                    return (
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
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase ${
                              isExpense
                                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {isExpense ? (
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
                          ) : (
                            <span className="inline-flex items-center gap-2">
                              <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                <ArrowDownLeft className="w-3.5 h-3.5" />
                              </span>
                              <span className="text-xs font-medium text-stone-700 dark:text-stone-300">
                                {tx.incomeSource || 'Income'}
                              </span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-stone-600 dark:text-stone-300 whitespace-nowrap">
                          {formatDate(tx.transactionDate)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-stone-600 dark:text-stone-400 whitespace-nowrap">
                          {tx.paymentMethod || '—'}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-right font-bold tabular-nums whitespace-nowrap ${
                            isExpense
                              ? 'text-stone-900 dark:text-white'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isExpense ? '-' : '+'}
                          {formatCurrency(tx.amountPaise)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                isExpense ? openEditExpense(tx) : openEditIncome(tx)
                              }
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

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
        title="Delete Transaction?"
        description={
          deletingTx
            ? `Delete "${deletingTx.title}" (${formatCurrency(deletingTx.amountPaise)})?`
            : ''
        }
        confirmLabel="Delete"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
};

