import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Clock, Edit3, Pause, Play, Plus, Square, Timer, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { StudyPlanTask } from '../../../types/study';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StudyPlannerTool: React.FC = () => {
  const {
    studyPlans,
    saveStudyPlanTask,
    deleteStudyPlanTask,
    studyProgress,
    updateStudyProgress,
  } = useWorkspace();

  const [filterSubject, setFilterSubject] = useState('All');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [chapterTopic, setChapterTopic] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [estimatedMinutes, setEstimatedMinutes] = useState(45);
  const [notes, setNotes] = useState('');

  // Real elapsed study timer for active task
  const [timerTaskId, setTimerTaskId] = useState<string | null>(null);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const subjects = useMemo(() => {
    const set = new Set<string>(['All']);
    studyPlans.forEach((p) => {
      if (p.subject) set.add(p.subject);
    });
    return Array.from(set);
  }, [studyPlans]);

  const visibleTasks = useMemo(() => {
    const base =
      filterSubject === 'All'
        ? studyPlans
        : studyPlans.filter((t) => t.subject === filterSubject);
    return [...base].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [studyPlans, filterSubject]);

  const subjectBreakdown = useMemo(() => {
    const map = new Map<string, { logged: number; estimated: number; done: number; total: number }>();
    studyPlans.forEach((task) => {
      const key = task.subject || 'General';
      const cur = map.get(key) || { logged: 0, estimated: 0, done: 0, total: 0 };
      cur.logged += task.loggedMinutes || 0;
      cur.estimated += task.estimatedMinutes || 0;
      cur.total += 1;
      if (task.completed) cur.done += 1;
      map.set(key, cur);
    });
    return Array.from(map.entries());
  }, [studyPlans]);

  const resetForm = () => {
    setEditingId(null);
    setGoalTitle('');
    setSubject('');
    setChapterTopic('');
    setDueDate(new Date().toISOString().slice(0, 10));
    setEstimatedMinutes(45);
    setNotes('');
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim() || !subject.trim()) return;
    const existing = studyPlans.find((t) => t.id === editingId);
    await saveStudyPlanTask({
      id: editingId || `plan_${Date.now()}`,
      goalTitle: goalTitle.trim(),
      subject: subject.trim(),
      chapterTopic: chapterTopic.trim() || 'Core Topic',
      dueDate: dueDate || new Date().toISOString().slice(0, 10),
      estimatedMinutes: Math.max(5, Math.min(600, Math.round(estimatedMinutes || 30))),
      loggedMinutes: existing?.loggedMinutes || 0,
      completed: existing?.completed || false,
      notes: notes.trim(),
    });
    resetForm();
  };

  const handleToggleComplete = async (task: StudyPlanTask) => {
    await saveStudyPlanTask({
      ...task,
      completed: !task.completed,
    });
  };

  const handleLogElapsedToTask = async (task: StudyPlanTask) => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    setTimerRunning(false);
    setElapsedSeconds(0);
    setTimerTaskId(null);
    await saveStudyPlanTask({
      ...task,
      loggedMinutes: (task.loggedMinutes || 0) + mins,
    });
    await updateStudyProgress((prev) => ({
      ...prev,
      studyMinutesTotal: prev.studyMinutesTotal + mins,
    }));
  };

  const completedTasks = studyPlans.filter((t) => t.completed).length;

  return (
    <div className="space-y-6">
      {/* Honest Study Summary */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid gap-4 sm:grid-cols-3">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Completed Goals</div>
          <div className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {completedTasks} / {studyPlans.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Real Logged Study Time</div>
          <div className="font-mono text-xl font-bold text-blue-600 dark:text-blue-400 tabular-nums mt-1">
            {studyProgress.studyMinutesTotal} min
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Focus Timer</div>
          <div className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {formatTimer(elapsedSeconds)}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Create / Edit Study Goal */}
        <form
          onSubmit={handleSaveTask}
          className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit Study Goal' : 'Add Study Goal'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-blue-600 hover:underline">
                Cancel
              </button>
            )}
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-500">Goal Title</span>
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g. Complete Chapter 4 Practice Sheet"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-500">Subject</span>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Physics"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-500">Chapter / Topic</span>
              <input
                type="text"
                value={chapterTopic}
                onChange={(e) => setChapterTopic(e.target.value)}
                placeholder="e.g. Kinematics"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-500">Target Date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-500">Est. Minutes</span>
              <input
                type="number"
                min={5}
                max={600}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value) || 30)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs tabular-nums"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-500">Revision Notes (optional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key formulas, pages, or questions to revisit…"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Save Study Goal' : 'Add Study Goal'}
          </button>
        </form>

        {/* Task List + Subject Progress Bars */}
        <div className="lg:col-span-8 space-y-5">
          {subjects.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {subjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setFilterSubject(subj)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    filterSubject === subj
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
          )}

          {visibleTasks.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              No study goals added yet. Create your first study goal on the left to start tracking topics and focus time.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleTasks.map((task) => {
                const isTimingThis = timerTaskId === task.id;
                const progressPct = Math.min(
                  100,
                  Math.round(
                    ((task.loggedMinutes || 0) / Math.max(1, task.estimatedMinutes || 1)) * 100
                  )
                );

                return (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(task)}
                          aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                          className="mt-0.5 text-blue-600 dark:text-blue-400 shrink-0"
                        >
                          {task.completed ? (
                            <CheckSquare className="h-5 w-5 text-emerald-600" />
                          ) : (
                            <Square className="h-5 w-5" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-0.5">
                          <div
                            className={`text-sm font-bold ${
                              task.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.goalTitle}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {task.subject} · {task.chapterTopic} · Due {task.dueDate}
                          </div>
                          {task.notes && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                              {task.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isTimingThis ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setTimerRunning((r) => !r)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                            >
                              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                              {formatTimer(elapsedSeconds)}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLogElapsedToTask(task)}
                              className="rounded-lg border border-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                            >
                              Log Time
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setTimerTaskId(task.id);
                              setElapsedSeconds(0);
                              setTimerRunning(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                          >
                            <Timer className="h-3.5 w-3.5" /> Start Focus
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(task.id);
                            setGoalTitle(task.goalTitle);
                            setSubject(task.subject);
                            setChapterTopic(task.chapterTopic);
                            setDueDate(task.dueDate);
                            setEstimatedMinutes(task.estimatedMinutes);
                            setNotes(task.notes);
                          }}
                          aria-label="Edit goal"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStudyPlanTask(task.id)}
                          aria-label="Delete goal"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                        <span>
                          Logged {task.loggedMinutes || 0} / {task.estimatedMinutes} min
                        </span>
                        <span>{progressPct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-blue-600 transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {subjectBreakdown.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Subject Breakdown
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {subjectBreakdown.map(([subjName, stats]) => (
                  <div
                    key={subjName}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-bold text-slate-900 dark:text-slate-100">
                      <span>{subjName}</span>
                      <span className="tabular-nums">
                        {stats.done}/{stats.total} done
                      </span>
                    </div>
                    <div className="text-slate-500 font-mono tabular-nums">
                      {stats.logged} logged / {stats.estimated} est. min
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
