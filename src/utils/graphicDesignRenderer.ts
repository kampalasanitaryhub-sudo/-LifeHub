import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import type {
  ColorHarmonyMode,
  DesignPage,
  ImageDesignElement,
  ShapeDesignElement,
  StickerDesignElement,
  StickerId,
  TextDesignElement,
} from '../types/graphicDesign';

export const DESIGN_FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans', value: '"Plus Jakarta Sans", sans-serif' },
  { label: 'DM Sans', value: '"DM Sans", sans-serif' },
  { label: 'Georgia Serif', value: 'Georgia, serif' },
  { label: 'Classic Editorial', value: '"Times New Roman", Georgia, serif' },
  { label: 'Impact Bold', value: 'Impact, "Arial Black", sans-serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
  { label: 'Trebuchet Modern', value: '"Trebuchet MS", sans-serif' },
] as const;

export const STICKER_CATALOG: Array<{ id: StickerId; label: string; category: string }> = [
  { id: 'prism', label: 'Hex Prism', category: 'Logo' },
  { id: 'compass', label: 'Compass Star', category: 'Logo' },
  { id: 'layers', label: 'Layered Stack', category: 'Logo' },
  { id: 'circle-arc', label: 'Studio Arc', category: 'Logo' },
  { id: 'crown', label: 'Luxury Crown', category: 'Luxury' },
  { id: 'sparkle', label: 'Sparkles', category: 'Celebration' },
  { id: 'confetti', label: 'Confetti Burst', category: 'Birthday' },
  { id: 'balloon', label: 'Party Balloons', category: 'Birthday' },
  { id: 'cake', label: 'Birthday Cake', category: 'Birthday' },
  { id: 'rings', label: 'Wedding Rings', category: 'Wedding' },
  { id: 'floral-corner', label: 'Floral Flourish', category: 'Floral' },
  { id: 'leaf-branch', label: 'Olive Branch', category: 'Floral' },
  { id: 'trophy', label: 'Award Trophy', category: 'Award' },
  { id: 'seal', label: 'Certificate Seal', category: 'Award' },
  { id: 'ribbon', label: 'Award Ribbon', category: 'Award' },
  { id: 'verified', label: 'Verified Badge', category: 'Business' },
  { id: 'starburst', label: 'Promo Starburst', category: 'Business' },
  { id: 'megaphone', label: 'Announcement', category: 'Social' },
  { id: 'play-badge', label: 'Play Button', category: 'YouTube' },
  { id: 'arrow-cta', label: 'Bold Arrow', category: 'Social' },
  { id: 'heart-badge', label: 'Heart Crest', category: 'Greeting' },
  { id: 'camera', label: 'Camera Lens', category: 'Social' },
  { id: 'graduation-cap', label: 'Graduation Cap', category: 'Education' },
];

const imageCache = new Map<string, HTMLImageElement>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  const cached = imageCache.get(src);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(cached);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawPolygonPath(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>
): void {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

function drawHeartPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const topCurveHeight = h * 0.3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + topCurveHeight);
  ctx.bezierCurveTo(x + w / 2, y, x, y, x, y + topCurveHeight);
  ctx.bezierCurveTo(x, y + (h + topCurveHeight) / 2, x + w / 2, y + h * 0.85, x + w / 2, y + h);
  ctx.bezierCurveTo(
    x + w / 2,
    y + h * 0.85,
    x + w,
    y + (h + topCurveHeight) / 2,
    x + w,
    y + topCurveHeight
  );
  ctx.bezierCurveTo(x + w, y, x + w / 2, y, x + w / 2, y + topCurveHeight);
  ctx.closePath();
}

function renderShapeToCanvas(ctx: CanvasRenderingContext2D, el: ShapeDesignElement): void {
  const { width: w, height: h, shapeKind, fill, strokeColor, strokeWidth, borderRadius } = el;
  const hasFill = Boolean(fill && fill !== 'transparent' && fill !== 'none');
  const hasStroke = Boolean(strokeColor && strokeWidth > 0 && strokeColor !== 'transparent');
  ctx.fillStyle = fill || '#3B82F6';
  ctx.strokeStyle = strokeColor || '#3B82F6';
  ctx.lineWidth = strokeWidth;

  switch (shapeKind) {
    case 'rect':
      if (hasFill) ctx.fillRect(0, 0, w, h);
      if (hasStroke) ctx.strokeRect(0, 0, w, h);
      break;
    case 'rounded-rect':
      traceRoundedRect(ctx, 0, 0, w, h, borderRadius || 24);
      if (hasFill) ctx.fill();
      if (hasStroke) ctx.stroke();
      break;
    case 'pill':
      traceRoundedRect(ctx, 0, 0, w, h, Math.min(w, h) / 2);
      if (hasFill) ctx.fill();
      if (hasStroke) ctx.stroke();
      break;
    case 'circle':
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      if (hasFill) ctx.fill();
      if (hasStroke) ctx.stroke();
      break;
    case 'line':
      ctx.beginPath();
      ctx.strokeStyle = fill && fill !== 'transparent' ? fill : strokeColor || '#3B82F6';
      ctx.lineWidth = Math.max(2, h);
      ctx.lineCap = 'round';
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      break;
    case 'triangle':
      drawPolygonPath(ctx, [
        [w / 2, 0],
        [w, h],
        [0, h],
      ]);
      if (hasFill) ctx.fill();
      if (hasStroke) ctx.stroke();
      break;
    case 'star':
      drawStarPath(ctx, w / 2, h / 2, 5, Math.min(w, h) * 0.48, Math.min(w, h) * 0.21);
      if (hasFill) ctx.fill();
      if (hasStroke) ctx.stroke();
      break;
    case 'heart':
      drawHeartPath(ctx, 0, 0, w, h);
      if (hasFill) ctx.fill();
      if (hasStroke) ctx.stroke();
      break;
    case 'frame':
      traceRoundedRect(ctx, 0, 0, w, h, borderRadius || 0);
      if (hasStroke) {
        ctx.stroke();
      } else {
        ctx.lineWidth = 4;
        ctx.strokeStyle = strokeColor || fill || '#3B82F6';
        ctx.stroke();
      }
      break;
    case 'double-frame': {
      const lw = Math.max(2, strokeWidth || 4);
      ctx.lineWidth = lw;
      ctx.strokeStyle = strokeColor || fill || '#B45309';
      traceRoundedRect(ctx, 0, 0, w, h, borderRadius || 0);
      ctx.stroke();
      const inset = Math.max(10, Math.min(w, h) * 0.03);
      ctx.lineWidth = Math.max(1.5, lw * 0.55);
      traceRoundedRect(ctx, inset, inset, w - inset * 2, h - inset * 2, Math.max(0, (borderRadius || 0) - 6));
      ctx.stroke();
      break;
    }
  }
}

function renderStickerToCanvas(ctx: CanvasRenderingContext2D, el: StickerDesignElement): void {
  const { width: w, height: h, stickerId, color, secondaryColor } = el;
  // Normalize 100x100 coordinate system so all stickers scale cleanly
  ctx.save();
  ctx.scale(w / 100, h / 100);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (stickerId) {
    case 'prism':
      drawPolygonPath(ctx, [
        [50, 8],
        [88, 29],
        [88, 71],
        [50, 92],
        [12, 71],
        [12, 29],
      ]);
      ctx.lineWidth = 7;
      ctx.stroke();
      drawPolygonPath(ctx, [
        [50, 28],
        [68, 63],
        [32, 63],
      ]);
      ctx.fillStyle = secondaryColor || color;
      ctx.fill();
      break;

    case 'compass':
      ctx.beginPath();
      ctx.arc(50, 50, 40, 0, Math.PI * 2);
      ctx.lineWidth = 7;
      ctx.stroke();
      drawPolygonPath(ctx, [
        [50, 18],
        [60, 50],
        [50, 82],
        [40, 50],
      ]);
      ctx.fill();
      ctx.fillStyle = secondaryColor || '#FFFFFF';
      ctx.beginPath();
      ctx.arc(50, 50, 6, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'layers':
      drawPolygonPath(ctx, [
        [50, 14],
        [88, 34],
        [50, 54],
        [12, 34],
      ]);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(12, 52);
      ctx.lineTo(50, 72);
      ctx.lineTo(88, 52);
      ctx.stroke();
      ctx.strokeStyle = secondaryColor || color;
      ctx.beginPath();
      ctx.moveTo(12, 70);
      ctx.lineTo(50, 90);
      ctx.lineTo(88, 70);
      ctx.stroke();
      break;

    case 'circle-arc':
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(50, 52, 36, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.stroke();
      ctx.fillStyle = secondaryColor || color;
      ctx.beginPath();
      ctx.arc(50, 56, 12, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'crown':
      drawPolygonPath(ctx, [
        [12, 76],
        [16, 32],
        [34, 54],
        [50, 22],
        [66, 54],
        [84, 32],
        [88, 76],
      ]);
      ctx.fill();
      ctx.fillStyle = secondaryColor || color;
      ctx.fillRect(14, 80, 72, 9);
      break;

    case 'sparkle':
      drawStarPath(ctx, 44, 48, 4, 34, 10);
      ctx.fill();
      ctx.fillStyle = secondaryColor || color;
      drawStarPath(ctx, 78, 24, 4, 15, 5);
      ctx.fill();
      drawStarPath(ctx, 76, 76, 4, 11, 3.5);
      ctx.fill();
      break;

    case 'confetti': {
      const bits: Array<[number, number, number, string]> = [
        [20, 24, 7, color],
        [50, 14, 6, secondaryColor],
        [80, 26, 7, color],
        [28, 60, 6, secondaryColor],
        [72, 58, 7, color],
        [48, 82, 6, secondaryColor],
      ];
      bits.forEach(([bx, by, br, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.lineWidth = 5;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(16, 44);
      ctx.lineTo(36, 38);
      ctx.moveTo(64, 40);
      ctx.lineTo(86, 48);
      ctx.moveTo(46, 38);
      ctx.lineTo(54, 58);
      ctx.stroke();
      break;
    }

    case 'balloon':
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(38, 36, 22, 28, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondaryColor;
      ctx.beginPath();
      ctx.ellipse(66, 42, 20, 25, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(38, 64);
      ctx.quadraticCurveTo(32, 80, 42, 94);
      ctx.moveTo(66, 67);
      ctx.quadraticCurveTo(72, 80, 60, 94);
      ctx.stroke();
      break;

    case 'cake':
      ctx.fillStyle = color;
      ctx.fillRect(16, 52, 68, 32);
      ctx.fillStyle = secondaryColor;
      ctx.fillRect(24, 34, 52, 18);
      ctx.fillRect(12, 84, 76, 6);
      // Candles
      ctx.fillStyle = color;
      ctx.fillRect(36, 18, 5, 16);
      ctx.fillRect(48, 15, 5, 19);
      ctx.fillRect(60, 18, 5, 16);
      ctx.fillStyle = '#F59E0B';
      [38.5, 50.5, 62.5].forEach((cx) => {
        ctx.beginPath();
        ctx.arc(cx, 12, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      break;

    case 'rings':
      ctx.lineWidth = 6;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(38, 54, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = secondaryColor || color;
      ctx.beginPath();
      ctx.arc(62, 54, 24, 0, Math.PI * 2);
      ctx.stroke();
      drawStarPath(ctx, 50, 22, 4, 10, 4);
      ctx.fillStyle = secondaryColor || color;
      ctx.fill();
      break;

    case 'floral-corner':
      ctx.lineWidth = 4;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(14, 86);
      ctx.quadraticCurveTo(18, 22, 86, 14);
      ctx.stroke();
      ctx.fillStyle = secondaryColor || color;
      [
        [34, 34],
        [52, 24],
        [24, 54],
      ].forEach(([lx, ly]) => {
        ctx.beginPath();
        ctx.ellipse(lx, ly, 10, 5, -0.7, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(24, 24, 10, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'leaf-branch':
      ctx.lineWidth = 4;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(16, 84);
      ctx.quadraticCurveTo(46, 54, 84, 16);
      ctx.stroke();
      ctx.fillStyle = secondaryColor || color;
      [
        [30, 68, -0.2],
        [44, 52, -0.3],
        [60, 36, -0.2],
        [38, 72, 1.1],
        [54, 58, 1.1],
        [68, 42, 1.1],
      ].forEach(([lx, ly, ang]) => {
        ctx.beginPath();
        ctx.ellipse(lx, ly, 11, 5, ang, 0, Math.PI * 2);
        ctx.fill();
      });
      break;

    case 'trophy':
      ctx.fillStyle = color;
      traceRoundedRect(ctx, 26, 14, 48, 40, 12);
      ctx.fill();
      ctx.fillRect(45, 54, 10, 18);
      ctx.fillStyle = secondaryColor || color;
      ctx.fillRect(30, 72, 40, 12);
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(22, 32, 11, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(78, 32, 11, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      break;

    case 'seal':
      drawStarPath(ctx, 50, 44, 12, 34, 27);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(50, 44, 21, 0, Math.PI * 2);
      ctx.fillStyle = secondaryColor || '#FFFFFF';
      ctx.fill();
      drawPolygonPath(ctx, [
        [38, 70],
        [30, 95],
        [42, 88],
        [50, 95],
        [50, 70],
      ]);
      ctx.fillStyle = color;
      ctx.fill();
      drawPolygonPath(ctx, [
        [62, 70],
        [70, 95],
        [58, 88],
        [50, 95],
        [50, 70],
      ]);
      ctx.fill();
      break;

    case 'ribbon':
      ctx.fillStyle = color;
      traceRoundedRect(ctx, 10, 26, 80, 34, 8);
      ctx.fill();
      drawPolygonPath(ctx, [
        [24, 60],
        [18, 90],
        [34, 78],
        [44, 90],
        [44, 60],
      ]);
      ctx.fillStyle = secondaryColor || color;
      ctx.fill();
      drawPolygonPath(ctx, [
        [76, 60],
        [82, 90],
        [66, 78],
        [56, 90],
        [56, 60],
      ]);
      ctx.fill();
      break;

    case 'verified':
      drawStarPath(ctx, 50, 50, 10, 44, 35);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = secondaryColor || '#FFFFFF';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(31, 51);
      ctx.lineTo(44, 64);
      ctx.lineTo(70, 37);
      ctx.stroke();
      break;

    case 'starburst':
      drawStarPath(ctx, 50, 50, 14, 46, 33);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(50, 50, 26, 0, Math.PI * 2);
      ctx.fillStyle = secondaryColor || color;
      ctx.fill();
      break;

    case 'megaphone':
      drawPolygonPath(ctx, [
        [18, 42],
        [78, 18],
        [78, 72],
        [18, 54],
      ]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = secondaryColor || color;
      ctx.fillRect(28, 54, 12, 26);
      break;

    case 'play-badge':
      traceRoundedRect(ctx, 8, 18, 84, 64, 18);
      ctx.fillStyle = color;
      ctx.fill();
      drawPolygonPath(ctx, [
        [41, 33],
        [68, 50],
        [41, 67],
      ]);
      ctx.fillStyle = secondaryColor || '#FFFFFF';
      ctx.fill();
      break;

    case 'arrow-cta':
      ctx.fillStyle = color;
      ctx.fillRect(10, 41, 52, 18);
      drawPolygonPath(ctx, [
        [56, 20],
        [92, 50],
        [56, 80],
      ]);
      ctx.fillStyle = secondaryColor || color;
      ctx.fill();
      break;

    case 'heart-badge':
      drawHeartPath(ctx, 10, 14, 80, 74);
      ctx.fillStyle = color;
      ctx.fill();
      drawHeartPath(ctx, 26, 28, 48, 44);
      ctx.fillStyle = secondaryColor || color;
      ctx.fill();
      break;

    case 'camera':
      traceRoundedRect(ctx, 10, 26, 80, 56, 12);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillRect(34, 16, 32, 12);
      ctx.beginPath();
      ctx.arc(50, 54, 17, 0, Math.PI * 2);
      ctx.fillStyle = secondaryColor || '#FFFFFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(50, 54, 9, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      break;

    case 'graduation-cap':
      drawPolygonPath(ctx, [
        [50, 18],
        [94, 38],
        [50, 58],
        [6, 38],
      ]);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = secondaryColor || color;
      ctx.fillRect(26, 52, 48, 22);
      ctx.strokeStyle = secondaryColor || color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(82, 42);
      ctx.lineTo(82, 74);
      ctx.stroke();
      break;
  }

  ctx.restore();
}

function layoutWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function renderTextToCanvas(ctx: CanvasRenderingContext2D, el: TextDesignElement): void {
  const fontStr = `${el.fontStyle || 'normal'} ${el.fontWeight || 700} ${el.fontSize}px ${el.fontFamily || '"Plus Jakarta Sans", sans-serif'}`;
  ctx.font = fontStr;
  ctx.textBaseline = 'top';
  ctx.textAlign = el.align || 'left';

  if (el.backgroundColor && el.backgroundColor !== 'transparent') {
    const pad = el.backgroundPadding ?? 16;
    ctx.save();
    ctx.fillStyle = el.backgroundColor;
    traceRoundedRect(ctx, -pad / 2, -pad / 2, el.width + pad, el.height + pad, el.borderRadius ?? 12);
    ctx.fill();
    ctx.restore();
  }

  const lines = layoutWrappedLines(ctx, el.text || '', Math.max(40, el.width));
  const lh = el.fontSize * (el.lineHeight || 1.2);
  const xPos = el.align === 'center' ? el.width / 2 : el.align === 'right' ? el.width : 0;

  if (el.shadowBlur && el.shadowBlur > 0) {
    ctx.shadowColor = el.shadowColor || 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = el.shadowBlur;
    ctx.shadowOffsetX = el.shadowOffsetX ?? 0;
    ctx.shadowOffsetY = el.shadowOffsetY ?? 4;
  }

  lines.forEach((line, idx) => {
    const yPos = idx * lh;
    if (el.strokeWidth && el.strokeWidth > 0 && el.strokeColor) {
      ctx.strokeStyle = el.strokeColor;
      ctx.lineWidth = el.strokeWidth;
      ctx.lineJoin = 'round';
      ctx.strokeText(line, xPos, yPos);
    }
    ctx.fillStyle = el.color || '#FFFFFF';
    ctx.fillText(line, xPos, yPos);
  });
}

function renderImageToCanvas(
  ctx: CanvasRenderingContext2D,
  el: ImageDesignElement,
  img: HTMLImageElement | null
): void {
  const { width: w, height: h, borderRadius, fit, strokeColor, strokeWidth } = el;
  ctx.save();
  traceRoundedRect(ctx, 0, 0, w, h, borderRadius || 0);
  ctx.clip();

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale =
      fit === 'contain'
        ? Math.min(w / img.naturalWidth, h / img.naturalHeight)
        : Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  if (strokeWidth && strokeWidth > 0 && strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    traceRoundedRect(ctx, 0, 0, w, h, borderRadius || 0);
    ctx.stroke();
  }
}

export function drawGuideOverlay(ctx: CanvasRenderingContext2D, page: DesignPage): void {
  const { width: w, height: h, guideMode } = page;
  if (!guideMode || guideMode === 'none') return;
  ctx.save();
  if (guideMode === 'youtube-safe') {
    const safeW = Math.round(w * (1546 / 2560));
    const safeH = Math.round(h * (423 / 1440));
    const sx = (w - safeW) / 2;
    const sy = (h - safeH) / 2;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.fillRect(0, 0, w, sy);
    ctx.fillRect(0, sy + safeH, w, h - (sy + safeH));
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 4;
    ctx.setLineDash([16, 10]);
    ctx.strokeRect(sx, sy, safeW, safeH);
    ctx.setLineDash([]);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MOBILE & DESKTOP SAFE AREA (1546 × 423)', w / 2, sy - 16);
  } else if (guideMode === 'print-bleed') {
    const bleed = Math.round(Math.min(w, h) * 0.05);
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(bleed, bleed, w - bleed * 2, h - bleed * 2);
    ctx.setLineDash([]);
    ctx.fillStyle = '#F43F5E';
    ctx.font = '700 18px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SAFE PRINT MARGIN', bleed + 8, bleed - 8);
  } else if (guideMode === 'folded-card') {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (guideMode === 'certificate-margin') {
    const m = Math.round(Math.min(w, h) * 0.04);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  }
  ctx.restore();
}

export async function renderDesignPageToCanvas(
  canvas: HTMLCanvasElement,
  page: DesignPage,
  options?: { scale?: number; includeGuides?: boolean }
): Promise<void> {
  const scale = options?.scale ?? 1;
  const targetW = Math.max(10, Math.round(page.width * scale));
  const targetH = Math.max(10, Math.round(page.height * scale));
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Preload images
  const imageSrcs = new Set<string>();
  if (page.background.mode === 'image' && page.background.imageSrc) {
    imageSrcs.add(page.background.imageSrc);
  }
  page.elements.forEach((el) => {
    if (el.type === 'image' && el.src && el.visible !== false) {
      imageSrcs.add(el.src);
    }
  });
  const loadedEntries = await Promise.all(
    Array.from(imageSrcs).map(async (src) => [src, await loadImage(src)] as const)
  );
  const loadedMap = new Map<string, HTMLImageElement | null>(loadedEntries);

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.save();
  ctx.scale(scale, scale);

  const w = page.width;
  const h = page.height;
  const bg = page.background;

  if (bg.mode === 'solid') {
    ctx.fillStyle = bg.solidColor || '#0F172A';
    ctx.fillRect(0, 0, w, h);
  } else if (bg.mode === 'gradient') {
    const rad = ((bg.gradientAngle ?? 135) * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const dist = Math.hypot(w, h) / 2;
    const x0 = cx - Math.cos(rad) * dist;
    const y0 = cy - Math.sin(rad) * dist;
    const x1 = cx + Math.cos(rad) * dist;
    const y1 = cy + Math.sin(rad) * dist;
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, bg.gradientStart || '#0F172A');
    if (bg.gradientMid) grad.addColorStop(0.5, bg.gradientMid);
    grad.addColorStop(1, bg.gradientEnd || '#1E3A8A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (bg.mode === 'image') {
    ctx.fillStyle = bg.solidColor || '#0F172A';
    ctx.fillRect(0, 0, w, h);
    const bgImg = bg.imageSrc ? loadedMap.get(bg.imageSrc) ?? null : null;
    if (bgImg && bgImg.naturalWidth > 0) {
      const imgScale = Math.max(w / bgImg.naturalWidth, h / bgImg.naturalHeight);
      const dw = bgImg.naturalWidth * imgScale;
      const dh = bgImg.naturalHeight * imgScale;
      ctx.drawImage(bgImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    const scrimAlpha = Math.max(0, Math.min(1, (bg.scrimOpacity ?? 45) / 100));
    if (scrimAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = scrimAlpha;
      ctx.fillStyle = bg.scrimColor || '#020617';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
  // If bg.mode === 'transparent', leave transparent!

  for (const el of page.elements) {
    if (el.visible === false) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity ?? 1));
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    ctx.translate(cx, cy);
    if (el.rotation) {
      ctx.rotate((el.rotation * Math.PI) / 180);
    }
    ctx.translate(-el.width / 2, -el.height / 2);

    if (el.type === 'shape') {
      renderShapeToCanvas(ctx, el);
    } else if (el.type === 'sticker') {
      renderStickerToCanvas(ctx, el);
    } else if (el.type === 'image') {
      renderImageToCanvas(ctx, el, loadedMap.get(el.src) ?? null);
    } else if (el.type === 'text') {
      renderTextToCanvas(ctx, el);
    }
    ctx.restore();
  }

  if (options?.includeGuides) {
    drawGuideOverlay(ctx, page);
  }

  ctx.restore();
}

export async function exportDesignPageToBlob(
  page: DesignPage,
  format: 'png' | 'jpeg' = 'png',
  quality = 0.92,
  scale = 1
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const exportPage: DesignPage =
    format === 'jpeg' && page.background.mode === 'transparent'
      ? { ...page, background: { ...page.background, mode: 'solid', solidColor: '#FFFFFF' } }
      : page;

  await renderDesignPageToCanvas(canvas, exportPage, { scale, includeGuides: false });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Canvas export returned empty blob'));
        else resolve(blob);
      },
      format === 'jpeg' ? 'image/jpeg' : 'image/png',
      quality
    );
  });
}

export async function renderCompactThumbnailDataUrl(page: DesignPage): Promise<string> {
  if (typeof document === 'undefined') return '';
  const maxDim = 360;
  const scale = Math.min(maxDim / page.width, maxDim / page.height, 1);
  const canvas = document.createElement('canvas');
  await renderDesignPageToCanvas(canvas, page, { scale, includeGuides: false });
  return canvas.toDataURL('image/jpeg', 0.72);
}

// =========================================================================
// SVG VECTOR SERIALIZER (Pure string builder — works cleanly in Browser & Node)
// =========================================================================

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function starPointsSvg(cx: number, cy: number, spikes: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  for (let i = 0; i < spikes; i++) {
    pts.push(`${(cx + Math.cos(rot) * outerR).toFixed(1)},${(cy + Math.sin(rot) * outerR).toFixed(1)}`);
    rot += step;
    pts.push(`${(cx + Math.cos(rot) * innerR).toFixed(1)},${(cy + Math.sin(rot) * innerR).toFixed(1)}`);
    rot += step;
  }
  return pts.join(' ');
}

function stickerToSvgGroup(el: StickerDesignElement): string {
  const c = escapeXml(el.color);
  const sc = escapeXml(el.secondaryColor || el.color);
  const sx = (el.width / 100).toFixed(3);
  const sy = (el.height / 100).toFixed(3);
  let inner = '';

  switch (el.stickerId) {
    case 'prism':
      inner = `<polygon points="50,8 88,29 88,71 50,92 12,71 12,29" fill="none" stroke="${c}" stroke-width="7" stroke-linejoin="round"/><polygon points="50,28 68,63 32,63" fill="${sc}"/>`;
      break;
    case 'compass':
      inner = `<circle cx="50" cy="50" r="40" fill="none" stroke="${c}" stroke-width="7"/><polygon points="50,18 60,50 50,82 40,50" fill="${c}"/><circle cx="50" cy="50" r="6" fill="${sc}"/>`;
      break;
    case 'layers':
      inner = `<polygon points="50,14 88,34 50,54 12,34" fill="${c}"/><polyline points="12,52 50,72 88,52" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><polyline points="12,70 50,90 88,70" fill="none" stroke="${sc}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'circle-arc':
      inner = `<path d="M 18 68 A 36 36 0 1 1 82 68" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/><circle cx="50" cy="56" r="12" fill="${sc}"/>`;
      break;
    case 'crown':
      inner = `<polygon points="12,76 16,32 34,54 50,22 66,54 84,32 88,76" fill="${c}"/><rect x="14" y="80" width="72" height="9" fill="${sc}"/>`;
      break;
    case 'sparkle':
      inner = `<polygon points="${starPointsSvg(44, 48, 4, 34, 10)}" fill="${c}"/><polygon points="${starPointsSvg(78, 24, 4, 15, 5)}" fill="${sc}"/>`;
      break;
    case 'verified':
      inner = `<polygon points="${starPointsSvg(50, 50, 10, 44, 35)}" fill="${c}"/><polyline points="31,51 44,64 70,37" fill="none" stroke="${sc}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'seal':
      inner = `<polygon points="${starPointsSvg(50, 44, 12, 34, 27)}" fill="${c}"/><circle cx="50" cy="44" r="21" fill="${sc}"/><polygon points="38,70 30,95 42,88 50,95 50,70" fill="${c}"/><polygon points="62,70 70,95 58,88 50,95 50,70" fill="${c}"/>`;
      break;
    case 'play-badge':
      inner = `<rect x="8" y="18" width="84" height="64" rx="18" fill="${c}"/><polygon points="41,33 68,50 41,67" fill="${sc}"/>`;
      break;
    default:
      inner = `<polygon points="${starPointsSvg(50, 50, 8, 42, 22)}" fill="${c}"/><circle cx="50" cy="50" r="16" fill="${sc}"/>`;
      break;
  }

  return `<g transform="scale(${sx}, ${sy})">${inner}</g>`;
}

function shapeToSvgElement(el: ShapeDesignElement): string {
  const fill = el.fill && el.fill !== 'transparent' ? escapeXml(el.fill) : 'none';
  const stroke =
    el.strokeColor && el.strokeWidth > 0 && el.strokeColor !== 'transparent'
      ? escapeXml(el.strokeColor)
      : 'none';
  const sw = el.strokeWidth || 0;
  const w = el.width;
  const h = el.height;

  switch (el.shapeKind) {
    case 'rect':
      return `<rect x="0" y="0" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'rounded-rect':
      return `<rect x="0" y="0" width="${w}" height="${h}" rx="${el.borderRadius || 24}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'pill':
      return `<rect x="0" y="0" width="${w}" height="${h}" rx="${Math.min(w, h) / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'circle':
      return `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'line':
      return `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="${escapeXml(el.fill || el.strokeColor)}" stroke-width="${Math.max(2, h)}" stroke-linecap="round"/>`;
    case 'triangle':
      return `<polygon points="${w / 2},0 ${w},${h} 0,${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'star':
      return `<polygon points="${starPointsSvg(w / 2, h / 2, 5, Math.min(w, h) * 0.48, Math.min(w, h) * 0.21)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'frame':
      return `<rect x="0" y="0" width="${w}" height="${h}" rx="${el.borderRadius || 0}" fill="none" stroke="${escapeXml(el.strokeColor || el.fill)}" stroke-width="${Math.max(2, sw || 4)}"/>`;
    case 'double-frame': {
      const inset = Math.max(10, Math.min(w, h) * 0.03);
      const col = escapeXml(el.strokeColor || el.fill);
      const outerSw = Math.max(2, sw || 4);
      return `<rect x="0" y="0" width="${w}" height="${h}" rx="${el.borderRadius || 0}" fill="none" stroke="${col}" stroke-width="${outerSw}"/><rect x="${inset}" y="${inset}" width="${w - inset * 2}" height="${h - inset * 2}" fill="none" stroke="${col}" stroke-width="${(outerSw * 0.55).toFixed(1)}"/>`;
    }
    case 'heart':
      return `<path d="M ${w / 2} ${h * 0.3} C ${w / 2} 0, 0 0, 0 ${h * 0.3} C 0 ${(h + h * 0.3) / 2}, ${w / 2} ${h * 0.85}, ${w / 2} ${h} C ${w / 2} ${h * 0.85}, ${w} ${(h + h * 0.3) / 2}, ${w} ${h * 0.3} C ${w} 0, ${w / 2} 0, ${w / 2} ${h * 0.3} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  }
}

export function exportDesignPageToSvg(page: DesignPage): string {
  const { width: w, height: h, background, elements } = page;
  const defs: string[] = [];
  let bgMarkup = '';

  if (background.mode === 'solid') {
    bgMarkup = `<rect x="0" y="0" width="${w}" height="${h}" fill="${escapeXml(background.solidColor || '#0F172A')}"/>`;
  } else if (background.mode === 'gradient') {
    const rad = ((background.gradientAngle ?? 135) * Math.PI) / 180;
    const x1 = (50 - Math.cos(rad) * 50).toFixed(1);
    const y1 = (50 - Math.sin(rad) * 50).toFixed(1);
    const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
    const y2 = (50 + Math.sin(rad) * 50).toFixed(1);
    defs.push(
      `<linearGradient id="bgGrad" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">` +
        `<stop offset="0%" stop-color="${escapeXml(background.gradientStart || '#0F172A')}"/>` +
        (background.gradientMid
          ? `<stop offset="50%" stop-color="${escapeXml(background.gradientMid)}"/>`
          : '') +
        `<stop offset="100%" stop-color="${escapeXml(background.gradientEnd || '#1E3A8A')}"/>` +
        `</linearGradient>`
    );
    bgMarkup = `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#bgGrad)"/>`;
  } else if (background.mode === 'image' && background.imageSrc) {
    bgMarkup =
      `<rect x="0" y="0" width="${w}" height="${h}" fill="${escapeXml(background.solidColor || '#0F172A')}"/>` +
      `<image href="${escapeXml(background.imageSrc)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
    const scrimAlpha = Math.max(0, Math.min(1, (background.scrimOpacity ?? 45) / 100));
    if (scrimAlpha > 0) {
      bgMarkup += `<rect x="0" y="0" width="${w}" height="${h}" fill="${escapeXml(background.scrimColor || '#020617')}" opacity="${scrimAlpha.toFixed(2)}"/>`;
    }
  }

  const elementMarkup = elements
    .filter((el) => el.visible !== false)
    .map((el) => {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const rot = el.rotation ? ` rotate(${el.rotation.toFixed(1)} ${el.width / 2} ${el.height / 2})` : '';
      const transform = `translate(${el.x.toFixed(1)}, ${el.y.toFixed(1)})${el.rotation ? ` rotate(${el.rotation.toFixed(1)} ${(el.width / 2).toFixed(1)} ${(el.height / 2).toFixed(1)})` : ''}`;
      void cx;
      void cy;
      void rot;
      const opacityAttr = (el.opacity ?? 1) < 1 ? ` opacity="${(el.opacity ?? 1).toFixed(2)}"` : '';

      let body = '';
      if (el.type === 'shape') {
        body = shapeToSvgElement(el);
      } else if (el.type === 'sticker') {
        body = stickerToSvgGroup(el);
      } else if (el.type === 'image' && el.src) {
        body = `<image href="${escapeXml(el.src)}" x="0" y="0" width="${el.width}" height="${el.height}" preserveAspectRatio="${el.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice'}"/>`;
      } else if (el.type === 'text') {
        const anchor = el.align === 'center' ? 'middle' : el.align === 'right' ? 'end' : 'start';
        const tx = el.align === 'center' ? el.width / 2 : el.align === 'right' ? el.width : 0;
        const lines = (el.text || '').split('\n');
        const lh = el.fontSize * (el.lineHeight || 1.2);
        const tspans = lines
          .map(
            (line, i) =>
              `<tspan x="${tx.toFixed(1)}" dy="${i === 0 ? el.fontSize : lh}">${escapeXml(line)}</tspan>`
          )
          .join('');
        const strokeAttr =
          el.strokeWidth && el.strokeWidth > 0 && el.strokeColor
            ? ` stroke="${escapeXml(el.strokeColor)}" stroke-width="${el.strokeWidth}" paint-order="stroke"`
            : '';
        body = `<text y="0" text-anchor="${anchor}" fill="${escapeXml(el.color)}" font-family="${escapeXml(el.fontFamily)}" font-size="${el.fontSize}" font-weight="${el.fontWeight}" font-style="${el.fontStyle}" letter-spacing="${el.letterSpacing || 0}"${strokeAttr}>${tspans}</text>`;
      }

      return `<g transform="${transform}"${opacityAttr}>${body}</g>`;
    })
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n  ${
    defs.length ? `<defs>${defs.join('')}</defs>\n  ` : ''
  }${bgMarkup}\n  ${elementMarkup}\n</svg>`;
}

// =========================================================================
// MULTI-PAGE PDF & ZIP EXPORTERS
// =========================================================================

export async function exportDesignPagesToPdfBytes(
  pages: DesignPage[],
  imageProvider?: (page: DesignPage, idx: number) => Promise<Uint8Array>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    let pngBytes: Uint8Array;
    if (imageProvider) {
      pngBytes = await imageProvider(page, i);
    } else {
      const blob = await exportDesignPageToBlob(page, 'png', 0.96, 1);
      pngBytes = new Uint8Array(await blob.arrayBuffer());
    }
    const embedded = await pdfDoc.embedPng(pngBytes);
    // Scale proportionally to clean print PDF points (e.g. 72 DPI or capped max 842pt)
    const ptScale = Math.min(1, 792 / Math.max(page.width, page.height));
    const pw = Math.max(72, Math.round(page.width * ptScale));
    const ph = Math.max(72, Math.round(page.height * ptScale));
    const pdfPage = pdfDoc.addPage([pw, ph]);
    pdfPage.drawImage(embedded, { x: 0, y: 0, width: pw, height: ph });
  }

  return pdfDoc.save();
}

export async function exportPagesToZipBlob(
  pages: DesignPage[],
  baseFilename: string,
  format: 'png' | 'jpeg' = 'png'
): Promise<Blob> {
  const zip = new JSZip();
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const blob = await exportDesignPageToBlob(page, format, 0.94, 1);
    const labelSlug = (page.label || `slide-${i + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    zip.file(`${baseFilename}-${i + 1}-${labelSlug}.${ext}`, blob);
  }
  return zip.generateAsync({ type: 'blob' });
}

// =========================================================================
// COLOR PALETTE MATH & HARMONY UTILITIES (Pure functions for UI & tests)
// =========================================================================

export function normalizeHex(input: string): string {
  const clean = input.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  if (/^[0-9A-F]{6}$/.test(clean)) {
    return `#${clean}`;
  }
  return '#2563EB';
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex);
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0').toUpperCase())
      .join('')
  );
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function contrastTextColor(hex: string): '#0F172A' | '#F8FAFC' {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#0F172A' : '#F8FAFC';
}

export function generateHarmonyPalette(
  baseHex: string,
  mode: ColorHarmonyMode,
  lockedIndices?: Set<number>,
  existingColors?: string[],
  swatchCount = 5
): string[] {
  const norm = normalizeHex(baseHex);
  const { r, g, b } = hexToRgb(norm);
  const { h, s, l } = rgbToHsl(r, g, b);
  const sat = Math.max(25, Math.min(92, s));
  const light = Math.max(22, Math.min(76, l));

  let generated: string[] = [];

  switch (mode) {
    case 'complementary':
      generated = [
        norm,
        hslToHex(h, Math.max(15, sat - 18), Math.min(88, light + 20)),
        hslToHex(h + 180, sat, light),
        hslToHex(h + 180, Math.max(20, sat - 15), Math.max(18, light - 18)),
        hslToHex(h, Math.max(12, sat - 35), 92),
      ];
      break;
    case 'analogous':
      generated = [
        hslToHex(h - 36, sat, light),
        hslToHex(h - 18, sat, Math.min(82, light + 8)),
        norm,
        hslToHex(h + 18, sat, Math.max(24, light - 6)),
        hslToHex(h + 36, sat, light),
      ];
      break;
    case 'triadic':
      generated = [
        norm,
        hslToHex(h + 120, sat, light),
        hslToHex(h + 240, sat, light),
        hslToHex(h + 120, Math.max(18, sat - 22), Math.min(86, light + 22)),
        hslToHex(h + 240, Math.max(18, sat - 20), Math.max(18, light - 20)),
      ];
      break;
    case 'split-complementary':
      generated = [
        norm,
        hslToHex(h + 150, sat, light),
        hslToHex(h + 210, sat, light),
        hslToHex(h, Math.max(16, sat - 24), Math.min(90, light + 24)),
        hslToHex(h + 180, 22, 16),
      ];
      break;
    case 'tetradic':
      generated = [
        norm,
        hslToHex(h + 90, sat, light),
        hslToHex(h + 180, sat, light),
        hslToHex(h + 270, sat, light),
        hslToHex(h, Math.max(12, sat - 32), Math.min(92, light + 26)),
      ];
      break;
    case 'monochromatic':
      generated = [
        hslToHex(h, Math.min(95, sat + 5), Math.max(14, light - 28)),
        hslToHex(h, sat, Math.max(24, light - 14)),
        norm,
        hslToHex(h, Math.max(18, sat - 12), Math.min(76, light + 16)),
        hslToHex(h, Math.max(12, sat - 24), Math.min(93, light + 32)),
      ];
      break;
    case 'random': {
      const seedH = Math.floor(Math.random() * 360);
      const step = 32 + Math.floor(Math.random() * 48);
      generated = Array.from({ length: swatchCount }, (_, idx) =>
        hslToHex(
          seedH + idx * step,
          45 + Math.floor(Math.random() * 42),
          26 + ((idx * 15) % 58)
        )
      );
      break;
    }
  }

  while (generated.length < swatchCount) {
    generated.push(hslToHex(h + generated.length * 42, sat, light));
  }
  generated = generated.slice(0, swatchCount);

  if (lockedIndices && existingColors) {
    return generated.map((col, idx) =>
      lockedIndices.has(idx) && existingColors[idx] ? normalizeHex(existingColors[idx]) : col
    );
  }
  return generated;
}

export function extractDominantColorsFromPixels(
  rgbaData: Uint8ClampedArray,
  count = 5
): string[] {
  const buckets = new Map<string, { rSum: number; gSum: number; bSum: number; count: number }>();
  const stride = Math.max(4, Math.floor(rgbaData.length / (4 * 3000)) * 4);

  for (let i = 0; i + 3 < rgbaData.length; i += stride) {
    const a = rgbaData[i + 3];
    if (a < 128) continue;
    const r = rgbaData[i];
    const g = rgbaData[i + 1];
    const b = rgbaData[i + 2];
    const qr = Math.floor(r / 32);
    const qg = Math.floor(g / 32);
    const qb = Math.floor(b / 32);
    const key = `${qr}_${qg}_${qb}`;
    const bucket = buckets.get(key) || { rSum: 0, gSum: 0, bSum: 0, count: 0 };
    bucket.rSum += r;
    bucket.gSum += g;
    bucket.bSum += b;
    bucket.count += 1;
    buckets.set(key, bucket);
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const picked: Array<{ r: number; g: number; b: number; hex: string }> = [];

  for (const bkt of sorted) {
    const r = Math.round(bkt.rSum / bkt.count);
    const g = Math.round(bkt.gSum / bkt.count);
    const b = Math.round(bkt.bSum / bkt.count);
    const hex = rgbToHex(r, g, b);
    const tooClose = picked.some(
      (p) => Math.hypot(p.r - r, p.g - g, p.b - b) < 42
    );
    if (!tooClose) {
      picked.push({ r, g, b, hex });
      if (picked.length >= count) break;
    }
  }

  for (const bkt of sorted) {
    if (picked.length >= count) break;
    const hex = rgbToHex(
      bkt.rSum / bkt.count,
      bkt.gSum / bkt.count,
      bkt.bSum / bkt.count
    );
    if (!picked.some((p) => p.hex === hex)) {
      picked.push({
        r: Math.round(bkt.rSum / bkt.count),
        g: Math.round(bkt.gSum / bkt.count),
        b: Math.round(bkt.bSum / bkt.count),
        hex,
      });
    }
  }

  return picked.map((p) => p.hex);
}
