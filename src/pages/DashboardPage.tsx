import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Edit3,
  Film,
  Landmark,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { DateRangeBar } from '../components/ui/DateRangeBar';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import {
  buildTimeSeries,
  calculateCategoryBreakdown,
  calculatePeriodSummaryMetrics,
  filterAndSortTransactions,
} from '../lib/analytics';
import { paiseToInputString, parseAmountToPaise } from '../lib/money';
import { MEAL_SLOT_LABELS, isFoodCategory, isMovieCategory } from '../lib/constants';
import { Transaction } from '../types/finance';

export const DashboardPage: React.FC = () => {
  const {
    user,
    categories,
    transactions,
    dateRange,
    formatCurrency,
    formatDate,
    openAddExpense,
    openEditExpense,
    openAddIncome,
    openEditIncome,
    deleteTransaction,
    navigateToFilteredTransactions,
    setActivePage,
    updateProfile,
  } = useFinance();

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Quick Opening Balance Editor Modal State
  const [openingBalanceModalOpen, setOpeningBalanceModalOpen] = useState(false);
  const [openingInput, setOpeningInput] = useState('');
  const [openingDateInput, setOpeningDateInput] = useState('');

  const summary = useMemo(
    () =>
      calculatePeriodSummaryMetrics(transactions, dateRange, {
        openingBalancePaise: user?.openingBalancePaise || 0,
        openingBalanceDate: user?.openingBalanceDate || '2026-01-01',
      }),
    [transactions, dateRange, user?.openingBalancePaise, user?.openingBalanceDate]
  );

  const timeSeries = useMemo(
    () =>
      buildTimeSeries(transactions, {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
    [transactions, dateRange.startDate, dateRange.endDate]
  );

  const categoryBreakdown = useMemo(
    () =>
      calculateCategoryBreakdown(transactions, categories, {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
    [transactions, categories, dateRange.startDate, dateRange.endDate]
  );

  const periodTransactions = useMemo(
    () =>
      filterAndSortTransactions(transactions, {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        sortBy: 'transactionDate',
        sortOrder: 'desc',
      }),
    [transactions, dateRange.startDate, dateRange.endDate]
  );

  const recentTransactions = useMemo(
    () => periodTransactions.slice(0, 8),
    [periodTransactions]
  );

  const hasAnyTransactions = transactions.length > 0;
  const hasPeriodActivity = periodTransactions.length > 0;

  const handleOpenBalanceConfig = () => {
    setOpeningInput(paiseToInputString(user?.openingBalancePaise || 0));
    setOpeningDateInput(user?.openingBalanceDate || '2026-01-01');
    setOpeningBalanceModalOpen(true);
  };

  const handleSaveOpeningBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseAmountToPaise(openingInput || '0', {
      allowZero: true,
      allowNegative: false,
    });
    if (parsed === null) return;
    await updateProfile({
      openingBalancePaise: parsed,
      openingBalanceDate: openingDateInput || '2026-01-01',
    });
    setOpeningBalanceModalOpen(false);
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
      {/* Date Range Switcher */}
      <DateRangeBar />

      {/* First-Time Onboarding Card when Workspace has 0 Transactions */}
      {!hasAnyTransactions && (
        <section
          aria-label="Getting Started Onboarding"
          className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/90 dark:border-stone-800 p-6 sm:p-7 shadow-subtle"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Fresh Financial Workspace</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-white">
                Start tracking your daily cash flow in seconds
              </h2>
              <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                Your workspace is backed by a persistent relational database with zero fabricated numbers. Record your first expense or income below, or configure your opening bank balance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openAddExpense()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add First Expense
              </button>
              <button
                type="button"
                onClick={() => openAddIncome()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 transition-colors"
              >
                <ArrowDownLeft className="w-4 h-4" />
                Record Income
              </button>
              <button
                type="button"
                onClick={handleOpenBalanceConfig}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-200 bg-stone-100 hover:bg-stone-200/80 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 transition-colors"
              >
                <Landmark className="w-4 h-4 text-emerald-600" />
                Set Opening Balance
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 4 Summary Metric Cards */}
      <section
        aria-label="Period Summary Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* 1. Total Income */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Total Income
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(summary.totalIncomePaise)}
            </p>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-stone-500 dark:text-stone-400">
                {summary.incomeCount} {summary.incomeCount === 1 ? 'entry' : 'entries'}
              </span>
              {summary.previousPeriod?.incomeChangePercent !== null &&
              summary.previousPeriod?.incomeChangePercent !== undefined ? (
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                    summary.previousPeriod.incomeChangePercent >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {summary.previousPeriod.incomeChangePercent >= 0 ? '+' : ''}
                  {summary.previousPeriod.incomeChangePercent}% vs prev
                </span>
              ) : (
                <span className="text-stone-400 dark:text-stone-500">Period total</span>
              )}
            </div>
          </div>
        </div>

        {/* 2. Total Expenses */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Total Expenses
            </span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(summary.totalExpensePaise)}
            </p>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-stone-500 dark:text-stone-400">
                {summary.expenseCount} {summary.expenseCount === 1 ? 'expense' : 'expenses'}
              </span>
              {summary.previousPeriod?.expenseChangePercent !== null &&
              summary.previousPeriod?.expenseChangePercent !== undefined ? (
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                    summary.previousPeriod.expenseChangePercent <= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {summary.previousPeriod.expenseChangePercent > 0 ? '+' : ''}
                  {summary.previousPeriod.expenseChangePercent}% vs prev
                </span>
              ) : (
                <span className="text-stone-400 dark:text-stone-500">Period outflow</span>
              )}
            </div>
          </div>
        </div>

        {/* 3. Net Cash Flow (Period Income - Period Expenses) */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Net Cash Flow
            </span>
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                summary.netCashFlowPaise >= 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
              }`}
            >
              {summary.netCashFlowPaise >= 0 ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
            </span>
          </div>
          <div className="mt-3">
            <p
              className={`text-2xl font-bold tracking-tight tabular-nums ${
                summary.netCashFlowPaise > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : summary.netCashFlowPaise < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-stone-900 dark:text-white'
              }`}
            >
              {formatCurrency(summary.netCashFlowPaise, { showSign: true })}
            </p>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-stone-500 dark:text-stone-400">Income − Expenses</span>
              {summary.savingsRatePercent !== null ? (
                <span
                  className={`px-1.5 py-0.5 rounded font-semibold tabular-nums ${
                    summary.savingsRatePercent >= 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {summary.savingsRatePercent}% saved
                </span>
              ) : (
                <span className="text-stone-400">No income in period</span>
              )}
            </div>
          </div>
        </div>

        {/* 4. Available Balance (Opening Balance + Cumulative Income - Cumulative Expenses) */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Available Balance
            </span>
            <button
              type="button"
              onClick={handleOpenBalanceConfig}
              title="Configure Opening Balance"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200/80 transition-colors"
            >
              <Landmark className="w-3 h-3 text-emerald-600" />
              <span>Opening</span>
            </button>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(summary.availableBalancePaise)}
            </p>
            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="text-stone-500 dark:text-stone-400 truncate">
                Opening: {formatCurrency(summary.openingBalancePaise, { compact: true })}
              </span>
              <span className="text-stone-400 dark:text-stone-500">Cumulative net</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Charts Row: Income vs Expense Chart + Category Spending Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Income vs Expenses Interactive Chart */}
        <section
          aria-label="Income versus Expense Chart"
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 sm:p-6 shadow-subtle flex flex-col"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Income vs. Expenses
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Click any bar to inspect transactions for that period
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
                Income
              </span>
              <span className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                Expenses
              </span>
            </div>
          </div>

          {!hasPeriodActivity ? (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center p-6 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
              <Wallet className="w-8 h-8 text-stone-300 dark:text-stone-600 mb-2" />
              <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                No cash-flow activity in {dateRange.label.toLowerCase()}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xs">
                Add an expense or income entry, or switch the date range above to view historical bars.
              </p>
            </div>
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={timeSeries}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  onClick={(state) => {
                    if (state && state.activePayload && state.activePayload[0]) {
                      const pt = state.activePayload[0].payload;
                      if (pt?.startDate && pt?.endDate) {
                        navigateToFilteredTransactions({
                          startDate: pt.startDate,
                          endDate: pt.endDate,
                        });
                      }
                    }
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(120, 113, 108, 0.16)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#78716C' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#78716C' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) =>
                      formatCurrency(Number(val), { compact: true })
                    }
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(120, 113, 108, 0.08)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-white dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 p-3 shadow-elevated text-xs space-y-1.5">
                          <p className="font-bold text-stone-900 dark:text-white">
                            {pt.label}
                          </p>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              Income:
                            </span>
                            <span className="font-semibold tabular-nums">
                              {formatCurrency(pt.incomePaise)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-rose-600 dark:text-rose-400 font-medium">
                              Expenses:
                            </span>
                            <span className="font-semibold tabular-nums">
                              {formatCurrency(pt.expensePaise)}
                            </span>
                          </div>
                          <div className="pt-1 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-4">
                            <span className="text-stone-500">Net:</span>
                            <span className="font-bold tabular-nums">
                              {formatCurrency(pt.netPaise, { showSign: true })}
                            </span>
                          </div>
                          <p className="text-[10px] text-stone-400 pt-0.5">
                            Click bar to filter transactions →
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="incomePaise"
                    name="Income"
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                    className="cursor-pointer"
                  />
                  <Bar
                    dataKey="expensePaise"
                    name="Expenses"
                    fill="#E11D48"
                    radius={[4, 4, 0, 0]}
                    className="cursor-pointer"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Top Category Spending Breakdown */}
        <section
          aria-label="Category Spending Breakdown"
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 sm:p-6 shadow-subtle flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Top Spending Categories
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Click any category to drill into its expenses
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('budgets')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Manage
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center p-6 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
              <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                No expenses recorded in this period
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Category shares will appear automatically once you log expenses.
              </p>
              <button
                type="button"
                onClick={() => openAddExpense()}
                className="mt-3 px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-900 text-white dark:bg-emerald-600"
              >
                + Add Expense
              </button>
            </div>
          ) : (
            <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[290px] pr-1">
              {categoryBreakdown.slice(0, 6).map((item) => (
                <button
                  key={item.categoryId}
                  type="button"
                  onClick={() =>
                    navigateToFilteredTransactions({
                      type: 'expense',
                      categoryId: item.categoryId,
                      startDate: dateRange.startDate,
                      endDate: dateRange.endDate,
                    })
                  }
                  className="w-full text-left group p-2 -mx-2 rounded-xl hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CategoryIcon
                        name={item.icon}
                        color={item.color}
                        withBadge
                        badgeSize="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-stone-400">
                          {item.transactionCount}{' '}
                          {item.transactionCount === 1 ? 'tx' : 'txs'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-stone-900 dark:text-white tabular-nums">
                        {formatCurrency(item.amountPaise)}
                      </p>
                      <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400 tabular-nums">
                        {item.percentageOfTotal}%
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 w-full h-1.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(3, item.percentageOfTotal))}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Second Row: Spending Velocity Trend + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cumulative Spending Trend */}
        <section
          aria-label="Spending Trajectory"
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 sm:p-6 shadow-subtle flex flex-col"
        >
          <div className="mb-4">
            <h2 className="text-base font-bold text-stone-900 dark:text-white">
              Cumulative Spending Trend
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Cumulative outflow pace across the selected period
            </p>
          </div>

          {!hasPeriodActivity ? (
            <div className="flex-1 min-h-[220px] flex items-center justify-center text-xs text-stone-400 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
              No spending trajectory for this range
            </div>
          ) : (
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={timeSeries}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="cumExpenseFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E11D48" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#E11D48" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(120, 113, 108, 0.14)"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#78716C' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#78716C' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) =>
                      formatCurrency(Number(val), { compact: true })
                    }
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-white dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 p-3 shadow-elevated text-xs space-y-1">
                          <p className="font-bold text-stone-900 dark:text-white">
                            {pt.label}
                          </p>
                          <p className="text-stone-600 dark:text-stone-300">
                            Period spend:{' '}
                            <strong className="tabular-nums">
                              {formatCurrency(pt.expensePaise)}
                            </strong>
                          </p>
                          <p className="text-rose-600 dark:text-rose-400">
                            Cumulative:{' '}
                            <strong className="tabular-nums">
                              {formatCurrency(pt.cumulativeExpensePaise)}
                            </strong>
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativeExpensePaise"
                    stroke="#E11D48"
                    strokeWidth={2}
                    fill="url(#cumExpenseFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Recent Transactions */}
        <section
          aria-label="Recent Transactions"
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 sm:p-6 shadow-subtle flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Recent Transactions
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Latest entries in {dateRange.label.toLowerCase()}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                navigateToFilteredTransactions({
                  startDate: dateRange.startDate,
                  endDate: dateRange.endDate,
                })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center p-6 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
              <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                No transactions in this date range
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAddExpense()}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-900 text-white dark:bg-emerald-600"
                >
                  + Add Expense
                </button>
                <button
                  type="button"
                  onClick={() => openAddIncome()}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                >
                  + Add Income
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
              {recentTransactions.map((tx) => {
                const isExpense = tx.type === 'expense';
                return (
                  <div
                    key={tx.id}
                    className="py-3 flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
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
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                          {tx.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                          <span>
                            {isExpense
                              ? tx.categoryName || 'Uncategorized'
                              : tx.incomeSource || 'Income'}
                          </span>
                          {tx.mealSlot && (
                            <>
                              <span>•</span>
                              <span className="px-1.5 py-0.2 rounded text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                {MEAL_SLOT_LABELS[tx.mealSlot] || tx.mealSlot}
                              </span>
                            </>
                          )}
                          {tx.placeName && (
                            <>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[11px] font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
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
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          isExpense
                            ? 'text-stone-900 dark:text-stone-100'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isExpense ? '-' : '+'}
                        {formatCurrency(tx.amountPaise)}
                      </span>
                      <div className="flex items-center gap-1 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() =>
                            isExpense ? openEditExpense(tx) : openEditIncome(tx)
                          }
                          aria-label={`Edit ${tx.title}`}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTx(tx)}
                          aria-label={`Delete ${tx.title}`}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Opening Balance Quick Configuration Modal */}
      {openingBalanceModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-950/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="opening-balance-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-800 shadow-elevated p-6">
            <h3
              id="opening-balance-title"
              className="text-base font-bold text-stone-900 dark:text-white"
            >
              Configure Opening Balance
            </h3>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              Your Available Balance equals your Opening Balance plus all cumulative income minus all expenses from the effective date onward. Opening balance is never counted as new period income.
            </p>
            <form onSubmit={handleSaveOpeningBalance} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5">
                  Opening Balance Amount (₹)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold tabular-nums bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5">
                  Effective Date
                </label>
                <input
                  type="date"
                  value={openingDateInput}
                  onChange={(e) => setOpeningDateInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpeningBalanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-900 dark:bg-emerald-600 text-white"
                >
                  Save Opening Balance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete Transaction?"
        description={
          deletingTx
            ? `Are you sure you want to delete "${deletingTx.title}" (${formatCurrency(deletingTx.amountPaise)})? Dashboard totals and analytics will update immediately.`
            : ''
        }
        confirmLabel="Delete Transaction"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
};

