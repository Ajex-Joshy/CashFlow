import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  FileCode,
  Layers,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { JSONBackupValidation, validateJSONBackup } from '../../lib/importExport';

interface RestoreBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RestoreBackupModal: React.FC<RestoreBackupModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { restoreWorkspace } = useFinance();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [validation, setValidation] = useState<JSONBackupValidation | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [isRestoring, setIsRestoring] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setErrorMessage(null);
    setValidation(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const res = validateJSONBackup(text);
        if (!res.isValid) {
          setErrorMessage(res.error || 'Invalid backup file structure.');
        } else {
          setValidation(res);
        }
      } catch (err: any) {
        setErrorMessage(`Failed to read file: ${err?.message || 'Syntax error'}`);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = async () => {
    if (!validation || !validation.isValid || isRestoring) return;

    setIsRestoring(true);
    setErrorMessage(null);
    try {
      const res = await restoreWorkspace(validation.data, restoreMode);
      if (res.ok) {
        onClose();
      } else {
        setErrorMessage(res.error || 'Failed to restore workspace');
      }
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isRestoring) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Restore Workspace Backup
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Upload a previously saved CashFlow .json backup.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isRestoring}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* File Upload Zone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-stone-200 dark:border-stone-800 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-stone-50/50 dark:bg-stone-850/50 group"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-white dark:bg-stone-800 text-stone-400 group-hover:text-blue-600 flex items-center justify-center mx-auto shadow-xs transition-colors">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-stone-900 dark:text-white mt-3">
              {fileName ? fileName : 'Click or drop a .json backup file here'}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              File format: ledgerly-backup-*.json
            </p>
          </div>

          {errorMessage && (
            <div className="p-3 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Backup Summary Content */}
          {validation && validation.isValid && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#1C1F26] border border-stone-200/70 dark:border-stone-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>Export Timestamp</span>
                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                    {validation.exportedAt
                      ? new Date(validation.exportedAt).toLocaleString('en-IN')
                      : 'Not specified'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-stone-200/60 dark:border-stone-800 text-center">
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-semibold">Transactions</span>
                    <p className="text-sm font-bold text-stone-900 dark:text-white">
                      {validation.transactionCount}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-semibold">Categories</span>
                    <p className="text-sm font-bold text-stone-900 dark:text-white">
                      {validation.categoryCount}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-semibold">Assets</span>
                    <p className="text-sm font-bold text-stone-900 dark:text-white">
                      {validation.assetCount}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-400 uppercase font-semibold">Debts</span>
                    <p className="text-sm font-bold text-stone-900 dark:text-white">
                      {validation.liabilityCount}
                    </p>
                  </div>
                </div>
              </div>

              {/* Restore Mode Radio */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  Restore Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className={`p-3.5 rounded-xl border cursor-pointer flex flex-col justify-between transition ${
                      restoreMode === 'merge'
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-stone-200 dark:border-stone-800 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-900 dark:text-white">
                        Merge (Safe)
                      </span>
                      <input
                        type="radio"
                        name="restoreMode"
                        checked={restoreMode === 'merge'}
                        onChange={() => setRestoreMode('merge')}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                      Adds missing records from backup without deleting existing transactions.
                    </p>
                  </label>

                  <label
                    className={`p-3.5 rounded-xl border cursor-pointer flex flex-col justify-between transition ${
                      restoreMode === 'replace'
                        ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/30'
                        : 'border-stone-200 dark:border-stone-800 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-400">
                        Full Replace
                      </span>
                      <input
                        type="radio"
                        name="restoreMode"
                        checked={restoreMode === 'replace'}
                        onChange={() => setRestoreMode('replace')}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                      Clears current data and replaces everything with the backup file.
                    </p>
                  </label>
                </div>
              </div>

              {restoreMode === 'replace' && (
                <div className="p-3 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Warning: Full Replace will wipe out any new transactions created after this backup was exported.
                  </span>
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
            disabled={isRestoring}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmRestore}
            disabled={!validation || !validation.isValid || isRestoring}
            className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition ${
              restoreMode === 'replace'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {isRestoring
                ? 'Restoring Workspace...'
                : restoreMode === 'replace'
                ? 'Confirm Full Replace'
                : 'Restore & Merge'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
export default RestoreBackupModal;

