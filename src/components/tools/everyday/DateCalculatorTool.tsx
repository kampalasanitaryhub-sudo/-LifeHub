import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { formatIntlDate } from '../../../i18n/translations';
import {
  addSubtractDate,
  calculateDateDifference,
  todayLocalIsoDate,
} from '../../../utils/everydayEngines';

export const DateCalculatorTool: React.FC = () => {
  const { dateFormat } = useWorkspace();
  const today = useMemo(() => todayLocalIsoDate(), []);
  const [tab, setTab] = useState<'difference' | 'add-sub'>('difference');

  // Date Difference state
  const [startDate, setStartDate] = useState<string>(today);
  const [endDate, setEndDate] = useState<string>(() => {
    const res = addSubtractDate(today, 'add', { days: 30 });
    return res.valid ? res.iso : today;
  });

  // Add / Subtract state
  const [baseDate, setBaseDate] = useState<string>(today);
  const [operation, setOperation] = useState<'add' | 'subtract'>('add');
  const [yearsOffset, setYearsOffset] = useState<number>(0);
  const [monthsOffset, setMonthsOffset] = useState<number>(0);
  const [weeksOffset, setWeeksOffset] = useState<number>(0);
  const [daysOffset, setDaysOffset] = useState<number>(14);
  const [copied, setCopied] = useState(false);

  const diffResult = useMemo(
    () => calculateDateDifference(startDate, endDate),
    [startDate, endDate]
  );

  const shiftedResult = useMemo(
    () =>
      addSubtractDate(baseDate, operation, {
        years: yearsOffset,
        months: monthsOffset,
        weeks: weeksOffset,
        days: daysOffset,
      }),
    [baseDate, operation, yearsOffset, monthsOffset, weeksOffset, daysOffset]
  );

  const handleCopyShifted = async () => {
    if (!shiftedResult.valid) return;
    const text = `${shiftedResult.dayOfWeek}, ${formatIntlDate(shiftedResult.iso, dateFormat)} (${shiftedResult.iso})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setTab('difference')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
            tab === 'difference'
              ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Days Between Dates
        </button>
        <button
          type="button"
          onClick={() => setTab('add-sub')}
          className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
            tab === 'add-sub'
              ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Add / Subtract Date
        </button>
      </div>

      {tab === 'difference' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-11 items-end">
            <label className="sm:col-span-5 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Start Date
                </span>
                <button
                  type="button"
                  onClick={() => setStartDate(todayLocalIsoDate())}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <div className="sm:col-span-1 flex justify-center">
              <button
                type="button"
                aria-label="Swap start and end dates"
                onClick={() => {
                  const prevStart = startDate;
                  setStartDate(endDate);
                  setEndDate(prevStart);
                }}
                className="h-10 w-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
            </div>

            <label className="sm:col-span-5 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  End Date
                </span>
                <button
                  type="button"
                  onClick={() => setEndDate(todayLocalIsoDate())}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          {!diffResult.valid ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300"
            >
              {diffResult.error}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 p-4">
                <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  Total Calendar Days
                </div>
                <div className="mt-1 font-mono text-2xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                  {diffResult.totalDays.toLocaleString()}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {diffResult.signedDays >= 0 ? 'Forward span' : 'End date precedes start'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Weeks &amp; Days
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {diffResult.weeks.toLocaleString()} wk, {diffResult.remainingDays} d
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {diffResult.approxYears}y {diffResult.approxMonths}m {diffResult.approxDays}d
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Working Days (Mon–Fri)
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {diffResult.workingDaysInclusive.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Inclusive of start &amp; end dates
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Weekend Days (Sat–Sun)
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {diffResult.weekendDaysInclusive.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Within inclusive date span
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Starting Date
                </span>
                <button
                  type="button"
                  onClick={() => setBaseDate(todayLocalIsoDate())}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={baseDate}
                onChange={(e) => setBaseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <div className="space-y-1.5 text-sm">
              <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                Direction
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['add', 'subtract'] as const).map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setOperation(op)}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                      operation === op
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {op === 'add' ? '+ Add Duration' : '− Subtract Duration'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            {[
              { label: 'Years', val: yearsOffset, set: setYearsOffset, max: 200 },
              { label: 'Months', val: monthsOffset, set: setMonthsOffset, max: 1200 },
              { label: 'Weeks', val: weeksOffset, set: setWeeksOffset, max: 5200 },
              { label: 'Days', val: daysOffset, set: setDaysOffset, max: 36500 },
            ].map((field) => (
              <label key={field.label} className="space-y-1 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {field.label}
                </span>
                <input
                  type="number"
                  min={0}
                  max={field.max}
                  value={field.val}
                  onChange={(e) =>
                    field.set(Math.max(0, Math.min(field.max, Number(e.target.value) || 0)))
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setYearsOffset(0);
                setMonthsOffset(0);
                setWeeksOffset(0);
                setDaysOffset(0);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Zero Offsets
            </button>
          </div>

          {!shiftedResult.valid ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300"
            >
              {shiftedResult.error}
            </div>
          ) : (
            <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  Resulting Date
                </div>
                <div className="font-display text-2xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                  {shiftedResult.dayOfWeek}, {formatIntlDate(shiftedResult.iso, dateFormat)}
                </div>
                <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                  ISO Date: {shiftedResult.iso}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyShifted}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Date'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
