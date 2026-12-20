import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Pause, Play, Plus, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import type { CustomTimerPreset } from '../../../types/everyday';
import { formatElapsedClockMs } from '../../../utils/everydayEngines';
import {
  readCustomTimerPresets,
  readPersistedTimer,
  writeCustomTimerPresets,
  writePersistedTimer,
} from '../../../utils/everydayStorage';

const BUILTIN_PRESETS: Array<{ label: string; hours: number; minutes: number; seconds: number }> = [
  { label: '1 min', hours: 0, minutes: 1, seconds: 0 },
  { label: '5 min', hours: 0, minutes: 5, seconds: 0 },
  { label: '10 min', hours: 0, minutes: 10, seconds: 0 },
  { label: '15 min', hours: 0, minutes: 15, seconds: 0 },
  { label: '25 min Focus', hours: 0, minutes: 25, seconds: 0 },
  { label: '45 min', hours: 0, minutes: 45, seconds: 0 },
];

function playAlarmToneBurst() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 783.99, 987.77].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.48);
    });
    setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 1000);
  } catch {
    // Ignore autoplay restriction errors gracefully
  }
}

export const TimerTool: React.FC = () => {
  const initial = readPersistedTimer();
  const initialRemaining =
    initial.status === 'running' && initial.endTimestampMs
      ? Math.max(0, initial.endTimestampMs - Date.now())
      : initial.remainingMs;

  const [hoursInput, setHoursInput] = useState<number>(() =>
    Math.floor(initial.durationMs / 3_600_000)
  );
  const [minutesInput, setMinutesInput] = useState<number>(() =>
    Math.floor((initial.durationMs % 3_600_000) / 60_000)
  );
  const [secondsInput, setSecondsInput] = useState<number>(() =>
    Math.floor((initial.durationMs % 60_000) / 1000)
  );

  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'alarming'>(() =>
    initial.status === 'running' && initialRemaining === 0 ? 'alarming' : initial.status
  );
  const [durationMs, setDurationMs] = useState<number>(initial.durationMs);
  const [remainingMs, setRemainingMs] = useState<number>(initialRemaining);
  const [endTimestampMs, setEndTimestampMs] = useState<number | null>(initial.endTimestampMs);
  const [timerLabel, setTimerLabel] = useState<string>(initial.label);

  const [customPresets, setCustomPresets] = useState<CustomTimerPreset[]>(() =>
    readCustomTimerPresets()
  );
  const [newPresetLabel, setNewPresetLabel] = useState<string>('');
  const [browserNotifSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'Notification' in window
  );
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const alarmIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    writePersistedTimer({
      status,
      durationMs,
      remainingMs,
      endTimestampMs,
      label: timerLabel,
    });
  }, [status, durationMs, remainingMs, endTimestampMs, timerLabel]);

  useEffect(() => {
    writeCustomTimerPresets(customPresets);
  }, [customPresets]);

  const stopAlarmLoop = useCallback(() => {
    if (alarmIntervalRef.current !== null) {
      window.clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
  }, []);

  const triggerCompletion = useCallback(() => {
    setRemainingMs(0);
    setEndTimestampMs(null);
    setStatus('alarming');
    if (
      browserNotifSupported &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification('LifeHub Timer Complete', {
          body: `${timerLabel} finished.`,
        });
      } catch {
        // ignore
      }
    }
  }, [browserNotifSupported, timerLabel]);

  // Repeating alarm sound while status === 'alarming'
  useEffect(() => {
    stopAlarmLoop();
    if (status === 'alarming') {
      playAlarmToneBurst();
      alarmIntervalRef.current = window.setInterval(() => {
        playAlarmToneBurst();
      }, 1600);
    }
    return stopAlarmLoop;
  }, [status, stopAlarmLoop]);

  // Wall-clock anchored countdown loop
  useEffect(() => {
    if (status !== 'running' || endTimestampMs === null) return;

    const syncRemaining = () => {
      const next = endTimestampMs - Date.now();
      if (next <= 0) {
        triggerCompletion();
      } else {
        setRemainingMs(next);
      }
    };

    syncRemaining();
    const id = window.setInterval(syncRemaining, 100);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncRemaining();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [endTimestampMs, status, triggerCompletion]);

  const computeConfiguredMs = () =>
    (Math.max(0, Math.min(99, hoursInput)) * 3600 +
      Math.max(0, Math.min(59, minutesInput)) * 60 +
      Math.max(0, Math.min(59, secondsInput))) *
    1000;

  const handleApplyInputs = (h: number, m: number, s: number, label = 'Custom Timer') => {
    stopAlarmLoop();
    const clampedH = Math.max(0, Math.min(99, Math.round(h)));
    const clampedM = Math.max(0, Math.min(59, Math.round(m)));
    const clampedS = Math.max(0, Math.min(59, Math.round(s)));
    const total = (clampedH * 3600 + clampedM * 60 + clampedS) * 1000;
    const safeTotal = Math.max(1000, total);
    setHoursInput(clampedH);
    setMinutesInput(clampedM);
    setSecondsInput(clampedS);
    setDurationMs(safeTotal);
    setRemainingMs(safeTotal);
    setEndTimestampMs(null);
    setTimerLabel(label);
    setStatus('idle');
  };

  const handleStart = () => {
    stopAlarmLoop();
    let targetRem = remainingMs;
    if (status === 'idle' || status === 'alarming') {
      const configured = computeConfiguredMs();
      if (configured <= 0) return;
      targetRem = configured;
      setDurationMs(configured);
    }
    const now = Date.now();
    setRemainingMs(targetRem);
    setEndTimestampMs(now + targetRem);
    setStatus('running');
  };

  const handlePause = () => {
    if (status !== 'running' || endTimestampMs === null) return;
    const nextRem = Math.max(0, endTimestampMs - Date.now());
    setRemainingMs(nextRem);
    setEndTimestampMs(null);
    setStatus('paused');
  };

  const handleReset = () => {
    stopAlarmLoop();
    const configured = Math.max(1000, computeConfiguredMs());
    setDurationMs(configured);
    setRemainingMs(configured);
    setEndTimestampMs(null);
    setStatus('idle');
  };

  const handleDismissAlarm = () => {
    stopAlarmLoop();
    setEndTimestampMs(null);
    setRemainingMs(durationMs);
    setStatus('idle');
  };

  const handleSavePreset = () => {
    const configured = computeConfiguredMs();
    if (configured <= 0) return;
    const label =
      newPresetLabel.trim().slice(0, 40) ||
      `${hoursInput > 0 ? `${hoursInput}h ` : ''}${minutesInput}m ${secondsInput > 0 ? `${secondsInput}s` : ''}`.trim();
    setCustomPresets((prev) => [
      {
        id: `tp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        label,
        hours: hoursInput,
        minutes: minutesInput,
        seconds: secondsInput,
      },
      ...prev.slice(0, 14),
    ]);
    setNewPresetLabel('');
  };

  const handleEnableNotifications = async () => {
    if (!browserNotifSupported || typeof Notification === 'undefined') return;
    try {
      const res = await Notification.requestPermission();
      setNotifPermission(res);
    } catch {
      // ignore
    }
  };

  const progressPct =
    durationMs > 0 ? Math.max(0, Math.min(100, (remainingMs / durationMs) * 100)) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        {/* Countdown Display */}
        <div
          className={`rounded-2xl border p-6 sm:p-8 text-center space-y-3 transition ${
            status === 'alarming'
              ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
          }`}
        >
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {status === 'alarming' ? (
              <Volume2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            ) : null}
            <span>
              {timerLabel} ·{' '}
              {status === 'alarming'
                ? 'Time Up — Alarm Ringing'
                : status === 'running'
                  ? 'Counting Down'
                  : status === 'paused'
                    ? 'Paused'
                    : 'Ready'}
            </span>
          </div>

          <div
            aria-live="polite"
            className="font-mono text-4xl sm:text-6xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums"
          >
            {formatElapsedClockMs(Math.ceil(remainingMs / 1000) * 1000, false)}
          </div>

          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                status === 'alarming' ? 'bg-rose-600' : 'bg-blue-600'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Duration Inputs */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: 'Hours',
              val: hoursInput,
              max: 99,
              onChange: (v: number) => {
                setHoursInput(v);
                if (status === 'idle') {
                  const tot = Math.max(1000, (v * 3600 + minutesInput * 60 + secondsInput) * 1000);
                  setDurationMs(tot);
                  setRemainingMs(tot);
                }
              },
            },
            {
              label: 'Minutes',
              val: minutesInput,
              max: 59,
              onChange: (v: number) => {
                setMinutesInput(v);
                if (status === 'idle') {
                  const tot = Math.max(1000, (hoursInput * 3600 + v * 60 + secondsInput) * 1000);
                  setDurationMs(tot);
                  setRemainingMs(tot);
                }
              },
            },
            {
              label: 'Seconds',
              val: secondsInput,
              max: 59,
              onChange: (v: number) => {
                setSecondsInput(v);
                if (status === 'idle') {
                  const tot = Math.max(1000, (hoursInput * 3600 + minutesInput * 60 + v) * 1000);
                  setDurationMs(tot);
                  setRemainingMs(tot);
                }
              },
            },
          ].map((f) => (
            <label key={f.label} className="space-y-1 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {f.label}
              </span>
              <input
                type="number"
                min={0}
                max={f.max}
                disabled={status === 'running'}
                value={f.val}
                onChange={(e) =>
                  f.onChange(Math.max(0, Math.min(f.max, Math.round(Number(e.target.value) || 0))))
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-center font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          ))}
        </div>

        {/* Main Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {status === 'alarming' ? (
            <button
              type="button"
              onClick={handleDismissAlarm}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-6 py-3 text-sm font-bold text-white transition"
            >
              <VolumeX className="h-4 w-4" />
              Stop Alarm
            </button>
          ) : status === 'running' ? (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 px-6 py-3 text-sm font-bold text-white transition"
            >
              <Pause className="h-4 w-4" />
              Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStart}
              disabled={computeConfiguredMs() <= 0 && status === 'idle'}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-6 py-3 text-sm font-bold text-white disabled:opacity-40 transition"
            >
              <Play className="h-4 w-4" />
              {status === 'paused' ? 'Resume' : 'Start Timer'}
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>

          {browserNotifSupported && (
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
            >
              {notifPermission === 'granted' ? (
                <>
                  <Bell className="h-3.5 w-3.5 text-emerald-500" />
                  Notifications Enabled
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5 text-slate-400" />
                  Enable Desktop Alert
                </>
              )}
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
          Note: Countdown remains accurate via target timestamp if you switch tabs; audio chime plays inside this open browser tab when complete.
        </p>
      </div>

      {/* Presets Panel */}
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
        <div className="space-y-2.5">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Quick Presets
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {BUILTIN_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => handleApplyInputs(p.hours, p.minutes, p.seconds, p.label)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 transition"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Save Custom Preset
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newPresetLabel}
              onChange={(e) => setNewPresetLabel(e.target.value)}
              placeholder="Label (e.g. Tea, Workout Set)"
              maxLength={40}
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Save
            </button>
          </div>

          {customPresets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Set H/M/S above and click Save to keep personal timer presets locally.
            </div>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {customPresets.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() =>
                      handleApplyInputs(preset.hours, preset.minutes, preset.seconds, preset.label)
                    }
                    className="flex-1 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-blue-600 truncate"
                  >
                    {preset.label}{' '}
                    <span className="font-mono text-slate-500">
                      ({String(preset.hours).padStart(2, '0')}:
                      {String(preset.minutes).padStart(2, '0')}:
                      {String(preset.seconds).padStart(2, '0')})
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete preset ${preset.label}`}
                    onClick={() =>
                      setCustomPresets((prev) => prev.filter((item) => item.id !== preset.id))
                    }
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
