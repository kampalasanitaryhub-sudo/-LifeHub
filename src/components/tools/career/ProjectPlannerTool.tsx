import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Flag,
  FolderKanban,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type {
  ProjectRecord,
  ProjectStatus,
  ProjectTaskItem,
  ProjectTaskStatus,
  TaskPriority,
} from '../../../types/career';
import {
  computeProjectProgress,
  computeProjectsSummary,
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
import { consumePendingCareerItemLaunch } from '../../../utils/workspaceStorage';

const PROJECT_STATUSES: ProjectStatus[] = ['Active', 'On Hold', 'Completed', 'Archived'];
const TASK_STATUSES: ProjectTaskStatus[] = ['To Do', 'In Progress', 'Blocked', 'Done'];
const PRIORITIES: TaskPriority[] = ['High', 'Medium', 'Low'];

const PROJECT_CATEGORIES = [
  'Work',
  'Product Launch',
  'Client Delivery',
  'Career Move',
  'Operations',
  'Personal Project',
];

export const ProjectPlannerTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem } = useWorkspace();
  const todayIso = getTodayLocalIso();

  const projects = useMemo<ProjectRecord[]>(
    () =>
      unpackCareerRecords<ProjectRecord>(careerItems, 'project', (parsed, env) => ({
        id: env.id,
        name: String(parsed.name || env.title || 'Project'),
        description: String(parsed.description || ''),
        category: String(parsed.category || 'Work'),
        deadline: String(parsed.deadline || ''),
        status: PROJECT_STATUSES.includes(parsed.status as ProjectStatus)
          ? (parsed.status as ProjectStatus)
          : 'Active',
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    if (projects.length === 0) return;
    const pendingId = consumePendingCareerItemLaunch('project');
    if (pendingId && projects.some((p) => p.id === pendingId)) {
      setSelectedId(pendingId);
    }
  }, [projects]);
  const [statusFilter, setStatusFilter] = useState<'ActiveOnly' | ProjectStatus>('ActiveOnly');
  const [viewTab, setViewTab] = useState<'tasks' | 'timeline'>('tasks');

  // Project create/edit form state
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projCategory, setProjCategory] = useState('Work');
  const [projDeadline, setProjDeadline] = useState('');
  const [projStatus, setProjStatus] = useState<ProjectStatus>('Active');
  const [formError, setFormError] = useState<string | null>(null);

  // Task create/edit state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('Medium');
  const [taskStatus, setTaskStatus] = useState<ProjectTaskStatus>('To Do');
  const [taskDue, setTaskDue] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskMilestone, setTaskMilestone] = useState(false);
  const [taskNotes, setTaskNotes] = useState('');
  const [taskError, setTaskError] = useState<string | null>(null);

  const persistProject = async (project: ProjectRecord) => {
    const pct = computeProjectProgress(project);
    await saveCareerItem(
      packCareerEnvelope({
        id: project.id,
        toolType: 'project',
        title: project.name,
        status: project.status.toLowerCase(),
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(project.deadline) ? project.deadline : '',
        progress: pct,
        payload: { ...project, updatedAt: Date.now() },
        createdAt: project.createdAt,
      })
    );
  };

  const resetProjectForm = () => {
    setShowProjectForm(false);
    setEditingProjectId(null);
    setProjName('');
    setProjDesc('');
    setProjCategory('Work');
    setProjDeadline('');
    setProjStatus('Active');
    setFormError(null);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projName.trim()) {
      setFormError('Please enter a project name.');
      return;
    }
    const existing = editingProjectId
      ? projects.find((p) => p.id === editingProjectId)
      : undefined;
    const now = Date.now();
    const record: ProjectRecord = {
      id:
        existing?.id ||
        sanitizeCareerId(`proj_${now}_${Math.random().toString(36).slice(2, 6)}`, 'project'),
      name: projName.trim(),
      description: projDesc.trim(),
      category: projCategory,
      deadline: projDeadline,
      status: projStatus,
      tasks: existing?.tasks || [],
      notes: existing?.notes || '',
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await persistProject(record);
    setSelectedId(record.id);
    resetProjectForm();
  };

  const filteredProjects = useMemo(() => {
    if (statusFilter === 'ActiveOnly') {
      return projects.filter((p) => p.status !== 'Archived');
    }
    return projects.filter((p) => p.status === statusFilter);
  }, [projects, statusFilter]);

  const activeProject = useMemo(
    () =>
      projects.find((p) => p.id === selectedId) ||
      filteredProjects[0] ||
      projects[0] ||
      null,
    [projects, filteredProjects, selectedId]
  );

  const summary = useMemo(
    () => computeProjectsSummary(projects, todayIso),
    [projects, todayIso]
  );

  const resetTaskForm = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskPriority('Medium');
    setTaskStatus('To Do');
    setTaskDue('');
    setTaskAssignee('');
    setTaskMilestone(false);
    setTaskNotes('');
    setTaskError(null);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    if (!taskTitle.trim()) {
      setTaskError('Please enter a task or milestone title.');
      return;
    }
    const now = Date.now();
    const nextTask: ProjectTaskItem = {
      id:
        editingTaskId ||
        `ptask_${now}_${Math.random().toString(36).slice(2, 5)}`,
      title: taskTitle.trim(),
      priority: taskPriority,
      status: taskStatus,
      dueDate: taskDue,
      assignee: taskAssignee.trim(),
      isMilestone: taskMilestone,
      notes: taskNotes.trim(),
    };

    const nextTasks = editingTaskId
      ? activeProject.tasks.map((t) => (t.id === editingTaskId ? nextTask : t))
      : [...activeProject.tasks, nextTask];

    await persistProject({ ...activeProject, tasks: nextTasks });
    resetTaskForm();
  };

  const timelineTasks = useMemo(() => {
    if (!activeProject) return [];
    return [...activeProject.tasks].sort((a, b) => {
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [activeProject]);

  const buildProjectReportText = (proj: ProjectRecord) => {
    const pct = computeProjectProgress(proj);
    return [
      `PROJECT PLAN: ${proj.name}`,
      `Category: ${proj.category} | Status: ${proj.status} | Progress: ${pct}%`,
      proj.deadline ? `Target Deadline: ${proj.deadline}` : '',
      proj.description ? `Description: ${proj.description}` : '',
      '==================================================',
      '',
      'TASKS & MILESTONES:',
      ...(proj.tasks.length > 0
        ? proj.tasks.map(
            (t, idx) =>
              `  ${idx + 1}. [${t.status}]${t.isMilestone ? ' [MILESTONE]' : ''} ${t.title} (${t.priority})${
                t.dueDate ? ` · Due: ${t.dueDate}` : ''
              }${t.assignee ? ` · Owner: ${t.assignee}` : ''}${t.notes ? `\n     Notes: ${t.notes}` : ''}`
          )
        : ['  (No tasks added yet)']),
    ]
      .filter((line) => line !== undefined)
      .join('\n');
  };

  return (
    <div className="space-y-6">
      {/* Portfolio Overview & Upcoming/Overdue Signals */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Projects
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums">
              {summary.activeCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Archived
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums">
              {summary.archivedCount}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Overdue Tasks
            </div>
            <div className="mt-1 text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
              {summary.overdueTasks.length}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Due Next 7 Days
            </div>
            <div className="mt-1 text-2xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
              {summary.upcomingTasks.length}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Overdue & Upcoming Deadlines (Next 7 Days)
            </h3>
            <button
              type="button"
              onClick={() => {
                resetProjectForm();
                setShowProjectForm(true);
              }}
              className="no-print inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              <Plus className="h-3.5 w-3.5" /> New Project
            </button>
          </div>

          {summary.overdueTasks.length === 0 && summary.upcomingTasks.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No overdue or 7-day deadlines across active projects. Add task due dates to monitor upcoming milestones here.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 max-h-36 overflow-y-auto pr-1">
              {summary.overdueTasks.slice(0, 4).map((entry) => (
                <button
                  key={`${entry.projectId}-${entry.task.id}`}
                  type="button"
                  onClick={() => setSelectedId(entry.projectId)}
                  className="text-left rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-2.5 text-xs hover:border-rose-400 transition"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300 truncate">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{entry.task.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex justify-between gap-2">
                    <span className="truncate">{entry.projectName}</span>
                    <span className="font-mono shrink-0">{entry.task.dueDate}</span>
                  </div>
                </button>
              ))}
              {summary.upcomingTasks.slice(0, 4).map((entry) => (
                <button
                  key={`${entry.projectId}-${entry.task.id}`}
                  type="button"
                  onClick={() => setSelectedId(entry.projectId)}
                  className="text-left rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-2.5 text-xs hover:border-blue-400 transition"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-300 truncate">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{entry.task.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex justify-between gap-2">
                    <span className="truncate">{entry.projectName}</span>
                    <span className="font-mono shrink-0">{entry.task.dueDate}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Project Form */}
      {showProjectForm && (
        <form
          onSubmit={handleSaveProject}
          className="no-print rounded-2xl border border-blue-500/40 bg-white dark:bg-slate-900 p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              {editingProjectId ? 'Edit Project Details' : 'Create New Project'}
            </h3>
            <button
              type="button"
              onClick={resetProjectForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-600"
            >
              <X className="h-3.5 w-3.5" /> Close
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-12">
            <input
              type="text"
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              placeholder="Project name (e.g. Website Redesign Q4) *"
              className="sm:col-span-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
            />
            <select
              value={projCategory}
              onChange={(e) => setProjCategory(e.target.value)}
              aria-label="Project Category"
              className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold"
            >
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={projDeadline}
              onChange={(e) => setProjDeadline(e.target.value)}
              aria-label="Project Deadline"
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-mono"
            />
            <select
              value={projStatus}
              onChange={(e) => setProjStatus(e.target.value as ProjectStatus)}
              aria-label="Project Status"
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              placeholder="Project scope, objective, or client notes…"
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition shrink-0"
            >
              {editingProjectId ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
          {formError && <p className="text-xs text-rose-500">{formError}</p>}
        </form>
      )}

      {/* Main Split Workspace: Project Selector + Selected Project Details */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Project List */}
        <div className="lg:col-span-4 space-y-3 no-print">
          <div className="flex flex-wrap gap-1.5">
            {(['ActiveOnly', 'Active', 'On Hold', 'Completed', 'Archived'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  statusFilter === st
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {st === 'ActiveOnly' ? 'All Open' : st}
              </button>
            ))}
          </div>

          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 space-y-3">
              <p>No projects in this view yet.</p>
              <button
                type="button"
                onClick={() => {
                  resetProjectForm();
                  setShowProjectForm(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Create First Project
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredProjects.map((proj) => {
                const pct = computeProjectProgress(proj);
                const selected = activeProject?.id === proj.id;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => setSelectedId(proj.id)}
                    className={`w-full text-left rounded-2xl border p-4 transition space-y-2.5 ${
                      selected
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 dark:border-blue-500'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold truncate">
                          {proj.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {proj.category} · {proj.tasks.length} tasks
                        </div>
                      </div>
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold shrink-0">
                        {proj.status}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>{proj.deadline ? `Due ${proj.deadline}` : 'No deadline'}</span>
                        <span className="font-bold tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Project Workspace */}
        <div className="lg:col-span-8">
          {!activeProject ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 p-10 text-center space-y-3">
              <FolderKanban className="h-8 w-8 text-blue-500 mx-auto" />
              <h3 className="font-display text-base font-bold">
                Plan Your Projects Step by Step
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Create a project to organize deliverables, milestones, owners, due dates, progress percentage, and chronological timelines.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetProjectForm();
                  setShowProjectForm(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" /> Create New Project
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
              {/* Project Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-2 py-0.5 text-[11px] font-semibold">
                      {activeProject.category}
                    </span>
                    <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold">
                      {activeProject.status}
                    </span>
                    {activeProject.deadline && (
                      <span className="text-xs font-mono text-slate-500">
                        Deadline: {activeProject.deadline}
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-xl font-bold">{activeProject.name}</h2>
                  {activeProject.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {activeProject.description}
                    </p>
                  )}
                </div>

                <div className="no-print flex flex-wrap gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProjectId(activeProject.id);
                      setProjName(activeProject.name);
                      setProjDesc(activeProject.description);
                      setProjCategory(activeProject.category);
                      setProjDeadline(activeProject.deadline);
                      setProjStatus(activeProject.status);
                      setShowProjectForm(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistProject({
                        ...activeProject,
                        status: activeProject.status === 'Archived' ? 'Active' : 'Archived',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-amber-500"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {activeProject.status === 'Archived' ? 'Restore' : 'Archive'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCareerItem(activeProject.id);
                      setSelectedId('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>

              {/* Progress + Exports + Tabs */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Completion ({activeProject.tasks.filter((t) => t.status === 'Done').length}/
                    {activeProject.tasks.length} tasks done)
                  </span>
                  <span className="font-bold tabular-nums">
                    {computeProjectProgress(activeProject)}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      computeProjectProgress(activeProject) >= 100
                        ? 'bg-emerald-500'
                        : 'bg-blue-600'
                    }`}
                    style={{ width: `${computeProjectProgress(activeProject)}%` }}
                  />
                </div>

                <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-1 bg-slate-100 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setViewTab('tasks')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                        viewTab === 'tasks'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      Tasks & Milestones
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewTab('timeline')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                        viewTab === 'timeline'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      Timeline View
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCareerCsv(
                          ['Task', 'Milestone', 'Priority', 'Status', 'Due Date', 'Assignee', 'Notes'],
                          activeProject.tasks.map((t) => [
                            t.title,
                            t.isMilestone ? 'Yes' : 'No',
                            t.priority,
                            t.status,
                            t.dueDate,
                            t.assignee,
                            t.notes,
                          ]),
                          `lifehub-project-${activeProject.id}.csv`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadCareerText(
                          buildProjectReportText(activeProject),
                          `lifehub-project-${activeProject.id}.txt`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                    >
                      <FileText className="h-3.5 w-3.5" /> .TXT
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadCareerPdf(
                          `Project Plan: ${activeProject.name}`,
                          buildProjectReportText(activeProject),
                          `lifehub-project-${activeProject.id}.pdf`,
                          `${activeProject.category} · Status: ${activeProject.status}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                  </div>
                </div>
              </div>

              {/* Add / Edit Task Form */}
              <form
                onSubmit={handleSaveTask}
                className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {editingTaskId ? 'Edit Project Task' : 'Add Project Task or Milestone'}
                  </span>
                  {editingTaskId && (
                    <button
                      type="button"
                      onClick={resetTaskForm}
                      className="text-xs text-slate-500 hover:text-rose-600"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid gap-2.5 sm:grid-cols-12">
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="Task or milestone title *"
                    className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    aria-label="Task Priority"
                    className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <select
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value as ProjectTaskStatus)}
                    aria-label="Task Status"
                    className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    aria-label="Task Due Date"
                    className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-mono"
                  />
                </div>

                <div className="grid gap-2.5 sm:grid-cols-12 items-center">
                  <input
                    type="text"
                    value={taskAssignee}
                    onChange={(e) => setTaskAssignee(e.target.value)}
                    placeholder="Assignee / Owner (optional)"
                    className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={taskNotes}
                    onChange={(e) => setTaskNotes(e.target.value)}
                    placeholder="Deliverable notes…"
                    className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                  <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taskMilestone}
                      onChange={(e) => setTaskMilestone(e.target.checked)}
                      className="rounded accent-blue-600"
                    />
                    Milestone
                  </label>
                  <button
                    type="submit"
                    className="sm:col-span-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
                  >
                    {editingTaskId ? 'Update' : 'Add Task'}
                  </button>
                </div>
                {taskError && <p className="text-xs text-rose-500">{taskError}</p>}
              </form>

              {/* Tasks or Timeline Content */}
              {activeProject.tasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                  No tasks in this project yet. Add tasks and milestones above to track deliverables and timelines.
                </div>
              ) : viewTab === 'tasks' ? (
                <div className="space-y-2.5">
                  {activeProject.tasks.map((task) => {
                    const isOverdue =
                      task.status !== 'Done' && task.dueDate && task.dueDate < todayIso;
                    return (
                      <div
                        key={task.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {task.isMilestone && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                <Flag className="h-3 w-3" /> Milestone
                              </span>
                            )}
                            <span
                              className={`text-sm font-semibold ${
                                task.status === 'Done' ? 'line-through text-slate-400' : ''
                              }`}
                            >
                              {task.title}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                task.priority === 'High'
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : task.priority === 'Medium'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {task.priority}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                            {task.dueDate && (
                              <span
                                className={`font-mono ${
                                  isOverdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''
                                }`}
                              >
                                Due: {task.dueDate}
                                {isOverdue ? ' (Overdue)' : ''}
                              </span>
                            )}
                            {task.assignee && <span>Owner: {task.assignee}</span>}
                            {task.notes && <span className="italic">{task.notes}</span>}
                          </div>
                        </div>

                        <div className="no-print flex items-center gap-2 shrink-0">
                          <select
                            value={task.status}
                            onChange={(e) =>
                              persistProject({
                                ...activeProject,
                                tasks: activeProject.tasks.map((t) =>
                                  t.id === task.id
                                    ? { ...t, status: e.target.value as ProjectTaskStatus }
                                    : t
                                ),
                              })
                            }
                            aria-label={`Status for ${task.title}`}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                              task.status === 'Done'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : task.status === 'Blocked'
                                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                            }`}
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingTaskId(task.id);
                              setTaskTitle(task.title);
                              setTaskPriority(task.priority);
                              setTaskStatus(task.status);
                              setTaskDue(task.dueDate);
                              setTaskAssignee(task.assignee);
                              setTaskMilestone(task.isMilestone);
                              setTaskNotes(task.notes);
                            }}
                            aria-label={`Edit ${task.title}`}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              persistProject({
                                ...activeProject,
                                tasks: activeProject.tasks.filter((t) => t.id !== task.id),
                              })
                            }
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
              ) : (
                /* Chronological Timeline View */
                <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                  {timelineTasks.map((task) => {
                    const done = task.status === 'Done';
                    return (
                      <div key={task.id} className="relative">
                        <span
                          className={`absolute -left-6 top-1.5 h-5 w-5 rounded-full border-2 flex items-center justify-center ${
                            done
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : task.isMilestone
                                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950 text-amber-600'
                                : 'border-blue-600 bg-white dark:bg-slate-900 text-blue-600'
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                        </span>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                {task.dueDate || 'Unscheduled'}
                              </span>
                              {task.isMilestone && (
                                <span className="rounded bg-amber-100 dark:bg-amber-950/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                  Milestone
                                </span>
                              )}
                            </div>
                            <div className="text-sm font-bold mt-0.5">{task.title}</div>
                            {(task.assignee || task.notes) && (
                              <div className="text-xs text-slate-500 mt-0.5">
                                {[task.assignee && `Owner: ${task.assignee}`, task.notes]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </div>
                          <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold">
                            {task.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
