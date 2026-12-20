import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import {
  BUNDLED_WALLPAPER_ASSETS,
  WALLPAPER_CATALOG,
  type CollagePhotoConfig,
  type CouplePhotoConfig,
  type Depth3DConfig,
  type GalleryWallpaperItem,
  type ImageLayer,
  type PatternConfig,
  type PhotoFilterId,
  type ShapeLayer,
  type StickerLayer,
  type TextLayer,
  type WallpaperDesign,
} from '../tools/wallpaperCatalog';

const imageCache = new Map<string, HTMLImageElement>();

export function loadImageCached(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing && existing.complete && existing.naturalWidth > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to load wallpaper image asset.'));
    img.src = src;
  });
}

function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawStarPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawHeartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.4, cy + s * 0.1, cx - s * 1.2, cy - s * 0.95, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 1.2, cy - s * 0.95, cx + s * 1.4, cy + s * 0.1, cx, cy + s * 0.85);
  ctx.closePath();
}

export function renderProceduralArtwork(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  item: GalleryWallpaperItem
): void {
  const [c0, c1, c2] = item.palette;
  const minDim = Math.min(w, h);
  const rand = seededNoise(item.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 1337));

  // Base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, w * 0.8, h);
  baseGrad.addColorStop(0, c0);
  baseGrad.addColorStop(0.55, c1);
  baseGrad.addColorStop(1, c2);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  switch (item.motif) {
    case 'alpine-layers':
    case 'forest-mist': {
      // Sun or moon halo
      const orb = ctx.createRadialGradient(w * 0.5, h * 0.28, 0, w * 0.5, h * 0.28, minDim * 0.45);
      orb.addColorStop(0, `${c2}aa`);
      orb.addColorStop(1, `${c2}00`);
      ctx.fillStyle = orb;
      ctx.fillRect(0, 0, w, h);

      const layers = 5;
      for (let i = 0; i < layers; i++) {
        const baseY = h * (0.45 + i * 0.11);
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, baseY);
        const steps = 10;
        for (let s = 1; s <= steps; s++) {
          const px = (s / steps) * w;
          const py = baseY + (rand() - 0.5) * h * 0.14;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = i === layers - 1 ? c0 : `rgba(2, 6, 23, ${0.18 + i * 0.16})`;
        ctx.fill();
      }
      break;
    }

    case 'sunlit-ocean':
    case 'minimal-horizon': {
      const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.46, minDim * 0.35);
      sunGrad.addColorStop(0, '#ffffffcc');
      sunGrad.addColorStop(0.3, `${c2}aa`);
      sunGrad.addColorStop(1, `${c2}00`);
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = `${c0}cc`;
      ctx.fillRect(0, h * 0.56, w, h * 0.44);
      ctx.strokeStyle = `${c2}88`;
      ctx.lineWidth = Math.max(2, minDim * 0.004);
      ctx.beginPath();
      ctx.moveTo(w * 0.15, h * 0.56);
      ctx.lineTo(w * 0.85, h * 0.56);
      ctx.stroke();

      for (let r = 0; r < 14; r++) {
        const rw = w * (0.08 + rand() * 0.24);
        const ry = h * (0.6 + r * 0.025);
        ctx.fillStyle = `${c2}33`;
        ctx.fillRect((w - rw) / 2 + (rand() - 0.5) * w * 0.1, ry, rw, Math.max(2, h * 0.004));
      }
      break;
    }

    case 'botanical-petals':
    case 'rose-silk': {
      for (let i = 0; i < 8; i++) {
        const cx = w * (0.2 + rand() * 0.6);
        const cy = h * (0.2 + rand() * 0.6);
        const rad = minDim * (0.22 + rand() * 0.22);
        const petalGrad = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
        petalGrad.addColorStop(0, `${c2}99`);
        petalGrad.addColorStop(0.6, `${c1}66`);
        petalGrad.addColorStop(1, `${c0}00`);
        ctx.fillStyle = petalGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * 0.65, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'gold-veins': {
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w * 0.3, h * 0.3, 0, w * 0.5, h * 0.5, minDim * 0.9);
      glow.addColorStop(0, `${c1}55`);
      glow.addColorStop(1, '#00000000');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      for (let v = 0; v < 9; v++) {
        ctx.beginPath();
        let x = rand() * w;
        let y = 0;
        ctx.moveTo(x, y);
        const segs = 12;
        for (let s = 1; s <= segs; s++) {
          x += (rand() - 0.45) * w * 0.25;
          y = (s / segs) * h;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = v % 3 === 0 ? c2 : `${c2}55`;
        ctx.lineWidth = v % 3 === 0 ? Math.max(2, minDim * 0.006) : Math.max(1, minDim * 0.0025);
        ctx.stroke();
      }
      break;
    }

    case 'obsidian-prism':
    case '3d-spheres': {
      const spheres = 6;
      for (let i = 0; i < spheres; i++) {
        const cx = w * (0.18 + rand() * 0.64);
        const cy = h * (0.18 + rand() * 0.64);
        const r = minDim * (0.12 + rand() * 0.18);
        const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.05, cx, cy, r);
        g.addColorStop(0, '#ffffffdd');
        g.addColorStop(0.28, c2);
        g.addColorStop(0.75, c1);
        g.addColorStop(1, c0);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = Math.max(1.5, minDim * 0.003);
        ctx.stroke();
      }
      break;
    }

    case 'speed-streaks':
    case 'neon-grille': {
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 24; i++) {
        const y = h * (0.15 + (i / 24) * 0.7);
        const grad = ctx.createLinearGradient(0, y, w, y);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(0.5, i % 2 === 0 ? c2 : c1);
        grad.addColorStop(1, 'transparent');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2, minDim * (0.003 + rand() * 0.008));
        ctx.beginPath();
        ctx.moveTo(0, y + (rand() - 0.5) * h * 0.08);
        ctx.bezierCurveTo(w * 0.33, y - h * 0.06, w * 0.66, y + h * 0.06, w, y);
        ctx.stroke();
      }
      break;
    }

    case 'islamic-star':
    case 'arabesque-arch': {
      // Pointed arch silhouette
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      const radial = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, minDim * 0.65);
      radial.addColorStop(0, `${c1}cc`);
      radial.addColorStop(1, c0);
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, w, h);

      // Concentric 8-point geometric stars
      ctx.strokeStyle = `${c2}88`;
      for (let ring = 1; ring <= 4; ring++) {
        ctx.lineWidth = Math.max(2, minDim * 0.004);
        drawStarPolygon(ctx, w * 0.5, h * 0.42, 8, minDim * 0.1 * ring, minDim * 0.055 * ring);
        ctx.stroke();
        ctx.save();
        ctx.translate(w * 0.5, h * 0.42);
        ctx.rotate(Math.PI / 8);
        ctx.translate(-w * 0.5, -h * 0.42);
        drawStarPolygon(ctx, w * 0.5, h * 0.42, 8, minDim * 0.1 * ring, minDim * 0.055 * ring);
        ctx.stroke();
        ctx.restore();
      }

      // Arch border
      ctx.strokeStyle = c2;
      ctx.lineWidth = Math.max(3, minDim * 0.007);
      ctx.beginPath();
      const margin = w * 0.1;
      const archTop = h * 0.12;
      ctx.moveTo(margin, h * 0.9);
      ctx.lineTo(margin, h * 0.38);
      ctx.quadraticCurveTo(margin, archTop, w * 0.5, archTop * 0.8);
      ctx.quadraticCurveTo(w - margin, archTop, w - margin, h * 0.38);
      ctx.lineTo(w - margin, h * 0.9);
      ctx.stroke();
      break;
    }

    case 'fluid-waves':
    case 'pastel-aura':
    case 'silk-editorial': {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        const y0 = h * (0.2 + i * 0.14);
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(
          w * 0.3,
          y0 - h * 0.18,
          w * 0.7,
          y0 + h * 0.18,
          w,
          y0 - h * 0.05
        );
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        const waveGrad = ctx.createLinearGradient(0, y0 - h * 0.1, w, h);
        waveGrad.addColorStop(0, i % 2 === 0 ? `${c2}55` : `${c1}66`);
        waveGrad.addColorStop(1, `${c0}bb`);
        ctx.fillStyle = waveGrad;
        ctx.fill();
      }
      break;
    }

    case 'bauhaus-blocks':
    case 'brutalist-arch': {
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, minDim * 0.28, Math.PI, 0);
      ctx.lineTo(w * 0.5 + minDim * 0.28, h * 0.85);
      ctx.lineTo(w * 0.5 - minDim * 0.28, h * 0.85);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.arc(w * 0.32, h * 0.26, minDim * 0.11, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(2, minDim * 0.005);
      ctx.strokeRect(w * 0.12, h * 0.1, w * 0.76, h * 0.8);
      break;
    }

    case 'romance-bokeh': {
      for (let i = 0; i < 24; i++) {
        const bx = rand() * w;
        const by = rand() * h;
        const br = minDim * (0.04 + rand() * 0.1);
        ctx.fillStyle = i % 3 === 0 ? `${c2}33` : `${c1}2b`;
        if (i % 4 === 0) {
          drawHeartPath(ctx, bx, by, br * 1.4);
        } else {
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      break;
    }

    case 'wildlife-silhouette': {
      const moon = ctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.35, minDim * 0.34);
      moon.addColorStop(0, '#ffffffdd');
      moon.addColorStop(0.55, `${c2}aa`);
      moon.addColorStop(1, `${c1}00`);
      ctx.fillStyle = moon;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = c0;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, h * 0.68);
      ctx.quadraticCurveTo(w * 0.35, h * 0.58, w * 0.52, h * 0.66);
      ctx.quadraticCurveTo(w * 0.78, h * 0.72, w, h * 0.62);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Flying silhouettes
      ctx.strokeStyle = c0;
      ctx.lineWidth = Math.max(3, minDim * 0.006);
      for (let b = 0; b < 5; b++) {
        const bx = w * (0.35 + b * 0.08);
        const by = h * (0.28 + (b % 2) * 0.04);
        const span = minDim * 0.025;
        ctx.beginPath();
        ctx.moveTo(bx - span, by);
        ctx.quadraticCurveTo(bx - span * 0.4, by - span * 0.5, bx, by);
        ctx.quadraticCurveTo(bx + span * 0.4, by - span * 0.5, bx + span, by);
        ctx.stroke();
      }
      break;
    }

    case 'anime-twilight':
    case 'nebula-orbit': {
      // Starfield
      for (let s = 0; s < 90; s++) {
        const sx = rand() * w;
        const sy = rand() * h * 0.75;
        const sr = Math.max(1, minDim * (0.001 + rand() * 0.003));
        ctx.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.7})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Planet or comet arc
      const px = w * 0.58;
      const py = h * 0.38;
      const pr = minDim * 0.16;
      const pg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.08, px, py, pr);
      pg.addColorStop(0, c2);
      pg.addColorStop(0.6, c1);
      pg.addColorStop(1, c0);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      // Orbit ring
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.35);
      ctx.strokeStyle = `${c2}aa`;
      ctx.lineWidth = Math.max(2, minDim * 0.007);
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * 1.9, pr * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'circuit-matrix': {
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      const step = Math.max(36, Math.round(minDim * 0.06));
      ctx.strokeStyle = `${c1}44`;
      ctx.lineWidth = Math.max(1, minDim * 0.002);
      for (let x = 0; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Circuit traces
      ctx.strokeStyle = c2;
      ctx.fillStyle = c2;
      ctx.lineWidth = Math.max(2, minDim * 0.004);
      for (let t = 0; t < 18; t++) {
        const x0 = Math.round((rand() * w) / step) * step;
        const y0 = Math.round((rand() * h) / step) * step;
        const x1 = x0 + (rand() > 0.5 ? step * 3 : -step * 3);
        const y1 = y0 + (rand() > 0.5 ? step * 2 : -step * 2);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x1, y1, Math.max(3, minDim * 0.008), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'quote-card': {
      ctx.fillStyle = c0;
      ctx.fillRect(0, 0, w, h);
      const rad = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, minDim * 0.6);
      rad.addColorStop(0, `${c1}99`);
      rad.addColorStop(1, c0);
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = `${c2}55`;
      ctx.lineWidth = Math.max(2, minDim * 0.004);
      ctx.strokeRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84);

      if (item.quoteText) {
        ctx.fillStyle = '#ffffff';
        const fontSize = Math.round(minDim * 0.068);
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        drawWrappedText(ctx, item.quoteText, w * 0.5, h * 0.5, w * 0.72, fontSize * 1.28);
      }
      break;
    }
  }
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const totalHeight = lines.length * lineHeight;
  let startY = y - totalHeight / 2 + lineHeight / 2;
  for (const line of lines) {
    ctx.fillText(line, x, startY);
    startY += lineHeight;
  }
}

function buildFilterString(design: WallpaperDesign, blurScale: number): string {
  const parts: string[] = [];
  if (design.photoBrightness !== 100) parts.push(`brightness(${design.photoBrightness}%)`);
  if (design.photoContrast !== 100) parts.push(`contrast(${design.photoContrast}%)`);
  if (typeof design.photoSaturation === 'number' && design.photoSaturation !== 100) {
    parts.push(`saturate(${design.photoSaturation}%)`);
  }
  if (design.photoBlur > 0) parts.push(`blur(${(design.photoBlur * blurScale).toFixed(1)}px)`);

  const filterMap: Record<PhotoFilterId, string> = {
    none: '',
    vivid: 'saturate(155%) contrast(108%)',
    mono: 'grayscale(100%) contrast(115%)',
    sepia: 'sepia(82%) contrast(104%)',
    warm: 'sepia(28%) saturate(132%) hue-rotate(-8deg)',
    cool: 'saturate(112%) hue-rotate(14deg) brightness(98%)',
  };
  if (filterMap[design.photoFilter]) parts.push(filterMap[design.photoFilter]);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function drawShapeLayer(ctx: CanvasRenderingContext2D, layer: ShapeLayer, w: number, h: number) {
  const scaleRef = Math.min(w, h) / 1080;
  const cx = layer.x * w;
  const cy = layer.y * h;
  const sz = layer.size * scaleRef;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity;
  ctx.fillStyle = layer.color;
  ctx.strokeStyle = layer.strokeColor;
  ctx.lineWidth = Math.max(2, layer.strokeWidth * scaleRef);

  switch (layer.shapeKind) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.5, 0, Math.PI * 2);
      if (layer.filled) ctx.fill();
      if (layer.strokeWidth > 0) ctx.stroke();
      break;
    case 'ring':
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'rounded-rect': {
      const rw = sz;
      const rh = sz * 0.62;
      const rad = Math.min(rw, rh) * 0.14;
      ctx.beginPath();
      ctx.roundRect(-rw / 2, -rh / 2, rw, rh, rad);
      if (layer.filled) ctx.fill();
      if (layer.strokeWidth > 0) ctx.stroke();
      break;
    }
    case 'arch': {
      const aw = sz * 0.72;
      const ah = sz;
      ctx.beginPath();
      ctx.moveTo(-aw / 2, ah / 2);
      ctx.lineTo(-aw / 2, -ah * 0.1);
      ctx.arc(0, -ah * 0.1, aw / 2, Math.PI, 0);
      ctx.lineTo(aw / 2, ah / 2);
      ctx.closePath();
      if (layer.filled) ctx.fill();
      if (layer.strokeWidth > 0) ctx.stroke();
      break;
    }
    case 'star':
      drawStarPolygon(ctx, 0, 0, 5, sz * 0.5, sz * 0.22);
      if (layer.filled) ctx.fill();
      if (layer.strokeWidth > 0) ctx.stroke();
      break;
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.55);
      ctx.lineTo(sz * 0.42, 0);
      ctx.lineTo(0, sz * 0.55);
      ctx.lineTo(-sz * 0.42, 0);
      ctx.closePath();
      if (layer.filled) ctx.fill();
      if (layer.strokeWidth > 0) ctx.stroke();
      break;
    case 'line':
      ctx.beginPath();
      ctx.moveTo(-sz * 0.5, 0);
      ctx.lineTo(sz * 0.5, 0);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

function drawStickerLayer(ctx: CanvasRenderingContext2D, layer: StickerLayer, w: number, h: number) {
  const scaleRef = Math.min(w, h) / 1080;
  const cx = layer.x * w;
  const cy = layer.y * h;
  const sz = layer.size * scaleRef;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity;
  ctx.fillStyle = layer.color;
  ctx.strokeStyle = layer.accentColor;
  ctx.lineWidth = Math.max(2, sz * 0.045);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (layer.stickerKind) {
    case 'heart':
      drawHeartPath(ctx, 0, 0, sz);
      ctx.fill();
      ctx.stroke();
      break;

    case 'crescent': {
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.44, 0.35 * Math.PI, 1.65 * Math.PI, false);
      ctx.arc(sz * 0.16, -sz * 0.06, sz * 0.35, 1.55 * Math.PI, 0.45 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      drawStarPolygon(ctx, sz * 0.25, -sz * 0.18, 5, sz * 0.13, sz * 0.055);
      ctx.fillStyle = layer.accentColor;
      ctx.fill();
      break;
    }

    case 'crown': {
      const cw = sz * 0.9;
      const ch = sz * 0.65;
      ctx.beginPath();
      ctx.moveTo(-cw * 0.5, ch * 0.45);
      ctx.lineTo(-cw * 0.5, -ch * 0.35);
      ctx.lineTo(-cw * 0.22, ch * 0.05);
      ctx.lineTo(0, -ch * 0.5);
      ctx.lineTo(cw * 0.22, ch * 0.05);
      ctx.lineTo(cw * 0.5, -ch * 0.35);
      ctx.lineTo(cw * 0.5, ch * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sparkle': {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const x1 = Math.cos(a) * sz * 0.5;
        const y1 = Math.sin(a) * sz * 0.5;
        const aMid = a + Math.PI / 4;
        const xm = Math.cos(aMid) * sz * 0.13;
        const ym = Math.sin(aMid) * sz * 0.13;
        if (i === 0) ctx.moveTo(x1, y1);
        else ctx.lineTo(x1, y1);
        ctx.lineTo(xm, ym);
      }
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sz * 0.34, -sz * 0.32, sz * 0.08, 0, Math.PI * 2);
      ctx.fillStyle = layer.accentColor;
      ctx.fill();
      break;
    }

    case 'floral': {
      const petals = 6;
      for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / petals);
        ctx.beginPath();
        ctx.ellipse(0, -sz * 0.24, sz * 0.16, sz * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = layer.accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'sunburst': {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * sz * 0.28, Math.sin(a) * sz * 0.28);
        ctx.lineTo(Math.cos(a) * sz * 0.48, Math.sin(a) * sz * 0.48);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'mountain': {
      ctx.beginPath();
      ctx.moveTo(-sz * 0.5, sz * 0.35);
      ctx.lineTo(-sz * 0.12, -sz * 0.38);
      ctx.lineTo(sz * 0.14, sz * 0.08);
      ctx.lineTo(sz * 0.28, -sz * 0.2);
      ctx.lineTo(sz * 0.5, sz * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'camera': {
      ctx.beginPath();
      ctx.roundRect(-sz * 0.45, -sz * 0.28, sz * 0.9, sz * 0.62, sz * 0.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = layer.accentColor;
      ctx.beginPath();
      ctx.arc(0, sz * 0.03, sz * 0.17, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer, w: number, h: number) {
  const scaleRef = Math.min(w, h) / 1080;
  const cx = layer.x * w;
  const cy = layer.y * h;
  const fontSize = Math.max(12, Math.round(layer.fontSize * scaleRef));

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity;
  ctx.font = `${layer.fontWeight} ${fontSize}px ${layer.fontFamily}`;
  ctx.fillStyle = layer.color;
  ctx.textAlign = layer.align;
  ctx.textBaseline = 'middle';

  if (layer.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = Math.max(4, fontSize * 0.24);
    ctx.shadowOffsetY = Math.max(2, fontSize * 0.06);
  }

  const maxLineWidth = w * 0.84;
  drawWrappedText(ctx, layer.text || ' ', 0, 0, maxLineWidth, fontSize * 1.24);
  ctx.restore();
}

async function drawImageLayer(ctx: CanvasRenderingContext2D, layer: ImageLayer, w: number, h: number) {
  const scaleRef = Math.min(w, h) / 1080;
  const cx = layer.x * w;
  const cy = layer.y * h;
  const drawW = Math.max(24, layer.size * scaleRef);
  const drawH = drawW / Math.max(0.25, layer.aspectRatio || 1);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.globalAlpha = layer.opacity;
  const rad = Math.min(layer.borderRadius * scaleRef, drawW * 0.48, drawH * 0.48);

  try {
    const img = await loadImageCached(layer.src);
    ctx.beginPath();
    ctx.roundRect(-drawW / 2, -drawH / 2, drawW, drawH, rad);
    ctx.save();
    ctx.clip();
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  } catch {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
    ctx.beginPath();
    ctx.roundRect(-drawW / 2, -drawH / 2, drawW, drawH, rad);
    ctx.fill();
  }

  if (layer.strokeWidth > 0) {
    ctx.strokeStyle = layer.strokeColor || '#ffffff';
    ctx.lineWidth = Math.max(1.5, layer.strokeWidth * scaleRef);
    ctx.beginPath();
    ctx.roundRect(-drawW / 2, -drawH / 2, drawW, drawH, rad);
    ctx.stroke();
  }
  ctx.restore();
}

function renderPatternBackground(ctx: CanvasRenderingContext2D, w: number, h: number, cfg: PatternConfig) {
  const minDim = Math.min(w, h);
  const rand = seededNoise(Math.max(1, cfg.seed * 7919));
  const density = Math.min(10, Math.max(1, cfg.density || 5));

  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, cfg.primary);
  bgGrad.addColorStop(1, cfg.secondary);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (cfg.style === 'islamic-star') {
    const cols = 2 + Math.round(density * 0.45);
    const cell = Math.max(w, h) / cols;
    ctx.strokeStyle = `${cfg.accent}bb`;
    for (let gx = -cell * 0.5; gx <= w + cell; gx += cell) {
      for (let gy = -cell * 0.5; gy <= h + cell; gy += cell) {
        ctx.lineWidth = Math.max(1.2, minDim * 0.0024);
        drawStarPolygon(ctx, gx, gy, 8, cell * 0.42, cell * 0.2);
        ctx.stroke();
        drawStarPolygon(ctx, gx, gy, 8, cell * 0.24, cell * 0.11);
        ctx.stroke();
      }
    }
    // Focal central emblem
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, minDim * 0.52);
    glow.addColorStop(0, `${cfg.accent}24`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  } else if (cfg.style === 'arabesque') {
    const archW = w * 0.64;
    const archH = h * 0.68;
    const ax = w * 0.5;
    const ay = h * 0.52;
    ctx.strokeStyle = `${cfg.accent}cc`;
    for (let ring = 0; ring < 3; ring++) {
      const rw = archW * (1 - ring * 0.12);
      const rh = archH * (1 - ring * 0.12);
      ctx.lineWidth = Math.max(1.5, minDim * (0.005 - ring * 0.001));
      ctx.beginPath();
      ctx.moveTo(ax - rw * 0.5, ay + rh * 0.45);
      ctx.lineTo(ax - rw * 0.5, ay - rh * 0.08);
      ctx.quadraticCurveTo(ax - rw * 0.45, ay - rh * 0.4, ax, ay - rh * 0.52);
      ctx.quadraticCurveTo(ax + rw * 0.45, ay - rh * 0.4, ax + rw * 0.5, ay - rh * 0.08);
      ctx.lineTo(ax + rw * 0.5, ay + rh * 0.45);
      ctx.closePath();
      ctx.stroke();
    }
    const count = 4 + density;
    for (let i = 0; i < count; i++) {
      ctx.strokeStyle = `${cfg.accent}33`;
      drawStarPolygon(
        ctx,
        rand() * w,
        rand() * h,
        12,
        minDim * (0.06 + rand() * 0.08),
        minDim * 0.03
      );
      ctx.stroke();
    }
  } else if (cfg.style === 'waves') {
    const bandCount = 5 + density;
    for (let b = 0; b < bandCount; b++) {
      const baseY = (h / (bandCount + 1)) * (b + 1);
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, baseY);
      const cp1y = baseY + (rand() - 0.5) * h * 0.24;
      const cp2y = baseY + (rand() - 0.5) * h * 0.24;
      ctx.bezierCurveTo(w * 0.35, cp1y, w * 0.65, cp2y, w, baseY + (rand() - 0.5) * h * 0.15);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = b % 2 === 0 ? `${cfg.accent}24` : `${cfg.secondary}44`;
      ctx.fill();
      ctx.strokeStyle = `${cfg.accent}66`;
      ctx.lineWidth = Math.max(1.5, minDim * 0.0028);
      ctx.stroke();
    }
  } else if (cfg.style === 'bauhaus') {
    const blocks = 6 + density * 2;
    const palette = [cfg.accent, cfg.secondary, '#f8fafc'];
    for (let i = 0; i < blocks; i++) {
      const bx = rand() * w;
      const by = rand() * h;
      const bsz = minDim * (0.14 + rand() * 0.25);
      ctx.fillStyle = `${palette[i % palette.length]}${i % 3 === 0 ? 'cc' : '77'}`;
      const shape = i % 3;
      if (shape === 0) {
        ctx.beginPath();
        ctx.arc(bx, by, bsz * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (shape === 1) {
        ctx.fillRect(bx - bsz * 0.5, by - bsz * 0.5, bsz, bsz * 0.65);
      } else {
        ctx.beginPath();
        ctx.moveTo(bx, by - bsz * 0.5);
        ctx.lineTo(bx + bsz * 0.5, by + bsz * 0.4);
        ctx.lineTo(bx - bsz * 0.5, by + bsz * 0.4);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (cfg.style === 'voronoi-shards') {
    const shards = 16 + density * 3;
    for (let i = 0; i < shards; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const r = minDim * (0.12 + rand() * 0.26);
      ctx.beginPath();
      const verts = 3 + Math.floor(rand() * 3);
      for (let v = 0; v < verts; v++) {
        const a = (v / verts) * Math.PI * 2 + rand() * 0.5;
        const vr = r * (0.6 + rand() * 0.5);
        const px = cx + Math.cos(a) * vr;
        const py = cy + Math.sin(a) * vr;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? `${cfg.accent}2e` : `${cfg.secondary}44`;
      ctx.fill();
      ctx.strokeStyle = `${cfg.accent}55`;
      ctx.lineWidth = Math.max(1, minDim * 0.0018);
      ctx.stroke();
    }
  } else if (cfg.style === 'hex-grid') {
    const r = minDim / (3 + density * 0.8);
    const dx = r * 1.732;
    const dy = r * 1.5;
    ctx.strokeStyle = `${cfg.accent}77`;
    ctx.lineWidth = Math.max(1.2, minDim * 0.0022);
    for (let row = -1; row * dy < h + r * 2; row++) {
      for (let col = -1; col * dx < w + r * 2; col++) {
        const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
        const cy = row * dy;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i + Math.PI / 6;
          const px = cx + Math.cos(angle) * r * 0.92;
          const py = cy + Math.sin(angle) * r * 0.92;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (rand() > 0.78) {
          ctx.fillStyle = `${cfg.accent}22`;
          ctx.fill();
        }
        ctx.stroke();
      }
    }
  } else if (cfg.style === 'topography') {
    const rings = 8 + density * 2;
    ctx.strokeStyle = `${cfg.accent}66`;
    ctx.lineWidth = Math.max(1.2, minDim * 0.0022);
    const ox = w * (0.3 + rand() * 0.4);
    const oy = h * (0.3 + rand() * 0.4);
    for (let r = 1; r <= rings; r++) {
      const baseR = (Math.max(w, h) * 0.85 * r) / rings;
      ctx.beginPath();
      for (let step = 0; step <= 60; step++) {
        const a = (step / 60) * Math.PI * 2;
        const wobble = Math.sin(a * 3 + r * 0.4) * baseR * 0.14 + Math.cos(a * 5 - r * 0.25) * baseR * 0.07;
        const px = ox + Math.cos(a) * (baseR + wobble);
        const py = oy + Math.sin(a) * (baseR + wobble);
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else if (cfg.style === 'sakura-petals') {
    const flowers = 12 + density * 2;
    for (let i = 0; i < flowers; i++) {
      const fx = rand() * w;
      const fy = rand() * h;
      const rad = minDim * (0.04 + rand() * 0.08);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(rand() * Math.PI * 2);
      for (let p = 0; p < 5; p++) {
        ctx.rotate((Math.PI * 2) / 5);
        ctx.fillStyle = p % 2 === 0 ? `${cfg.accent}66` : `${cfg.accent}44`;
        ctx.beginPath();
        ctx.ellipse(0, -rad * 0.55, rad * 0.34, rad * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    // minimal-lines
    const count = 12 + density * 3;
    ctx.strokeStyle = `${cfg.accent}44`;
    ctx.lineWidth = Math.max(1, minDim * 0.002);
    const step = w / count;
    for (let i = -count; i < count * 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step + h * 0.28, h);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function render3DDepthPass(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: Depth3DConfig,
  phase01 = 0
) {
  if (!cfg.enabled) return;
  const minDim = Math.min(w, h);
  const persp = Math.max(0.15, cfg.perspective / 100);
  const shadowLen = (cfg.shadowDepth / 100) * minDim * 0.08;
  const lightRad = (cfg.lightAngle * Math.PI) / 180;
  const sx = -Math.cos(lightRad) * shadowLen;
  const sy = -Math.sin(lightRad) * shadowLen;
  const glowAlpha = Math.max(0.05, Math.min(0.95, cfg.glowIntensity / 100));

  ctx.save();

  if (cfg.style === 'perspective-grid') {
    const vpX = w * 0.5;
    const vpY = h * (0.42 + Math.sin(phase01 * Math.PI * 2) * 0.02);
    const horizonGrad = ctx.createRadialGradient(vpX, vpY, 0, vpX, vpY, minDim * 0.7);
    horizonGrad.addColorStop(0, `${cfg.accentColor}${Math.round(glowAlpha * 160).toString(16).padStart(2, '0')}`);
    horizonGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = horizonGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = `${cfg.accentColor}aa`;
    ctx.lineWidth = Math.max(1.2, minDim * 0.0022);
    const rays = 14;
    for (let i = -rays; i <= rays; i++) {
      const targetX = vpX + i * (w * 0.14) * (1 + persp * 0.5);
      ctx.beginPath();
      ctx.moveTo(vpX, vpY);
      ctx.lineTo(targetX, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(vpX, vpY);
      ctx.lineTo(targetX, 0);
      ctx.stroke();
    }
    const rows = 9;
    for (let r = 1; r <= rows; r++) {
      const t = Math.pow(r / rows, 1.85);
      const yBottom = vpY + t * (h - vpY);
      const yTop = vpY - t * vpY;
      ctx.beginPath();
      ctx.moveTo(0, yBottom);
      ctx.lineTo(w, yBottom);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(w, yTop);
      ctx.stroke();
    }
  } else if (cfg.style === 'extruded-blocks') {
    const blocks = [
      { cx: 0.25, cy: 0.34, s: 0.22 },
      { cx: 0.72, cy: 0.3, s: 0.18 },
      { cx: 0.5, cy: 0.54, s: 0.28 },
      { cx: 0.28, cy: 0.74, s: 0.16 },
      { cx: 0.74, cy: 0.72, s: 0.2 },
    ];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const floatDy = Math.sin(phase01 * Math.PI * 2 + i) * minDim * 0.018;
      const cx = b.cx * w;
      const cy = b.cy * h + floatDy;
      const sz = minDim * b.s;
      const ext = sz * 0.38 * persp;

      ctx.save();
      ctx.shadowColor = `rgba(0,0,0,${(0.25 + cfg.shadowDepth / 220).toFixed(2)})`;
      ctx.shadowBlur = Math.max(8, minDim * 0.04);
      ctx.shadowOffsetX = sx;
      ctx.shadowOffsetY = sy;

      // Right shaded face
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cx + sz * 0.5, cy - sz * 0.35);
      ctx.lineTo(cx + sz * 0.5 + ext, cy - sz * 0.35 + ext);
      ctx.lineTo(cx + sz * 0.5 + ext, cy + sz * 0.35 + ext);
      ctx.lineTo(cx + sz * 0.5, cy + sz * 0.35);
      ctx.closePath();
      ctx.fill();

      // Bottom shaded face
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.moveTo(cx - sz * 0.5, cy + sz * 0.35);
      ctx.lineTo(cx + sz * 0.5, cy + sz * 0.35);
      ctx.lineTo(cx + sz * 0.5 + ext, cy + sz * 0.35 + ext);
      ctx.lineTo(cx - sz * 0.5 + ext, cy + sz * 0.35 + ext);
      ctx.closePath();
      ctx.fill();

      // Lit front face
      const faceGrad = ctx.createLinearGradient(cx - sz * 0.5, cy - sz * 0.35, cx + sz * 0.5, cy + sz * 0.35);
      faceGrad.addColorStop(0, cfg.accentColor);
      faceGrad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = faceGrad;
      ctx.fillRect(cx - sz * 0.5, cy - sz * 0.35, sz, sz * 0.7);
      ctx.strokeStyle = `rgba(255,255,255,${(glowAlpha * 0.55).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.5, minDim * 0.0025);
      ctx.strokeRect(cx - sz * 0.5, cy - sz * 0.35, sz, sz * 0.7);
      ctx.restore();
    }
  } else if (cfg.style === 'glass-prisms') {
    const panels = [
      { x: 0.28, y: 0.36, w: 0.44, h: 0.36, rot: -14 },
      { x: 0.62, y: 0.5, w: 0.46, h: 0.4, rot: 12 },
      { x: 0.46, y: 0.66, w: 0.4, h: 0.28, rot: -6 },
    ];
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      ctx.save();
      ctx.translate(p.x * w, p.y * h);
      ctx.rotate(((p.rot + Math.sin(phase01 * Math.PI * 2 + i) * 3) * Math.PI) / 180);
      const pw = minDim * p.w;
      const ph = minDim * p.h;
      ctx.shadowColor = `rgba(0,0,0,${(0.25 + cfg.shadowDepth / 200).toFixed(2)})`;
      ctx.shadowBlur = Math.max(10, minDim * 0.05);
      ctx.shadowOffsetX = sx;
      ctx.shadowOffsetY = sy;

      const glassGrad = ctx.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2);
      glassGrad.addColorStop(0, `rgba(255,255,255,${(0.18 * glowAlpha + 0.08).toFixed(2)})`);
      glassGrad.addColorStop(0.5, `${cfg.accentColor}33`);
      glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.4)');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, minDim * 0.04);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${(0.45 * glowAlpha + 0.15).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.5, minDim * 0.003);
      ctx.stroke();
      ctx.restore();
    }
  } else if (cfg.style === 'layered-rings') {
    const count = 8;
    const shiftX = (Math.cos(lightRad) * minDim * 0.08) * persp;
    const shiftY = (Math.sin(lightRad) * minDim * 0.08) * persp;
    for (let i = 0; i < count; i++) {
      const scale = 1 - i * 0.095;
      const r = minDim * 0.42 * scale;
      const cx = w * 0.5 + shiftX * (i - count * 0.4) * 0.28;
      const cy = h * 0.5 + shiftY * (i - count * 0.4) * 0.28;
      ctx.save();
      ctx.shadowColor = `rgba(0,0,0,${(0.35 * (cfg.shadowDepth / 100)).toFixed(2)})`;
      ctx.shadowBlur = minDim * 0.03;
      ctx.strokeStyle = i % 2 === 0 ? cfg.accentColor : `rgba(255,255,255,${(0.3 + glowAlpha * 0.5).toFixed(2)})`;
      ctx.lineWidth = Math.max(3, minDim * (0.018 * scale));
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // floating-spheres
    const spheres = [
      { cx: 0.28, cy: 0.3, r: 0.18 },
      { cx: 0.72, cy: 0.36, r: 0.13 },
      { cx: 0.52, cy: 0.54, r: 0.24 },
      { cx: 0.26, cy: 0.74, r: 0.12 },
      { cx: 0.75, cy: 0.76, r: 0.16 },
    ];
    for (let i = 0; i < spheres.length; i++) {
      const s = spheres[i];
      const cx = s.cx * w;
      const cy = s.cy * h + Math.sin(phase01 * Math.PI * 2 + i * 1.1) * minDim * 0.015;
      const r = minDim * s.r * (0.75 + persp * 0.4);
      const hiX = cx + Math.cos(lightRad) * r * 0.38;
      const hiY = cy + Math.sin(lightRad) * r * 0.38;

      ctx.save();
      ctx.shadowColor = `rgba(0,0,0,${(0.2 + (cfg.shadowDepth / 100) * 0.55).toFixed(2)})`;
      ctx.shadowBlur = Math.max(8, minDim * 0.045);
      ctx.shadowOffsetX = sx;
      ctx.shadowOffsetY = sy;

      const grad = ctx.createRadialGradient(hiX, hiY, r * 0.05, cx, cy, r);
      grad.addColorStop(0, `rgba(255,255,255,${(0.7 + glowAlpha * 0.3).toFixed(2)})`);
      grad.addColorStop(0.28, cfg.accentColor);
      grad.addColorStop(0.75, '#1e3a8a');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawCoverImageInBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  bw: number,
  bh: number,
  radius: number,
  placeholderLabel: string,
  frameColor: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, bw, bh, radius);
  ctx.clip();

  if (img && img.naturalWidth > 0) {
    const scale = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, x + (bw - dw) / 2, y + (bh - dh) / 2, dw, dh);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + bw, y + bh);
    grad.addColorStop(0, 'rgba(30, 58, 138, 0.55)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.78)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, bw, bh);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.font = `600 ${Math.max(14, Math.round(Math.min(bw, bh) * 0.075))}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(placeholderLabel, x + bw / 2, y + bh / 2);
  }
  ctx.restore();

  if (radius >= 0) {
    ctx.save();
    ctx.strokeStyle = frameColor || 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(2, Math.min(w_scale_ref(bw, bh), 10));
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, radius);
    ctx.stroke();
    ctx.restore();
  }
}

function w_scale_ref(bw: number, bh: number): number {
  return Math.max(2, Math.min(bw, bh) * 0.01);
}

async function renderCoupleComposite(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: CouplePhotoConfig
) {
  const imgA = cfg.photoA ? await loadImageCached(cfg.photoA).catch(() => null) : null;
  const imgB = cfg.photoB ? await loadImageCached(cfg.photoB).catch(() => null) : null;
  const scaleRef = Math.min(w, h) / 1080;
  const gap = Math.max(0, cfg.gap * scaleRef);
  const rad = Math.max(0, cfg.radius * scaleRef);
  const pad = Math.max(24, Math.min(w, h) * 0.06);

  if (cfg.layout === 'split-vertical') {
    const cellW = (w - pad * 2 - gap) / 2;
    const cellH = h * 0.64;
    const topY = (h - cellH) * 0.44;
    drawCoverImageInBox(ctx, imgA, pad, topY, cellW, cellH, rad, 'Photo A', cfg.frameColor);
    drawCoverImageInBox(ctx, imgB, pad + cellW + gap, topY, cellW, cellH, rad, 'Photo B', cfg.frameColor);
  } else if (cfg.layout === 'split-horizontal') {
    const cellW = w - pad * 2;
    const cellH = (h * 0.66 - gap) / 2;
    const topY = h * 0.1;
    drawCoverImageInBox(ctx, imgA, pad, topY, cellW, cellH, rad, 'Photo A', cfg.frameColor);
    drawCoverImageInBox(ctx, imgB, pad, topY + cellH + gap, cellW, cellH, rad, 'Photo B', cfg.frameColor);
  } else if (cfg.layout === 'diagonal') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.clip();
    drawCoverImageInBox(ctx, imgA, 0, 0, w, h, 0, 'Photo A', 'transparent');
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.clip();
    drawCoverImageInBox(ctx, imgB, 0, 0, w, h, 0, 'Photo B', 'transparent');
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = cfg.frameColor || '#ffffff';
    ctx.lineWidth = Math.max(4, gap * 0.6);
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(0, h);
    ctx.stroke();
    ctx.restore();
  } else if (cfg.layout === 'heart-frame') {
    const boxSize = Math.min(w * 0.56, h * 0.34);
    const centers = [
      { cx: w * 0.38, cy: h * 0.34, img: imgA, label: 'Photo A' },
      { cx: w * 0.62, cy: h * 0.56, img: imgB, label: 'Photo B' },
    ];
    for (const c of centers) {
      ctx.save();
      drawHeartPath(ctx, c.cx, c.cy, boxSize);
      ctx.clip();
      drawCoverImageInBox(ctx, c.img, c.cx - boxSize * 0.65, c.cy - boxSize * 0.55, boxSize * 1.3, boxSize * 1.15, 0, c.label, 'transparent');
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = cfg.frameColor || '#fecdd3';
      ctx.lineWidth = Math.max(4, 7 * scaleRef);
      drawHeartPath(ctx, c.cx, c.cy, boxSize);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // polaroid-pair
    const pw = Math.min(w * 0.58, h * 0.42);
    const ph = pw * 1.18;
    const cards = [
      { cx: w * 0.38, cy: h * 0.32, rot: -7, img: imgA, label: 'Photo A' },
      { cx: w * 0.62, cy: h * 0.52, rot: 7, img: imgB, label: 'Photo B' },
    ];
    for (const card of cards) {
      ctx.save();
      ctx.translate(card.cx, card.cy);
      ctx.rotate((card.rot * Math.PI) / 180);
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = Math.max(12, 26 * scaleRef);
      ctx.shadowOffsetY = Math.max(6, 12 * scaleRef);
      ctx.fillStyle = cfg.frameColor || '#fff1f2';
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, Math.max(8, rad * 0.5));
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(card.cx, card.cy);
      ctx.rotate((card.rot * Math.PI) / 180);
      const inset = pw * 0.07;
      drawCoverImageInBox(
        ctx,
        card.img,
        -pw / 2 + inset,
        -ph / 2 + inset,
        pw - inset * 2,
        ph - inset * 3.1,
        Math.max(4, rad * 0.3),
        card.label,
        'transparent'
      );
      ctx.restore();
    }
  }
}

async function renderCollageGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: CollagePhotoConfig
) {
  const loaded = await Promise.all(
    cfg.photos.slice(0, 9).map((src) => loadImageCached(src).catch(() => null))
  );
  const scaleRef = Math.min(w, h) / 1080;
  const gap = Math.max(4, cfg.gap * scaleRef);
  const rad = Math.max(0, cfg.radius * scaleRef);
  const pad = Math.max(gap, Math.min(w, h) * 0.045);
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  type Cell = { x: number; y: number; cw: number; ch: number };
  const cells: Cell[] = [];

  if (cfg.layout === '2x2') {
    const cw = (innerW - gap) / 2;
    const ch = (innerH - gap) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        cells.push({ x: pad + c * (cw + gap), y: pad + r * (ch + gap), cw, ch });
      }
    }
  } else if (cfg.layout === '3x2') {
    const cols = w > h ? 3 : 2;
    const rows = w > h ? 2 : 3;
    const cw = (innerW - gap * (cols - 1)) / cols;
    const ch = (innerH - gap * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells.push({ x: pad + c * (cw + gap), y: pad + r * (ch + gap), cw, ch });
      }
    }
  } else if (cfg.layout === '3x3') {
    const cw = (innerW - gap * 2) / 3;
    const ch = (innerH - gap * 2) / 3;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({ x: pad + c * (cw + gap), y: pad + r * (ch + gap), cw, ch });
      }
    }
  } else if (cfg.layout === '1+2') {
    const topH = (innerH - gap) * 0.56;
    const botH = innerH - gap - topH;
    const cw = (innerW - gap) / 2;
    cells.push({ x: pad, y: pad, cw: innerW, ch: topH });
    cells.push({ x: pad, y: pad + topH + gap, cw, ch: botH });
    cells.push({ x: pad + cw + gap, y: pad + topH + gap, cw, ch: botH });
  } else if (cfg.layout === '2+1') {
    const topH = (innerH - gap) * 0.44;
    const botH = innerH - gap - topH;
    const cw = (innerW - gap) / 2;
    cells.push({ x: pad, y: pad, cw, ch: topH });
    cells.push({ x: pad + cw + gap, y: pad, cw, ch: topH });
    cells.push({ x: pad, y: pad + topH + gap, cw: innerW, ch: botH });
  } else {
    // masonry-3 (3 unequal columns)
    const cw = (innerW - gap * 2) / 3;
    const hShort = (innerH - gap) * 0.36;
    const hTall = innerH - gap - hShort;
    cells.push({ x: pad, y: pad, cw, ch: hTall });
    cells.push({ x: pad, y: pad + hTall + gap, cw, ch: hShort });
    cells.push({ x: pad + cw + gap, y: pad, cw, ch: hShort });
    cells.push({ x: pad + cw + gap, y: pad + hShort + gap, cw, ch: hTall });
    cells.push({ x: pad + (cw + gap) * 2, y: pad, cw, ch: (innerH - gap) * 0.52 });
    cells.push({ x: pad + (cw + gap) * 2, y: pad + (innerH - gap) * 0.52 + gap, cw, ch: (innerH - gap) * 0.48 });
  }

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const img = loaded.length > 0 ? loaded[i % loaded.length] : null;
    drawCoverImageInBox(
      ctx,
      img,
      cell.x,
      cell.y,
      cell.cw,
      cell.ch,
      rad,
      `Slot ${i + 1}`,
      cfg.frameColor || '#334155'
    );
  }
}

export async function renderDesignToCanvas(
  canvas: HTMLCanvasElement,
  design: WallpaperDesign,
  targetWidth?: number,
  targetHeight?: number,
  phase01 = 0
): Promise<void> {
  const w = Math.max(100, Math.round(targetWidth ?? design.width));
  const h = Math.max(100, Math.round(targetHeight ?? design.height));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);
  const scaleRef = Math.min(w, h) / 1080;
  const filterStr = buildFilterString(design, scaleRef);

  // 1. Background Layer with photo filters/blur/crop (respects transparent mode)
  ctx.save();
  if (design.bgMode !== 'transparent') {
    ctx.fillStyle = design.solidColor || '#020617';
    ctx.fillRect(0, 0, w, h);
  }
  if (filterStr !== 'none') {
    ctx.filter = filterStr;
  }

  if (design.bgMode === 'transparent') {
    // Keep alpha channel completely transparent
  } else if (design.bgMode === 'solid') {
    ctx.fillStyle = design.solidColor;
    ctx.fillRect(0, 0, w, h);
  } else if (design.bgMode === 'gradient') {
    const shiftAngle = design.animation?.enabled && design.animation.effect === 'gradient-shift'
      ? design.gradientAngle + phase01 * 360
      : design.gradientAngle;
    const stops = design.gradientStops ?? 3;
    const addStops = (grad: CanvasGradient) => {
      grad.addColorStop(0, design.gradientStart);
      if (stops === 4 && design.gradientMid2) {
        grad.addColorStop(0.35, design.gradientMid);
        grad.addColorStop(0.68, design.gradientMid2);
      } else if (stops >= 3) {
        grad.addColorStop(0.5, design.gradientMid);
      }
      grad.addColorStop(1, design.gradientEnd);
    };

    if (design.gradientType === 'radial') {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      addStops(grad);
      ctx.fillStyle = grad;
    } else {
      const rad = (shiftAngle * Math.PI) / 180;
      const dx = Math.cos(rad) * w * 0.5;
      const dy = Math.sin(rad) * h * 0.5;
      const grad = ctx.createLinearGradient(w * 0.5 - dx, h * 0.5 - dy, w * 0.5 + dx, h * 0.5 + dy);
      addStops(grad);
      ctx.fillStyle = grad;
    }
    ctx.fillRect(0, 0, w, h);
  } else if (design.bgMode === 'pattern') {
    renderPatternBackground(
      ctx,
      w,
      h,
      design.patternConfig ?? {
        style: 'waves',
        primary: '#020617',
        secondary: '#1d4ed8',
        accent: '#38bdf8',
        density: 6,
        seed: 42,
      }
    );
  } else if (design.bgMode === 'artwork') {
    const artworkItem =
      WALLPAPER_CATALOG.find((item) => item.id === design.artworkId) ?? WALLPAPER_CATALOG[0];
    const assetSrc = artworkItem.assetSrc ?? BUNDLED_WALLPAPER_ASSETS[artworkItem.id];
    if (artworkItem.sourceType === 'asset' && assetSrc) {
      try {
        const img = await loadImageCached(assetSrc);
        drawFittedImage(ctx, img, w, h, design);
      } catch {
        renderProceduralArtwork(ctx, w, h, artworkItem);
      }
    } else {
      renderProceduralArtwork(ctx, w, h, artworkItem);
    }
  } else if (design.bgMode === 'photo') {
    if (design.photoDataUrl) {
      try {
        const img = await loadImageCached(design.photoDataUrl);
        drawFittedImage(ctx, img, w, h, design);
      } catch {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }
  ctx.restore();

  // 1B. Couple Dual-Photo or Multi-Photo Collage Layout
  if (design.coupleConfig && (design.coupleConfig.photoA || design.coupleConfig.photoB || design.sourceToolId === 'couple-wallpaper-maker')) {
    await renderCoupleComposite(ctx, w, h, design.coupleConfig);
  }
  if (design.collageConfig && (design.collageConfig.photos.length > 0 || design.sourceToolId === 'wallpaper-collage-maker')) {
    await renderCollageGrid(ctx, w, h, design.collageConfig);
  }

  // 1C. 3D Depth Pass
  if (design.depth3d?.enabled) {
    render3DDepthPass(ctx, w, h, design.depth3d, phase01);
  }

  // 1D. Live Animation Effect Pass
  if (design.animation?.enabled) {
    renderLiveAnimationOverlay(ctx, w, h, design, phase01);
  }

  // 2. Overlay & Texture pass
  const ovAlpha = Math.max(0, Math.min(1, design.overlayOpacity / 100));
  if (design.overlayType !== 'none' && ovAlpha > 0) {
    ctx.save();
    if (design.overlayType === 'vignette') {
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(0,0,0,${(ovAlpha * 0.85).toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    } else if (design.overlayType === 'glow') {
      const gl = ctx.createRadialGradient(w * 0.5, h * 0.28, 0, w * 0.5, h * 0.28, Math.max(w, h) * 0.6);
      gl.addColorStop(0, `rgba(255,255,255,${(ovAlpha * 0.45).toFixed(2)})`);
      gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(0, 0, w, h);
    } else if (design.overlayType === 'grid') {
      const step = Math.max(24, Math.round(Math.min(w, h) * 0.055));
      ctx.strokeStyle = `rgba(255,255,255,${(ovAlpha * 0.35).toFixed(2)})`;
      ctx.lineWidth = Math.max(1, scaleRef);
      for (let gx = 0; gx < w; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }
    } else if (design.overlayType === 'grain') {
      const rand = seededNoise(99123);
      ctx.fillStyle = `rgba(255,255,255,${(ovAlpha * 0.14).toFixed(2)})`;
      const dotSize = Math.max(1.5, scaleRef * 2);
      for (let i = 0; i < 650; i++) {
        ctx.fillRect(rand() * w, rand() * h, dotSize, dotSize);
      }
    } else if (design.overlayType === 'bokeh') {
      const rand = seededNoise(48271);
      for (let i = 0; i < 18; i++) {
        const bx = rand() * w;
        const by = rand() * h;
        const br = Math.min(w, h) * (0.03 + rand() * 0.08);
        ctx.fillStyle = `rgba(255,255,255,${(ovAlpha * 0.24).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 3. Borders
  if (design.borderStyle !== 'none') {
    const bw = Math.max(2, design.borderWidth * scaleRef);
    const pad = Math.max(18, Math.min(w, h) * 0.035);
    ctx.save();
    ctx.strokeStyle = design.borderColor;
    ctx.lineWidth = bw;

    if (design.borderStyle === 'solid') {
      ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    } else if (design.borderStyle === 'rounded') {
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, Math.min(w, h) * 0.05);
      ctx.stroke();
    } else if (design.borderStyle === 'double' || design.borderStyle === 'luxury-gold') {
      ctx.strokeStyle = design.borderStyle === 'luxury-gold' ? '#fbbf24' : design.borderColor;
      ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
      ctx.lineWidth = Math.max(1.5, bw * 0.45);
      const innerPad = pad + bw * 2.1;
      ctx.strokeRect(innerPad, innerPad, w - innerPad * 2, h - innerPad * 2);
    }
    ctx.restore();
  }

  // 4. Foreground Decorative Shapes, Stickers, Image Layers & Text Layers
  const textFloatDy =
    design.animation?.enabled && design.animation.effect === 'text-float'
      ? Math.sin(phase01 * Math.PI * 2) * 0.025
      : 0;

  for (const layer of design.layers) {
    if (layer.kind === 'shape') drawShapeLayer(ctx, layer, w, h);
    else if (layer.kind === 'sticker') drawStickerLayer(ctx, layer, w, h);
    else if (layer.kind === 'image') await drawImageLayer(ctx, layer, w, h);
    else {
      drawTextLayer(
        ctx,
        textFloatDy !== 0 ? { ...layer, y: layer.y + textFloatDy } : layer,
        w,
        h
      );
    }
  }
}

function renderLiveAnimationOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  design: WallpaperDesign,
  phase01: number
) {
  const anim = design.animation;
  if (!anim?.enabled) return;
  const minDim = Math.min(w, h);
  const color = anim.particleColor || '#38bdf8';
  const twoPi = Math.PI * 2;

  ctx.save();
  if (anim.effect === 'drift-blobs') {
    const blobs = [
      { bx: 0.25, by: 0.3, r: 0.26, ax: 0.12, ay: 0.08, p: 0 },
      { bx: 0.72, by: 0.45, r: 0.3, ax: -0.1, ay: 0.12, p: 2.1 },
      { bx: 0.45, by: 0.75, r: 0.24, ax: 0.14, ay: -0.09, p: 4.2 },
    ];
    for (const b of blobs) {
      const cx = (b.bx + Math.sin(phase01 * twoPi + b.p) * b.ax) * w;
      const cy = (b.by + Math.cos(phase01 * twoPi + b.p) * b.ay) * h;
      const rad = minDim * b.r;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, `${color}55`);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, twoPi);
      ctx.fill();
    }
  } else if (anim.effect === 'aurora-wave') {
    for (let layer = 0; layer < 4; layer++) {
      ctx.beginPath();
      const baseY = h * (0.28 + layer * 0.14);
      ctx.moveTo(0, h);
      for (let step = 0; step <= 24; step++) {
        const px = (step / 24) * w;
        const py =
          baseY +
          Math.sin(phase01 * twoPi + step * 0.35 + layer * 0.9) * minDim * 0.065 +
          Math.cos(phase01 * twoPi - step * 0.2) * minDim * 0.03;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer % 2 === 0 ? `${color}22` : 'rgba(255,255,255,0.06)';
      ctx.fill();
    }
  } else if (anim.effect === 'floating-particles') {
    const rand = seededNoise(7731);
    for (let i = 0; i < 36; i++) {
      const startX = rand();
      const startY = rand();
      const px = ((startX + Math.sin(phase01 * twoPi + i) * 0.03 + 1) % 1) * w;
      const py = ((startY - phase01 + 1) % 1) * h;
      const pr = minDim * (0.004 + rand() * 0.01);
      ctx.fillStyle = `${color}${i % 3 === 0 ? 'cc' : '77'}`;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, twoPi);
      ctx.fill();
    }
  } else if (anim.effect === 'starfield') {
    const rand = seededNoise(5197);
    for (let i = 0; i < 65; i++) {
      const sx = rand() * w;
      const sy = rand() * h;
      const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(phase01 * twoPi + i * 0.7));
      const sr = minDim * (0.0025 + rand() * 0.005) * twinkle;
      ctx.fillStyle = `rgba(255,255,255,${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, twoPi);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  design: WallpaperDesign
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const baseScale =
    design.photoCropMode === 'contain'
      ? Math.min(w / iw, h / ih)
      : Math.max(w / iw, h / ih);
  const finalScale = baseScale * Math.max(0.4, design.photoScale);
  const drawW = iw * finalScale;
  const drawH = ih * finalScale;
  const dx = (w - drawW) / 2 + design.photoOffsetX * w;
  const dy = (h - drawH) / 2 + design.photoOffsetY * h;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

export async function exportDesignToBlob(
  design: WallpaperDesign,
  format: 'png' | 'jpeg' | 'webp',
  resolutionMultiplier = 1
): Promise<{ blob: Blob; width: number; height: number; thumbnailDataUrl: string }> {
  const outW = Math.min(4096, Math.max(100, Math.round(design.width * resolutionMultiplier)));
  const outH = Math.min(4096, Math.max(100, Math.round(design.height * resolutionMultiplier)));

  const exportCanvas = document.createElement('canvas');
  const exportDesign: WallpaperDesign =
    format === 'jpeg' && design.bgMode === 'transparent'
      ? { ...design, bgMode: 'solid', solidColor: design.solidColor || '#020617' }
      : design;
  await renderDesignToCanvas(exportCanvas, exportDesign, outW, outH, 0);

  const mime =
    format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
  const quality = format === 'png' ? undefined : 0.94;

  const blob = await new Promise<Blob>((resolve, reject) => {
    exportCanvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error(`Canvas ${format.toUpperCase()} export failed.`))),
      mime,
      quality
    );
  });

  // Compact JPEG thumbnail for fast IndexedDB & Firestore preview
  const thumbCanvas = document.createElement('canvas');
  const maxThumb = 220;
  const thumbScale = Math.min(maxThumb / outW, maxThumb / outH);
  thumbCanvas.width = Math.max(48, Math.round(outW * thumbScale));
  thumbCanvas.height = Math.max(48, Math.round(outH * thumbScale));
  const tCtx = thumbCanvas.getContext('2d');
  if (tCtx) {
    tCtx.fillStyle = '#020617';
    tCtx.fillRect(0, 0, thumbCanvas.width, thumbCanvas.height);
    tCtx.drawImage(exportCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

  return { blob, width: outW, height: outH, thumbnailDataUrl };
}

export async function exportLiveGifBlob(
  design: WallpaperDesign,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; width: number; height: number; frameCount: number }> {
  const anim = design.animation ?? {
    enabled: true,
    effect: 'aurora-wave',
    speed: 1,
    durationSec: 3,
    fps: 12,
    particleColor: '#38bdf8',
  };
  const durationSec = Math.min(8, Math.max(2, anim.durationSec || 3));
  const fps = Math.min(20, Math.max(8, anim.fps || 12));
  const frameCount = Math.max(12, Math.round(durationSec * fps));
  const delayMs = Math.round(1000 / fps);

  const aspect = design.width / Math.max(1, design.height);
  const maxGifSide = 540;
  const outW = aspect >= 1 ? maxGifSide : Math.max(160, Math.round(maxGifSide * aspect));
  const outH = aspect >= 1 ? Math.max(160, Math.round(maxGifSide / aspect)) : maxGifSide;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable for GIF encoding.');

  const gif = GIFEncoder();
  const activeDesign: WallpaperDesign = {
    ...design,
    animation: { ...anim, enabled: true },
  };

  for (let f = 0; f < frameCount; f++) {
    const phase01 = f / frameCount;
    await renderDesignToCanvas(canvas, activeDesign, outW, outH, phase01);
    const { data } = ctx.getImageData(0, 0, outW, outH);
    const palette = quantize(data, 128);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, outW, outH, { palette, delay: delayMs, repeat: 0 });
    if (onProgress) onProgress(Math.round(((f + 1) / frameCount) * 100));
  }

  gif.finish();
  const bytes = gif.bytes();
  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);
  return {
    blob: new Blob([safeBytes.buffer], { type: 'image/gif' }),
    width: outW,
    height: outH,
    frameCount,
  };
}

export function detectVideoExportSupport(): {
  supported: boolean;
  mimeType: string | null;
  extension: 'mp4' | 'webm' | null;
} {
  if (typeof MediaRecorder === 'undefined') {
    return { supported: false, mimeType: null, extension: null };
  }
  const candidates: Array<{ mime: string; ext: 'mp4' | 'webm' }> = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) {
      return { supported: true, mimeType: c.mime, extension: c.ext };
    }
  }
  return { supported: false, mimeType: null, extension: null };
}

export async function exportLiveVideoBlob(
  design: WallpaperDesign,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; mimeType: string; extension: 'mp4' | 'webm'; width: number; height: number }> {
  const support = detectVideoExportSupport();
  if (!support.supported || !support.mimeType || !support.extension) {
    throw new Error('This browser does not support MediaRecorder video export. Try Animated GIF export instead.');
  }

  const anim = design.animation ?? {
    enabled: true,
    effect: 'aurora-wave',
    speed: 1,
    durationSec: 4,
    fps: 24,
    particleColor: '#38bdf8',
  };
  const durationSec = Math.min(8, Math.max(2, anim.durationSec || 4));
  const fps = Math.min(30, Math.max(15, anim.fps || 24));
  const aspect = design.width / Math.max(1, design.height);
  const maxSide = 1080;
  const outW = ensureEven(aspect >= 1 ? maxSide : Math.max(320, Math.round(maxSide * aspect)));
  const outH = ensureEven(aspect >= 1 ? Math.max(320, Math.round(maxSide / aspect)) : maxSide);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Canvas video capture is unsupported in this browser. Use Animated GIF export instead.');
  }

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: support.mimeType,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const activeDesign: WallpaperDesign = {
    ...design,
    animation: { ...anim, enabled: true },
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: support.mimeType! }));
    };
    recorder.onerror = () => reject(new Error('Video recording interrupted.'));
  });

  recorder.start(200);
  const totalMs = durationSec * 1000;
  const start = performance.now();

  while (true) {
    const elapsed = performance.now() - start;
    const progress = Math.min(1, elapsed / totalMs);
    await renderDesignToCanvas(canvas, activeDesign, outW, outH, (progress * (anim.speed || 1)) % 1);
    if (onProgress) onProgress(Math.round(progress * 100));
    if (elapsed >= totalMs) break;
    await new Promise((r) => window.setTimeout(r, Math.round(1000 / fps)));
  }

  recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  const blob = await stopPromise;
  return {
    blob,
    mimeType: support.mimeType,
    extension: support.extension,
    width: outW,
    height: outH,
  };
}

function ensureEven(n: number): number {
  const r = Math.round(n);
  return r % 2 === 0 ? r : r + 1;
}

export async function exportGalleryItemToBlob(
  item: GalleryWallpaperItem,
  width: number,
  height: number,
  format: 'png' | 'jpeg' | 'webp'
): Promise<Blob> {
  const design: WallpaperDesign = {
    title: item.title,
    category: item.category,
    presetId: width > height ? 'desktop-fhd' : 'android-portrait',
    width,
    height,
    bgMode: 'artwork',
    solidColor: item.palette[0],
    gradientStart: item.palette[0],
    gradientMid: item.palette[1],
    gradientEnd: item.palette[2],
    gradientAngle: 135,
    gradientType: 'linear',
    artworkId: item.id,
    photoScale: 1,
    photoOffsetX: 0,
    photoOffsetY: 0,
    photoCropMode: 'cover',
    photoBrightness: 100,
    photoContrast: 100,
    photoSaturation: 100,
    photoBlur: 0,
    photoFilter: 'none',
    overlayType: 'none',
    overlayOpacity: 0,
    borderStyle: 'none',
    borderColor: '#ffffff',
    borderWidth: 4,
    layers: [],
  };
  const { blob } = await exportDesignToBlob(design, format, 1);
  return blob;
}
