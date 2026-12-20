import React, { useMemo, useState } from 'react';
import { Check, Copy, Pipette, RotateCcw, ShieldCheck } from 'lucide-react';
import type { RgbaColor } from '../../../types/developer';
import {
  computeColorFormats,
  generateColorPalettes,
  parseColorString,
} from '../../../utils/developerEngines';

const DEFAULT_COLOR: RgbaColor = { r: 37, g: 99, b: 235, a: 1 };

export const ColorCodeConverterTool: React.FC = () => {
  const [rgba, setRgba] = useState<RgbaColor>(DEFAULT_COLOR);
  const [codeInput, setCodeInput] = useState<string>('#2563EB');
  const [parseError, setParseError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const formats = useMemo(() => computeColorFormats(rgba), [rgba]);
  const palettes = useMemo(() => generateColorPalettes(rgba), [rgba]);

  const applyRgba = (next: RgbaColor, syncText = true) => {
    setRgba(next);
    setParseError(null);
    if (syncText) {
      const f = computeColorFormats(next);
      setCodeInput(next.a < 1 ? f.rgbaString : f.hex);
    }
  };

  const handleCodeInputChange = (val: string) => {
    setCodeInput(val);
    const parsed = parseColorString(val);
    if (parsed) {
      setRgba(parsed);
      setParseError(null);
    } else if (val.trim()) {
      setParseError('Enter a valid HEX (#2563EB), RGB/RGBA, HSL/HSLA, or HSV code.');
    } else {
      setParseError(null);
    }
  };

  const handlePickerChange = (hex: string) => {
    const parsed = parseColorString(hex);
    if (parsed) {
      applyRgba({ ...parsed, a: rgba.a });
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setParseError('Clipboard access blocked — select the code value manually.');
    }
  };

  const handleReset = () => {
    applyRgba(DEFAULT_COLOR, true);
  };

  const formatRows = [
    { key: 'hex', label: 'HEX', value: rgba.a < 1 ? formats.hexAlpha : formats.hex },
    { key: 'rgb', label: 'RGB', value: formats.rgbString },
    { key: 'rgba', label: 'RGBA', value: formats.rgbaString },
    { key: 'hsl', label: 'HSL', value: formats.hslString },
    { key: 'hsla', label: 'HSLA', value: formats.hslaString },
    { key: 'hsv', label: 'HSV', value: formats.hsvString },
  ];

  const complementaryHex = palettes[0]?.colors[2] || formats.hex;

  return (
    <div className="space-y-6">
      {/* Top Converter Section */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Preview & Picker Card */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Pipette className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Colour Picker & Preview
              </h2>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>

          {/* Checkerboard Backdrop + Live Preview Swatch */}
          <div
            className="h-36 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden relative"
            style={{
              backgroundImage:
                'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
              backgroundSize: '16px 16px',
              backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
            }}
          >
            <div
              className="w-full h-full flex items-end justify-between p-4"
              style={{ backgroundColor: formats.rgbaString }}
            >
              <span className="rounded-lg bg-slate-950/75 px-2.5 py-1 font-mono text-xs font-bold text-white tabular-nums">
                {rgba.a < 1 ? formats.hexAlpha : formats.hex}
              </span>
              <span className="rounded-lg bg-slate-950/75 px-2.5 py-1 font-mono text-[11px] text-slate-200 tabular-nums">
                Alpha {Math.round(rgba.a * 100)}%
              </span>
            </div>
          </div>

          {/* Native Picker & Parse Any Format */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="block">
                <span className="sr-only">Visual colour picker</span>
                <input
                  type="color"
                  value={formats.hex}
                  onChange={(e) => handlePickerChange(e.target.value)}
                  className="h-11 w-14 cursor-pointer rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-0.5"
                />
              </label>
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Enter HEX, RGB/RGBA, HSL/HSLA, or HSV
                </label>
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => handleCodeInputChange(e.target.value)}
                  placeholder="#2563EB or rgba(37, 99, 235, 0.8)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>
            {parseError && <p className="text-xs text-rose-500">{parseError}</p>}

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-slate-600 dark:text-slate-300">Opacity (Alpha)</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {rgba.a.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(rgba.a * 100)}
                onChange={(e) => applyRgba({ ...rgba, a: Number(e.target.value) / 100 })}
                className="w-full accent-blue-600"
              />
            </div>
          </div>

          {/* Contrast & Complementary Quick Row */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 space-y-1">
              <div className="text-slate-500 dark:text-slate-400 font-medium">Contrast vs White</div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formats.contrastOnWhite}:1
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 space-y-1">
              <div className="text-slate-500 dark:text-slate-400 font-medium">Contrast vs Navy</div>
              <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {formats.contrastOnNavy}:1
              </div>
            </div>
          </div>
        </div>

        {/* Converted Codes Grid */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Converted Colour Codes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Copy any CSS or UI colour notation directly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handlePickerChange(complementaryHex)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-slate-400/50"
                style={{ backgroundColor: complementaryHex }}
              />
              Complementary: {complementaryHex}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {formatRows.map((row) => (
              <div
                key={row.key}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {row.label}
                  </div>
                  <div className="font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 truncate tabular-nums mt-0.5">
                    {row.value}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(row.value, row.key)}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap shrink-0"
                >
                  {copiedKey === row.key ? (
                    <>
                      <Check className="h-3 w-3" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>

          {/* Direct Channel Sliders */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid gap-3 sm:grid-cols-3">
            {(
              [
                { key: 'r', label: 'Red', value: rgba.r },
                { key: 'g', label: 'Green', value: rgba.g },
                { key: 'b', label: 'Blue', value: rgba.b },
              ] as const
            ).map((ch) => (
              <label key={ch.key} className="block text-xs">
                <div className="flex justify-between mb-1">
                  <span className="font-medium text-slate-600 dark:text-slate-300">{ch.label}</span>
                  <span className="font-mono tabular-nums text-slate-500">{ch.value}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={ch.value}
                  onChange={(e) =>
                    applyRgba({ ...rgba, [ch.key]: Number(e.target.value) })
                  }
                  className="w-full accent-blue-600"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Matching Colour Palettes & Complementary Harmonies */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Matching Palettes & Complementary Colours
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tap any colour swatch to inspect its codes or copy its HEX value.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {palettes.map((group) => (
            <div
              key={group.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {group.label}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {group.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(group.colors.join(', '), `pal-${group.id}`)}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  {copiedKey === `pal-${group.id}` ? 'Copied All' : 'Copy Palette'}
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {group.colors.map((hex, idx) => (
                  <button
                    key={`${group.id}-${hex}-${idx}`}
                    type="button"
                    onClick={() => handlePickerChange(hex)}
                    className="group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-left hover:border-blue-500 transition"
                  >
                    <div className="h-11 w-full" style={{ backgroundColor: hex }} />
                    <div className="px-2 py-1.5 font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {hex}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>All colour conversions and WCAG contrast calculations run locally in your browser.</span>
      </div>
    </div>
  );
};
