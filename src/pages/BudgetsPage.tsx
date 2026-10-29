import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Flame,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { Category } from '../types/finance';
import { useFinance } from '../context/FinanceContext';
import { paiseToInputString, parseAmountToPaise } from '../lib/money';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../lib/constants';
import { calculateMonthBudgetSummary } from '../lib/budgeting';
import { CategoryIcon } from '../components/ui/CategoryIcon';

function getCurrentMonthIso(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function shiftMonth(monthIso: string, delta: number): string {
  const [yearStr, monthStr] = monthIso.split('-');
  const d = new Date(parseInt(yearStr, 10), parseInt(monthStr, 10) - 1 + delta, 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

type FilterTab = 'all' | 'overbudget' | 'budgeted' | 'unbudgeted' | 'archived';

export const BudgetsPage: React.FC = () => {
  const {
    categories,
    transactions,
    createCategory,
    updateCategory,
    deleteOrArchiveCategory,
    openAddExpense,
    formatCurrency,
  } = useFinance();

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthIso);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  // Category Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_COLORS[0].value);
  const [catIcon, setCatIcon] = useState('Utensils');
  const [catBudgetInput, setCatBudgetInput] = useState('');
  const [editorError, setEditorError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Delete / Archive Modal State
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const archivedCats = useMemo(() => categories.filter((c) => c.isArchived), [categories]);

  // Calculate full budget & pacing summary for the selected month
  const summary = useMemo(
    () => calculateMonthBudgetSummary(selectedMonth, categories, transactions),
    [selectedMonth, categories, transactions]
  );

  const filteredCategories = useMemo(() => {
    return summary.categoryMetrics.filter((item) => {
      if (activeTab === 'all') return true;
      if (activeTab === 'overbudget') return item.status === 'overbudget';
      if (activeTab === 'budgeted') return item.budgetPaise > 0;
      if (activeTab === 'unbudgeted') return item.budgetPaise === 0;
      return true;
    });
  }, [summary.categoryMetrics, activeTab]);

  const openCreateModal = () => {
    setEditingCat(null);
    setCatName('');
    setCatColor(CATEGORY_COLORS[0].value);
    setCatIcon('Utensils');
    setCatBudgetInput('');
    setEditorError(null);
    setEditorOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatColor(cat.color);
    setCatIcon(cat.icon);
    setCatBudgetInput(
      cat.monthlyBudgetPaise !== null ? paiseToInputString(cat.monthlyBudgetPaise) : ''
    );
    setEditorError(null);
    setEditorOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (!catName.trim()) {
      setEditorError('Please enter a category name.');
      return;
    }

    let budgetPaise: number | null = null;
    if (catBudgetInput.trim()) {
      const parsed = parseAmountToPaise(catBudgetInput, { allowZero: true });
      if (parsed === null || parsed < 0) {
        setEditorError('Please enter a valid monthly budget limit or leave blank.');
        return;
      }
      budgetPaise = parsed;
    }

    setEditorError(null);
    setIsSaving(true);
    try {
      if (editingCat) {
        const res = await updateCategory(editingCat.id, {
          name: catName.trim(),
          color: catColor,
          icon: catIcon,
          monthlyBudgetPaise: budgetPaise,
        });
        if (!res.ok) {
          setEditorError(res.error || 'Could not update category');
          return;
        }
      } else {
        const res = await createCategory({
          name: catName.trim(),
          color: catColor,
          icon: catIcon,
          monthlyBudgetPaise: budgetPaise,
        });
        if (!res.ok) {
          setEditorError(res.error || 'Could not create category');
          return;
        }
      }
      setEditorOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const initiateDeleteCategory = (cat: Category) => {
    setDeletingCat(cat);
    setDeleteError(null);
    const otherCats = categories.filter((c) => c.id !== cat.id && !c.isArchived);
    const misc = otherCats.find((c) => c.slug === 'miscellaneous') || otherCats[0];
    setReassignTargetId(misc?.id || '');
  };

  const handleConfirmDelete = async (archiveInstead = false) => {
    if (!deletingCat || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const txCount = deletingCat.transactionCount || 0;
      const res = await deleteOrArchiveCategory(deletingCat.id, {
        archiveInstead,
        reassignToCategoryId: !archiveInstead && txCount > 0 ? reassignTargetId : undefined,
      });
      if (!res.ok) {
        setDeleteError(res.error || 'Could not delete category');
      } else {
        setDeletingCat(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-8">
      {/* 1. Header with Title, Month Switcher & + New Category Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-white flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </span>
            Budgets & Categories
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Monthly spending targets, category limits, and envelope health.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* Month Selector */}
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
              onClick={() => setSelectedMonth(getCurrentMonthIso())}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-850 hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition"
            >
              Current Month
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>New Category</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards */}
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
        <div
          className={`rounded-2xl border p-5 shadow-subtle flex flex-col justify-between ${
            summary.isOverallOverbudget
              ? 'bg-rose-50/30 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
              : 'bg-white dark:bg-[#14161B] border-stone-200/85 dark:border-stone-800/90'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Daily Safe-to-Spend
            </span>
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                summary.isOverallOverbudget
                  ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400'
                  : 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
              }`}
            >
              {summary.isOverallOverbudget ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </span>
          </div>

          <div className="mt-3">
            <p
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${
                summary.isOverallOverbudget
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-stone-900 dark:text-white'
              }`}
            >
              {formatCurrency(summary.safeDailySpendPaise)}
              <span className="text-sm sm:text-base font-normal text-stone-400 dark:text-stone-500 ml-1">
                / day
              </span>
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
              {summary.isOverallOverbudget ? (
                <span className="text-rose-600 dark:text-rose-400 font-medium">
                  Budget blown by {formatCurrency(summary.totalExpensePaise - summary.totalBudgetPaise)} • Halt discretionary spend
                </span>
              ) : summary.daysRemaining > 0 ? (
                `Safe pace across ${summary.daysRemaining} days left in month`
              ) : (
                'Month concluded'
              )}
            </p>
          </div>
        </div>

        {/* Envelope Health / 1-Click Drilldown */}
        <button
          type="button"
          onClick={() => {
            if (summary.overbudgetCount > 0) {
              setActiveTab((prev) => (prev === 'overbudget' ? 'all' : 'overbudget'));
            } else {
              setActiveTab('all');
            }
          }}
          className="text-left rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 hover:border-stone-400 dark:hover:border-stone-600 p-5 shadow-subtle flex flex-col justify-between transition group cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Envelope Health
            </span>
            {summary.overbudgetCount > 0 ? (
              <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <AlertCircle className="w-4 h-4" />
              </span>
            ) : (
              <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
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
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  All on Track
                </span>
              )}
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 flex items-center justify-between">
              <span>
                {summary.categoryMetrics.length} active • {summary.budgetedCategoriesCount} budgeted
              </span>
              {summary.overbudgetCount > 0 && (
                <span className="text-[11px] text-rose-600 dark:text-rose-400 underline font-medium">
                  {activeTab === 'overbudget' ? 'Show all' : 'Filter overbudget'}
                </span>
              )}
            </p>
          </div>
        </button>
      </section>

      {/* 3. Real-time Budget Pacing & Health Banner */}
      <div
        className={`p-3.5 sm:p-4 rounded-2xl border flex items-start gap-3 transition-colors ${
          summary.coachInsight.type === 'alert'
            ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200'
            : summary.coachInsight.type === 'warning'
            ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200'
            : summary.coachInsight.type === 'neutral'
            ? 'bg-stone-50 dark:bg-[#14161B] border-stone-200/85 dark:border-stone-800 text-stone-800 dark:text-stone-300'
            : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200'
        }`}
      >
        <div
          className={`p-2 rounded-xl shrink-0 mt-0.5 ${
            summary.coachInsight.type === 'alert'
              ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400'
              : summary.coachInsight.type === 'warning'
              ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400'
              : summary.coachInsight.type === 'neutral'
              ? 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
              : 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {summary.coachInsight.type === 'alert' ? (
            <AlertCircle className="w-4 h-4" />
          ) : summary.coachInsight.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-bold leading-tight">
            {summary.coachInsight.headline}
          </h4>
          <p className="text-xs mt-1 leading-relaxed opacity-90">
            {summary.coachInsight.details}
          </p>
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
          All Categories ({summary.categoryMetrics.length})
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

        <button
          type="button"
          onClick={() => setActiveTab('budgeted')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'budgeted'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white dark:bg-[#14161B] text-stone-600 dark:text-stone-400 border border-stone-200/85 dark:border-stone-800'
          }`}
        >
          Budgeted ({summary.budgetedCategoriesCount})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('unbudgeted')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            activeTab === 'unbudgeted'
              ? 'bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900 shadow-xs'
              : 'bg-white dark:bg-[#14161B] text-stone-600 dark:text-stone-400 border border-stone-200/85 dark:border-stone-800'
          }`}
        >
          No Limit Set ({summary.unbudgetedCategoriesCount})
        </button>

        {archivedCats.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveTab('archived')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'archived'
                ? 'bg-stone-700 text-white shadow-xs'
                : 'bg-white dark:bg-[#14161B] text-stone-500 border border-stone-200/85 dark:border-stone-800'
            }`}
          >
            Archived ({archivedCats.length})
          </button>
        )}
      </div>

      {/* 5. Category Envelopes Grid */}
      {activeTab === 'archived' ? (
        /* Archived Categories View */
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle space-y-4">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-stone-400" />
            <h3 className="text-sm font-bold text-stone-900 dark:text-white">
              Archived Categories ({archivedCats.length})
            </h3>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Archived categories are hidden from new expense logging while preserving historical transaction reports.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {archivedCats.map((cat) => (
              <div
                key={cat.id}
                className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CategoryIcon name={cat.icon} color={cat.color} withBadge badgeSize="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-stone-400">
                      {cat.transactionCount || 0} historical tx(s)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void updateCategory(cat.id, { isArchived: false })}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100"
                >
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Active Category Envelopes Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCategories.map((item) => {
            const cat = item.category;
            const hasBudget = item.budgetPaise > 0;
            const pct = item.percentUsed || 0;

            let progressColor = 'bg-emerald-500';
            if (item.status === 'overbudget') {
              progressColor = 'bg-rose-500';
            } else if (item.status === 'critical') {
              progressColor = 'bg-amber-500';
            } else if (item.status === 'caution') {
              progressColor = 'bg-yellow-500';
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
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CategoryIcon name={cat.icon} color={cat.color} withBadge badgeSize="md" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                          {cat.name}
                        </h3>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {item.transactionCount} {item.transactionCount === 1 ? 'transaction' : 'transactions'}
                        </p>
                      </div>
                    </div>

                    {/* Action buttons: Edit & Delete */}
                    <div className="flex items-center gap-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                        title="Edit name, icon, color, or budget"
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => initiateDeleteCategory(cat)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                        title="Delete or archive category"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                        onClick={() => openEditModal(cat)}
                        className="text-xs text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
                      >
                        + Set Budget
                      </button>
                    )}
                  </div>

                  {/* Progress Bar */}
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
                      No monthly limit set
                    </div>
                  )}

                  {/* Quick "+ Log Expense" Footer */}
                  <div className="mt-3.5 pt-2.5 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px]">
                    <span className="text-stone-400">Quick action</span>
                    <button
                      type="button"
                      onClick={() => openAddExpense(cat.id)}
                      className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      + Log expense
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Comprehensive Category & Budget Editor Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSaving) setEditorOpen(false);
          }}
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slide-up">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h3 id="cat-modal-title" className="text-base font-bold text-stone-900 dark:text-white">
                  {editingCat ? `Edit "${editingCat.name}"` : 'Create Expense Category'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-6 space-y-4 overflow-y-auto flex-1">
              {editorError && (
                <div className="p-3 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl">
                  {editorError}
                </div>
              )}

              {/* Live Badge Preview + Name */}
              <div className="flex items-center gap-3.5">
                <CategoryIcon name={catIcon} color={catColor} withBadge badgeSize="lg" />
                <div className="flex-1">
                  <label
                    htmlFor="cat-name-input"
                    className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1"
                  >
                    Category Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="cat-name-input"
                    type="text"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="e.g., Fitness, Groceries, Hostels"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-stone-900"
                  />
                </div>
              </div>

              {/* Monthly Budget Cap */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1">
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
                    value={catBudgetInput}
                    onChange={(e) => setCatBudgetInput(e.target.value)}
                    placeholder="e.g. 5000 (Leave empty for no limit)"
                    className="w-full pl-8 pr-3.5 py-2.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-stone-900"
                  />
                </div>
                <p className="text-[11px] text-stone-400 mt-1">
                  Leave blank if you only want to group transactions without enforcing a monthly limit.
                </p>
              </div>

              {/* Color Accent Picker */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                  Color Accent
                </label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLORS.map((c) => {
                    const selected = catColor.toLowerCase() === c.value.toLowerCase();
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setCatColor(c.value)}
                        aria-label={c.label}
                        title={c.label}
                        className="w-7 h-7 rounded-lg flex items-center justify-center transition-transform hover:scale-105"
                        style={{ backgroundColor: c.value }}
                      >
                        {selected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Icon Picker */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                  Icon
                </label>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-2 max-h-48 overflow-y-auto p-1 border border-stone-200 dark:border-stone-800 rounded-xl">
                  {CATEGORY_ICONS.map((iconName) => {
                    const selected = catIcon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setCatIcon(iconName)}
                        className={`p-2 rounded-lg flex items-center justify-center transition ${
                          selected
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                        }`}
                        title={iconName}
                      >
                        <CategoryIcon name={iconName} color="currentColor" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editingCat ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Delete / Archive Category Modal */}
      {deletingCat && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) setDeletingCat(null);
          }}
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden p-6 space-y-4 animate-slide-up">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 id="del-modal-title" className="text-base font-bold text-stone-900 dark:text-white">
                  Delete "{deletingCat.name}"?
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {deletingCat.transactionCount || 0} transaction(s) currently linked.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="p-3 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl">
                {deleteError}
              </div>
            )}

            {(deletingCat.transactionCount || 0) > 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                  You have active transactions recorded under this category. Choose whether to archive this category (safest) or reassign existing transactions to another category:
                </p>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500 mb-1">
                    Reassign transactions to:
                  </label>
                  <select
                    value={reassignTargetId}
                    onChange={(e) => setReassignTargetId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                  >
                    {categories
                      .filter((c) => c.id !== deletingCat.id && !c.isArchived)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                This category has no linked transactions and can be safely permanently deleted.
              </p>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCat(null)}
                disabled={isDeleting}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                Cancel
              </button>

              {(deletingCat.transactionCount || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete(true)}
                  disabled={isDeleting}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200"
                >
                  Archive Instead
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleConfirmDelete(false)}
                disabled={isDeleting}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
              >
                {isDeleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default BudgetsPage;
