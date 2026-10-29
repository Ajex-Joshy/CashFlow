import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Edit3,
  HelpCircle,
  Layers,
  PiggyBank,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { calculateMonthBudgetSummary, CategoryBudgetMetric } from '../lib/budgeting';
import { paiseToInputString, parseAmountToPaise } from '../lib/money';
import { BUDGET_BUCKETS } from '../lib/constants';
import type { BudgetBucket, Category } from '../types/finance';

function getCurrentMonthISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function shiftMonth(monthIso: string, delta: number): string {
  const [yearStr, monthStr] = monthIso.split('-');
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10) + delta;

  while (month < 1) {
    month += 12;
    year -= 1;
  }
  while (month > 12) {
    month -= 12;
    year += 1;
  }

  return `${year}-${String(month).padStart(2, '0')}`;
}

export const BudgetsPage: React.FC = () => {
  const { categories, transactions, formatCurrency, updateCategory, openAddExpense } =
    useFinance();

  const currentMonthISO = useMemo(() => getCurrentMonthISO(), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthISO);
  const [activeTab, setActiveTab] = useState<'all' | 'needs' | 'wants' | 'savings' | 'overbudget'>(
    'all'
  );

  // Quick Inline Budget Editor Modal State
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [budgetInput, setBudgetInput] = useState<string>('');
  const [bucketInput, setBucketInput] = useState<BudgetBucket>('needs');
  const [isSavingBudget, setIsSavingBudget] = useState<boolean>(false);
  const [budgetModalError, setBudgetModalError] = useState<string | null>(null);

  // Calculate full budget & pacing summary for the selected month
  const summary = useMemo(
    () => calculateMonthBudgetSummary(selectedMonth, categories, transactions),
    [selectedMonth, categories, transactions]
  );

  const filteredCategories = useMemo(() => {
    return summary.categoryMetrics.filter((item) => {
      if (activeTab === 'all') return true;
      if (activeTab === 'overbudget') return item.status === 'overbudget';
      return item.bucket === activeTab;
    });
  }, [summary.categoryMetrics, activeTab]);

  const handleOpenBudgetEdit = (cat: Category) => {
    setEditingCategory(cat);
    setBudgetInput(cat.monthlyBudgetPaise ? paiseToInputString(cat.monthlyBudgetPaise) : '');
    setBucketInput(cat.budgetBucket || 'needs');
    setBudgetModalError(null);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    setBudgetModalError(null);

    let parsedPaise: number | null = null;
    if (budgetInput.trim()) {
      parsedPaise = parseAmountToPaise(budgetInput);
      if (parsedPaise === null || parsedPaise < 0) {
        setBudgetModalError('Please enter a valid amount (₹0 or more)');
        return;
      }
    }

    setIsSavingBudget(true);
    const res = await updateCategory(editingCategory.id, {
      monthlyBudgetPaise: parsedPaise,
      budgetBucket: bucketInput,
    });
    setIsSavingBudget(false);

    if (!res.ok) {
      setBudgetModalError(res.error || 'Failed to update category budget');
      return;
    }
    setEditingCategory(null);
  };

  // Expected percentage of month elapsed (e.g. Day 15 of 30 = 50%)
  const monthElapsedPercent = Math.round((summary.daysElapsed / summary.daysInMonth) * 100);

  return (
    <div className="space-y-6 pb-20 sm:pb-8">
      {/* 1. Header with Month Navigator */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-white flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </span>
            Monthly Budgets & Pacing
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            50/30/20 macro allocations, category envelopes, and safe daily spend pacing.
          </p>
        </div>

        {/* Month Selector Buttons */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 rounded-xl p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-bold text-stone-900 dark:text-white min-w-[120px] text-center">
              {summary.monthLabel}
            </span>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!summary.isCurrentMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonthISO)}
              className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold hover:bg-stone-200 dark:hover:bg-stone-700 transition"
            >
              Current Month
            </button>
          )}
        </div>
      </div>

      {/* 2. Top Summary KPI Cards (Native Ledgerly Styling) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Budget vs Spent */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Total Budget
            </span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                summary.totalExpensePaise > summary.totalBudgetPaise && summary.totalBudgetPaise > 0
                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              }`}
            >
              {summary.totalBudgetPaise > 0
                ? `${Math.round((summary.totalExpensePaise / summary.totalBudgetPaise) * 100)}% used`
                : 'No Cap Set'}
            </span>
          </div>

          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(summary.totalExpensePaise)}
              <span className="text-sm sm:text-base font-normal text-stone-400 dark:text-stone-500 ml-1.5">
                / {formatCurrency(summary.totalBudgetPaise)}
              </span>
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
              {summary.totalBudgetRemainingPaise > 0
                ? `${formatCurrency(summary.totalBudgetRemainingPaise)} unspent allowance`
                : summary.totalBudgetPaise > 0
                ? `${formatCurrency(summary.totalExpensePaise - summary.totalBudgetPaise)} total overspend`
                : 'Configure category limits below'}
            </p>
          </div>
        </div>

        {/* Daily Safe-to-Spend Pacer */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Daily Safe-to-Spend
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>

          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(summary.safeDailySpendPaise)}
              <span className="text-xs font-normal text-stone-400 ml-1">/ day</span>
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
              {summary.daysRemaining > 0
                ? `Remaining allowance over ${summary.daysRemaining} days left`
                : 'Month concluded'}
            </p>
          </div>
        </div>

        {/* Overbudget Alerts / Income Buffer */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Budget Health
            </span>
            {summary.overbudgetCount > 0 ? (
              <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertCircle className="w-4 h-4" />
              </span>
            ) : (
              <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            )}
          </div>

          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {summary.overbudgetCount > 0 ? (
                <span className="text-rose-600 dark:text-rose-400">
                  {summary.overbudgetCount} Overbudget
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400">All Envelopes Safe</span>
              )}
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
              {summary.totalIncomePaise > 0
                ? `Income: ${formatCurrency(summary.totalIncomePaise)} (${Math.max(
                    0,
                    Math.round(
                      ((summary.totalIncomePaise - summary.totalExpensePaise) /
                        summary.totalIncomePaise) *
                        100
                    )
                  )}% saved)`
                : `${summary.categoryMetrics.filter((c) => c.budgetPaise > 0).length} active envelopes`}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Macro 50/30/20 Rule Allocation Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
              <span>50 / 30 / 20 Macro Allocation</span>
              <span className="text-[10px] font-normal text-stone-400 dark:text-stone-500">
                (Needs 50% • Wants 30% • Savings 20%)
              </span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Actual proportion of your spending this month across financial categories.
            </p>
          </div>
        </div>

        {/* Stacked Progress Bar */}
        <div className="h-4 w-full bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden flex">
          <div
            className="h-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${summary.macroMetrics.needs.percentOfTotalExpense}%` }}
            title={`Needs: ${summary.macroMetrics.needs.percentOfTotalExpense}% (Target 50%)`}
          />
          <div
            className="h-full bg-purple-500 transition-all duration-500"
            style={{ width: `${summary.macroMetrics.wants.percentOfTotalExpense}%` }}
            title={`Wants: ${summary.macroMetrics.wants.percentOfTotalExpense}% (Target 30%)`}
          />
          <div
            className="h-full bg-blue-500 transition-all duration-500"
            style={{ width: `${summary.macroMetrics.savings.percentOfTotalExpense}%` }}
            title={`Savings: ${summary.macroMetrics.savings.percentOfTotalExpense}% (Target 20%)`}
          />
        </div>

        {/* 3 Macro Cards (Needs, Wants, Savings) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* Needs */}
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200/60 dark:border-stone-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Needs (50%)
              </span>
              <span className="text-xs font-bold text-stone-900 dark:text-white">
                {summary.macroMetrics.needs.percentOfTotalExpense}%
              </span>
            </div>
            <div className="text-sm font-bold text-stone-900 dark:text-white mt-1.5 tabular-nums">
              {formatCurrency(summary.macroMetrics.needs.actualSpentPaise)}
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
              Rent, Mess/Food, Petrol, Bills
            </p>
          </div>

          {/* Wants */}
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200/60 dark:border-stone-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-500" />
                Wants (30%)
              </span>
              <span className="text-xs font-bold text-stone-900 dark:text-white">
                {summary.macroMetrics.wants.percentOfTotalExpense}%
              </span>
            </div>
            <div className="text-sm font-bold text-stone-900 dark:text-white mt-1.5 tabular-nums">
              {formatCurrency(summary.macroMetrics.wants.actualSpentPaise)}
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
              Dining, Shopping, Movies, Trips
            </p>
          </div>

          {/* Savings */}
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200/60 dark:border-stone-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Savings / Wealth (20%)
              </span>
              <span className="text-xs font-bold text-stone-900 dark:text-white">
                {summary.macroMetrics.savings.percentOfTotalExpense}%
              </span>
            </div>
            <div className="text-sm font-bold text-stone-900 dark:text-white mt-1.5 tabular-nums">
              {formatCurrency(summary.macroMetrics.savings.actualSpentPaise)}
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
              Investments, Reserves, Extra debt payoff
            </p>
          </div>
        </div>
      </div>

      {/* 4. Filter Tabs for Category Envelopes */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'all'
              ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 shadow-xs'
              : 'bg-white dark:bg-[#14161B] text-stone-600 dark:text-stone-400 border border-stone-200/85 dark:border-stone-800'
          }`}
        >
          All Envelopes ({summary.categoryMetrics.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('needs')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'needs'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white dark:bg-[#14161B] text-stone-600 dark:text-stone-400 border border-stone-200/85 dark:border-stone-800'
          }`}
        >
          Needs
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('wants')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'wants'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'bg-white dark:bg-[#14161B] text-stone-600 dark:text-stone-400 border border-stone-200/85 dark:border-stone-800'
          }`}
        >
          Wants
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('savings')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'savings'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-[#14161B] text-stone-600 dark:text-stone-400 border border-stone-200/85 dark:border-stone-800'
          }`}
        >
          Savings
        </button>
        {summary.overbudgetCount > 0 && (
          <button
            type="button"
            onClick={() => setActiveTab('overbudget')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'overbudget'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-white dark:bg-[#14161B] text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50'
            }`}
          >
            Overbudget ({summary.overbudgetCount})
          </button>
        )}
      </div>

      {/* 5. Category Envelopes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCategories.map((item) => {
          const cat = item.category;
          const hasBudget = item.budgetPaise > 0;
          const pct = item.percentUsed || 0;

          // Color for progress bar
          let progressColor = 'bg-emerald-500';
          let badgeColor =
            'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';

          if (item.status === 'overbudget') {
            progressColor = 'bg-rose-500';
            badgeColor =
              'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';
          } else if (item.status === 'critical') {
            progressColor = 'bg-amber-500';
            badgeColor =
              'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800';
          } else if (item.status === 'caution') {
            progressColor = 'bg-yellow-500';
            badgeColor =
              'bg-yellow-50 dark:bg-yellow-950/60 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800';
          }

          return (
            <div
              key={cat.id}
              className={`rounded-2xl bg-white dark:bg-[#14161B] border p-4 shadow-subtle flex flex-col justify-between transition group ${
                item.status === 'overbudget'
                  ? 'border-rose-300 dark:border-rose-900/60'
                  : 'border-stone-200/85 dark:border-stone-800/90'
              }`}
            >
              <div>
                {/* Card Header: Category info & quick edit */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CategoryIcon name={cat.icon} color={cat.color} withBadge badgeSize="md" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                        {cat.name}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded font-medium capitalize ${
                            item.bucket === 'needs'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : item.bucket === 'wants'
                              ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300'
                              : 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          {item.bucket}
                        </span>
                        <span className="text-[11px] text-stone-400">•</span>
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">
                          {item.transactionCount} {item.transactionCount === 1 ? 'tx' : 'txs'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenBudgetEdit(cat)}
                    className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                    title="Edit monthly budget"
                    aria-label={`Edit budget for ${cat.name}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Amount Spend vs Budget */}
                <div className="mt-3.5 flex items-baseline justify-between">
                  <span className="text-base sm:text-lg font-bold text-stone-900 dark:text-white tabular-nums">
                    {formatCurrency(item.spentPaise)}
                  </span>
                  {hasBudget ? (
                    <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      of {formatCurrency(item.budgetPaise)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenBudgetEdit(cat)}
                      className="text-xs text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
                    >
                      + Set Limit
                    </button>
                  )}
                </div>

                {/* Progress Bar with month pacing indicator */}
                {hasBudget ? (
                  <div className="mt-2 space-y-1.5">
                    <div className="relative h-2 w-full bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${progressColor} transition-all duration-500`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>

                    {/* Progress Subtext */}
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={`font-semibold ${
                          item.status === 'overbudget'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-stone-500 dark:text-stone-400'
                        }`}
                      >
                        {pct}% used
                      </span>

                      <span
                        className={`font-medium ${
                          item.remainingPaise < 0
                            ? 'text-rose-600 dark:text-rose-400 font-bold'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {item.remainingPaise >= 0
                          ? `${formatCurrency(item.remainingPaise)} left`
                          : `${formatCurrency(Math.abs(item.remainingPaise))} over`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 p-2 rounded-xl bg-stone-50 dark:bg-stone-800/40 text-[11px] text-stone-500 dark:text-stone-400 text-center">
                    No spending target set for this category
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 6. Quick Budget Editor Modal */}
      {editingCategory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingBudget) setEditingCategory(null);
          }}
        >
          <div className="bg-white dark:bg-stone-900 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden animate-slide-up">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">
                  Set Budget for {editingCategory.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="p-6 space-y-4">
              {budgetModalError && (
                <div className="p-3 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 rounded-xl">
                  {budgetModalError}
                </div>
              )}

              {/* Monthly Cap in ₹ */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                  Monthly Budget Limit (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-bold">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    placeholder="e.g. 5000 (Leave empty for no limit)"
                    className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-white font-medium focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-stone-900 text-sm"
                  />
                </div>
                <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                  This persistent monthly envelope resets automatically on the 1st of every month.
                </p>
              </div>

              {/* 50/30/20 Classification */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                  50 / 30 / 20 Macro Classification
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {BUDGET_BUCKETS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBucketInput(b.id)}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        bucketInput === b.id
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold shadow-xs'
                          : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400 hover:border-stone-300'
                      }`}
                    >
                      <div className="text-xs font-bold">{b.id === 'needs' ? 'Needs (50%)' : b.id === 'wants' ? 'Wants (30%)' : 'Savings (20%)'}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  disabled={isSavingBudget}
                  className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingBudget}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition disabled:opacity-50"
                >
                  {isSavingBudget ? 'Saving...' : 'Save Envelope'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
