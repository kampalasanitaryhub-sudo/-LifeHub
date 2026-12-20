import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Loader2,
  Paintbrush,
  Pipette,
  RefreshCw,
  Sparkles,
  SplitSquareHorizontal,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  analyzeAutoEnhanceParams,
  applyUnsharpMaskPixels,
  applyWarmthAndFadeToPixels,
  buildCssFilterString,
  canvasToBlob,
  featherAlphaEdges,
  loadImageFromFile,
  loadImageFromUrl,
  removeBackgroundPixels,
  sampleAverageBorderColor,
  segmentBackgroundWithMediaPipe,
  type ExportImageFormat,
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

export type StudioAToolId =
  | 'background-remover'
  | 'photo-enhancer'
  | 'image-watermark-maker';

export const ImageStudioA: React.FC<{ toolId: StudioAToolId }> = ({ toolId }) => {
  const [sourceName, setSourceName] = useState('photo.png');
  const [sourceSize, setSourceSize] = useState(0);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [origDims, setOrigDims] = useState({ w: 0, h: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outDims, setOutDims] = useState({ w: 0, h: 0 });
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportImageFormat>('image/png');
  const [exportQuality, setExportQuality] = useState(92);

  // Background Remover state (100% On-Device MediaPipe Selfie Segmentation)
  const MAX_INTERACTIVE_PREVIEW_DIM = 720;
  const [bgCutMode, setBgCutMode] = useState<'none' | 'ai' | 'local-fallback'>('none');
  const [bgAiLoading, setBgAiLoading] = useState(false);
  const [bgAiDone, setBgAiDone] = useState(false);
  const [bgAiNotice, setBgAiNotice] = useState<string | null>(null);
  const [bgPreviewTab, setBgPreviewTab] = useState<'after' | 'split' | 'before'>('after');
  const [bgSplitPct, setBgSplitPct] = useState(50);

  const [bgMethod, setBgMethod] = useState<'flood-edges' | 'global-color'>('flood-edges');
  const [bgTolerance, setBgTolerance] = useState(32);
  const [bgFeather, setBgFeather] = useState(4);
  const [bgTargetColor, setBgTargetColor] = useState<{ r: number; g: number; b: number }>({
    r: 255,
    g: 255,
    b: 255,
  });
  const [bgSeedPoints, setBgSeedPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [bgFillMode, setBgFillMode] = useState<'transparent' | 'white' | 'navy' | 'custom'>('transparent');
  const [bgCustomHex, setBgCustomHex] = useState('#0f172a');
  const [bgToolMode, setBgToolMode] = useState<'eyedropper' | 'erase' | 'restore'>('erase');
  const [bgBrushSize, setBgBrushSize] = useState(36);
  const [transparentPixelPct, setTransparentPixelPct] = useState(0);
  const bgAiCutoutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgAiBusyRef = useRef(false);
  const bgAiAbortRef = useRef<AbortController | null>(null);
  const bgManualMaskRef = useRef<HTMLCanvasElement | null>(null); // small <=720px mask: red=erase, green=restore
  const bgManualHasStrokesRef = useRef(false);
  const bgSmallOrigRef = useRef<HTMLCanvasElement | null>(null); // small <=720px original image for instant restore brush
  const bgInteractiveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgPaintingRef = useRef(false);
  const bgLastPtRef = useRef<{ x: number; y: number } | null>(null);
  const processingRunIdRef = useRef(0);
  const [bgTick, setBgTick] = useState(0);

  // Photo Enhancer state
  const [enhBrightness, setEnhBrightness] = useState(100);
  const [enhContrast, setEnhContrast] = useState(100);
  const [enhSaturate, setEnhSaturate] = useState(100);
  const [enhWarmth, setEnhWarmth] = useState(0);
  const [enhSharpness, setEnhSharpness] = useState(0);
  const [autoAppliedNote, setAutoAppliedNote] = useState<string | null>(null);

  // Watermark Maker state
  const [wmType, setWmType] = useState<'text' | 'image'>('text');
  const [wmText, setWmText] = useState('© LifeHub Studio');
  const [wmTextColor, setWmTextColor] = useState('#ffffff');
  const [wmSizePct, setWmSizePct] = useState(5); // % of image width
  const [wmOpacity, setWmOpacity] = useState(55);
  const [wmRotation, setWmRotation] = useState(-20);
  const [wmTiled, setWmTiled] = useState(false);
  const [wmTileSpacing, setWmTileSpacing] = useState(26); // % of image width
  const [wmPosX, setWmPosX] = useState(85); // %
  const [wmPosY, setWmPosY] = useState(88); // %
  const [wmLogoUrl, setWmLogoUrl] = useState<string | null>(null);
  const wmLogoImgRef = useRef<HTMLImageElement | null>(null);

  // Generic Undo/Redo history
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const pushSnapshot = useCallback((snap: Record<string, unknown>) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      const next = [...sliced, snap].slice(-25);
      setHistoryIdx(next.length - 1);
      return next;
    });
  }, [historyIdx]);

  const getBgPreviewSize = useCallback((w: number, h: number) => {
    const longest = Math.max(w, h);
    const scale = longest > MAX_INTERACTIVE_PREVIEW_DIM ? MAX_INTERACTIVE_PREVIEW_DIM / longest : 1;
    return {
      pw: Math.max(1, Math.round(w * scale)),
      ph: Math.max(1, Math.round(h * scale)),
    };
  }, []);

  const initBgManualMask = useCallback(
    (w: number, h: number, img?: HTMLImageElement) => {
      const { pw, ph } = getBgPreviewSize(w, h);
      const mask = document.createElement('canvas');
      mask.width = pw;
      mask.height = ph;
      bgManualMaskRef.current = mask;
      bgManualHasStrokesRef.current = false;

      if (img) {
        const smallOrig = document.createElement('canvas');
        smallOrig.width = pw;
        smallOrig.height = ph;
        const sCtx = smallOrig.getContext('2d');
        if (sCtx) sCtx.drawImage(img, 0, 0, pw, ph);
        bgSmallOrigRef.current = smallOrig;
      } else {
        bgSmallOrigRef.current = null;
      }
      setBgTick((t) => t + 1);
    },
    [getBgPreviewSize]
  );

  const captureBgSnapshot = useCallback(
    (overrides?: Partial<{
      bgCutMode: 'none' | 'ai' | 'local-fallback';
      bgMethod: 'flood-edges' | 'global-color';
      bgTolerance: number;
      bgFeather: number;
      bgFillMode: 'transparent' | 'white' | 'navy' | 'custom';
      bgCustomHex: string;
      bgTargetColor: { r: number; g: number; b: number };
      bgSeedPoints: Array<{ x: number; y: number }>;
    }>) => {
      const maskDataUrl =
        bgManualHasStrokesRef.current && bgManualMaskRef.current
          ? bgManualMaskRef.current.toDataURL('image/png')
          : null;
      return {
        bgCutMode: overrides?.bgCutMode ?? bgCutMode,
        bgMethod: overrides?.bgMethod ?? bgMethod,
        bgTolerance: overrides?.bgTolerance ?? bgTolerance,
        bgFeather: overrides?.bgFeather ?? bgFeather,
        bgFillMode: overrides?.bgFillMode ?? bgFillMode,
        bgCustomHex: overrides?.bgCustomHex ?? bgCustomHex,
        bgTargetColor: overrides?.bgTargetColor ?? bgTargetColor,
        bgSeedPoints: overrides?.bgSeedPoints ?? bgSeedPoints,
        maskDataUrl,
      };
    },
    [
      bgCutMode,
      bgMethod,
      bgTolerance,
      bgFeather,
      bgFillMode,
      bgCustomHex,
      bgTargetColor,
      bgSeedPoints,
    ]
  );

  const resetAllSettings = useCallback((img?: HTMLImageElement) => {
    bgAiAbortRef.current?.abort();
    bgAiAbortRef.current = null;
    bgAiBusyRef.current = false;
    setBgAiLoading(false);
    setBgAiDone(false);
    bgAiCutoutCanvasRef.current = null;
    setBgCutMode('none');
    setBgAiNotice(null);
    setBgPreviewTab('after');
    setBgMethod('flood-edges');
    setBgTolerance(32);
    setBgFeather(4);
    setBgSeedPoints([]);
    setBgFillMode('transparent');
    setBgToolMode('erase');
    setAutoAppliedNote(null);
    setEnhBrightness(100);
    setEnhContrast(100);
    setEnhSaturate(100);
    setEnhWarmth(0);
    setEnhSharpness(0);
    setWmType('text');
    setWmText('© LifeHub Studio');
    setWmTextColor('#ffffff');
    setWmSizePct(5);
    setWmOpacity(55);
    setWmRotation(-20);
    setWmTiled(false);
    setWmPosX(85);
    setWmPosY(88);

    if (img) {
      initBgManualMask(img.naturalWidth, img.naturalHeight, img);
      const probe = document.createElement('canvas');
      const sw = Math.min(200, img.naturalWidth);
      const sh = Math.min(200, img.naturalHeight);
      probe.width = sw;
      probe.height = sh;
      const pCtx = probe.getContext('2d');
      let avg = { r: 255, g: 255, b: 255 };
      if (pCtx) {
        pCtx.drawImage(img, 0, 0, sw, sh);
        avg = sampleAverageBorderColor(pCtx.getImageData(0, 0, sw, sh).data, sw, sh);
        setBgTargetColor(avg);
      }
      setHistory([
        {
          bgCutMode: 'none',
          bgMethod: 'flood-edges',
          bgTolerance: 32,
          bgFeather: 4,
          bgFillMode: 'transparent',
          bgCustomHex: '#0f172a',
          bgTargetColor: avg,
          bgSeedPoints: [],
          maskDataUrl: null,
        },
      ]);
      setHistoryIdx(0);
    } else {
      setHistory([]);
      setHistoryIdx(-1);
    }
  }, [initBgManualMask]);

  const handleLoadFile = async (file: File) => {
    setErrorMsg(null);
    try {
      const loaded = await loadImageFromFile(file);
      if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
      imgRef.current = loaded.image;
      setSourceName(file.name);
      setSourceSize(file.size);
      setSourceUrl(loaded.objectUrl);
      setOrigDims({ w: loaded.width, h: loaded.height });
      resetAllSettings(loaded.image);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load image file.');
    }
  };

  const handleNewProject = () => {
    if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
    if (outputUrl && outputUrl.startsWith('blob:')) URL.revokeObjectURL(outputUrl);
    imgRef.current = null;
    setSourceUrl(null);
    setOutputBlob(null);
    setOutputUrl(null);
    setErrorMsg(null);
  };

  useEffect(() => {
    const reopenId = consumePendingReopenProjectId();
    if (!reopenId) return;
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
        resetAllSettings(img);
      } catch {
        // ignore
      }
    });
  }, [toolId, resetAllSettings]);

  useEffect(() => {
    return () => {
      if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
      if (outputUrl && outputUrl.startsWith('blob:')) URL.revokeObjectURL(outputUrl);
      if (wmLogoUrl && wmLogoUrl.startsWith('blob:')) URL.revokeObjectURL(wmLogoUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runProcessing = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !sourceUrl) return;
    const runId = ++processingRunIdRef.current;
    setProcessing(true);
    setErrorMsg(null);

    try {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context is unavailable.');

      if (toolId === 'background-remover') {
        if (bgCutMode === 'ai' && bgAiCutoutCanvasRef.current) {
          // Use on-device MediaPipe segmentation cutout and apply Edge Feather
          ctx.drawImage(bgAiCutoutCanvasRef.current, 0, 0, w, h);
        } else {
          ctx.drawImage(img, 0, 0);
        }

        const needsPixelOps =
          (bgCutMode === 'ai' && (bgSeedPoints.length > 0 || bgFeather > 0)) ||
          bgCutMode === 'local-fallback' ||
          bgManualHasStrokesRef.current;

        const imgData = ctx.getImageData(0, 0, w, h);

        if (needsPixelOps) {
          if (bgCutMode === 'ai' && bgAiCutoutCanvasRef.current) {
            if (bgSeedPoints.length > 0) {
              removeBackgroundPixels(imgData.data, w, h, {
                mode: 'flood-edges',
                targetColor: bgTargetColor,
                tolerance: bgTolerance,
                feather: bgFeather,
                seedPoints: bgSeedPoints,
              });
            }
            if (bgFeather > 0) {
              featherAlphaEdges(imgData.data, w, h, bgFeather);
            }
          } else if (bgCutMode === 'local-fallback') {
            removeBackgroundPixels(imgData.data, w, h, {
              mode: bgMethod,
              targetColor: bgTargetColor,
              tolerance: bgTolerance,
              feather: bgFeather,
              seedPoints: bgSeedPoints.length > 0 ? bgSeedPoints : undefined,
            });
          }

          // Apply small manual touch-up mask scaled smoothly to full resolution only when painted
          const maskCanvas = bgManualMaskRef.current;
          if (maskCanvas && bgManualHasStrokesRef.current) {
            const origCanvas = document.createElement('canvas');
            origCanvas.width = w;
            origCanvas.height = h;
            const oCtx = origCanvas.getContext('2d');

            const scaledMaskCanvas = document.createElement('canvas');
            scaledMaskCanvas.width = w;
            scaledMaskCanvas.height = h;
            const mCtx = scaledMaskCanvas.getContext('2d');

            if (oCtx && mCtx) {
              oCtx.drawImage(img, 0, 0, w, h);
              mCtx.drawImage(maskCanvas, 0, 0, w, h);
              const origPixels = oCtx.getImageData(0, 0, w, h).data;
              const maskPixels = mCtx.getImageData(0, 0, w, h).data;
              for (let i = 0; i < maskPixels.length; i += 4) {
                if (maskPixels[i + 3] > 20) {
                  if (maskPixels[i] > maskPixels[i + 1]) {
                    imgData.data[i + 3] = 0;
                  } else {
                    imgData.data[i] = origPixels[i];
                    imgData.data[i + 1] = origPixels[i + 1];
                    imgData.data[i + 2] = origPixels[i + 2];
                    imgData.data[i + 3] = origPixels[i + 3];
                  }
                }
              }
            }
          }

          ctx.putImageData(imgData, 0, 0);
        }

        // Count actual transparent pixels
        let transCount = 0;
        for (let i = 3; i < imgData.data.length; i += 4) {
          if (imgData.data[i] < 128) transCount++;
        }
        if (runId !== processingRunIdRef.current) return;
        setTransparentPixelPct(Math.round((transCount / Math.max(1, w * h)) * 100));

        // If user picked solid replacement background OR exporting to non-alpha JPEG
        const needsFill = bgFillMode !== 'transparent' || exportFormat === 'image/jpeg';
        if (needsFill) {
          const fillHex =
            bgFillMode === 'white'
              ? '#ffffff'
              : bgFillMode === 'navy'
              ? '#0f172a'
              : bgFillMode === 'custom'
              ? bgCustomHex
              : '#ffffff';
          const bgCanvas = document.createElement('canvas');
          bgCanvas.width = w;
          bgCanvas.height = h;
          const bgCtx = bgCanvas.getContext('2d');
          if (bgCtx) {
            bgCtx.fillStyle = fillHex;
            bgCtx.fillRect(0, 0, w, h);
            bgCtx.drawImage(canvas, 0, 0);
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(bgCanvas, 0, 0);
          }
        }

        // Paint interactive preview at small <= 720px resolution so mobile touch brush never freezes
        const interactive = bgInteractiveCanvasRef.current;
        if (interactive) {
          const { pw, ph } = getBgPreviewSize(w, h);
          interactive.width = pw;
          interactive.height = ph;
          const iCtx = interactive.getContext('2d');
          if (iCtx) {
            iCtx.clearRect(0, 0, pw, ph);
            iCtx.drawImage(canvas, 0, 0, pw, ph);
          }
        }
      } else if (toolId === 'photo-enhancer') {
        if (exportFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.filter = buildCssFilterString({
          brightness: enhBrightness,
          contrast: enhContrast,
          saturate: enhSaturate,
        });
        ctx.drawImage(img, 0, 0);
        ctx.filter = 'none';

        if (enhWarmth !== 0 || enhSharpness > 0) {
          const imgData = ctx.getImageData(0, 0, w, h);
          if (enhWarmth !== 0) applyWarmthAndFadeToPixels(imgData.data, enhWarmth, 0);
          if (enhSharpness > 0) applyUnsharpMaskPixels(imgData.data, w, h, enhSharpness);
          ctx.putImageData(imgData, 0, 0);
        }
      } else if (toolId === 'image-watermark-maker') {
        if (exportFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0);

        const rad = (wmRotation * Math.PI) / 180;
        const alpha = Math.min(1, Math.max(0.05, wmOpacity / 100));
        const logoImg = wmLogoImgRef.current;
        const drawMarkAt = (cx: number, cy: number) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rad);
          ctx.globalAlpha = alpha;
          if (wmType === 'image' && logoImg) {
            const targetW = Math.max(24, (wmSizePct / 100) * w * 2.5);
            const targetH = (targetW / Math.max(1, logoImg.naturalWidth)) * logoImg.naturalHeight;
            ctx.drawImage(logoImg, -targetW / 2, -targetH / 2, targetW, targetH);
          } else if (wmText.trim()) {
            const fontSize = Math.max(14, Math.round((wmSizePct / 100) * w));
            ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = wmTextColor;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0,0,0,0.35)';
            ctx.shadowBlur = Math.max(2, fontSize * 0.1);
            ctx.fillText(wmText, 0, 0);
          }
          ctx.restore();
        };

        if (wmTiled) {
          const step = Math.max(80, Math.round((wmTileSpacing / 100) * w));
          for (let y = -h * 0.2; y <= h * 1.2; y += step) {
            for (let x = -w * 0.2; x <= w * 1.2; x += step) {
              drawMarkAt(x + (Math.round(y / step) % 2 === 0 ? 0 : step * 0.5), y);
            }
          }
        } else {
          drawMarkAt((wmPosX / 100) * w, (wmPosY / 100) * h);
        }
      }

      const blob = await canvasToBlob(canvas, exportFormat, exportQuality / 100);
      if (runId !== processingRunIdRef.current) return;
      setOutputUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      setOutputBlob(blob);
      setOutDims({ w, h });
    } catch (err) {
      if (runId === processingRunIdRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Processing failed.');
      }
    } finally {
      if (runId === processingRunIdRef.current) {
        setProcessing(false);
      }
    }
  }, [
    sourceUrl,
    toolId,
    bgCutMode,
    bgMethod,
    bgTargetColor,
    bgTolerance,
    bgFeather,
    bgSeedPoints,
    bgFillMode,
    bgCustomHex,
    exportFormat,
    exportQuality,
    bgTick,
    getBgPreviewSize,
    enhBrightness,
    enhContrast,
    enhSaturate,
    enhWarmth,
    enhSharpness,
    wmType,
    wmText,
    wmTextColor,
    wmSizePct,
    wmOpacity,
    wmRotation,
    wmTiled,
    wmTileSpacing,
    wmPosX,
    wmPosY,
    wmLogoUrl,
  ]);

  useEffect(() => {
    if (sourceUrl) {
      const timer = window.setTimeout(runProcessing, 110);
      return () => window.clearTimeout(timer);
    }
  }, [sourceUrl, runProcessing]);

  const handleAutoEnhance = () => {
    const img = imgRef.current;
    if (!img) return;
    const probe = document.createElement('canvas');
    const sw = Math.min(480, img.naturalWidth);
    const sh = Math.max(1, Math.round((sw / img.naturalWidth) * img.naturalHeight));
    probe.width = sw;
    probe.height = sh;
    const pCtx = probe.getContext('2d');
    if (!pCtx) return;
    pCtx.drawImage(img, 0, 0, sw, sh);
    const params = analyzeAutoEnhanceParams(pCtx.getImageData(0, 0, sw, sh).data);
    setEnhBrightness(params.brightnessPct);
    setEnhContrast(params.contrastPct);
    setEnhSaturate(params.saturatePct);
    setEnhWarmth(params.warmth);
    setEnhSharpness(params.sharpnessPct);
    setAutoAppliedNote(
      `Balanced tone from histogram (mean luminance ${params.meanLuminance}/255, dynamic range ${params.dynamicRange}).`
    );
    pushSnapshot({
      enhBrightness: params.brightnessPct,
      enhContrast: params.contrastPct,
      enhSaturate: params.saturatePct,
      enhWarmth: params.warmth,
      enhSharpness: params.sharpnessPct,
    });
  };

  const handleCancelAiCut = useCallback(() => {
    bgAiAbortRef.current?.abort();
    bgAiAbortRef.current = null;
    bgAiBusyRef.current = false;
    setBgAiLoading(false);
  }, []);

  const runAiBackgroundRemoval = useCallback(async () => {
    const img = imgRef.current;
    if (!img || bgAiBusyRef.current) return;

    bgAiBusyRef.current = true;
    setBgToolMode('erase');
    setBgPreviewTab('after');
    setBgAiDone(false);
    setBgAiLoading(true);
    setBgAiNotice(null);
    setErrorMsg(null);

    const controller = new AbortController();
    bgAiAbortRef.current = controller;

    try {
      const aiCutout = await segmentBackgroundWithMediaPipe(img, controller.signal);
      if (controller.signal.aborted || bgAiAbortRef.current !== controller) return;

      bgAiCutoutCanvasRef.current = aiCutout;
      setBgFeather(4);
      setBgCutMode('ai');
      setBgAiDone(true);
      setBgAiNotice(null);
      setBgTick((t) => t + 1);
      pushSnapshot(captureBgSnapshot({ bgCutMode: 'ai', bgFeather: 4 }));
    } catch (err) {
      if ((err instanceof Error && err.name === 'AbortError') || controller.signal.aborted) {
        return;
      }
      const reason =
        err instanceof Error
          ? err.message
          : 'Could not initialize on-device MediaPipe model.';
      setBgAiNotice(`${reason} Switched to local Edge Flood-Fill.`);
      setBgCutMode('local-fallback');
      pushSnapshot(captureBgSnapshot({ bgCutMode: 'local-fallback' }));
    } finally {
      if (bgAiAbortRef.current === controller) {
        bgAiAbortRef.current = null;
        bgAiBusyRef.current = false;
        setBgAiLoading(false);
      }
    }
  }, [captureBgSnapshot, pushSnapshot]);

  const handleEraseBgTap = () => {
    if (bgAiBusyRef.current || bgAiLoading) return;
    setBgToolMode('erase');
    if (bgCutMode !== 'ai' || !bgAiCutoutCanvasRef.current) {
      void runAiBackgroundRemoval();
    }
  };

  // Interactive BG Remover canvas click / paint handlers (small <=720px preview canvas)
  const getBgCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = bgInteractiveCanvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(el.width - 1, ((e.clientX - rect.left) / rect.width) * el.width)),
      y: Math.max(0, Math.min(el.height - 1, ((e.clientY - rect.top) / rect.height) * el.height)),
    };
  };

  const paintBgManualSegment = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    mode: 'erase' | 'restore'
  ) => {
    const mask = bgManualMaskRef.current;
    const interactive = bgInteractiveCanvasRef.current;
    if (!mask || !interactive) return;

    const radius = Math.max(4, (bgBrushSize / 2) * (Math.max(mask.width, mask.height) / 700));

    // 1) Record stroke on small <=720px mask (committed to full-res ONLY on pointerup)
    const mCtx = mask.getContext('2d');
    if (mCtx) {
      mCtx.save();
      mCtx.lineCap = 'round';
      mCtx.lineJoin = 'round';
      mCtx.lineWidth = radius * 2;
      mCtx.strokeStyle = mode === 'erase' ? '#ef4444' : '#22c55e';
      mCtx.beginPath();
      mCtx.moveTo(from.x, from.y);
      mCtx.lineTo(to.x, to.y);
      mCtx.stroke();
      mCtx.restore();
    }

    // 2) Paint immediately at 60fps onto small <=720px interactive display canvas (zero React re-render)
    const iCtx = interactive.getContext('2d');
    if (iCtx) {
      iCtx.save();
      iCtx.lineCap = 'round';
      iCtx.lineJoin = 'round';
      iCtx.lineWidth = radius * 2;
      if (mode === 'erase') {
        if (bgFillMode === 'transparent' && exportFormat !== 'image/jpeg') {
          iCtx.globalCompositeOperation = 'destination-out';
          iCtx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
          iCtx.strokeStyle =
            bgFillMode === 'white'
              ? '#ffffff'
              : bgFillMode === 'navy'
              ? '#0f172a'
              : bgFillMode === 'custom'
              ? bgCustomHex
              : '#ffffff';
        }
        iCtx.beginPath();
        iCtx.moveTo(from.x, from.y);
        iCtx.lineTo(to.x, to.y);
        iCtx.stroke();
      } else if (bgSmallOrigRef.current) {
        const pattern = iCtx.createPattern(bgSmallOrigRef.current, 'no-repeat');
        if (pattern) {
          iCtx.strokeStyle = pattern;
          iCtx.beginPath();
          iCtx.moveTo(from.x, from.y);
          iCtx.lineTo(to.x, to.y);
          iCtx.stroke();
        }
      }
      iCtx.restore();
    }
  };

  const handleBgPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getBgCanvasPoint(e);
    const img = imgRef.current;
    const interactive = bgInteractiveCanvasRef.current;
    if (!pt || !img || !interactive) return;

    if (bgToolMode === 'eyedropper') {
      const origX = Math.max(
        0,
        Math.min(img.naturalWidth - 1, Math.round((pt.x / Math.max(1, interactive.width)) * img.naturalWidth))
      );
      const origY = Math.max(
        0,
        Math.min(img.naturalHeight - 1, Math.round((pt.y / Math.max(1, interactive.height)) * img.naturalHeight))
      );
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      const cCtx = c.getContext('2d');
      if (!cCtx) return;
      cCtx.drawImage(img, origX, origY, 1, 1, 0, 0, 1, 1);
      const px = cCtx.getImageData(0, 0, 1, 1).data;
      const nextColor = { r: px[0], g: px[1], b: px[2] };
      const nextSeeds = [...bgSeedPoints.slice(-12), { x: origX, y: origY }];
      setBgTargetColor(nextColor);
      setBgSeedPoints(nextSeeds);
      if (bgCutMode === 'none') {
        setBgCutMode('local-fallback');
      }
      pushSnapshot(
        captureBgSnapshot({
          bgCutMode: bgCutMode === 'none' ? 'local-fallback' : bgCutMode,
          bgTargetColor: nextColor,
          bgSeedPoints: nextSeeds,
        })
      );
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    bgPaintingRef.current = true;
    bgLastPtRef.current = pt;
    paintBgManualSegment(pt, pt, bgToolMode);
  };

  const handleBgPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!bgPaintingRef.current || bgToolMode === 'eyedropper') return;
    const pt = getBgCanvasPoint(e);
    if (!pt || !bgLastPtRef.current) return;
    paintBgManualSegment(bgLastPtRef.current, pt, bgToolMode);
    bgLastPtRef.current = pt;
  };

  const handleBgPointerUp = () => {
    if (bgPaintingRef.current) {
      bgPaintingRef.current = false;
      bgLastPtRef.current = null;
      bgManualHasStrokesRef.current = true;
      setBgTick((t) => t + 1);
      pushSnapshot(captureBgSnapshot());
    }
  };

  const applyBgSnapshot = useCallback(async (snap: Record<string, unknown>) => {
    if (
      snap.bgCutMode === 'none' ||
      snap.bgCutMode === 'ai' ||
      snap.bgCutMode === 'local-fallback'
    ) {
      setBgCutMode(snap.bgCutMode);
    }
    if (snap.bgMethod === 'flood-edges' || snap.bgMethod === 'global-color') {
      setBgMethod(snap.bgMethod);
    }
    if (typeof snap.bgTolerance === 'number') setBgTolerance(snap.bgTolerance);
    if (typeof snap.bgFeather === 'number') setBgFeather(snap.bgFeather);
    if (
      snap.bgFillMode === 'transparent' ||
      snap.bgFillMode === 'white' ||
      snap.bgFillMode === 'navy' ||
      snap.bgFillMode === 'custom'
    ) {
      setBgFillMode(snap.bgFillMode);
    }
    if (typeof snap.bgCustomHex === 'string') setBgCustomHex(snap.bgCustomHex);
    if (snap.bgTargetColor && typeof snap.bgTargetColor === 'object') {
      setBgTargetColor(snap.bgTargetColor as { r: number; g: number; b: number });
    }
    if (Array.isArray(snap.bgSeedPoints)) {
      setBgSeedPoints(snap.bgSeedPoints as Array<{ x: number; y: number }>);
    }

    const mask = bgManualMaskRef.current;
    if (mask) {
      const mCtx = mask.getContext('2d');
      if (mCtx) {
        mCtx.clearRect(0, 0, mask.width, mask.height);
        if (typeof snap.maskDataUrl === 'string' && snap.maskDataUrl) {
          bgManualHasStrokesRef.current = true;
          try {
            const maskImg = await loadImageFromUrl(snap.maskDataUrl);
            mCtx.drawImage(maskImg, 0, 0, mask.width, mask.height);
          } catch {
            // ignore
          }
        } else {
          bgManualHasStrokesRef.current = false;
        }
      }
    }
    setBgTick((t) => t + 1);
  }, []);

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const snap = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    if (toolId === 'background-remover') {
      void applyBgSnapshot(snap);
      return;
    }
    if (typeof snap.enhBrightness === 'number') setEnhBrightness(snap.enhBrightness);
    if (typeof snap.enhContrast === 'number') setEnhContrast(snap.enhContrast);
    if (typeof snap.enhSaturate === 'number') setEnhSaturate(snap.enhSaturate);
    if (typeof snap.enhWarmth === 'number') setEnhWarmth(snap.enhWarmth);
    if (typeof snap.enhSharpness === 'number') setEnhSharpness(snap.enhSharpness);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const snap = history[historyIdx + 1];
    setHistoryIdx(historyIdx + 1);
    if (toolId === 'background-remover') {
      void applyBgSnapshot(snap);
      return;
    }
    if (typeof snap.enhBrightness === 'number') setEnhBrightness(snap.enhBrightness);
    if (typeof snap.enhContrast === 'number') setEnhContrast(snap.enhContrast);
    if (typeof snap.enhSaturate === 'number') setEnhSaturate(snap.enhSaturate);
    if (typeof snap.enhWarmth === 'number') setEnhWarmth(snap.enhWarmth);
    if (typeof snap.enhSharpness === 'number') setEnhSharpness(snap.enhSharpness);
  };

  return (
    <div className="space-y-6">
      {toolId === 'background-remover' && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200">
            AI Segmentation: On-Device ✅ - MediaPipe - No API Needed
          </span>
          {bgCutMode === 'ai' && sourceUrl && (
            <button
              type="button"
              disabled={bgAiLoading}
              onClick={() => void runAiBackgroundRemoval()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white/90 dark:bg-emerald-900/50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-100 hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${bgAiLoading ? 'animate-spin' : ''}`} />
              Re-run AI
            </button>
          )}
        </div>
      )}

      {!sourceUrl ? (
        <div className="space-y-3">
          <ImageDropzone onFilesSelected={(files) => files[0] && handleLoadFile(files[0])} />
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
                onReplaceFile={handleLoadFile}
                onNewProject={handleNewProject}
              />

              <UndoRedoResetBar
                canUndo={historyIdx > 0}
                canRedo={historyIdx >= 0 && historyIdx < history.length - 1}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onReset={() => resetAllSettings(imgRef.current ?? undefined)}
              />

              {/* BACKGROUND REMOVER CONTROLS */}
              {toolId === 'background-remover' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {bgAiNotice && (
                    <div className="rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3 text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                      {bgAiNotice}
                    </div>
                  )}

                  {bgCutMode === 'local-fallback' && (
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                      <button
                        type="button"
                        onClick={() => setBgMethod('flood-edges')}
                        className={`rounded-md py-1.5 text-xs font-semibold ${
                          bgMethod === 'flood-edges'
                            ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Edge Flood-Fill
                      </button>
                      <button
                        type="button"
                        onClick={() => setBgMethod('global-color')}
                        className={`rounded-md py-1.5 text-xs font-semibold ${
                          bgMethod === 'global-color'
                            ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Color Key Match
                      </button>
                    </div>
                  )}

                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Interactive Canvas Tool
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBgToolMode('eyedropper')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border py-2 px-2 text-xs font-semibold ${
                          bgToolMode === 'eyedropper'
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Pipette className="h-3.5 w-3.5 shrink-0" /> Pick BG
                      </button>
                      <button
                        type="button"
                        disabled={bgAiLoading}
                        onClick={handleEraseBgTap}
                        aria-label="Erase BG"
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border py-2 px-2 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed ${
                          bgToolMode === 'erase'
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 hover:border-blue-500'
                        }`}
                      >
                        {bgAiLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                        ) : (
                          <Eraser className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          {bgAiLoading
                            ? 'AI Cutting... Please wait...'
                            : bgAiDone
                            ? 'Done ✅'
                            : 'Erase BG'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBgToolMode('restore')}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border py-2 px-2 text-xs font-semibold ${
                          bgToolMode === 'restore'
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Paintbrush className="h-3.5 w-3.5 shrink-0" /> Restore
                      </button>
                    </div>
                    {bgAiLoading && (
                      <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-300">
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                          AI Cutting... Please wait...
                        </span>
                        <button
                          type="button"
                          onClick={handleCancelAiCut}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 shrink-0"
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Color Tolerance</span>
                      <span className="font-mono tabular-nums">{bgTolerance}</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={115}
                      value={bgTolerance}
                      onChange={(e) => setBgTolerance(Number(e.target.value))}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Edge Feather Softness</span>
                      <span className="font-mono tabular-nums">{bgFeather}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={bgFeather}
                      onChange={(e) => setBgFeather(Number(e.target.value))}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  {bgToolMode !== 'eyedropper' && (
                    <div>
                      <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span>Refine Brush Size</span>
                        <span className="font-mono tabular-nums">{bgBrushSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={120}
                        value={bgBrushSize}
                        onChange={(e) => setBgBrushSize(Number(e.target.value))}
                        className="mt-1.5 w-full accent-blue-600"
                      />
                    </div>
                  )}

                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Output Backdrop
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'transparent', label: 'Transparent' },
                          { id: 'white', label: 'White' },
                          { id: 'navy', label: 'Navy' },
                          { id: 'custom', label: 'Custom' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setBgFillMode(opt.id);
                            pushSnapshot(captureBgSnapshot({ bgFillMode: opt.id }));
                          }}
                          className={`rounded-lg border py-1.5 text-xs font-semibold ${
                            bgFillMode === opt.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {bgFillMode === 'custom' && (
                      <input
                        type="color"
                        value={bgCustomHex}
                        onChange={(e) => setBgCustomHex(e.target.value)}
                        className="mt-2 h-8 w-full rounded cursor-pointer"
                      />
                    )}
                  </div>

                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 px-3 py-2 flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">
                      Detected Transparent Area:
                    </span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {transparentPixelPct}% of pixels
                    </span>
                  </div>
                </div>
              )}

              {/* PHOTO ENHANCER CONTROLS */}
              {toolId === 'photo-enhancer' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                    <strong>Honest Enhancement Note:</strong> AI detail synthesis (reconstructing lost pixels) requires a cloud generative API. This enhancer uses genuine histogram auto-levels, tone balance, vibrance, and unsharp-mask sharpening without inventing fake details.
                  </div>

                  <button
                    type="button"
                    onClick={handleAutoEnhance}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Wand2 className="h-4 w-4" /> Auto-Enhance Exposure & Color
                  </button>

                  {autoAppliedNote && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 flex items-start gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{autoAppliedNote}</span>
                    </p>
                  )}

                  {[
                    { label: 'Brightness', val: enhBrightness, set: setEnhBrightness, min: 50, max: 180, unit: '%' },
                    { label: 'Contrast', val: enhContrast, set: setEnhContrast, min: 60, max: 180, unit: '%' },
                    { label: 'Color Vibrance', val: enhSaturate, set: setEnhSaturate, min: 40, max: 180, unit: '%' },
                    { label: 'Warmth / Temperature', val: enhWarmth, set: setEnhWarmth, min: -60, max: 60, unit: '' },
                    { label: 'Sharpness (Unsharp Mask)', val: enhSharpness, set: setEnhSharpness, min: 0, max: 100, unit: '%' },
                  ].map((s) => (
                    <label key={s.label} className="block text-xs">
                      <div className="flex justify-between text-slate-700 dark:text-slate-300">
                        <span>{s.label}</span>
                        <span className="font-mono tabular-nums">
                          {s.val}
                          {s.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        value={s.val}
                        onChange={(e) => s.set(Number(e.target.value))}
                        className="mt-1 w-full accent-blue-600"
                      />
                    </label>
                  ))}
                </div>
              )}

              {/* IMAGE WATERMARK MAKER CONTROLS */}
              {toolId === 'image-watermark-maker' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setWmType('text')}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        wmType === 'text'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Text Watermark
                    </button>
                    <button
                      type="button"
                      onClick={() => setWmType('image')}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        wmType === 'image'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Logo / Image
                    </button>
                  </div>

                  {wmType === 'text' ? (
                    <div className="grid grid-cols-4 gap-2 items-end">
                      <label className="col-span-3 block text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Watermark Text</span>
                        <input
                          type="text"
                          value={wmText}
                          onChange={(e) => setWmText(e.target.value)}
                          placeholder="© Your Brand"
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Color</span>
                        <input
                          type="color"
                          value={wmTextColor}
                          onChange={(e) => setWmTextColor(e.target.value)}
                          className="mt-1 h-9 w-full rounded cursor-pointer"
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-3 px-4 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500">
                      <Upload className="h-4 w-4" />
                      {wmLogoUrl ? 'Change Watermark Logo' : 'Upload Transparent PNG / SVG Logo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            const loaded = await loadImageFromFile(f);
                            if (wmLogoUrl && wmLogoUrl.startsWith('blob:')) URL.revokeObjectURL(wmLogoUrl);
                            wmLogoImgRef.current = loaded.image;
                            setWmLogoUrl(loaded.objectUrl);
                          } catch (err) {
                            setErrorMsg(err instanceof Error ? err.message : 'Logo upload failed.');
                          }
                        }}
                      />
                    </label>
                  )}

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label>
                      <div className="flex justify-between">
                        <span>Size</span>
                        <span className="font-mono">{wmSizePct}%</span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={22}
                        value={wmSizePct}
                        onChange={(e) => setWmSizePct(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <div className="flex justify-between">
                        <span>Opacity</span>
                        <span className="font-mono">{wmOpacity}%</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={wmOpacity}
                        onChange={(e) => setWmOpacity(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <div className="flex justify-between">
                        <span>Rotation</span>
                        <span className="font-mono">{wmRotation}°</span>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={wmRotation}
                        onChange={(e) => setWmRotation(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label className="flex items-center gap-2 self-center cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={wmTiled}
                        onChange={(e) => setWmTiled(e.target.checked)}
                        className="rounded accent-blue-600"
                      />
                      Tile across photo
                    </label>
                  </div>

                  {wmTiled ? (
                    <label className="block text-xs">
                      <div className="flex justify-between">
                        <span>Tile Density / Spacing</span>
                        <span className="font-mono">{wmTileSpacing}%</span>
                      </div>
                      <input
                        type="range"
                        min={14}
                        max={60}
                        value={wmTileSpacing}
                        onChange={(e) => setWmTileSpacing(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  ) : (
                    <div className="space-y-2">
                      <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Quick Position
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { label: 'Top-Left', x: 18, y: 12 },
                          { label: 'Top-Center', x: 50, y: 12 },
                          { label: 'Top-Right', x: 82, y: 12 },
                          { label: 'Left', x: 18, y: 50 },
                          { label: 'Center', x: 50, y: 50 },
                          { label: 'Right', x: 82, y: 50 },
                          { label: 'Bottom-Left', x: 18, y: 88 },
                          { label: 'Bottom', x: 50, y: 88 },
                          { label: 'Bottom-Right', x: 82, y: 88 },
                        ].map((pos) => (
                          <button
                            key={pos.label}
                            type="button"
                            onClick={() => {
                              setWmPosX(pos.x);
                              setWmPosY(pos.y);
                            }}
                            className={`rounded-md border py-1 text-[11px] font-medium ${
                              wmPosX === pos.x && wmPosY === pos.y
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {pos.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <ExportControls
                toolId={toolId}
                toolSuffix={
                  toolId === 'background-remover'
                    ? 'no-bg'
                    : toolId === 'photo-enhancer'
                    ? 'enhanced'
                    : 'watermarked'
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
                processing={processing}
                onReprocess={runProcessing}
              />

              {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
            </div>
          </div>

          <div className="lg:col-span-7">
            {toolId === 'background-remover' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                    {(
                      [
                        { id: 'after', label: 'After (Cutout)' },
                        { id: 'split', label: 'Before / After' },
                        { id: 'before', label: 'Before (Original)' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setBgPreviewTab(tab.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition whitespace-nowrap ${
                          bgPreviewTab === tab.id
                            ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  {bgAiLoading && (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> AI Cutting... Please wait...
                      </span>
                      <button
                        type="button"
                        onClick={handleCancelAiCut}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-300 dark:border-rose-800 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <X className="h-3 w-3" /> Cancel
                      </button>
                    </div>
                  )}
                </div>

                {bgPreviewTab === 'after' && (
                  <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    {bgCutMode === 'none'
                      ? 'Tap "Erase BG" to run AI background removal, or use "Pick BG" on the canvas.'
                      : bgToolMode === 'eyedropper'
                      ? 'Click anywhere on the background to sample its color.'
                      : bgToolMode === 'erase'
                      ? 'Drag on the canvas to touch-up & erase any extra background spots.'
                      : 'Drag on the canvas over subject details to restore original pixels.'}
                  </div>
                )}

                <div
                  style={CHECKERBOARD_STYLE}
                  className="relative rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-center min-h-[360px] sm:min-h-[440px] overflow-hidden"
                >
                  <canvas
                    ref={bgInteractiveCanvasRef}
                    onPointerDown={handleBgPointerDown}
                    onPointerMove={handleBgPointerMove}
                    onPointerUp={handleBgPointerUp}
                    onPointerCancel={handleBgPointerUp}
                    className={`max-h-[480px] w-auto max-w-full rounded-lg cursor-crosshair touch-none ${
                      bgPreviewTab === 'after' ? 'block' : 'hidden'
                    }`}
                  />

                  {bgPreviewTab === 'before' && (
                    <img
                      src={sourceUrl}
                      alt="Original photo before background removal"
                      className="max-h-[480px] w-auto max-w-full rounded-lg object-contain"
                    />
                  )}

                  {bgPreviewTab === 'split' && (
                    <div className="relative inline-block max-w-full select-none">
                      <img
                        src={outputUrl || sourceUrl}
                        alt="After background removal"
                        className="max-h-[480px] w-auto max-w-full rounded-lg object-contain block"
                      />
                      <div
                        className="absolute inset-0 overflow-hidden rounded-lg"
                        style={{ clipPath: `inset(0 ${100 - bgSplitPct}% 0 0)` }}
                      >
                        <img
                          src={sourceUrl}
                          alt="Before background removal"
                          className="max-h-[480px] w-auto max-w-full object-contain block"
                        />
                      </div>
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-blue-500 pointer-events-none"
                        style={{ left: `${bgSplitPct}%` }}
                      />
                      <span className="absolute left-2 top-2 rounded bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white pointer-events-none">
                        Before
                      </span>
                      <span className="absolute right-2 top-2 rounded bg-blue-600/90 px-2 py-0.5 text-[11px] font-medium text-white pointer-events-none">
                        After
                      </span>
                    </div>
                  )}
                </div>

                {bgPreviewTab === 'split' && (
                  <div className="flex items-center gap-3 px-1 text-xs text-slate-600 dark:text-slate-400">
                    <SplitSquareHorizontal className="h-4 w-4 shrink-0 text-blue-500" />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={bgSplitPct}
                      onChange={(e) => setBgSplitPct(Number(e.target.value))}
                      aria-label="Before and after split slider"
                      className="w-full accent-blue-600"
                    />
                    <span className="font-mono tabular-nums w-10 text-right">{bgSplitPct}%</span>
                  </div>
                )}
              </div>
            ) : (
              <BeforeAfterPreview
                beforeUrl={sourceUrl}
                afterUrl={outputUrl}
                processing={processing}
                showCheckerboard={exportFormat !== 'image/jpeg'}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
