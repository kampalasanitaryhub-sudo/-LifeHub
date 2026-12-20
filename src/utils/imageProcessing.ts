// Pure browser-local image processing utilities for LifeHub Image & Photo Tools.
// All transformations operate on local HTML5 Canvas / ImageData with zero external uploads.

export {
  MAX_IMAGE_FILE_BYTES,
  MAX_SAFE_DIMENSION_PX,
  BASE_EXPORT_FORMATS,
  getFormatMeta,
  formatFileSize,
  buildMeaningfulFilename,
  validateImageFile,
  loadImageFromFile,
  loadImageFromUrl,
  normalizeQualityFraction,
  encodeCanvasToBmpBlob,
  canvasToBlob,
  detectSupportedExportFormats,
  triggerBlobDownload,
  calculateResizeDimensions,
  computeCanvasPlacement,
  renderResampledToCanvas,
  compressImageLocally,
  resizeImageLocally,
  convertImageFormatLocally,
  convertImageBatchLocally,
  upscaleImageLocally,
  applyUnsharpMaskPixels,
  type ExportImageFormat,
  type ResizeFitMode,
  type FormatOption,
  type LocalImageInput,
  type CompressImageOptions,
  type CompressImageResult,
  type ResizeImageOptions,
  type ResizeImageResult,
  type ConvertFormatOptions,
  type ConvertFormatResult,
  type BatchConvertEntry,
  type UpscaleImageOptions,
} from './imageEngine';

// 13 attractive filter presets + Original
export interface ImageFilterPreset {
  id: string;
  name: string;
  brightness: number; // % (100 = neutral)
  contrast: number;   // %
  saturate: number;   // %
  grayscale: number;  // %
  sepia: number;      // %
  hueRotate: number;  // deg
  warmth: number;     // -100 to +100
  fade: number;       // 0 to 40 (lifts black point)
}

export const IMAGE_FILTER_PRESETS: ImageFilterPreset[] = [
  { id: 'original', name: 'Original', brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0, hueRotate: 0, warmth: 0, fade: 0 },
  { id: 'bw', name: 'Black and white', brightness: 104, contrast: 122, saturate: 0, grayscale: 100, sepia: 0, hueRotate: 0, warmth: 0, fade: 0 },
  { id: 'vintage', name: 'Vintage', brightness: 103, contrast: 92, saturate: 78, grayscale: 0, sepia: 38, hueRotate: -6, warmth: 16, fade: 14 },
  { id: 'warm', name: 'Warm', brightness: 105, contrast: 104, saturate: 118, grayscale: 0, sepia: 14, hueRotate: 0, warmth: 28, fade: 0 },
  { id: 'cool', name: 'Cool', brightness: 102, contrast: 106, saturate: 96, grayscale: 0, sepia: 0, hueRotate: 8, warmth: -28, fade: 0 },
  { id: 'cinematic', name: 'Cinematic', brightness: 96, contrast: 126, saturate: 88, grayscale: 0, sepia: 12, hueRotate: -8, warmth: -8, fade: 8 },
  { id: 'retro', name: 'Retro', brightness: 106, contrast: 95, saturate: 125, grayscale: 0, sepia: 28, hueRotate: -12, warmth: 20, fade: 16 },
  { id: 'sepia', name: 'Sepia', brightness: 100, contrast: 104, saturate: 85, grayscale: 0, sepia: 88, hueRotate: 0, warmth: 15, fade: 6 },
  { id: 'bright', name: 'Bright', brightness: 120, contrast: 108, saturate: 112, grayscale: 0, sepia: 0, hueRotate: 0, warmth: 4, fade: 0 },
  { id: 'dramatic', name: 'Dramatic', brightness: 92, contrast: 142, saturate: 90, grayscale: 15, sepia: 0, hueRotate: 0, warmth: -6, fade: 0 },
  { id: 'soft', name: 'Soft', brightness: 108, contrast: 88, saturate: 94, grayscale: 0, sepia: 8, hueRotate: 0, warmth: 6, fade: 14 },
  { id: 'natural', name: 'Natural', brightness: 103, contrast: 106, saturate: 108, grayscale: 0, sepia: 0, hueRotate: 0, warmth: 6, fade: 0 },
  { id: 'luxury', name: 'Luxury', brightness: 98, contrast: 120, saturate: 86, grayscale: 0, sepia: 22, hueRotate: 0, warmth: 14, fade: 4 },
  { id: 'aesthetic', name: 'Aesthetic', brightness: 106, contrast: 94, saturate: 110, grayscale: 0, sepia: 16, hueRotate: 6, warmth: 8, fade: 18 },
];

export function interpolateFilterPreset(
  preset: ImageFilterPreset,
  intensityPct: number
): ImageFilterPreset {
  const t = Math.min(1, Math.max(0, intensityPct / 100));
  const lerp = (a: number, b: number) => Math.round((a + (b - a) * t) * 10) / 10;
  return {
    id: preset.id,
    name: preset.name,
    brightness: lerp(100, preset.brightness),
    contrast: lerp(100, preset.contrast),
    saturate: lerp(100, preset.saturate),
    grayscale: lerp(0, preset.grayscale),
    sepia: lerp(0, preset.sepia),
    hueRotate: lerp(0, preset.hueRotate),
    warmth: lerp(0, preset.warmth),
    fade: lerp(0, preset.fade),
  };
}

export function buildCssFilterString(opts: {
  brightness?: number;
  contrast?: number;
  saturate?: number;
  grayscale?: number;
  sepia?: number;
  hueRotate?: number;
  blurPx?: number;
}): string {
  const b = opts.brightness ?? 100;
  const c = opts.contrast ?? 100;
  const s = opts.saturate ?? 100;
  const g = opts.grayscale ?? 0;
  const sp = opts.sepia ?? 0;
  const hr = opts.hueRotate ?? 0;
  const bl = opts.blurPx ?? 0;
  return `brightness(${b}%) contrast(${c}%) saturate(${s}%) grayscale(${g}%) sepia(${sp}%) hue-rotate(${hr}deg) blur(${bl}px)`;
}

// Pixel-level warmth & film fade adjustment (works cleanly in all browsers and tests)
export function applyWarmthAndFadeToPixels(
  data: Uint8ClampedArray,
  warmth: number,
  fade: number
): void {
  if (warmth === 0 && fade === 0) return;
  const warmShift = (warmth / 100) * 32;
  const fadeLift = (fade / 100) * 60;
  const fadeCompress = 1 - fadeLift / 255;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (warmth !== 0) {
      r += warmShift;
      g += warmShift * 0.25;
      b -= warmShift;
    }
    if (fade > 0) {
      r = r * fadeCompress + fadeLift;
      g = g * fadeCompress + fadeLift;
      b = b * fadeCompress + fadeLift * 1.05;
    }

    data[i] = Math.max(0, Math.min(255, Math.round(r)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
}

// (Unsharp-mask convolution helper re-exported from ./imageEngine)

// Compute real histogram auto-levels & recommended enhancement parameters
export function analyzeAutoEnhanceParams(data: Uint8ClampedArray): {
  brightnessPct: number;
  contrastPct: number;
  saturatePct: number;
  sharpnessPct: number;
  warmth: number;
  meanLuminance: number;
  dynamicRange: number;
} {
  const hist = new Uint32Array(256);
  let totalPixels = 0;
  let sumLum = 0;
  let sumSat = 0;
  let sumRedMinusBlue = 0;

  // Sample every 2nd pixel for instant performance even on 4K photos
  for (let i = 0; i < data.length; i += 8) {
    if (data[i + 3] < 20) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
    hist[lum]++;
    totalPixels++;
    sumLum += lum;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    sumSat += maxC > 0 ? (maxC - minC) / maxC : 0;
    sumRedMinusBlue += r - b;
  }

  if (totalPixels === 0) {
    return {
      brightnessPct: 100,
      contrastPct: 100,
      saturatePct: 100,
      sharpnessPct: 20,
      warmth: 0,
      meanLuminance: 128,
      dynamicRange: 255,
    };
  }

  const p2Count = Math.floor(totalPixels * 0.02);
  const p98Count = Math.floor(totalPixels * 0.98);
  let cum = 0;
  let p2 = 0;
  let p98 = 255;
  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (cum >= p2Count && p2 === 0 && i > 0) p2 = i;
    if (cum >= p98Count) {
      p98 = i;
      break;
    }
  }

  const meanLum = sumLum / totalPixels;
  const meanSat = sumSat / totalPixels;
  const dynamicRange = Math.max(30, p98 - p2);

  // Target gentle well-exposed balance without clipping highlights
  const brightnessPct = Math.round(Math.min(128, Math.max(88, 100 + (128 - meanLum) * 0.25)));
  const contrastPct = Math.round(Math.min(138, Math.max(102, 100 + (225 - dynamicRange) * 0.22)));
  const saturatePct = Math.round(Math.min(132, Math.max(102, 100 + (0.42 - meanSat) * 50)));
  const avgRB = sumRedMinusBlue / totalPixels;
  const warmth = Math.round(Math.min(14, Math.max(-14, -avgRB * 0.12)));

  return {
    brightnessPct,
    contrastPct,
    saturatePct,
    sharpnessPct: 32,
    warmth,
    meanLuminance: Math.round(meanLum),
    dynamicRange,
  };
}

// Local Background Removal (Corner/Seed BFS Flood-Fill + Global Color Match + Edge Feather)
export interface BgRemoveOptions {
  mode: 'flood-edges' | 'global-color';
  targetColor: { r: number; g: number; b: number };
  tolerance: number; // 5 to 120
  feather: number;   // 0 to 30
  seedPoints?: Array<{ x: number; y: number }>;
}

export function removeBackgroundPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options: BgRemoveOptions
): { removedCount: number } {
  const total = width * height;
  if (total === 0) return { removedCount: 0 };

  const tol = Math.max(4, options.tolerance);
  const featherSpan = Math.max(0, options.feather);
  const maxDist = tol * 1.75;
  const softDist = maxDist + featherSpan * 1.8;

  const colorDist = (idx4: number, ref: { r: number; g: number; b: number }) => {
    const dr = data[idx4] - ref.r;
    const dg = data[idx4 + 1] - ref.g;
    const db = data[idx4 + 2] - ref.b;
    // Weighted perceptual distance
    return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) * 1.73;
  };

  let removedCount = 0;

  if (options.mode === 'global-color') {
    for (let p = 0; p < total; p++) {
      const idx4 = p * 4;
      if (data[idx4 + 3] === 0) continue;
      const d = colorDist(idx4, options.targetColor);
      if (d <= maxDist) {
        data[idx4 + 3] = 0;
        removedCount++;
      } else if (featherSpan > 0 && d <= softDist) {
        const factor = (d - maxDist) / (softDist - maxDist);
        data[idx4 + 3] = Math.round(data[idx4 + 3] * factor);
      }
    }
    return { removedCount };
  }

  // BFS Flood-Fill from corners + explicit seedPoints
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const seeds: Array<{ x: number; y: number; ref: { r: number; g: number; b: number } }> = [];
  if (options.seedPoints && options.seedPoints.length > 0) {
    for (const sp of options.seedPoints) {
      const sx = Math.max(0, Math.min(width - 1, Math.round(sp.x)));
      const sy = Math.max(0, Math.min(height - 1, Math.round(sp.y)));
      const idx4 = (sy * width + sx) * 4;
      seeds.push({
        x: sx,
        y: sy,
        ref: { r: data[idx4], g: data[idx4 + 1], b: data[idx4 + 2] },
      });
    }
  } else {
    const corners = [
      { x: 0, y: 0 },
      { x: width - 1, y: 0 },
      { x: 0, y: height - 1 },
      { x: width - 1, y: height - 1 },
      { x: Math.floor(width / 2), y: 0 },
    ];
    for (const c of corners) {
      const idx4 = (c.y * width + c.x) * 4;
      const ref = { r: data[idx4], g: data[idx4 + 1], b: data[idx4 + 2] };
      if (colorDist(idx4, options.targetColor) <= maxDist * 1.45) {
        seeds.push({ x: c.x, y: c.y, ref: options.targetColor });
      } else {
        seeds.push({ x: c.x, y: c.y, ref });
      }
    }
  }

  const seedRefs = new Map<number, { r: number; g: number; b: number }>();

  for (const s of seeds) {
    const p = s.y * width + s.x;
    if (!visited[p]) {
      visited[p] = 1;
      queue[tail++] = p;
      seedRefs.set(p, s.ref);
    }
  }

  while (head < tail) {
    const curr = queue[head++];
    const currIdx4 = curr * 4;
    const ref = seedRefs.get(curr) ?? options.targetColor;
    const d = colorDist(currIdx4, ref);

    if (d <= maxDist) {
      if (data[currIdx4 + 3] > 0) {
        data[currIdx4 + 3] = 0;
        removedCount++;
      }
      const x = curr % width;
      const y = (curr - x) / width;

      const neighbors = [
        x > 0 ? curr - 1 : -1,
        x < width - 1 ? curr + 1 : -1,
        y > 0 ? curr - width : -1,
        y < height - 1 ? curr + width : -1,
      ];

      for (const nb of neighbors) {
        if (nb >= 0 && !visited[nb]) {
          visited[nb] = 1;
          seedRefs.set(nb, ref);
          queue[tail++] = nb;
        }
      }
    } else if (featherSpan > 0 && d <= softDist) {
      const factor = (d - maxDist) / (softDist - maxDist);
      data[currIdx4 + 3] = Math.round(data[currIdx4 + 3] * factor);
    }
  }

  return { removedCount };
}

export function sampleAverageBorderColor(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { r: number; g: number; b: number } {
  if (width <= 0 || height <= 0) return { r: 255, g: 255, b: 255 };
  const sampleCoords = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [0, Math.floor(height / 2)],
    [width - 1, Math.floor(height / 2)],
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const [x, y] of sampleCoords) {
    const idx = (y * width + x) * 4;
    rSum += data[idx];
    gSum += data[idx + 1];
    bSum += data[idx + 2];
  }
  const n = sampleCoords.length;
  return {
    r: Math.round(rSum / n),
    g: Math.round(gSum / n),
    b: Math.round(bSum / n),
  };
}

export function hasAlphaTransparency(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 245) return true;
  }
  return false;
}

export function applyGrayscaleMaskToImageData(
  subjectData: Uint8ClampedArray,
  maskData: Uint8ClampedArray
): void {
  const len = Math.min(subjectData.length, maskData.length);
  for (let i = 0; i < len; i += 4) {
    const lum = Math.round(
      0.299 * maskData[i] + 0.587 * maskData[i + 1] + 0.114 * maskData[i + 2]
    );
    subjectData[i + 3] = Math.max(0, Math.min(255, lum));
  }
}

// Smooth separable alpha-only edge feathering along cutout boundaries (preserves crisp interior RGB & hair strands)
export function featherAlphaEdges(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  featherPx: number
): void {
  const radius = Math.min(24, Math.max(0, Math.round(featherPx)));
  if (radius <= 0 || width < 3 || height < 3) return;

  const total = width * height;
  const origAlpha = new Uint8ClampedArray(total);
  for (let p = 0; p < total; p++) {
    origAlpha[p] = data[p * 4 + 3];
  }

  const horiz = new Float32Array(total);
  const vert = new Float32Array(total);

  // Horizontal sliding window average
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      const xStart = Math.max(0, x - radius);
      const xEnd = Math.min(width - 1, x + radius);
      for (let kx = xStart; kx <= xEnd; kx++) {
        sum += origAlpha[row + kx];
        count++;
      }
      horiz[row + x] = sum / count;
    }
  }

  // Vertical sliding window average
  for (let y = 0; y < height; y++) {
    const yStart = Math.max(0, y - radius);
    const yEnd = Math.min(height - 1, y + radius);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let ky = yStart; ky <= yEnd; ky++) {
        sum += horiz[ky * width + x];
        count++;
      }
      vert[row + x] = sum / count;
    }
  }

  // Apply smoothed alpha only along edge/semi-transparent boundary regions so solid subject cores stay crisp
  for (let p = 0; p < total; p++) {
    const a0 = origAlpha[p];
    const blurred = vert[p];
    if (a0 === 255 && blurred > 250) continue;
    if (a0 === 0 && blurred < 5) continue;
    data[p * 4 + 3] = Math.max(0, Math.min(255, Math.round(blurred)));
  }
}

export const MEDIAPIPE_SELFIE_SEGMENTATION_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation';

// Combine returned mask (alpha matte or opaque grayscale matte) onto the original photo
export function combineMaskOrAlphaWithOriginal(
  subjectData: Uint8ClampedArray,
  returnedData: Uint8ClampedArray
): void {
  const len = Math.min(subjectData.length, returnedData.length);
  if (hasAlphaTransparency(returnedData)) {
    for (let i = 3; i < len; i += 4) {
      subjectData[i] = returnedData[i];
    }
  } else {
    applyGrayscaleMaskToImageData(subjectData, returnedData);
  }
}

interface MediaPipeSegmentationResults {
  segmentationMask: CanvasImageSource;
  image: CanvasImageSource;
}

interface MediaPipeSelfieSegmentationInstance {
  setOptions: (options: { modelSelection?: number; selfieMode?: boolean }) => void;
  onResults: (listener: (results: MediaPipeSegmentationResults) => void) => void;
  initialize?: () => Promise<void>;
  send: (input: { image: CanvasImageSource }) => Promise<void>;
}

interface WindowWithMediaPipe extends Window {
  SelfieSegmentation?: new (config: {
    locateFile: (file: string) => string;
  }) => MediaPipeSelfieSegmentationInstance;
}

let cachedSegmenterPromise: Promise<MediaPipeSelfieSegmentationInstance> | null = null;
let activeResultsListener: ((results: MediaPipeSegmentationResults) => void) | null = null;

function loadMediaPipeScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('MediaPipe requires a browser environment.'));
  }
  const win = window as WindowWithMediaPipe;
  if (win.SelfieSegmentation) return Promise.resolve();

  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-mediapipe-selfie-seg="true"]'
  );
  if (existing) {
    return new Promise((resolve, reject) => {
      if (win.SelfieSegmentation) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load MediaPipe script from cdn.jsdelivr.net.')),
        { once: true }
      );
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${MEDIAPIPE_SELFIE_SEGMENTATION_CDN}/selfie_segmentation.js`;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.mediapipeSelfieSeg = 'true';
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error('Failed to load MediaPipe Selfie Segmentation from cdn.jsdelivr.net.'));
    };
    document.head.appendChild(script);
  });
}

async function getMediaPipeSelfieSegmenter(): Promise<MediaPipeSelfieSegmentationInstance> {
  if (!cachedSegmenterPromise) {
    cachedSegmenterPromise = (async () => {
      await loadMediaPipeScript();
      const win = window as WindowWithMediaPipe;
      const Ctor = win.SelfieSegmentation;
      if (!Ctor) {
        throw new Error('MediaPipe SelfieSegmentation constructor was not found after loading.');
      }
      const instance = new Ctor({
        locateFile: (file: string) => `${MEDIAPIPE_SELFIE_SEGMENTATION_CDN}/${file}`,
      });
      // modelSelection: 1 -> landscape / full-person 256x256 segmentation model
      instance.setOptions({ modelSelection: 1, selfieMode: false });
      instance.onResults((results) => {
        activeResultsListener?.(results);
      });
      if (typeof instance.initialize === 'function') {
        await instance.initialize();
      }
      return instance;
    })().catch((err) => {
      cachedSegmenterPromise = null;
      throw err;
    });
  }
  return cachedSegmenterPromise;
}

export async function segmentBackgroundWithMediaPipe(
  originalImage: HTMLImageElement,
  signal?: AbortSignal
): Promise<HTMLCanvasElement> {
  if (signal?.aborted) {
    throw new DOMException('AI segmentation cancelled.', 'AbortError');
  }

  const segmenter = await getMediaPipeSelfieSegmenter();
  if (signal?.aborted) {
    throw new DOMException('AI segmentation cancelled.', 'AbortError');
  }

  // Feed MediaPipe a fast <= 512px canvas so large mobile photos (e.g. 1472x3264) never freeze
  const origW = originalImage.naturalWidth;
  const origH = originalImage.naturalHeight;
  const maxFeedDim = 512;
  const feedScale = Math.max(origW, origH) > maxFeedDim ? maxFeedDim / Math.max(origW, origH) : 1;
  const feedW = Math.max(1, Math.round(origW * feedScale));
  const feedH = Math.max(1, Math.round(origH * feedScale));

  const feedCanvas = document.createElement('canvas');
  feedCanvas.width = feedW;
  feedCanvas.height = feedH;
  const feedCtx = feedCanvas.getContext('2d');
  if (!feedCtx) throw new Error('Canvas 2D context is unavailable.');
  feedCtx.drawImage(originalImage, 0, 0, feedW, feedH);

  const segMaskSource = await new Promise<CanvasImageSource>((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      activeResultsListener = null;
      reject(new DOMException('AI segmentation cancelled.', 'AbortError'));
    };

    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      activeResultsListener = null;
      signal?.removeEventListener('abort', onAbort);
      reject(new Error('MediaPipe segmentation timed out.'));
    }, 30000);

    signal?.addEventListener('abort', onAbort, { once: true });

    activeResultsListener = (results) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      activeResultsListener = null;
      resolve(results.segmentationMask);
    };

    segmenter.send({ image: feedCanvas }).catch((err) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      activeResultsListener = null;
      reject(err instanceof Error ? err : new Error('MediaPipe segmentation failed.'));
    });
  });

  if (signal?.aborted) {
    throw new DOMException('AI segmentation cancelled.', 'AbortError');
  }

  // Probe small mask at feed size to check if alpha channel carries confidence or opaque grayscale luminance
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = feedW;
  probeCanvas.height = feedH;
  const probeCtx = probeCanvas.getContext('2d');
  if (!probeCtx) throw new Error('Canvas 2D context is unavailable.');
  probeCtx.drawImage(segMaskSource, 0, 0, feedW, feedH);
  const probeData = probeCtx.getImageData(0, 0, feedW, feedH).data;
  const maskUsesAlpha = hasAlphaTransparency(probeData);

  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = origW;
  resultCanvas.height = origH;
  const rCtx = resultCanvas.getContext('2d');
  if (!rCtx) throw new Error('Canvas 2D context is unavailable.');
  rCtx.imageSmoothingEnabled = true;
  rCtx.imageSmoothingQuality = 'high';

  if (maskUsesAlpha) {
    // Fast GPU-composited mask application onto full-res original photo
    rCtx.clearRect(0, 0, origW, origH);
    rCtx.drawImage(segMaskSource, 0, 0, origW, origH);
    rCtx.globalCompositeOperation = 'source-in';
    rCtx.drawImage(originalImage, 0, 0, origW, origH);
    rCtx.globalCompositeOperation = 'source-over';
  } else {
    const maskFullCanvas = document.createElement('canvas');
    maskFullCanvas.width = origW;
    maskFullCanvas.height = origH;
    const mCtx = maskFullCanvas.getContext('2d');
    if (!mCtx) throw new Error('Canvas 2D context is unavailable.');
    mCtx.imageSmoothingEnabled = true;
    mCtx.imageSmoothingQuality = 'high';
    mCtx.drawImage(segMaskSource, 0, 0, origW, origH);

    rCtx.drawImage(originalImage, 0, 0, origW, origH);
    const subjectImgData = rCtx.getImageData(0, 0, origW, origH);
    const maskImgData = mCtx.getImageData(0, 0, origW, origH);
    combineMaskOrAlphaWithOriginal(subjectImgData.data, maskImgData.data);
    rCtx.putImageData(subjectImgData, 0, 0);
  }

  return resultCanvas;
}

// Passport photo international presets (300 DPI standard dimensions)
export interface PassportPreset {
  id: string;
  country: string;
  label: string;
  widthPx: number;
  heightPx: number;
  physicalLabel: string;
}

export const PASSPORT_PRESETS: PassportPreset[] = [
  { id: 'us', country: 'United States / India', label: '2 × 2 in (US / India)', widthPx: 600, heightPx: 600, physicalLabel: '51 × 51 mm (2 × 2 in)' },
  { id: 'uk-eu', country: 'UK / EU / Schengen / AU', label: '35 × 45 mm (UK / EU)', widthPx: 413, heightPx: 531, physicalLabel: '35 × 45 mm' },
  { id: 'canada', country: 'Canada', label: '50 × 70 mm (Canada)', widthPx: 591, heightPx: 827, physicalLabel: '50 × 70 mm' },
  { id: 'china', country: 'China', label: '33 × 48 mm (China)', widthPx: 390, heightPx: 567, physicalLabel: '33 × 48 mm' },
  { id: 'japan', country: 'Japan', label: '35 × 45 mm (Japan)', widthPx: 413, heightPx: 531, physicalLabel: '35 × 45 mm' },
  { id: 'kenya-ea', country: 'East Africa / Passport', label: '35 × 45 mm (35×45)', widthPx: 413, heightPx: 531, physicalLabel: '35 × 45 mm' },
];

export interface PrintSheetPreset {
  id: string;
  label: string;
  widthPx: number; // at 300 DPI
  heightPx: number;
}

export const PASSPORT_SHEET_PRESETS: PrintSheetPreset[] = [
  { id: 'single', label: 'Single Digital Photo', widthPx: 0, heightPx: 0 },
  { id: '4x6', label: '4 × 6 in Sheet (10 × 15 cm)', widthPx: 1800, heightPx: 1200 },
  { id: '5x7', label: '5 × 7 in Sheet', widthPx: 2100, heightPx: 1500 },
  { id: 'a4', label: 'A4 Printable Sheet', widthPx: 2480, heightPx: 3508 },
];

export function computePrintSheetGrid(
  sheetWidth: number,
  sheetHeight: number,
  photoWidth: number,
  photoHeight: number,
  gapPx: number = 36,
  marginPx: number = 60
): Array<{ x: number; y: number }> {
  const usableW = Math.max(photoWidth, sheetWidth - marginPx * 2);
  const usableH = Math.max(photoHeight, sheetHeight - marginPx * 2);
  const cols = Math.max(1, Math.floor((usableW + gapPx) / (photoWidth + gapPx)));
  const rows = Math.max(1, Math.floor((usableH + gapPx) / (photoHeight + gapPx)));

  const totalGridW = cols * photoWidth + (cols - 1) * gapPx;
  const totalGridH = rows * photoHeight + (rows - 1) * gapPx;
  const startX = Math.max(0, Math.round((sheetWidth - totalGridW) / 2));
  const startY = Math.max(0, Math.round((sheetHeight - totalGridH) / 2));

  const coords: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      coords.push({
        x: startX + c * (photoWidth + gapPx),
        y: startY + r * (photoHeight + gapPx),
      });
    }
  }
  return coords;
}
