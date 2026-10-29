import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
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
  Home,
  Landmark,
  Layers,
  Lock,
  PiggyBank,
  Plus,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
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
      {/* 1. Header with Page Title & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-white flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Landmark className="w-4 h-4" />
            </span>
            Net Worth & Balance Sheet
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Track what you own versus what you owe to build long-term financial wealth.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={openAddAsset}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Asset</span>
          </button>
          <button
            type="button"
            onClick={openAddLiability}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-stone-900 dark:bg-stone-800 hover:bg-stone-800 text-white font-semibold text-xs border border-stone-700/50 shadow-sm transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Debt</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary Overview Cards (Matches Ledgerly Dashboard Card Aesthetics) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Net Worth Card */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Total Net Worth
            </span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                netWorthPaise >= 0
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {netWorthPaise >= 0 ? 'Surplus' : 'Deficit'}
            </span>
          </div>

          <div className="mt-3">
            <p
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${
                netWorthPaise >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatCurrency(netWorthPaise, { showSign: true })}
            </p>
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
              Assets ({formatCurrency(totalAssetsPaise)}) − Debts ({formatCurrency(totalLiabilitiesPaise)})
            </p>
          </div>
        </div>

        {/* Total Assets Card */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Total Assets
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(totalAssetsPaise)}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
              <span>{assets.length} {assets.length === 1 ? 'asset item' : 'asset items'}</span>
              <button
                type="button"
                onClick={openAddAsset}
                className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
              >
                + Add
              </button>
            </div>
          </div>
        </div>

        {/* Total Liabilities Card */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-5 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Total Liabilities
            </span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </span>
          </div>

          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-white tabular-nums">
              {formatCurrency(totalLiabilitiesPaise)}
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
              <span>{liabilities.length} {liabilities.length === 1 ? 'debt item' : 'debt items'}</span>
              <button
                type="button"
                onClick={openAddLiability}
                className="text-rose-600 dark:text-rose-400 font-semibold hover:underline"
              >
                + Add
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Financial Health & Runway Metrics (4-Card Strip) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Liquid Net Worth */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-4 shadow-subtle">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Liquid Net Worth
            </span>
            <Wallet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-base sm:text-lg font-bold text-stone-900 dark:text-white tabular-nums">
            {formatCurrency(liquidNetWorthPaise)}
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            Cash & liquid funds minus card dues
          </p>
        </div>

        {/* Emergency Runway */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-4 shadow-subtle">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Emergency Runway
            </span>
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-base sm:text-lg font-bold text-stone-900 dark:text-white tabular-nums">
            {runwayMonths !== null ? `${runwayMonths} Months` : 'N/A'}
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            Months of living expenses covered
          </p>
        </div>

        {/* Debt-to-Asset Ratio */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-4 shadow-subtle">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Debt-to-Asset
            </span>
            {debtToAssetRatio > 40 ? (
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-base sm:text-lg font-bold text-stone-900 dark:text-white tabular-nums">
              {debtToAssetRatio}%
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                debtToAssetRatio < 25
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : debtToAssetRatio < 50
                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
              }`}
            >
              {debtToAssetRatio < 25 ? 'Low' : debtToAssetRatio < 50 ? 'Moderate' : 'High'}
            </span>
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            Liabilities ÷ Total Assets
          </p>
        </div>

        {/* Monthly EMI Outflow */}
        <div className="rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 p-4 shadow-subtle">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Monthly EMIs
            </span>
            <Receipt className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-base sm:text-lg font-bold text-stone-900 dark:text-white tabular-nums">
            {formatCurrency(totalMonthlyEmiPaise)}
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
            Fixed monthly debt commitments
          </p>
        </div>
      </section>

      {/* 4. Mobile Filter Toggle */}
      <div className="flex sm:hidden items-center p-1 bg-stone-200/60 dark:bg-stone-800/60 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
            activeTab === 'all'
              ? 'bg-white dark:bg-[#14161B] text-stone-900 dark:text-white shadow-xs'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          All ({assets.length + liabilities.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('assets')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
            activeTab === 'assets'
              ? 'bg-white dark:bg-[#14161B] text-emerald-600 dark:text-emerald-400 shadow-xs'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          Assets ({assets.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('liabilities')}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
            activeTab === 'liabilities'
              ? 'bg-white dark:bg-[#14161B] text-rose-600 dark:text-rose-400 shadow-xs'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          Debts ({liabilities.length})
        </button>
      </div>

      {/* 5. Two-Column Balance Sheet (Assets on Left, Liabilities on Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ASSETS COLUMN */}
        {(activeTab === 'all' || activeTab === 'assets') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h2 className="text-base font-bold text-stone-900 dark:text-white">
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
              <div className="p-8 text-center rounded-2xl border-2 border-dashed border-stone-200 dark:border-stone-800 bg-white/50 dark:bg-[#14161B]/50">
                <div className="w-10 h-10 mx-auto rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2.5">
                  <Landmark className="w-5 h-5" />
                </div>
                <h3 className="text-xs font-bold text-stone-900 dark:text-white">No assets recorded</h3>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 max-w-xs mx-auto">
                  Add bank accounts, cash, investments, EPF, or properties to calculate your real net worth.
                </p>
                <button
                  type="button"
                  onClick={openAddAsset}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Asset</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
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
                      className="p-3.5 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 shadow-subtle hover:border-emerald-300 dark:hover:border-emerald-800/60 transition group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                            style={{ backgroundColor: meta.color }}
                          >
                            <IconComp className="w-4 h-4" />
                          </span>

                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white truncate">
                              {asset.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                                {meta.label}
                              </span>
                              {asset.institutionOrPlatform && (
                                <>
                                  <span className="text-stone-300 dark:text-stone-700">•</span>
                                  <span className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                    {asset.institutionOrPlatform}
                                  </span>
                                </>
                              )}
                              <span
                                className={`text-[10px] px-1.5 py-0.2 rounded-full font-medium ${
                                  asset.isLiquid
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                                }`}
                              >
                                {asset.isLiquid ? 'Liquid' : 'Illiquid'}
                              </span>
                            </div>
                            {asset.notes && (
                              <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-1 italic line-clamp-1">
                                {asset.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {formatCurrency(asset.valuePaise)}
                          </div>
                          <div className="flex items-center justify-end gap-1 mt-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEditAsset(asset)}
                              className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                              title="Edit valuation"
                              aria-label="Edit asset"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingAsset(asset)}
                              className="p-1 text-stone-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 transition"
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

        {/* LIABILITIES COLUMN */}
        {(activeTab === 'all' || activeTab === 'liabilities') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                <h2 className="text-base font-bold text-stone-900 dark:text-white">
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
              <div className="p-8 text-center rounded-2xl border-2 border-dashed border-stone-200 dark:border-stone-800 bg-white/50 dark:bg-[#14161B]/50">
                <div className="w-10 h-10 mx-auto rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-2.5">
                  <CreditCard className="w-5 h-5" />
                </div>
                <h3 className="text-xs font-bold text-stone-900 dark:text-white">No debts recorded</h3>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 max-w-xs mx-auto">
                  You are debt-free! Or add credit cards, BNPL, or loans to track repayment progress.
                </p>
                <button
                  type="button"
                  onClick={openAddLiability}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Debt</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {liabilities.map((liability) => {
                  const meta = LIABILITY_CATEGORIES.find((c) => c.id === liability.category) || {
                    id: 'other',
                    label: 'Other',
                    sublabel: '',
                    color: '#64748B',
                    icon: 'Layers',
                  };
                  const IconComp = LIABILITY_ICON_MAP[meta.icon] || Layers;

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
                      className="p-3.5 rounded-2xl bg-white dark:bg-[#14161B] border border-stone-200/85 dark:border-stone-800/90 shadow-subtle hover:border-rose-300 dark:hover:border-rose-800/60 transition group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                            style={{ backgroundColor: meta.color }}
                          >
                            <IconComp className="w-4 h-4" />
                          </span>

                          <div className="min-w-0">
                            <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white truncate">
                              {liability.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-[11px] text-stone-500 dark:text-stone-400">
                                {meta.label}
                              </span>
                              {liability.lenderOrInstitution && (
                                <>
                                  <span className="text-stone-300 dark:text-stone-700">•</span>
                                  <span className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                    {liability.lenderOrInstitution}
                                  </span>
                                </>
                              )}
                              {liability.dueDateDay && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded-full font-medium bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/50 dark:border-amber-900/50">
                                  Due {liability.dueDateDay}th
                                </span>
                              )}
                            </div>

                            {/* Loan Terms Badge (EMI, Interest) */}
                            <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-stone-500 dark:text-stone-400">
                              {liability.monthlyEmiPaise && liability.monthlyEmiPaise > 0 && (
                                <span className="font-semibold text-rose-600 dark:text-rose-400">
                                  EMI: {formatCurrency(liability.monthlyEmiPaise)}/mo
                                </span>
                              )}
                              {liability.interestRatePercent && (
                                <span className="text-[10px] bg-stone-100 dark:bg-stone-800 px-1.5 py-0.2 rounded text-stone-600 dark:text-stone-300">
                                  {liability.interestRatePercent}% p.a.
                                </span>
                              )}
                            </div>

                            {/* Loan Repayment Progress Bar */}
                            {hasOriginal && (
                              <div className="mt-2 w-full">
                                <div className="flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400 mb-0.5">
                                  <span>{progressPercent}% paid</span>
                                  <span>Orig: {formatCurrency(liability.originalAmountPaise!)}</span>
                                </div>
                                <div className="w-full h-1 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            {liability.notes && (
                              <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-1 italic line-clamp-1">
                                {liability.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm sm:text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                            {formatCurrency(liability.currentBalancePaise)}
                          </div>
                          <div className="flex items-center justify-end gap-1 mt-1 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEditLiability(liability)}
                              className="p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 transition"
                              title="Edit balance"
                              aria-label="Edit liability"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingLiability(liability)}
                              className="p-1 text-stone-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/30 transition"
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
