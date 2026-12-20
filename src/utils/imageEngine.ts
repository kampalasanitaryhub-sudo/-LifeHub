// Modular browser-local HTML5 Canvas image processing engine for LifeHub.
// Performs compression, resizing, upscaling, and format conversion strictly on-device.

export const MAX_IMAGE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_SAFE_DIMENSION_PX = 8192;

export type ExportImageFormat = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/bmp';
export type ResizeFitMode = 'stretch' | 'contain' | 'cover';

export interface FormatOption {
  mime: ExportImageFormat;
  label: string;
  ext: string;
  supportsAlpha: boolean;
  supportsQuality: boolean;
}

export const BASE_EXPORT_FORMATS: FormatOption[] = [
  { mime: 'image/png', label: 'PNG', ext: 'png', supportsAlpha: true, supportsQuality: false },
  { mime: 'image/jpeg', label: 'JPG / JPEG', ext: 'jpg', supportsAlpha: false, supportsQuality: true },
  { mime: 'image/webp', label: 'WebP', ext: 'webp', supportsAlpha: true, supportsQuality: true },
  { mime: 'image/bmp', label: 'BMP', ext: 'bmp', supportsAlpha: false, supportsQuality: false },
];

export function getFormatMeta(mime: string): FormatOption {
  return (
    BASE_EXPORT_FORMATS.find((f) => f.mime === mime) ?? {
      mime: 'image/png',
      label: 'PNG',
      ext: 'png',
      supportsAlpha: true,
      supportsQuality: false,
    }
  );
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  return `${(bytes / Math.pow(k, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function buildMeaningfulFilename(originalName: string, suffix: string, ext: string): string {
  const cleanBase =
    originalName
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'lifehub-image';
  const cleanSuffix = suffix.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${cleanBase}${cleanSuffix ? `-${cleanSuffix}` : ''}.${ext}`;
}

export function validateImageFile(file: File): string | null {
  const validMime = file.type.startsWith('image/');
  const validExt = /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico)$/i.test(file.name);
  if (!validMime && !validExt) {
    return `"${file.name}" is not a supported image file. Please choose PNG, JPG, WebP, GIF, BMP, or SVG.`;
  }
  if (file.size === 0) {
    return `"${file.name}" appears to be empty (0 bytes).`;
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return `"${file.name}" exceeds the 50 MB browser safety limit (${formatFileSize(file.size)}).`;
  }
  return null;
}

export async function loadImageFromFile(file: File): Promise<{
  image: HTMLImageElement;
  objectUrl: string;
  width: number;
  height: number;
}> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }
  const objectUrl = URL.createObjectURL(file);
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(`"${file.name}" decoded with zero dimensions.`));
        return;
      }
      resolve({
        image: img,
        objectUrl,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Browser could not decode "${file.name}". Try PNG, JPG, WebP, or GIF.`));
    };
    img.src = objectUrl;
  });
}

export async function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image source.'));
    img.src = src;
  });
}

export function normalizeQualityFraction(quality?: number, fallback: number = 0.92): number {
  if (typeof quality !== 'number' || !Number.isFinite(quality)) return fallback;
  const fraction = quality > 1 ? quality / 100 : quality;
  return Math.min(1, Math.max(0.05, fraction));
}

// Pure browser-local 24-bit uncompressed BMP encoder using Canvas ImageData
export function encodeCanvasToBmpBlob(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('HTML5 Canvas 2D context is unavailable for BMP encoding.');
  }
  const width = Math.max(1, canvas.width);
  const height = Math.max(1, canvas.height);
  const { data } = ctx.getImageData(0, 0, width, height);

  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const headerSize = 54;
  const fileSize = headerSize + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // BITMAPFILEHEADER (14 bytes)
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint16(6, 0, true);
  view.setUint16(8, 0, true);
  view.setUint32(10, headerSize, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // positive -> bottom-up rows
  view.setUint16(26, 1, true); // color planes
  view.setUint16(28, 24, true); // 24-bit RGB
  view.setUint32(30, 0, true); // BI_RGB (uncompressed)
  view.setUint32(34, pixelArraySize, true);
  view.setInt32(38, 2835, true); // ~72 DPI X
  view.setInt32(42, 2835, true); // ~72 DPI Y
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = headerSize + y * rowStride;
    for (let x = 0; x < width; x++) {
      const sIdx = srcRow + x * 4;
      const dIdx = dstRow + x * 3;
      bytes[dIdx] = data[sIdx + 2];     // B
      bytes[dIdx + 1] = data[sIdx + 1]; // G
      bytes[dIdx + 2] = data[sIdx];     // R
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string = 'image/png',
  quality: number = 0.92
): Promise<Blob> {
  if (mime === 'image/bmp') {
    return encodeCanvasToBmpBlob(canvas);
  }
  const clampedQuality = normalizeQualityFraction(quality, 0.92);
  return await new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser failed to encode output as ${mime}.`));
          return;
        }
        resolve(blob);
      },
      mime,
      clampedQuality
    );
  });
}

// Detect which image formats the active browser can encode locally
export async function detectSupportedExportFormats(): Promise<FormatOption[]> {
  if (typeof document === 'undefined') return BASE_EXPORT_FORMATS;
  const probe = document.createElement('canvas');
  probe.width = 4;
  probe.height = 4;
  const ctx = probe.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(0, 0, 4, 4);
  }
  const supported: FormatOption[] = [];
  for (const fmt of BASE_EXPORT_FORMATS) {
    if (fmt.mime === 'image/bmp') {
      supported.push(fmt);
      continue;
    }
    try {
      const blob = await new Promise<Blob | null>((res) => probe.toBlob(res, fmt.mime, 0.9));
      if (blob && blob.type === fmt.mime) {
        supported.push(fmt);
      } else if (fmt.mime === 'image/png' || fmt.mime === 'image/jpeg') {
        supported.push(fmt);
      }
    } catch {
      if (fmt.mime === 'image/png' || fmt.mime === 'image/jpeg') {
        supported.push(fmt);
      }
    }
  }
  return supported;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Calculate proportional resize dimensions within safe bounds
export function calculateResizeDimensions(params: {
  origW: number;
  origH: number;
  targetW: number;
  targetH: number;
  lockAspect: boolean;
  changedAxis: 'w' | 'h';
  maxDim?: number;
}): { width: number; height: number } {
  const maxDim = params.maxDim ?? MAX_SAFE_DIMENSION_PX;
  const safeOrigW = Math.max(1, params.origW);
  const safeOrigH = Math.max(1, params.origH);
  let w = Math.max(1, Math.min(maxDim, Math.round(params.targetW || safeOrigW)));
  let h = Math.max(1, Math.min(maxDim, Math.round(params.targetH || safeOrigH)));

  if (params.lockAspect) {
    if (params.changedAxis === 'w') {
      h = Math.max(1, Math.min(maxDim, Math.round((w / safeOrigW) * safeOrigH)));
    } else {
      w = Math.max(1, Math.min(maxDim, Math.round((h / safeOrigH) * safeOrigW)));
    }
  }
  return { width: w, height: h };
}

// Pure geometry computation for 'stretch', 'contain', and 'cover' fit modes
export function computeCanvasPlacement(params: {
  srcW: number;
  srcH: number;
  dstW: number;
  dstH: number;
  fitMode?: ResizeFitMode;
}): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
} {
  const srcW = Math.max(1, params.srcW);
  const srcH = Math.max(1, params.srcH);
  const dstW = Math.max(1, params.dstW);
  const dstH = Math.max(1, params.dstH);
  const mode = params.fitMode ?? 'stretch';

  if (mode === 'stretch') {
    return { sx: 0, sy: 0, sw: srcW, sh: srcH, dx: 0, dy: 0, dw: dstW, dh: dstH };
  }

  if (mode === 'contain') {
    const scale = Math.min(dstW / srcW, dstH / srcH);
    const dw = Math.max(1, Math.round(srcW * scale));
    const dh = Math.max(1, Math.round(srcH * scale));
    const dx = Math.round((dstW - dw) / 2);
    const dy = Math.round((dstH - dh) / 2);
    return { sx: 0, sy: 0, sw: srcW, sh: srcH, dx, dy, dw, dh };
  }

  // 'cover': crop source proportionally around center to fill target without distortion
  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcAspect > dstAspect) {
    sw = Math.max(1, Math.round(srcH * dstAspect));
    sx = Math.round((srcW - sw) / 2);
  } else if (srcAspect < dstAspect) {
    sh = Math.max(1, Math.round(srcW / dstAspect));
    sy = Math.round((srcH - sh) / 2);
  }
  return { sx, sy, sw, sh, dx: 0, dy: 0, dw: dstW, dh: dstH };
}

export type LocalImageInput = File | Blob | HTMLImageElement | string;

interface DecodedImageSource {
  drawable: HTMLImageElement;
  width: number;
  height: number;
  fileName: string;
  originalSizeBytes: number;
  cleanup: () => void;
}

async function resolveImageSource(
  input: LocalImageInput,
  fallbackName: string = 'lifehub-image.png',
  explicitOriginalBytes?: number
): Promise<DecodedImageSource> {
  if (typeof HTMLImageElement !== 'undefined' && input instanceof HTMLImageElement) {
    const width = input.naturalWidth || input.width;
    const height = input.naturalHeight || input.height;
    if (width <= 0 || height <= 0) {
      throw new Error('Source image has zero dimensions.');
    }
    return {
      drawable: input,
      width,
      height,
      fileName: fallbackName,
      originalSizeBytes: explicitOriginalBytes ?? 0,
      cleanup: () => {},
    };
  }

  if (typeof File !== 'undefined' && input instanceof File) {
    const loaded = await loadImageFromFile(input);
    return {
      drawable: loaded.image,
      width: loaded.width,
      height: loaded.height,
      fileName: input.name || fallbackName,
      originalSizeBytes: explicitOriginalBytes ?? input.size,
      cleanup: () => URL.revokeObjectURL(loaded.objectUrl),
    };
  }

  if (typeof Blob !== 'undefined' && input instanceof Blob) {
    if (input.size <= 0) {
      throw new Error('Image blob is empty.');
    }
    const objectUrl = URL.createObjectURL(input);
    try {
      const img = await loadImageFromUrl(objectUrl);
      return {
        drawable: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        fileName: fallbackName,
        originalSizeBytes: explicitOriginalBytes ?? input.size,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      };
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      throw err;
    }
  }

  if (typeof input === 'string') {
    const img = await loadImageFromUrl(input);
    return {
      drawable: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      fileName: fallbackName,
      originalSizeBytes: explicitOriginalBytes ?? 0,
      cleanup: () => {},
    };
  }

  throw new Error('Unsupported image input source.');
}

// Multi-step progressive Canvas resampler to preserve sharpness on both >2x downscales and upscales
export function renderResampledToCanvas(params: {
  source: CanvasImageSource;
  srcW: number;
  srcH: number;
  dstW: number;
  dstH: number;
  fitMode?: ResizeFitMode;
  fillBackground?: string | null;
}): HTMLCanvasElement {
  const { source, srcW, srcH, dstW, dstH, fitMode = 'stretch', fillBackground } = params;
  const placement = computeCanvasPlacement({ srcW, srcH, dstW, dstH, fitMode });

  // First extract exact source crop region if cropped
  let workCanvas = document.createElement('canvas');
  workCanvas.width = placement.sw;
  workCanvas.height = placement.sh;
  const workCtx = workCanvas.getContext('2d');
  if (!workCtx) throw new Error('HTML5 Canvas 2D context is unavailable in this browser.');
  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(
    source,
    placement.sx,
    placement.sy,
    placement.sw,
    placement.sh,
    0,
    0,
    placement.sw,
    placement.sh
  );

  let curW = placement.sw;
  let curH = placement.sh;

  // Step-down halving for clean downsampling when shrinking > 2x
  while (curW * 0.5 >= placement.dw * 1.15 && curH * 0.5 >= placement.dh * 1.15) {
    const nextW = Math.max(placement.dw, Math.round(curW * 0.5));
    const nextH = Math.max(placement.dh, Math.round(curH * 0.5));
    if (nextW === curW && nextH === curH) break;
    const step = document.createElement('canvas');
    step.width = nextW;
    step.height = nextH;
    const sCtx = step.getContext('2d');
    if (!sCtx) break;
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(workCanvas, 0, 0, nextW, nextH);
    workCanvas = step;
    curW = nextW;
    curH = nextH;
  }

  // Step-up 1.5x progressive scaling for smoother upsampling when enlarging > 1.5x
  while (curW < placement.dw && curH < placement.dh) {
    const nextW = Math.min(placement.dw, Math.round(curW * 1.5));
    const nextH = Math.min(placement.dh, Math.round(curH * 1.5));
    if (nextW === curW && nextH === curH) break;
    const step = document.createElement('canvas');
    step.width = nextW;
    step.height = nextH;
    const sCtx = step.getContext('2d');
    if (!sCtx) break;
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';
    sCtx.drawImage(workCanvas, 0, 0, nextW, nextH);
    workCanvas = step;
    curW = nextW;
    curH = nextH;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('HTML5 Canvas 2D context is unavailable in this browser.');

  if (fillBackground) {
    outCtx.fillStyle = fillBackground;
    outCtx.fillRect(0, 0, dstW, dstH);
  }
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(workCanvas, placement.dx, placement.dy, placement.dw, placement.dh);

  return outCanvas;
}

// ============================================================================
// 1. MODULAR IMAGE COMPRESSOR ENGINE
// ============================================================================

export interface CompressImageOptions {
  format?: ExportImageFormat;
  quality?: number; // 0.05..1 OR 5..100
  maxWidth?: number;
  maxHeight?: number;
  targetMaxBytes?: number;
  alphaFillColor?: string;
  fileName?: string;
  originalSizeBytes?: number;
}

export interface CompressImageResult {
  blob: Blob;
  width: number;
  height: number;
  mime: ExportImageFormat;
  ext: string;
  qualityUsed: number; // 0..100 integer
  originalSizeBytes: number;
  outputSizeBytes: number;
  savedBytes: number;
  savedPercent: number;
  filename: string;
}

export async function compressImageLocally(
  input: LocalImageInput,
  options: CompressImageOptions = {}
): Promise<CompressImageResult> {
  const decoded = await resolveImageSource(
    input,
    options.fileName || 'image.png',
    options.originalSizeBytes
  );

  try {
    const format: ExportImageFormat = options.format ?? 'image/webp';
    const fmtMeta = getFormatMeta(format);
    const initialQ = normalizeQualityFraction(options.quality, 0.72);
    const fillBg = !fmtMeta.supportsAlpha ? options.alphaFillColor || '#ffffff' : null;

    const maxW =
      options.maxWidth && options.maxWidth > 0
        ? Math.min(MAX_SAFE_DIMENSION_PX, options.maxWidth)
        : MAX_SAFE_DIMENSION_PX;
    const maxH =
      options.maxHeight && options.maxHeight > 0
        ? Math.min(MAX_SAFE_DIMENSION_PX, options.maxHeight)
        : MAX_SAFE_DIMENSION_PX;

    const scale = Math.min(
      1,
      maxW / decoded.width,
      maxH / decoded.height
    );
    let outW = Math.max(1, Math.round(decoded.width * scale));
    let outH = Math.max(1, Math.round(decoded.height * scale));

    let canvas = renderResampledToCanvas({
      source: decoded.drawable,
      srcW: decoded.width,
      srcH: decoded.height,
      dstW: outW,
      dstH: outH,
      fillBackground: fillBg,
    });

    let qualityUsed = initialQ;
    let blob = await canvasToBlob(canvas, format, qualityUsed);

    // Optional adaptive target-byte fitting using binary search over quality (and gentle scale if lossless/high)
    const targetBytes = options.targetMaxBytes;
    if (targetBytes && targetBytes > 0 && blob.size > targetBytes) {
      if (fmtMeta.supportsQuality) {
        let low = 0.12;
        let high = initialQ;
        let bestBlob = blob;
        let bestQ = qualityUsed;

        for (let iter = 0; iter < 6; iter++) {
          const mid = Math.round(((low + high) / 2) * 100) / 100;
          const candidate = await canvasToBlob(canvas, format, mid);
          if (candidate.size <= targetBytes) {
            bestBlob = candidate;
            bestQ = mid;
            low = mid + 0.02;
          } else {
            high = mid - 0.02;
            if (candidate.size < bestBlob.size) {
              bestBlob = candidate;
              bestQ = mid;
            }
          }
          if (low > high) break;
        }
        blob = bestBlob;
        qualityUsed = bestQ;
      }

      // If still above target bytes (e.g. PNG or very tight KB target), step dimensions down proportionally
      let shrinkPass = 0;
      while (blob.size > targetBytes && outW > 160 && outH > 160 && shrinkPass < 4) {
        shrinkPass++;
        const ratio = Math.max(0.55, Math.min(0.88, Math.sqrt(targetBytes / blob.size) * 0.96));
        outW = Math.max(64, Math.round(outW * ratio));
        outH = Math.max(64, Math.round(outH * ratio));
        canvas = renderResampledToCanvas({
          source: decoded.drawable,
          srcW: decoded.width,
          srcH: decoded.height,
          dstW: outW,
          dstH: outH,
          fillBackground: fillBg,
        });
        blob = await canvasToBlob(canvas, format, fmtMeta.supportsQuality ? Math.min(qualityUsed, 0.72) : 0.92);
      }
    }

    const origBytes = decoded.originalSizeBytes;
    const savedBytes = origBytes > 0 ? origBytes - blob.size : 0;
    const savedPercent = origBytes > 0 ? Math.round((1 - blob.size / origBytes) * 100) : 0;

    return {
      blob,
      width: outW,
      height: outH,
      mime: format,
      ext: fmtMeta.ext,
      qualityUsed: Math.round(qualityUsed * 100),
      originalSizeBytes: origBytes,
      outputSizeBytes: blob.size,
      savedBytes,
      savedPercent,
      filename: buildMeaningfulFilename(decoded.fileName, 'compressed', fmtMeta.ext),
    };
  } finally {
    decoded.cleanup();
  }
}

// ============================================================================
// 2. MODULAR IMAGE RESIZER ENGINE
// ============================================================================

export interface ResizeImageOptions {
  width?: number;
  height?: number;
  scalePercent?: number;
  lockAspect?: boolean;
  changedAxis?: 'w' | 'h';
  fitMode?: ResizeFitMode;
  format?: ExportImageFormat;
  quality?: number;
  alphaFillColor?: string;
  fileName?: string;
  originalSizeBytes?: number;
}

export interface ResizeImageResult {
  blob: Blob;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  mime: ExportImageFormat;
  ext: string;
  outputSizeBytes: number;
  filename: string;
}

export async function resizeImageLocally(
  input: LocalImageInput,
  options: ResizeImageOptions = {}
): Promise<ResizeImageResult> {
  const decoded = await resolveImageSource(
    input,
    options.fileName || 'image.png',
    options.originalSizeBytes
  );

  try {
    const format: ExportImageFormat = options.format ?? 'image/png';
    const fmtMeta = getFormatMeta(format);
    const quality = normalizeQualityFraction(options.quality, 0.92);
    const fillBg = !fmtMeta.supportsAlpha || options.fitMode === 'contain'
      ? options.alphaFillColor || (!fmtMeta.supportsAlpha ? '#ffffff' : null)
      : null;

    let outW = decoded.width;
    let outH = decoded.height;

    if (typeof options.scalePercent === 'number' && Number.isFinite(options.scalePercent)) {
      const pct = Math.max(1, Math.min(1000, options.scalePercent));
      outW = Math.max(1, Math.min(MAX_SAFE_DIMENSION_PX, Math.round((decoded.width * pct) / 100)));
      outH = Math.max(1, Math.min(MAX_SAFE_DIMENSION_PX, Math.round((decoded.height * pct) / 100)));
    } else {
      const dims = calculateResizeDimensions({
        origW: decoded.width,
        origH: decoded.height,
        targetW: options.width ?? decoded.width,
        targetH: options.height ?? decoded.height,
        lockAspect: options.lockAspect ?? true,
        changedAxis: options.changedAxis ?? 'w',
      });
      outW = dims.width;
      outH = dims.height;
    }

    const canvas = renderResampledToCanvas({
      source: decoded.drawable,
      srcW: decoded.width,
      srcH: decoded.height,
      dstW: outW,
      dstH: outH,
      fitMode: options.fitMode ?? 'stretch',
      fillBackground: fillBg,
    });

    const blob = await canvasToBlob(canvas, format, quality);

    return {
      blob,
      width: outW,
      height: outH,
      originalWidth: decoded.width,
      originalHeight: decoded.height,
      mime: format,
      ext: fmtMeta.ext,
      outputSizeBytes: blob.size,
      filename: buildMeaningfulFilename(decoded.fileName, `${outW}x${outH}`, fmtMeta.ext),
    };
  } finally {
    decoded.cleanup();
  }
}

// ============================================================================
// 3. MODULAR IMAGE FORMAT CONVERTER ENGINE (SINGLE + BATCH)
// ============================================================================

export interface ConvertFormatOptions {
  targetFormat: ExportImageFormat;
  quality?: number;
  alphaFillColor?: string;
  fileName?: string;
  originalSizeBytes?: number;
}

export interface ConvertFormatResult {
  blob: Blob;
  width: number;
  height: number;
  mime: ExportImageFormat;
  ext: string;
  preservedAlpha: boolean;
  outputSizeBytes: number;
  filename: string;
}

export async function convertImageFormatLocally(
  input: LocalImageInput,
  options: ConvertFormatOptions
): Promise<ConvertFormatResult> {
  const decoded = await resolveImageSource(
    input,
    options.fileName || 'image.png',
    options.originalSizeBytes
  );

  try {
    const fmtMeta = getFormatMeta(options.targetFormat);
    const quality = normalizeQualityFraction(options.quality, 0.9);
    const canvas = document.createElement('canvas');
    canvas.width = decoded.width;
    canvas.height = decoded.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('HTML5 Canvas 2D context is unavailable.');

    if (!fmtMeta.supportsAlpha) {
      ctx.fillStyle = options.alphaFillColor || '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(decoded.drawable, 0, 0, decoded.width, decoded.height);

    const blob = await canvasToBlob(canvas, fmtMeta.mime, quality);

    return {
      blob,
      width: decoded.width,
      height: decoded.height,
      mime: fmtMeta.mime,
      ext: fmtMeta.ext,
      preservedAlpha: fmtMeta.supportsAlpha,
      outputSizeBytes: blob.size,
      filename: buildMeaningfulFilename(decoded.fileName, 'converted', fmtMeta.ext),
    };
  } finally {
    decoded.cleanup();
  }
}

export interface BatchConvertEntry {
  file: File;
  ok: boolean;
  result?: ConvertFormatResult;
  error?: string;
}

export async function convertImageBatchLocally(
  files: File[],
  options: ConvertFormatOptions,
  onProgress?: (completed: number, total: number) => void
): Promise<BatchConvertEntry[]> {
  const results: BatchConvertEntry[] = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const converted = await convertImageFormatLocally(file, {
        ...options,
        fileName: file.name,
        originalSizeBytes: file.size,
      });
      results.push({ file, ok: true, result: converted });
    } catch (err) {
      results.push({
        file,
        ok: false,
        error: err instanceof Error ? err.message : 'Conversion failed.',
      });
    }
    onProgress?.(i + 1, files.length);
  }
  return results;
}

// ============================================================================
// 4. MODULAR PROGRESSIVE IMAGE UPSCALER ENGINE
// ============================================================================

export interface UpscaleImageOptions {
  factor?: number; // 1.5, 2, 3, 4
  crispnessPct?: number; // 0..80 unsharp mask strength
  format?: ExportImageFormat;
  quality?: number;
  alphaFillColor?: string;
  fileName?: string;
}

export async function upscaleImageLocally(
  input: LocalImageInput,
  options: UpscaleImageOptions = {}
): Promise<ResizeImageResult> {
  const decoded = await resolveImageSource(input, options.fileName || 'image.png');

  try {
    const factor = Math.max(1, Math.min(4, options.factor ?? 2));
    const rawW = Math.round(decoded.width * factor);
    const rawH = Math.round(decoded.height * factor);
    const clampRatio = Math.min(1, MAX_SAFE_DIMENSION_PX / Math.max(rawW, rawH));
    const outW = Math.max(1, Math.round(rawW * clampRatio));
    const outH = Math.max(1, Math.round(rawH * clampRatio));

    const format: ExportImageFormat = options.format ?? 'image/png';
    const fmtMeta = getFormatMeta(format);
    const fillBg = !fmtMeta.supportsAlpha ? options.alphaFillColor || '#ffffff' : null;

    const canvas = renderResampledToCanvas({
      source: decoded.drawable,
      srcW: decoded.width,
      srcH: decoded.height,
      dstW: outW,
      dstH: outH,
      fillBackground: fillBg,
    });

    const crispness = options.crispnessPct ?? 28;
    if (crispness > 0) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const imgData = ctx.getImageData(0, 0, outW, outH);
        applyUnsharpMaskPixels(imgData.data, outW, outH, crispness);
        ctx.putImageData(imgData, 0, 0);
      }
    }

    const blob = await canvasToBlob(canvas, format, normalizeQualityFraction(options.quality, 0.92));

    return {
      blob,
      width: outW,
      height: outH,
      originalWidth: decoded.width,
      originalHeight: decoded.height,
      mime: format,
      ext: fmtMeta.ext,
      outputSizeBytes: blob.size,
      filename: buildMeaningfulFilename(decoded.fileName, `${factor}x-upscaled`, fmtMeta.ext),
    };
  } finally {
    decoded.cleanup();
  }
}

// ============================================================================
// PIXEL FILTER HELPERS (Sharpening & Filter Math)
// ============================================================================

export function applyUnsharpMaskPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amountPct: number
): void {
  const amount = Math.min(2, Math.max(0, amountPct / 100));
  if (amount <= 0.01 || width < 3 || height < 3) return;

  const src = new Uint8ClampedArray(data);
  const w4 = width * 4;

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * w4;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x * 4;
      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const avgNeighbors =
          (src[idx - 4 + c] +
            src[idx + 4 + c] +
            src[idx - w4 + c] +
            src[idx + w4 + c]) *
          0.25;
        const sharpened = center + (center - avgNeighbors) * (amount * 1.45);
        data[idx + c] = Math.max(0, Math.min(255, Math.round(sharpened)));
      }
    }
  }
}
