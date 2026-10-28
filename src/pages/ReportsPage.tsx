import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Clock,
  Download,
  FileSpreadsheet,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { DateRangeBar } from '../components/ui/DateRangeBar';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import {
  buildTimeSeries,
  calculateCategoryBreakdown,
  calculateFoodMealBreakdown,
  calculatePeriodSummaryMetrics,
  categorySummaryToCSV,
  diffDaysInclusive,
  filterAndSortTransactions,
  Granularity,
  transactionsToCSV,
} from '../lib/analytics';
import { getTodayLocalISO } from '../lib/money';

const GRANULARITIES: { id: Granularity; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'yearly', label: 'Yearly' },
];

export const ReportsPage: React.FC = () => {
  const {
    user,
    categories,
    transactions,
    dateRange,
    formatCurrency,
    formatDate,
    navigateToFilteredTransactions,
  } = useFinance();

  const [granularity, setGranularity] = useState<Granularity>('monthly');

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
      buildTimeSeries(
        transactions,
        { startDate: dateRange.startDate, endDate: dateRange.endDate },
        granularity
      ),
    [transactions, dateRange.startDate, dateRange.endDate, granularity]
  );

  const monthlyComparisonSeries = useMemo(
    () =>
      buildTimeSeries(
        transactions,
        { startDate: '2000-01-01', endDate: '2099-12-31' },
        'monthly'
      ).slice(-6),
    [transactions]
  );

  const categoryBreakdown = useMemo(
    () =>
      calculateCategoryBreakdown(transactions, categories, {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
    [transactions, categories, dateRange.startDate, dateRange.endDate]
  );

  const foodMealBreakdown = useMemo(
    () =>
      calculateFoodMealBreakdown(transactions, categories, {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      }),
    [transactions, categories, dateRange.startDate, dateRange.endDate]
  );

  const periodExpenses = useMemo(
    () =>
      filterAndSortTransactions(transactions, {
        type: 'expense',
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        sortBy: 'amountPaise',
        sortOrder: 'desc',
      }),
    [transactions, dateRange.startDate, dateRange.endDate]
  );

  const periodAllTransactions = useMemo(
    () =>
      filterAndSortTransactions(transactions, {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        sortBy: 'transactionDate',
        sortOrder: 'desc',
      }),
    [transactions, dateRange.startDate, dateRange.endDate]
  );

  const largestExpenses = useMemo(() => periodExpenses.slice(0, 5), [periodExpenses]);

  const mostUsedCategories = useMemo(
    () =>
      [...categoryBreakdown]
        .sort((a, b) => b.transactionCount - a.transactionCount)
        .slice(0, 5),
    [categoryBreakdown]
  );

  const activeDaysSpan = useMemo(() => {
    if (dateRange.preset === 'all_time') {
      if (periodAllTransactions.length === 0) return 1;
      const dates = periodAllTransactions.map((t) => t.transactionDate).sort();
      return diffDaysInclusive(dates[0], dates[dates.length - 1]);
    }
    return diffDaysInclusive(dateRange.startDate, dateRange.endDate);
  }, [dateRange, periodAllTransactions]);

  const avgDailyExpensePaise = Math.round(summary.totalExpensePaise / activeDaysSpan);

  const handleExportTransactionsCSV = () => {
    const csv = transactionsToCSV(periodAllTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerly-report-transactions-${getTodayLocalISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCategoryReportCSV = () => {
    const csv = categorySummaryToCSV(categoryBreakdown, dateRange.label);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledgerly-category-summary-${getTodayLocalISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls: Date Range + Granularity + Export */}
      <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 sm:p-5 shadow-subtle space-y-4">
        <DateRangeBar />

        <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              Time Bucket:
            </span>
            <div className="inline-flex p-1 rounded-xl bg-stone-100 dark:bg-stone-900">
              {GRANULARITIES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGranularity(g.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                    granularity === g.id
                      ? 'bg-white dark:bg-[#242933] text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-300'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportTransactionsCSV}
              disabled={periodAllTransactions.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200/80 disabled:opacity-40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Transactions CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportCategoryReportCSV}
              disabled={categoryBreakdown.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition-colors shadow-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Category Report CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Period Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Period Income
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrency(summary.totalIncomePaise)}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            {summary.incomeCount} income credit(s)
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Period Expenses
          </p>
          <p className="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatCurrency(summary.totalExpensePaise)}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            {summary.expenseCount} expense transaction(s)
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Net Cash Flow & Savings Rate
          </p>
          <p
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              summary.netCashFlowPaise >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(summary.netCashFlowPaise, { showSign: true })}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            {summary.savingsRatePercent !== null
              ? `${summary.savingsRatePercent}% of period income retained`
              : 'No income denominator in period'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-4 shadow-subtle">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Daily Burn Rate
          </p>
          <p className="mt-1.5 text-2xl font-bold text-stone-900 dark:text-white tabular-nums">
            {formatCurrency(avgDailyExpensePaise)}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            Averaged over {activeDaysSpan} {activeDaysSpan === 1 ? 'day' : 'days'}
          </p>
        </div>
      </div>

      {/* Income vs Expense & Net Cash Flow Composed Chart */}
      <section
        aria-label="Income, Expenses, and Net Cash Flow Trend"
        className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 sm:p-6 shadow-subtle"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>Income vs. Expenses & Net Cash-Flow Trend ({granularity})</span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Click any period bar to open its underlying transactions
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" /> Income
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Expenses
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-indigo-500" /> Net Cash Flow
            </span>
          </div>
        </div>

        {periodAllTransactions.length === 0 ? (
          <div className="h-[280px] flex flex-col items-center justify-center text-center border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
            <BarChart3 className="w-8 h-8 text-stone-300 dark:text-stone-600 mb-2" />
            <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
              No transaction data for {dateRange.label}
            </p>
          </div>
        ) : (
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={timeSeries}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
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
                  tickFormatter={(val) => formatCurrency(Number(val), { compact: true })}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const pt = payload[0].payload;
                    return (
                      <div className="rounded-xl bg-white dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 p-3 shadow-elevated text-xs space-y-1.5">
                        <p className="font-bold text-stone-900 dark:text-white">
                          {pt.label}
                        </p>
                        <div className="flex justify-between gap-4">
                          <span className="text-emerald-600">Income:</span>
                          <span className="font-semibold tabular-nums">
                            {formatCurrency(pt.incomePaise)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-rose-600">Expenses:</span>
                          <span className="font-semibold tabular-nums">
                            {formatCurrency(pt.expensePaise)}
                          </span>
                        </div>
                        <div className="pt-1 border-t border-stone-100 dark:border-stone-800 flex justify-between gap-4">
                          <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                            Net Cash Flow:
                          </span>
                          <span className="font-bold tabular-nums">
                            {formatCurrency(pt.netPaise, { showSign: true })}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="incomePaise"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="expensePaise"
                  fill="#E11D48"
                  radius={[4, 4, 0, 0]}
                  className="cursor-pointer"
                />
                <Line
                  type="monotone"
                  dataKey="netPaise"
                  stroke="#6366F1"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#6366F1' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Category Donut + Horizontal Bar Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Donut Chart */}
        <section
          aria-label="Category Spending Donut Chart"
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 sm:p-6 shadow-subtle flex flex-col"
        >
          <h2 className="text-base font-bold text-stone-900 dark:text-white">
            Category Distribution
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 mb-4">
            Proportional share of total expenses
          </p>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 min-h-[240px] flex items-center justify-center text-xs text-stone-400 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
              No expense distribution available
            </div>
          ) : (
            <div className="h-[260px] w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="amountPaise"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={95}
                    paddingAngle={2}
                    onClick={(entry) => {
                      if (entry?.categoryId) {
                        navigateToFilteredTransactions({
                          type: 'expense',
                          categoryId: entry.categoryId,
                          startDate: dateRange.startDate,
                          endDate: dateRange.endDate,
                        });
                      }
                    }}
                  >
                    {categoryBreakdown.map((item) => (
                      <Cell
                        key={item.categoryId}
                        fill={item.color}
                        className="cursor-pointer outline-none"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const item = payload[0].payload;
                      return (
                        <div className="rounded-xl bg-white dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 p-3 shadow-elevated text-xs">
                          <p className="font-bold text-stone-900 dark:text-white">
                            {item.name}
                          </p>
                          <p className="mt-0.5 font-semibold tabular-nums">
                            {formatCurrency(item.amountPaise)} ({item.percentageOfTotal}%)
                          </p>
                          <p className="text-[11px] text-stone-400">
                            {item.transactionCount} transaction(s)
                          </p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Category Ranking Table */}
        <section
          aria-label="Category Breakdown Table"
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 sm:p-6 shadow-subtle"
        >
          <h2 className="text-base font-bold text-stone-900 dark:text-white">
            Category Spending Breakdown
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 mb-4">
            Click any row to inspect individual expenses
          </p>

          {categoryBreakdown.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-xs text-stone-400 border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
              No category spending in selected range
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[270px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-500 uppercase tracking-wider">
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Count</th>
                    <th className="py-2.5 px-3 text-right">Share</th>
                    <th className="py-2.5 pl-3 text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70">
                  {categoryBreakdown.map((item) => (
                    <tr
                      key={item.categoryId}
                      onClick={() =>
                        navigateToFilteredTransactions({
                          type: 'expense',
                          categoryId: item.categoryId,
                          startDate: dateRange.startDate,
                          endDate: dateRange.endDate,
                        })
                      }
                      className="hover:bg-stone-50 dark:hover:bg-stone-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <CategoryIcon
                            name={item.icon}
                            color={item.color}
                            withBadge
                            badgeSize="sm"
                          />
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            {item.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right text-stone-500 tabular-nums">
                        {item.transactionCount}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-stone-600 dark:text-stone-300 tabular-nums">
                        {item.percentageOfTotal}%
                      </td>
                      <td className="py-2.5 pl-3 text-right font-bold text-stone-900 dark:text-white tabular-nums">
                        {formatCurrency(item.amountPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Food Spending Breakdown by Meal Time (Morning / Noon / Evening / Night) */}
      <section
        aria-label="Food Spending by Time of Day"
        className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 sm:p-6 shadow-subtle"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <div>
              <h2 className="text-base font-bold text-stone-900 dark:text-white">
                Food Expense Analysis (Morning, Noon, Evening, Night, Mess)
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Click any meal slot to inspect matching food transactions
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Period Food Total:{' '}
            <strong className="text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(foodMealBreakdown.totalFoodPaise)}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {foodMealBreakdown.items.map((item) => (
            <button
              key={item.slot}
              type="button"
              onClick={() =>
                navigateToFilteredTransactions({
                  type: 'expense',
                  mealSlot: item.slot,
                  startDate: dateRange.startDate,
                  endDate: dateRange.endDate,
                })
              }
              className="p-4 rounded-xl bg-stone-50/70 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800 hover:border-amber-400 text-left transition-all"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-stone-900 dark:text-white">
                  {item.label}
                </span>
                <span
                  className="px-2 py-0.5 rounded-md font-bold tabular-nums text-[11px]"
                  style={{
                    backgroundColor: `${item.color}18`,
                    color: item.color,
                  }}
                >
                  {item.percentageOfFood}%
                </span>
              </div>
              <p className="mt-2 text-lg font-bold text-stone-900 dark:text-white tabular-nums">
                {formatCurrency(item.amountPaise)}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-400">
                {item.transactionCount} {item.transactionCount === 1 ? 'entry' : 'entries'} • {item.sublabel}
              </p>
              <div className="mt-2.5 w-full h-1.5 rounded-full bg-stone-200/70 dark:bg-stone-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, item.percentageOfFood)}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Largest Individual Expenses & Most-Used Categories + Month-over-Month */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Largest Individual Expenses */}
        <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle">
          <div className="flex items-center gap-2 mb-3">
            <Flame className="w-4 h-4 text-rose-500" />
            <h2 className="text-sm font-bold text-stone-900 dark:text-white">
              Largest Expenses
            </h2>
          </div>
          {largestExpenses.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">
              No expenses in selected range
            </p>
          ) : (
            <div className="space-y-3">
              {largestExpenses.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CategoryIcon
                      name={tx.categoryIcon || 'Layers'}
                      color={tx.categoryColor || '#64748B'}
                      withBadge
                      badgeSize="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {tx.title}
                      </p>
                      <p className="text-[11px] text-stone-400">
                        {formatDate(tx.transactionDate)}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                    {formatCurrency(tx.amountPaise)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Most-Used Categories */}
        <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle">
          <div className="flex items-center gap-2 mb-3">
            <Award className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-bold text-stone-900 dark:text-white">
              Most-Used Categories
            </h2>
          </div>
          {mostUsedCategories.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">
              No category frequency data
            </p>
          ) : (
            <div className="space-y-3">
              {mostUsedCategories.map((cat) => (
                <div
                  key={cat.categoryId}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CategoryIcon
                      name={cat.icon}
                      color={cat.color}
                      withBadge
                      badgeSize="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {cat.name}
                      </p>
                      <p className="text-[11px] text-stone-400 tabular-nums">
                        {formatCurrency(cat.amountPaise)} total
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-stone-100 dark:bg-stone-800 font-bold text-stone-800 dark:text-stone-200 tabular-nums shrink-0">
                    {cat.transactionCount}x
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Month-over-Month Comparison Summary */}
        <section className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle">
          <h2 className="text-sm font-bold text-stone-900 dark:text-white mb-3">
            Month-over-Month (MoM) Summary
          </h2>
          {monthlyComparisonSeries.length === 0 ? (
            <p className="text-xs text-stone-400 py-8 text-center">
              No monthly summaries yet
            </p>
          ) : (
            <div className="space-y-2.5">
              {monthlyComparisonSeries.map((m) => (
                <div
                  key={m.bucketKey}
                  className="p-2.5 rounded-xl bg-stone-50/70 dark:bg-[#1C1F26] border border-stone-200/60 dark:border-stone-800 flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                    {m.label}
                  </span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{formatCurrency(m.incomePaise, { compact: true })}
                    </span>
                    <span className="text-rose-600 dark:text-rose-400">
                      -{formatCurrency(m.expensePaise, { compact: true })}
                    </span>
                    <span className="font-bold text-stone-900 dark:text-white">
                      {formatCurrency(m.netPaise, { compact: true, showSign: true })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

