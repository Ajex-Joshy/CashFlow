import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CSVParseResult, parseTransactionsCSV } from '../../lib/importExport';

interface ImportCSVModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportCSVModal: React.FC<ImportCSVModalProps> = ({ isOpen, onClose }) => {
  const { categories, importTransactions, formatCurrency } = useFinance();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<CSVParseResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [showInvalid, setShowInvalid] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setParseError(null);
    setParseResult(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const result = parseTransactionsCSV(text, categories);
        if (result.validRows.length === 0 && result.invalidRows.length === 0) {
          setParseError('The uploaded CSV file is empty.');
        } else if (result.validRows.length === 0) {
          setParseError('No valid transaction rows found in the CSV. Please check date and amount formats.');
          setParseResult(result);
        } else {
          setParseResult(result);
        }
      } catch (err: any) {
        setParseError(`Failed to parse CSV: ${err?.message || 'Invalid format'}`);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!parseResult || parseResult.validRows.length === 0 || isImporting) return;

    setIsImporting(true);
    try {
      const res = await importTransactions(
        parseResult.validRows.map((r) => ({
          type: r.type,
          title: r.title,
          amountPaise: r.amountPaise,
          transactionDate: r.transactionDate,
          categoryId: r.categoryId,
          incomeSource: r.incomeSource,
          paymentMethod: r.paymentMethod,
          mealSlot: r.mealSlot,
          placeName: r.placeName,
          notes: r.notes,
        }))
      );

      if (res.ok) {
        onClose();
      } else {
        setParseError(res.error || 'Failed to import transactions');
      }
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Import Transactions (CSV)
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Upload CashFlow CSV or spreadsheet records.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* File Picker Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-stone-200 dark:border-stone-800 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-stone-50/50 dark:bg-stone-850/50 group"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-white dark:bg-stone-800 text-stone-400 group-hover:text-emerald-600 flex items-center justify-center mx-auto shadow-xs transition-colors">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-stone-900 dark:text-white mt-3">
              {fileName ? fileName : 'Click or drop a .csv file here'}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Supports standard CashFlow export or general Date, Title, Category, Amount format.
            </p>
          </div>

          {parseError && (
            <div className="p-3 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Parsed Summary Stats */}
          {parseResult && parseResult.validRows.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/70 dark:border-stone-800">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    Ready to Import
                  </span>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {parseResult.validRows.length} rows
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/70 dark:border-stone-800">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    Total Expense
                  </span>
                  <p className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                    {formatCurrency(parseResult.totalExpensePaise)}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/70 dark:border-stone-800">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    Total Income
                  </span>
                  <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    {formatCurrency(parseResult.totalIncomePaise)}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/70 dark:border-stone-800">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    Skipped / Errors
                  </span>
                  <p className="text-lg font-bold text-stone-700 dark:text-stone-300 mt-0.5">
                    {parseResult.invalidRows.length} rows
                  </p>
                </div>
              </div>

              {/* Data Preview Table (First 5 records) */}
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400 block mb-2">
                  Preview (First 5 Rows)
                </span>
                <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 dark:bg-stone-800 text-stone-500 border-b border-stone-200 dark:border-stone-700">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Type</th>
                        <th className="p-2.5">Title</th>
                        <th className="p-2.5">Category / Source</th>
                        <th className="p-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {parseResult.validRows.slice(0, 5).map((r, idx) => (
                        <tr key={idx} className="hover:bg-stone-50/50 dark:hover:bg-stone-850/50">
                          <td className="p-2.5 font-medium text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {r.transactionDate}
                          </td>
                          <td className="p-2.5">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                r.type === 'expense'
                                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {r.type === 'expense' ? (
                                <ArrowUpRight className="w-3 h-3" />
                              ) : (
                                <ArrowDownLeft className="w-3 h-3" />
                              )}
                              {r.type}
                            </span>
                          </td>
                          <td className="p-2.5 font-medium text-stone-900 dark:text-white max-w-[160px] truncate">
                            {r.title}
                          </td>
                          <td className="p-2.5 text-stone-600 dark:text-stone-400 max-w-[140px] truncate">
                            {r.type === 'expense' ? r.categoryName || 'Miscellaneous' : r.incomeSource}
                          </td>
                          <td className="p-2.5 text-right font-bold tabular-nums text-stone-900 dark:text-white">
                            {formatCurrency(r.amountPaise)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Invalid Rows Disclosure */}
              {parseResult.invalidRows.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowInvalid((s) => !s)}
                    className="text-xs text-rose-600 dark:text-rose-400 font-medium hover:underline flex items-center gap-1"
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    {showInvalid ? 'Hide' : 'Show'} {parseResult.invalidRows.length} invalid/skipped rows
                  </button>
                  {showInvalid && (
                    <div className="mt-2 p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 max-h-36 overflow-y-auto text-xs space-y-1">
                      {parseResult.invalidRows.map((inv, idx) => (
                        <p key={idx} className="text-rose-700 dark:text-rose-300">
                          <strong>Line {inv.index}:</strong> {inv.error} ({inv.title})
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-6 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmImport}
            disabled={!parseResult || parseResult.validRows.length === 0 || isImporting}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50 transition"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {isImporting
                ? 'Importing...'
                : `Import ${parseResult?.validRows.length || 0} Transactions`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
export default ImportCSVModal;
