import { jsPDF } from 'jspdf';
import { createWorker, OEM, PSM } from 'tesseract.js';

export interface NormalizedPoint {
  x: number; // 0..1 relative to image width
  y: number; // 0..1 relative to image height
}

/** Ordered clockwise: [topLeft, topRight, bottomRight, bottomLeft] */
export type QuadCorners = [
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
];

export type ScanFilterMode = 'original' | 'enhance' | 'grayscale' | 'bw';

export type PdfPageSizeOption = 'a4' | 'letter' | 'legal' | 'fit';
export type PdfOrientationOption = 'auto' | 'portrait' | 'landscape';

export interface OcrLanguageOption {
  code: string;
  label: string;
}

export const OCR_LANGUAGES: OcrLanguageOption[] = [
  { code: 'eng', label: 'English' },
  { code: 'fra', label: 'French (Français)' },
  { code: 'spa', label: 'Spanish (Español)' },
  { code: 'deu', label: 'German (Deutsch)' },
  { code: 'ita', label: 'Italian (Italiano)' },
  { code: 'por', label: 'Portuguese (Português)' },
  { code: 'swa', label: 'Swahili (Kiswahili)' },
  { code: 'ara', label: 'Arabic (العربية)' },
  { code: 'hin', label: 'Hindi (हिन्दी)' },
  { code: 'chi_sim', label: 'Chinese Simplified (简体中文)' },
  { code: 'jpn', label: 'Japanese (日本語)' },
  { code: 'kor', label: 'Korean (한국어)' },
  { code: 'tur', label: 'Turkish (Türkçe)' },
  { code: 'ind', label: 'Indonesian (Bahasa)' },
];

export const FULL_FRAME_CORNERS: QuadCorners = [
  { x: 0.03, y: 0.03 },
  { x: 0.97, y: 0.03 },
  { x: 0.97, y: 0.97 },
  { x: 0.03, y: 0.97 },
];

export const EXACT_FULL_CORNERS: QuadCorners = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export function cloneCorners(corners: QuadCorners): QuadCorners {
  return [
    { x: corners[0].x, y: corners[0].y },
    { x: corners[1].x, y: corners[1].y },
    { x: corners[2].x, y: corners[2].y },
    { x: corners[3].x, y: corners[3].y },
  ];
}

const MAX_SCAN_FILE_BYTES = 35 * 1024 * 1024;
const MAX_WORKING_DIMENSION = 2200;

export function validateScanImageFile(file: File): string | null {
  if (!file) return 'No file selected.';
  if (file.size === 0) return `"${file.name}" is empty (0 bytes).`;
  if (file.size > MAX_SCAN_FILE_BYTES) {
    return `"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Please keep individual scan images under 35 MB.`;
  }
  const lower = file.name.toLowerCase();
  const hasImageExt = /\.(jpe?g|png|webp|bmp|gif|avif)$/i.test(lower);
  if (!file.type.startsWith('image/') && !hasImageExt) {
    return `"${file.name}" is not a supported image file. Upload JPG, PNG, WebP, or BMP photos.`;
  }
  return null;
}

export async function loadBlobAsImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode this image in your browser.'));
      img.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error('The uploaded image has invalid dimensions.');
    }
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Normalizes an uploaded image or camera frame to a bounded high-res Blob (PNG/JPEG)
 * so mobile browsers do not exhaust Canvas memory on 48MP photos.
 */
export async function normalizeSourceBlob(
  blob: Blob
): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await loadBlobAsImage(blob);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const scale = Math.min(1, MAX_WORKING_DIMENSION / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  if (scale === 1 && (blob.type === 'image/jpeg' || blob.type === 'image/png')) {
    return { blob, width: targetW, height: targetH };
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const outBlob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
  return { blob: outBlob, width: targetW, height: targetH };
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/jpeg' | 'image/png',
  quality = 0.92
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode processed page image.'));
      },
      mimeType,
      mimeType === 'image/jpeg' ? quality : undefined
    );
  });
}

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function quadArea(q: QuadCorners): number {
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function isConvexQuad(q: QuadCorners): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const p0 = q[i];
    const p1 = q[(i + 1) % 4];
    const p2 = q[(i + 2) % 4];
    const dx1 = p1.x - p0.x;
    const dy1 = p1.y - p0.y;
    const dx2 = p2.x - p1.x;
    const dy2 = p2.y - p1.y;
    const cross = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(cross) < 1e-5) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

/**
 * Automatic document edge / corner detector using Sobel edge magnitude + radial boundary
 * scoring around the inner frame on a fast downscaled canvas.
 * Falls back gracefully to a safe full-frame crop if no distinct page boundary stands out.
 */
export async function detectDocumentCorners(blob: Blob): Promise<{
  corners: QuadCorners;
  detected: boolean;
}> {
  const img = await loadBlobAsImage(blob);
  const maxSide = 320;
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(48, Math.round(img.naturalWidth * scale));
  const h = Math.max(48, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { corners: cloneCorners(FULL_FRAME_CORNERS), detected: false };
  }
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  // Convert to blurred luminance to suppress fine text noise and emphasize page edges
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const idx = i * 4;
    gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  // 3x3 box blur pass (twice) so text inside the page smooths out while outer borders remain sharp
  const blurPass = (src: Float32Array): Float32Array => {
    const dst = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        dst[i] =
          (src[i - w - 1] +
            src[i - w] +
            src[i - w + 1] +
            src[i - 1] +
            src[i] +
            src[i + 1] +
            src[i + w - 1] +
            src[i + w] +
            src[i + w + 1]) /
          9;
      }
    }
    return dst;
  };
  const smooth = blurPass(blurPass(gray));

  // Sobel gradient magnitude
  const grad = new Float32Array(w * h);
  let maxGrad = 1;
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      const gx =
        -smooth[i - w - 1] +
        smooth[i - w + 1] -
        2 * smooth[i - 1] +
        2 * smooth[i + 1] -
        smooth[i + w - 1] +
        smooth[i + w + 1];
      const gy =
        -smooth[i - w - 1] -
        2 * smooth[i - w] -
        smooth[i - w + 1] +
        smooth[i + w - 1] +
        2 * smooth[i + w] +
        smooth[i + w + 1];
      const mag = Math.hypot(gx, gy);
      grad[i] = mag;
      if (mag > maxGrad) maxGrad = mag;
    }
  }

  // Collect strong edge points in the outer frame and find extremal projections in 4 corner directions:
  // TL minimizes (x + y), TR maximizes (x - y), BR maximizes (x + y), BL minimizes (x - y).
  const threshold = Math.max(24, maxGrad * 0.24);
  const centerX = w * 0.5;
  const centerY = h * 0.5;
  const minRadius = Math.min(w, h) * 0.18;

  let tl = { x: w * 0.04, y: h * 0.04, score: Infinity };
  let tr = { x: w * 0.96, y: h * 0.04, score: -Infinity };
  let br = { x: w * 0.96, y: h * 0.96, score: -Infinity };
  let bl = { x: w * 0.04, y: h * 0.96, score: Infinity };
  let edgeHits = 0;

  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) {
      const mag = grad[y * w + x];
      if (mag < threshold) continue;
      // Only consider perimeter candidates outside inner core to avoid text lines inside page
      const distNorm = Math.hypot(x - centerX, y - centerY);
      if (distNorm < minRadius) continue;

      edgeHits++;
      const sum = x + y;
      const diff = x - y;

      if (x < centerX && y < centerY && sum < tl.score) {
        tl = { x, y, score: sum };
      }
      if (x > centerX && y < centerY && diff > tr.score) {
        tr = { x, y, score: diff };
      }
      if (x > centerX && y > centerY && sum > br.score) {
        br = { x, y, score: sum };
      }
      if (x < centerX && y > centerY && diff < bl.score) {
        bl = { x, y, score: diff };
      }
    }
  }

  if (
    edgeHits < 25 ||
    !Number.isFinite(tl.score) ||
    !Number.isFinite(tr.score) ||
    !Number.isFinite(br.score) ||
    !Number.isFinite(bl.score)
  ) {
    return { corners: cloneCorners(FULL_FRAME_CORNERS), detected: false };
  }

  const candidate: QuadCorners = [
    { x: clamp01(tl.x / w), y: clamp01(tl.y / h) },
    { x: clamp01(tr.x / w), y: clamp01(tr.y / h) },
    { x: clamp01(br.x / w), y: clamp01(br.y / h) },
    { x: clamp01(bl.x / w), y: clamp01(bl.y / h) },
  ];

  const area = quadArea(candidate);
  if (!isConvexQuad(candidate) || area < 0.16 || area > 0.94) {
    return { corners: cloneCorners(FULL_FRAME_CORNERS), detected: false };
  }

  return { corners: candidate, detected: true };
}

/**
 * Solves an 8x8 linear system A * x = b using Gaussian elimination with partial pivoting
 * to compute the 2D projective homography matrix mapping target rect -> source quad.
 */
function computeHomography(
  src: [number, number][],
  dst: [number, number][]
): number[] | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const [sx, sy] = src[i];
    const [dx, dy] = dst[i];
    A.push([sx, sy, 1, 0, 0, 0, -dx * sx, -dx * sy]);
    b.push(dx);
    A.push([0, 0, 0, sx, sy, 1, -dy * sx, -dy * sy]);
    b.push(dy);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(A[r][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-10) return null;
    if (pivotRow !== col) {
      [A[col], A[pivotRow]] = [A[pivotRow], A[col]];
      [b[col], b[pivotRow]] = [b[pivotRow], b[col]];
    }

    const pivot = A[col][col];
    for (let c = col; c < n; c++) A[col][c] /= pivot;
    b[col] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      if (Math.abs(factor) < 1e-12) continue;
      for (let c = col; c < n; c++) {
        A[r][c] -= factor * A[col][c];
      }
      b[r] -= factor * b[col];
    }
  }

  return [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], 1];
}

function applyFilterToImageData(imageData: ImageData, filter: ScanFilterMode): void {
  if (filter === 'original') return;
  const d = imageData.data;
  const totalPixels = d.length / 4;

  if (filter === 'grayscale') {
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Crisp contrast curve for readability
      const boosted = Math.max(0, Math.min(255, (lum - 128) * 1.18 + 132));
      d[i] = boosted;
      d[i + 1] = boosted;
      d[i + 2] = boosted;
    }
    return;
  }

  if (filter === 'enhance') {
    // Sample white-point & dark-point percentiles for clean document white balance
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) {
      const lum = Math.min(255, Math.max(0, Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])));
      hist[lum]++;
    }
    let acc = 0;
    let blackPt = 10;
    let whitePt = 240;
    const lowTarget = totalPixels * 0.02;
    const highTarget = totalPixels * 0.92;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= lowTarget && blackPt === 10) blackPt = v;
      if (acc >= highTarget) {
        whitePt = Math.max(blackPt + 32, v);
        break;
      }
    }
    const span = Math.max(40, whitePt - blackPt);
    const scale = 255 / span;

    for (let i = 0; i < d.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const stretched = (d[i + c] - blackPt) * scale;
        // Mild gamma brightening for clean white paper
        const norm = Math.max(0, Math.min(1, stretched / 255));
        const curved = Math.pow(norm, 0.88) * 255;
        d[i + c] = Math.max(0, Math.min(255, Math.round(curved)));
      }
    }
    return;
  }

  if (filter === 'bw') {
    // Otsu threshold on grayscale luminance for crisp black-on-white scanned pages
    const hist = new Uint32Array(256);
    const lumArr = new Uint8Array(totalPixels);
    for (let p = 0; p < totalPixels; p++) {
      const i = p * 4;
      const lum = Math.min(255, Math.max(0, Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2])));
      lumArr[p] = lum;
      hist[lum]++;
    }

    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let threshold = 135;

    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = totalPixels - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const betweenVar = wB * wF * (mB - mF) * (mB - mF);
      if (betweenVar > maxVar) {
        maxVar = betweenVar;
        threshold = t;
      }
    }

    // Soft transition band around threshold prevents jagged pixelated text edges
    const low = threshold - 18;
    const high = threshold + 18;
    for (let p = 0; p < totalPixels; p++) {
      const lum = lumArr[p];
      let val: number;
      if (lum <= low) val = 18;
      else if (lum >= high) val = 255;
      else val = Math.round(((lum - low) / (high - low)) * 237 + 18);

      const i = p * 4;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
    }
  }
}

/**
 * Applies perspective crop (homography), clockwise rotation (0/90/180/270),
 * and document filter enhancement locally on Canvas.
 */
export async function renderProcessedScanPage(params: {
  sourceBlob: Blob;
  corners: QuadCorners;
  rotation: number; // multiples of 90
  filter: ScanFilterMode;
}): Promise<{ blob: Blob; thumbDataUrl: string; width: number; height: number }> {
  const img = await loadBlobAsImage(params.sourceBlob);
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) throw new Error('Canvas 2D context is unavailable.');
  srcCtx.drawImage(img, 0, 0, srcW, srcH);

  // Convert normalized corners to pixel coordinates
  const pxCorners: [number, number][] = [
    [clamp01(params.corners[0].x) * (srcW - 1), clamp01(params.corners[0].y) * (srcH - 1)],
    [clamp01(params.corners[1].x) * (srcW - 1), clamp01(params.corners[1].y) * (srcH - 1)],
    [clamp01(params.corners[2].x) * (srcW - 1), clamp01(params.corners[2].y) * (srcH - 1)],
    [clamp01(params.corners[3].x) * (srcW - 1), clamp01(params.corners[3].y) * (srcH - 1)],
  ];

  // Check if corners represent virtually the full frame (fast direct draw)
  const isNearFull =
    pxCorners[0][0] < 3 &&
    pxCorners[0][1] < 3 &&
    pxCorners[1][0] > srcW - 4 &&
    pxCorners[1][1] < 3 &&
    pxCorners[2][0] > srcW - 4 &&
    pxCorners[2][1] > srcH - 4 &&
    pxCorners[3][0] < 3 &&
    pxCorners[3][1] > srcH - 4;

  let warpedCanvas: HTMLCanvasElement;

  if (isNearFull) {
    warpedCanvas = srcCanvas;
  } else {
    const topW = Math.hypot(pxCorners[1][0] - pxCorners[0][0], pxCorners[1][1] - pxCorners[0][1]);
    const botW = Math.hypot(pxCorners[2][0] - pxCorners[3][0], pxCorners[2][1] - pxCorners[3][1]);
    const leftH = Math.hypot(pxCorners[3][0] - pxCorners[0][0], pxCorners[3][1] - pxCorners[0][1]);
    const rightH = Math.hypot(pxCorners[2][0] - pxCorners[1][0], pxCorners[2][1] - pxCorners[1][1]);

    const rawOutW = Math.max(32, Math.round(Math.max(topW, botW)));
    const rawOutH = Math.max(32, Math.round(Math.max(leftH, rightH)));
    const capScale = Math.min(1, MAX_WORKING_DIMENSION / Math.max(rawOutW, rawOutH));
    const outW = Math.max(32, Math.round(rawOutW * capScale));
    const outH = Math.max(32, Math.round(rawOutH * capScale));

    const H = computeHomography(
      [
        [0, 0],
        [outW - 1, 0],
        [outW - 1, outH - 1],
        [0, outH - 1],
      ],
      pxCorners
    );

    warpedCanvas = document.createElement('canvas');
    warpedCanvas.width = outW;
    warpedCanvas.height = outH;
    const wCtx = warpedCanvas.getContext('2d', { willReadFrequently: true });
    if (!wCtx) throw new Error('Canvas 2D context is unavailable.');

    if (!H) {
      wCtx.drawImage(srcCanvas, 0, 0, outW, outH);
    } else {
      const srcImg = srcCtx.getImageData(0, 0, srcW, srcH);
      const srcData = srcImg.data;
      const dstImg = wCtx.createImageData(outW, outH);
      const dstData = dstImg.data;
      const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = H;

      for (let y = 0; y < outH; y++) {
        for (let x = 0; x < outW; x++) {
          const denom = h6 * x + h7 * y + h8;
          if (Math.abs(denom) < 1e-8) continue;
          const sx = (h0 * x + h1 * y + h2) / denom;
          const sy = (h3 * x + h4 * y + h5) / denom;

          const x0 = Math.max(0, Math.min(srcW - 1, Math.floor(sx)));
          const y0 = Math.max(0, Math.min(srcH - 1, Math.floor(sy)));
          const x1 = Math.min(srcW - 1, x0 + 1);
          const y1 = Math.min(srcH - 1, y0 + 1);
          const fx = Math.max(0, Math.min(1, sx - x0));
          const fy = Math.max(0, Math.min(1, sy - y0));

          const i00 = (y0 * srcW + x0) * 4;
          const i10 = (y0 * srcW + x1) * 4;
          const i01 = (y1 * srcW + x0) * 4;
          const i11 = (y1 * srcW + x1) * 4;

          const w00 = (1 - fx) * (1 - fy);
          const w10 = fx * (1 - fy);
          const w01 = (1 - fx) * fy;
          const w11 = fx * fy;

          const di = (y * outW + x) * 4;
          dstData[di] = Math.round(
            srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11
          );
          dstData[di + 1] = Math.round(
            srcData[i00 + 1] * w00 +
              srcData[i10 + 1] * w10 +
              srcData[i01 + 1] * w01 +
              srcData[i11 + 1] * w11
          );
          dstData[di + 2] = Math.round(
            srcData[i00 + 2] * w00 +
              srcData[i10 + 2] * w10 +
              srcData[i01 + 2] * w01 +
              srcData[i11 + 2] * w11
          );
          dstData[di + 3] = 255;
        }
      }
      wCtx.putImageData(dstImg, 0, 0);
    }
  }

  // Apply rotation in 90-degree increments
  const normRot = (((Math.round(params.rotation / 90) * 90) % 360) + 360) % 360;
  let finalCanvas = warpedCanvas;

  if (normRot !== 0) {
    const swap = normRot === 90 || normRot === 270;
    const rotW = swap ? warpedCanvas.height : warpedCanvas.width;
    const rotH = swap ? warpedCanvas.width : warpedCanvas.height;
    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = rotW;
    rotCanvas.height = rotH;
    const rCtx = rotCanvas.getContext('2d', { willReadFrequently: true });
    if (!rCtx) throw new Error('Canvas 2D context is unavailable.');
    rCtx.translate(rotW / 2, rotH / 2);
    rCtx.rotate((normRot * Math.PI) / 180);
    rCtx.drawImage(warpedCanvas, -warpedCanvas.width / 2, -warpedCanvas.height / 2);
    finalCanvas = rotCanvas;
  }

  // Apply enhancement filter
  if (params.filter !== 'original') {
    const fCtx = finalCanvas.getContext('2d', { willReadFrequently: true });
    if (fCtx) {
      const imgData = fCtx.getImageData(0, 0, finalCanvas.width, finalCanvas.height);
      applyFilterToImageData(imgData, params.filter);
      fCtx.putImageData(imgData, 0, 0);
    }
  }

  // Build crisp thumbnail for strips & saved scans
  const thumbMax = 260;
  const thumbScale = Math.min(1, thumbMax / Math.max(finalCanvas.width, finalCanvas.height));
  const tCanvas = document.createElement('canvas');
  tCanvas.width = Math.max(1, Math.round(finalCanvas.width * thumbScale));
  tCanvas.height = Math.max(1, Math.round(finalCanvas.height * thumbScale));
  const tCtx = tCanvas.getContext('2d');
  let thumbDataUrl = '';
  if (tCtx) {
    tCtx.drawImage(finalCanvas, 0, 0, tCanvas.width, tCanvas.height);
    thumbDataUrl = tCanvas.toDataURL('image/jpeg', 0.72);
  }

  const outBlob = await canvasToBlob(finalCanvas, 'image/jpeg', 0.93);
  return {
    blob: outBlob,
    thumbDataUrl,
    width: finalCanvas.width,
    height: finalCanvas.height,
  };
}

/**
 * Prepares a high-contrast preprocessed canvas specifically for Tesseract OCR accuracy.
 */
async function buildOcrInputCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const img = await loadBlobAsImage(blob);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  // Upscale small images slightly for sharper character recognition while capping huge ones
  const minEdge = Math.min(w, h);
  const maxEdge = Math.max(w, h);
  let scale = 1;
  if (minEdge < 900) scale = Math.min(1.6, 1100 / Math.max(1, minEdge));
  if (maxEdge * scale > 2400) scale = 2400 / maxEdge;

  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context is unavailable for OCR.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Subtle grayscale + contrast lift improves printed-text OCR accuracy without destroying thin strokes
  const imgData = ctx.getImageData(0, 0, targetW, targetH);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const lifted = Math.max(0, Math.min(255, (lum - 128) * 1.15 + 132));
    d[i] = lifted;
    d[i + 1] = lifted;
    d[i + 2] = lifted;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export interface OcrPageSection {
  pageNumber: number;
  text: string;
  confidence: number;
  paragraphs: string[];
}

export interface OcrExtractionOutput {
  fullText: string;
  sections: OcrPageSection[];
  averageConfidence: number;
  wordCount: number;
}

export async function runLocalOcrOnPages(params: {
  pages: Array<{ pageNumber: number; blob: Blob }>;
  language: string;
  onProgress?: (info: { percent: number; statusLabel: string }) => void;
}): Promise<OcrExtractionOutput> {
  const { pages, language, onProgress } = params;
  if (pages.length === 0) {
    throw new Error('Add or scan at least one document page before extracting text.');
  }

  onProgress?.({ percent: 4, statusLabel: 'Initializing local OCR engine…' });

  let activePageIdx = 0;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

  try {
    worker = await createWorker(language || 'eng', OEM.LSTM_ONLY, {
      logger: (msg) => {
        if (!onProgress) return;
        const pageSlice = 90 / pages.length;
        const base = 8 + activePageIdx * pageSlice;
        if (msg.status === 'recognizing text') {
          const pct = Math.min(98, Math.round(base + msg.progress * pageSlice));
          onProgress({
            percent: pct,
            statusLabel: `Reading page ${activePageIdx + 1} of ${pages.length}…`,
          });
        } else if (msg.status === 'loading language traineddata') {
          onProgress({
            percent: Math.min(20, Math.round(4 + msg.progress * 14)),
            statusLabel: 'Loading OCR language pack (cached locally once downloaded)…',
          });
        }
      },
      errorHandler: (err) => {
        console.warn('[Document Scanner OCR Worker]', err);
      },
    });

    await worker.setParameters({
      tessedit_pageseg_mode: PSM.AUTO,
      preserve_interword_spaces: '1',
    });

    const sections: OcrPageSection[] = [];
    let confidenceSum = 0;

    for (let i = 0; i < pages.length; i++) {
      activePageIdx = i;
      onProgress?.({
        percent: Math.round(8 + (i / pages.length) * 88),
        statusLabel: `Preparing page ${i + 1} of ${pages.length}…`,
      });

      const canvas = await buildOcrInputCanvas(pages[i].blob);
      const res = await worker.recognize(canvas, { rotateAuto: true });

      const cleaned = (res.data.text || '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      const paragraphs = cleaned
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0);

      const conf = Number.isFinite(res.data.confidence) ? Math.round(res.data.confidence) : 0;
      confidenceSum += conf;

      sections.push({
        pageNumber: pages[i].pageNumber,
        text: cleaned,
        confidence: conf,
        paragraphs,
      });
    }

    const nonEmptySections = sections.filter((s) => s.text.trim().length > 0);
    if (nonEmptySections.length === 0) {
      throw new Error(
        'No readable printed text could be recognised. Try cropping closer to the text, rotating upright, applying "B&W Scan" or "Enhance", or selecting the matching OCR language.'
      );
    }

    const fullText =
      sections.length === 1
        ? sections[0].text
        : sections
            .map((s) => `--- Page ${s.pageNumber} ---\n${s.text || '(No text recognised on this page)'}`)
            .join('\n\n');

    const wordCount = fullText
      .split(/\s+/)
      .map((w) => w.trim())
      .filter(Boolean).length;

    onProgress?.({ percent: 100, statusLabel: 'Text extraction complete' });

    return {
      fullText,
      sections,
      averageConfidence: Math.round(confidenceSum / sections.length),
      wordCount,
    };
  } catch (err) {
    if (err instanceof Error && err.message.includes('No readable printed text')) {
      throw err;
    }
    const raw = err instanceof Error ? err.message : String(err || '');
    if (raw.toLowerCase().includes('fetch') || raw.toLowerCase().includes('network')) {
      throw new Error(
        'Could not download the OCR language pack while offline. Connect briefly once to cache the selected language on your device, then retry.'
      );
    }
    throw new Error(
      raw || 'OCR text extraction failed on this image. Try cropping tighter or switching to a clearer scan filter.'
    );
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // ignore termination errors
      }
    }
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image data.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Generates a cleanly formatted multi-page PDF locally using jsPDF.
 */
export async function generatePdfFromScannedPages(params: {
  pages: Array<{ blob: Blob; width: number; height: number }>;
  pageSize: PdfPageSizeOption;
  orientation: PdfOrientationOption;
  marginPt: number;
  quality: 'high' | 'balanced';
  includeOcrAppendix?: boolean;
  ocrText?: string;
  documentTitle?: string;
  onProgress?: (percent: number) => void;
}): Promise<{ blob: Blob; pageCount: number }> {
  const {
    pages,
    pageSize,
    orientation,
    marginPt,
    quality,
    includeOcrAppendix,
    ocrText,
    documentTitle,
    onProgress,
  } = params;

  if (pages.length === 0) {
    throw new Error('Scan or upload at least one page before creating a PDF.');
  }

  const getPageBox = (imgW: number, imgH: number): { w: number; h: number; orient: 'p' | 'l' } => {
    const isLandscapeImg = imgW > imgH * 1.05;
    const orient: 'p' | 'l' =
      orientation === 'landscape'
        ? 'l'
        : orientation === 'portrait'
        ? 'p'
        : isLandscapeImg
        ? 'l'
        : 'p';

    if (pageSize === 'fit') {
      // 72pt per inch scaling capped nicely around standard print sizes
      const maxPt = 900;
      const scale = Math.min(1, maxPt / Math.max(imgW, imgH));
      const pw = Math.max(120, Math.round(imgW * scale));
      const ph = Math.max(120, Math.round(imgH * scale));
      return { w: pw, h: ph, orient: pw > ph ? 'l' : 'p' };
    }

    const base: [number, number] =
      pageSize === 'letter'
        ? [612, 792]
        : pageSize === 'legal'
        ? [612, 1008]
        : [595.28, 841.89]; // A4

    return orient === 'l'
      ? { w: base[1], h: base[0], orient: 'l' }
      : { w: base[0], h: base[1], orient: 'p' };
  };

  const firstBox = getPageBox(pages[0].width, pages[0].height);
  const pdf = new jsPDF({
    orientation: firstBox.orient,
    unit: 'pt',
    format: pageSize === 'fit' ? [firstBox.w, firstBox.h] : pageSize,
    compress: true,
  });

  if (documentTitle) {
    pdf.setProperties({ title: documentTitle.slice(0, 120), creator: 'LifeHub Document Scanner' });
  }

  for (let i = 0; i < pages.length; i++) {
    onProgress?.(Math.round(((i + 0.3) / pages.length) * 88));
    const page = pages[i];
    const box = getPageBox(page.width, page.height);

    if (i > 0) {
      pdf.addPage(pageSize === 'fit' ? [box.w, box.h] : pageSize, box.orient);
    }

    // Re-encode at requested JPEG quality for consistent fast PDF embedding
    const img = await loadBlobAsImage(page.blob);
    const maxPdfEdge = quality === 'high' ? 2200 : 1550;
    const scale = Math.min(1, maxPdfEdge / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const jpegDataUrl = canvas.toDataURL('image/jpeg', quality === 'high' ? 0.92 : 0.78);

    const safeMargin = pageSize === 'fit' ? Math.min(marginPt, 12) : marginPt;
    const availW = Math.max(40, box.w - safeMargin * 2);
    const availH = Math.max(40, box.h - safeMargin * 2);
    const fitScale = Math.min(availW / canvas.width, availH / canvas.height);
    const drawW = canvas.width * fitScale;
    const drawH = canvas.height * fitScale;
    const x = (box.w - drawW) / 2;
    const y = (box.h - drawH) / 2;

    pdf.addImage(jpegDataUrl, 'JPEG', x, y, drawW, drawH, undefined, quality === 'high' ? 'MEDIUM' : 'FAST');
  }

  let totalPages = pages.length;

  // Optional clean OCR text appendix page(s)
  if (includeOcrAppendix && ocrText && ocrText.trim()) {
    const appendixFormat = pageSize === 'fit' ? 'a4' : pageSize;
    pdf.addPage(appendixFormat, 'p');
    totalPages++;

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 48;
    let cursorY = 56;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`${documentTitle || 'Scanned Document'} — Extracted Text`, margin, cursorY);
    cursorY += 22;

    pdf.setDrawColor(203, 213, 225);
    pdf.line(margin, cursorY, pageW - margin, cursorY);
    cursorY += 18;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10.5);
    pdf.setTextColor(30, 41, 59);

    const lines = pdf.splitTextToSize(ocrText.trim(), pageW - margin * 2) as string[];
    for (const line of lines) {
      if (cursorY > pageH - 48) {
        pdf.addPage(appendixFormat, 'p');
        totalPages++;
        cursorY = 52;
      }
      pdf.text(line, margin, cursorY);
      cursorY += 15;
    }
  }

  onProgress?.(98);
  const pdfBlob = pdf.output('blob');
  onProgress?.(100);
  return { blob: pdfBlob, pageCount: totalPages };
}

/**
 * Exports a single scanned page cleanly as JPG or PNG preserving resolution.
 */
export async function exportPageAsImageBlob(
  blob: Blob,
  format: 'jpeg' | 'png'
): Promise<{ blob: Blob; extension: 'jpg' | 'png' }> {
  const img = await loadBlobAsImage(blob);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  if (format === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const out = await canvasToBlob(
    canvas,
    format === 'png' ? 'image/png' : 'image/jpeg',
    format === 'png' ? 1 : 0.95
  );
  return { blob: out, extension: format === 'png' ? 'png' : 'jpg' };
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export { blobToDataUrl };
