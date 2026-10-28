import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpDown,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { filterAndSortTransactions, transactionsToCSV } from '../lib/analytics';
import { getTodayLocalISO } from '../lib/money';
import { INCOME_SOURCES } from '../lib/constants';
import { Transaction } from '../types/finance';

export const IncomePage: React.FC = () => {
  const {
    user,
    transactions,
    formatCurrency,
    formatDate,
    openAddIncome,
    openEditIncome,
    deleteTransaction,
  } = useFinance();

  const [search, setSearch] = useState('');
  const [selectedSource, setSelectedSource] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<
    'transactionDate' | 'amountPaise' | 'title' | 'createdAt'
  >('transactionDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const allIncomeTransactions = useMemo(
    () => transactions.filter((t) => t.type === 'income'),
    [transactions]
  );

  const uniqueSources = useMemo(() => {
    const base =
      user?.incomeSources && user.incomeSources.length > 0
        ? user.incomeSources
        : INCOME_SOURCES;
    const set = new Set<string>(base);
    for (const tx of allIncomeTransactions) {
      if (tx.incomeSource) set.add(tx.incomeSource);
    }
    return Array.from(set);
  }, [allIncomeTransactions, user?.incomeSources]);

  const filteredIncome = useMemo(
    () =>
      filterAndSortTransactions(transactions, {
        type: 'income',
        search,
        incomeSource: selectedSource,
        startDate,
        endDate,
        sortBy,
        sortOrder,
      }),
    [transactions, search, selectedSource, startDate, endDate, sortBy, sortOrder]
  );

  const sourceBreakdown = useMemo(() => {
    const map = new Map<string, { amountPaise: number; count: number }>();
    let grandTotal = 0;
    for (const tx of filteredIncome) {
      const src = tx.incomeSource || 'Other';
      const cur = map.get(src) || { amountPaise: 0, count: 0 };
      cur.amountPaise += tx.amountPaise;
      cur.count += 1;
      map.set(src, cur);
      grandTotal += tx.amountPaise;
    }
    return {
      grandTotal,
      items: Array.from(map.entries())
        .map(([source, stat]) => ({
          source,
          amountPaise: stat.amountPaise,
          count: stat.count,
          share:
            grandTotal > 0 ? Math.round((stat.amountPaise / grandTotal) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.amountPaise - a.amountPaise),
    };
  }, [filteredIncome]);

  const handleExportCSV = () => {
    const csv = transactionsToCSV(filteredIncome);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerly-income-${getTodayLocalISO()}.csv`;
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
      {/* Top Action & Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Filtered Income Total
            </span>
            <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              +{formatCurrency(sourceBreakdown.grandTotal)}
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {filteredIncome.length} income{' '}
              {filteredIncome.length === 1 ? 'record' : 'records'} across{' '}
              {sourceBreakdown.items.length}{' '}
              {sourceBreakdown.items.length === 1 ? 'source' : 'sources'}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between">
            <button
              type="button"
              onClick={() => openAddIncome()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Record Income</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredIncome.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Income Sources Breakdown */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle">
          <h2 className="text-sm font-bold text-stone-900 dark:text-white mb-3">
            Income by Source
          </h2>
          {sourceBreakdown.items.length === 0 ? (
            <div className="h-28 flex items-center justify-center text-xs text-stone-400 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
              No income sources recorded yet
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sourceBreakdown.items.slice(0, 4).map((item) => (
                <button
                  key={item.source}
                  type="button"
                  onClick={() =>
                    setSelectedSource(
                      selectedSource === item.source ? 'all' : item.source
                    )
                  }
                  className={`p-3 rounded-xl border text-left transition-all ${
                    selectedSource === item.source
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-400'
                      : 'bg-stone-50/60 dark:bg-[#1C1F26] border-stone-200/80 dark:border-stone-800 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {item.source}
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold tabular-nums">
                      {item.share}%
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                    {formatCurrency(item.amountPaise)}
                  </p>
                  <p className="text-[11px] text-stone-400">
                    {item.count} {item.count === 1 ? 'credit' : 'credits'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Income History Table */}
      <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 shadow-subtle overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-stone-200/80 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search income source, description, or notes…"
              aria-label="Search income"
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
              aria-label="Filter by income source"
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
            >
              <option value="all">All Sources</option>
              {uniqueSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
            />
            <span className="text-xs text-stone-400">to</span>
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
            />

            <select
              aria-label="Sort income by"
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
              className="px-2.5 py-2 rounded-xl text-xs bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200"
            >
              <option value="transactionDate">Income Date</option>
              <option value="amountPaise">Amount</option>
              <option value="title">Description</option>
              <option value="createdAt">Created Timestamp</option>
            </select>

            <button
              type="button"
              onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{sortOrder === 'asc' ? 'Asc' : 'Desc'}</span>
            </button>
          </div>
        </div>

        {filteredIncome.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
              No income entries found
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Record salary, freelance payouts, business revenue, or refunds.
            </p>
            <button
              type="button"
              onClick={() => openAddIncome()}
              className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white"
            >
              + Record Income
            </button>
          </div>
        ) : (
          <>
            {/* Mobile View: Stacked Income Touch Cards */}
            <div className="md:hidden divide-y divide-stone-100 dark:divide-stone-800/80">
              {filteredIncome.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 flex items-start justify-between gap-3 active:bg-stone-50/80 dark:active:bg-[#1A1D24] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
                      <ArrowDownLeft className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {tx.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          {tx.incomeSource || 'Income'}
                        </span>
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
                    <span className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      +{formatCurrency(tx.amountPaise)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditIncome(tx)}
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
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Income Date</th>
                    <th className="py-3 px-4">Deposit Mode</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80 text-sm">
                  {filteredIncome.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-stone-50/80 dark:hover:bg-stone-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 flex items-center justify-center shrink-0">
                            <ArrowDownLeft className="w-4 h-4" />
                          </span>
                          <div>
                            <p className="font-semibold text-stone-900 dark:text-stone-100">
                              {tx.title}
                            </p>
                            {tx.notes && (
                              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                                {tx.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                          {tx.incomeSource || 'Income'}
                        </span>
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
                        {tx.paymentMethod || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        +{formatCurrency(tx.amountPaise)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditIncome(tx)}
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
      </section>

      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete Income Record?"
        description={
          deletingTx
            ? `Delete "${deletingTx.title}" (+${formatCurrency(deletingTx.amountPaise)})?`
            : ''
        }
        confirmLabel="Delete Income"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
};

