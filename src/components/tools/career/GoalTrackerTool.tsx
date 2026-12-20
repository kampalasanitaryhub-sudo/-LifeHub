import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { GoalCategory, GoalMilestone, GoalRecord } from '../../../types/career';
import { computeGoalProgress, getGoalStatusLabel } from '../../../utils/careerEngines';
import {
  downloadCareerCsv,
  downloadCareerPdf,
  downloadCareerText,
  getTodayLocalIso,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../../utils/careerStorage';

const GOAL_CATEGORIES: GoalCategory[] = ['Career', 'Business', 'Educational', 'Personal'];

export const GoalTrackerTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem } = useWorkspace();
  const todayIso = getTodayLocalIso();

  const goals = useMemo<GoalRecord[]>(
    () =>
      unpackCareerRecords<GoalRecord>(careerItems, 'goal', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Goal'),
        category: GOAL_CATEGORIES.includes(parsed.category as GoalCategory)
          ? (parsed.category as GoalCategory)
          : 'Career',
        description: String(parsed.description || ''),
        targetDate: String(parsed.targetDate || ''),
        milestones: Array.isArray(parsed.milestones) ? parsed.milestones : [],
        manualProgress: Number(parsed.manualProgress ?? env.progress ?? 0),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GoalCategory>('Career');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [manualProgress, setManualProgress] = useState(0);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});
  const [categoryFilter, setCategoryFilter] = useState<'All' | GoalCategory>('All');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const persistGoal = async (goal: GoalRecord) => {
    const pct = computeGoalProgress(goal);
    await saveCareerItem(
      packCareerEnvelope({
        id: goal.id,
        toolType: 'goal',
        title: goal.title,
        status: getGoalStatusLabel(goal, todayIso).toLowerCase(),
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate) ? goal.targetDate : '',
        progress: pct,
        payload: goal,
        createdAt: goal.createdAt,
      })
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Career');
    setDescription('');
    setTargetDate('');
    setManualProgress(0);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a goal title.');
      return;
    }
    const existing = editingId ? goals.find((g) => g.id === editingId) : undefined;
    const now = Date.now();
    const record: GoalRecord = {
      id: existing?.id || sanitizeCareerId(`goal_${now}_${Math.random().toString(36).slice(2, 6)}`, 'goal'),
      title: title.trim(),
      category,
      description: description.trim(),
      targetDate,
      milestones: existing?.milestones || [],
      manualProgress,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await persistGoal(record);
    resetForm();
  };

  const addMilestone = async (goal: GoalRecord) => {
    const text = (milestoneInputs[goal.id] || '').trim();
    if (!text) return;
    const nextMs: GoalMilestone = {
      id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: text,
      dueDate: '',
      completed: false,
    };
    await persistGoal({ ...goal, milestones: [...goal.milestones, nextMs] });
    setMilestoneInputs((prev) => ({ ...prev, [goal.id]: '' }));
  };

  const filtered = useMemo(
    () =>
      categoryFilter === 'All' ? goals : goals.filter((g) => g.category === categoryFilter),
    [goals, categoryFilter]
  );

  const avgProgress = useMemo(() => {
    if (goals.length === 0) return 0;
    return Math.round(goals.reduce((s, g) => s + computeGoalProgress(g), 0) / goals.length);
  }, [goals]);

  const categoryBreakdown = useMemo(
    () =>
      GOAL_CATEGORIES.map((cat) => {
        const list = goals.filter((g) => g.category === cat);
        const avg =
          list.length > 0
            ? Math.round(list.reduce((s, g) => s + computeGoalProgress(g), 0) / list.length)
            : 0;
        return { cat, count: list.length, avg };
      }),
    [goals]
  );

  const exportText = () =>
    [
      `GOAL TRACKER REPORT (${todayIso})`,
      `Total Goals: ${goals.length} | Overall Average Progress: ${avgProgress}%`,
      '==================================================',
      '',
      ...filtered.map((g) => {
        const pct = computeGoalProgress(g);
        const st = getGoalStatusLabel(g, todayIso);
        const msLines = g.milestones.map(
          (m) => `    - [${m.completed ? 'x' : ' '}] ${m.title}`
        );
        return `${g.title} [${g.category}] — ${pct}% (${st})${
          g.targetDate ? ` · Target: ${g.targetDate}` : ''
        }\n${g.description ? `  ${g.description}\n` : ''}${msLines.join('\n')}`;
      }),
    ].join('\n\n');

  return (
    <div className="space-y-6">
      {/* Progress Overview & Visual Category Chart */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center gap-5">
          <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0">
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-slate-200 dark:text-slate-800"
            />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke="#2563EB"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${(avgProgress / 100) * 251.2} 251.2`}
              transform="rotate(-90 50 50)"
            />
            <text
              x="50"
              y="54"
              textAnchor="middle"
              className="fill-slate-900 dark:fill-white text-lg font-extrabold"
              fontSize="18"
            >
              {avgProgress}%
            </text>
          </svg>
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Overall Goal Progress
            </div>
            <div className="text-xl font-extrabold">{goals.length} Tracked Goals</div>
            <div className="text-xs text-slate-500">
              {goals.filter((g) => computeGoalProgress(g) >= 100).length} completed
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Progress by Category
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {categoryBreakdown.map((item) => (
              <div key={item.cat} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    {item.cat} ({item.count})
                  </span>
                  <span className="font-mono font-bold tabular-nums">{item.avg}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{ width: `${item.avg}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create / Edit Goal Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {editingId ? 'Edit Goal' : 'Create New Goal'}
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
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Goal title (e.g. Complete Cloud Certification) *"
            className="sm:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as GoalCategory)}
            aria-label="Goal Category"
            className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold"
          >
            {GOAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            aria-label="Target Date"
            className="sm:col-span-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Why this goal matters or success criteria…"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition shrink-0"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Save Goal' : 'Add Goal'}
          </button>
        </div>
        {errorMsg && <p className="text-xs text-rose-500">{errorMsg}</p>}
      </form>

      {/* Filter & Export */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...GOAL_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                categoryFilter === cat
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
                ['Goal', 'Category', 'Progress %', 'Status', 'Target Date', 'Milestones Done'],
                filtered.map((g) => [
                  g.title,
                  g.category,
                  computeGoalProgress(g),
                  getGoalStatusLabel(g, todayIso),
                  g.targetDate,
                  `${g.milestones.filter((m) => m.completed).length}/${g.milestones.length}`,
                ]),
                `lifehub-goals-${todayIso}.csv`
              )
            }
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCareerText(exportText(), `lifehub-goals-${todayIso}.txt`)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <FileText className="h-3.5 w-3.5" /> .TXT
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCareerPdf('Goal Progress Report', exportText(), `lifehub-goals-${todayIso}.pdf`)
            }
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Goal Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-xs text-slate-500">
          No goals tracked yet. Add a Personal, Career, Business, or Educational goal above.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((goal) => {
            const pct = computeGoalProgress(goal);
            const st = getGoalStatusLabel(goal, todayIso);
            const badgeCls =
              st === 'Completed'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : st === 'Overdue'
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : st === 'Due Soon'
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300';

            return (
              <div
                key={goal.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold">
                        {goal.category}
                      </span>
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${badgeCls}`}>
                        {st}
                      </span>
                      {goal.targetDate && (
                        <span className="text-[11px] font-mono text-slate-500">
                          Target: {goal.targetDate}
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <Target className="h-4 w-4 text-blue-500 shrink-0" />
                      <span>{goal.title}</span>
                    </h4>
                    {goal.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  <div className="no-print flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(goal.id);
                        setTitle(goal.title);
                        setCategory(goal.category);
                        setDescription(goal.description);
                        setTargetDate(goal.targetDate);
                        setManualProgress(goal.manualProgress);
                      }}
                      aria-label={`Edit ${goal.title}`}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCareerItem(goal.id)}
                      aria-label={`Delete ${goal.title}`}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">
                      {goal.milestones.length > 0
                        ? `Milestones (${goal.milestones.filter((m) => m.completed).length}/${goal.milestones.length})`
                        : 'Manual Progress'}
                    </span>
                    <span className="font-bold tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {goal.milestones.length === 0 && (
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={goal.manualProgress}
                      onChange={(e) =>
                        persistGoal({ ...goal, manualProgress: Number(e.target.value) })
                      }
                      aria-label={`Progress slider for ${goal.title}`}
                      className="no-print w-full accent-blue-600"
                    />
                  )}
                </div>

                {/* Milestones */}
                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                  {goal.milestones.map((ms) => (
                    <div key={ms.id} className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          persistGoal({
                            ...goal,
                            milestones: goal.milestones.map((x) =>
                              x.id === ms.id ? { ...x, completed: !x.completed } : x
                            ),
                          })
                        }
                        className="flex items-center gap-2 text-left min-w-0 flex-1"
                      >
                        <span
                          className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                            ms.completed
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {ms.completed && <Check className="h-3 w-3" />}
                        </span>
                        <span className={ms.completed ? 'line-through text-slate-400' : ''}>
                          {ms.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistGoal({
                            ...goal,
                            milestones: goal.milestones.filter((x) => x.id !== ms.id),
                          })
                        }
                        aria-label={`Remove milestone ${ms.title}`}
                        className="no-print p-1 text-rose-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}

                  <div className="no-print flex gap-2 pt-1">
                    <input
                      type="text"
                      value={milestoneInputs[goal.id] || ''}
                      onChange={(e) =>
                        setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addMilestone(goal);
                        }
                      }}
                      placeholder="Add milestone step…"
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => addMilestone(goal)}
                      className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      + Step
                    </button>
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
