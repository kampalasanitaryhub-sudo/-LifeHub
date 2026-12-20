import React, { useCallback, useEffect, useState } from 'react';
import { Download, Flag, Pause, Play, RotateCcw, Trash2 } from 'lucide-react';
import type { StopwatchLap } from '../../../types/everyday';
import { formatElapsedClockMs } from '../../../utils/everydayEngines';
import { readPersistedStopwatch, writePersistedStopwatch } from '../../../utils/everydayStorage';

export const StopwatchTool: React.FC = () => {
  const initial = readPersistedStopwatch();
  const [running, setRunning] = useState<boolean>(initial.running);
  const [accumulatedMs, setAccumulatedMs] = useState<number>(initial.accumulatedMs);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(initial.startedAtMs);
  const [laps, setLaps] = useState<StopwatchLap[]>(initial.laps);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const elapsedMs = running && startedAtMs !== null ? accumulatedMs + Math.max(0, nowMs - startedAtMs) : accumulatedMs;

  useEffect(() => {
    writePersistedStopwatch({ running, accumulatedMs, startedAtMs, laps });
  }, [running, accumulatedMs, startedAtMs, laps]);

  // High-frequency UI sync using wall-clock timestamps (stays accurate across inactive tabs)
  useEffect(() => {
    if (!running) return;
    let rafId = 0;
    let timerId: number | undefined;

    const tick = () => {
      setNowMs(Date.now());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    timerId = window.setInterval(() => setNowMs(Date.now()), 250);

    return () => {
      cancelAnimationFrame(rafId);
      if (timerId !== undefined) clearInterval(timerId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [running]);

  const handleStartResume = useCallback(() => {
    if (running) return;
    const now = Date.now();
    setNowMs(now);
    setStartedAtMs(now);
    setRunning(true);
  }, [running]);

  const handlePause = useCallback(() => {
    if (!running || startedAtMs === null) return;
    const now = Date.now();
    setAccumulatedMs((prev) => prev + Math.max(0, now - startedAtMs));
    setStartedAtMs(null);
    setRunning(false);
    setNowMs(now);
  }, [running, startedAtMs]);

  const handleReset = useCallback(() => {
    setRunning(false);
    setAccumulatedMs(0);
    setStartedAtMs(null);
    setLaps([]);
    setNowMs(Date.now());
  }, []);

  const handleLap = useCallback(() => {
    const currentElapsed =
      running && startedAtMs !== null
        ? accumulatedMs + Math.max(0, Date.now() - startedAtMs)
        : accumulatedMs;
    if (currentElapsed <= 0) return;
    setLaps((prev) => {
      const previousTotal = prev.length > 0 ? prev[0].elapsedMs : 0;
      const splitMs = Math.max(0, currentElapsed - previousTotal);
      return [
        {
          lapNumber: prev.length + 1,
          elapsedMs: currentElapsed,
          splitMs,
        },
        ...prev,
      ];
    });
  }, [accumulatedMs, running, startedAtMs]);

  const handleExportCsv = () => {
    if (laps.length === 0) return;
    const rows = [
      'Lap,Split,Total Elapsed',
      ...laps
        .slice()
        .reverse()
        .map(
          (l) =>
            `${l.lapNumber},${formatElapsedClockMs(l.splitMs, true)},${formatElapsedClockMs(l.elapsedMs, true)}`
        ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lifehub-stopwatch-laps-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-6 sm:p-8 text-center space-y-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Elapsed Time {running ? '· Running' : elapsedMs > 0 ? '· Paused' : '· Ready'}
          </div>
          <div
            aria-live="off"
            className="font-mono text-4xl sm:text-6xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums"
          >
            {formatElapsedClockMs(elapsedMs, true)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Anchored to wall-clock timestamps for accuracy across inactive tabs.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!running ? (
            <button
              type="button"
              onClick={handleStartResume}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3 text-sm font-bold text-white transition"
            >
              <Play className="h-4 w-4" />
              {elapsedMs > 0 ? 'Resume' : 'Start'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-6 py-3 text-sm font-bold text-white transition"
            >
              <Pause className="h-4 w-4" />
              Pause
            </button>
          )}

          <button
            type="button"
            onClick={handleLap}
            disabled={elapsedMs <= 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 disabled:opacity-40 transition"
          >
            <Flag className="h-4 w-4" />
            Lap
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={elapsedMs <= 0 && laps.length === 0 && !running}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-5 py-3 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:border-rose-400 disabled:opacity-40 transition"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      </div>

      {/* Lap Splits Panel */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            Recorded Laps ({laps.length})
          </h3>
          {laps.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => setLaps([])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          )}
        </div>

        {laps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Start the stopwatch and tap Lap to capture split times and export CSV logs.
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            <div className="grid grid-cols-3 pb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>Lap</span>
              <span className="text-right">Split</span>
              <span className="text-right">Total</span>
            </div>
            {laps.map((lap) => (
              <div
                key={lap.lapNumber}
                className="grid grid-cols-3 py-2.5 text-xs sm:text-sm font-mono tabular-nums"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  #{lap.lapNumber}
                </span>
                <span className="text-right text-blue-600 dark:text-blue-400">
                  +{formatElapsedClockMs(lap.splitMs, true)}
                </span>
                <span className="text-right font-bold text-slate-900 dark:text-slate-100">
                  {formatElapsedClockMs(lap.elapsedMs, true)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
