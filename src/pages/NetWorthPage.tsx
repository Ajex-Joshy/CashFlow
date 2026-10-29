import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Building2,
  Calendar,
  Car,
  Coins,
  CreditCard,
  Edit3,
  Gem,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  Landmark,
  Layers,
  Lock,
  PiggyBank,
  Plus,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { ConfirmDialog } from '../components/modals/ConfirmDialog';
import { ASSET_CATEGORIES, LIABILITY_CATEGORIES } from '../lib/constants';
import type { Asset, AssetCategory, Liability, LiabilityCategory } from '../types/finance';

const ASSET_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Landmark,
  Banknote,
  ShieldCheck,
  TrendingUp,
  PiggyBank,
  Lock,
  Gem,
  Building2,
  Car,
  Coins,
  Layers,
};

const LIABILITY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  CreditCard,
  ShoppingBag,
  Receipt,
  GraduationCap,
  Car,
  Home,
  UserCheck,
  Layers,
};

export const NetWorthPage: React.FC = () => {
  const {
    assets,
    liabilities,
    transactions,
    formatCurrency,
    openAddAsset,
    openEditAsset,
    deleteAsset,
    openAddLiability,
    openEditLiability,
    deleteLiability,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<'all' | 'assets' | 'liabilities'>('all');
  const [deletingAsset, setDeletingAsset] = useState<Asset | null>(null);
  const [deletingLiability, setDeletingLiability] = useState<Liability | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Asset totals & metrics
  const totalAssetsPaise = useMemo(
    () => assets.reduce((sum, a) => sum + (a.valuePaise || 0), 0),
    [assets]
  );

  const liquidAssetsPaise = useMemo(
    () => assets.filter((a) => a.isLiquid).reduce((sum, a) => sum + (a.valuePaise || 0), 0),
    [assets]
  );

  // Liability totals & metrics
  const totalLiabilitiesPaise = useMemo(
    () => liabilities.reduce((sum, l) => sum + (l.currentBalancePaise || 0), 0),
    [liabilities]
  );

  const shortTermLiabilitiesPaise = useMemo(
    () =>
      liabilities
        .filter((l) => ['credit_card', 'bnpl', 'borrowed_from_peer'].includes(l.category))
        .reduce((sum, l) => sum + (l.currentBalancePaise || 0), 0),
    [liabilities]
  );

  const totalMonthlyEmiPaise = useMemo(
    () => liabilities.reduce((sum, l) => sum + (l.monthlyEmiPaise || 0), 0),
    [liabilities]
  );

  // Net worth calculation
  const netWorthPaise = totalAssetsPaise - totalLiabilitiesPaise;
  const liquidNetWorthPaise = liquidAssetsPaise - shortTermLiabilitiesPaise;

  // Debt-to-Asset ratio
  const debtToAssetRatio = useMemo(() => {
    if (totalAssetsPaise <= 0) {
      return totalLiabilitiesPaise > 0 ? 100 : 0;
    }
    return Math.round((totalLiabilitiesPaise / totalAssetsPaise) * 100);
  }, [totalAssetsPaise, totalLiabilitiesPaise]);

  // Average monthly expense for emergency runway
  const runwayMonths = useMemo(() => {
    if (liquidAssetsPaise <= 0) return 0;
    const expenseTx = transactions.filter((t) => t.type === 'expense');
    if (expenseTx.length === 0) return null;

    // Group expenses by year-month
    const monthlyTotals: Record<string, number> = {};
    expenseTx.forEach((tx) => {
      const ym = tx.transactionDate.slice(0, 7);
      monthlyTotals[ym] = (monthlyTotals[ym] || 0) + tx.amountPaise;
    });

    const months = Object.values(monthlyTotals);
    const avgExpensePaise =
      months.length > 0 ? months.reduce((a, b) => a + b, 0) / months.length : 0;

    if (avgExpensePaise <= 0) return null;
    return Number((liquidAssetsPaise / avgExpensePaise).toFixed(1));
  }, [liquidAssetsPaise, transactions]);

  // Handle Asset Delete
  const handleConfirmDeleteAsset = async () => {
    if (!deletingAsset) return;
    setIsDeleting(true);
    await deleteAsset(deletingAsset.id);
    setIsDeleting(false);
    setDeletingAsset(null);
  };

  // Handle Liability Delete
  const handleConfirmDeleteLiability = async () => {
    if (!deletingLiability) return;
    setIsDeleting(true);
    await deleteLiability(deletingLiability.id);
    setIsDeleting(false);
    setDeletingLiability(null);
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-8">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 flex items-center gap-2">
            <Landmark className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
            Net Worth & Balance Sheet
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
            Track what you own (Assets) vs what you owe (Liabilities) to grow your true financial wealth.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={openAddAsset}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md shadow-emerald-600/20 transition active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Asset</span>
          </button>
          <button
            type="button"
            onClick={openAddLiability}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm shadow-md shadow-rose-600/20 transition active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Debt</span>
          </button>
        </div>
      </div>

      {/* Hero Net Worth Card */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-stone-900 via-stone-850 to-stone-950 text-white p-6 sm:p-8 shadow-xl border border-stone-800">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-bold tracking-wider text-stone-400">
                Total Net Worth
              </span>
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                  netWorthPaise >= 0
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}
              >
                {netWorthPaise >= 0 ? 'Surplus / Solvent' : 'Deficit / In Debt'}
              </span>
            </div>

            <div className="text-3xl sm:text-5xl font-black tracking-tight text-white flex items-baseline gap-2">
              <span>{formatCurrency(netWorthPaise, { showSign: true })}</span>
            </div>

            <p className="text-xs text-stone-400 flex items-center gap-1.5 pt-1">
              <span>Assets ({formatCurrency(totalAssetsPaise)})</span>
              <span>−</span>
              <span>Liabilities ({formatCurrency(totalLiabilitiesPaise)})</span>
            </p>
          </div>

          {/* Asset vs Liability Quick Split */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:w-80">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mb-1">
                <ArrowUpRight className="w-4 h-4" />
                <span>Total Assets</span>
              </div>
              <div className="text-lg sm:text-xl font-bold text-white truncate">
                {formatCurrency(totalAssetsPaise)}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">{assets.length} items</div>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-400 mb-1">
                <ArrowDownRight className="w-4 h-4" />
                <span>Total Liabilities</span>
              </div>
              <div className="text-lg sm:text-xl font-bold text-white truncate">
                {formatCurrency(totalLiabilitiesPaise)}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">{liabilities.length} items</div>
            </div>
          </div>
        </div>

        {/* Ambient Decorative Glow */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* KPI Financial Health Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Liquid Net Worth */}
        <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Liquid Net Worth
            </span>
            <Wallet className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
            {formatCurrency(liquidNetWorthPaise)}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Liquid assets minus short-term dues
          </p>
        </div>

        {/* Emergency Runway */}
        <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Emergency Runway
            </span>
            <ShieldCheck className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
            {runwayMonths !== null ? `${runwayMonths} Months` : 'N/A'}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Based on your monthly spend rate
          </p>
        </div>

        {/* Debt-to-Asset Ratio */}
        <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Debt Ratio
            </span>
            {debtToAssetRatio > 40 ? (
              <ShieldAlert className="w-4 h-4 text-amber-500" />
            ) : (
              <TrendingDown className="w-4 h-4 text-emerald-500" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
              {debtToAssetRatio}%
            </span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                debtToAssetRatio < 25
                  ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : debtToAssetRatio < 50
                  ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                  : 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
              }`}
            >
              {debtToAssetRatio < 25 ? 'Low Risk' : debtToAssetRatio < 50 ? 'Moderate' : 'High Debt'}
            </span>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Total Debt / Total Assets
          </p>
        </div>

        {/* Monthly EMI Burden */}
        <div className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Monthly EMIs
            </span>
            <Receipt className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
            {formatCurrency(totalMonthlyEmiPaise)}
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Committed debt payments / month
          </p>
        </div>
      </div>

      {/* Mobile Tab Filter Bar */}
      <div className="flex sm:hidden items-center p-1 bg-stone-100 dark:bg-stone-800 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`flex-1 py-2 text-xs font-semibold rounded-xl transition ${
            activeTab === 'all'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-xs'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          All ({assets.length + liabilities.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('assets')}
          className={`flex-1 py-2 text-xs font-semibold rounded-xl transition ${
            activeTab === 'assets'
              ? 'bg-white dark:bg-stone-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          Assets ({assets.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('liabilities')}
          className={`flex-1 py-2 text-xs font-semibold rounded-xl transition ${
            activeTab === 'liabilities'
              ? 'bg-white dark:bg-stone-900 text-rose-600 dark:text-rose-400 shadow-xs'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          Liabilities ({liabilities.length})
        </button>
      </div>

      {/* Two-Column Responsive Layout: Assets on Left, Liabilities on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ASSETS SECTION */}
        {(activeTab === 'all' || activeTab === 'assets') && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                  Assets ({assets.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={openAddAsset}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Asset</span>
              </button>
            </div>

            {assets.length === 0 ? (
              <div className="p-8 text-center rounded-3xl border-2 border-dashed border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/30">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                  <Landmark className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">No assets recorded</h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xs mx-auto">
                  Add your bank accounts, cash, investments, EPF, or properties to calculate your real net worth.
                </p>
                <button
                  type="button"
                  onClick={openAddAsset}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Asset</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {assets.map((asset) => {
                  const meta = ASSET_CATEGORIES.find((c) => c.id === asset.category) || {
                    id: 'other',
                    label: 'Other',
                    sublabel: '',
                    color: '#64748B',
                    icon: 'Layers',
                    defaultLiquid: false,
                  };
                  const IconComp = ASSET_ICON_MAP[meta.icon] || Layers;

                  return (
                    <div
                      key={asset.id}
                      className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:border-emerald-300 dark:hover:border-emerald-800/60 shadow-xs transition group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                            style={{ backgroundColor: meta.color }}
                          >
                            <IconComp className="w-5 h-5" />
                          </span>

                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                              {asset.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-xs text-stone-500 dark:text-stone-400">
                                {meta.label}
                              </span>
                              {asset.institutionOrPlatform && (
                                <>
                                  <span className="text-stone-300 dark:text-stone-700">•</span>
                                  <span className="text-xs text-stone-600 dark:text-stone-300 font-medium">
                                    {asset.institutionOrPlatform}
                                  </span>
                                </>
                              )}
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                                  asset.isLiquid
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                                }`}
                              >
                                {asset.isLiquid ? 'Liquid' : 'Illiquid'}
                              </span>
                            </div>
                            {asset.notes && (
                              <p className="text-xs text-stone-400 dark:text-stone-500 mt-1 italic line-clamp-1">
                                {asset.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(asset.valuePaise)}
                          </div>
                          <div className="flex items-center justify-end gap-1 mt-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEditAsset(asset)}
                              className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                              title="Edit valuation"
                              aria-label="Edit asset"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingAsset(asset)}
                              className="p-1.5 text-stone-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                              title="Delete asset"
                              aria-label="Delete asset"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* LIABILITIES SECTION */}
        {(activeTab === 'all' || activeTab === 'liabilities') && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                  Liabilities & Debts ({liabilities.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={openAddLiability}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Debt</span>
              </button>
            </div>

            {liabilities.length === 0 ? (
              <div className="p-8 text-center rounded-3xl border-2 border-dashed border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/30">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3">
                  <CreditCard className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">No debts recorded</h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-xs mx-auto">
                  Debt-free! Or add your credit cards, BNPL, personal/education loans to track payoff timelines.
                </p>
                <button
                  type="button"
                  onClick={openAddLiability}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Debt</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {liabilities.map((liability) => {
                  const meta = LIABILITY_CATEGORIES.find((c) => c.id === liability.category) || {
                    id: 'other',
                    label: 'Other',
                    sublabel: '',
                    color: '#64748B',
                    icon: 'Layers',
                  };
                  const IconComp = LIABILITY_ICON_MAP[meta.icon] || Layers;

                  // Progress calculation if original loan exists
                  const hasOriginal =
                    liability.originalAmountPaise && liability.originalAmountPaise > 0;
                  const paidPaise = hasOriginal
                    ? Math.max(0, liability.originalAmountPaise! - liability.currentBalancePaise)
                    : 0;
                  const progressPercent = hasOriginal
                    ? Math.min(100, Math.round((paidPaise / liability.originalAmountPaise!) * 100))
                    : 0;

                  return (
                    <div
                      key={liability.id}
                      className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:border-rose-300 dark:hover:border-rose-800/60 shadow-xs transition group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                            style={{ backgroundColor: meta.color }}
                          >
                            <IconComp className="w-5 h-5" />
                          </span>

                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                              {liability.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-xs text-stone-500 dark:text-stone-400">
                                {meta.label}
                              </span>
                              {liability.lenderOrInstitution && (
                                <>
                                  <span className="text-stone-300 dark:text-stone-700">•</span>
                                  <span className="text-xs text-stone-600 dark:text-stone-300 font-medium">
                                    {liability.lenderOrInstitution}
                                  </span>
                                </>
                              )}
                              {liability.dueDateDay && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                                  Due {liability.dueDateDay}th
                                </span>
                              )}
                            </div>

                            {/* Loan Terms Badge (EMI, Interest) */}
                            <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs text-stone-500 dark:text-stone-400">
                              {liability.monthlyEmiPaise && liability.monthlyEmiPaise > 0 && (
                                <span className="font-semibold text-rose-600 dark:text-rose-400">
                                  EMI: {formatCurrency(liability.monthlyEmiPaise)}/mo
                                </span>
                              )}
                              {liability.interestRatePercent && (
                                <span className="text-[11px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.5 rounded text-stone-600 dark:text-stone-300">
                                  {liability.interestRatePercent}% p.a.
                                </span>
                              )}
                            </div>

                            {/* Loan Repayment Progress Bar */}
                            {hasOriginal && (
                              <div className="mt-2.5 w-full">
                                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 mb-1">
                                  <span>{progressPercent}% paid</span>
                                  <span>Original: {formatCurrency(liability.originalAmountPaise!)}</span>
                                </div>
                                <div className="w-full h-1.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {liability.notes && (
                              <p className="text-xs text-stone-400 dark:text-stone-500 mt-1 italic line-clamp-1">
                                {liability.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-base sm:text-lg font-bold text-rose-600 dark:text-rose-400">
                            {formatCurrency(liability.currentBalancePaise)}
                          </div>
                          <div className="flex items-center justify-end gap-1 mt-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEditLiability(liability)}
                              className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                              title="Edit balance"
                              aria-label="Edit liability"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingLiability(liability)}
                              className="p-1.5 text-stone-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                              title="Delete liability"
                              aria-label="Delete liability"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete Asset Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deletingAsset)}
        title="Remove Asset?"
        description={
          deletingAsset
            ? `Are you sure you want to remove "${deletingAsset.name}" (${formatCurrency(
                deletingAsset.valuePaise
              )}) from your balance sheet?`
            : ''
        }
        confirmLabel="Remove Asset"
        variant="danger"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDeleteAsset}
        onCancel={() => setDeletingAsset(null)}
      />

      {/* Delete Liability Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deletingLiability)}
        title="Remove Debt / Liability?"
        description={
          deletingLiability
            ? `Are you sure you want to remove "${deletingLiability.name}" (${formatCurrency(
                deletingLiability.currentBalancePaise
              )}) from your balance sheet?`
            : ''
        }
        confirmLabel="Remove Debt"
        variant="danger"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDeleteLiability}
        onCancel={() => setDeletingLiability(null)}
      />
    </div>
  );
};
