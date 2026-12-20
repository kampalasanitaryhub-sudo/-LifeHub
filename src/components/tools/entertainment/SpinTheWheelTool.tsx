import React, { useMemo, useRef, useState } from 'react';
import { Play, Plus, Save, Trash2, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_WHEEL_PRESETS } from '../../../tools/entertainmentContentBank';
import type { CustomWheelRecord, WheelSlice } from '../../../types/entertainment';
import { computeWheelSpinTarget, playGameSound } from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

const COLOR_SWATCHES = [
  '#2563eb',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#4f46e5',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSliceArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', cx, cy, 'L', start.x, start.y, 'A', r, r, 0, largeArc, 0, end.x, end.y, 'Z'].join(' ');
}

export const SpinTheWheelTool: React.FC = () => {
  const { customWheels, saveCustomWheel, deleteCustomWheel, recordEntertainmentSession } =
    useWorkspace();

  const [wheelId, setWheelId] = useState<string>(DEFAULT_WHEEL_PRESETS[0].id);
  const [title, setTitle] = useState<string>(DEFAULT_WHEEL_PRESETS[0].title);
  const [slices, setSlices] = useState<WheelSlice[]>(DEFAULT_WHEEL_PRESETS[0].slices);
  const [newSliceLabel, setNewSliceLabel] = useState('');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelSlice | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const tickIntervalRef = useRef<number | null>(null);

  const loadWheel = (preset: CustomWheelRecord) => {
    if (spinning) return;
    setWheelId(preset.id);
    setTitle(preset.title);
    setSlices(preset.slices);
    setWinner(null);
    setSaveNotice(null);
  };

  const handleAddSlice = (e: React.FormEvent) => {
    e.preventDefault();
    if (spinning || slices.length >= 32) return;
    const clean = newSliceLabel.trim().slice(0, 60);
    if (!clean) return;
    setSlices((prev) => [
      ...prev,
      {
        id: `sl_${Date.now()}_${prev.length}`,
        label: clean,
        color: COLOR_SWATCHES[prev.length % COLOR_SWATCHES.length],
      },
    ]);
    setNewSliceLabel('');
  };

  const handleUpdateSlice = (id: string, patch: Partial<WheelSlice>) => {
    if (spinning) return;
    setSlices((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleRemoveSlice = (id: string) => {
    if (spinning || slices.length <= 2) return;
    setSlices((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSpin = () => {
    if (spinning || slices.length < 2) return;
    const target = computeWheelSpinTarget(slices, rotationDeg);
    setSpinning(true);
    setWinner(null);
    setRotationDeg(target.nextRotationDeg);

    if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    let ticks = 0;
    tickIntervalRef.current = window.setInterval(() => {
      ticks += 1;
      if (ticks < 16) playGameSound('tick', soundEnabled);
    }, 200);

    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
      setSpinning(false);
      setWinner(target.winnerSlice);
      playGameSound('win', soundEnabled);
      void recordEntertainmentSession({
        toolId: 'spin-the-wheel',
        label: `Wheel Spin: ${target.winnerSlice.label}`,
        points: 5,
      });
    }, 3900);
  };

  const handleSaveCustomWheel = async () => {
    const customId = wheelId.startsWith('preset_') ? `wheel_${Date.now()}` : wheelId;
    const saved = await saveCustomWheel({
      id: customId,
      title: title.trim() || 'My Custom Wheel',
      slices,
    });
    setWheelId(saved.id);
    setSaveNotice('Custom wheel saved to your workspace!');
    window.setTimeout(() => setSaveNotice(null), 2500);
  };

  const sliceDeg = 360 / Math.max(1, slices.length);

  const combinedSavedAndPresets = useMemo(
    () => ({ presets: DEFAULT_WHEEL_PRESETS, saved: customWheels }),
    [customWheels]
  );

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start max-w-6xl">
      {/* Wheel Stage */}
      <div className="lg:col-span-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-white p-6 sm:p-8 flex flex-col items-center space-y-6">
        <div className="w-full flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white">{title}</h2>
            <p className="text-xs text-slate-400">{slices.length} slices</p>
          </div>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:border-blue-500"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-sky-400" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
            {soundEnabled ? 'Sound On' : 'Muted'}
          </button>
        </div>

        {/* SVG Spinner + Top Pointer */}
        <div className="relative w-full max-w-[340px] sm:max-w-[380px] aspect-square flex items-center justify-center">
          {/* Pointer */}
          <div
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[24px] border-t-amber-400 drop-shadow"
          />

          <div
            className="w-full h-full rounded-full shadow-2xl border-4 border-slate-800 overflow-hidden"
            style={{
              transform: `rotate(${rotationDeg}deg)`,
              transition: spinning ? 'transform 3.85s cubic-bezier(0.14, 0.85, 0.22, 1)' : 'none',
            }}
          >
            <svg viewBox="0 0 400 400" className="w-full h-full">
              {slices.map((sl, idx) => {
                const startA = idx * sliceDeg;
                const endA = (idx + 1) * sliceDeg;
                const midA = startA + sliceDeg / 2;
                const textPos = polarToCartesian(200, 200, 126, midA);
                return (
                  <g key={sl.id}>
                    <path
                      d={describeSliceArc(200, 200, 198, startA, endA)}
                      fill={sl.color}
                      stroke="#0f172a"
                      strokeWidth="2"
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill="#ffffff"
                      fontSize={slices.length > 10 ? '11' : '13'}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midA - 90}, ${textPos.x}, ${textPos.y})`}
                    >
                      {sl.label.length > 14 ? `${sl.label.slice(0, 13)}…` : sl.label}
                    </text>
                  </g>
                );
              })}
              <circle cx="200" cy="200" r="24" fill="#0f172a" stroke="#38bdf8" strokeWidth="4" />
            </svg>
          </div>
        </div>

        <button
          type="button"
          disabled={spinning || slices.length < 2}
          onClick={handleSpin}
          className="w-full max-w-xs min-h-[50px] inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-base font-bold text-white shadow-lg transition"
        >
          <Play className="h-5 w-5" /> {spinning ? 'Spinning...' : 'Spin the Wheel'}
        </button>

        {winner && (
          <div className="w-full rounded-2xl border border-sky-500/40 bg-blue-950/70 p-4 text-center space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Result Landed On
            </div>
            <div className="text-2xl font-extrabold text-white">{winner.label}</div>
          </div>
        )}
      </div>

      {/* Customizer & Saved Wheels */}
      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Ready-Made & Saved Wheels
          </div>
          <div className="flex flex-wrap gap-1.5">
            {combinedSavedAndPresets.presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => loadWheel(p)}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold border transition ${
                  wheelId === p.id
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>

          {combinedSavedAndPresets.saved.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-semibold text-slate-500">Your Saved Wheels</div>
              <div className="space-y-1.5">
                {combinedSavedAndPresets.saved.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => loadWheel(w)}
                      className="font-semibold text-left truncate flex-1 hover:text-blue-600"
                    >
                      {w.title} ({w.slices.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCustomWheel(w.id)}
                      aria-label={`Delete ${w.title}`}
                      className="text-rose-500 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Customize Slices
            </h3>
            <button
              type="button"
              onClick={handleSaveCustomWheel}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" /> Save Wheel
            </button>
          </div>

          {saveNotice && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {saveNotice}
            </div>
          )}

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder="Wheel title..."
            className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-semibold"
          />

          <form onSubmit={handleAddSlice} className="flex gap-2">
            <input
              type="text"
              value={newSliceLabel}
              onChange={(e) => setNewSliceLabel(e.target.value)}
              maxLength={60}
              placeholder="New slice option..."
              className="flex-1 min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            />
            <button
              type="submit"
              disabled={slices.length >= 32}
              className="min-h-[40px] inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 px-3 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </form>

          <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
            {slices.map((sl) => (
              <div key={sl.id} className="flex items-center gap-2">
                <input
                  type="color"
                  value={sl.color}
                  onChange={(e) => handleUpdateSlice(sl.id, { color: e.target.value })}
                  aria-label={`Color for ${sl.label}`}
                  className="h-9 w-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={sl.label}
                  maxLength={60}
                  onChange={(e) => handleUpdateSlice(sl.id, { label: e.target.value })}
                  className="flex-1 min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs font-medium"
                />
                <button
                  type="button"
                  disabled={slices.length <= 2}
                  onClick={() => handleRemoveSlice(sl.id)}
                  aria-label="Remove slice"
                  className="p-2 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
