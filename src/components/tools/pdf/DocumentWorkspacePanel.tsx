import React, { useMemo, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  AlertTriangle,
  Check,
  Download,
  Edit3,
  Eye,
  FileImage,
  FileText,
  FolderOpen,
  Play,
  Search,
  Settings2,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import {
  detectDocumentSourceKind,
  formatDocumentSize,
  inspectAndExtractWordSource,
  inspectMagicSignature,
  validateDocumentFile,
  type StructuredDocBlock,
} from '../../../utils/pdfProcessing';
import {
  getLocalDocumentBlob,
  setPendingWorkspaceDocId,
  type DocumentHistoryRecord,
} from '../../../utils/pdfDocumentStorage';
import {
  downloadBlobFile,
  pdfjsLib,
  renderImageThumbUrl,
  renderPdfFirstPageThumb,
} from './PdfSharedUi';

interface DocumentWorkspacePanelProps {
  onOpenTool: (toolId: string) => void;
}

const TOOL_ACTIONS_BY_KIND: Record<
  DocumentHistoryRecord['sourceKind'],
  Array<{ id: string; label: string }>
> = {
  pdf: [
    { id: 'pdf-viewer', label: 'View / Search' },
    { id: 'pdf-compressor', label: 'Compress' },
    { id: 'pdf-splitter', label: 'Split' },
    { id: 'pdf-to-word', label: 'To Word' },
    { id: 'pdf-to-images', label: 'To Images' },
    { id: 'pdf-organizer', label: 'Organize' },
    { id: 'pdf-extractor', label: 'Extract Pages' },
    { id: 'pdf-rotator', label: 'Rotate' },
    { id: 'pdf-watermark', label: 'Watermark' },
    { id: 'pdf-page-numbers', label: 'Page Numbers' },
    { id: 'pdf-protector', label: 'Protect' },
    { id: 'pdf-unlocker', label: 'Unlock' },
    { id: 'pdf-signer', label: 'Sign' },
    { id: 'pdf-merger', label: 'Merge' },
  ],
  docx: [{ id: 'word-to-pdf', label: 'Convert to PDF' }],
  txt: [{ id: 'word-to-pdf', label: 'Convert to PDF' }],
  doc: [{ id: 'word-to-pdf', label: 'Inspect in Word to PDF' }],
  image: [{ id: 'images-to-pdf', label: 'Combine to PDF' }],
};

export const DocumentWorkspacePanel: React.FC<DocumentWorkspacePanelProps> = ({
  onOpenTool,
}) => {
  const {
    user,
    documentRecords,
    saveDocumentEntry,
    renameDocumentEntry,
    toggleDocumentFavorite,
    deleteDocumentEntry,
    documentPrefs,
    updateDocumentPrefs,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'all' | 'favorites' | 'completed' | 'errors'>('all');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);

  // Rename state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Preview Modal state
  const [previewDoc, setPreviewDoc] = useState<DocumentHistoryRecord | null>(null);
  const [previewMode, setPreviewMode] = useState<'pdf' | 'blocks' | 'image' | 'error' | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [previewBlocks, setPreviewBlocks] = useState<StructuredDocBlock[]>([]);
  const [previewPdfPageCount, setPreviewPdfPageCount] = useState(0);
  const [previewPdfPage, setPreviewPdfPage] = useState(1);
  const [previewMessage, setPreviewMessage] = useState<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewPdfBufRef = useRef<ArrayBuffer | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documentRecords.filter((doc) => {
      if (filterTab === 'favorites' && !doc.favorite) return false;
      if (filterTab === 'completed' && doc.status !== 'completed') return false;
      if (filterTab === 'errors' && doc.status !== 'error') return false;
      if (!q) return true;
      const hay = `${doc.title} ${doc.originalName} ${doc.toolId} ${doc.sourceKind} ${doc.summaryNote || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [documentRecords, filterTab, search]);

  const handleUploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    const errors: string[] = [];

    for (const file of files) {
      const validationErr = validateDocumentFile(file, ['pdf', 'docx', 'doc', 'txt', 'image']);
      if (validationErr) {
        errors.push(validationErr);
        continue;
      }

      const kind = detectDocumentSourceKind(file.name, file.type) || 'pdf';
      const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const buffer = await file.arrayBuffer();
        const sig = inspectMagicSignature(new Uint8Array(buffer));
        let pageCount = 0;
        let thumbUrl: string | undefined;
        let status: DocumentHistoryRecord['status'] = 'uploaded';
        let summaryNote = 'Ready in workspace';

        if (kind === 'pdf') {
          if (sig !== 'pdf') {
            status = 'error';
            summaryNote = 'Invalid PDF signature (%PDF missing).';
          } else {
            try {
              const libDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
              pageCount = libDoc.getPageCount();
              thumbUrl = await renderPdfFirstPageThumb(buffer);
              summaryNote = `${pageCount} page(s) · Ready to process`;
            } catch {
              status = 'error';
              summaryNote = 'Encrypted or unreadable PDF structure.';
            }
          }
        } else if (kind === 'doc' && sig === 'ole2-doc') {
          status = 'error';
          summaryNote = 'Legacy binary .doc requires LibreOffice/CloudConvert; save as .docx for local conversion.';
        } else if (kind === 'docx' || kind === 'txt' || kind === 'doc') {
          try {
            const parsed = await inspectAndExtractWordSource(file);
            summaryNote = `${parsed.blocks.length} structured block(s) extracted`;
          } catch (err) {
            status = 'error';
            summaryNote = err instanceof Error ? err.message : 'Unable to read Word file.';
          }
        } else if (kind === 'image') {
          thumbUrl = await renderImageThumbUrl(file);
          pageCount = 1;
          summaryNote = 'Image ready to combine into PDF';
        }

        await saveDocumentEntry(
          {
            id,
            title: file.name.replace(/\.[^.]+$/, '') || file.name,
            originalName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sourceKind: kind,
            toolId: 'workspace-upload',
            status,
            favorite: false,
            origSizeBytes: file.size,
            outputSizeBytes: file.size,
            pageCount,
            summaryNote,
            previewThumbUrl: thumbUrl,
          },
          file
        );
      } catch (err) {
        errors.push(err instanceof Error ? err.message : `Failed to store "${file.name}".`);
      }
    }

    if (errors.length > 0) {
      setUploadError(errors.join(' '));
    }
    setUploading(false);
  };

  const renderPreviewPdfPage = async (pageNum: number) => {
    const buf = previewPdfBufRef.current;
    const canvas = previewCanvasRef.current;
    if (!buf || !canvas) return;
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
    const clamped = Math.max(1, Math.min(pdf.numPages, pageNum));
    const page = await pdf.getPage(clamped);
    const vp = page.getViewport({ scale: 1.25 });
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }
    setPreviewPdfPage(clamped);
  };

  const openPreview = async (doc: DocumentHistoryRecord) => {
    setPreviewDoc(doc);
    setPreviewMode(null);
    setPreviewMessage(null);
    setPreviewBlocks([]);
    setPreviewImageUrl(null);
    previewPdfBufRef.current = null;

    const blob = await getLocalDocumentBlob(doc.id);
    if (!blob) {
      setPreviewMode('error');
      setPreviewMessage(
        'This history record synced from your account, while the private file bytes remain only on the device where it was processed.'
      );
      return;
    }

    if (doc.sourceKind === 'image') {
      setPreviewMode('image');
      setPreviewImageUrl(URL.createObjectURL(blob));
      return;
    }

    if (doc.sourceKind === 'pdf') {
      try {
        const buf = await blob.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise;
        previewPdfBufRef.current = buf;
        setPreviewPdfPageCount(pdf.numPages);
        setPreviewMode('pdf');
        window.setTimeout(() => {
          renderPreviewPdfPage(1);
        }, 40);
      } catch {
        setPreviewMode('error');
        setPreviewMessage('Cannot preview this PDF directly (it may be password-protected). Use PDF Unlocker if authorized.');
      }
      return;
    }

    try {
      const f = new File([blob], doc.originalName, { type: doc.mimeType });
      const parsed = await inspectAndExtractWordSource(f);
      setPreviewBlocks(parsed.blocks);
      setPreviewMode('blocks');
    } catch (err) {
      setPreviewMode('error');
      setPreviewMessage(err instanceof Error ? err.message : 'Unable to preview document.');
    }
  };

  const closePreview = () => {
    if (previewImageUrl) URL.revokeObjectURL(previewImageUrl);
    setPreviewDoc(null);
    setPreviewMode(null);
    setPreviewImageUrl(null);
    previewPdfBufRef.current = null;
  };

  const handleDownloadRecord = async (doc: DocumentHistoryRecord) => {
    const blob = await getLocalDocumentBlob(doc.id);
    if (!blob) return;
    downloadBlobFile(blob, doc.originalName || `${doc.title}.pdf`);
  };

  const handleOpenInTool = (docId: string, toolId: string) => {
    setPendingWorkspaceDocId(docId);
    onOpenTool(toolId);
  };

  const commitRename = async (docId: string) => {
    const clean = editingTitle.trim();
    if (clean) {
      await renameDocumentEntry(docId, clean);
    }
    setEditingId(null);
  };

  return (
    <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-7 space-y-6">
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Shared Document Workspace
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Upload PDFs, Word (.docx / .txt), or images to preview, rename, star favorites, track processing status, and launch any tool.{` `}
            <span className="text-slate-500 dark:text-slate-400">
              {user
                ? 'History metadata synced privately to your Google account; raw files remain on-device.'
                : 'Saved locally in your browser (sign in optionally to sync history).'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPrefsOpen((o) => !o)}
          className={`inline-flex items-center gap-1.5 self-start rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            prefsOpen
              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
          }`}
        >
          <Settings2 className="h-3.5 w-3.5" />
          Default Preferences
        </button>
      </div>

      {/* Preferences Drawer */}
      {prefsOpen && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 grid gap-4 sm:grid-cols-3 text-xs">
          <label className="block space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Default Page Size
            </span>
            <select
              value={documentPrefs.defaultPageSize}
              onChange={(e) =>
                updateDocumentPrefs({
                  defaultPageSize: e.target.value === 'letter' ? 'letter' : 'a4',
                })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-medium"
            >
              <option value="a4">A4 (210 × 297 mm)</option>
              <option value="letter">US Letter (8.5 × 11 in)</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Default Compression
            </span>
            <select
              value={documentPrefs.defaultCompression}
              onChange={(e) =>
                updateDocumentPrefs({
                  defaultCompression: e.target.value as 'light' | 'balanced' | 'maximum',
                })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-medium"
            >
              <option value="light">Light (High Quality)</option>
              <option value="balanced">Balanced (Recommended)</option>
              <option value="maximum">Maximum Savings</option>
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Default Image Export
            </span>
            <select
              value={documentPrefs.defaultImageFormat}
              onChange={(e) =>
                updateDocumentPrefs({
                  defaultImageFormat: e.target.value === 'jpeg' ? 'jpeg' : 'png',
                })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-medium"
            >
              <option value="png">PNG (Lossless)</option>
              <option value="jpeg">JPEG (Compact)</option>
            </select>
          </label>
        </div>
      )}

      {/* Multi-file Drag & Drop Upload Box */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const list = Array.from(e.dataTransfer.files || []);
          if (list.length > 0) handleUploadFiles(list);
        }}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
          dragging
            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 hover:border-blue-500/70'
        }`}
      >
        <input
          ref={uploadInputRef}
          type="file"
          multiple
          accept="application/pdf,.pdf,.docx,.doc,.txt,image/*"
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) handleUploadFiles(list);
            e.target.value = '';
          }}
        />
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-left">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 shrink-0">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Drop documents here or upload multiple files
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Supports PDF, Word (.docx, .txt), and PNG/JPG/WebP images up to 60 MB
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'Indexing…' : 'Upload Documents'}
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {uploadError}
          </span>
          <button type="button" onClick={() => setUploadError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* History Filter & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recent documents, favorites, or statuses..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-1">
          {(
            [
              { id: 'all', label: `All (${documentRecords.length})` },
              {
                id: 'favorites',
                label: `Favorites (${documentRecords.filter((d) => d.favorite).length})`,
              },
              {
                id: 'completed',
                label: `Processed (${documentRecords.filter((d) => d.status === 'completed').length})`,
              },
              {
                id: 'errors',
                label: `Errors (${documentRecords.filter((d) => d.status === 'error').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filterTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Document List */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {documentRecords.length === 0
            ? 'No documents yet. Upload a file above or run any PDF tool — your processed documents and favorites will appear here automatically.'
            : 'No documents match your current search or filter.'}
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredDocs.map((doc) => {
            const actions = TOOL_ACTIONS_BY_KIND[doc.sourceKind] || TOOL_ACTIONS_BY_KIND.pdf;
            return (
              <div
                key={doc.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {doc.previewThumbUrl ? (
                    <img
                      src={doc.previewThumbUrl}
                      alt={doc.title}
                      className="h-14 w-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="flex h-14 w-11 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shrink-0">
                      {doc.sourceKind === 'image' ? (
                        <FileImage className="h-5 w-5" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    {editingId === doc.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(doc.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="w-full max-w-xs rounded-lg border border-blue-500 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(doc.id)}
                          className="rounded-lg bg-blue-600 p-1.5 text-white"
                          aria-label="Save name"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate max-w-xs">
                          {doc.title}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            doc.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : doc.status === 'error'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {doc.status}
                        </span>
                        <span className="rounded-md bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono uppercase text-slate-600 dark:text-slate-300">
                          {doc.sourceKind}
                        </span>
                      </div>
                    )}

                    <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatDocumentSize(doc.outputSizeBytes || doc.origSizeBytes)}
                      {doc.pageCount > 0 ? ` · ${doc.pageCount} page(s)` : ''}
                      {` · ${new Date(doc.updatedAt).toLocaleDateString()}`}
                      {!doc.hasLocalBlob ? ' · Cloud metadata only' : ''}
                    </div>
                    {doc.summaryNote && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                        {doc.summaryNote}
                      </div>
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {doc.hasLocalBlob && (
                    <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
                      <span className="pl-2.5 text-[11px] text-slate-500 flex items-center gap-1">
                        <Play className="h-3 w-3 text-blue-500" />
                      </span>
                      <select
                        defaultValue=""
                        aria-label={`Open ${doc.title} in tool`}
                        onChange={(e) => {
                          if (e.target.value) handleOpenInTool(doc.id, e.target.value);
                        }}
                        className="bg-transparent px-2 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 focus:outline-none"
                      >
                        <option value="" disabled>
                          Open in Tool…
                        </option>
                        {actions.map((act) => (
                          <option key={act.id} value={act.id} className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900">
                            {act.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => openPreview(doc)}
                    title="Preview document"
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>

                  {doc.hasLocalBlob && (
                    <button
                      type="button"
                      onClick={() => handleDownloadRecord(doc)}
                      title="Download"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-700 dark:text-slate-200 hover:border-blue-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(doc.id);
                      setEditingTitle(doc.title);
                    }}
                    title="Rename"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-600 dark:text-slate-300 hover:border-blue-500"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleDocumentFavorite(doc.id)}
                    title={doc.favorite ? 'Remove favorite' : 'Save to favorites'}
                    className={`rounded-xl border p-2 transition ${
                      doc.favorite
                        ? 'border-amber-500/60 bg-amber-500/10 text-amber-500'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 hover:text-amber-500'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${doc.favorite ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteDocumentEntry(doc.id)}
                    title="Delete document"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Preview: {previewDoc.title}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {previewDoc.originalName} · {formatDocumentSize(previewDoc.outputSizeBytes || previewDoc.origSizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={closePreview}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-5 bg-slate-100 dark:bg-slate-950">
              {previewMode === 'pdf' && (
                <div className="flex flex-col items-center gap-4">
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      disabled={previewPdfPage <= 1}
                      onClick={() => renderPreviewPdfPage(previewPdfPage - 1)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      Page {previewPdfPage} / {previewPdfPageCount}
                    </span>
                    <button
                      type="button"
                      disabled={previewPdfPage >= previewPdfPageCount}
                      onClick={() => renderPreviewPdfPage(previewPdfPage + 1)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                  <canvas
                    ref={previewCanvasRef}
                    className="max-w-full rounded-lg shadow-lg border border-slate-300 dark:border-slate-800 bg-white"
                  />
                </div>
              )}

              {previewMode === 'image' && previewImageUrl && (
                <img
                  src={previewImageUrl}
                  alt={previewDoc.title}
                  className="max-h-[65vh] mx-auto rounded-lg shadow"
                />
              )}

              {previewMode === 'blocks' && (
                <div className="mx-auto max-w-2xl rounded-xl bg-white text-slate-900 p-6 shadow space-y-3">
                  {previewBlocks.length === 0 ? (
                    <p className="text-xs text-slate-500">No text blocks extracted from this file.</p>
                  ) : (
                    previewBlocks.map((b, i) => {
                      if (b.kind === 'h1') {
                        return (
                          <h1 key={i} className="text-xl font-bold text-slate-950">
                            {b.text}
                          </h1>
                        );
                      }
                      if (b.kind === 'h2') {
                        return (
                          <h2 key={i} className="text-base font-bold text-slate-900 pt-2">
                            {b.text}
                          </h2>
                        );
                      }
                      if (b.kind === 'h3') {
                        return (
                          <h3 key={i} className="text-sm font-semibold text-slate-800 pt-1">
                            {b.text}
                          </h3>
                        );
                      }
                      if (b.kind === 'bullet') {
                        return (
                          <p key={i} className="text-sm pl-4 text-slate-700">
                            • {b.text}
                          </p>
                        );
                      }
                      return (
                        <p key={i} className="text-sm leading-relaxed text-slate-700">
                          {b.text}
                        </p>
                      );
                    })
                  )}
                </div>
              )}

              {previewMode === 'error' && (
                <div className="rounded-xl border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 p-5 text-sm text-amber-800 dark:text-amber-300">
                  {previewMessage}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
