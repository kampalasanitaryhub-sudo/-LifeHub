import React, { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  CheckCircle2,
  Download,
  Info,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  calculateResizeDimensions,
  compressImageLocally,
  convertImageFormatLocally,
  detectSupportedExportFormats,
  formatFileSize,
  getFormatMeta,
  loadImageFromFile,
  loadImageFromUrl,
  MAX_SAFE_DIMENSION_PX,
  resizeImageLocally,
  triggerBlobDownload,
  upscaleImageLocally,
  validateImageFile,
  type ExportImageFormat,
  type FormatOption,
  type ResizeFitMode,
} from '../../../utils/imageProcessing';
import {
  consumePendingReopenProjectId,
  listSavedImageProjects,
} from '../../../utils/imageProjectsStorage';
import {
  BeforeAfterPreview,
  CHECKERBOARD_STYLE,
  ExportControls,
  ImageDropzone,
  LoadedFileHeader,
  UndoRedoResetBar,
} from './ImageSharedUi';

export type OptimizeToolId =
  | 'image-compressor'
  | 'image-resizer'
  | 'image-converter'
  | 'image-format-converter'
  | 'image-upscaler';

interface BatchItem {
  id: string;
  file: File;
  sourceUrl: string;
  width: number;
  height: number;
  status: 'pending' | 'done' | 'error';
  error?: string;
  outputBlob?: Blob;
  outputUrl?: string;
  outputFilename?: string;
}

const COMMON_DIMENSIONS = [
  { label: 'Instagram Square', w: 1080, h: 1080 },
  { label: 'Story / Reel 9:16', w: 1080, h: 1920 },
  { label: 'HD 720p', w: 1280, h: 720 },
  { label: 'Full HD 1080p', w: 1920, h: 1080 },
  { label: '4K UHD', w: 3840, h: 2160 },
  { label: 'Avatar 512', w: 512, h: 512 },
];

export const ImageOptimizeTools: React.FC<{ toolId: OptimizeToolId }> = ({ toolId }) => {
  const isBatchConverter = toolId === 'image-converter' || toolId === 'image-format-converter';

  // Single-image state (Compressor, Resizer, Upscaler)
  const [sourceName, setSourceName] = useState('image.png');
  const [sourceSize, setSourceSize] = useState(0);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [origDims, setOrigDims] = useState({ w: 0, h: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outDims, setOutDims] = useState({ w: 0, h: 0 });
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Export state
  const [exportFormat, setExportFormat] = useState<ExportImageFormat>(
    toolId === 'image-compressor' ? 'image/webp' : 'image/png'
  );
  const [exportQuality, setExportQuality] = useState(toolId === 'image-compressor' ? 68 : 92);

  // Compressor controls
  const [compressionPreset, setCompressionPreset] = useState<'low' | 'medium' | 'high' | 'custom'>('medium');
  const [maxWidth, setMaxWidth] = useState(1920);
  const [targetMaxKb, setTargetMaxKb] = useState<number>(0);

  // Resizer controls
  const [resizeMode, setResizeMode] = useState<'pixels' | 'percent'>('pixels');
  const [targetW, setTargetW] = useState(1200);
  const [targetH, setTargetH] = useState(800);
  const [scalePercent, setScalePercent] = useState(100);
  const [lockAspect, setLockAspect] = useState(true);
  const [resizeFitMode, setResizeFitMode] = useState<ResizeFitMode>('stretch');

  // Upscaler controls
  const [upscaleFactor, setUpscaleFactor] = useState<number>(2);
  const [upscaleCrispness, setUpscaleCrispness] = useState<number>(28);

  // Undo/Redo history for Resizer / Compressor / Upscaler
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  // Batch converter state
  const [supportedFormats, setSupportedFormats] = useState<FormatOption[]>([]);
  const [batchTargetFormat, setBatchTargetFormat] = useState<ExportImageFormat>('image/webp');
  const [batchQuality, setBatchQuality] = useState(90);
  const [alphaFillColor, setAlphaFillColor] = useState('#ffffff');
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [zipping, setZipping] = useState(false);

  const batchItemsRef = useRef<BatchItem[]>([]);
  batchItemsRef.current = batchItems;

  useEffect(() => {
    detectSupportedExportFormats().then(setSupportedFormats);
  }, []);

  // Reopen saved project if navigated from Hub
  useEffect(() => {
    const reopenId = consumePendingReopenProjectId();
    if (!reopenId || isBatchConverter) return;
    listSavedImageProjects().then(async (projects) => {
      const match = projects.find((p) => p.id === reopenId && p.toolId === toolId);
      if (!match) return;
      const src = match.sourceDataUrl || match.previewDataUrl;
      try {
        const img = await loadImageFromUrl(src);
        imgRef.current = img;
        setSourceName(match.title);
        setSourceSize(Math.round(src.length * 0.75));
        setSourceUrl(src);
        setOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
        setTargetW(img.naturalWidth);
        setTargetH(img.naturalHeight);
        setMaxWidth(img.naturalWidth);
      } catch {
        // ignore broken stored url
      }
    });
  }, [toolId, isBatchConverter]);

  // Cleanup URLs on unmount
  useEffect(() => {
    return () => {
      if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
      if (outputUrl && outputUrl.startsWith('blob:')) URL.revokeObjectURL(outputUrl);
      batchItemsRef.current.forEach((item) => {
        if (item.sourceUrl.startsWith('blob:')) URL.revokeObjectURL(item.sourceUrl);
        if (item.outputUrl?.startsWith('blob:')) URL.revokeObjectURL(item.outputUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pushSnapshot = useCallback((snap: Record<string, unknown>) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      const next = [...sliced, snap].slice(-25);
      setHistoryIdx(next.length - 1);
      return next;
    });
  }, [historyIdx]);

  const handleLoadSingleFile = async (file: File) => {
    setErrorMsg(null);
    try {
      const loaded = await loadImageFromFile(file);
      if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
      imgRef.current = loaded.image;
      setSourceName(file.name);
      setSourceSize(file.size);
      setSourceUrl(loaded.objectUrl);
      setOrigDims({ w: loaded.width, h: loaded.height });
      setMaxWidth(loaded.width);
      setTargetW(loaded.width);
      setTargetH(loaded.height);
      setScalePercent(100);
      setHistory([]);
      setHistoryIdx(-1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load image file.');
    }
  };

  const resetProject = () => {
    if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
    if (outputUrl && outputUrl.startsWith('blob:')) URL.revokeObjectURL(outputUrl);
    imgRef.current = null;
    setSourceUrl(null);
    setOutputBlob(null);
    setOutputUrl(null);
    setErrorMsg(null);
    setHistory([]);
    setHistoryIdx(-1);
  };

  const processSingle = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !sourceUrl) return;
    setProcessing(true);
    setErrorMsg(null);

    try {
      let resultBlob: Blob;
      let w = img.naturalWidth;
      let h = img.naturalHeight;

      if (toolId === 'image-compressor') {
        const res = await compressImageLocally(img, {
          format: exportFormat,
          quality: exportQuality,
          maxWidth,
          targetMaxBytes: targetMaxKb > 0 ? targetMaxKb * 1024 : undefined,
          fileName: sourceName,
          originalSizeBytes: sourceSize,
        });
        resultBlob = res.blob;
        w = res.width;
        h = res.height;
      } else if (toolId === 'image-resizer') {
        const res = await resizeImageLocally(img, {
          width: targetW,
          height: targetH,
          lockAspect: false,
          fitMode: resizeFitMode,
          format: exportFormat,
          quality: exportQuality,
          fileName: sourceName,
          originalSizeBytes: sourceSize,
        });
        resultBlob = res.blob;
        w = res.width;
        h = res.height;
      } else {
        const res = await upscaleImageLocally(img, {
          factor: upscaleFactor,
          crispnessPct: upscaleCrispness,
          format: exportFormat,
          quality: exportQuality,
          fileName: sourceName,
        });
        resultBlob = res.blob;
        w = res.width;
        h = res.height;
      }

      setOutputUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(resultBlob);
      });
      setOutputBlob(resultBlob);
      setOutDims({ w, h });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Processing failed.');
    } finally {
      setProcessing(false);
    }
  }, [
    sourceUrl,
    sourceName,
    sourceSize,
    toolId,
    maxWidth,
    targetMaxKb,
    exportFormat,
    exportQuality,
    targetW,
    targetH,
    resizeFitMode,
    upscaleFactor,
    upscaleCrispness,
  ]);

  useEffect(() => {
    if (!isBatchConverter && sourceUrl) {
      const timer = window.setTimeout(processSingle, 140);
      return () => window.clearTimeout(timer);
    }
  }, [isBatchConverter, sourceUrl, processSingle]);

  // Undo / Redo restoration for single tools
  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const snap = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    if (typeof snap.exportQuality === 'number') setExportQuality(snap.exportQuality);
    if (typeof snap.maxWidth === 'number') setMaxWidth(snap.maxWidth);
    if (typeof snap.targetW === 'number') setTargetW(snap.targetW);
    if (typeof snap.targetH === 'number') setTargetH(snap.targetH);
    if (typeof snap.upscaleFactor === 'number') setUpscaleFactor(snap.upscaleFactor);
    if (typeof snap.upscaleCrispness === 'number') setUpscaleCrispness(snap.upscaleCrispness);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const snap = history[historyIdx + 1];
    setHistoryIdx(historyIdx + 1);
    if (typeof snap.exportQuality === 'number') setExportQuality(snap.exportQuality);
    if (typeof snap.maxWidth === 'number') setMaxWidth(snap.maxWidth);
    if (typeof snap.targetW === 'number') setTargetW(snap.targetW);
    if (typeof snap.targetH === 'number') setTargetH(snap.targetH);
    if (typeof snap.upscaleFactor === 'number') setUpscaleFactor(snap.upscaleFactor);
    if (typeof snap.upscaleCrispness === 'number') setUpscaleCrispness(snap.upscaleCrispness);
  };

  const handleResetParams = () => {
    setErrorMsg(null);
    if (toolId === 'image-compressor') {
      setCompressionPreset('medium');
      setExportQuality(68);
      setMaxWidth(origDims.w || 1920);
      setTargetMaxKb(0);
      setExportFormat('image/webp');
    } else if (toolId === 'image-resizer') {
      setResizeMode('pixels');
      setScalePercent(100);
      setLockAspect(true);
      setResizeFitMode('stretch');
      setTargetW(origDims.w || 1200);
      setTargetH(origDims.h || 800);
    } else if (toolId === 'image-upscaler') {
      setUpscaleFactor(2);
      setUpscaleCrispness(28);
    }
  };

  // Batch conversion logic using modular convertImageFormatLocally engine
  const convertOneFile = async (
    item: BatchItem,
    fmt: ExportImageFormat,
    qualPct: number,
    bgFill: string
  ): Promise<BatchItem> => {
    try {
      const converted = await convertImageFormatLocally(item.file, {
        targetFormat: fmt,
        quality: qualPct,
        alphaFillColor: bgFill,
        fileName: item.file.name,
        originalSizeBytes: item.file.size,
      });
      if (item.outputUrl?.startsWith('blob:')) URL.revokeObjectURL(item.outputUrl);
      return {
        ...item,
        width: converted.width,
        height: converted.height,
        status: 'done',
        outputBlob: converted.blob,
        outputUrl: URL.createObjectURL(converted.blob),
        outputFilename: converted.filename,
      };
    } catch (err) {
      return {
        ...item,
        status: 'error',
        error: err instanceof Error ? err.message : 'Conversion failed.',
      };
    }
  };

  const handleBatchAddFiles = async (files: File[]) => {
    setErrorMsg(null);
    const validNew: BatchItem[] = [];
    for (const f of files) {
      const err = validateImageFile(f);
      if (err) {
        setErrorMsg(err);
        continue;
      }
      const sourceUrlObj = URL.createObjectURL(f);
      validNew.push({
        id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file: f,
        sourceUrl: sourceUrlObj,
        width: 0,
        height: 0,
        status: 'pending',
      });
    }
    if (validNew.length === 0) return;

    const combined = [...batchItems, ...validNew];
    setBatchItems(combined);
    await runBatchConversion(validNew, combined);
  };

  const runBatchConversion = async (
    targets: BatchItem[],
    currentAll: BatchItem[] = batchItems,
    fmt: ExportImageFormat = batchTargetFormat,
    qualPct: number = batchQuality,
    bgFill: string = alphaFillColor
  ) => {
    if (targets.length === 0) return;
    setBatchProgress({ current: 0, total: targets.length });
    const updatedMap = new Map<string, BatchItem>();

    for (let i = 0; i < targets.length; i++) {
      const converted = await convertOneFile(targets[i], fmt, qualPct, bgFill);
      updatedMap.set(converted.id, converted);
      setBatchProgress({ current: i + 1, total: targets.length });
    }

    setBatchItems(currentAll.map((it) => updatedMap.get(it.id) ?? it));
    setBatchProgress(null);
  };

  const handleBatchDownloadZip = async () => {
    const doneItems = batchItems.filter((it) => it.status === 'done' && it.outputBlob);
    if (doneItems.length === 0) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      const usedNames = new Set<string>();
      doneItems.forEach((it, idx) => {
        let name = it.outputFilename || `converted-${idx + 1}.png`;
        if (usedNames.has(name)) {
          name = name.replace(/(\.[^.]+)$/, `-${idx + 1}$1`);
        }
        usedNames.add(name);
        if (it.outputBlob) zip.file(name, it.outputBlob);
      });
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(zipBlob, `lifehub-converted-images-${doneItems.length}.zip`);
    } finally {
      setZipping(false);
    }
  };

  const clearBatch = () => {
    batchItems.forEach((it) => {
      if (it.sourceUrl.startsWith('blob:')) URL.revokeObjectURL(it.sourceUrl);
      if (it.outputUrl?.startsWith('blob:')) URL.revokeObjectURL(it.outputUrl);
    });
    setBatchItems([]);
    setErrorMsg(null);
  };

  // RENDER: BATCH CONVERTERS (Image Converter & Image Format Converter)
  if (isBatchConverter) {
    const activeFmtMeta = getFormatMeta(batchTargetFormat);
    const doneCount = batchItems.filter((i) => i.status === 'done').length;

    return (
      <div className="space-y-6">
        {batchItems.length === 0 ? (
          <div className="space-y-4">
            <ImageDropzone
              multiple
              onFilesSelected={handleBatchAddFiles}
              title="Drop or select one or multiple images to convert"
              subtitle="Supports PNG, JPG, JPEG, WebP, GIF, BMP · Batch convert and download individually or as a ZIP archive"
            />
            {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Conversion Settings
                  </h2>
                  <button
                    type="button"
                    onClick={clearBatch}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    New Batch
                  </button>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Target Output Format
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(supportedFormats.length > 0 ? supportedFormats : [
                      getFormatMeta('image/png'),
                      getFormatMeta('image/jpeg'),
                      getFormatMeta('image/webp'),
                    ]).map((fmt) => (
                      <button
                        key={fmt.mime}
                        type="button"
                        onClick={() => {
                          setBatchTargetFormat(fmt.mime);
                          runBatchConversion(batchItems, batchItems, fmt.mime, batchQuality, alphaFillColor);
                        }}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                          batchTargetFormat === fmt.mime
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {activeFmtMeta.supportsQuality && (
                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                      <span>Quality</span>
                      <span className="font-mono tabular-nums">{batchQuality}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={batchQuality}
                      onChange={(e) => setBatchQuality(Number(e.target.value))}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>
                )}

                {!activeFmtMeta.supportsAlpha ? (
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 space-y-2 text-xs text-amber-800 dark:text-amber-200">
                    <div className="font-semibold flex items-center gap-1.5">
                      <Info className="h-3.5 w-3.5 shrink-0" /> Transparency Notice
                    </div>
                    <p className="leading-relaxed text-[11px]">
                      {activeFmtMeta.label} does not support an alpha transparency channel. Transparent areas will be filled with the background color below. Choose PNG or WebP to preserve transparency.
                    </p>
                    <label className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-medium">Background Fill:</span>
                      <input
                        type="color"
                        value={alphaFillColor}
                        onChange={(e) => setAlphaFillColor(e.target.value)}
                        className="h-7 w-14 rounded cursor-pointer"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-2.5 text-[11px] text-emerald-700 dark:text-emerald-300">
                    {activeFmtMeta.label} preserves alpha transparency accurately.
                  </div>
                )}

                <button
                  type="button"
                  disabled={Boolean(batchProgress)}
                  onClick={() => runBatchConversion(batchItems)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  {batchProgress
                    ? `Converting ${batchProgress.current} of ${batchProgress.total}…`
                    : `Re-Convert All (${batchItems.length})`}
                </button>

                <label className="w-full inline-flex items-center justify-center gap-1.5 cursor-pointer rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500">
                  <Plus className="h-3.5 w-3.5" /> Add More Images
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) handleBatchAddFiles(Array.from(e.target.files));
                      e.target.value = '';
                    }}
                  />
                </label>

                <button
                  type="button"
                  disabled={doneCount === 0 || zipping || Boolean(batchProgress)}
                  onClick={handleBatchDownloadZip}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {zipping ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
                  {zipping ? 'Packing ZIP…' : `Download All ZIP (${doneCount})`}
                </button>

                {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              {batchProgress && (
                <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 p-3 space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                    <span>Converting images locally…</span>
                    <span>{batchProgress.current} / {batchProgress.total}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-blue-200 dark:bg-blue-900 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${Math.round((batchProgress.current / batchProgress.total) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {batchItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3"
                  >
                    <div
                      style={CHECKERBOARD_STYLE}
                      className="h-36 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-950 flex items-center justify-center"
                    >
                      <img
                        src={item.outputUrl || item.sourceUrl}
                        alt={item.file.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {item.outputFilename || item.file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (item.sourceUrl.startsWith('blob:')) URL.revokeObjectURL(item.sourceUrl);
                            if (item.outputUrl?.startsWith('blob:')) URL.revokeObjectURL(item.outputUrl);
                            setBatchItems((prev) => prev.filter((x) => x.id !== item.id));
                          }}
                          aria-label={`Remove ${item.file.name}`}
                          className="text-slate-400 hover:text-rose-500 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {item.width > 0 ? `${item.width} × ${item.height}px · ` : ''}
                        {formatFileSize(item.file.size)} →{' '}
                        <span className="text-slate-800 dark:text-slate-200 font-semibold">
                          {item.outputBlob ? formatFileSize(item.outputBlob.size) : 'Pending'}
                        </span>
                      </div>
                      {item.error && <p className="text-[11px] text-rose-500">{item.error}</p>}
                    </div>

                    <button
                      type="button"
                      disabled={item.status !== 'done' || !item.outputBlob}
                      onClick={() => {
                        if (item.outputBlob && item.outputFilename) {
                          triggerBlobDownload(item.outputBlob, item.outputFilename);
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 border border-slate-700 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40"
                    >
                      {item.status === 'done' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : null}
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // RENDER: SINGLE-IMAGE OPTIMIZATION TOOLS (Compressor, Resizer, Upscaler)
  const savedPct =
    sourceSize > 0 && outputBlob ? Math.round((1 - outputBlob.size / sourceSize) * 100) : 0;

  return (
    <div className="space-y-6">
      {!sourceUrl ? (
        <div className="space-y-3">
          <ImageDropzone onFilesSelected={(files) => files[0] && handleLoadSingleFile(files[0])} />
          {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <LoadedFileHeader
                fileName={sourceName}
                origWidth={origDims.w}
                origHeight={origDims.h}
                origSizeBytes={sourceSize}
                onReplaceFile={handleLoadSingleFile}
                onNewProject={resetProject}
              />

              <UndoRedoResetBar
                canUndo={historyIdx > 0}
                canRedo={historyIdx >= 0 && historyIdx < history.length - 1}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onReset={handleResetParams}
              />

              {/* IMAGE COMPRESSOR CONTROLS */}
              {toolId === 'image-compressor' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Compression Strength
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'low', label: 'Low', q: 85 },
                          { id: 'medium', label: 'Medium', q: 68 },
                          { id: 'high', label: 'High', q: 42 },
                          { id: 'custom', label: 'Custom', q: exportQuality },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setCompressionPreset(preset.id);
                            if (preset.id !== 'custom') {
                              setExportQuality(preset.q);
                              pushSnapshot({ exportQuality: preset.q, maxWidth });
                            }
                          }}
                          className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                            compressionPreset === preset.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Compression Quality</span>
                      <span className="font-mono tabular-nums">{exportQuality}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={exportQuality}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCompressionPreset('custom');
                        setExportQuality(val);
                      }}
                      onMouseUp={() => pushSnapshot({ exportQuality, maxWidth })}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Max Width Limit</span>
                      <span className="font-mono tabular-nums">{maxWidth}px</span>
                    </div>
                    <input
                      type="range"
                      min={320}
                      max={Math.max(320, origDims.w)}
                      value={maxWidth}
                      onChange={(e) => setMaxWidth(Number(e.target.value))}
                      onMouseUp={() => pushSnapshot({ exportQuality, maxWidth })}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Target File Size Limit (Optional)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'No Limit', kb: 0 },
                        { label: '100 KB', kb: 100 },
                        { label: '250 KB', kb: 250 },
                        { label: '500 KB', kb: 500 },
                        { label: '1 MB', kb: 1024 },
                      ].map((opt) => (
                        <button
                          key={opt.kb}
                          type="button"
                          onClick={() => setTargetMaxKb(opt.kb)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                            targetMaxKb === opt.kb
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {outputBlob && sourceSize > 0 && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 grid grid-cols-3 gap-2 text-center">
                      <div>
                        <div className="text-[11px] text-slate-500">Original</div>
                        <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatFileSize(sourceSize)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Compressed</div>
                        <div className="text-xs font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                          {formatFileSize(outputBlob.size)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">Space Saved</div>
                        <div
                          className={`text-xs font-bold font-mono tabular-nums ${
                            savedPct >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {savedPct >= 0 ? `${savedPct}%` : `+${Math.abs(savedPct)}%`}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* IMAGE RESIZER CONTROLS */}
              {toolId === 'image-resizer' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                    {(['pixels', 'percent'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setResizeMode(mode)}
                        className={`rounded-md py-1.5 text-xs font-semibold capitalize ${
                          resizeMode === mode
                            ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        By {mode}
                      </button>
                    ))}
                  </div>

                  {resizeMode === 'pixels' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Width (px)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={MAX_SAFE_DIMENSION_PX}
                          value={targetW}
                          onChange={(e) => {
                            const dims = calculateResizeDimensions({
                              origW: origDims.w,
                              origH: origDims.h,
                              targetW: Number(e.target.value),
                              targetH,
                              lockAspect,
                              changedAxis: 'w',
                            });
                            setTargetW(dims.width);
                            setTargetH(dims.height);
                            pushSnapshot({ targetW: dims.width, targetH: dims.height });
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Height (px)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={MAX_SAFE_DIMENSION_PX}
                          value={targetH}
                          onChange={(e) => {
                            const dims = calculateResizeDimensions({
                              origW: origDims.w,
                              origH: origDims.h,
                              targetW,
                              targetH: Number(e.target.value),
                              lockAspect,
                              changedAxis: 'h',
                            });
                            setTargetW(dims.width);
                            setTargetH(dims.height);
                            pushSnapshot({ targetW: dims.width, targetH: dims.height });
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                          <span>Scale Percentage</span>
                          <span className="font-mono tabular-nums">{scalePercent}%</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={250}
                          value={scalePercent}
                          onChange={(e) => {
                            const pct = Number(e.target.value);
                            setScalePercent(pct);
                            const w = Math.max(1, Math.min(MAX_SAFE_DIMENSION_PX, Math.round((origDims.w * pct) / 100)));
                            const h = Math.max(1, Math.min(MAX_SAFE_DIMENSION_PX, Math.round((origDims.h * pct) / 100)));
                            setTargetW(w);
                            setTargetH(h);
                          }}
                          className="mt-1.5 w-full accent-blue-600"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[25, 50, 75, 100, 150, 200].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => {
                              setScalePercent(pct);
                              const w = Math.max(1, Math.min(MAX_SAFE_DIMENSION_PX, Math.round((origDims.w * pct) / 100)));
                              const h = Math.max(1, Math.min(MAX_SAFE_DIMENSION_PX, Math.round((origDims.h * pct) / 100)));
                              setTargetW(w);
                              setTargetH(h);
                              pushSnapshot({ targetW: w, targetH: h });
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-mono font-semibold ${
                              scalePercent === pct
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lockAspect}
                      onChange={(e) => setLockAspect(e.target.checked)}
                      className="rounded accent-blue-600"
                    />
                    Maintain original aspect ratio
                  </label>

                  {!lockAspect && (
                    <div>
                      <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                        Canvas Fit Mode
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'stretch', label: 'Exact Fit' },
                            { id: 'contain', label: 'Contain' },
                            { id: 'cover', label: 'Crop Fill' },
                          ] as const
                        ).map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setResizeFitMode(mode.id)}
                            className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                              resizeFitMode === mode.id
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Common Image Dimensions
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {COMMON_DIMENSIONS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setLockAspect(false);
                            setResizeMode('pixels');
                            setTargetW(preset.w);
                            setTargetH(preset.h);
                            pushSnapshot({ targetW: preset.w, targetH: preset.h });
                          }}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {preset.label} ({preset.w}×{preset.h})
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* IMAGE UPSCALER CONTROLS */}
              {toolId === 'image-upscaler' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                    <strong>Honest Processing Note:</strong> Generative AI detail reconstruction requires an external cloud neural-network API. To protect your privacy and stay 100% free, this tool performs multi-step high-quality bicubic interpolation with optional edge-preserving crispness locally in your browser.
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Upscale Multiplier (Aspect Ratio Preserved)
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {[1.5, 2, 3, 4].map((factor) => (
                        <button
                          key={factor}
                          type="button"
                          onClick={() => {
                            setUpscaleFactor(factor);
                            pushSnapshot({ upscaleFactor: factor, upscaleCrispness });
                          }}
                          className={`rounded-lg border py-2 text-xs font-mono font-semibold ${
                            upscaleFactor === factor
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {factor}×
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Edge Crispness (Unsharp Mask)</span>
                      <span className="font-mono tabular-nums">{upscaleCrispness}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      value={upscaleCrispness}
                      onChange={(e) => setUpscaleCrispness(Number(e.target.value))}
                      onMouseUp={() => pushSnapshot({ upscaleFactor, upscaleCrispness })}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  {origDims.w * upscaleFactor > MAX_SAFE_DIMENSION_PX ||
                  origDims.h * upscaleFactor > MAX_SAFE_DIMENSION_PX ? (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      Output capped cleanly at {MAX_SAFE_DIMENSION_PX}px max edge to prevent browser memory overflow.
                    </p>
                  ) : null}
                </div>
              )}

              <ExportControls
                toolId={toolId}
                toolSuffix={
                  toolId === 'image-compressor'
                    ? 'compressed'
                    : toolId === 'image-resizer'
                    ? `${outDims.w}x${outDims.h}`
                    : `${upscaleFactor}x-upscaled`
                }
                originalName={sourceName}
                sourceDataUrl={sourceUrl}
                outputBlob={outputBlob}
                outputWidth={outDims.w}
                outputHeight={outDims.h}
                exportFormat={exportFormat}
                onChangeExportFormat={setExportFormat}
                exportQuality={exportQuality}
                onChangeExportQuality={setExportQuality}
                allowedFormats={
                  toolId === 'image-compressor'
                    ? ['image/webp', 'image/jpeg', 'image/png']
                    : ['image/png', 'image/jpeg', 'image/webp']
                }
                processing={processing}
                onReprocess={processSingle}
              />

              {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
            </div>
          </div>

          <div className="lg:col-span-7">
            <BeforeAfterPreview
              beforeUrl={sourceUrl}
              afterUrl={outputUrl}
              processing={processing}
              showCheckerboard={exportFormat !== 'image/jpeg'}
            />
          </div>
        </div>
      )}
    </div>
  );
};
