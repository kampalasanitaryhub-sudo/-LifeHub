import React, { useState } from 'react';
import { Check, Copy, Download, FolderPlus, Save } from 'lucide-react';
import type { WritingToolId } from '../../../types/writing';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { DEFAULT_WRITING_FOLDERS, downloadTextFile } from '../../../utils/writingStorage';

interface WritingWorkspaceBarProps {
  toolId: WritingToolId;
  defaultTitle: string;
  defaultFolder: string;
  content: string;
  onLoadDraft?: (text: string, docId: string, docTitle: string) => void;
  downloadFilename?: string;
  extraActions?: React.ReactNode;
}

export const WritingWorkspaceBar: React.FC<WritingWorkspaceBarProps> = ({
  toolId,
  defaultTitle,
  defaultFolder,
  content,
  onLoadDraft,
  downloadFilename = 'lifehub-writing.txt',
  extraActions,
}) => {
  const { writingDocuments, saveWritingDocument } = useWorkspace();
  const [title, setTitle] = useState(defaultTitle);
  const [folder, setFolder] = useState(defaultFolder);
  const [customFolder, setCustomFolder] = useState('');
  const [addingFolder, setAddingFolder] = useState(false);
  const [activeDocId, setActiveDocId] = useState<string | undefined>(undefined);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const folders = Array.from(
    new Set([...DEFAULT_WRITING_FOLDERS, ...writingDocuments.map((d) => d.folder), folder])
  );

  const handleSave = async () => {
    if (!content.trim() || saving) return;
    setSaving(true);
    try {
      const targetFolder =
        addingFolder && customFolder.trim() ? customFolder.trim().slice(0, 50) : folder;
      const saved = await saveWritingDocument({
        id: activeDocId,
        title: title.trim() || defaultTitle,
        folder: targetFolder,
        toolId,
        content,
        favorite: false,
      });
      setActiveDocId(saved.id);
      setFolder(saved.folder);
      setAddingFolder(false);
      setCustomFolder('');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    if (!content.trim()) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-4 space-y-3 no-print">
      <div className="grid gap-2.5 sm:grid-cols-12 items-end">
        <label className="sm:col-span-5 block">
          <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Draft Title (Shared Workspace)
          </span>
          <input
            type="text"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={defaultTitle}
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
          />
        </label>

        <div className="sm:col-span-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Folder
            </span>
            <button
              type="button"
              onClick={() => setAddingFolder((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <FolderPlus className="h-3 w-3" />
              {addingFolder ? 'Pick existing' : 'New folder'}
            </button>
          </div>
          {addingFolder ? (
            <input
              type="text"
              maxLength={50}
              value={customFolder}
              onChange={(e) => setCustomFolder(e.target.value)}
              placeholder="e.g. Client Pitch"
              className="mt-1 w-full rounded-xl border border-blue-500 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          ) : (
            <select
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="sm:col-span-3 flex flex-wrap sm:justify-end gap-2">
          <button
            type="button"
            disabled={!content.trim() || saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 transition"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : activeDocId ? 'Update Draft' : 'Save Draft'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!content.trim()}
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500 disabled:opacity-40"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Text'}
          </button>
          <button
            type="button"
            disabled={!content.trim()}
            onClick={() => downloadTextFile(content, downloadFilename)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Download .TXT
          </button>
          {extraActions}
        </div>

        {onLoadDraft && writingDocuments.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const doc = writingDocuments.find((d) => d.id === e.target.value);
              if (doc) {
                setActiveDocId(doc.id);
                setTitle(doc.title);
                setFolder(doc.folder);
                onLoadDraft(doc.content, doc.id, doc.title);
              }
            }}
            aria-label="Load saved draft"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 max-w-[230px]"
          >
            <option value="">Reopen saved draft ({writingDocuments.length})...</option>
            {writingDocuments.map((d) => (
              <option key={d.id} value={d.id}>
                [{d.folder}] {d.title} ({d.wordCount}w)
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
};
