import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Minus, Plus, RotateCcw } from 'lucide-react';
import type { GradientConfig, GradientStop, GradientType } from '../../../types/developer';
import {
  GRADIENT_PRESETS,
  buildCssGradientValue,
  buildFullGradientCssSnippet,
} from '../../../utils/developerEngines';
import { downloadDeveloperTextFile } from '../../../utils/developerStorage';
import { SyntaxCodeViewer } from './CodeEditorPanel';

const INITIAL_GRADIENT: GradientConfig = GRADIENT_PRESETS[0].config;

export const CssGradientGeneratorTool: React.FC = () => {
  const [config, setConfig] = useState<GradientConfig>(() => ({
    ...INITIAL_GRADIENT,
    stops: INITIAL_GRADIENT.stops.map((s) => ({ ...s })),
  }));
  const [copied, setCopied] = useState<'rule' | 'value' | null>(null);

  const gradientValue = useMemo(() => buildCssGradientValue(config), [config]);
  const fullCssSnippet = useMemo(() => buildFullGradientCssSnippet(config), [config]);

  const setType = (type: GradientType) => setConfig((prev) => ({ ...prev, type }));

  const updateStop = (id: string, patch: Partial<GradientStop>) => {
    setConfig((prev) => ({
      ...prev,
      stops: prev.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const addStop = () => {
    if (config.stops.length >= 8) return;
    const nextId = `stop_${Date.now().toString(36)}`;
    const palettePool = ['#38BDF8', '#2563EB', '#10B981', '#F59E0B', '#EC4899'];
    const color = palettePool[config.stops.length % palettePool.length];
    setConfig((prev) => ({
      ...prev,
      stops: [...prev.stops, { id: nextId, color, opacity: 100, position: 75 }],
    }));
  };

  const removeStop = (id: string) => {
    if (config.stops.length <= 2) return;
    setConfig((prev) => ({
      ...prev,
      stops: prev.stops.filter((s) => s.id !== id),
    }));
  };

  const applyPreset = (presetConfig: GradientConfig) => {
    setConfig({
      ...presetConfig,
      stops: presetConfig.stops.map((s) => ({ ...s })),
    });
  };

  const handleCopy = async (text: string, mode: 'rule' | 'value') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(mode);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      // ignore blocked clipboard
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls Column */}
        <section className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Gradient Controls
            </h2>
            <button
              type="button"
              onClick={() => applyPreset(INITIAL_GRADIENT)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>

          {/* Gradient Type Selector */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            {(['linear', 'radial', 'conic'] as const).map((gType) => (
              <button
                key={gType}
                type="button"
                onClick={() => setType(gType)}
                className={`rounded-lg py-2 text-xs font-semibold capitalize transition ${
                  config.type === gType
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {gType}
              </button>
            ))}
          </div>

          {/* Direction / Position Controls */}
          <div className="space-y-3 text-xs">
            {(config.type === 'linear' || config.type === 'conic') && (
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {config.type === 'conic' ? 'Start Angle' : 'Gradient Angle'}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">{config.angle}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={config.angle}
                  onChange={(e) => setConfig((prev) => ({ ...prev, angle: Number(e.target.value) }))}
                  className="w-full accent-blue-600"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, angle: deg }))}
                      className={`rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition ${
                        config.angle === deg
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(config.type === 'radial' || config.type === 'conic') && (
              <div className="grid gap-3 sm:grid-cols-2">
                {config.type === 'radial' && (
                  <label className="block sm:col-span-2">
                    <span className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Radial Shape
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['circle', 'ellipse'] as const).map((shape) => (
                        <button
                          key={shape}
                          type="button"
                          onClick={() => setConfig((prev) => ({ ...prev, radialShape: shape }))}
                          className={`rounded-xl border py-1.5 font-semibold capitalize ${
                            config.radialShape === shape
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {shape}
                        </button>
                      ))}
                    </div>
                  </label>
                )}

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Center X</span>
                    <span className="font-mono tabular-nums text-slate-500">{config.positionX}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={config.positionX}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, positionX: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-600"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Center Y</span>
                    <span className="font-mono tabular-nums text-slate-500">{config.positionY}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={config.positionY}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, positionY: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-600"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Color Stops Editor */}
          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Colour Stops ({config.stops.length}/8)
              </span>
              <button
                type="button"
                onClick={addStop}
                disabled={config.stops.length >= 8}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-45 transition"
              >
                <Plus className="h-3 w-3" /> Add Stop
              </button>
            </div>

            <div className="space-y-2.5">
              {config.stops.map((stop, idx) => (
                <div
                  key={stop.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 flex flex-wrap items-center gap-3 text-xs"
                >
                  <input
                    type="color"
                    value={stop.color}
                    aria-label={`Color stop ${idx + 1}`}
                    onChange={(e) => updateStop(stop.id, { color: e.target.value.toUpperCase() })}
                    className="h-9 w-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent p-0.5 cursor-pointer shrink-0"
                  />
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 w-18">
                    {stop.color}
                  </span>

                  <label className="flex-1 min-w-[110px]">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
                      <span>Position</span>
                      <span className="font-mono tabular-nums">{stop.position}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={stop.position}
                      onChange={(e) => updateStop(stop.id, { position: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </label>

                  <label className="w-24">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
                      <span>Opacity</span>
                      <span className="font-mono tabular-nums">{stop.opacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={stop.opacity}
                      onChange={(e) => updateStop(stop.id, { opacity: Number(e.target.value) })}
                      className="w-full accent-blue-600"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => removeStop(stop.id)}
                    disabled={config.stops.length <= 2}
                    aria-label={`Remove color stop ${idx + 1}`}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 disabled:opacity-35"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Canvas + Code + Presets */}
        <section className="lg:col-span-6 min-w-0 space-y-5">
          {/* Live Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 dark:text-slate-100">Live Preview</span>
              <span className="font-mono text-[11px] text-slate-500 capitalize">
                {config.type} gradient
              </span>
            </div>
            <div
              className="h-56 sm:h-64 w-full rounded-2xl border border-slate-200 dark:border-slate-700"
              style={{
                backgroundColor: config.stops[0]?.color || '#0F172A',
                backgroundImage: gradientValue,
              }}
            />
          </div>

          {/* Preset Gradients */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Gradient Presets
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {GRADIENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.config)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden text-left hover:border-blue-500 transition"
                >
                  <div
                    className="h-12 w-full"
                    style={{ backgroundImage: buildCssGradientValue(preset.config) }}
                  />
                  <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {preset.name}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Generated CSS */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Generated CSS
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(gradientValue, 'value')}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
                >
                  {copied === 'value' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied Value
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Value
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(fullCssSnippet, 'rule')}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap shrink-0"
                >
                  {copied === 'rule' ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Copied CSS
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy CSS
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadDeveloperTextFile(fullCssSnippet, 'gradient.css', 'text/css;charset=utf-8')
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" /> Download .css
                </button>
              </div>
            </div>

            <SyntaxCodeViewer code={fullCssSnippet} language="css" heightClass="h-32" />
          </div>
        </section>
      </div>
    </div>
  );
};
