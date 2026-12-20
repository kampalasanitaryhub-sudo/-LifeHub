import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { TaskPriority, TodoTaskItem, TodoTaskStatus } from '../../../types/career';
import { computeTodoStats } from '../../../utils/careerEngines';
import {
  downloadCareerCsv,
  downloadCareerPdf,
  downloadCareerText,
  getTodayLocalIso,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../../utils/careerStorage';

const DEFAULT_CATEGORIES = ['Work', 'Career', 'Personal', 'Business', 'Errands', 'Finance'];

export const TodoListTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem } = useWorkspace();
  const todayIso = getTodayLocalIso();

  const resolveStatus = (parsedStatus: unknown, completed: boolean): TodoTaskStatus => {
    if (completed) return 'Completed';
    if (parsedStatus === 'In Progress') return 'In Progress';
    return 'Pending';
  };

  const tasks = useMemo<TodoTaskItem[]>(
    () =>
      unpackCareerRecords<TodoTaskItem>(careerItems, 'todo', (parsed, env) => {
        const completed = Boolean(parsed.completed);
        return {
          id: env.id,
          title: String(parsed.title || env.title || 'Task'),
          notes: String(parsed.notes || ''),
          category: String(parsed.category || 'Work'),
          priority:
            parsed.priority === 'High' || parsed.priority === 'Low' ? parsed.priority : 'Medium',
          dueDate: String(parsed.dueDate || ''),
          status: resolveStatus(parsed.status, completed),
          completed,
          completedAt: typeof parsed.completedAt === 'number' ? parsed.completedAt : null,
          ...(typeof parsed.projectId === 'string' && parsed.projectId ? { projectId: parsed.projectId } : {}),
          ...(typeof parsed.projectName === 'string' && parsed.projectName ? { projectName: parsed.projectName } : {}),
          createdAt: env.createdAt,
          updatedAt: env.updatedAt,
        };
      }).sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pRank = { High: 0, Medium: 1, Low: 2 };
        if (pRank[a.priority] !== pRank[b.priority]) return pRank[a.priority] - pRank[b.priority];
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      }),
    [careerItems]
  );

  const stats = useMemo(() => computeTodoStats(tasks, todayIso), [tasks, todayIso]);
  const inProgressCount = useMemo(
    () => tasks.filter((t) => !t.completed && t.status === 'In Progress').length,
    [tasks]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('Work');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [taskStatusInput, setTaskStatusInput] = useState<TodoTaskStatus>('Pending');
  const [dueDate, setDueDate] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'in-progress' | 'completed' | 'overdue' | 'today'
  >('all');
  const [priorityFilter, setPriorityFilter] = useState<'All' | TaskPriority>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    tasks.forEach((t) => {
      if (t.category.trim()) set.add(t.category.trim());
    });
    return Array.from(set);
  }, [tasks]);

  const persistTask = async (task: TodoTaskItem) => {
    const normalizedStatus: TodoTaskStatus = task.completed
      ? 'Completed'
      : task.status === 'In Progress'
      ? 'In Progress'
      : 'Pending';
    await saveCareerItem(
      packCareerEnvelope({
        id: task.id,
        toolType: 'todo',
        title: task.title,
        status:
          normalizedStatus === 'Completed'
            ? 'completed'
            : normalizedStatus === 'In Progress'
            ? 'in-progress'
            : task.priority.toLowerCase(),
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) ? task.dueDate : '',
        progress: normalizedStatus === 'Completed' ? 100 : normalizedStatus === 'In Progress' ? 50 : 0,
        payload: { ...task, status: normalizedStatus },
        createdAt: task.createdAt,
      })
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setNotes('');
    setCategory('Work');
    setPriority('Medium');
    setTaskStatusInput('Pending');
    setDueDate('');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a task title.');
      return;
    }
    const existing = editingId ? tasks.find((t) => t.id === editingId) : undefined;
    const now = Date.now();
    const isCompleted = taskStatusInput === 'Completed';
    const record: TodoTaskItem = {
      id: existing?.id || sanitizeCareerId(`todo_${now}_${Math.random().toString(36).slice(2, 6)}`, 'todo'),
      title: title.trim(),
      notes: notes.trim(),
      category: category.trim() || 'Work',
      priority,
      dueDate,
      status: taskStatusInput,
      completed: isCompleted,
      completedAt: isCompleted ? existing?.completedAt ?? now : null,
      ...(existing?.projectId ? { projectId: existing.projectId } : {}),
      ...(existing?.projectName ? { projectName: existing.projectName } : {}),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await persistTask(record);
    resetForm();
  };

  const changeTaskStatus = async (task: TodoTaskItem, nextStatus: TodoTaskStatus) => {
    const isDone = nextStatus === 'Completed';
    await persistTask({
      ...task,
      status: nextStatus,
      completed: isDone,
      completedAt: isDone ? Date.now() : null,
      updatedAt: Date.now(),
    });
  };

  const toggleComplete = async (task: TodoTaskItem) => {
    await changeTaskStatus(task, task.completed ? 'Pending' : 'Completed');
  };

  const startEdit = (task: TodoTaskItem) => {
    setEditingId(task.id);
    setTitle(task.title);
    setNotes(task.notes);
    setCategory(task.category);
    setPriority(task.priority);
    setTaskStatusInput(task.status || (task.completed ? 'Completed' : 'Pending'));
    setDueDate(task.dueDate);
    setErrorMsg(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter === 'pending' && t.completed) return false;
      if (statusFilter === 'in-progress' && (t.completed || t.status !== 'In Progress')) return false;
      if (statusFilter === 'completed' && !t.completed) return false;
      if (statusFilter === 'overdue' && (t.completed || !t.dueDate || t.dueDate >= todayIso))
        return false;
      if (statusFilter === 'today' && (t.completed || t.dueDate !== todayIso)) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (q && !`${t.title} ${t.notes} ${t.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, statusFilter, priorityFilter, categoryFilter, search, todayIso]);

  const pendingList = filtered.filter((t) => !t.completed);
  const completedList = filtered.filter((t) => t.completed);

  const exportText = () =>
    [
      `TO-DO LIST SUMMARY (${todayIso})`,
      `Total: ${stats.total} | Pending: ${stats.pending} | Completed: ${stats.completed} (${stats.percent}%) | Overdue: ${stats.overdue}`,
      '==================================================',
      '',
      'PENDING TASKS:',
      ...(pendingList.length > 0
        ? pendingList.map(
            (t) =>
              `  [ ] [${t.priority}] ${t.title} (${t.category})${t.dueDate ? ` — Due: ${t.dueDate}` : ''}${t.notes ? `\n      Notes: ${t.notes}` : ''}`
          )
        : ['  (None)']),
      '',
      'COMPLETED TASKS:',
      ...(completedList.length > 0
        ? completedList.map(
            (t) => `  [x] [${t.priority}] ${t.title} (${t.category})`
          )
        : ['  (None)']),
    ].join('\n');

  const priorityBadge = (p: TaskPriority) => {
    if (p === 'High')
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900';
    if (p === 'Medium')
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900';
    return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  };

  return (
    <div className="space-y-6">
      {/* Live Stats Bar */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500">Total Tasks</div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500">Pending</div>
          <div className="mt-1 text-2xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
            {stats.pending}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500">Completed</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {stats.completed}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-medium text-slate-500">Due Today</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
            {stats.dueToday}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Progress</span>
            <span className="tabular-nums font-bold">{stats.percent}%</span>
          </div>
          <div className="mt-3 h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${stats.percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Add / Edit Task Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {editingId ? 'Edit Task' : 'Add New Task'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600"
            >
              <X className="h-3.5 w-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-12">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to be done? *"
            className="sm:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            aria-label="Priority"
            className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold"
          >
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Category"
            className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold"
          >
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            aria-label="Deadline Date"
            className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-mono"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes, links, or context…"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition shrink-0"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Save Changes' : 'Add Task'}
          </button>
        </div>
        {errorMsg && <p className="text-xs text-rose-500">{errorMsg}</p>}
      </form>

      {/* Filter & Export Controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Active ({stats.pending})</option>
            <option value="in-progress">In Progress ({inProgressCount})</option>
            <option value="completed">Completed ({stats.completed})</option>
            <option value="today">Due Today ({stats.dueToday})</option>
            <option value="overdue">Overdue ({stats.overdue})</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
          >
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
          >
            <option value="All">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCareerCsv(
                ['Title', 'Status', 'Priority', 'Category', 'Due Date', 'Notes'],
                filtered.map((t) => [
                  t.title,
                  t.completed ? 'Completed' : 'Pending',
                  t.priority,
                  t.category,
                  t.dueDate,
                  t.notes,
                ]),
                `lifehub-todos-${todayIso}.csv`
              )
            }
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCareerText(exportText(), `lifehub-todos-${todayIso}.txt`)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <FileText className="h-3.5 w-3.5" /> .TXT
          </button>
          <button
            type="button"
            onClick={() =>
              downloadCareerPdf(
                'To-Do Task Summary',
                exportText(),
                `lifehub-todos-${todayIso}.pdf`,
                `Exported ${todayIso}`
              )
            }
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold hover:border-blue-500"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      {/* Pending & Completed Task Lists */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pending Tasks ({pendingList.length})
          </h3>
          {pendingList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
              No pending tasks match your filters. Add a task above to get started.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingList.map((task) => {
                const isOverdue = Boolean(task.dueDate && task.dueDate < todayIso);
                const isToday = task.dueDate === todayIso;
                return (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleComplete(task)}
                        aria-label={`Mark ${task.title} complete`}
                        className="mt-0.5 h-5 w-5 rounded-md border-2 border-slate-300 dark:border-slate-600 hover:border-blue-600 flex items-center justify-center shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {task.title}
                        </div>
                        {task.notes && (
                          <p className="text-xs text-slate-600 dark:text-slate-400">{task.notes}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${priorityBadge(
                              task.priority
                            )}`}
                          >
                            {task.priority}
                          </span>
                          <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            {task.category}
                          </span>
                          {task.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-mono ${
                                isOverdue
                                  ? 'text-rose-600 dark:text-rose-400 font-bold'
                                  : isToday
                                    ? 'text-amber-600 dark:text-amber-400 font-bold'
                                    : 'text-slate-500'
                              }`}
                            >
                              {isOverdue ? (
                                <AlertTriangle className="h-3 w-3" />
                              ) : (
                                <Calendar className="h-3 w-3" />
                              )}
                              {isOverdue ? `Overdue (${task.dueDate})` : isToday ? 'Due Today' : task.dueDate}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="no-print flex items-center gap-1 shrink-0">
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status || 'Pending'}
                        onChange={(e) =>
                          void changeTaskStatus(task, e.target.value as TodoTaskStatus)
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => startEdit(task)}
                        aria-label={`Edit ${task.title}`}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCareerItem(task.id)}
                        aria-label={`Delete ${task.title}`}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Completed Tasks ({completedList.length})
            </h3>
            {completedList.length > 0 && (
              <button
                type="button"
                onClick={() => completedList.forEach((t) => deleteCareerItem(t.id))}
                className="no-print text-[11px] font-semibold text-rose-600 hover:underline"
              >
                Clear Completed
              </button>
            )}
          </div>
          {completedList.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-6 text-center text-xs text-slate-500">
              Completed tasks appear here so you can track finished work.
            </div>
          ) : (
            <div className="space-y-2">
              {completedList.map((task) => (
                <div
                  key={task.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleComplete(task)}
                      aria-label={`Mark ${task.title} pending`}
                      className="h-5 w-5 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold line-through text-slate-500 truncate">
                        {task.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {task.category} · {task.priority}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCareerItem(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="no-print p-1.5 text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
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
