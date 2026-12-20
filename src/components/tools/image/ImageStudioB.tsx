import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  FlipHorizontal2,
  FlipVertical2,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import {
  applyUnsharpMaskPixels,
  applyWarmthAndFadeToPixels,
  buildCssFilterString,
  canvasToBlob,
  computePrintSheetGrid,
  IMAGE_FILTER_PRESETS,
  loadImageFromFile,
  loadImageFromUrl,
  PASSPORT_PRESETS,
  PASSPORT_SHEET_PRESETS,
  removeBackgroundPixels,
  sampleAverageBorderColor,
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

export type StudioBToolId =
  | 'photo-editor'
  | 'photo-collage-maker'
  | 'passport-photo-maker';

interface TextOverlayItem {
  id: string;
  text: string;
  color: string;
  sizePct: number; // % of canvas width
  xPct: number;
  yPct: number;
  fontFamily: 'sans' | 'serif' | 'mono';
}

interface CollageSlotPhoto {
  id: string;
  url: string;
  img: HTMLImageElement;
  zoom: number; // 1 to 2.5
  panX: number; // -50 to 50
  panY: number; // -50 to 50
  rotateDeg: number;
}

type CollageLayoutId = '2-h' | '2-v' | '3-edit' | '4-grid' | '5-mosaic' | '6-grid' | '9-grid';

export const ImageStudioB: React.FC<{ toolId: StudioBToolId }> = ({ toolId }) => {
  // Single-image source (Photo Editor & Passport Maker)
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

  // PHOTO EDITOR STATES
  const [edTab, setEdTab] = useState<'transform' | 'adjust' | 'filters' | 'text' | 'frame'>('adjust');
  const [edCropX, setEdCropX] = useState(0);
  const [edCropY, setEdCropY] = useState(0);
  const [edCropW, setEdCropW] = useState(100);
  const [edCropH, setEdCropH] = useState(100);
  const [edScalePct, setEdScalePct] = useState(100);
  const [edRotate, setEdRotate] = useState(0);
  const [edFlipH, setEdFlipH] = useState(false);
  const [edFlipV, setEdFlipV] = useState(false);
  const [edBrightness, setEdBrightness] = useState(100);
  const [edContrast, setEdContrast] = useState(100);
  const [edSaturate, setEdSaturate] = useState(100);
  const [edWarmth, setEdWarmth] = useState(0);
  const [edBlur, setEdBlur] = useState(0);
  const [edSharpness, setEdSharpness] = useState(0);
  const [edFilterId, setEdFilterId] = useState('original');
  const [edTexts, setEdTexts] = useState<TextOverlayItem[]>([]);
  const [edFrameStyle, setEdFrameStyle] = useState<'none' | 'solid' | 'double' | 'polaroid'>('none');
  const [edFrameColor, setEdFrameColor] = useState('#ffffff');
  const [edFrameWidth, setEdFrameWidth] = useState(28);
  const [edFrameCaption, setEdFrameCaption] = useState('');

  // Editor Undo/Redo
  const [edHistory, setEdHistory] = useState<Array<Record<string, unknown>>>([]);
  const [edHistIdx, setEdHistIdx] = useState(-1);

  // COLLAGE MAKER STATES
  const [collagePhotos, setCollagePhotos] = useState<CollageSlotPhoto[]>([]);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(0);
  const [collageLayout, setCollageLayout] = useState<CollageLayoutId>('4-grid');
  const [collageGap, setCollageGap] = useState(18);
  const [collageBorderWidth, setCollageBorderWidth] = useState(0);
  const [collageBorderColor, setCollageBorderColor] = useState('#3b82f6');
  const [collageCorner, setCollageCorner] = useState<'square' | 'rounded' | 'pill'>('rounded');
  const [collageBg, setCollageBg] = useState('#0f172a');
  const [collageTitle, setCollageTitle] = useState('');
  const [collageTitleColor, setCollageTitleColor] = useState('#ffffff');

  // PASSPORT PHOTO MAKER STATES
  const [ppPresetId, setPpPresetId] = useState<string>('uk-eu');
  const [ppUnit, setPpUnit] = useState<'mm' | 'in'>('mm');
  const [ppCustomW, setPpCustomW] = useState<number>(35);
  const [ppCustomH, setPpCustomH] = useState<number>(45);
  const [ppZoom, setPpZoom] = useState<number>(115);
  const [ppOffsetX, setPpOffsetX] = useState<number>(0);
  const [ppOffsetY, setPpOffsetY] = useState<number>(0);
  const [ppAngle, setPpAngle] = useState<number>(0);
  const [ppBgOption, setPpBgOption] = useState<'original' | 'white' | 'offwhite' | 'lightblue' | 'gray'>('white');
  const [ppBgTolerance, setPpBgTolerance] = useState<number>(30);
  const [ppSheetId, setPpSheetId] = useState<string>('4x6');
  const [ppShowGuides, setPpShowGuides] = useState<boolean>(true);
  const ppDragRef = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);

  const collagePhotosRef = useRef<CollageSlotPhoto[]>([]);
  collagePhotosRef.current = collagePhotos;

  const resetEditorParams = () => {
    setEdCropX(0);
    setEdCropY(0);
    setEdCropW(100);
    setEdCropH(100);
    setEdScalePct(100);
    setEdRotate(0);
    setEdFlipH(false);
    setEdFlipV(false);
    setEdBrightness(100);
    setEdContrast(100);
    setEdSaturate(100);
    setEdWarmth(0);
    setEdBlur(0);
    setEdSharpness(0);
    setEdFilterId('original');
    setEdTexts([]);
    setEdFrameStyle('none');
    setEdFrameColor('#ffffff');
    setEdFrameWidth(28);
    setEdFrameCaption('');
    setEdHistory([]);
    setEdHistIdx(-1);
  };

  const pushEditorSnapshot = useCallback((override?: Record<string, unknown>) => {
    const snap = {
      edCropX,
      edCropY,
      edCropW,
      edCropH,
      edScalePct,
      edRotate,
      edFlipH,
      edFlipV,
      edBrightness,
      edContrast,
      edSaturate,
      edWarmth,
      edBlur,
      edSharpness,
      edFilterId,
      edFrameStyle,
      ...override,
    };
    setEdHistory((prev) => {
      const next = [...prev.slice(0, edHistIdx + 1), snap].slice(-25);
      setEdHistIdx(next.length - 1);
      return next;
    });
  }, [
    edHistIdx,
    edCropX,
    edCropY,
    edCropW,
    edCropH,
    edScalePct,
    edRotate,
    edFlipH,
    edFlipV,
    edBrightness,
    edContrast,
    edSaturate,
    edWarmth,
    edBlur,
    edSharpness,
    edFilterId,
    edFrameStyle,
  ]);

  const applyEditorSnapshot = (snap: Record<string, unknown>) => {
    if (typeof snap.edCropX === 'number') setEdCropX(snap.edCropX);
    if (typeof snap.edCropY === 'number') setEdCropY(snap.edCropY);
    if (typeof snap.edCropW === 'number') setEdCropW(snap.edCropW);
    if (typeof snap.edCropH === 'number') setEdCropH(snap.edCropH);
    if (typeof snap.edScalePct === 'number') setEdScalePct(snap.edScalePct);
    if (typeof snap.edRotate === 'number') setEdRotate(snap.edRotate);
    if (typeof snap.edFlipH === 'boolean') setEdFlipH(snap.edFlipH);
    if (typeof snap.edFlipV === 'boolean') setEdFlipV(snap.edFlipV);
    if (typeof snap.edBrightness === 'number') setEdBrightness(snap.edBrightness);
    if (typeof snap.edContrast === 'number') setEdContrast(snap.edContrast);
    if (typeof snap.edSaturate === 'number') setEdSaturate(snap.edSaturate);
    if (typeof snap.edWarmth === 'number') setEdWarmth(snap.edWarmth);
    if (typeof snap.edBlur === 'number') setEdBlur(snap.edBlur);
    if (typeof snap.edSharpness === 'number') setEdSharpness(snap.edSharpness);
    if (typeof snap.edFilterId === 'string') setEdFilterId(snap.edFilterId);
    if (typeof snap.edFrameStyle === 'string') setEdFrameStyle(snap.edFrameStyle as typeof edFrameStyle);
  };

  const handleLoadSingle = async (file: File) => {
    setErrorMsg(null);
    try {
      const loaded = await loadImageFromFile(file);
      if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
      imgRef.current = loaded.image;
      setSourceName(file.name);
      setSourceSize(file.size);
      setSourceUrl(loaded.objectUrl);
      setOrigDims({ w: loaded.width, h: loaded.height });
      resetEditorParams();
      setPpZoom(115);
      setPpOffsetX(0);
      setPpOffsetY(0);
      setPpAngle(0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load image file.');
    }
  };

  const handleNewSingle = () => {
    if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
    if (outputUrl && outputUrl.startsWith('blob:')) URL.revokeObjectURL(outputUrl);
    imgRef.current = null;
    setSourceUrl(null);
    setOutputBlob(null);
    setOutputUrl(null);
    setErrorMsg(null);
    resetEditorParams();
  };

  // Reopen saved project
  useEffect(() => {
    const reopenId = consumePendingReopenProjectId();
    if (!reopenId) return;
    listSavedImageProjects().then(async (projects) => {
      const match = projects.find((p) => p.id === reopenId && p.toolId === toolId);
      if (!match) return;
      const src = match.sourceDataUrl || match.previewDataUrl;
      try {
        const img = await loadImageFromUrl(src);
        if (toolId === 'photo-collage-maker') {
          setCollagePhotos([
            { id: `p_${Date.now()}`, url: src, img, zoom: 1, panX: 0, panY: 0, rotateDeg: 0 },
          ]);
        } else {
          imgRef.current = img;
          setSourceName(match.title);
          setSourceSize(Math.round(src.length * 0.75));
          setSourceUrl(src);
          setOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
        }
      } catch {
        // ignore
      }
    });
  }, [toolId]);

  useEffect(() => {
    return () => {
      if (sourceUrl && sourceUrl.startsWith('blob:')) URL.revokeObjectURL(sourceUrl);
      if (outputUrl && outputUrl.startsWith('blob:')) URL.revokeObjectURL(outputUrl);
      collagePhotosRef.current.forEach((p) => {
        if (p.url.startsWith('blob:')) URL.revokeObjectURL(p.url);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // RENDER PHOTO EDITOR
  const renderPhotoEditor = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !sourceUrl) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const sx = Math.round((edCropX / 100) * img.naturalWidth);
      const sy = Math.round((edCropY / 100) * img.naturalHeight);
      const sw = Math.max(1, Math.round((edCropW / 100) * img.naturalWidth));
      const sh = Math.max(1, Math.round((edCropH / 100) * img.naturalHeight));
      const scaledW = Math.max(1, Math.round((sw * edScalePct) / 100));
      const scaledH = Math.max(1, Math.round((sh * edScalePct) / 100));

      const rad = (edRotate * Math.PI) / 180;
      const cos = Math.abs(Math.cos(rad));
      const sin = Math.abs(Math.sin(rad));
      const rotW = Math.max(1, Math.round(scaledW * cos + scaledH * sin));
      const rotH = Math.max(1, Math.round(scaledW * sin + scaledH * cos));

      const framePad = edFrameStyle === 'none' ? 0 : Math.max(8, edFrameWidth);
      const polaroidExtraBottom = edFrameStyle === 'polaroid' ? Math.max(64, Math.round(rotH * 0.14)) : 0;
      const outW = rotW + framePad * 2;
      const outH = rotH + framePad * 2 + polaroidExtraBottom;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      if (edFrameStyle !== 'none') {
        ctx.fillStyle = edFrameColor;
        ctx.fillRect(0, 0, outW, outH);
      } else if (exportFormat === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, outW, outH);
      }

      // Draw filtered/transformed photo into inner photo region
      const innerCanvas = document.createElement('canvas');
      innerCanvas.width = rotW;
      innerCanvas.height = rotH;
      const iCtx = innerCanvas.getContext('2d');
      if (!iCtx) throw new Error('Inner canvas unavailable.');

      const preset = IMAGE_FILTER_PRESETS.find((p) => p.id === edFilterId) ?? IMAGE_FILTER_PRESETS[0];
      const effB = (edBrightness * preset.brightness) / 100;
      const effC = (edContrast * preset.contrast) / 100;
      const effS = (edSaturate * preset.saturate) / 100;

      iCtx.save();
      iCtx.translate(rotW / 2, rotH / 2);
      iCtx.rotate(rad);
      iCtx.scale(edFlipH ? -1 : 1, edFlipV ? -1 : 1);
      iCtx.filter = buildCssFilterString({
        brightness: effB,
        contrast: effC,
        saturate: effS,
        grayscale: preset.grayscale,
        sepia: preset.sepia,
        hueRotate: preset.hueRotate,
        blurPx: edBlur,
      });
      iCtx.drawImage(img, sx, sy, sw, sh, -scaledW / 2, -scaledH / 2, scaledW, scaledH);
      iCtx.restore();

      const totalWarmth = edWarmth + preset.warmth;
      if (totalWarmth !== 0 || preset.fade > 0 || edSharpness > 0) {
        const imgData = iCtx.getImageData(0, 0, rotW, rotH);
        if (totalWarmth !== 0 || preset.fade > 0) {
          applyWarmthAndFadeToPixels(imgData.data, totalWarmth, preset.fade);
        }
        if (edSharpness > 0) {
          applyUnsharpMaskPixels(imgData.data, rotW, rotH, edSharpness);
        }
        iCtx.putImageData(imgData, 0, 0);
      }

      ctx.drawImage(innerCanvas, framePad, framePad);

      if (edFrameStyle === 'double') {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = Math.max(2, Math.round(framePad * 0.16));
        ctx.strokeRect(
          framePad * 0.45,
          framePad * 0.45,
          outW - framePad * 0.9,
          outH - framePad * 0.9
        );
      }

      if (edFrameStyle === 'polaroid' && edFrameCaption.trim()) {
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.font = `600 ${Math.max(18, Math.round(outW * 0.032))}px "DM Sans", sans-serif`;
        ctx.fillText(edFrameCaption, outW / 2, outH - polaroidExtraBottom * 0.42);
      }

      // Draw text overlays
      for (const layer of edTexts) {
        if (!layer.text.trim()) continue;
        const fontPx = Math.max(16, Math.round((layer.sizePct / 100) * outW));
        const fontName =
          layer.fontFamily === 'serif'
            ? 'Georgia, serif'
            : layer.fontFamily === 'mono'
            ? '"JetBrains Mono", monospace'
            : '"Plus Jakarta Sans", sans-serif';
        ctx.save();
        ctx.font = `700 ${fontPx}px ${fontName}`;
        ctx.fillStyle = layer.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = Math.max(3, fontPx * 0.12);
        ctx.fillText(layer.text, (layer.xPct / 100) * outW, (layer.yPct / 100) * outH);
        ctx.restore();
      }

      const blob = await canvasToBlob(canvas, exportFormat, exportQuality / 100);
      setOutputUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      setOutputBlob(blob);
      setOutDims({ w: outW, h: outH });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Photo editor rendering failed.');
    } finally {
      setProcessing(false);
    }
  }, [
    sourceUrl,
    edCropX,
    edCropY,
    edCropW,
    edCropH,
    edScalePct,
    edRotate,
    edFlipH,
    edFlipV,
    edBrightness,
    edContrast,
    edSaturate,
    edWarmth,
    edBlur,
    edSharpness,
    edFilterId,
    edTexts,
    edFrameStyle,
    edFrameColor,
    edFrameWidth,
    edFrameCaption,
    exportFormat,
    exportQuality,
  ]);

  // RENDER PHOTO COLLAGE MAKER
  const renderCollage = useCallback(async () => {
    setProcessing(true);
    setErrorMsg(null);
    try {
      const w = 1600;
      const headerPad = collageTitle.trim() ? 110 : 0;
      const h = 1200 + headerPad;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      ctx.fillStyle = collageBg;
      ctx.fillRect(0, 0, w, h);

      if (collageTitle.trim()) {
        ctx.fillStyle = collageTitleColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(collageTitle, w / 2, headerPad / 2 + 6);
      }

      const g = collageGap;
      const topY = headerPad;
      const gridH = h - headerPad;
      const slots: Array<{ x: number; y: number; w: number; h: number }> = [];

      if (collageLayout === '2-h') {
        const sw = (w - g * 3) / 2;
        const sh = gridH - g * 2;
        slots.push({ x: g, y: topY + g, w: sw, h: sh }, { x: g * 2 + sw, y: topY + g, w: sw, h: sh });
      } else if (collageLayout === '2-v') {
        const sw = w - g * 2;
        const sh = (gridH - g * 3) / 2;
        slots.push({ x: g, y: topY + g, w: sw, h: sh }, { x: g, y: topY + g * 2 + sh, w: sw, h: sh });
      } else if (collageLayout === '3-edit') {
        const lw = (w - g * 3) * 0.56;
        const rw = w - g * 3 - lw;
        const rh = (gridH - g * 3) / 2;
        slots.push(
          { x: g, y: topY + g, w: lw, h: gridH - g * 2 },
          { x: g * 2 + lw, y: topY + g, w: rw, h: rh },
          { x: g * 2 + lw, y: topY + g * 2 + rh, w: rw, h: rh }
        );
      } else if (collageLayout === '4-grid') {
        const sw = (w - g * 3) / 2;
        const sh = (gridH - g * 3) / 2;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            slots.push({ x: g + c * (sw + g), y: topY + g + r * (sh + g), w: sw, h: sh });
          }
        }
      } else if (collageLayout === '5-mosaic') {
        const topH = (gridH - g * 3) * 0.54;
        const botH = gridH - g * 3 - topH;
        const topW = (w - g * 3) / 2;
        const botW = (w - g * 4) / 3;
        slots.push(
          { x: g, y: topY + g, w: topW, h: topH },
          { x: g * 2 + topW, y: topY + g, w: topW, h: topH },
          { x: g, y: topY + g * 2 + topH, w: botW, h: botH },
          { x: g * 2 + botW, y: topY + g * 2 + topH, w: botW, h: botH },
          { x: g * 3 + botW * 2, y: topY + g * 2 + topH, w: botW, h: botH }
        );
      } else if (collageLayout === '6-grid') {
        const sw = (w - g * 4) / 3;
        const sh = (gridH - g * 3) / 2;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 3; c++) {
            slots.push({ x: g + c * (sw + g), y: topY + g + r * (sh + g), w: sw, h: sh });
          }
        }
      } else {
        const sw = (w - g * 4) / 3;
        const sh = (gridH - g * 4) / 3;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            slots.push({ x: g + c * (sw + g), y: topY + g + r * (sh + g), w: sw, h: sh });
          }
        }
      }

      const radius = collageCorner === 'square' ? 0 : collageCorner === 'rounded' ? 24 : 56;

      slots.forEach((slot, idx) => {
        const photo = collagePhotos[idx];
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(slot.x, slot.y, slot.w, slot.h, radius);
        ctx.clip();

        if (photo) {
          const img = photo.img;
          const coverScale = Math.max(slot.w / img.naturalWidth, slot.h / img.naturalHeight) * photo.zoom;
          const dw = img.naturalWidth * coverScale;
          const dh = img.naturalHeight * coverScale;
          const cx = slot.x + slot.w / 2 + (photo.panX / 100) * slot.w * 0.5;
          const cy = slot.y + slot.h / 2 + (photo.panY / 100) * slot.h * 0.5;
          ctx.translate(cx, cy);
          ctx.rotate((photo.rotateDeg * Math.PI) / 180);
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        } else {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
          ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '600 24px "DM Sans", sans-serif';
          ctx.fillText(`Slot ${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2);
        }
        ctx.restore();

        if (collageBorderWidth > 0) {
          ctx.save();
          ctx.strokeStyle = collageBorderColor;
          ctx.lineWidth = collageBorderWidth;
          ctx.beginPath();
          ctx.roundRect(slot.x, slot.y, slot.w, slot.h, radius);
          ctx.stroke();
          ctx.restore();
        }
      });

      const blob = await canvasToBlob(canvas, exportFormat, exportQuality / 100);
      setOutputUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      setOutputBlob(blob);
      setOutDims({ w, h });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Collage rendering failed.');
    } finally {
      setProcessing(false);
    }
  }, [
    collagePhotos,
    collageLayout,
    collageGap,
    collageBorderWidth,
    collageBorderColor,
    collageCorner,
    collageBg,
    collageTitle,
    collageTitleColor,
    exportFormat,
    exportQuality,
  ]);

  // RENDER PASSPORT PHOTO MAKER
  const [ppPreviewUrl, setPpPreviewUrl] = useState<string | null>(null);
  const renderPassport = useCallback(async () => {
    const img = imgRef.current;
    if (!img || !sourceUrl) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const preset = PASSPORT_PRESETS.find((p) => p.id === ppPresetId);
      const pw =
        ppPresetId === 'custom'
          ? Math.max(150, Math.min(2400, Math.round((ppUnit === 'in' ? ppCustomW * 300 : (ppCustomW / 25.4) * 300))))
          : preset?.widthPx ?? 413;
      const ph =
        ppPresetId === 'custom'
          ? Math.max(150, Math.min(2400, Math.round((ppUnit === 'in' ? ppCustomH * 300 : (ppCustomH / 25.4) * 300))))
          : preset?.heightPx ?? 531;

      // Step 1: Render single passport portrait tile
      const singleCanvas = document.createElement('canvas');
      singleCanvas.width = pw;
      singleCanvas.height = ph;
      const sCtx = singleCanvas.getContext('2d');
      if (!sCtx) throw new Error('Canvas unavailable.');

      const coverScale = Math.max(pw / img.naturalWidth, ph / img.naturalHeight) * (ppZoom / 100);
      const dw = img.naturalWidth * coverScale;
      const dh = img.naturalHeight * coverScale;

      sCtx.fillStyle = '#ffffff';
      sCtx.fillRect(0, 0, pw, ph);
      sCtx.save();
      sCtx.translate(pw / 2 + (ppOffsetX / 100) * pw, ph / 2 + (ppOffsetY / 100) * ph);
      sCtx.rotate((ppAngle * Math.PI) / 180);
      sCtx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      sCtx.restore();

      // Optional plain background replacement
      if (ppBgOption !== 'original') {
        const bgHex =
          ppBgOption === 'white'
            ? '#ffffff'
            : ppBgOption === 'offwhite'
            ? '#f8fafc'
            : ppBgOption === 'lightblue'
            ? '#dbeafe'
            : '#e2e8f0';
        const imgData = sCtx.getImageData(0, 0, pw, ph);
        const avgBorder = sampleAverageBorderColor(imgData.data, pw, ph);
        removeBackgroundPixels(imgData.data, pw, ph, {
          mode: 'flood-edges',
          targetColor: avgBorder,
          tolerance: ppBgTolerance,
          feather: 3,
        });
        sCtx.putImageData(imgData, 0, 0);

        const bgC = document.createElement('canvas');
        bgC.width = pw;
        bgC.height = ph;
        const bgCtx = bgC.getContext('2d');
        if (bgCtx) {
          bgCtx.fillStyle = bgHex;
          bgCtx.fillRect(0, 0, pw, ph);
          bgCtx.drawImage(singleCanvas, 0, 0);
          sCtx.clearRect(0, 0, pw, ph);
          sCtx.drawImage(bgC, 0, 0);
        }
      }

      // Step 2: Compose printable sheet or single digital photo
      const sheet = PASSPORT_SHEET_PRESETS.find((s) => s.id === ppSheetId) ?? PASSPORT_SHEET_PRESETS[0];
      const exportCanvas = document.createElement('canvas');
      if (sheet.widthPx > 0 && sheet.heightPx > 0) {
        exportCanvas.width = sheet.widthPx;
        exportCanvas.height = sheet.heightPx;
        const eCtx = exportCanvas.getContext('2d');
        if (!eCtx) throw new Error('Canvas unavailable.');
        eCtx.fillStyle = '#ffffff';
        eCtx.fillRect(0, 0, sheet.widthPx, sheet.heightPx);
        const positions = computePrintSheetGrid(sheet.widthPx, sheet.heightPx, pw, ph);
        for (const pos of positions) {
          eCtx.drawImage(singleCanvas, pos.x, pos.y);
          eCtx.strokeStyle = '#cbd5e1';
          eCtx.lineWidth = 1.5;
          eCtx.strokeRect(pos.x, pos.y, pw, ph);
        }
      } else {
        exportCanvas.width = pw;
        exportCanvas.height = ph;
        const eCtx = exportCanvas.getContext('2d');
        if (eCtx) eCtx.drawImage(singleCanvas, 0, 0);
      }

      // Step 3: Build preview (with optional guide overlay on single tile)
      const previewCanvas = document.createElement('canvas');
      previewCanvas.width = exportCanvas.width;
      previewCanvas.height = exportCanvas.height;
      const pCtx = previewCanvas.getContext('2d');
      if (pCtx) {
        pCtx.drawImage(exportCanvas, 0, 0);
        if (ppShowGuides && sheet.widthPx === 0) {
          pCtx.save();
          pCtx.strokeStyle = 'rgba(59, 130, 246, 0.85)';
          pCtx.setLineDash([8, 6]);
          pCtx.lineWidth = 2;
          // Crown line (top ~12%), Eye band (~38%-46%), Chin line (~75%), Center vertical
          pCtx.beginPath();
          pCtx.moveTo(pw / 2, 0);
          pCtx.lineTo(pw / 2, ph);
          pCtx.moveTo(0, ph * 0.12);
          pCtx.lineTo(pw, ph * 0.12);
          pCtx.moveTo(0, ph * 0.42);
          pCtx.lineTo(pw, ph * 0.42);
          pCtx.moveTo(0, ph * 0.78);
          pCtx.lineTo(pw, ph * 0.78);
          pCtx.stroke();
          pCtx.ellipse(pw / 2, ph * 0.45, pw * 0.28, ph * 0.32, 0, 0, Math.PI * 2);
          pCtx.stroke();
          pCtx.restore();
        }
      }

      const [exportBlob, previewBlob] = await Promise.all([
        canvasToBlob(exportCanvas, exportFormat, exportQuality / 100),
        canvasToBlob(previewCanvas, 'image/png', 0.95),
      ]);

      setOutputUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(exportBlob);
      });
      setPpPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return URL.createObjectURL(previewBlob);
      });
      setOutputBlob(exportBlob);
      setOutDims({ w: exportCanvas.width, h: exportCanvas.height });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Passport rendering failed.');
    } finally {
      setProcessing(false);
    }
  }, [
    sourceUrl,
    ppPresetId,
    ppUnit,
    ppCustomW,
    ppCustomH,
    ppZoom,
    ppOffsetX,
    ppOffsetY,
    ppAngle,
    ppBgOption,
    ppBgTolerance,
    ppSheetId,
    ppShowGuides,
    exportFormat,
    exportQuality,
  ]);

  useEffect(() => {
    if (toolId === 'photo-editor' && sourceUrl) {
      const t = window.setTimeout(renderPhotoEditor, 100);
      return () => window.clearTimeout(t);
    }
    if (toolId === 'photo-collage-maker') {
      const t = window.setTimeout(renderCollage, 100);
      return () => window.clearTimeout(t);
    }
    if (toolId === 'passport-photo-maker' && sourceUrl) {
      const t = window.setTimeout(renderPassport, 100);
      return () => window.clearTimeout(t);
    }
  }, [toolId, sourceUrl, renderPhotoEditor, renderCollage, renderPassport]);

  // RENDER: PHOTO COLLAGE MAKER WORKSPACE
  if (toolId === 'photo-collage-maker') {
    const activeSlot = collagePhotos[selectedSlotIdx];
    const updateSlot = (idx: number, patch: Partial<CollageSlotPhoto>) => {
      setCollagePhotos((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
      );
    };
    const swapSlot = (idx: number, dir: -1 | 1) => {
      const target = idx + dir;
      if (target < 0 || target >= collagePhotos.length) return;
      setCollagePhotos((prev) => {
        const next = [...prev];
        [next[idx], next[target]] = [next[target], next[idx]];
        return next;
      });
      setSelectedSlotIdx(target);
    };

    const handleCollageUpload = async (files: File[]) => {
      setErrorMsg(null);
      const added: CollageSlotPhoto[] = [];
      for (const f of files.slice(0, Math.max(0, 9 - collagePhotos.length))) {
        try {
          const loaded = await loadImageFromFile(f);
          added.push({
            id: `cp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            url: loaded.objectUrl,
            img: loaded.image,
            zoom: 1,
            panX: 0,
            panY: 0,
            rotateDeg: 0,
          });
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Could not load one of the images.');
        }
      }
      if (added.length > 0) setCollagePhotos((prev) => [...prev, ...added].slice(0, 9));
    };

    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <ImageDropzone
              compact
              multiple
              onFilesSelected={handleCollageUpload}
              title={`Add Collage Photos (${collagePhotos.length}/9 added)`}
              subtitle="Drag & drop or click to upload up to 9 photos · JPG, PNG, WebP"
            />

            {collagePhotos.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-400">
                    Arrange & Select Photo Slot
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      collagePhotos.forEach((p) => p.url.startsWith('blob:') && URL.revokeObjectURL(p.url));
                      setCollagePhotos([]);
                      setSelectedSlotIdx(0);
                    }}
                    className="text-rose-600 dark:text-rose-400 font-medium hover:underline"
                  >
                    Clear All
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {collagePhotos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedSlotIdx(idx)}
                      className={`relative h-14 w-14 rounded-lg overflow-hidden border-2 transition ${
                        selectedSlotIdx === idx
                          ? 'border-blue-600 ring-2 ring-blue-500/40'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <img src={p.url} alt={`Slot ${idx + 1}`} className="h-full w-full object-cover" />
                      <span className="absolute bottom-0.5 right-0.5 rounded bg-slate-950/75 px-1 text-[10px] font-mono text-white">
                        {idx + 1}
                      </span>
                    </button>
                  ))}
                </div>

                {activeSlot && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Slot {selectedSlotIdx + 1} Framing
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={selectedSlotIdx === 0}
                          onClick={() => swapSlot(selectedSlotIdx, -1)}
                          aria-label="Move photo earlier"
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={selectedSlotIdx >= collagePhotos.length - 1}
                          onClick={() => swapSlot(selectedSlotIdx, 1)}
                          aria-label="Move photo later"
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (activeSlot.url.startsWith('blob:')) URL.revokeObjectURL(activeSlot.url);
                            setCollagePhotos((prev) => prev.filter((_, i) => i !== selectedSlotIdx));
                            setSelectedSlotIdx((i) => Math.max(0, i - 1));
                          }}
                          aria-label="Remove photo"
                          className="p-1 rounded border border-rose-200 dark:border-rose-900 text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label>
                        <span>Zoom ({Math.round(activeSlot.zoom * 100)}%)</span>
                        <input
                          type="range"
                          min={100}
                          max={250}
                          value={Math.round(activeSlot.zoom * 100)}
                          onChange={(e) => updateSlot(selectedSlotIdx, { zoom: Number(e.target.value) / 100 })}
                          className="w-full accent-blue-600"
                        />
                      </label>
                      <label>
                        <span>Rotate ({activeSlot.rotateDeg}°)</span>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          value={activeSlot.rotateDeg}
                          onChange={(e) => updateSlot(selectedSlotIdx, { rotateDeg: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </label>
                      <label>
                        <span>Pan X ({activeSlot.panX}%)</span>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={activeSlot.panX}
                          onChange={(e) => updateSlot(selectedSlotIdx, { panX: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </label>
                      <label>
                        <span>Pan Y ({activeSlot.panY}%)</span>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={activeSlot.panY}
                          onChange={(e) => updateSlot(selectedSlotIdx, { panY: Number(e.target.value) })}
                          className="w-full accent-blue-600"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Collage Layout
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: '2-h', label: '2-Up Split' },
                    { id: '2-v', label: '2-Up Stack' },
                    { id: '3-edit', label: '3-Up Feature' },
                    { id: '4-grid', label: '4-Up Grid' },
                    { id: '5-mosaic', label: '5-Up Mosaic' },
                    { id: '6-grid', label: '6-Up Grid' },
                    { id: '9-grid', label: '9-Up Grid' },
                  ] as const
                ).map((lay) => (
                  <button
                    key={lay.id}
                    type="button"
                    onClick={() => setCollageLayout(lay.id)}
                    className={`rounded-lg border py-1.5 px-2 text-xs font-semibold ${
                      collageLayout === lay.id
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lay.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label>
                <span>Spacing ({collageGap}px)</span>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={collageGap}
                  onChange={(e) => setCollageGap(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </label>
              <label>
                <span>Border ({collageBorderWidth}px)</span>
                <input
                  type="range"
                  min={0}
                  max={18}
                  value={collageBorderWidth}
                  onChange={(e) => setCollageBorderWidth(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </label>
              <label>
                <span>Background Color</span>
                <input
                  type="color"
                  value={collageBg}
                  onChange={(e) => setCollageBg(e.target.value)}
                  className="mt-1 h-8 w-full rounded cursor-pointer"
                />
              </label>
              <label>
                <span>Border Color</span>
                <input
                  type="color"
                  value={collageBorderColor}
                  onChange={(e) => setCollageBorderColor(e.target.value)}
                  className="mt-1 h-8 w-full rounded cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'square', label: 'Square Corners' },
                  { id: 'rounded', label: 'Rounded' },
                  { id: 'pill', label: 'Soft Curve' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCollageCorner(c.id)}
                  className={`rounded-lg border py-1.5 text-xs font-semibold ${
                    collageCorner === c.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-2 items-end text-xs">
              <label className="col-span-3">
                <span className="text-slate-600 dark:text-slate-400">Optional Header Text</span>
                <input
                  type="text"
                  placeholder="e.g. Summer Highlights 2026"
                  value={collageTitle}
                  onChange={(e) => setCollageTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
              <label>
                <span className="text-slate-600 dark:text-slate-400">Text</span>
                <input
                  type="color"
                  value={collageTitleColor}
                  onChange={(e) => setCollageTitleColor(e.target.value)}
                  className="mt-1 h-9 w-full rounded cursor-pointer"
                />
              </label>
            </div>

            <ExportControls
              toolId={toolId}
              toolSuffix="collage"
              originalName="lifehub-collage.png"
              outputBlob={outputBlob}
              outputWidth={outDims.w}
              outputHeight={outDims.h}
              exportFormat={exportFormat}
              onChangeExportFormat={setExportFormat}
              exportQuality={exportQuality}
              onChangeExportQuality={setExportQuality}
              allowedFormats={['image/png', 'image/jpeg']}
              processing={processing}
              onReprocess={renderCollage}
            />

            {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-4 flex items-center justify-center min-h-[380px] sm:min-h-[480px]">
            {outputUrl ? (
              <img src={outputUrl} alt="Photo collage preview" className="max-h-[500px] w-auto max-w-full rounded-lg object-contain" />
            ) : (
              <span className="text-sm text-slate-500">Building collage preview…</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // RENDER: PHOTO EDITOR & PASSPORT PHOTO MAKER
  return (
    <div className="space-y-6">
      {!sourceUrl ? (
        <div className="space-y-3">
          <ImageDropzone
            onFilesSelected={(files) => files[0] && handleLoadSingle(files[0])}
            title={
              toolId === 'passport-photo-maker'
                ? 'Upload a portrait photograph'
                : 'Upload a photo to open in the Photo Editor'
            }
          />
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
                onReplaceFile={handleLoadSingle}
                onNewProject={handleNewSingle}
              />

              {/* PHOTO EDITOR CONTROLS */}
              {toolId === 'photo-editor' && (
                <div className="space-y-4">
                  <UndoRedoResetBar
                    canUndo={edHistIdx > 0}
                    canRedo={edHistIdx >= 0 && edHistIdx < edHistory.length - 1}
                    onUndo={() => {
                      if (edHistIdx <= 0) return;
                      const nextIdx = edHistIdx - 1;
                      setEdHistIdx(nextIdx);
                      applyEditorSnapshot(edHistory[nextIdx]);
                    }}
                    onRedo={() => {
                      if (edHistIdx >= edHistory.length - 1) return;
                      const nextIdx = edHistIdx + 1;
                      setEdHistIdx(nextIdx);
                      applyEditorSnapshot(edHistory[nextIdx]);
                    }}
                    onReset={resetEditorParams}
                  />

                  <div className="flex flex-wrap gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
                    {(
                      [
                        { id: 'adjust', label: 'Adjust' },
                        { id: 'transform', label: 'Crop & Rotate' },
                        { id: 'filters', label: 'Filters' },
                        { id: 'text', label: 'Text' },
                        { id: 'frame', label: 'Frame' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setEdTab(t.id)}
                        className={`flex-1 px-2 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                          edTab === t.id
                            ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {edTab === 'adjust' && (
                    <div className="space-y-3 text-xs">
                      {[
                        { label: 'Brightness', val: edBrightness, set: setEdBrightness, min: 30, max: 200, unit: '%' },
                        { label: 'Contrast', val: edContrast, set: setEdContrast, min: 30, max: 200, unit: '%' },
                        { label: 'Saturation', val: edSaturate, set: setEdSaturate, min: 0, max: 200, unit: '%' },
                        { label: 'Temperature', val: edWarmth, set: setEdWarmth, min: -60, max: 60, unit: '' },
                        { label: 'Blur', val: edBlur, set: setEdBlur, min: 0, max: 20, unit: 'px' },
                        { label: 'Sharpness', val: edSharpness, set: setEdSharpness, min: 0, max: 100, unit: '%' },
                      ].map((s) => (
                        <label key={s.label} className="block">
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
                            onMouseUp={() => pushEditorSnapshot()}
                            className="w-full accent-blue-600"
                          />
                        </label>
                      ))}
                    </div>
                  )}

                  {edTab === 'transform' && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const next = edRotate - 90;
                            setEdRotate(next);
                            pushEditorSnapshot({ edRotate: next });
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 py-2 font-medium"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> -90°
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = edRotate + 90;
                            setEdRotate(next);
                            pushEditorSnapshot({ edRotate: next });
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 py-2 font-medium"
                        >
                          <RotateCw className="h-3.5 w-3.5" /> +90°
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !edFlipH;
                            setEdFlipH(next);
                            pushEditorSnapshot({ edFlipH: next });
                          }}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg border py-2 font-medium ${
                            edFlipH ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600' : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <FlipHorizontal2 className="h-3.5 w-3.5" /> Flip H
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !edFlipV;
                            setEdFlipV(next);
                            pushEditorSnapshot({ edFlipV: next });
                          }}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg border py-2 font-medium ${
                            edFlipV ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600' : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <FlipVertical2 className="h-3.5 w-3.5" /> Flip V
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label>
                          <span>Crop Left ({edCropX}%)</span>
                          <input
                            type="range"
                            min={0}
                            max={85}
                            value={edCropX}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setEdCropX(v);
                              if (v + edCropW > 100) setEdCropW(100 - v);
                            }}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label>
                          <span>Crop Top ({edCropY}%)</span>
                          <input
                            type="range"
                            min={0}
                            max={85}
                            value={edCropY}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setEdCropY(v);
                              if (v + edCropH > 100) setEdCropH(100 - v);
                            }}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label>
                          <span>Crop Width ({edCropW}%)</span>
                          <input
                            type="range"
                            min={15}
                            max={100 - edCropX}
                            value={edCropW}
                            onChange={(e) => setEdCropW(Number(e.target.value))}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label>
                          <span>Crop Height ({edCropH}%)</span>
                          <input
                            type="range"
                            min={15}
                            max={100 - edCropY}
                            value={edCropH}
                            onChange={(e) => setEdCropH(Number(e.target.value))}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label>
                          <span>Resize Scale ({edScalePct}%)</span>
                          <input
                            type="range"
                            min={20}
                            max={200}
                            value={edScalePct}
                            onChange={(e) => setEdScalePct(Number(e.target.value))}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label>
                          <span>Free Angle ({edRotate}°)</span>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            value={edRotate}
                            onChange={(e) => setEdRotate(Number(e.target.value))}
                            className="w-full accent-blue-600"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {edTab === 'filters' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                      {IMAGE_FILTER_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setEdFilterId(preset.id);
                            pushEditorSnapshot({ edFilterId: preset.id });
                          }}
                          className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold ${
                            edFilterId === preset.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  )}

                  {edTab === 'text' && (
                    <div className="space-y-3 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setEdTexts((prev) => [
                            ...prev,
                            {
                              id: `txt_${Date.now()}`,
                              text: 'Caption Text',
                              color: '#ffffff',
                              sizePct: 6,
                              xPct: 50,
                              yPct: 82,
                              fontFamily: 'sans',
                            },
                          ])
                        }
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-blue-400 py-2 font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Text Caption
                      </button>

                      {edTexts.map((tLayer, idx) => (
                        <div
                          key={tLayer.id}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={tLayer.text}
                              onChange={(e) =>
                                setEdTexts((prev) =>
                                  prev.map((x) => (x.id === tLayer.id ? { ...x, text: e.target.value } : x))
                                )
                              }
                              className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="color"
                              value={tLayer.color}
                              onChange={(e) =>
                                setEdTexts((prev) =>
                                  prev.map((x) => (x.id === tLayer.id ? { ...x, color: e.target.value } : x))
                                )
                              }
                              aria-label={`Text color ${idx + 1}`}
                              className="h-7 w-9 rounded cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() => setEdTexts((prev) => prev.filter((x) => x.id !== tLayer.id))}
                              aria-label="Delete text layer"
                              className="p-1 text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <label>
                              <span>Size ({tLayer.sizePct}%)</span>
                              <input
                                type="range"
                                min={2}
                                max={18}
                                value={tLayer.sizePct}
                                onChange={(e) =>
                                  setEdTexts((prev) =>
                                    prev.map((x) =>
                                      x.id === tLayer.id ? { ...x, sizePct: Number(e.target.value) } : x
                                    )
                                  )
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                            <label>
                              <span>Pos X ({tLayer.xPct}%)</span>
                              <input
                                type="range"
                                min={5}
                                max={95}
                                value={tLayer.xPct}
                                onChange={(e) =>
                                  setEdTexts((prev) =>
                                    prev.map((x) =>
                                      x.id === tLayer.id ? { ...x, xPct: Number(e.target.value) } : x
                                    )
                                  )
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                            <label>
                              <span>Pos Y ({tLayer.yPct}%)</span>
                              <input
                                type="range"
                                min={5}
                                max={95}
                                value={tLayer.yPct}
                                onChange={(e) =>
                                  setEdTexts((prev) =>
                                    prev.map((x) =>
                                      x.id === tLayer.id ? { ...x, yPct: Number(e.target.value) } : x
                                    )
                                  )
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {edTab === 'frame' && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-4 gap-1.5">
                        {(['none', 'solid', 'double', 'polaroid'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              setEdFrameStyle(st);
                              pushEditorSnapshot({ edFrameStyle: st });
                            }}
                            className={`rounded-lg border py-1.5 font-semibold capitalize ${
                              edFrameStyle === st
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                      {edFrameStyle !== 'none' && (
                        <div className="grid grid-cols-2 gap-3">
                          <label>
                            <span>Border Thickness ({edFrameWidth}px)</span>
                            <input
                              type="range"
                              min={8}
                              max={96}
                              value={edFrameWidth}
                              onChange={(e) => setEdFrameWidth(Number(e.target.value))}
                              className="w-full accent-blue-600"
                            />
                          </label>
                          <label>
                            <span>Frame Color</span>
                            <input
                              type="color"
                              value={edFrameColor}
                              onChange={(e) => setEdFrameColor(e.target.value)}
                              className="mt-1 h-8 w-full rounded cursor-pointer"
                            />
                          </label>
                        </div>
                      )}
                      {edFrameStyle === 'polaroid' && (
                        <label className="block">
                          <span>Polaroid Bottom Caption</span>
                          <input
                            type="text"
                            value={edFrameCaption}
                            onChange={(e) => setEdFrameCaption(e.target.value)}
                            placeholder="Write a memory caption…"
                            className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                          />
                        </label>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* PASSPORT PHOTO MAKER CONTROLS */}
              {toolId === 'passport-photo-maker' && (
                <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                    <strong>Country Verification Required:</strong> Passport and visa photo rules (head height ratio, lighting, background color, and exact dimensions) differ by country. Always verify your official government requirements before printing or submitting.
                  </div>

                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Passport / Visa Size Preset (300 DPI)
                    </label>
                    <select
                      value={ppPresetId}
                      onChange={(e) => setPpPresetId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium"
                    >
                      {PASSPORT_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label} — {p.widthPx}×{p.heightPx}px
                        </option>
                      ))}
                      <option value="custom">Custom Dimensions...</option>
                    </select>
                  </div>

                  {ppPresetId === 'custom' && (
                    <div className="grid grid-cols-3 gap-2">
                      <label>
                        <span>Width</span>
                        <input
                          type="number"
                          min={1}
                          max={300}
                          step="0.5"
                          value={ppCustomW}
                          onChange={(e) => setPpCustomW(Math.max(1, Number(e.target.value) || 35))}
                          className="mt-1 w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 font-mono"
                        />
                      </label>
                      <label>
                        <span>Height</span>
                        <input
                          type="number"
                          min={1}
                          max={300}
                          step="0.5"
                          value={ppCustomH}
                          onChange={(e) => setPpCustomH(Math.max(1, Number(e.target.value) || 45))}
                          className="mt-1 w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 font-mono"
                        />
                      </label>
                      <label>
                        <span>Unit</span>
                        <select
                          value={ppUnit}
                          onChange={(e) => setPpUnit(e.target.value as 'mm' | 'in')}
                          className="mt-1 w-full rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5"
                        >
                          <option value="mm">mm</option>
                          <option value="in">inches</option>
                        </select>
                      </label>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      <span>Zoom ({ppZoom}%)</span>
                      <input
                        type="range"
                        min={60}
                        max={250}
                        value={ppZoom}
                        onChange={(e) => setPpZoom(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span>Straighten ({ppAngle}°)</span>
                      <input
                        type="range"
                        min={-25}
                        max={25}
                        value={ppAngle}
                        onChange={(e) => setPpAngle(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span>Horizontal ({ppOffsetX}%)</span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={ppOffsetX}
                        onChange={(e) => setPpOffsetX(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                    <label>
                      <span>Vertical ({ppOffsetY}%)</span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        value={ppOffsetY}
                        onChange={(e) => setPpOffsetY(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  </div>

                  <div>
                    <span className="block font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Plain Background Replacement
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {(
                        [
                          { id: 'original', label: 'Original' },
                          { id: 'white', label: 'White' },
                          { id: 'offwhite', label: 'Off-White' },
                          { id: 'lightblue', label: 'Light Blue' },
                          { id: 'gray', label: 'Gray' },
                        ] as const
                      ).map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setPpBgOption(bg.id)}
                          className={`rounded-md border py-1.5 text-[11px] font-semibold ${
                            ppBgOption === bg.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {bg.label}
                        </button>
                      ))}
                    </div>
                    {ppBgOption !== 'original' && (
                      <label className="block mt-2">
                        <div className="flex justify-between">
                          <span>Background Edge Tolerance</span>
                          <span className="font-mono">{ppBgTolerance}</span>
                        </div>
                        <input
                          type="range"
                          min={8}
                          max={95}
                          value={ppBgTolerance}
                          onChange={(e) => setPpBgTolerance(Number(e.target.value))}
                          className="w-full accent-blue-600"
                        />
                      </label>
                    )}
                  </div>

                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Output Page / Printable Copy Layout
                    </label>
                    <select
                      value={ppSheetId}
                      onChange={(e) => setPpSheetId(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium"
                    >
                      {PASSPORT_SHEET_PRESETS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {ppSheetId === 'single' && (
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ppShowGuides}
                        onChange={(e) => setPpShowGuides(e.target.checked)}
                        className="rounded accent-blue-600"
                      />
                      <span>Show head/eye alignment guides (excluded from download)</span>
                    </label>
                  )}
                </div>
              )}

              <ExportControls
                toolId={toolId}
                toolSuffix={toolId === 'passport-photo-maker' ? 'passport' : 'edited'}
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
                onReprocess={toolId === 'passport-photo-maker' ? renderPassport : renderPhotoEditor}
              />

              {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}
            </div>
          </div>

          <div className="lg:col-span-7">
            {toolId === 'passport-photo-maker' ? (
              <div className="space-y-2.5">
                <div
                  style={CHECKERBOARD_STYLE}
                  onPointerDown={(e) => {
                    ppDragRef.current = {
                      sx: e.clientX,
                      sy: e.clientY,
                      ox: ppOffsetX,
                      oy: ppOffsetY,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (!ppDragRef.current) return;
                    const dx = ((e.clientX - ppDragRef.current.sx) / 300) * 100;
                    const dy = ((e.clientY - ppDragRef.current.sy) / 300) * 100;
                    setPpOffsetX(Math.max(-50, Math.min(50, Math.round(ppDragRef.current.ox + dx))));
                    setPpOffsetY(Math.max(-50, Math.min(50, Math.round(ppDragRef.current.oy + dy))));
                  }}
                  onPointerUp={() => {
                    ppDragRef.current = null;
                  }}
                  onPointerLeave={() => {
                    ppDragRef.current = null;
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-center min-h-[380px] sm:min-h-[460px] cursor-grab active:cursor-grabbing select-none touch-none"
                >
                  {ppPreviewUrl ? (
                    <img
                      src={ppPreviewUrl}
                      alt="Passport photo preview"
                      draggable={false}
                      className="max-h-[480px] w-auto max-w-full rounded-lg shadow-sm pointer-events-none"
                    />
                  ) : (
                    <span className="text-sm text-slate-500">Generating passport layout…</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                  Drag directly on the portrait preview to position your head inside the frame.
                </p>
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
