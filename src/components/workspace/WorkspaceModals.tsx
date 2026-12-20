import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Copy,
  Check,
  Download,
  Folder,
  FolderPlus,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { WorkspaceFolderRecord } from '../../types/workspace';
import { getFolderAccentClasses } from './workspaceHelpers';

function renderInBody(node: React.ReactElement): React.ReactNode {
  if (typeof document === 'undefined') return node;
  return createPortal(node, document.body);
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
}

export const ConfirmActionModal: React.FC<{
  state: ConfirmDialogState | null;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const { t } = useWorkspace();
  const [busy, setBusy] = useState(false);

  if (!state) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await state.onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return renderInBody(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ws-confirm-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <h3
              id="ws-confirm-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              {state.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
          {state.message}
        </p>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:bg-slate-50 dark:hover:bg-[#172C49]"
          >
            {t.commonCancel}
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={busy}
            className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? t.commonLoading : state.confirmLabel || t.commonDelete}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface RenameDialogState {
  title: string;
  currentName: string;
  maxLength?: number;
  onSave: (newName: string) => Promise<void> | void;
}

export const RenameItemModal: React.FC<{
  state: RenameDialogState | null;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const { t } = useWorkspace();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state) setValue(state.currentName);
  }, [state]);

  if (!state) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await state.onSave(trimmed);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return renderInBody(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ws-rename-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h3
            id="ws-rename-title"
            className="font-display text-base font-bold text-slate-900 dark:text-white"
          >
            {state.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <input
          type="text"
          value={value}
          maxLength={state.maxLength || 120}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
          placeholder={t.commonRename}
          className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
        />
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]"
          >
            {t.commonCancel}
          </button>
          <button
            type="submit"
            disabled={busy || !value.trim()}
            className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? t.commonSaving : t.commonSave}
          </button>
        </div>
      </form>
    </div>
  );
};

export interface AssignFolderState {
  itemKey: string;
  itemTitle: string;
}

export const AssignFolderModal: React.FC<{
  state: AssignFolderState | null;
  folders: WorkspaceFolderRecord[];
  currentFolderId: string | null;
  onAssign: (itemKey: string, folderId: string | null) => Promise<void>;
  onCreateAndAssign: (name: string, itemKey: string) => Promise<void>;
  onClose: () => void;
}> = ({ state, folders, currentFolderId, onAssign, onCreateAndAssign, onClose }) => {
  const { t } = useWorkspace();
  const [newFolderName, setNewFolderName] = useState('');
  const [busy, setBusy] = useState(false);

  if (!state) return null;

  const handleSelect = async (folderId: string | null) => {
    setBusy(true);
    try {
      await onAssign(state.itemKey, folderId);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) return;
    setBusy(true);
    try {
      await onCreateAndAssign(clean, state.itemKey);
      setNewFolderName('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return renderInBody(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ws-folder-assign-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id="ws-folder-assign-title"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              {t.wsNavFolders}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate mt-0.5">
              {state.itemTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-60 overflow-y-auto space-y-1.5 pe-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSelect(null)}
            className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
              currentFolderId === null
                ? 'border-[#2878FF] bg-[#2878FF]/10 text-[#2878FF] dark:text-[#66A3FF]'
                : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]/50'
            }`}
          >
            <span>Unfiled (No Folder)</span>
            {currentFolderId === null && <Check className="h-3.5 w-3.5" />}
          </button>

          {folders.map((folder) => {
            const active = currentFolderId === folder.id;
            return (
              <button
                key={folder.id}
                type="button"
                disabled={busy}
                onClick={() => void handleSelect(folder.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#2878FF] bg-[#2878FF]/10 text-[#2878FF] dark:text-[#66A3FF]'
                    : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]/50'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-lg border shrink-0 ${getFolderAccentClasses(
                      folder.accent
                    )}`}
                  >
                    <Folder className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate">{folder.name}</span>
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                  {folder.itemKeys.length}
                </span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleCreate} className="pt-2 border-t border-slate-200 dark:border-[#2878FF]/20 flex gap-2">
          <input
            type="text"
            value={newFolderName}
            maxLength={60}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder={t.wsNewFolderBtn}
            className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
          />
          <button
            type="submit"
            disabled={busy || !newFolderName.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3 py-2 text-xs font-semibold text-white disabled:opacity-45 shrink-0"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>{t.commonCreate}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export interface PreviewModalState {
  title: string;
  subtitle: string;
  imageUrl?: string;
  paletteColors?: string[];
  textContent?: string;
  openLabel?: string;
  onOpenTool?: () => void;
  downloadLabel?: string;
  onDownload?: () => Promise<void> | void;
}

export const PreviewItemModal: React.FC<{
  state: PreviewModalState | null;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const { t } = useWorkspace();
  const [copied, setCopied] = useState(false);

  if (!state) return null;

  const handleCopy = async () => {
    if (!state.textContent) return;
    try {
      await navigator.clipboard.writeText(state.textContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restriction
    }
  };

  return renderInBody(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ws-preview-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#2878FF]/20 px-5 py-4">
          <div className="min-w-0">
            <h3
              id="ws-preview-title"
              className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate"
            >
              {state.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8] mt-0.5">{state.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {state.imageUrl && (
            <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-100 dark:bg-[#081426] p-3 flex items-center justify-center">
              <img
                src={state.imageUrl}
                alt={state.title}
                className="max-h-[48vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          )}

          {state.paletteColors && state.paletteColors.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {state.paletteColors.map((hex) => (
                <div
                  key={hex}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 overflow-hidden bg-slate-50 dark:bg-[#172C49]"
                >
                  <div className="h-16 w-full" style={{ backgroundColor: hex }} />
                  <div className="px-3 py-2 text-xs font-mono font-semibold text-slate-700 dark:text-white">
                    {hex}
                  </div>
                </div>
              ))}
            </div>
          )}

          {state.textContent !== undefined && (
            <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#081426] p-4">
              <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                {state.textContent || 'No text content stored in this record.'}
              </pre>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 dark:border-[#2878FF]/20 px-5 py-3.5 bg-slate-50/70 dark:bg-[#081426]/60">
          {state.textContent && (
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? t.copiedLabel : t.copyLinkLabel}</span>
            </button>
          )}
          {state.onDownload && (
            <button
              type="button"
              onClick={() => void state.onDownload?.()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{state.downloadLabel || t.commonDownload}</span>
            </button>
          )}
          {state.onOpenTool && (
            <button
              type="button"
              onClick={() => {
                onClose();
                state.onOpenTool?.();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
            >
              <span>{state.openLabel || t.commonOpen}</span>
              <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export interface DeleteFolderModalState {
  folder: WorkspaceFolderRecord;
}

export const DeleteFolderModal: React.FC<{
  state: DeleteFolderModalState | null;
  folders: WorkspaceFolderRecord[];
  onConfirmMove: (folder: WorkspaceFolderRecord, targetFolderId: string | null) => Promise<void>;
  onConfirmDeleteAll: (folder: WorkspaceFolderRecord) => Promise<void>;
  onClose: () => void;
}> = ({ state, folders, onConfirmMove, onConfirmDeleteAll, onClose }) => {
  const { t } = useWorkspace();
  const [mode, setMode] = useState<'move' | 'delete-all'>('move');
  const [targetFolderId, setTargetFolderId] = useState<string>('UNFILED');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state) {
      setMode('move');
      setTargetFolderId('UNFILED');
      setBusy(false);
    }
  }, [state]);

  if (!state) return null;

  const { folder } = state;
  const itemCount = folder.itemKeys.length;
  const otherFolders = folders.filter((f) => f.id !== folder.id);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      if (mode === 'delete-all' && itemCount > 0) {
        await onConfirmDeleteAll(folder);
      } else {
        await onConfirmMove(folder, targetFolderId === 'UNFILED' ? null : targetFolderId);
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return renderInBody(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ws-delete-folder-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3
                id="ws-delete-folder-title"
                className="font-display text-base font-bold text-slate-900 dark:text-white"
              >
                Delete Folder “{folder.name}”
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                {itemCount} item{itemCount === 1 ? '' : 's'} currently inside this folder
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {itemCount === 0 ? (
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
            This folder is empty. Deleting it removes the folder without affecting any other Workspace items.
          </p>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-slate-600 dark:text-[#AFC4E8]">
              Choose what should happen to the {itemCount} item{itemCount === 1 ? '' : 's'} inside this folder:
            </p>

            <label
              className={`block cursor-pointer rounded-xl border p-3 transition ${
                mode === 'move'
                  ? 'border-[#2878FF] bg-[#2878FF]/8'
                  : 'border-slate-200 dark:border-[#2878FF]/20'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="radio"
                  name="delete-folder-mode"
                  checked={mode === 'move'}
                  onChange={() => setMode('move')}
                  className="mt-0.5 accent-[#2878FF]"
                />
                <div className="flex-1 space-y-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Move items out and keep them safe
                  </div>
                  {mode === 'move' && (
                    <select
                      aria-label="Destination folder for moved items"
                      value={targetFolderId}
                      onChange={(e) => setTargetFolderId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="UNFILED">Keep as Unfiled (Recommended)</option>
                      {otherFolders.map((f) => (
                        <option key={f.id} value={f.id}>
                          Move to folder: {f.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </label>

            <label
              className={`block cursor-pointer rounded-xl border p-3 transition ${
                mode === 'delete-all'
                  ? 'border-rose-500 bg-rose-500/8'
                  : 'border-slate-200 dark:border-[#2878FF]/20'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="radio"
                  name="delete-folder-mode"
                  checked={mode === 'delete-all'}
                  onChange={() => setMode('delete-all')}
                  className="mt-0.5 accent-rose-600"
                />
                <div>
                  <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    Delete folder and permanently delete all {itemCount} item{itemCount === 1 ? '' : 's'}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] mt-0.5">
                    Projects, documents, designs, AI creations, or cloud files inside will be removed permanently.
                  </p>
                </div>
              </div>
            </label>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:bg-slate-50 dark:hover:bg-[#172C49]"
          >
            {t.commonCancel}
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={busy}
            className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? t.commonLoading : t.commonDelete}
          </button>
        </div>
      </div>
    </div>
  );
};
