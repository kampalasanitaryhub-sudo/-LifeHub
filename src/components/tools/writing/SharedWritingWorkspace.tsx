import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FilePlus2,
  FileText,
  Folder,
  FolderPlus,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { analyzeWordStats } from '../../../utils/writingEngines';
import {
  consumePendingWritingLaunch,
  DEFAULT_WRITING_FOLDERS,
  downloadTextFile,
  downloadWritingPdf,
} from '../../../utils/writingStorage';

interface SharedWritingWorkspaceProps {
  onOpenInTool?: (toolId: string, content: string, title: string) => void;
}

export const SharedWritingWorkspace: React.FC<SharedWritingWorkspaceProps> = ({
  onOpenInTool,
}) => {
  const {
    user,
    writingDocuments,
    saveWritingDocument,
    toggleWritingDocumentFavorite,
    deleteWritingDocument,
  } = useWorkspace();

  const [activeDocId, setActiveDocId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('Untitled Draft');
  const [folder, setFolder] = useState('General');
  const [content, setContent] = useState('');
  const [favorite, setFavorite] = useState(false);

  const [selectedFolderFilter, setSelectedFolderFilter] = useState<string>('ALL');
  const [docSearch, setDocSearch] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const pending = consumePendingWritingLaunch('shared-workspace');
    if (pending?.documentId) {
      const target = writingDocuments.find((d) => d.id === pending.documentId);
      if (target) {
        setActiveDocId(target.id);
        setTitle(target.title);
        setFolder(target.folder);
        setContent(target.content);
        setFavorite(target.favorite);
      }
    }
  }, [writingDocuments]);

  const allFolders = useMemo(() => {
    const set = new Set<string>([...DEFAULT_WRITING_FOLDERS, folder]);
    writingDocuments.forEach((d) => {
      if (d.folder.trim()) set.add(d.folder.trim());
    });
    return Array.from(set);
  }, [folder, writingDocuments]);

  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return writingDocuments.filter((doc) => {
      if (selectedFolderFilter !== 'ALL' && doc.folder !== selectedFolderFilter) return false;
      if (!q) return true;
      return `${doc.title} ${doc.folder} ${doc.content}`.toLowerCase().includes(q);
    });
  }, [docSearch, selectedFolderFilter, writingDocuments]);

  const stats = useMemo(() => analyzeWordStats(content), [content]);

  const startNewDocument = () => {
    setActiveDocId(undefined);
    setTitle('Untitled Draft');
    setFolder(selectedFolderFilter !== 'ALL' ? selectedFolderFilter : 'General');
    setContent('');
    setFavorite(false);
  };

  const openDocument = (docId: string) => {
    const found = writingDocuments.find((d) => d.id === docId);
    if (!found) return;
    setActiveDocId(found.id);
    setTitle(found.title);
    setFolder(found.folder);
    setContent(found.content);
    setFavorite(found.favorite);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const saved = await saveWritingDocument({
        id: activeDocId,
        title: title.trim() || 'Untitled Draft',
        folder: folder.trim() || 'General',
        toolId: 'shared-workspace',
        content,
        favorite,
      });
      setActiveDocId(saved.id);
    } finally {
      setSaving(false);
    }
  };

  const handleAddFolder = () => {
    const clean = newFolderName.trim().slice(0, 50);
    if (!clean) return;
    setFolder(clean);
    setSelectedFolderFilter(clean);
    setNewFolderName('');
    setShowNewFolderInput(false);
  };

  const handleCopy = async () => {
    if (!content.trim()) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 sm:p-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Shared Writing Workspace
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user
              ? 'Signed-in sync enabled: private drafts & folders sync securely to your Google account and local IndexedDB.'
              : 'Guest mode enabled: drafts & folders save privately inside your browser IndexedDB.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={startNewDocument}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <FilePlus2 className="h-3.5 w-3.5" /> New Document
          </button>
          <button
            type="button"
            onClick={() => setShowNewFolderInput((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <FolderPlus className="h-3.5 w-3.5" /> New Folder
          </button>
        </div>
      </div>

      {showNewFolderInput && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-500/40 bg-blue-50/50 dark:bg-blue-950/30 p-3">
          <input
            type="text"
            maxLength={50}
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Enter folder name (e.g. Client Proposals)..."
            className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={handleAddFolder}
            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white"
          >
            Create & Select
          </button>
          <button
            type="button"
            onClick={() => setShowNewFolderInput(false)}
            className="p-1.5 text-slate-400 hover:text-slate-600"
            aria-label="Cancel folder creation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Folders, Search & Saved Drafts */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder="Search saved documents..."
              aria-label="Search saved writing documents"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedFolderFilter('ALL')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                selectedFolderFilter === 'ALL'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              All ({writingDocuments.length})
            </button>
            {allFolders.map((fName) => {
              const count = writingDocuments.filter((d) => d.folder === fName).length;
              return (
                <button
                  key={fName}
                  type="button"
                  onClick={() => setSelectedFolderFilter(fName)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                    selectedFolderFilter === fName
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Folder className="h-3 w-3" /> {fName} ({count})
                </button>
              );
            })}
          </div>

          <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            {filteredDocs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-5 text-center text-xs text-slate-500">
                No saved drafts match this filter yet. Write on the right and click Save Draft!
              </div>
            ) : (
              filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className={`rounded-xl border p-3 transition space-y-1.5 ${
                    activeDocId === doc.id
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openDocument(doc.id)}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {doc.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {doc.folder} · {doc.wordCount} words · {doc.charCount} chars
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleWritingDocumentFavorite(doc.id)}
                        aria-label={`Favorite ${doc.title}`}
                        className={`p-1 rounded ${doc.favorite ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'}`}
                      >
                        <Star className={`h-3.5 w-3.5 ${doc.favorite ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteWritingDocument(doc.id);
                          if (activeDocId === doc.id) startNewDocument();
                        }}
                        aria-label={`Delete ${doc.title}`}
                        className="p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Workspace Editor */}
        <div className="lg:col-span-8 space-y-3">
          <div className="grid gap-3 sm:grid-cols-12">
            <label className="sm:col-span-7 block">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Document Title
              </span>
              <input
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
              />
            </label>
            <label className="sm:col-span-5 block">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Assign Folder
              </span>
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {allFolders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <textarea
            rows={12}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Start typing or paste text into your Shared Writing Workspace..."
            className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {stats.words} words · {stats.charsWithSpaces} chars ({stats.charsWithoutSpaces} no spaces) · ~{stats.readingLabel} read
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : activeDocId ? 'Save Changes' : 'Save Draft'}
              </button>
              <button
                type="button"
                disabled={!content.trim()}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                disabled={!content.trim()}
                onClick={() => downloadTextFile(content, `${(title || 'draft').toLowerCase().replace(/\s+/g, '-')}.txt`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" /> .TXT
              </button>
              <button
                type="button"
                disabled={!content.trim()}
                onClick={() => downloadWritingPdf(title || 'Writing Draft', content, `${title || 'draft'}.pdf`, `Folder: ${folder}`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              >
                <FileText className="h-3.5 w-3.5" /> PDF
              </button>
              {onOpenInTool && content.trim() && (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) onOpenInTool(e.target.value, content, title);
                  }}
                  aria-label="Open draft inside another tool"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Open in Tool...</option>
                  <option value="grammar-checker">Grammar Checker</option>
                  <option value="text-formatter">Text Formatter</option>
                  <option value="word-counter">Word Counter</option>
                  <option value="paragraph-summarizer">Paragraph Summarizer</option>
                  <option value="sentence-rewriter">Sentence Rewriter</option>
                  <option value="text-translator">Text Translator</option>
                </select>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
