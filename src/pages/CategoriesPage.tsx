import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../lib/constants';
import { paiseToInputString, parseAmountToPaise } from '../lib/money';
import { Category } from '../types/finance';

export const CategoriesPage: React.FC = () => {
  const {
    categories,
    transactions,
    dateRange,
    formatCurrency,
    createCategory,
    updateCategory,
    deleteOrArchiveCategory,
    navigateToFilteredTransactions,
    openAddExpense,
  } = useFinance();

  // Create / Edit Category Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_COLORS[0].value);
  const [catIcon, setCatIcon] = useState(CATEGORY_ICONS[0]);
  const [catBudgetInput, setCatBudgetInput] = useState('');
  const [editorError, setEditorError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Safe Delete / Reassign Modal State
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Calculate period spending per category
  const periodSpendMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (
        tx.type === 'expense' &&
        tx.categoryId &&
        tx.transactionDate >= dateRange.startDate &&
        tx.transactionDate <= dateRange.endDate
      ) {
        map.set(tx.categoryId, (map.get(tx.categoryId) || 0) + tx.amountPaise);
      }
    }
    return map;
  }, [transactions, dateRange.startDate, dateRange.endDate]);

  const activeCats = useMemo(
    () => categories.filter((c) => !c.isArchived),
    [categories]
  );
  const archivedCats = useMemo(
    () => categories.filter((c) => c.isArchived),
    [categories]
  );

  const openCreateModal = () => {
    setEditingCat(null);
    setCatName('');
    setCatColor('#059669');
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
        setEditorError('Please enter a valid monthly budget amount or leave blank.');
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
        reassignToCategoryId:
          !archiveInstead && txCount > 0 ? reassignTargetId : undefined,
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
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle">
        <div>
          <h2 className="text-base font-bold text-stone-900 dark:text-white">
            Expense Categories ({activeCats.length} Active)
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Create custom categories, customize icons and colors, and track category-specific spending totals.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New Category</span>
        </button>
      </div>

      {/* Active Categories Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {activeCats.map((cat) => {
          const periodSpent = periodSpendMap.get(cat.id) || 0;
          const allTimeSpent = cat.totalSpentPaise || 0;
          const txCount = cat.transactionCount || 0;
          const budget = cat.monthlyBudgetPaise;
          const budgetPct =
            budget && budget > 0
              ? Math.min(100, Math.round((periodSpent / budget) * 100))
              : null;

          return (
            <div
              key={cat.id}
              className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon
                      name={cat.icon}
                      color={cat.color}
                      withBadge
                      badgeSize="lg"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {txCount} {txCount === 1 ? 'transaction' : 'transactions'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(cat)}
                      aria-label={`Edit ${cat.name}`}
                      title="Edit name, color, icon, or budget"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => initiateDeleteCategory(cat)}
                      aria-label={`Delete or archive ${cat.name}`}
                      title="Delete or archive category"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Spending Metrics */}
                <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800/80 grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-stone-400 block">
                      {dateRange.label}
                    </span>
                    <span className="text-sm font-bold text-stone-900 dark:text-white tabular-nums">
                      {formatCurrency(periodSpent)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-stone-400 block">
                      All-Time Total
                    </span>
                    <span className="text-sm font-semibold text-stone-700 dark:text-stone-300 tabular-nums">
                      {formatCurrency(allTimeSpent)}
                    </span>
                  </div>
                </div>

                {/* Optional Monthly Budget Progress */}
                {budget !== null && budget > 0 && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-stone-500">
                        Target: {formatCurrency(budget)}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          periodSpent > budget
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {budgetPct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${budgetPct}%`,
                          backgroundColor:
                            periodSpent > budget ? '#E11D48' : cat.color,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() =>
                    navigateToFilteredTransactions({
                      type: 'expense',
                      categoryId: cat.id,
                    })
                  }
                  className="font-semibold text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white"
                >
                  View expenses →
                </button>
                <button
                  type="button"
                  onClick={() => openAddExpense(cat.id)}
                  className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  + Log expense
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Archived Categories Section */}
      {archivedCats.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800 p-5 shadow-subtle">
          <div className="flex items-center gap-2 mb-3">
            <Archive className="w-4 h-4 text-stone-400" />
            <h3 className="text-sm font-bold text-stone-900 dark:text-white">
              Archived Categories ({archivedCats.length})
            </h3>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mb-4">
            Archived categories are hidden from new expense entry while preserving historical transaction attribution.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {archivedCats.map((cat) => (
              <div
                key={cat.id}
                className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/80 dark:border-stone-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CategoryIcon
                    name={cat.icon}
                    color={cat.color}
                    withBadge
                    badgeSize="sm"
                  />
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
        </section>
      )}

      {/* Create / Edit Category Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-950/55 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-800 shadow-elevated overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200/80 dark:border-stone-800">
              <h3
                id="cat-modal-title"
                className="text-base font-bold text-stone-900 dark:text-white"
              >
                {editingCat ? `Edit "${editingCat.name}"` : 'Create Expense Category'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-6 space-y-5">
              {/* Live Badge Preview + Name */}
              <div className="flex items-center gap-3.5">
                <CategoryIcon
                  name={catIcon}
                  color={catColor}
                  withBadge
                  badgeSize="lg"
                />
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
                    placeholder="e.g., Fitness & Sports, Pet Care, Parents"
                    className="w-full px-3.5 py-2 rounded-xl text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Color Picker */}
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
                        className="w-8 h-8 rounded-xl flex items-center justify-center transition-transform hover:scale-105"
                        style={{ backgroundColor: c.value }}
                      >
                        {selected && <Check className="w-4 h-4 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Icon Selector */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-2">
                  Category Icon
                </label>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-2 max-h-40 overflow-y-auto p-1">
                  {CATEGORY_ICONS.map((iconName) => {
                    const selected = catIcon === iconName;
                    return (
                      <button
                        key={iconName}
                        type="button"
                        onClick={() => setCatIcon(iconName)}
                        aria-label={iconName}
                        className={`p-2.5 rounded-xl flex items-center justify-center border transition-all ${
                          selected
                            ? 'bg-stone-900/10 dark:bg-white/10 border-stone-900 dark:border-white'
                            : 'bg-stone-50 dark:bg-[#1C1F26] border-stone-200 dark:border-stone-800 hover:bg-stone-100'
                        }`}
                      >
                        <CategoryIcon name={iconName} color={catColor} size={18} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Monthly Budget */}
              <div>
                <label
                  htmlFor="cat-budget-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1"
                >
                  Monthly Spending Target (₹){' '}
                  <span className="text-stone-400 font-normal">(Optional)</span>
                </label>
                <input
                  id="cat-budget-input"
                  type="text"
                  inputMode="decimal"
                  value={catBudgetInput}
                  onChange={(e) => setCatBudgetInput(e.target.value)}
                  placeholder="Leave blank for no monthly target"
                  className="w-full px-3.5 py-2 rounded-xl text-sm tabular-nums bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>

              {editorError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                  {editorError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-stone-900 dark:bg-emerald-600 text-white"
                >
                  {isSaving
                    ? 'Saving…'
                    : editingCat
                      ? 'Save Category'
                      : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Safe Delete / Reassign / Archive Modal */}
      {deletingCat && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-950/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-cat-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-800 shadow-elevated p-6">
            <h3
              id="del-cat-title"
              className="text-base font-bold text-stone-900 dark:text-white"
            >
              Remove "{deletingCat.name}"
            </h3>

            {(deletingCat.transactionCount || 0) > 0 ? (
              <div className="mt-2 space-y-4">
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                  This category is currently linked to{' '}
                  <strong>{deletingCat.transactionCount}</strong> expense{' '}
                  {deletingCat.transactionCount === 1 ? 'record' : 'records'} totaling{' '}
                  <strong>{formatCurrency(deletingCat.totalSpentPaise || 0)}</strong>. To prevent accidental data loss, choose how to handle existing records:
                </p>

                <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 space-y-2">
                  <label
                    htmlFor="reassign-select"
                    className="block text-xs font-semibold text-stone-800 dark:text-stone-200"
                  >
                    Option 1: Reassign transactions to another category & delete
                  </label>
                  <select
                    id="reassign-select"
                    value={reassignTargetId}
                    onChange={(e) => setReassignTargetId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                  >
                    {activeCats
                      .filter((c) => c.id !== deletingCat.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                {deleteError && (
                  <p className="text-xs text-rose-600 font-medium">{deleteError}</p>
                )}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeletingCat(null)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmDelete(true)}
                    disabled={isDeleting}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Archive Instead
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmDelete(false)}
                    disabled={isDeleting || !reassignTargetId}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                  >
                    Reassign & Delete
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2 space-y-4">
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  No transactions use "{deletingCat.name}". You can safely delete it permanently or archive it for future use.
                </p>
                {deleteError && (
                  <p className="text-xs text-rose-600 font-medium">{deleteError}</p>
                )}
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeletingCat(null)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmDelete(false)}
                    disabled={isDeleting}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white"
                  >
                    Delete Category
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

