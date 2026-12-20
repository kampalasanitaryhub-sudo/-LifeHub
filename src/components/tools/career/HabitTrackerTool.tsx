import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Flame,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { HabitFrequency, HabitRecord } from '../../../types/career';
import {
  addDaysToIso,
  computeHabitStats,
  getWeekStartMondayIso,
  isHabitScheduledOnDate,
} from '../../../utils/careerEngines';
import {
  downloadCareerCsv,
  downloadCareerPdf,
  downloadCareerText,
  getTodayLocalIso,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../../utils/careerStorage';

const HABIT_CATEGORIES = ['Productivity', 'Career Growth', 'Health', 'Learning', 'Finance'];

const WEEKDAY_BUTTONS = [
  { label: 'Mon', dow: 1 },
  { label: 'Tue', dow: 2 },
  { label: 'Wed', dow: 3 },
  { label: 'Thu', dow: 4 },
  { label: 'Fri', dow: 5 },
  { label: 'Sat', dow: 6 },
  { label: 'Sun', dow: 0 },
];

export const HabitTrackerTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem } = useWorkspace();
  const todayIso = getTodayLocalIso();
  const weekMondayIso = getWeekStartMondayIso(todayIso);

  const habits = useMemo<HabitRecord[]>(
    () =>
      unpackCareerRecords<HabitRecord>(careerItems, 'habit', (parsed, env) => ({
        id: env.id,
        name: String(parsed.name || env.title || 'Habit'),
        category: String(parsed.category || 'Productivity'),
        frequency:
          parsed.frequency === 'daily' || parsed.frequency === 'weekly' || parsed.frequency === 'custom'
            ? parsed.frequency
            : 'daily',
        weeklyTarget: Math.min(7, Math.max(1, Number(parsed.weeklyTarget || 3))),
        customDays: Array.isArray(parsed.customDays) ? parsed.customDays : [1, 3, 5],
        completedDates: Array.isArray(parsed.completedDates) ? parsed.completedDates : [],
        notes: String(parsed.notes || ''),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Productivity');
  const [frequency, setFrequency] = useState<HabitFrequency>('daily');
  const [weeklyTarget, setWeeklyTarget] = useState(4);
  const [customDays, setCustomDays] = useState<number[]>([1, 3, 5]);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('All');

  const persistHabit = async (habit: HabitRecord) => {
    const stats = computeHabitStats(habit, todayIso);
    await saveCareerItem(
      packCareerEnvelope({
        id: habit.id,
        toolType: 'habit',
        title: habit.name,
        status: stats.completedToday ? 'done-today' : 'pending',
        dateKey: todayIso,
        progress: stats.weekPercent,
        payload: { ...habit, updatedAt: Date.now() },
        createdAt: habit.createdAt,
      })
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('Productivity');
    setFrequency('daily');
    setWeeklyTarget(4);
    setCustomDays([1, 3, 5]);
    setNotes('');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Please enter a habit name.');
      return;
    }
    if (frequency === 'custom' && customDays.length === 0) {
      setErrorMsg('Select at least one weekday for a custom schedule.');
      return;
    }
    const existing = editingId ? habits.find((h) => h.id === editingId) : undefined;
    const now = Date.now();
    const record: HabitRecord = {
      id:
        existing?.id ||
        sanitizeCareerId(`habit_${now}_${Math.random().toString(36).slice(2, 6)}`, 'habit'),
      name: name.trim(),
      category,
      frequency,
      weeklyTarget,
      customDays: [...customDays],
      completedDates: existing?.completedDates || [],
      notes: notes.trim(),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await persistHabit(record);
    resetForm();
  };

  const toggleDate = async (habit: HabitRecord, isoDate: string) => {
    const exists = habit.completedDates.includes(isoDate);
    const nextDates = exists
      ? habit.completedDates.filter((d) => d !== isoDate)
      : [...habit.completedDates, isoDate].sort();
    await persistHabit({ ...habit, completedDates: nextDates });
  };

  const weekDates = useMemo(
    () =>
      WEEKDAY_BUTTONS.map((btn, idx) => ({
        ...btn,
        iso: addDaysToIso(weekMondayIso, idx),
      })),
    [weekMondayIso]
  );

  const last28Dates = useMemo(
    () => Array.from({ length: 28 }, (_, i) => addDaysToIso(todayIso, -(27 - i))),
    [todayIso]
  );

  const summary = useMemo(() => {
    const scheduledToday = habits.filter((h) => isHabitScheduledOnDate(h, todayIso)).length;
    const doneToday = habits.filter((h) => h.completedDates.includes(todayIso)).length;
    const allStats = habits.map((h) => computeHabitStats(h, todayIso));
    const topStreak = allStats.reduce((max, s) => Math.max(max, s.currentStreak), 0);
    const avgConsistency =
      allStats.length > 0
        ? Math.round(allStats.reduce((sum, s) => sum + s.last28Rate, 0) / allStats.length)
        : 0;
    return { scheduledToday, doneToday, topStreak, avgConsistency };
  }, [habits, todayIso]);

  const filteredHabits = useMemo(
    () => (filterCategory === 'All' ? habits : habits.filter((h) => h.category === filterCategory)),
    [habits, filterCategory]
  );

  const exportText = () =>
    [
      `HABIT TRACKER REPORT (${todayIso})`,
      `Done Today: ${summary.doneToday}/${habits.length} | Avg 28-Day Consistency: ${summary.avgConsistency}%`,
      '==================================================',
      '',
      ...filteredHabits.map((h) => {
        const s = computeHabitStats(h, todayIso);
        return `${h.name} [${h.category} · ${h.frequency}] — Week: ${s.weekDone}/${s.weekTarget} (${s.weekPercent}%) | Streak: ${s.currentStreak}${s.streakUnit} | Best: ${s.bestStreak}${s.streakUnit} | 28d Rate: ${s.last28Rate}%`;
      }),
    ].join('\n');

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Habits
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{habits.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Completed Today
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {summary.doneToday}
            <span className="text-xs font-normal text-slate-500">/{summary.scheduledToday}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Top Active Streak
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums flex items-center gap-1.5">
            <Flame className="h-5 w-5" />
            {summary.topStreak}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            28-Day Consistency
          </div>
          <div className="mt-1 text-2xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
            {summary.avgConsistency}%
          </div>
        </div>
      </div>

      {/* Add / Edit Habit Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {editingId ? 'Edit Habit' : 'Add New Habit'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600"
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Habit name (e.g. Read 20 pages, Deep work 90 min) *"
            className="sm:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Habit Category"
            className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold"
          >
            {HABIT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
            aria-label="Habit Frequency"
            className="sm:col-span-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold"
          >
            <option value="daily">Daily Habit</option>
            <option value="weekly">Weekly Goal (N× per week)</option>
            <option value="custom">Custom Weekdays</option>
          </select>
        </div>

        {frequency === 'weekly' && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-slate-500">Weekly Target:</span>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setWeeklyTarget(n)}
                className={`h-8 w-8 rounded-lg border font-bold ${
                  weeklyTarget === n
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {n}×
              </button>
            ))}
          </div>
        )}

        {frequency === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-500">Scheduled Days:</span>
            {WEEKDAY_BUTTONS.map((d) => {
              const active = customDays.includes(d.dow);
              return (
                <button
                  key={d.dow}
                  type="button"
                  onClick={() =>
                    setCustomDays((prev) =>
                      prev.includes(d.dow)
                        ? prev.filter((x) => x !== d.dow)
                        : [...prev, d.dow]
                    )
                  }
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Cue or reward note (optional)…"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition shrink-0"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Save Habit' : 'Add Habit'}
          </button>
        </div>
        {errorMsg && <p className="text-xs text-rose-500">{errorMsg}</p>}
      </form>

      {/* Filter & Export */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['All', ...HABIT_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                filterCategory === cat
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCareerCsv(
                ['Habit', 'Category', 'Frequency', 'Week Done', 'Week Target', 'Streak', 'Best Streak', '28-Day Rate %'],
                filteredHabits.map((h) => {
                  const s = computeHabitStats(h, todayIso);
                  return [
                    h.name,
                    h.category,
                    h.frequency,
                    s.weekDone,
                    s.weekTarget,
                    `${s.currentStreak}${s.streakUnit}`,
                    `${s.bestStreak}${s.streakUnit}`,
                    s.last28Rate,
                  ];
                }),
                `lifehub-habits-${todayIso}.csv`
              )
            }
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCareerText(exportText(), `lifehub-habits-${todayIso}.txt`)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <FileText className="h-3.5 w-3.5" /> .TXT
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCareerPdf('Habit Consistency Report', exportText(), `lifehub-habits-${todayIso}.pdf`)
            }
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Habit Cards */}
      {filteredHabits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-xs text-slate-500 space-y-2">
          <CalendarCheck className="h-7 w-7 text-blue-500 mx-auto" />
          <p>No habits added yet. Create a daily, weekly, or custom-weekday habit above.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredHabits.map((habit) => {
            const stats = computeHabitStats(habit, todayIso);
            const doneSet = new Set(habit.completedDates);
            const scheduleLabel =
              habit.frequency === 'daily'
                ? 'Daily'
                : habit.frequency === 'weekly'
                  ? `${habit.weeklyTarget}× / week`
                  : WEEKDAY_BUTTONS.filter((d) => habit.customDays.includes(d.dow))
                      .map((d) => d.label)
                      .join(', ');

            return (
              <div
                key={habit.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold">
                        {habit.category}
                      </span>
                      <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-2 py-0.5 text-[11px] font-semibold">
                        {scheduleLabel}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      {habit.name}
                    </h4>
                    {habit.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{habit.notes}</p>
                    )}
                  </div>

                  <div className="no-print flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleDate(habit, todayIso)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        stats.completedToday
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {stats.completedToday ? 'Done Today' : 'Check In'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(habit.id);
                        setName(habit.name);
                        setCategory(habit.category);
                        setFrequency(habit.frequency);
                        setWeeklyTarget(habit.weeklyTarget);
                        setCustomDays(habit.customDays);
                        setNotes(habit.notes);
                      }}
                      aria-label={`Edit ${habit.name}`}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCareerItem(habit.id)}
                      aria-label={`Delete ${habit.name}`}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Live Metrics */}
                <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-slate-50 dark:bg-slate-950/60 p-2.5 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">Current Streak</div>
                    <div className="font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                      {stats.currentStreak} {stats.streakUnit}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">Best Streak</div>
                    <div className="font-bold tabular-nums">
                      {stats.bestStreak} {stats.streakUnit}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 uppercase">28-Day Rate</div>
                    <div className="font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                      {stats.last28Rate}%
                    </div>
                  </div>
                </div>

                {/* Weekly Progress Bar + Mon-Sun Toggle Grid */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-500">
                      This Week ({stats.weekDone}/{stats.weekTarget})
                    </span>
                    <span className="font-bold tabular-nums">{stats.weekPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        stats.weekPercent >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${stats.weekPercent}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 pt-1">
                    {weekDates.map((day) => {
                      const done = doneSet.has(day.iso);
                      const isToday = day.iso === todayIso;
                      const scheduled = isHabitScheduledOnDate(habit, day.iso);
                      return (
                        <button
                          key={day.iso}
                          type="button"
                          onClick={() => toggleDate(habit, day.iso)}
                          title={`${day.label} (${day.iso})`}
                          className={`rounded-lg py-2 flex flex-col items-center gap-0.5 border text-[10px] font-semibold transition ${
                            done
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : isToday
                                ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                                : scheduled
                                  ? 'border-slate-200 dark:border-slate-700 hover:border-blue-500'
                                  : 'border-dashed border-slate-200 dark:border-slate-800 text-slate-400'
                          }`}
                        >
                          <span>{day.label}</span>
                          <span>{done ? '✓' : day.iso.slice(8)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 28-Day Visual History */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    28-Day Completion History (Click any day to toggle)
                  </div>
                  <div className="grid grid-cols-14 gap-1">
                    {last28Dates.map((dIso) => {
                      const done = doneSet.has(dIso);
                      const scheduled = isHabitScheduledOnDate(habit, dIso);
                      return (
                        <button
                          key={dIso}
                          type="button"
                          onClick={() => toggleDate(habit, dIso)}
                          title={`${dIso}${done ? ' — Completed' : ''}`}
                          aria-label={`Toggle ${habit.name} for ${dIso}`}
                          className={`h-4 rounded transition ${
                            done
                              ? 'bg-emerald-500 hover:bg-emerald-600'
                              : scheduled
                                ? 'bg-slate-200 dark:bg-slate-800 hover:bg-blue-400'
                                : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
