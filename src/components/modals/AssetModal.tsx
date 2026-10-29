import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Banknote,
  Building2,
  Car,
  Coins,
  Gem,
  Info,
  Landmark,
  Layers,
  Lock,
  PiggyBank,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CURRENCY_SYMBOLS, paiseToInputString, parseAmountToPaise } from '../../lib/money';
import { ASSET_CATEGORIES } from '../../lib/constants';
import type { AssetCategory } from '../../types/finance';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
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

export const AssetModal: React.FC = () => {
  const { user, assetModal, closeAssetModal, createAsset, updateAsset } = useFinance();
  const { open, editingAsset } = assetModal;
  const isEditing = Boolean(editingAsset);

  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<AssetCategory>('bank_account');
  const [institutionOrPlatform, setInstitutionOrPlatform] = useState<string>('');
  const [valueInput, setValueInput] = useState<string>('');
  const [isLiquid, setIsLiquid] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    setFieldErrors({});
    setServerError(null);

    if (editingAsset) {
      setName(editingAsset.name || '');
      setCategory(editingAsset.category);
      setInstitutionOrPlatform(editingAsset.institutionOrPlatform || '');
      setValueInput(paiseToInputString(editingAsset.valuePaise));
      setIsLiquid(editingAsset.isLiquid);
      setNotes(editingAsset.notes || '');
    } else {
      setName('');
      setCategory('bank_account');
      setInstitutionOrPlatform('');
      setValueInput('');
      setIsLiquid(true);
      setNotes('');
    }

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, [open, editingAsset]);

  const handleCategoryChange = (newCat: AssetCategory) => {
    setCategory(newCat);
    if (!isEditing) {
      const meta = ASSET_CATEGORIES.find((c) => c.id === newCat);
      if (meta) {
        setIsLiquid(meta.defaultLiquid);
      }
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    closeAssetModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    if (!trimmedName) {
      errors.name = 'Asset name is required';
    } else if (trimmedName.length > 120) {
      errors.name = 'Name must be 120 characters or fewer';
    }

    const parsedPaise = parseAmountToPaise(valueInput);
    if (parsedPaise === null || parsedPaise < 0) {
      errors.value = 'Please enter a valid amount (₹0 or more)';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && editingAsset) {
        const res = await updateAsset(editingAsset.id, {
          name: trimmedName,
          category,
          institutionOrPlatform: institutionOrPlatform.trim() || null,
          valuePaise: parsedPaise!,
          isLiquid,
          notes: notes.trim() || null,
        });
        if (!res.ok) {
          setServerError(res.error || 'Failed to update asset');
          setIsSubmitting(false);
          return;
        }
      } else {
        const res = await createAsset({
          name: trimmedName,
          category,
          institutionOrPlatform: institutionOrPlatform.trim() || null,
          valuePaise: parsedPaise!,
          isLiquid,
          notes: notes.trim() || null,
        });
        if (!res.ok) {
          setServerError(res.error || 'Failed to save asset');
          setIsSubmitting(false);
          return;
        }
      }
      closeAssetModal();
    } catch (err: any) {
      setServerError(err?.message || 'An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) return null;

  const currencySymbol = CURRENCY_SYMBOLS[user?.currency || 'INR'] || '₹';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="asset-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white dark:bg-stone-900 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 max-h-[92vh] flex flex-col overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />
            <h2 id="asset-modal-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {isEditing ? 'Edit Asset Valuation' : 'Add New Asset'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {serverError && (
            <div className="p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl">
              {serverError}
            </div>
          )}

          {/* Asset Name */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Asset Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
              }}
              placeholder="e.g. HDFC Salary Account, Zerodha Demat, Emergency Cash"
              className={`w-full px-3.5 py-2.5 rounded-xl border bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition ${
                fieldErrors.name
                  ? 'border-red-500 focus:ring-red-400'
                  : 'border-stone-300 dark:border-stone-700 focus:ring-emerald-500'
              }`}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.name}</p>
            )}
          </div>

          {/* Current Value */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Current Market Value ({currencySymbol}) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500 font-semibold text-base sm:text-sm">
                {currencySymbol}
              </span>
              <input
                type="number"
                step="any"
                min="0"
                value={valueInput}
                onChange={(e) => {
                  setValueInput(e.target.value);
                  if (fieldErrors.value) setFieldErrors((p) => ({ ...p, value: '' }));
                }}
                placeholder="0"
                className={`w-full pl-8 pr-3.5 py-2.5 rounded-xl border bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition font-medium ${
                  fieldErrors.value
                    ? 'border-red-500 focus:ring-red-400'
                    : 'border-stone-300 dark:border-stone-700 focus:ring-emerald-500'
                }`}
              />
            </div>
            {fieldErrors.value && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.value}</p>
            )}
          </div>

          {/* Asset Category */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Asset Category <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1 border border-stone-200 dark:border-stone-700/70 rounded-xl bg-stone-50/50 dark:bg-stone-800/20">
              {ASSET_CATEGORIES.map((cat) => {
                const isSelected = category === cat.id;
                const IconComponent = ICON_MAP[cat.icon] || Layers;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryChange(cat.id)}
                    className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs font-medium transition border ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 shadow-xs'
                        : 'border-transparent bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:border-stone-300 dark:hover:border-stone-600'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <IconComponent className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Institution / Platform */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Institution / Platform (Optional)
            </label>
            <input
              type="text"
              value={institutionOrPlatform}
              onChange={(e) => setInstitutionOrPlatform(e.target.value)}
              placeholder="e.g. HDFC Bank, Zerodha, SBI, Physical Locker"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition"
            />
          </div>

          {/* Liquid Asset Toggle */}
          <div className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/30 flex items-start gap-3">
            <input
              type="checkbox"
              id="is-liquid-toggle"
              checked={isLiquid}
              onChange={(e) => setIsLiquid(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-stone-300 dark:border-stone-700 dark:bg-stone-800"
            />
            <div className="text-xs">
              <label htmlFor="is-liquid-toggle" className="font-semibold text-stone-800 dark:text-stone-200 cursor-pointer">
                Liquid Asset
              </label>
              <p className="text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                Count towards emergency runway and liquid net worth (can be readily converted to cash in 24-48 hours without major penalty).
              </p>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Account suffix, maturity date, locker number, or details..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition resize-none"
            />
          </div>

          {/* Submit / Cancel Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-100 dark:border-stone-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 text-sm font-semibold transition disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-md shadow-emerald-600/20 transition disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Saving...</span>
              ) : isEditing ? (
                <span>Save Changes</span>
              ) : (
                <span>Add Asset</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
