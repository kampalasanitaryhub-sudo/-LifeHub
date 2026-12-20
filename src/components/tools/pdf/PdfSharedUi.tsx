import React, { useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Lock,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import {
  formatDocumentSize,
  type DocumentSourceKind,
  type StructuredDocBlock,
} from '../../../utils/pdfProcessing';
import {
  getLocalDocumentBlob,
  type DocumentHistoryRecord,
} from '../../../utils/pdfDocumentStorage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export { pdfjsLib };

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadUint8Array(
  bytes: Uint8Array,
  filename: string,
  mimeType = 'application/pdf'
): void {
  const safeCopy = new Uint8Array(bytes);
  downloadBlobFile(new Blob([safeCopy], { type: mimeType }), filename);
}

export async function renderPdfFirstPageThumb(buffer: ArrayBuffer): Promise<string | undefined> {
  try {
    const task = pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) });
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 0.28 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const url = canvas.toDataURL('image/jpeg', 0.65);
    return url.length <= 58000 ? url : undefined;
  } catch {
    return undefined;
  }
}

export async function renderImageThumbUrl(blob: Blob): Promise<string | undefined> {
  try {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.src = url;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load error'));
    });
    const maxDim = 220;
    const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      URL.revokeObjectURL(url);
      return undefined;
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    return dataUrl.length <= 58000 ? dataUrl : undefined;
  } catch {
    return undefined;
  }
}

export async function renderPdfPageThumbnails(
  buffer: ArrayBuffer,
  maxPages = 80,
  scale = 0.42,
  onProgress?: (pct: number) => void
): Promise<Array<{ index: number; thumbUrl: string; widthPt: number; heightPt: number }>> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
  const count = Math.min(pdf.numPages, maxPages);
  const out: Array<{ index: number; thumbUrl: string; widthPt: number; heightPt: number }> = [];

  for (let i = 1; i <= count; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      out.push({
        index: i - 1,
        thumbUrl: canvas.toDataURL('image/jpeg', 0.78),
        widthPt: baseVp.width,
        heightPt: baseVp.height,
      });
    }
    onProgress?.(Math.round((i / count) * 100));
  }
  return out;
}

export async function extractPdfPagesText(
  buffer: ArrayBuffer,
  options?: { renderFallbackImages?: boolean; onProgress?: (pct: number) => void }
): Promise<
  Array<{
    pageNumber: number;
    lines: string[];
    rawText: string;
    pageImagePngBytes?: Uint8Array;
  }>
> {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
  const total = pdf.numPages;
  const pages: Array<{
    pageNumber: number;
    lines: string[];
    rawText: string;
    pageImagePngBytes?: Uint8Array;
  }> = [];

  for (let p = 1; p <= total; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const rowBuckets = new Map<number, Array<{ x: number; str: string }>>();

    for (const rawItem of textContent.items) {
      if (!('str' in rawItem) || !rawItem.str) continue;
      const str = rawItem.str;
      const tr = rawItem.transform;
      const x = Array.isArray(tr) ? Number(tr[4] || 0) : 0;
      const y = Array.isArray(tr) ? Number(tr[5] || 0) : 0;
      const bucketY = Math.round(y / 4) * 4;
      const list = rowBuckets.get(bucketY) || [];
      list.push({ x, str });
      rowBuckets.set(bucketY, list);
    }

    const sortedYs = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
    const lines: string[] = [];
    for (const yKey of sortedYs) {
      const items = (rowBuckets.get(yKey) || []).sort((a, b) => a.x - b.x);
      const joined = items
        .map((it) => it.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (joined) lines.push(joined);
    }

    let pageImagePngBytes: Uint8Array | undefined;
    if (options?.renderFallbackImages && lines.length === 0) {
      const vp = page.getViewport({ scale: 1.5 });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width);
      c.height = Math.round(vp.height);
      const ctx = c.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
        if (blob) {
          pageImagePngBytes = new Uint8Array(await blob.arrayBuffer());
        }
      }
    }

    pages.push({
      pageNumber: p,
      lines,
      rawText: lines.join('\n'),
      pageImagePngBytes,
    });
    options?.onProgress?.(Math.round((p / total) * 100));
  }

  return pages;
}

export async function renderDocBlocksToPdfJpegs(
  blocks: StructuredDocBlock[],
  pageSize: 'a4' | 'letter',
  onProgress?: (pct: number) => void
): Promise<Array<{ jpegBytes: Uint8Array; widthPt: number; heightPt: number }>> {
  const [widthPt, heightPt] = pageSize === 'a4' ? [595.28, 841.89] : [612, 792];
  const scale = 2; // 144 DPI crisp text
  const cw = Math.round(widthPt * scale);
  const ch = Math.round(heightPt * scale);
  const margin = Math.round(52 * scale);
  const maxWidth = cw - margin * 2;

  const pages: Array<{ jpegBytes: Uint8Array; widthPt: number; heightPt: number }> = [];

  const createCanvas = () => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.textBaseline = 'top';
    return { c, ctx };
  };

  let { c: canvas, ctx } = createCanvas();
  let y = margin;

  const flushPage = async () => {
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, 'image/jpeg', 0.9)
    );
    if (blob) {
      pages.push({
        jpegBytes: new Uint8Array(await blob.arrayBuffer()),
        widthPt,
        heightPt,
      });
    }
    const next = createCanvas();
    canvas = next.c;
    ctx = next.ctx;
    y = margin;
  };

  for (let bi = 0; bi < blocks.length; bi++) {
    const block = blocks[bi];
    const fontSize =
      (block.kind === 'h1' ? 20 : block.kind === 'h2' ? 15 : block.kind === 'h3' ? 12.5 : 11) *
      scale;
    const weight =
      block.kind === 'h1' || block.kind === 'h2' || block.kind === 'h3' ? '700' : '400';
    ctx.font = `${weight} ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    ctx.fillStyle = block.kind === 'h1' || block.kind === 'h2' ? '#0f172a' : '#1e293b';

    const lineHeight = fontSize * 1.45;
    const indent = block.kind === 'bullet' ? 18 * scale : 0;
    const prefix = block.kind === 'bullet' ? '• ' : '';
    const words = (prefix + block.text).split(/\s+/).filter(Boolean);
    const wrappedLines: string[] = [];
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth - indent) {
        current = candidate;
      } else {
        if (current) wrappedLines.push(current);
        current = word;
      }
    }
    if (current) wrappedLines.push(current);

    if (block.kind === 'h1' || block.kind === 'h2') y += 6 * scale;

    for (let li = 0; li < wrappedLines.length; li++) {
      if (y + lineHeight > ch - margin) {
        await flushPage();
        ctx.font = `${weight} ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        ctx.fillStyle = block.kind === 'h1' || block.kind === 'h2' ? '#0f172a' : '#1e293b';
      }
      const xPos = margin + (li === 0 ? (block.kind === 'bullet' ? 4 * scale : 0) : indent);
      ctx.fillText(wrappedLines[li], xPos, y);
      y += lineHeight;
    }

    y += (block.kind === 'h1' ? 10 : block.kind === 'h2' ? 7 : 5) * scale;
    onProgress?.(Math.round(((bi + 1) / Math.max(1, blocks.length)) * 85));
  }

  const lastBlob = await new Promise<Blob | null>((res) =>
    canvas.toBlob(res, 'image/jpeg', 0.9)
  );
  if (lastBlob) {
    pages.push({
      jpegBytes: new Uint8Array(await lastBlob.arrayBuffer()),
      widthPt,
      heightPt,
    });
  }
  onProgress?.(100);
  return pages;
}

export async function recordToFile(record: DocumentHistoryRecord): Promise<File | null> {
  const blob = await getLocalDocumentBlob(record.id);
  if (!blob) return null;
  return new File([blob], record.originalName || `${record.title}.pdf`, {
    type: record.mimeType || blob.type || 'application/pdf',
    lastModified: record.updatedAt || Date.now(),
  });
}

interface PdfDropzoneProps {
  title: string;
  subtitle?: string;
  accept: string;
  multiple?: boolean;
  allowedKinds: DocumentSourceKind[];
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  compact?: boolean;
}

export const PdfDropzone: React.FC<PdfDropzoneProps> = ({
  title,
  subtitle = 'Processed 100% locally in your browser · Max 60 MB per file',
  accept,
  multiple = false,
  allowedKinds,
  onFilesSelected,
  disabled = false,
  compact = false,
}) => {
  const { documentRecords } = useWorkspace();
  const [dragging, setDragging] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingRecordId, setLoadingRecordId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const matchingDocs = useMemo(
    () =>
      documentRecords.filter(
        (d) => d.hasLocalBlob && allowedKinds.includes(d.sourceKind)
      ),
    [documentRecords, allowedKinds]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      onFilesSelected(multiple ? files : [files[0]]);
    }
  };

  const handlePickFromWorkspace = async (docRec: DocumentHistoryRecord) => {
    setLoadingRecordId(docRec.id);
    try {
      const file = await recordToFile(docRec);
      if (file) {
        onFilesSelected([file]);
        setPickerOpen(false);
      }
    } finally {
      setLoadingRecordId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed transition ${
          compact ? 'px-5 py-6' : 'px-6 py-9'
        } text-center ${
          dragging
            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-blue-500/80'
        } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) {
              onFilesSelected(multiple ? list : [list[0]]);
            }
            e.target.value = '';
          }}
        />
        <Upload className="h-8 w-8 text-blue-600 dark:text-blue-400 mx-auto" />
        <p className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            <Upload className="h-3.5 w-3.5" />
            Choose {multiple ? 'Files' : 'File'}
          </button>
          {matchingDocs.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <FolderOpen className="h-3.5 w-3.5 text-blue-500" />
              Pick from Workspace ({matchingDocs.length})
            </button>
          )}
        </div>
      </div>

      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-blue-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Select from Document Workspace
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close workspace picker"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {matchingDocs.map((docItem) => (
                <button
                  key={docItem.id}
                  type="button"
                  disabled={loadingRecordId === docItem.id}
                  onClick={() => handlePickFromWorkspace(docItem)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {docItem.previewThumbUrl ? (
                      <img
                        src={docItem.previewThumbUrl}
                        alt={docItem.title}
                        className="h-10 w-8 rounded object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="flex h-10 w-8 items-center justify-center rounded bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shrink-0">
                        <FileText className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {docItem.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {docItem.sourceKind.toUpperCase()} · {formatDocumentSize(docItem.outputSizeBytes || docItem.origSizeBytes)}
                        {docItem.pageCount > 0 ? ` · ${docItem.pageCount} pg` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                    {loadingRecordId === docItem.id ? 'Loading…' : 'Use file'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const PdfFileSummaryBar: React.FC<{
  fileName: string;
  fileSizeBytes: number;
  pageCount?: number;
  encrypted?: boolean;
  onReset?: () => void;
}> = ({ fileName, fileSizeBytes, pageCount, encrypted, onReset }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 px-4 py-3">
    <div className="flex items-center gap-3 min-w-0">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 shrink-0">
        {encrypted ? <Lock className="h-4 w-4 text-amber-500" /> : <FileText className="h-4 w-4" />}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
          {fileName}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {formatDocumentSize(fileSizeBytes)}
          {typeof pageCount === 'number' && pageCount > 0 ? ` · ${pageCount} page(s)` : ''}
          {encrypted ? ' · Password-protected' : ''}
        </div>
      </div>
    </div>
    {onReset && (
      <button
        type="button"
        onClick={onReset}
        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        Change File
      </button>
    )}
  </div>
);

export const PdfProgressBar: React.FC<{ progress: number; label?: string }> = ({
  progress,
  label = 'Processing locally…',
}) => (
  <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 p-3.5 space-y-2">
    <div className="flex items-center justify-between text-xs font-semibold text-blue-700 dark:text-blue-300">
      <span className="inline-flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5 animate-pulse" />
        {label}
      </span>
      <span className="font-mono tabular-nums">{Math.min(100, Math.max(0, progress))}%</span>
    </div>
    <div className="h-2 w-full overflow-hidden rounded-full bg-blue-200/70 dark:bg-slate-800">
      <div
        className="h-full rounded-full bg-blue-600 transition-all duration-200"
        style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
      />
    </div>
  </div>
);

export const PdfComparisonBadge: React.FC<{
  originalBytes: number;
  outputBytes: number;
  outputLabel?: string;
}> = ({ originalBytes, outputBytes, outputLabel = 'Output' }) => {
  const delta = originalBytes - outputBytes;
  const pct = originalBytes > 0 ? Math.round((delta / originalBytes) * 100) : 0;
  return (
    <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
      <div>
        <div className="text-slate-500 dark:text-slate-400">Original Size</div>
        <div className="mt-0.5 text-sm font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
          {formatDocumentSize(originalBytes)}
        </div>
      </div>
      <div>
        <div className="text-slate-500 dark:text-slate-400">{outputLabel} Size</div>
        <div className="mt-0.5 text-sm font-bold font-mono text-blue-600 dark:text-blue-400 tabular-nums">
          {formatDocumentSize(outputBytes)}
        </div>
      </div>
      <div>
        <div className="text-slate-500 dark:text-slate-400">Difference</div>
        <div
          className={`mt-0.5 text-sm font-bold font-mono tabular-nums ${
            delta > 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-700 dark:text-slate-300'
          }`}
        >
          {delta > 0
            ? `${pct}% smaller (-${formatDocumentSize(delta)})`
            : delta === 0
            ? 'Same size'
            : `+${Math.abs(pct)}% (+${formatDocumentSize(Math.abs(delta))})`}
        </div>
      </div>
    </div>
  );
};

export const PdfFeedbackBanners: React.FC<{
  statusMsg: string | null;
  errorMsg: string | null;
}> = ({ statusMsg, errorMsg }) => (
  <>
    {statusMsg && (
      <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
        <span>{statusMsg}</span>
      </div>
    )}
    {errorMsg && (
      <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-300">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>{errorMsg}</span>
      </div>
    )}
  </>
);
