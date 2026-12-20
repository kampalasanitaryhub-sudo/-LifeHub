import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  SortAsc,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type {
  DailyPlanActivity,
  DailyPlanRecord,
  DailyPriorityItem,
} from '../../../types/career';
import { addDaysToIso, formatDailyPlanText, formatReadableDate } from '../../../utils/careerEngines';
import {
  downloadCareerCsv,
  downloadCareerPdf,
  downloadCareerText,
  getTodayLocalIso,
  packCareerEnvelope,
  unpackCareerRecords,
} from '../../../utils/careerStorage';

const BLOCK_CATEGORIES = ['Deep Work', 'Meetings', 'Career', 'Personal', 'Health', 'Admin'];

export const DailyPlannerTool: React.FC = () => {
  const { careerItems, saveCareerItem } = useWorkspace();
  const todayIso = getTodayLocalIso();
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const plans = useMemo<DailyPlanRecord[]>(
    () =>
      unpackCareerRecords<DailyPlanRecord>(careerItems, 'daily-plan', (parsed, env) => ({
        id: env.id,
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.dateKey || env.dateKey))
          ? String(parsed.dateKey || env.dateKey)
          : todayIso,
        priorities: Array.isArray(parsed.priorities) ? parsed.priorities : [],
        activities: Array.isArray(parsed.activities) ? parsed.activities : [],
        notes: String(parsed.notes || ''),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems, todayIso]
  );

  const activePlan = useMemo<DailyPlanRecord>(() => {
    const found = plans.find((p) => p.dateKey === selectedDate);
    if (found) return found;
    return {
      id: `daily_${selectedDate}`,
      dateKey: selectedDate,
      priorities: [],
      activities: [],
      notes: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }, [plans, selectedDate]);

  // Activity form
  const [editingActId, setEditingActId] = useState<string | null>(null);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [actTitle, setActTitle] = useState('');
  const [actCategory, setActCategory] = useState('Deep Work');
  const [actNotes, setActNotes] = useState('');
  const [priorityText, setPriorityText] = useState('');

  const persistPlan = async (nextPlan: DailyPlanRecord) => {
    const totalItems = nextPlan.activities.length + nextPlan.priorities.length;
    const doneItems =
      nextPlan.activities.filter((a) => a.completed).length +
      nextPlan.priorities.filter((p) => p.completed).length;
    const progress = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

    await saveCareerItem(
      packCareerEnvelope({
        id: `daily_${nextPlan.dateKey}`,
        toolType: 'daily-plan',
        title: `Daily Plan — ${nextPlan.dateKey}`,
        status: progress === 100 && totalItems > 0 ? 'completed' : 'active',
        dateKey: nextPlan.dateKey,
        progress,
        payload: { ...nextPlan, id: `daily_${nextPlan.dateKey}`, updatedAt: Date.now() },
        createdAt: nextPlan.createdAt,
      })
    );
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actTitle.trim()) return;
    const updatedActs: DailyPlanActivity[] = editingActId
      ? activePlan.activities.map((a) =>
          a.id === editingActId
            ? {
                ...a,
                startTime,
                endTime,
                title: actTitle.trim(),
                category: actCategory,
                notes: actNotes.trim(),
              }
            : a
        )
      : [
          ...activePlan.activities,
          {
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            startTime,
            endTime,
            title: actTitle.trim(),
            category: actCategory,
            notes: actNotes.trim(),
            completed: false,
          },
        ];

    await persistPlan({ ...activePlan, activities: updatedActs });
    setEditingActId(null);
    setActTitle('');
    setActNotes('');
  };

  const moveActivity = async (idx: number, dir: -1 | 1) => {
    const next = [...activePlan.activities];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    await persistPlan({ ...activePlan, activities: next });
  };

  const sortByTime = async () => {
    const sorted = [...activePlan.activities].sort((a, b) =>
      `${a.startTime}${a.endTime}`.localeCompare(`${b.startTime}${b.endTime}`)
    );
    await persistPlan({ ...activePlan, activities: sorted });
  };

  const handleAddPriority = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priorityText.trim() || activePlan.priorities.length >= 3) return;
    const item: DailyPriorityItem = {
      id: `pri_${Date.now()}`,
      text: priorityText.trim(),
      completed: false,
    };
    await persistPlan({
      ...activePlan,
      priorities: [...activePlan.priorities, item],
    });
    setPriorityText('');
  };

  const completedActs = activePlan.activities.filter((a) => a.completed).length;
  const remainingActs = activePlan.activities.length - completedActs;
  const completionPct =
    activePlan.activities.length > 0
      ? Math.round((completedActs / activePlan.activities.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Date Navigator & Stats Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysToIso(selectedDate, -1))}
            aria-label="Previous day"
            className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:border-blue-500"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            aria-label="Select planner date"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono font-semibold"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysToIso(selectedDate, 1))}
            aria-label="Next day"
            className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 hover:border-blue-500"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(todayIso)}
            className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
              selectedDate === todayIso
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            Today
          </button>
          <div className="pl-1 text-sm font-bold text-slate-900 dark:text-slate-100">
            {formatReadableDate(selectedDate)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-slate-500">Completed: </span>
            <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
              {completedActs}
            </strong>
          </div>
          <div>
            <span className="text-slate-500">Remaining: </span>
            <strong className="text-blue-600 dark:text-blue-400 tabular-nums">
              {remainingActs}
            </strong>
          </div>
          <div className="font-bold tabular-nums">{completionPct}% Done</div>
          <div className="no-print flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                downloadCareerCsv(
                  ['Date', 'Start', 'End', 'Activity', 'Category', 'Status', 'Notes'],
                  activePlan.activities.map((a) => [
                    selectedDate,
                    a.startTime,
                    a.endTime,
                    a.title,
                    a.category,
                    a.completed ? 'Done' : 'Pending',
                    a.notes,
                  ]),
                  `daily-plan-${selectedDate}.csv`
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerText(formatDailyPlanText(activePlan), `daily-plan-${selectedDate}.txt`)
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
            >
              <FileText className="h-3.5 w-3.5" /> .TXT
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerPdf(
                  `Daily Plan — ${formatReadableDate(selectedDate)}`,
                  formatDailyPlanText(activePlan),
                  `daily-plan-${selectedDate}.pdf`
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Top 3 Priorities & Notes + Schedule Activity Form */}
        <div className="lg:col-span-5 space-y-4">
          {/* Top 3 Daily Priorities */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Top 3 Daily Priorities ({activePlan.priorities.length}/3)
            </h3>
            {activePlan.priorities.length > 0 && (
              <div className="space-y-2">
                {activePlan.priorities.map((pri, idx) => (
                  <div
                    key={pri.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        persistPlan({
                          ...activePlan,
                          priorities: activePlan.priorities.map((x) =>
                            x.id === pri.id ? { ...x, completed: !x.completed } : x
                          ),
                        })
                      }
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      <span
                        className={`h-5 w-5 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 ${
                          pri.completed
                            ? 'bg-emerald-600 text-white'
                            : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                        }`}
                      >
                        {pri.completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <span
                        className={`text-xs font-semibold truncate ${
                          pri.completed ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {pri.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persistPlan({
                          ...activePlan,
                          priorities: activePlan.priorities.filter((x) => x.id !== pri.id),
                        })
                      }
                      aria-label="Delete priority"
                      className="no-print p-1 text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activePlan.priorities.length < 3 && (
              <form onSubmit={handleAddPriority} className="no-print flex gap-2">
                <input
                  type="text"
                  value={priorityText}
                  onChange={(e) => setPriorityText(e.target.value)}
                  placeholder="Add top priority…"
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Add
                </button>
              </form>
            )}
          </div>

          {/* Add Time Block Form */}
          <form
            onSubmit={handleSaveActivity}
            className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {editingActId ? 'Edit Time Block' : 'Schedule Time Block'}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-[11px] font-medium text-slate-500">
                Start Time
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                />
              </label>
              <label className="block text-[11px] font-medium text-slate-500">
                End Time
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono"
                />
              </label>
            </div>
            <input
              type="text"
              value={actTitle}
              onChange={(e) => setActTitle(e.target.value)}
              placeholder="Activity or task title *"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={actCategory}
                onChange={(e) => setActCategory(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold"
              >
                {BLOCK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={actNotes}
                onChange={(e) => setActNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingActId ? 'Update Block' : 'Add to Schedule'}
              </button>
              {editingActId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingActId(null);
                    setActTitle('');
                    setActNotes('');
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Daily Notes */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Daily Notes &amp; Reflections
            </h3>
            <textarea
              rows={4}
              value={activePlan.notes}
              onChange={(e) => persistPlan({ ...activePlan, notes: e.target.value })}
              placeholder="Write daily reminders, energy notes, or end-of-day wrap-up…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs leading-relaxed"
            />
          </div>
        </div>

        {/* Right: Time-Blocked Schedule */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-bold">Time-Blocked Schedule</h3>
            </div>
            {activePlan.activities.length > 1 && (
              <button
                type="button"
                onClick={sortByTime}
                className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
              >
                <SortAsc className="h-3.5 w-3.5" /> Sort by Time
              </button>
            )}
          </div>

          {activePlan.activities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-xs text-slate-500">
              No activities scheduled for {selectedDate} yet. Add your first time block on the left.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activePlan.activities.map((act, idx) => (
                <div
                  key={act.id}
                  className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                    act.completed
                      ? 'border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        persistPlan({
                          ...activePlan,
                          activities: activePlan.activities.map((x) =>
                            x.id === act.id ? { ...x, completed: !x.completed } : x
                          ),
                        })
                      }
                      aria-label={`Toggle ${act.title}`}
                      className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                        act.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {act.completed && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[11px] font-mono font-semibold text-blue-700 dark:text-blue-300">
                          <Clock className="h-3 w-3" />
                          {act.startTime}–{act.endTime}
                        </span>
                        <span className="rounded-md bg-slate-200/70 dark:bg-slate-700 px-2 py-0.5 text-[11px] font-medium">
                          {act.category}
                        </span>
                      </div>
                      <div
                        className={`text-sm font-semibold ${
                          act.completed ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {act.title}
                      </div>
                      {act.notes && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">{act.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="no-print flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveActivity(idx, -1)}
                      aria-label="Move activity up"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activePlan.activities.length - 1}
                      onClick={() => moveActivity(idx, 1)}
                      aria-label="Move activity down"
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingActId(act.id);
                        setStartTime(act.startTime);
                        setEndTime(act.endTime);
                        setActTitle(act.title);
                        setActCategory(act.category);
                        setActNotes(act.notes);
                      }}
                      aria-label={`Edit ${act.title}`}
                      className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        persistPlan({
                          ...activePlan,
                          activities: activePlan.activities.filter((x) => x.id !== act.id),
                        })
                      }
                      aria-label={`Delete ${act.title}`}
                      className="p-1 text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
