import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Download,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  downloadDriveBackup,
  DriveBackupFile,
  getValidDriveAccessToken,
  listDriveBackups,
} from '../../lib/googleDriveService';
import { validateJSONBackup } from '../../lib/importExport';

interface DriveRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
}

export const DriveRestoreModal: React.FC<DriveRestoreModalProps> = ({
  isOpen,
  onClose,
  clientId,
}) => {
  const { user, restoreWorkspace } = useFinance();

  const [files, setFiles] = useState<DriveBackupFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<DriveBackupFile | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setError(null);
      return;
    }

    const loadFiles = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getValidDriveAccessToken(clientId, user?.email);
        const list = await listDriveBackups(token);
        setFiles(list);
        if (list.length > 0) {
          setSelectedFile(list[0]);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to list backups from Google Drive');
      } finally {
        setLoading(false);
      }
    };

    void loadFiles();
  }, [isOpen, clientId, user?.email]);

  if (!isOpen) return null;

  const handleConfirmRestore = async () => {
    if (!selectedFile || restoring) return;

    setRestoring(true);
    setError(null);
    try {
      const token = await getValidDriveAccessToken(clientId, user?.email);
      const backupJson = await downloadDriveBackup(token, selectedFile.id);
      const validation = validateJSONBackup(JSON.stringify(backupJson));

      if (!validation.isValid) {
        setError(validation.error || 'The backup file is corrupt or invalid.');
        return;
      }

      const res = await restoreWorkspace(validation.data, restoreMode);
      if (res.ok) {
        onClose();
      } else {
        setError(res.error || 'Failed to restore workspace.');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to download or restore backup.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !restoring) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-white">
                Backups in Google Drive
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Folder: CashFlow Backups
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={restoring}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-stone-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <p className="text-xs">Fetching backups from Google Drive...</p>
            </div>
          ) : files.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                No backups found in Google Drive yet
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto">
                Click "Back Up Now" in Settings to create your first cloud backup snapshot.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Select a Backup to Restore ({files.length} available)
              </span>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {files.map((file) => {
                  const isSelected = selectedFile?.id === file.id;
                  const isLatest = file.name === 'cashflow-backup-latest.json';
                  const dateStr = new Date(file.createdTime).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={file.id}
                      onClick={() => setSelectedFile(file)}
                      className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 shadow-xs'
                          : 'border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 bg-white dark:bg-[#14161B]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-stone-900 dark:text-white truncate">
                            {file.name}
                          </p>
                          {isLatest && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                              Latest
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          {dateStr}
                          {file.size ? ` • ${(file.size / 1024).toFixed(1)} KB` : ''}
                        </p>
                      </div>

                      <div className="shrink-0">
                        <input
                          type="radio"
                          name="driveBackupFile"
                          checked={isSelected}
                          onChange={() => setSelectedFile(file)}
                          className="text-emerald-600 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mode choice when file is selected */}
              {selectedFile && (
                <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Restore Mode for "{selectedFile.name}"
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label
                      className={`p-3 rounded-xl border cursor-pointer flex flex-col justify-between text-left transition ${
                        restoreMode === 'merge'
                          ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
                          : 'border-stone-200 dark:border-stone-800 hover:border-stone-300'
                      }`}
                    >
                      <span className="text-xs font-bold text-stone-900 dark:text-white">
                        Merge (Safe)
                      </span>
                      <p className="text-[10px] text-stone-500 mt-0.5">
                        Adds missing transactions without deleting existing records.
                      </p>
                    </label>

                    <label
                      className={`p-3 rounded-xl border cursor-pointer flex flex-col justify-between text-left transition ${
                        restoreMode === 'replace'
                          ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/30'
                          : 'border-stone-200 dark:border-stone-800 hover:border-stone-300'
                      }`}
                    >
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-400">
                        Full Replace
                      </span>
                      <p className="text-[10px] text-stone-500 mt-0.5">
                        Wipes current data and restores the exact state of this file.
                      </p>
                    </label>
                  </div>

                  {restoreMode === 'replace' && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>Warning: Any records created after this backup will be removed.</span>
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
            disabled={restoring}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmRestore}
            disabled={!selectedFile || restoring}
            className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition ${
              restoreMode === 'replace'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {restoring ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>
              {restoring
                ? 'Restoring from Drive...'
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
export default DriveRestoreModal;

