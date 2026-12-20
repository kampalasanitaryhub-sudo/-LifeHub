import React, { useState } from 'react';
import {
  Check,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  THEME_PRESETS,
  normalizeHexColor,
  resolvePaletteForAppearance,
  type BackgroundAppearance,
  type CardAppearance,
  type FontSizePreference,
} from '../types/theme';

interface AppearanceCentreProps {
  compact?: boolean;
}

export const AppearanceCentre: React.FC<AppearanceCentreProps> = ({ compact = false }) => {
  const {
    theme,
    resolvedTheme,
    setThemeMode,
    appearance,
    setAppearance,
    restoreDefaultAppearance,
    t,
  } = useWorkspace();

  const [hexDraft, setHexDraft] = useState(appearance.customAccentHex);
  const previewPalette = resolvePaletteForAppearance(appearance);
  const previewDark = resolvedTheme === 'dark';

  const handleCustomHexCommit = (raw: string) => {
    setHexDraft(raw);
    if (/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw.trim())) {
      const normalized = normalizeHexColor(raw);
      setAppearance({ colorPreset: 'custom', customAccentHex: normalized });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl lh-accent-bg text-white shadow-sm">
            <Palette className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.appearanceTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">{t.appearanceSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            restoreDefaultAppearance();
            setHexDraft('#2878FF');
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-blue-500 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t.restoreDefaultBtn}
        </button>
      </div>

      {/* Interactive Live Preview */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 transition-all ${
          previewDark
            ? 'border-[#2878FF]/30 text-white'
            : 'border-slate-200 text-slate-900'
        }`}
        style={{
          backgroundColor: previewDark ? '#081426' : '#F8FAFC',
          backgroundImage:
            appearance.backgroundAppearance === 'solid'
              ? 'none'
              : appearance.backgroundAppearance === 'gradient'
              ? previewDark
                ? `linear-gradient(135deg, #102442 0%, #081426 60%, ${previewPalette.secondary}26 100%)`
                : `linear-gradient(135deg, ${previewPalette.primary}14 0%, #FFFFFF 55%, ${previewPalette.secondary}14 100%)`
              : previewDark
              ? `radial-gradient(circle at 12% 10%, ${previewPalette.primary}29 0%, transparent 48%), radial-gradient(circle at 90% 90%, ${previewPalette.secondary}26 0%, transparent 50%)`
              : `radial-gradient(circle at 12% 10%, ${previewPalette.primary}18 0%, transparent 48%), radial-gradient(circle at 90% 90%, ${previewPalette.secondary}16 0%, transparent 50%)`,
        }}
        aria-label="Live appearance preview"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/60 dark:border-white/10">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{
                backgroundImage: `linear-gradient(135deg, ${previewPalette.primary}, ${previewPalette.secondary})`,
              }}
            />
            <span className="text-xs font-bold uppercase tracking-wider opacity-75">
              Live Preview · {resolvedTheme} · {appearance.cardAppearance}
            </span>
          </div>
          <span
            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm"
            style={{
              backgroundImage: `linear-gradient(135deg, ${previewPalette.primary}, ${previewPalette.secondary})`,
            }}
          >
            Active Accent
          </span>
        </div>

        <div className={`mt-4 grid gap-3 ${compact ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
          <div
            className="rounded-xl p-4 transition-all"
            style={{
              backgroundColor:
                appearance.cardAppearance === 'bordered'
                  ? previewDark
                    ? '#0D1D35'
                    : '#FFFFFF'
                  : appearance.cardAppearance === 'elevated'
                  ? previewDark
                    ? '#132847'
                    : '#FFFFFF'
                  : previewDark
                  ? 'rgba(23, 44, 73, 0.85)'
                  : 'rgba(255, 255, 255, 0.92)',
              border:
                appearance.cardAppearance === 'bordered'
                  ? `2px solid ${previewPalette.primary}70`
                  : `1px solid ${previewDark ? `${previewPalette.primary}38` : 'rgba(148,163,184,0.3)'}`,
              boxShadow:
                appearance.cardAppearance === 'elevated'
                  ? `0 16px 32px -12px ${previewDark ? 'rgba(2,8,22,0.9)' : 'rgba(15,23,42,0.18)'}`
                  : 'none',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white"
                style={{ backgroundColor: previewPalette.primary }}
              >
                <Sparkles className="h-4 w-4" />
              </span>
              <span
                className="text-[11px] font-semibold"
                style={{ color: previewDark ? previewPalette.primarySoft : previewPalette.primary }}
              >
                {appearance.fontSize.toUpperCase()} SCALE
              </span>
            </div>
            <p
              className={`mt-2.5 font-display font-bold ${
                appearance.fontSize === 'small'
                  ? 'text-sm'
                  : appearance.fontSize === 'large'
                  ? 'text-lg'
                  : 'text-base'
              }`}
            >
              Sample Tool Card
            </p>
            <p
              className={`mt-1 opacity-80 ${
                appearance.fontSize === 'small'
                  ? 'text-xs'
                  : appearance.fontSize === 'large'
                  ? 'text-sm'
                  : 'text-xs sm:text-sm'
              }`}
            >
              Real-time typography, contrast, and accent gradient preview.
            </p>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/50 dark:border-white/10 p-4 bg-white/40 dark:bg-[#102442]/60">
            <div>
              <p className="text-xs font-semibold opacity-80">Gradient Header & Action Sample</p>
              <p
                className="mt-1 font-display text-base font-extrabold"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${previewPalette.primary}, ${previewPalette.secondary})`,
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
              >
                LifeHub Workspace
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center justify-center rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
                style={{
                  backgroundImage: `linear-gradient(135deg, ${previewPalette.primary}, ${previewPalette.secondary})`,
                }}
              >
                Primary Action
              </span>
              <span
                className="inline-flex items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold"
                style={{
                  borderColor: `${previewPalette.primary}66`,
                  color: previewDark ? '#E2EBFA' : '#1E293B',
                }}
              >
                Secondary
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Selection: Dark / Light / System */}
      <div className="space-y-2.5">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
          Theme Mode
        </label>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { id: 'dark' as const, label: t.darkMode, icon: Moon },
            { id: 'light' as const, label: t.lightMode, icon: Sun },
            { id: 'system' as const, label: t.systemMode, icon: Monitor },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemeMode(opt.id)}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-all ${
                  active
                    ? 'border-blue-500 bg-blue-50 dark:bg-[#2878FF]/20 text-blue-700 dark:text-white shadow-sm'
                    : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] text-slate-600 dark:text-[#AFC4E8] hover:border-blue-400'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Colour Theme Presets + Custom Accent Picker */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
            Colour Theme & Custom Accent
          </label>
          <span className="font-mono text-xs text-slate-500 dark:text-[#AFC4E8]">
            {appearance.colorPreset === 'custom'
              ? `Custom ${appearance.customAccentHex}`
              : THEME_PRESETS.find((p) => p.id === appearance.colorPreset)?.name || 'Midnight Navy'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {THEME_PRESETS.map((preset) => {
            const active = appearance.colorPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setAppearance({ colorPreset: preset.id })}
                className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 py-2 text-start text-xs font-semibold transition-all ${
                  active
                    ? 'border-blue-500 bg-blue-50/80 dark:bg-[#2878FF]/20 text-slate-900 dark:text-white shadow-sm'
                    : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] text-slate-700 dark:text-[#CBD8F0] hover:border-blue-400'
                }`}
              >
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white shadow-inner"
                  style={{ backgroundImage: preset.swatchGradient }}
                >
                  {active && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="truncate">{preset.name}</span>
              </button>
            );
          })}

          {/* Custom Accent Tile */}
          <div
            className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-all ${
              appearance.colorPreset === 'custom'
                ? 'border-blue-500 bg-blue-50/80 dark:bg-[#2878FF]/20'
                : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]'
            }`}
          >
            <input
              type="color"
              aria-label="Pick custom accent colour"
              value={normalizeHexColor(appearance.customAccentHex)}
              onChange={(e) => handleCustomHexCommit(e.target.value)}
              className="h-7 w-8 shrink-0 cursor-pointer rounded-md border-0 bg-transparent p-0"
            />
            <input
              type="text"
              aria-label="Custom accent hex code"
              value={hexDraft}
              onChange={(e) => handleCustomHexCommit(e.target.value)}
              placeholder="#2878FF"
              maxLength={7}
              className="w-full min-w-0 bg-transparent font-mono text-xs font-semibold text-slate-800 dark:text-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Background, Card & Font Size Settings */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'sm:grid-cols-3'}`}>
        {/* Background Appearance */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
            Background Style
          </label>
          <div className="grid gap-1.5">
            {(
              [
                { id: 'ambient-glow', label: 'Ambient Glow' },
                { id: 'gradient', label: 'Deep Gradient' },
                { id: 'solid', label: 'Clean Solid' },
              ] as Array<{ id: BackgroundAppearance; label: string }>
            ).map((bg) => (
              <button
                key={bg.id}
                type="button"
                onClick={() => setAppearance({ backgroundAppearance: bg.id })}
                className={`flex min-h-[40px] items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  appearance.backgroundAppearance === bg.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-[#2878FF]/20 text-blue-700 dark:text-white'
                    : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] text-slate-600 dark:text-[#AFC4E8]'
                }`}
              >
                <span>{bg.label}</span>
                {appearance.backgroundAppearance === bg.id && <Check className="h-3.5 w-3.5" />}
              </button>
            ))}
          </div>
        </div>

        {/* Card Appearance */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
            Card Appearance
          </label>
          <div className="grid gap-1.5">
            {(
              [
                { id: 'glass', label: 'Glassy Surface' },
                { id: 'bordered', label: 'Crisp Bordered' },
                { id: 'elevated', label: 'Soft Elevated' },
              ] as Array<{ id: CardAppearance; label: string }>
            ).map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => setAppearance({ cardAppearance: card.id })}
                className={`flex min-h-[40px] items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  appearance.cardAppearance === card.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-[#2878FF]/20 text-blue-700 dark:text-white'
                    : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] text-slate-600 dark:text-[#AFC4E8]'
                }`}
              >
                <span>{card.label}</span>
                {appearance.cardAppearance === card.id && <Check className="h-3.5 w-3.5" />}
              </button>
            ))}
          </div>
        </div>

        {/* Font Size */}
        <div className="space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
            <Type className="h-3.5 w-3.5" />
            Font Size
          </label>
          <div className="grid gap-1.5">
            {(
              [
                { id: 'small', label: 'Small (Compact)' },
                { id: 'medium', label: 'Medium (Standard)' },
                { id: 'large', label: 'Large (Readable)' },
              ] as Array<{ id: FontSizePreference; label: string }>
            ).map((fs) => (
              <button
                key={fs.id}
                type="button"
                onClick={() => setAppearance({ fontSize: fs.id })}
                className={`flex min-h-[40px] items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  appearance.fontSize === fs.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-[#2878FF]/20 text-blue-700 dark:text-white'
                    : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] text-slate-600 dark:text-[#AFC4E8]'
                }`}
              >
                <span>{fs.label}</span>
                {appearance.fontSize === fs.id && <Check className="h-3.5 w-3.5" />}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
