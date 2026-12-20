import React, { useMemo, useState } from 'react';
import { Cake, Calendar, Check, Copy, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { formatIntlDate } from '../../../i18n/translations';
import { calculateExactAge, todayLocalIsoDate } from '../../../utils/everydayEngines';

export const AgeCalculatorTool: React.FC = () => {
  const { dateFormat } = useWorkspace();
  const today = useMemo(() => todayLocalIsoDate(), []);
  const [dob, setDob] = useState<string>('1998-05-14');
  const [referenceDate, setReferenceDate] = useState<string>(today);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => calculateExactAge(dob, referenceDate), [dob, referenceDate]);

  const handleCopySummary = async () => {
    if (!result.valid) return;
    const summary = [
      `Age: ${result.years} years, ${result.months} months, ${result.days} days`,
      `Total Months: ${result.totalMonths.toLocaleString()}`,
      `Total Weeks: ${result.totalWeeks.toLocaleString()} weeks, ${result.remainingWeekDays} days`,
      `Total Days: ${result.totalDays.toLocaleString()}`,
      `Next Birthday: ${formatIntlDate(result.nextBirthdayIso, dateFormat)} (${result.daysUntilBirthday} days remaining)`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Date of Birth
            </span>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <label className="space-y-1.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Calculate Age As Of
              </span>
              <button
                type="button"
                onClick={() => setReferenceDate(todayLocalIsoDate())}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Today
              </button>
            </div>
            <input
              type="date"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
        </div>

        {!result.valid ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300"
          >
            {result.error}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Primary Exact Age Breakdown */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Exact Age
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                  {result.years} years, {result.months} months, {result.days} days
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied Summary' : 'Copy Summary'}
              </button>
            </div>

            {/* Totals & Next Birthday Grid */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Months
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {result.totalMonths.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  + {result.days} day{result.days === 1 ? '' : 's'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Weeks
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {result.totalWeeks.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  + {result.remainingWeekDays} day{result.remainingWeekDays === 1 ? '' : 's'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Days Lived
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {result.totalDays.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {(result.totalDays * 24).toLocaleString()} hours approx.
                </div>
              </div>

              <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 p-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                  <Cake className="h-3.5 w-3.5" />
                  <span>Next Birthday</span>
                </div>
                <div className="mt-1 font-mono text-base font-bold text-slate-950 dark:text-white tabular-nums">
                  {formatIntlDate(result.nextBirthdayIso, dateFormat)}
                </div>
                <div className="text-xs font-semibold text-blue-700 dark:text-blue-300 mt-0.5 tabular-nums">
                  {result.isBirthdayToday
                    ? 'Happy Birthday Today!'
                    : `${result.daysUntilBirthday} day${result.daysUntilBirthday === 1 ? '' : 's'} remaining`}
                </div>
              </div>
            </div>

            {result.leapYearNote && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                <Calendar className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{result.leapYearNote}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
