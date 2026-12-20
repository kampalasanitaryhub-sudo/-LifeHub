import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { CvResumeBuilder } from './CvResumeBuilder';
import {
  heroStudioPrism,
  wallpaperAlpineDawn,
  wallpaperCoastalHorizon,
} from '../../assets/images';

export type CreativeExtendedToolId =
  | 'cv-resume-builder'
  | 'business-card-designer'
  | 'wedding-invitation-designer'
  | 'birthday-invitation-designer'
  | 'youtube-banner-maker'
  | 'instagram-post-designer'
  | 'photo-collage-maker'
  | 'certificate-maker';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: CanvasTextAlign = 'left'
): number {
  ctx.textAlign = align;
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

const CARD_PALETTES = [
  { name: 'Navy & Blue', bg: '#0F172A', accent: '#3B82F6', text: '#F8FAFC' },
  { name: 'Ivory & Gold', bg: '#FAF7F2', accent: '#B45309', text: '#1C1917' },
  { name: 'Emerald & Cream', bg: '#064E3B', accent: '#34D399', text: '#ECFDF5' },
  { name: 'Crisp White', bg: '#FFFFFF', accent: '#2563EB', text: '#0F172A' },
];

export const CreativeExtendedTools: React.FC<{ toolId: CreativeExtendedToolId }> = ({ toolId }) => {
  // Canvas designer shared states
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paletteIdx, setPaletteIdx] = useState(0);
  const palette = CARD_PALETTES[paletteIdx];

  // Business card
  const [bcName, setBcName] = useState('Samuel Okello');
  const [bcRole, setBcRole] = useState('Managing Architect');
  const [bcCompany, setBcCompany] = useState('Studio Horizon');
  const [bcPhone, setBcPhone] = useState('+256 700 123 456');
  const [bcEmail, setBcEmail] = useState('hello@studiohorizon.example');
  const [bcWeb, setBcWeb] = useState('www.studiohorizon.example');

  // Wedding & Birthday
  const [invTitle, setInvTitle] = useState(
    toolId === 'wedding-invitation-designer' ? 'Together With Their Families' : 'You Are Invited'
  );
  const [invNames, setInvNames] = useState(
    toolId === 'wedding-invitation-designer' ? 'Amina & David' : 'Maya’s 25th Birthday'
  );
  const [invDate, setInvDate] = useState('Saturday, 12 December 2026 · 4:00 PM');
  const [invVenue, setInvVenue] = useState('Botanical Conservatory Courtyard, Garden Avenue');
  const [invNote, setInvNote] = useState(
    toolId === 'wedding-invitation-designer'
      ? 'Dinner and dancing to follow · RSVP by November 25'
      : 'Music, dinner & rooftop celebration · Smart casual'
  );

  // YouTube Banner & Instagram Post
  const [socialHeading, setSocialHeading] = useState(
    toolId === 'youtube-banner-maker' ? 'NORTH STUDIO' : 'Five Daily Habits That Save 4 Hours Every Week'
  );
  const [socialSub, setSocialSub] = useState(
    toolId === 'youtube-banner-maker'
      ? 'Practical Design, Tech Tutorials & Weekly Workflows · New Videos Every Thursday'
      : 'Start with a focused 15-minute morning checklist and batch similar tasks together.'
  );
  const [socialHandle, setSocialHandle] = useState('@northstudio');
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [igRatio, setIgRatio] = useState<'square' | 'portrait'>('square');
  const [backdropSrc, setBackdropSrc] = useState<string>(
    toolId === 'youtube-banner-maker' ? wallpaperCoastalHorizon : wallpaperAlpineDawn
  );

  // Certificate Maker
  const [certHeading, setCertHeading] = useState('Certificate of Achievement');
  const [certRecipient, setCertRecipient] = useState('Elena Rostova');
  const [certBody, setCertBody] = useState(
    'In recognition of outstanding completion of the Modern Web Productivity & Design Workshop with distinction.'
  );
  const [certIssuer, setCertIssuer] = useState('LifeHub Learning Academy');
  const [certDate, setCertDate] = useState('November 15, 2026');
  const [certSigner, setCertSigner] = useState('Director of Programs');

  // Photo Collage Maker
  const [collagePhotos, setCollagePhotos] = useState<Array<{ id: string; url: string; img: HTMLImageElement }>>([]);
  const [collageLayout, setCollageLayout] = useState<'2-up' | '3-up' | '4-grid' | '6-grid'>('4-grid');
  const [collageGap, setCollageGap] = useState(16);
  const [collageBg, setCollageBg] = useState('#0F172A');
  const [collageError, setCollageError] = useState<string | null>(null);

  useEffect(() => {
    if (toolId === 'wedding-invitation-designer') {
      setPaletteIdx(1);
      setInvTitle('Together With Their Families');
      setInvNames('Amina & David');
      setInvNote('Dinner and dancing to follow · RSVP by November 25');
    } else if (toolId === 'birthday-invitation-designer') {
      setPaletteIdx(0);
      setInvTitle('Celebrate With Us');
      setInvNames('Maya’s 25th Birthday');
      setInvNote('Music, dinner & rooftop celebration · Smart casual');
    } else if (toolId === 'youtube-banner-maker') {
      setSocialHeading('NORTH STUDIO');
      setSocialSub('Practical Design, Tech Tutorials & Weekly Workflows · New Videos Every Thursday');
      setBackdropSrc(wallpaperCoastalHorizon);
    } else if (toolId === 'instagram-post-designer') {
      setSocialHeading('Five Daily Habits That Save 4 Hours Every Week');
      setSocialSub('Start with a focused 15-minute morning checklist and batch similar tasks together.');
      setBackdropSrc(wallpaperAlpineDawn);
    }
  }, [toolId]);

  const drawCanvas = (includeGuide = true) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (toolId === 'business-card-designer') {
      const w = 1050;
      const h = 600;
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);

      // Left architectural accent strip
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 0, 24, h);
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.arc(w - 80, 120, 240, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = palette.text;
      ctx.textAlign = 'left';
      ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(bcName || 'Your Name', 88, 175);

      ctx.fillStyle = palette.accent;
      ctx.font = '600 24px "DM Sans", sans-serif';
      ctx.fillText(bcRole || 'Job Title', 88, 222);

      ctx.fillStyle = palette.text;
      ctx.globalAlpha = 0.7;
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText((bcCompany || 'Company').toUpperCase(), 88, 285);
      ctx.globalAlpha = 1;

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(88, 345);
      ctx.lineTo(w - 88, 345);
      ctx.stroke();

      ctx.fillStyle = palette.text;
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText(bcPhone, 88, 410);
      ctx.fillText(bcEmail, 88, 452);
      ctx.fillText(bcWeb, 88, 494);
      return;
    }

    if (toolId === 'wedding-invitation-designer' || toolId === 'birthday-invitation-designer') {
      const w = 1200;
      const h = 1600;
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(72, 72, w - 144, h - 144);
      ctx.lineWidth = 2;
      ctx.strokeRect(96, 96, w - 192, h - 192);

      ctx.fillStyle = palette.accent;
      ctx.textAlign = 'center';
      ctx.font = '600 28px "DM Sans", sans-serif';
      ctx.fillText(invTitle.toUpperCase(), w / 2, 340);

      ctx.fillStyle = palette.text;
      ctx.font = '800 84px "Plus Jakarta Sans", sans-serif';
      const afterNames = wrapCanvasText(ctx, invNames, w / 2, 540, w - 280, 102, 'center');

      ctx.fillStyle = palette.accent;
      ctx.fillRect(w / 2 - 70, afterNames + 30, 140, 4);

      ctx.fillStyle = palette.text;
      ctx.font = '600 34px "DM Sans", sans-serif';
      const afterDate = wrapCanvasText(ctx, invDate, w / 2, afterNames + 140, w - 300, 48, 'center');

      ctx.globalAlpha = 0.85;
      ctx.font = '500 30px "DM Sans", sans-serif';
      wrapCanvasText(ctx, invVenue, w / 2, afterDate + 40, w - 320, 44, 'center');

      ctx.globalAlpha = 0.72;
      ctx.font = '500 26px "DM Sans", sans-serif';
      wrapCanvasText(ctx, invNote, w / 2, 1340, w - 320, 38, 'center');
      ctx.globalAlpha = 1;
      return;
    }

    if (toolId === 'youtube-banner-maker') {
      const w = 2560;
      const h = 1440;
      canvas.width = w;
      canvas.height = h;

      const paintBanner = (img?: HTMLImageElement) => {
        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, w, h);
        if (img) {
          const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
          ctx.drawImage(
            img,
            (w - img.naturalWidth * scale) / 2,
            (h - img.naturalHeight * scale) / 2,
            img.naturalWidth * scale,
            img.naturalHeight * scale
          );
          ctx.fillStyle = 'rgba(11, 17, 32, 0.58)';
          ctx.fillRect(0, 0, w, h);
        }

        // Safe zone center: 1546 x 423 centered inside 2560 x 1440
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.font = '800 108px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(socialHeading || 'CHANNEL NAME', w / 2, h / 2 - 20);

        ctx.fillStyle = '#93C5FD';
        ctx.font = '500 38px "DM Sans", sans-serif';
        ctx.fillText(socialSub, w / 2, h / 2 + 64);

        if (includeGuide && showSafeZone) {
          const sx = (w - 1546) / 2;
          const sy = (h - 423) / 2;
          ctx.save();
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)';
          ctx.setLineDash([16, 12]);
          ctx.lineWidth = 4;
          ctx.strokeRect(sx, sy, 1546, 423);
          ctx.fillStyle = 'rgba(59, 130, 246, 0.9)';
          ctx.font = '600 24px "DM Sans", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('Mobile & Desktop Safe Area (1546 × 423)', sx + 14, sy - 14);
          ctx.restore();
        }
      };

      if (backdropSrc) {
        const img = new Image();
        img.onload = () => paintBanner(img);
        img.onerror = () => paintBanner();
        img.src = backdropSrc;
      } else {
        paintBanner();
      }
      return;
    }

    if (toolId === 'instagram-post-designer') {
      const w = 1080;
      const h = igRatio === 'square' ? 1080 : 1350;
      canvas.width = w;
      canvas.height = h;

      const paintIg = (img?: HTMLImageElement) => {
        ctx.fillStyle = palette.bg;
        ctx.fillRect(0, 0, w, h);
        if (img) {
          const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
          ctx.drawImage(
            img,
            (w - img.naturalWidth * scale) / 2,
            (h - img.naturalHeight * scale) / 2,
            img.naturalWidth * scale,
            img.naturalHeight * scale
          );
          ctx.fillStyle = 'rgba(11, 17, 32, 0.62)';
          ctx.fillRect(0, 0, w, h);
        }
        const pad = 96;
        ctx.fillStyle = palette.accent;
        ctx.fillRect(pad, pad, 84, 8);

        ctx.fillStyle = img ? '#FFFFFF' : palette.text;
        ctx.font = '800 68px "Plus Jakarta Sans", sans-serif';
        const nextY = wrapCanvasText(ctx, socialHeading, pad, pad + 110, w - pad * 2, 82);

        ctx.globalAlpha = 0.88;
        ctx.font = '500 34px "DM Sans", sans-serif';
        wrapCanvasText(ctx, socialSub, pad, nextY + 34, w - pad * 2, 48);

        ctx.globalAlpha = 0.75;
        ctx.font = '600 26px "DM Sans", sans-serif';
        ctx.fillText(socialHandle, pad, h - pad);
        ctx.globalAlpha = 1;
      };

      if (backdropSrc) {
        const img = new Image();
        img.onload = () => paintIg(img);
        img.onerror = () => paintIg();
        img.src = backdropSrc;
      } else {
        paintIg();
      }
      return;
    }

    if (toolId === 'certificate-maker') {
      const w = 1600;
      const h = 1130;
      canvas.width = w;
      canvas.height = h;

      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(48, 48, w - 96, h - 96);
      ctx.lineWidth = 2;
      ctx.strokeRect(72, 72, w - 144, h - 144);

      ctx.textAlign = 'center';
      ctx.fillStyle = palette.accent;
      ctx.font = '700 26px "DM Sans", sans-serif';
      ctx.fillText(certIssuer.toUpperCase(), w / 2, 185);

      ctx.fillStyle = palette.text;
      ctx.font = '800 66px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(certHeading, w / 2, 290);

      ctx.globalAlpha = 0.7;
      ctx.font = '500 28px "DM Sans", sans-serif';
      ctx.fillText('THIS CERTIFICATE IS PROUDLY PRESENTED TO', w / 2, 390);
      ctx.globalAlpha = 1;

      ctx.fillStyle = palette.accent;
      ctx.font = '800 76px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(certRecipient, w / 2, 510);

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 280, 545);
      ctx.lineTo(w / 2 + 280, 545);
      ctx.stroke();

      ctx.fillStyle = palette.text;
      ctx.font = '500 30px "DM Sans", sans-serif';
      wrapCanvasText(ctx, certBody, w / 2, 635, 1080, 46, 'center');

      // Footer signature & date
      ctx.textAlign = 'left';
      ctx.font = '600 24px "DM Sans", sans-serif';
      ctx.fillText(certDate, 220, 930);
      ctx.strokeStyle = palette.text;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(200, 955);
      ctx.lineTo(520, 955);
      ctx.moveTo(w - 520, 955);
      ctx.lineTo(w - 200, 955);
      ctx.stroke();
      ctx.globalAlpha = 0.75;
      ctx.font = '500 20px "DM Sans", sans-serif';
      ctx.fillText('DATE', 220, 990);
      ctx.textAlign = 'right';
      ctx.fillText(certSigner.toUpperCase(), w - 220, 990);
      ctx.globalAlpha = 1;

      // Seal emblem
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(w / 2, 920, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.bg;
      ctx.textAlign = 'center';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('AWARD', w / 2, 928);
      return;
    }

    if (toolId === 'photo-collage-maker') {
      const w = 1600;
      const h = 1200;
      canvas.width = w;
      canvas.height = h;
      ctx.fillStyle = collageBg;
      ctx.fillRect(0, 0, w, h);

      const g = collageGap;
      const slots: Array<{ x: number; y: number; w: number; h: number }> = [];
      if (collageLayout === '2-up') {
        const sw = (w - g * 3) / 2;
        const sh = h - g * 2;
        slots.push({ x: g, y: g, w: sw, h: sh }, { x: g * 2 + sw, y: g, w: sw, h: sh });
      } else if (collageLayout === '3-up') {
        const leftW = (w - g * 3) * 0.56;
        const rightW = w - g * 3 - leftW;
        const rightH = (h - g * 3) / 2;
        slots.push(
          { x: g, y: g, w: leftW, h: h - g * 2 },
          { x: g * 2 + leftW, y: g, w: rightW, h: rightH },
          { x: g * 2 + leftW, y: g * 2 + rightH, w: rightW, h: rightH }
        );
      } else if (collageLayout === '4-grid') {
        const sw = (w - g * 3) / 2;
        const sh = (h - g * 3) / 2;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            slots.push({ x: g + c * (sw + g), y: g + r * (sh + g), w: sw, h: sh });
          }
        }
      } else {
        const sw = (w - g * 4) / 3;
        const sh = (h - g * 3) / 2;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 3; c++) {
            slots.push({ x: g + c * (sw + g), y: g + r * (sh + g), w: sw, h: sh });
          }
        }
      }

      slots.forEach((slot, idx) => {
        const photo = collagePhotos[idx];
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 16);
        ctx.clip();
        if (photo) {
          const img = photo.img;
          const scale = Math.max(slot.w / img.naturalWidth, slot.h / img.naturalHeight);
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          ctx.drawImage(img, slot.x + (slot.w - dw) / 2, slot.y + (slot.h - dh) / 2, dw, dh);
        } else {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
          ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
          ctx.textAlign = 'center';
          ctx.font = '600 24px "DM Sans", sans-serif';
          ctx.fillText(`Photo Slot ${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2);
        }
        ctx.restore();
      });
    }
  };

  useEffect(() => {
    if (toolId !== 'cv-resume-builder') {
      drawCanvas(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    toolId,
    paletteIdx,
    bcName,
    bcRole,
    bcCompany,
    bcPhone,
    bcEmail,
    bcWeb,
    invTitle,
    invNames,
    invDate,
    invVenue,
    invNote,
    socialHeading,
    socialSub,
    socialHandle,
    showSafeZone,
    igRatio,
    backdropSrc,
    certHeading,
    certRecipient,
    certBody,
    certIssuer,
    certDate,
    certSigner,
    collagePhotos,
    collageLayout,
    collageGap,
    collageBg,
  ]);

  const downloadCanvasPng = () => {
    if (toolId === 'youtube-banner-maker') {
      drawCanvas(false);
    }
    window.setTimeout(() => {
      const c = canvasRef.current;
      if (!c) return;
      const a = document.createElement('a');
      a.download = `${toolId}-lifehub.png`;
      a.href = c.toDataURL('image/png');
      a.click();
      if (toolId === 'youtube-banner-maker') {
        drawCanvas(true);
      }
    }, 60);
  };

  if (toolId === 'cv-resume-builder') {
    return <CvResumeBuilder />;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        {toolId !== 'photo-collage-maker' && (
          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Color Palette
            </span>
            <div className="flex flex-wrap gap-2">
              {CARD_PALETTES.map((p, idx) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setPaletteIdx(idx)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    paletteIdx === idx
                      ? 'border-blue-600 ring-1 ring-blue-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ background: p.bg }}
                  />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {toolId === 'business-card-designer' && (
          <div className="space-y-3">
            {[
              { label: 'Full Name', val: bcName, set: setBcName },
              { label: 'Title / Role', val: bcRole, set: setBcRole },
              { label: 'Company', val: bcCompany, set: setBcCompany },
              { label: 'Phone', val: bcPhone, set: setBcPhone },
              { label: 'Email', val: bcEmail, set: setBcEmail },
              { label: 'Website', val: bcWeb, set: setBcWeb },
            ].map((f) => (
              <label key={f.label} className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{f.label}</span>
                <input
                  type="text"
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
            ))}
          </div>
        )}

        {(toolId === 'wedding-invitation-designer' || toolId === 'birthday-invitation-designer') && (
          <div className="space-y-3">
            {[
              { label: 'Header / Lead-In', val: invTitle, set: setInvTitle },
              {
                label: toolId === 'wedding-invitation-designer' ? 'Couple Names' : 'Celebration Title',
                val: invNames,
                set: setInvNames,
              },
              { label: 'Date & Time', val: invDate, set: setInvDate },
              { label: 'Venue / Address', val: invVenue, set: setInvVenue },
              { label: 'RSVP / Note', val: invNote, set: setInvNote },
            ].map((f) => (
              <label key={f.label} className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{f.label}</span>
                <input
                  type="text"
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
            ))}
          </div>
        )}

        {(toolId === 'youtube-banner-maker' || toolId === 'instagram-post-designer') && (
          <div className="space-y-3">
            {toolId === 'instagram-post-designer' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIgRatio('square')}
                  className={`rounded-lg border py-2 text-xs font-semibold ${
                    igRatio === 'square'
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Square (1080×1080)
                </button>
                <button
                  type="button"
                  onClick={() => setIgRatio('portrait')}
                  className={`rounded-lg border py-2 text-xs font-semibold ${
                    igRatio === 'portrait'
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Portrait (1080×1350)
                </button>
              </div>
            )}
            <label className="block">
              <span className="text-xs font-medium">Headline</span>
              <input
                type="text"
                value={socialHeading}
                onChange={(e) => setSocialHeading(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium">Subheadline / Schedule</span>
              <textarea
                rows={2}
                value={socialSub}
                onChange={(e) => setSocialSub(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </label>
            {toolId === 'instagram-post-designer' && (
              <label className="block">
                <span className="text-xs font-medium">Account Handle</span>
                <input
                  type="text"
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Solid Color', src: '' },
                { label: 'Coastal', src: wallpaperCoastalHorizon },
                { label: 'Alpine', src: wallpaperAlpineDawn },
                { label: 'Studio', src: heroStudioPrism },
              ].map((bg) => (
                <button
                  key={bg.label}
                  type="button"
                  onClick={() => setBackdropSrc(bg.src)}
                  className={`rounded-lg border px-2.5 py-1 text-xs ${
                    backdropSrc === bg.src
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {bg.label}
                </button>
              ))}
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium">
                <Upload className="h-3.5 w-3.5" /> Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setBackdropSrc(URL.createObjectURL(f));
                  }}
                />
              </label>
            </div>
            {toolId === 'youtube-banner-maker' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSafeZone}
                  onChange={(e) => setShowSafeZone(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                <span>Show mobile/desktop safe-area guide (excluded on export)</span>
              </label>
            )}
          </div>
        )}

        {toolId === 'certificate-maker' && (
          <div className="space-y-3">
            {[
              { label: 'Issuing Organization', val: certIssuer, set: setCertIssuer },
              { label: 'Certificate Title', val: certHeading, set: setCertHeading },
              { label: 'Recipient Name', val: certRecipient, set: setCertRecipient },
              { label: 'Date', val: certDate, set: setCertDate },
              { label: 'Signatory Title', val: certSigner, set: setCertSigner },
            ].map((f) => (
              <label key={f.label} className="block">
                <span className="text-xs font-medium">{f.label}</span>
                <input
                  type="text"
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
            ))}
            <label className="block">
              <span className="text-xs font-medium">Citation / Description</span>
              <textarea
                rows={3}
                value={certBody}
                onChange={(e) => setCertBody(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        {toolId === 'photo-collage-maker' && (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-5 text-center hover:border-blue-500">
              <Upload className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              <span className="mt-1.5 text-xs font-semibold">
                Upload 2 to 6 Photos ({collagePhotos.length}/6 added)
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  setCollageError(null);
                  const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
                  const files = Array.from(e.target.files || []).slice(0, 6);
                  for (const file of files) {
                    if (!file.type.startsWith('image/')) {
                      setCollageError('Only image files are supported.');
                      continue;
                    }
                    if (file.size > MAX_IMAGE_BYTES) {
                      setCollageError(`"${file.name}" exceeds the 50 MB browser safety limit.`);
                      continue;
                    }
                    const url = URL.createObjectURL(file);
                    const img = new Image();
                    img.onload = () => {
                      setCollagePhotos((prev) =>
                        [...prev, { id: `${Date.now()}_${Math.random()}`, url, img }].slice(0, 6)
                      );
                    };
                    img.onerror = () => setCollageError(`Could not decode "${file.name}".`);
                    img.src = url;
                  }
                }}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: '2-up', label: '2-Up Split' },
                  { id: '3-up', label: '3-Up Editorial' },
                  { id: '4-grid', label: '4-Up Grid' },
                  { id: '6-grid', label: '6-Up Mosaic' },
                ] as const
              ).map((lay) => (
                <button
                  key={lay.id}
                  type="button"
                  onClick={() => setCollageLayout(lay.id)}
                  className={`rounded-lg border py-2 text-xs font-semibold ${
                    collageLayout === lay.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {lay.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span>Spacing ({collageGap}px)</span>
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={collageGap}
                  onChange={(e) => setCollageGap(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </label>
              <label className="block text-xs">
                <span>Background</span>
                <input
                  type="color"
                  value={collageBg}
                  onChange={(e) => setCollageBg(e.target.value)}
                  className="mt-1 h-8 w-full rounded cursor-pointer"
                />
              </label>
            </div>

            {collagePhotos.length > 0 && (
              <button
                type="button"
                onClick={() => setCollagePhotos([])}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Clear All Photos
              </button>
            )}
            {collageError && <p className="text-xs text-rose-500">{collageError}</p>}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={downloadCanvasPng}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" /> Download PNG
          </button>
          <button
            type="button"
            onClick={() => {
              setPaletteIdx(0);
              if (toolId === 'photo-collage-maker') {
                setCollagePhotos([]);
                setCollageGap(16);
                setCollageLayout('4-grid');
                setCollageBg('#0F172A');
                setCollageError(null);
              } else if (toolId === 'business-card-designer') {
                setBcName('Samuel Okello');
                setBcRole('Managing Architect');
                setBcCompany('Studio Horizon');
                setBcPhone('+256 700 123 456');
                setBcEmail('hello@studiohorizon.example');
                setBcWeb('www.studiohorizon.example');
              } else if (toolId === 'wedding-invitation-designer') {
                setPaletteIdx(1);
                setInvTitle('Together With Their Families');
                setInvNames('Amina & David');
                setInvDate('Saturday, 12 December 2026 · 4:00 PM');
                setInvVenue('Botanical Conservatory Courtyard, Garden Avenue');
                setInvNote('Dinner and dancing to follow · RSVP by November 25');
              } else if (toolId === 'birthday-invitation-designer') {
                setInvTitle('Celebrate With Us');
                setInvNames('Maya’s 25th Birthday');
                setInvDate('Saturday, 12 December 2026 · 4:00 PM');
                setInvVenue('Botanical Conservatory Courtyard, Garden Avenue');
                setInvNote('Music, dinner & rooftop celebration · Smart casual');
              } else if (toolId === 'youtube-banner-maker') {
                setSocialHeading('NORTH STUDIO');
                setSocialSub('Practical Design, Tech Tutorials & Weekly Workflows · New Videos Every Thursday');
                setBackdropSrc(wallpaperCoastalHorizon);
                setShowSafeZone(true);
              } else if (toolId === 'instagram-post-designer') {
                setSocialHeading('Five Daily Habits That Save 4 Hours Every Week');
                setSocialSub('Start with a focused 15-minute morning checklist and batch similar tasks together.');
                setSocialHandle('@northstudio');
                setIgRatio('square');
                setBackdropSrc(wallpaperAlpineDawn);
              } else if (toolId === 'certificate-maker') {
                setCertIssuer('LifeHub Learning Academy');
                setCertRecipient('Elena Rostova');
                setCertHeading('Certificate of Achievement');
                setCertBody('In recognition of outstanding completion of the Modern Web Productivity & Design Workshop with distinction.');
                setCertDate('November 15, 2026');
                setCertSigner('Director of Programs');
              }
              drawCanvas(true);
            }}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Reset designer"
            title="Reset"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-6 flex items-center justify-center min-h-[380px]">
          <canvas
            ref={canvasRef}
            className="max-h-[500px] w-auto max-w-full rounded-lg shadow-sm"
          />
        </div>
      </div>
    </div>
  );
};
