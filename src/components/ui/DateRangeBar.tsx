import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import { DateRangePreset } from '../../types/finance';
import { useFinance } from '../../context/FinanceContext';

const PRESETS: { id: DateRangePreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'last_3_months', label: '3 Months' },
  { id: 'this_year', label: 'This Year' },
  { id: 'all_time', label: 'All Time' },
];

export const DateRangeBar: React.FC = () => {
  const { dateRange, setPresetDateRange, setCustomDateRange, formatDate } = useFinance();
  const [showCustom, setShowCustom] = useState(dateRange.preset === 'custom');
  const [customStart, setCustomStart] = useState(dateRange.startDate);
  const [customEnd, setCustomEnd] = useState(dateRange.endDate);

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (customStart && customEnd) {
      setCustomDateRange(customStart, customEnd);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="no-scrollbar flex items-center gap-1 p-1 rounded-xl bg-stone-200/60 dark:bg-[#181B22] border border-stone-200/80 dark:border-stone-800 overflow-x-auto max-w-full">
        {PRESETS.map((p) => {
          const active = dateRange.preset === p.id && !showCustom;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setShowCustom(false);
                setPresetDateRange(p.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                active
                  ? 'bg-white dark:bg-[#242933] text-stone-900 dark:text-stone-100 shadow-subtle'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              {p.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setShowCustom(true);
            setCustomStart(
              dateRange.preset === 'all_time' ? '2026-10-01' : dateRange.startDate
            );
            setCustomEnd(
              dateRange.preset === 'all_time' ? '2026-10-29' : dateRange.endDate
            );
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all ${
            showCustom || dateRange.preset === 'custom'
              ? 'bg-white dark:bg-[#242933] text-stone-900 dark:text-stone-100 shadow-subtle'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          Custom
        </button>
      </div>

      {showCustom ? (
        <form onSubmit={handleApplyCustom} className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Start date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
          />
          <span className="text-xs text-stone-400">to</span>
          <input
            type="date"
            aria-label="End date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#14161B] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-900 text-white dark:bg-emerald-600 hover:opacity-90 transition-opacity"
          >
            Apply
          </button>
        </form>
      ) : (
        <div className="text-xs font-medium text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-stone-400" />
          <span>
            {dateRange.preset === 'all_time'
              ? 'All historical records'
              : `${formatDate(dateRange.startDate)} — ${formatDate(dateRange.endDate)}`}
          </span>
        </div>
      )}
    </div>
  );
};

