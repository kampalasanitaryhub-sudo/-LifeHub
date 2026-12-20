import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Paintbrush,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  applyWarmthAndFadeToPixels,
  buildCssFilterString,
  canvasToBlob,
  IMAGE_FILTER_PRESETS,
  interpolateFilterPreset,
  loadImageFromFile,
  loadImageFromUrl,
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

export type AdjustToolId =
  | 'image-cropper'
  | 'image-filters'
  | 'image-brightness-adjuster'
  | 'image-contrast-adjuster'
  | 'image-rotator'
  | 'image-blur-tool';

export const ImageAdjustTools: React.FC<{ toolId: AdjustToolId }> = ({ toolId }) => {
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

  // Cropper states
  const [cropAspect, setCropAspect] = useState<string>('free');
  const [customRatioW, setCustomRatioW] = useState(16);
  const [customRatioH, setCustomRatioH] = useState(10);
  const [cropX, setCropX] = useState(0); // % 0-95
  const [cropY, setCropY] = useState(0); // % 0-95
  const [cropW, setCropW] = useState(100); // % 5-100
  const [cropH, setCropH] = useState(100); // % 5-100
  const [cropZoom, setCropZoom] = useState(100); // % 100-300
  const [cropPanX, setCropPanX] = useState(0); // % -50 to 50
  const [cropPanY, setCropPanY] = useState(0); // % -50 to 50
  const [cropAngle, setCropAngle] = useState(0);

  // Filters states
  const [selectedPresetId, setSelectedPresetId] = useState<string>('original');
  const [filterIntensity, setFilterIntensity] = useState<number>(100);

  // Brightness & Contrast dedicated states
  const [brightnessPct, setBrightnessPct] = useState<number>(100);
  const [contrastPct, setContrastPct] = useState<number>(100);

  // Rotator states
  const [rotateDeg, setRotateDeg] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Blur Tool states
  const [blurMode, setBlurMode] = useState<'full' | 'selective'>('full');
  const [blurRadius, setBlurRadius] = useState<number>(12);
  const [brushMode, setBrushMode] = useState<'blur' | 'erase'>('blur');
  const [brushSize, setBrushSize] = useState<number>(48);
  const [showBlurMaskHint, setShowBlurMaskHint] = useState<boolean>(false);
  const blurMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const blurInteractiveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const blurMaskVersionRef = useRef<number>(0);
  const [blurMaskTick, setBlurMaskTick] = useState<number>(0);
  const isPaintingRef = useRef<boolean>(false);
  const lastBrushPtRef = useRef<{ x: number; y: number } | null>(null);
  const blurMaskHistoryRef = useRef<ImageData[]>([]);
  const blurMaskHistoryIdxRef = useRef<number>(-1);

  // Drag-to-reposition inside Cropper preview
  const cropDragRef = useRef<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);

  // Generic param undo/redo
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

  const initBlurMask = useCallback((w: number, h: number) => {
    const mask = document.createElement('canvas');
    mask.width = w;
    mask.height = h;
    const mCtx = mask.getContext('2d');
    if (mCtx) {
      mCtx.clearRect(0, 0, w, h);
      blurMaskHistoryRef.current = [mCtx.getImageData(0, 0, w, h)];
      blurMaskHistoryIdxRef.current = 0;
    }
    blurMaskCanvasRef.current = mask;
    blurMaskVersionRef.current += 1;
    setBlurMaskTick((t) => t + 1);
  }, []);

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
      resetParametersOnly();
      initBlurMask(loaded.width, loaded.height);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load image file.');
    }
  };

  const resetParametersOnly = () => {
    setCropAspect('free');
    setCropX(0);
    setCropY(0);
    setCropW(100);
    setCropH(100);
    setCropZoom(100);
    setCropPanX(0);
    setCropPanY(0);
    setCropAngle(0);
    setSelectedPresetId('original');
    setFilterIntensity(100);
    setBrightnessPct(100);
    setContrastPct(100);
    setRotateDeg(0);
    setFlipH(false);
    setFlipV(false);
    setBlurRadius(12);
    setHistory([]);
    setHistoryIdx(-1);
    if (imgRef.current) {
      initBlurMask(imgRef.current.naturalWidth, imgRef.current.naturalHeight);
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
    resetParametersOnly();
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
        initBlurMask(img.naturalWidth, img.naturalHeight);
      } catch {
        // ignore
      }
    });
  }, [toolId, initBlurMask]);

  useEffect(() => {
    return () => {
      if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
      if (outputUrl && outputUrl.startsWith('blob:')) URL.revokeObjectURL(outputUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyAspectPreset = (aspectId: string, rw: number, rh: number) => {
    setCropAspect(aspectId);
    if (!origDims.w || !origDims.h || rw <= 0 || rh <= 0) return;
    const imgRatio = origDims.w / origDims.h;
    const targetRatio = rw / rh;
    if (imgRatio > targetRatio) {
      const newW = Math.max(10, Math.round((targetRatio / imgRatio) * 100));
      setCropW(newW);
      setCropH(100);
      setCropX(Math.round((100 - newW) / 2));
      setCropY(0);
    } else {
      const newH = Math.max(10, Math.round((imgRatio / targetRatio) * 100));
      setCropW(100);
      setCropH(newH);
      setCropX(0);
      setCropY(Math.round((100 - newH) / 2));
    }
  };

  const renderProcessed = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !sourceUrl) return;
    setProcessing(true);
    setErrorMsg(null);

    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context is unavailable.');

      let outW = img.naturalWidth;
      let outH = img.naturalHeight;

      if (toolId === 'image-cropper') {
        const sx = Math.round((cropX / 100) * img.naturalWidth);
        const sy = Math.round((cropY / 100) * img.naturalHeight);
        const sw = Math.max(1, Math.round((cropW / 100) * img.naturalWidth));
        const sh = Math.max(1, Math.round((cropH / 100) * img.naturalHeight));

        outW = sw;
        outH = sh;
        canvas.width = outW;
        canvas.height = outH;

        if (exportFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outW, outH);
        }

        // Draw transformed full image relative to the selected crop window
        const zoomScale = cropZoom / 100;
        const rad = (cropAngle * Math.PI) / 180;
        const panOffsetX = (cropPanX / 100) * img.naturalWidth;
        const panOffsetY = (cropPanY / 100) * img.naturalHeight;

        ctx.save();
        ctx.translate(-sx + img.naturalWidth / 2 + panOffsetX, -sy + img.naturalHeight / 2 + panOffsetY);
        ctx.rotate(rad);
        ctx.scale(zoomScale, zoomScale);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        ctx.restore();
      } else if (toolId === 'image-filters') {
        canvas.width = outW;
        canvas.height = outH;
        const basePreset =
          IMAGE_FILTER_PRESETS.find((p) => p.id === selectedPresetId) ?? IMAGE_FILTER_PRESETS[0];
        const eff = interpolateFilterPreset(basePreset, filterIntensity);
        if (exportFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.filter = buildCssFilterString({
          brightness: eff.brightness,
          contrast: eff.contrast,
          saturate: eff.saturate,
          grayscale: eff.grayscale,
          sepia: eff.sepia,
          hueRotate: eff.hueRotate,
        });
        ctx.drawImage(img, 0, 0);
        ctx.filter = 'none';
        if (eff.warmth !== 0 || eff.fade > 0) {
          const imgData = ctx.getImageData(0, 0, outW, outH);
          applyWarmthAndFadeToPixels(imgData.data, eff.warmth, eff.fade);
          ctx.putImageData(imgData, 0, 0);
        }
      } else if (toolId === 'image-brightness-adjuster' || toolId === 'image-contrast-adjuster') {
        canvas.width = outW;
        canvas.height = outH;
        if (exportFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.filter = buildCssFilterString({
          brightness: toolId === 'image-brightness-adjuster' ? brightnessPct : 100,
          contrast: toolId === 'image-contrast-adjuster' ? contrastPct : 100,
        });
        ctx.drawImage(img, 0, 0);
      } else if (toolId === 'image-rotator') {
        const rad = (rotateDeg * Math.PI) / 180;
        const cos = Math.abs(Math.cos(rad));
        const sin = Math.abs(Math.sin(rad));
        outW = Math.max(1, Math.round(img.naturalWidth * cos + img.naturalHeight * sin));
        outH = Math.max(1, Math.round(img.naturalWidth * sin + img.naturalHeight * cos));
        canvas.width = outW;
        canvas.height = outH;
        if (exportFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outW, outH);
        }
        ctx.save();
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate(rad);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        ctx.restore();
      } else if (toolId === 'image-blur-tool') {
        canvas.width = outW;
        canvas.height = outH;
        if (exportFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, outW, outH);
        }

        if (blurMode === 'full') {
          ctx.filter = `blur(${blurRadius}px)`;
          // Draw slightly overscaled edge padding to avoid dark border bleed
          ctx.drawImage(img, -blurRadius, -blurRadius, outW + blurRadius * 2, outH + blurRadius * 2);
          ctx.filter = 'none';
        } else {
          // Draw original crisp base
          ctx.drawImage(img, 0, 0);

          // Create blurred layer masked by painted blurMaskCanvas
          const maskCanvas = blurMaskCanvasRef.current;
          if (maskCanvas) {
            const blurLayer = document.createElement('canvas');
            blurLayer.width = outW;
            blurLayer.height = outH;
            const bCtx = blurLayer.getContext('2d');
            if (bCtx) {
              bCtx.filter = `blur(${blurRadius}px)`;
              bCtx.drawImage(
                img,
                -blurRadius,
                -blurRadius,
                outW + blurRadius * 2,
                outH + blurRadius * 2
              );
              bCtx.filter = 'none';
              bCtx.globalCompositeOperation = 'destination-in';
              bCtx.drawImage(maskCanvas, 0, 0, outW, outH);
              ctx.drawImage(blurLayer, 0, 0);
            }
          }

          // Update interactive preview canvas if mounted
          const interactive = blurInteractiveCanvasRef.current;
          if (interactive) {
            interactive.width = outW;
            interactive.height = outH;
            const iCtx = interactive.getContext('2d');
            if (iCtx) {
              iCtx.clearRect(0, 0, outW, outH);
              iCtx.drawImage(canvas, 0, 0);
              if (showBlurMaskHint && maskCanvas) {
                iCtx.save();
                iCtx.globalAlpha = 0.28;
                iCtx.drawImage(maskCanvas, 0, 0);
                iCtx.restore();
              }
            }
          }
        }
      }

      const blob = await canvasToBlob(canvas, exportFormat, exportQuality / 100);
      setOutputUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      setOutputBlob(blob);
      setOutDims({ w: outW, h: outH });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image processing failed.');
    } finally {
      setProcessing(false);
    }
  }, [
    sourceUrl,
    toolId,
    cropX,
    cropY,
    cropW,
    cropH,
    cropZoom,
    cropPanX,
    cropPanY,
    cropAngle,
    exportFormat,
    exportQuality,
    selectedPresetId,
    filterIntensity,
    brightnessPct,
    contrastPct,
    rotateDeg,
    flipH,
    flipV,
    blurMode,
    blurRadius,
    showBlurMaskHint,
    blurMaskTick,
  ]);

  useEffect(() => {
    if (sourceUrl) {
      const timer = window.setTimeout(renderProcessed, 90);
      return () => window.clearTimeout(timer);
    }
  }, [sourceUrl, renderProcessed]);

  // Selective blur brush painting handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = blurInteractiveCanvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * el.width,
      y: ((e.clientY - rect.top) / rect.height) * el.height,
    };
  };

  const paintMaskSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mask = blurMaskCanvasRef.current;
    if (!mask) return;
    const mCtx = mask.getContext('2d');
    if (!mCtx) return;

    const scaledRadius = Math.max(
      4,
      (brushSize / 2) * (Math.max(mask.width, mask.height) / 700)
    );

    mCtx.save();
    mCtx.lineCap = 'round';
    mCtx.lineJoin = 'round';
    mCtx.lineWidth = scaledRadius * 2;
    mCtx.shadowColor = brushMode === 'blur' ? '#3b82f6' : '#000000';
    mCtx.shadowBlur = Math.max(2, scaledRadius * 0.35);

    if (brushMode === 'blur') {
      mCtx.globalCompositeOperation = 'source-over';
      mCtx.strokeStyle = 'rgba(59, 130, 246, 1)';
      mCtx.fillStyle = 'rgba(59, 130, 246, 1)';
    } else {
      mCtx.globalCompositeOperation = 'destination-out';
      mCtx.strokeStyle = 'rgba(0,0,0,1)';
      mCtx.fillStyle = 'rgba(0,0,0,1)';
    }

    mCtx.beginPath();
    mCtx.moveTo(from.x, from.y);
    mCtx.lineTo(to.x, to.y);
    mCtx.stroke();
    mCtx.restore();
  };

  const handleBrushPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (blurMode !== 'selective') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    if (!pt) return;
    isPaintingRef.current = true;
    lastBrushPtRef.current = pt;
    paintMaskSegment(pt, pt);
    setBlurMaskTick((t) => t + 1);
  };

  const handleBrushPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPaintingRef.current || blurMode !== 'selective') return;
    const pt = getCanvasPoint(e);
    if (!pt || !lastBrushPtRef.current) return;
    paintMaskSegment(lastBrushPtRef.current, pt);
    lastBrushPtRef.current = pt;
    setBlurMaskTick((t) => t + 1);
  };

  const handleBrushPointerUp = () => {
    if (!isPaintingRef.current) return;
    isPaintingRef.current = false;
    lastBrushPtRef.current = null;
    const mask = blurMaskCanvasRef.current;
    const mCtx = mask?.getContext('2d');
    if (mask && mCtx) {
      const snap = mCtx.getImageData(0, 0, mask.width, mask.height);
      const sliced = blurMaskHistoryRef.current.slice(0, blurMaskHistoryIdxRef.current + 1);
      blurMaskHistoryRef.current = [...sliced, snap].slice(-20);
      blurMaskHistoryIdxRef.current = blurMaskHistoryRef.current.length - 1;
    }
    setBlurMaskTick((t) => t + 1);
  };

  const handleUndo = () => {
    if (toolId === 'image-blur-tool' && blurMode === 'selective') {
      if (blurMaskHistoryIdxRef.current > 0) {
        blurMaskHistoryIdxRef.current -= 1;
        const mask = blurMaskCanvasRef.current;
        const mCtx = mask?.getContext('2d');
        const snap = blurMaskHistoryRef.current[blurMaskHistoryIdxRef.current];
        if (mCtx && snap) {
          mCtx.putImageData(snap, 0, 0);
          setBlurMaskTick((t) => t + 1);
        }
      }
      return;
    }
    if (historyIdx <= 0) return;
    const snap = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    if (typeof snap.selectedPresetId === 'string') setSelectedPresetId(snap.selectedPresetId);
    if (typeof snap.filterIntensity === 'number') setFilterIntensity(snap.filterIntensity);
    if (typeof snap.brightnessPct === 'number') setBrightnessPct(snap.brightnessPct);
    if (typeof snap.contrastPct === 'number') setContrastPct(snap.contrastPct);
    if (typeof snap.rotateDeg === 'number') setRotateDeg(snap.rotateDeg);
    if (typeof snap.flipH === 'boolean') setFlipH(snap.flipH);
    if (typeof snap.flipV === 'boolean') setFlipV(snap.flipV);
    if (typeof snap.cropX === 'number') setCropX(snap.cropX);
    if (typeof snap.cropY === 'number') setCropY(snap.cropY);
    if (typeof snap.cropW === 'number') setCropW(snap.cropW);
    if (typeof snap.cropH === 'number') setCropH(snap.cropH);
  };

  const handleRedo = () => {
    if (toolId === 'image-blur-tool' && blurMode === 'selective') {
      if (blurMaskHistoryIdxRef.current < blurMaskHistoryRef.current.length - 1) {
        blurMaskHistoryIdxRef.current += 1;
        const mask = blurMaskCanvasRef.current;
        const mCtx = mask?.getContext('2d');
        const snap = blurMaskHistoryRef.current[blurMaskHistoryIdxRef.current];
        if (mCtx && snap) {
          mCtx.putImageData(snap, 0, 0);
          setBlurMaskTick((t) => t + 1);
        }
      }
      return;
    }
    if (historyIdx >= history.length - 1) return;
    const snap = history[historyIdx + 1];
    setHistoryIdx(historyIdx + 1);
    if (typeof snap.selectedPresetId === 'string') setSelectedPresetId(snap.selectedPresetId);
    if (typeof snap.filterIntensity === 'number') setFilterIntensity(snap.filterIntensity);
    if (typeof snap.brightnessPct === 'number') setBrightnessPct(snap.brightnessPct);
    if (typeof snap.contrastPct === 'number') setContrastPct(snap.contrastPct);
    if (typeof snap.rotateDeg === 'number') setRotateDeg(snap.rotateDeg);
    if (typeof snap.flipH === 'boolean') setFlipH(snap.flipH);
    if (typeof snap.flipV === 'boolean') setFlipV(snap.flipV);
    if (typeof snap.cropX === 'number') setCropX(snap.cropX);
    if (typeof snap.cropY === 'number') setCropY(snap.cropY);
    if (typeof snap.cropW === 'number') setCropW(snap.cropW);
    if (typeof snap.cropH === 'number') setCropH(snap.cropH);
  };

  const canUndo =
    toolId === 'image-blur-tool' && blurMode === 'selective'
      ? blurMaskHistoryIdxRef.current > 0
      : historyIdx > 0;
  const canRedo =
    toolId === 'image-blur-tool' && blurMode === 'selective'
      ? blurMaskHistoryIdxRef.current < blurMaskHistoryRef.current.length - 1
      : historyIdx >= 0 && historyIdx < history.length - 1;

  return (
    <div className="space-y-6">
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
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onReset={resetParametersOnly}
              />

              {/* 1. IMAGE CROPPER CONTROLS */}
              {toolId === 'image-cropper' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Aspect Ratio Presets
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'free', label: 'Freeform', w: 0, h: 0 },
                        { id: '1:1', label: 'Square 1:1', w: 1, h: 1 },
                        { id: '3:4', label: 'Portrait 3:4', w: 3, h: 4 },
                        { id: '4:5', label: 'Portrait 4:5', w: 4, h: 5 },
                        { id: '9:16', label: 'Story 9:16', w: 9, h: 16 },
                        { id: '16:9', label: 'Landscape 16:9', w: 16, h: 9 },
                        { id: '4:3', label: 'Landscape 4:3', w: 4, h: 3 },
                        { id: 'custom', label: 'Custom Ratio', w: customRatioW, h: customRatioH },
                      ].map((ratio) => (
                        <button
                          key={ratio.id}
                          type="button"
                          onClick={() => {
                            if (ratio.id === 'free') {
                              setCropAspect('free');
                            } else {
                              applyAspectPreset(ratio.id, ratio.w, ratio.h);
                            }
                          }}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            cropAspect === ratio.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {ratio.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {cropAspect === 'custom' && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Ratio Width</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={customRatioW}
                          onChange={(e) => {
                            const v = Math.max(1, Number(e.target.value) || 1);
                            setCustomRatioW(v);
                            applyAspectPreset('custom', v, customRatioH);
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </label>
                      <label className="block text-xs">
                        <span className="text-slate-600 dark:text-slate-400">Ratio Height</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={customRatioH}
                          onChange={(e) => {
                            const v = Math.max(1, Number(e.target.value) || 1);
                            setCustomRatioH(v);
                            applyAspectPreset('custom', customRatioW, v);
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </label>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Left X ({cropX}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        value={cropX}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setCropX(v);
                          if (v + cropW > 100) setCropW(100 - v);
                        }}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Top Y ({cropY}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={90}
                        value={cropY}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setCropY(v);
                          if (v + cropH > 100) setCropH(100 - v);
                        }}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Crop Width ({cropW}%)</span>
                      <input
                        type="range"
                        min={10}
                        max={100 - cropX}
                        value={cropW}
                        onChange={(e) => setCropW(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Crop Height ({cropH}%)</span>
                      <input
                        type="range"
                        min={10}
                        max={100 - cropY}
                        value={cropH}
                        onChange={(e) => setCropH(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Zoom ({cropZoom}%)</span>
                      <input
                        type="range"
                        min={100}
                        max={300}
                        value={cropZoom}
                        onChange={(e) => setCropZoom(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Rotate ({cropAngle}°)</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={cropAngle}
                        onChange={(e) => setCropAngle(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Move X ({cropPanX}%)</span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={cropPanX}
                        onChange={(e) => setCropPanX(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span className="text-slate-600 dark:text-slate-400">Move Y ({cropPanY}%)</span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={cropPanY}
                        onChange={(e) => setCropPanY(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCropAngle((a) => ((a - 90 + 180) % 360) - 180)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> -90°
                    </button>
                    <button
                      type="button"
                      onClick={() => setCropAngle((a) => ((a + 90 + 180) % 360) - 180)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
                    >
                      <RotateCw className="h-3.5 w-3.5" /> +90°
                    </button>
                    <span className="ml-auto self-center text-[11px] text-slate-500">
                      Tip: Drag preview to reposition
                    </span>
                  </div>
                </div>
              )}

              {/* 2. IMAGE FILTERS CONTROLS */}
              {toolId === 'image-filters' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      <span>Filter Intensity</span>
                      <span className="font-mono tabular-nums">{filterIntensity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={filterIntensity}
                      onChange={(e) => setFilterIntensity(Number(e.target.value))}
                      onMouseUp={() => pushSnapshot({ selectedPresetId, filterIntensity })}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                      13 Curated Filter Presets
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                      {IMAGE_FILTER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setSelectedPresetId(preset.id);
                            pushSnapshot({ selectedPresetId: preset.id, filterIntensity });
                          }}
                          className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                            selectedPresetId === preset.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. IMAGE BRIGHTNESS ADJUSTER */}
              {toolId === 'image-brightness-adjuster' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Brightness Level</span>
                      <span className="font-mono tabular-nums">
                        {brightnessPct - 100 >= 0 ? `+${brightnessPct - 100}%` : `${brightnessPct - 100}%`} ({brightnessPct}%)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={220}
                      value={brightnessPct}
                      onChange={(e) => setBrightnessPct(Number(e.target.value))}
                      onMouseUp={() => pushSnapshot({ brightnessPct })}
                      className="mt-2 w-full accent-blue-600"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Dark -30%', v: 70 },
                      { label: 'Dim -15%', v: 85 },
                      { label: 'Normal', v: 100 },
                      { label: 'Lift +15%', v: 115 },
                      { label: 'Bright +35%', v: 135 },
                      { label: 'Vivid +60%', v: 160 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setBrightnessPct(p.v);
                          pushSnapshot({ brightnessPct: p.v });
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          brightnessPct === p.v
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. IMAGE CONTRAST ADJUSTER */}
              {toolId === 'image-contrast-adjuster' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Contrast Level</span>
                      <span className="font-mono tabular-nums">
                        {contrastPct - 100 >= 0 ? `+${contrastPct - 100}%` : `${contrastPct - 100}%`} ({contrastPct}%)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={220}
                      value={contrastPct}
                      onChange={(e) => setContrastPct(Number(e.target.value))}
                      onMouseUp={() => pushSnapshot({ contrastPct })}
                      className="mt-2 w-full accent-blue-600"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Soft -25%', v: 75 },
                      { label: 'Gentle -10%', v: 90 },
                      { label: 'Normal', v: 100 },
                      { label: 'Crisp +20%', v: 120 },
                      { label: 'Bold +45%', v: 145 },
                      { label: 'Dramatic +75%', v: 175 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => {
                          setContrastPct(p.v);
                          pushSnapshot({ contrastPct: p.v });
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          contrastPct === p.v
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. IMAGE ROTATOR */}
              {toolId === 'image-rotator' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Quick Angle Rotation
                    </span>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: '90°', val: 90 },
                        { label: '180°', val: 180 },
                        { label: '270°', val: 270 },
                        { label: '0°', val: 0 },
                      ].map((ang) => (
                        <button
                          key={ang.label}
                          type="button"
                          onClick={() => {
                            setRotateDeg(ang.val);
                            pushSnapshot({ rotateDeg: ang.val, flipH, flipV });
                          }}
                          className={`rounded-lg border py-2 text-xs font-mono font-semibold ${
                            rotateDeg === ang.val
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {ang.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Free Angle Rotation</span>
                      <span className="font-mono tabular-nums">{rotateDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={rotateDeg > 180 ? rotateDeg - 360 : rotateDeg}
                      onChange={(e) => setRotateDeg(Number(e.target.value))}
                      onMouseUp={() => pushSnapshot({ rotateDeg, flipH, flipV })}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !flipH;
                        setFlipH(next);
                        pushSnapshot({ rotateDeg, flipH: next, flipV });
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold ${
                        flipH
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <FlipHorizontal2 className="h-3.5 w-3.5" /> Flip Horizontal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !flipV;
                        setFlipV(next);
                        pushSnapshot({ rotateDeg, flipH, flipV: next });
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold ${
                        flipV
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <FlipVertical2 className="h-3.5 w-3.5" /> Flip Vertical
                    </button>
                  </div>
                </div>
              )}

              {/* 6. IMAGE BLUR TOOL */}
              {toolId === 'image-blur-tool' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setBlurMode('full')}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        blurMode === 'full'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Entire Image
                    </button>
                    <button
                      type="button"
                      onClick={() => setBlurMode('selective')}
                      className={`rounded-md py-1.5 text-xs font-semibold ${
                        blurMode === 'selective'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Brush Selected Areas
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>Blur Intensity</span>
                      <span className="font-mono tabular-nums">{blurRadius}px</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={35}
                      value={blurRadius}
                      onChange={(e) => setBlurRadius(Number(e.target.value))}
                      className="mt-1.5 w-full accent-blue-600"
                    />
                  </div>

                  {blurMode === 'selective' && (
                    <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setBrushMode('blur')}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold ${
                            brushMode === 'blur'
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Paintbrush className="h-3.5 w-3.5" /> Blur Brush
                        </button>
                        <button
                          type="button"
                          onClick={() => setBrushMode('erase')}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold ${
                            brushMode === 'erase'
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Eraser className="h-3.5 w-3.5" /> Erase / Unblur
                        </button>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                          <span>Brush Size</span>
                          <span className="font-mono tabular-nums">{brushSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={140}
                          value={brushSize}
                          onChange={(e) => setBrushSize(Number(e.target.value))}
                          className="mt-1.5 w-full accent-blue-600"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer text-slate-600 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={showBlurMaskHint}
                            onChange={(e) => setShowBlurMaskHint(e.target.checked)}
                            className="rounded accent-blue-600"
                          />
                          Highlight brushed regions
                        </label>
                        <button
                          type="button"
                          onClick={() => initBlurMask(origDims.w, origDims.h)}
                          className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Clear Mask
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <ExportControls
                toolId={toolId}
                toolSuffix={toolId.replace(/^image-/, '')}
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
                onReprocess={renderProcessed}
              />

              {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
            </div>
          </div>

          <div className="lg:col-span-7">
            {toolId === 'image-blur-tool' && blurMode === 'selective' ? (
              <div className="space-y-2">
                <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                  Interactive Canvas: Paint directly on the photo with your mouse or finger to blur or erase areas.
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-3 flex items-center justify-center min-h-[360px]">
                  <canvas
                    ref={blurInteractiveCanvasRef}
                    onPointerDown={handleBrushPointerDown}
                    onPointerMove={handleBrushPointerMove}
                    onPointerUp={handleBrushPointerUp}
                    onPointerCancel={handleBrushPointerUp}
                    className="max-h-[480px] w-auto max-w-full rounded-lg cursor-crosshair touch-none"
                  />
                </div>
              </div>
            ) : toolId === 'image-cropper' ? (
              <div className="space-y-3">
                <div
                  style={CHECKERBOARD_STYLE}
                  onPointerDown={(e) => {
                    cropDragRef.current = {
                      startX: e.clientX,
                      startY: e.clientY,
                      origPanX: cropPanX,
                      origPanY: cropPanY,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (!cropDragRef.current) return;
                    const dx = ((e.clientX - cropDragRef.current.startX) / 400) * 100;
                    const dy = ((e.clientY - cropDragRef.current.startY) / 400) * 100;
                    setCropPanX(Math.max(-50, Math.min(50, Math.round(cropDragRef.current.origPanX + dx))));
                    setCropPanY(Math.max(-50, Math.min(50, Math.round(cropDragRef.current.origPanY + dy))));
                  }}
                  onPointerUp={() => {
                    cropDragRef.current = null;
                  }}
                  onPointerLeave={() => {
                    cropDragRef.current = null;
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/70 p-4 flex items-center justify-center min-h-[360px] sm:min-h-[440px] cursor-grab active:cursor-grabbing select-none touch-none"
                >
                  {outputUrl ? (
                    <img
                      src={outputUrl}
                      alt="Cropped preview"
                      draggable={false}
                      className="max-h-[460px] w-auto max-w-full rounded-lg object-contain pointer-events-none"
                    />
                  ) : (
                    <span className="text-sm text-slate-500">Generating cropped preview…</span>
                  )}
                </div>
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums px-1">
                  <span>Drag preview to pan subject inside frame</span>
                  <span>
                    Output: {outDims.w} × {outDims.h}px
                  </span>
                </div>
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
