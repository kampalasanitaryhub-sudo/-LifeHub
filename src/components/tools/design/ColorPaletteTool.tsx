import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { ColorHarmonyMode } from '../../../types/graphicDesign';
import {
  contrastTextColor,
  extractDominantColorsFromPixels,
  generateHarmonyPalette,
  hexToRgb,
  normalizeHex,
  rgbToHsl,
} from '../../../utils/graphicDesignRenderer';
import { useWorkspace } from '../../../context/WorkspaceContext';

const HARMONY_MODES: Array<{ id: ColorHarmonyMode; label: string; desc: string }> = [
  { id: 'complementary', label: 'Complementary', desc: 'Opposite sides of the color wheel' },
  { id: 'analogous', label: 'Analogous', desc: 'Neighboring hues for smooth flow' },
  { id: 'triadic', label: 'Triadic', desc: '3 evenly spaced vibrant accents' },
  { id: 'split-complementary', label: 'Split Comp.', desc: 'High contrast with softer balance' },
  { id: 'tetradic', label: 'Tetradic', desc: '4-point rich editorial balance' },
  { id: 'monochromatic', label: 'Monochromatic', desc: 'Tints & shades of one hue' },
  { id: 'random', label: 'Randomize', desc: 'Fresh harmonious discovery' },
];

export const ColorPaletteTool: React.FC = () => {
  const { savedColorPalettes, saveColorPalette, deleteColorPalette } = useWorkspace();

  const [baseHex, setBaseHex] = useState<string>('#2563EB');
  const [hexDraft, setHexDraft] = useState<string>('#2563EB');
  const [mode, setMode] = useState<ColorHarmonyMode>('complementary');
  const [colors, setColors] = useState<string[]>(() =>
    generateHarmonyPalette('#2563EB', 'complementary')
  );
  const [lockedIndices, setLockedIndices] = useState<Set<number>>(new Set());
  const [paletteName, setPaletteName] = useState<string>('Deep Navy & Sky Studio');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [extractBusy, setExtractBusy] = useState(false);
  const [extractedPreviewUrl, setExtractedPreviewUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const regenerate = (nextBase = baseHex, nextMode = mode) => {
    const updated = generateHarmonyPalette(nextBase, nextMode, lockedIndices, colors, 5);
    setColors(updated);
  };

  const handleModeChange = (nextMode: ColorHarmonyMode) => {
    setMode(nextMode);
    if (nextMode === 'random') {
      const next = generateHarmonyPalette(baseHex, 'random', lockedIndices, colors, 5);
      setColors(next);
      if (!lockedIndices.has(0) && next[0]) {
        setBaseHex(next[0]);
        setHexDraft(next[0]);
      }
    } else {
      regenerate(baseHex, nextMode);
    }
  };

  const handleBaseColorPick = (rawHex: string) => {
    const clean = normalizeHex(rawHex);
    setBaseHex(clean);
    setHexDraft(clean);
    const updated = generateHarmonyPalette(clean, mode, lockedIndices, colors, 5);
    setColors(updated);
  };

  const toggleLock = (idx: number) => {
    setLockedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const updateSwatchHex = (idx: number, rawHex: string) => {
    const norm = normalizeHex(rawHex);
    setColors((prev) => prev.map((c, i) => (i === idx ? norm : c)));
  };

  const copyCode = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setStatusMessage(`Copied: ${value}`);
    }
  };

  const handleExtractFromImage = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setExtractBusy(true);
    setStatusMessage(null);
    const url = URL.createObjectURL(file);
    setExtractedPreviewUrl(url);

    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 160;
        const scale = Math.min(maxSide / img.naturalWidth, maxSide / img.naturalHeight, 1);
        const w = Math.max(16, Math.round(img.naturalWidth * scale));
        const h = Math.max(16, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const extracted = extractDominantColorsFromPixels(imgData.data, 5);
        if (extracted.length > 0) {
          const merged = extracted.map((hex, idx) =>
            lockedIndices.has(idx) && colors[idx] ? colors[idx] : hex
          );
          while (merged.length < 5) {
            merged.push(colors[merged.length] || '#3B82F6');
          }
          setColors(merged.slice(0, 5));
          if (!lockedIndices.has(0) && merged[0]) {
            setBaseHex(merged[0]);
            setHexDraft(merged[0]);
          }
          setPaletteName(file.name.replace(/\.[^.]+$/, '') || 'Extracted Image Palette');
          setStatusMessage(`Extracted ${extracted.length} dominant colors from "${file.name}".`);
        }
      } finally {
        setExtractBusy(false);
      }
    };
    img.onerror = () => {
      setExtractBusy(false);
      setStatusMessage('Could not decode uploaded image.');
    };
    img.src = url;
  };

  const handleSaveFavorite = async () => {
    await saveColorPalette({
      id: `pal_${Date.now()}`,
      title: paletteName.trim() || `${mode} Palette`,
      mode,
      baseHex,
      colors,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  };

  const swatchDetails = useMemo(
    () =>
      colors.map((hex) => {
        const rgb = hexToRgb(hex);
        const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
        return {
          hex,
          rgbStr: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
          hslStr: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
          textCol: contrastTextColor(hex),
        };
      }),
    [colors]
  );

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold">
              <span>Base Color</span>
              <input
                type="color"
                value={baseHex}
                onChange={(e) => handleBaseColorPick(e.target.value)}
                className="h-7 w-9 rounded cursor-pointer"
              />
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => {
                  setHexDraft(e.target.value);
                  if (/^#?[0-9A-Fa-f]{6}$/.test(e.target.value.trim())) {
                    handleBaseColorPick(e.target.value);
                  }
                }}
                className="w-20 bg-transparent font-mono uppercase focus:outline-none"
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold hover:border-blue-500">
              <ImageIcon className="h-4 w-4 text-blue-500" />
              <span>{extractBusy ? 'Extracting...' : 'Extract from Image'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleExtractFromImage(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => regenerate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Generate Unlocked</span>
            </button>
            <button
              type="button"
              onClick={() =>
                copyCode(
                  colors.map((c, i) => `--color-${i + 1}: ${c};`).join('\n'),
                  'css-all'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500"
            >
              {copiedKey === 'css-all' ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>Copy CSS</span>
            </button>
          </div>
        </div>

        {/* Harmony Mode Selector */}
        <div className="flex flex-wrap gap-1.5">
          {HARMONY_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => handleModeChange(m.id)}
              title={m.desc}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                mode === m.id
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {statusMessage && (
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{statusMessage}</p>
        )}
      </div>

      {/* Interactive 5-Swatch Studio Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {swatchDetails.map((sw, idx) => {
          const isLocked = lockedIndices.has(idx);
          return (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
            >
              <div
                className="h-40 sm:h-48 p-3 flex flex-col justify-between transition-colors"
                style={{ backgroundColor: sw.hex, color: sw.textCol }}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => toggleLock(idx)}
                    title={isLocked ? 'Unlock swatch' : 'Lock swatch during regeneration'}
                    className="rounded-lg px-2 py-1 text-xs font-semibold backdrop-blur-md bg-black/20 text-white hover:bg-black/35 inline-flex items-center gap-1"
                  >
                    {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                    <span>{isLocked ? 'Locked' : 'Lock'}</span>
                  </button>
                  <input
                    type="color"
                    value={sw.hex}
                    onChange={(e) => updateSwatchHex(idx, e.target.value)}
                    aria-label={`Adjust swatch ${idx + 1}`}
                    className="h-7 w-7 rounded-md cursor-pointer border border-white/40 bg-transparent"
                  />
                </div>
                <div className="font-mono text-lg font-bold tracking-tight">{sw.hex}</div>
              </div>

              <div className="p-3 space-y-1.5 text-xs">
                {[
                  { label: 'HEX', val: sw.hex, key: `hex_${idx}` },
                  { label: 'RGB', val: sw.rgbStr, key: `rgb_${idx}` },
                  { label: 'HSL', val: sw.hslStr, key: `hsl_${idx}` },
                ].map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => copyCode(row.val, row.key)}
                    className="w-full flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition text-left"
                  >
                    <span className="text-[10px] font-bold text-slate-400">{row.label}</span>
                    <span className="font-mono text-[11px] truncate text-slate-800 dark:text-slate-200 flex-1">
                      {row.val}
                    </span>
                    {copiedKey === row.key ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Save Palette + Image Reference Preview */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={paletteName}
              onChange={(e) => setPaletteName(e.target.value)}
              placeholder="Name this color palette..."
              className="flex-1 min-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold"
            />
            <button
              type="button"
              onClick={handleSaveFavorite}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Save Favourite Palette</span>
            </button>
          </div>

          {savedColorPalettes.length > 0 ? (
            <div className="space-y-2 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Saved Favourite Palettes ({savedColorPalettes.length})
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {savedColorPalettes.map((pal) => (
                  <div
                    key={pal.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-950/70"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setColors(pal.colors);
                        setPaletteName(pal.title);
                        setBaseHex(pal.baseHex || pal.colors[0] || '#2563EB');
                        setHexDraft(pal.baseHex || pal.colors[0] || '#2563EB');
                        setLockedIndices(new Set());
                      }}
                      className="min-w-0 flex-1 text-left space-y-1.5"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {pal.title}
                      </div>
                      <div className="flex h-5 rounded-md overflow-hidden border border-slate-300 dark:border-slate-700">
                        {pal.colors.map((c, idx) => (
                          <span key={idx} className="flex-1" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteColorPalette(pal.id)}
                      aria-label={`Delete palette ${pal.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Save your favorite color harmonies above to apply them directly inside Logo Maker, Posters, Flyers, and Social Designers.
            </p>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-center items-center text-center min-h-[160px]">
          {extractedPreviewUrl ? (
            <img
              src={extractedPreviewUrl}
              alt="Source image used for color extraction"
              className="max-h-40 w-full object-contain rounded-xl"
            />
          ) : (
            <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <ImageIcon className="h-6 w-6 mx-auto text-blue-500 opacity-80" />
              <div className="font-semibold">Image Palette Extractor</div>
              <p>Upload a brand photo or inspiration shot to extract dominant brand hex colors.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
