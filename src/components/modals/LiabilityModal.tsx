import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Car,
  CreditCard,
  GraduationCap,
  Home,
  Layers,
  Receipt,
  ShoppingBag,
  UserCheck,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CURRENCY_SYMBOLS, paiseToInputString, parseAmountToPaise } from '../../lib/money';
import { LIABILITY_CATEGORIES } from '../../lib/constants';
import type { LiabilityCategory } from '../../types/finance';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  CreditCard,
  ShoppingBag,
  Receipt,
  GraduationCap,
  Car,
  Home,
  UserCheck,
  Layers,
};

export const LiabilityModal: React.FC = () => {
  const { user, liabilityModal, closeLiabilityModal, createLiability, updateLiability } =
    useFinance();
  const { open, editingLiability } = liabilityModal;
  const isEditing = Boolean(editingLiability);

  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<LiabilityCategory>('credit_card');
  const [lenderOrInstitution, setLenderOrInstitution] = useState<string>('');
  const [currentBalanceInput, setCurrentBalanceInput] = useState<string>('');
  const [originalAmountInput, setOriginalAmountInput] = useState<string>('');
  const [interestRateInput, setInterestRateInput] = useState<string>('');
  const [monthlyEmiInput, setMonthlyEmiInput] = useState<string>('');
  const [dueDateDay, setDueDateDay] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    setFieldErrors({});
    setServerError(null);

    if (editingLiability) {
      setName(editingLiability.name || '');
      setCategory(editingLiability.category);
      setLenderOrInstitution(editingLiability.lenderOrInstitution || '');
      setCurrentBalanceInput(paiseToInputString(editingLiability.currentBalancePaise));
      setOriginalAmountInput(
        editingLiability.originalAmountPaise !== null && editingLiability.originalAmountPaise !== undefined
          ? paiseToInputString(editingLiability.originalAmountPaise)
          : ''
      );
      setInterestRateInput(
        editingLiability.interestRatePercent !== null && editingLiability.interestRatePercent !== undefined
          ? String(editingLiability.interestRatePercent)
          : ''
      );
      setMonthlyEmiInput(
        editingLiability.monthlyEmiPaise !== null && editingLiability.monthlyEmiPaise !== undefined
          ? paiseToInputString(editingLiability.monthlyEmiPaise)
          : ''
      );
      setDueDateDay(
        editingLiability.dueDateDay !== null && editingLiability.dueDateDay !== undefined
          ? String(editingLiability.dueDateDay)
          : ''
      );
      setNotes(editingLiability.notes || '');
    } else {
      setName('');
      setCategory('credit_card');
      setLenderOrInstitution('');
      setCurrentBalanceInput('');
      setOriginalAmountInput('');
      setInterestRateInput('');
      setMonthlyEmiInput('');
      setDueDateDay('');
      setNotes('');
    }

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, [open, editingLiability]);

  const handleClose = () => {
    if (isSubmitting) return;
    closeLiabilityModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    if (!trimmedName) {
      errors.name = 'Debt / liability name is required';
    } else if (trimmedName.length > 120) {
      errors.name = 'Name must be 120 characters or fewer';
    }

    const parsedBalance = parseAmountToPaise(currentBalanceInput);
    if (parsedBalance === null || parsedBalance < 0) {
      errors.currentBalance = 'Please enter a valid balance (₹0 or more)';
    }

    let parsedOriginalPaise: number | null = null;
    if (originalAmountInput.trim()) {
      parsedOriginalPaise = parseAmountToPaise(originalAmountInput);
      if (parsedOriginalPaise === null || parsedOriginalPaise < 0) {
        errors.originalAmount = 'Please enter a valid original amount';
      }
    }

    let parsedInterestRate: number | null = null;
    if (interestRateInput.trim()) {
      const rate = Number(interestRateInput);
      if (isNaN(rate) || rate < 0 || rate > 100) {
        errors.interestRate = 'Rate must be between 0% and 100%';
      } else {
        parsedInterestRate = rate;
      }
    }

    let parsedEmiPaise: number | null = null;
    if (monthlyEmiInput.trim()) {
      parsedEmiPaise = parseAmountToPaise(monthlyEmiInput);
      if (parsedEmiPaise === null || parsedEmiPaise < 0) {
        errors.monthlyEmi = 'Please enter a valid EMI amount';
      }
    }

    let parsedDay: number | null = null;
    if (dueDateDay.trim()) {
      const day = parseInt(dueDateDay, 10);
      if (isNaN(day) || day < 1 || day > 31) {
        errors.dueDateDay = 'Due day must be between 1 and 31';
      } else {
        parsedDay = day;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEditing && editingLiability) {
        const res = await updateLiability(editingLiability.id, {
          name: trimmedName,
          category,
          lenderOrInstitution: lenderOrInstitution.trim() || null,
          currentBalancePaise: parsedBalance!,
          originalAmountPaise: parsedOriginalPaise,
          interestRatePercent: parsedInterestRate,
          monthlyEmiPaise: parsedEmiPaise,
          dueDateDay: parsedDay,
          notes: notes.trim() || null,
        });
        if (!res.ok) {
          setServerError(res.error || 'Failed to update liability');
          setIsSubmitting(false);
          return;
        }
      } else {
        const res = await createLiability({
          name: trimmedName,
          category,
          lenderOrInstitution: lenderOrInstitution.trim() || null,
          currentBalancePaise: parsedBalance!,
          originalAmountPaise: parsedOriginalPaise,
          interestRatePercent: parsedInterestRate,
          monthlyEmiPaise: parsedEmiPaise,
          dueDateDay: parsedDay,
          notes: notes.trim() || null,
        });
        if (!res.ok) {
          setServerError(res.error || 'Failed to save liability');
          setIsSubmitting(false);
          return;
        }
      }
      closeLiabilityModal();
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
      aria-labelledby="liability-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white dark:bg-stone-900 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 max-h-[92vh] flex flex-col overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20" />
            <h2 id="liability-modal-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
              {isEditing ? 'Edit Liability / Debt' : 'Add Debt / Liability'}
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

          {/* Liability Name */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Liability Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
              }}
              placeholder="e.g. HDFC Credit Card, Student Loan, Borrowed from Rahul"
              className={`w-full px-3.5 py-2.5 rounded-xl border bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition ${
                fieldErrors.name
                  ? 'border-red-500 focus:ring-red-400'
                  : 'border-stone-300 dark:border-stone-700 focus:ring-rose-500'
              }`}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.name}</p>
            )}
          </div>

          {/* Current Balance */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Current Outstanding Balance ({currencySymbol}) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 dark:text-stone-500 font-semibold text-base sm:text-sm">
                {currencySymbol}
              </span>
              <input
                type="number"
                step="any"
                min="0"
                value={currentBalanceInput}
                onChange={(e) => {
                  setCurrentBalanceInput(e.target.value);
                  if (fieldErrors.currentBalance)
                    setFieldErrors((p) => ({ ...p, currentBalance: '' }));
                }}
                placeholder="0"
                className={`w-full pl-8 pr-3.5 py-2.5 rounded-xl border bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition font-medium ${
                  fieldErrors.currentBalance
                    ? 'border-red-500 focus:ring-red-400'
                    : 'border-stone-300 dark:border-stone-700 focus:ring-rose-500'
                }`}
              />
            </div>
            {fieldErrors.currentBalance && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.currentBalance}</p>
            )}
          </div>

          {/* Debt Category */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Liability Category <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1 border border-stone-200 dark:border-stone-700/70 rounded-xl bg-stone-50/50 dark:bg-stone-800/20">
              {LIABILITY_CATEGORIES.map((cat) => {
                const isSelected = category === cat.id;
                const IconComponent = ICON_MAP[cat.icon] || Layers;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center gap-2 p-2 rounded-lg text-left text-xs font-medium transition border ${
                      isSelected
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 shadow-xs'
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

          {/* Lender / Institution */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
              Lender / Creditor / Institution (Optional)
            </label>
            <input
              type="text"
              value={lenderOrInstitution}
              onChange={(e) => setLenderOrInstitution(e.target.value)}
              placeholder="e.g. HDFC Bank, SBI, Amazon, Brother, Friend"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition"
            />
          </div>

          {/* Optional Loan Specific Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Original Amount */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                Original Loan ({currencySymbol})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={originalAmountInput}
                onChange={(e) => setOriginalAmountInput(e.target.value)}
                placeholder="Sanctioned amount"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition"
              />
            </div>

            {/* Interest Rate */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                Interest Rate (% p.a.)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={interestRateInput}
                onChange={(e) => setInterestRateInput(e.target.value)}
                placeholder="e.g. 10.5"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition"
              />
            </div>

            {/* Monthly EMI */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                Monthly EMI ({currencySymbol})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={monthlyEmiInput}
                onChange={(e) => setMonthlyEmiInput(e.target.value)}
                placeholder="Monthly payment"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition"
              />
            </div>

            {/* Due Date Day */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-300 mb-1.5">
                Payment Due Day (1 - 31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDateDay}
                onChange={(e) => setDueDateDay(e.target.value)}
                placeholder="e.g. 5 for 5th of month"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition"
              />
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
              placeholder="Loan account number, settlement terms, or due date reminders..."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white dark:focus:bg-stone-900 text-base sm:text-sm transition resize-none"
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
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-md shadow-rose-600/20 transition disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Saving...</span>
              ) : isEditing ? (
                <span>Save Changes</span>
              ) : (
                <span>Add Liability</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

