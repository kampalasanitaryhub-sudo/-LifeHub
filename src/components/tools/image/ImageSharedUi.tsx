import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  FolderPlus,
  ImagePlus,
  Loader2,
  Redo2,
  RefreshCw,
  RotateCcw,
  SplitSquareHorizontal,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  BASE_EXPORT_FORMATS,
  buildMeaningfulFilename,
  formatFileSize,
  getFormatMeta,
  triggerBlobDownload,
  type ExportImageFormat,
} from '../../../utils/imageProcessing';
import { blobToDataUrl, saveImageProject } from '../../../utils/imageProjectsStorage';
import { useNotifications } from '../../../context/NotificationContext';

export const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148,163,184,0.18) 25%, transparent 25%), ' +
    'linear-gradient(-45deg, rgba(148,163,184,0.18) 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.18) 75%), ' +
    'linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.18) 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
};

interface ImageDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  multiple?: boolean;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export const ImageDropzone: React.FC<ImageDropzoneProps> = ({
  onFilesSelected,
  multiple = false,
  title = 'Upload an image from your device',
  subtitle = 'Drag & drop or tap to browse · Supports JPG, PNG, WebP, GIF, BMP (max 50 MB) · Processed locally',
  compact = false,
}) => {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onFilesSelected(Array.from(fileList));
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition ${
        compact ? 'px-4 py-6' : 'px-6 py-14'
      } ${
        dragging
          ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
          : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-blue-500'
      }`}
    >
      <Upload className={`${compact ? 'h-6 w-6' : 'h-9 w-9'} text-blue-600 dark:text-blue-400`} />
      <span className={`mt-3 font-semibold text-slate-900 dark:text-slate-100 ${compact ? 'text-xs' : 'text-base'}`}>
        {title}
      </span>
      <span className={`mt-1 text-slate-500 dark:text-slate-400 max-w-md ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'}`}>
        {subtitle}
      </span>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </label>
  );
};

interface LoadedFileHeaderProps {
  fileName: string;
  origWidth: number;
  origHeight: number;
  origSizeBytes: number;
  onReplaceFile: (file: File) => void;
  onNewProject: () => void;
}

export const LoadedFileHeader: React.FC<LoadedFileHeaderProps> = ({
  fileName,
  origWidth,
  origHeight,
  origSizeBytes,
  onReplaceFile,
  onNewProject,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[220px]">
          {fileName}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {origWidth} × {origHeight}px · {formatFileSize(origSizeBytes)}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <label className="inline-flex items-center gap-1 cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0">
          <ImagePlus className="h-3.5 w-3.5" /> Replace
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onReplaceFile(f);
              if (inputRef.current) inputRef.current.value = '';
            }}
          />
        </label>
        <button
          type="button"
          onClick={onNewProject}
          title="Start a new project"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <FolderPlus className="h-3.5 w-3.5" /> New
        </button>
      </div>
    </div>
  );
};

interface UndoRedoResetBarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
}

export const UndoRedoResetBar: React.FC<UndoRedoResetBarProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onReset,
}) => (
  <div className="flex items-center gap-1.5">
    <button
      type="button"
      onClick={onUndo}
      disabled={!canUndo}
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
    >
      <Undo2 className="h-3.5 w-3.5" /> Undo
    </button>
    <button
      type="button"
      onClick={onRedo}
      disabled={!canRedo}
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
    >
      <Redo2 className="h-3.5 w-3.5" /> Redo
    </button>
    <button
      type="button"
      onClick={onReset}
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 ml-auto"
    >
      <RotateCcw className="h-3.5 w-3.5" /> Reset
    </button>
  </div>
);

interface BeforeAfterPreviewProps {
  beforeUrl: string | null;
  afterUrl: string | null;
  processing?: boolean;
  showCheckerboard?: boolean;
  alt?: string;
}

export const BeforeAfterPreview: React.FC<BeforeAfterPreviewProps> = ({
  beforeUrl,
  afterUrl,
  processing = false,
  showCheckerboard = false,
  alt = 'Processed preview',
}) => {
  const [compareMode, setCompareMode] = useState<'result' | 'split' | 'original'>('result');
  const [splitPct, setSplitPct] = useState(50);

  return (
    <div className="space-y-3">
      {beforeUrl && afterUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            {(
              [
                { id: 'result', label: 'Edited Result' },
                { id: 'split', label: 'Before / After' },
                { id: 'original', label: 'Original' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCompareMode(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                  compareMode === tab.id
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {processing && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing…
            </span>
          )}
        </div>
      )}

      <div
        style={showCheckerboard ? CHECKERBOARD_STYLE : undefined}
        className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/70 p-3 flex items-center justify-center min-h-[320px] sm:min-h-[420px] overflow-hidden"
      >
        {!afterUrl && !beforeUrl ? (
          <div className="text-sm text-slate-500">Upload an image to begin.</div>
        ) : compareMode === 'split' && beforeUrl && afterUrl ? (
          <div className="relative inline-block max-w-full select-none">
            <img
              src={afterUrl}
              alt="Edited"
              className="max-h-[460px] w-auto max-w-full rounded-lg object-contain block"
            />
            <div
              className="absolute inset-0 overflow-hidden rounded-lg"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <img
                src={beforeUrl}
                alt="Original"
                className="max-h-[460px] w-auto max-w-full object-contain block"
              />
            </div>
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-blue-500 pointer-events-none"
              style={{ left: `${splitPct}%` }}
            />
            <span className="absolute left-2 top-2 rounded bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white pointer-events-none">
              Before
            </span>
            <span className="absolute right-2 top-2 rounded bg-blue-600/90 px-2 py-0.5 text-[11px] font-medium text-white pointer-events-none">
              After
            </span>
          </div>
        ) : (
          <img
            src={compareMode === 'original' ? beforeUrl || afterUrl || '' : afterUrl || beforeUrl || ''}
            alt={alt}
            className="max-h-[460px] w-auto max-w-full rounded-lg object-contain"
          />
        )}
      </div>

      {compareMode === 'split' && beforeUrl && afterUrl && (
        <div className="flex items-center gap-3 px-1 text-xs text-slate-600 dark:text-slate-400">
          <SplitSquareHorizontal className="h-4 w-4 shrink-0 text-blue-500" />
          <input
            type="range"
            min={0}
            max={100}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            aria-label="Before and after split slider"
            className="w-full accent-blue-600"
          />
          <span className="font-mono tabular-nums w-10 text-right">{splitPct}%</span>
        </div>
      )}
    </div>
  );
};

interface ExportControlsProps {
  toolId: string;
  toolSuffix: string;
  originalName: string;
  sourceDataUrl?: string;
  outputBlob: Blob | null;
  outputWidth: number;
  outputHeight: number;
  exportFormat: ExportImageFormat;
  onChangeExportFormat: (fmt: ExportImageFormat) => void;
  exportQuality: number;
  onChangeExportQuality: (q: number) => void;
  allowedFormats?: ExportImageFormat[];
  processing?: boolean;
  onReprocess?: () => void;
  settingsJson?: string;
}

export const ExportControls: React.FC<ExportControlsProps> = ({
  toolId,
  toolSuffix,
  originalName,
  sourceDataUrl,
  outputBlob,
  outputWidth,
  outputHeight,
  exportFormat,
  onChangeExportFormat,
  exportQuality,
  onChangeExportQuality,
  allowedFormats = ['image/png', 'image/jpeg', 'image/webp'],
  processing = false,
  onReprocess,
  settingsJson,
}) => {
  const { notify } = useNotifications();
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const fmtMeta = getFormatMeta(exportFormat);
  const filename = buildMeaningfulFilename(originalName, toolSuffix, fmtMeta.ext);

  const handleDownload = () => {
    if (!outputBlob) return;
    triggerBlobDownload(outputBlob, filename);
  };

  const handleSaveProject = async () => {
    if (!outputBlob) return;
    setSaving(true);
    try {
      const previewDataUrl = await blobToDataUrl(outputBlob);
      await saveImageProject({
        id: `imgproj_${toolId}_${Date.now()}`,
        toolId,
        title: `${originalName.replace(/\.[^.]+$/, '') || 'Creation'} · ${toolSuffix}`,
        width: outputWidth,
        height: outputHeight,
        format: fmtMeta.label,
        previewDataUrl,
        sourceDataUrl,
        settingsJson,
      });
      setSavedFlag(true);
      window.setTimeout(() => setSavedFlag(false), 2000);
      notify({
        title: 'Project saved locally',
        message: 'You can reopen or download this creation anytime from Image & Photo Tools.',
        type: 'success',
      });
    } catch {
      notify({
        title: 'Could not save project',
        message: 'Browser storage quota may be full. Try downloading directly.',
        type: 'warning',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Download Format
          </span>
          <div className="flex flex-wrap gap-1.5">
            {BASE_EXPORT_FORMATS.filter((f) => allowedFormats.includes(f.mime)).map((f) => (
              <button
                key={f.mime}
                type="button"
                onClick={() => onChangeExportFormat(f.mime)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                  exportFormat === f.mime
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {fmtMeta.supportsQuality && (
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              <span>Export Quality</span>
              <span className="font-mono tabular-nums">{exportQuality}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={exportQuality}
              onChange={(e) => onChangeExportQuality(Number(e.target.value))}
              className="w-full accent-blue-600 mt-1"
            />
          </div>
        )}
      </div>

      {!fmtMeta.supportsAlpha && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300">
          Note: {fmtMeta.label} does not support transparency; transparent areas are filled cleanly with a solid background. Use PNG or WebP to preserve transparency.
        </p>
      )}

      {outputBlob && (
        <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400 truncate max-w-[200px]" title={filename}>
            {filename}
          </span>
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {outputWidth} × {outputHeight}px · {formatFileSize(outputBlob.size)}
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {onReprocess && (
          <button
            type="button"
            disabled={processing}
            onClick={onReprocess}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${processing ? 'animate-spin' : ''}`} /> Apply
          </button>
        )}
        <button
          type="button"
          disabled={!outputBlob || processing || saving}
          onClick={handleSaveProject}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {savedFlag ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-500" /> Saved
            </>
          ) : (
            <>
              <BookmarkPlus className="h-3.5 w-3.5" /> Save Work
            </>
          )}
        </button>
        <button
          type="button"
          disabled={!outputBlob || processing}
          onClick={handleDownload}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {processing ? 'Processing…' : `Download ${fmtMeta.label}`}
        </button>
      </div>
    </div>
  );
};
