import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Folder,
  FolderKanban,
  ListTodo,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type {
  ProjectRecord,
  ProjectStatus,
  ProjectTaskItem,
  TaskPriority,
  TodoTaskItem,
  TodoTaskStatus,
} from '../../types/career';
import type { WorkspaceFolderRecord } from '../../types/workspace';
import {
  downloadCareerPdf,
  downloadCareerText,
  packCareerEnvelope,
  sanitizeCareerId,
} from '../../utils/careerStorage';
import {
  consumePendingWorkspaceProjectId,
  setPendingCareerItemLaunch,
  workspaceItemKey,
} from '../../utils/workspaceStorage';
import type { ConfirmDialogState } from './WorkspaceModals';
import { filterProjectTasksCount, formatRelativeTime } from './workspaceHelpers';

const PROJECT_STATUSES: ProjectStatus[] = ['Active', 'On Hold', 'Completed', 'Archived'];
const PROJECT_CATEGORIES = [
  'Work',
  'Product Launch',
  'Client Delivery',
  'Career Move',
  'Operations',
  'Personal Project',
];
const TASK_PRIORITIES: TaskPriority[] = ['High', 'Medium', 'Low'];
const TASK_CATEGORIES = ['Work', 'Career', 'Personal', 'Business', 'Errands', 'Finance'];

interface WorkspaceProjectsSectionProps {
  projects: ProjectRecord[];
  tasks: TodoTaskItem[];
  folders: WorkspaceFolderRecord[];
  folderLookup: Map<string, WorkspaceFolderRecord>;
  onOpenTool: (toolId: string) => void;
  onRequestRename?: (title: string, currentName: string, onSave: (nextName: string) => Promise<void>) => void;
  onRequestAssignFolder: (itemKey: string, itemTitle: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}

export const WorkspaceProjectsSection: React.FC<WorkspaceProjectsSectionProps> = ({
  projects,
  tasks,
  folders,
  folderLookup,
  onOpenTool,
  onRequestRename,
  onRequestAssignFolder,
  onRequestConfirm,
}) => {
  const { saveCareerItem, deleteCareerItem, assignItemToWorkspaceFolder, t } = useWorkspace();

  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    () => consumePendingWorkspaceProjectId() || ''
  );
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'updated-desc' | 'deadline-asc' | 'name-asc' | 'progress-desc'>(
    'updated-desc'
  );
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [showCreateForm, setShowCreateForm] = useState(false);

  useEffect(() => {
    const pendingId = consumePendingWorkspaceProjectId();
    if (pendingId) setSelectedProjectId(pendingId);
  }, [projects.length]);

  // Create / Edit Project form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [catInput, setCatInput] = useState('Work');
  const [deadlineInput, setDeadlineInput] = useState('');
  const [statusInput, setStatusInput] = useState<ProjectStatus>('Active');
  const [notesInput, setNotesInput] = useState('');
  const [selectedFolderForNew, setSelectedFolderForNew] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  // Quick inline task inside project
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('Medium');
  const [notesDraft, setNotesDraft] = useState<string | null>(null);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((proj) => {
      if (statusFilter !== 'All' && proj.status !== statusFilter) return false;
      if (folderFilter !== 'ALL') {
        const key = workspaceItemKey('project', proj.id);
        const assigned = folderLookup.get(key);
        if (folderFilter === 'UNFILED' && assigned) return false;
        if (folderFilter !== 'UNFILED' && assigned?.id !== folderFilter) return false;
      }
      if (!q) return true;
      return (
        proj.name.toLowerCase().includes(q) ||
        proj.description.toLowerCase().includes(q) ||
        proj.category.toLowerCase().includes(q) ||
        (proj.notes || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'deadline-asc') {
        return (a.deadline || '9999-12-31').localeCompare(b.deadline || '9999-12-31');
      }
      if (sortBy === 'progress-desc') {
        return filterProjectTasksCount(b, tasks).percent - filterProjectTasksCount(a, tasks).percent;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [folderFilter, folderLookup, projects, search, sortBy, statusFilter, tasks]);

  const activeProject = useMemo(() => {
    return (
      filteredProjects.find((p) => p.id === selectedProjectId) ||
      filteredProjects[0] ||
      null
    );
  }, [filteredProjects, selectedProjectId]);

  const persistProject = async (project: ProjectRecord) => {
    const done = project.tasks.filter((t) => t.status === 'Done').length;
    const pct =
      project.tasks.length > 0
        ? Math.round((done / project.tasks.length) * 100)
        : project.status === 'Completed'
        ? 100
        : 0;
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

  const resetForm = () => {
    setShowCreateForm(false);
    setEditingId(null);
    setNameInput('');
    setDescInput('');
    setCatInput('Work');
    setDeadlineInput('');
    setStatusInput('Active');
    setNotesInput('');
    setSelectedFolderForNew('');
    setFormError(null);
  };

  const startEditProject = (proj: ProjectRecord) => {
    setEditingId(proj.id);
    setNameInput(proj.name);
    setDescInput(proj.description);
    setCatInput(proj.category);
    setDeadlineInput(proj.deadline);
    setStatusInput(proj.status);
    setNotesInput(proj.notes || '');
    setSelectedFolderForNew(folderLookup.get(workspaceItemKey('project', proj.id))?.id || '');
    setShowCreateForm(true);
    setFormError(null);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setFormError('Please enter a project name.');
      return;
    }
    const existing = editingId ? projects.find((p) => p.id === editingId) : undefined;
    const now = Date.now();
    const record: ProjectRecord = {
      id:
        existing?.id ||
        sanitizeCareerId(`proj_${now}_${Math.random().toString(36).slice(2, 6)}`, 'project'),
      name: nameInput.trim().slice(0, 120),
      description: descInput.trim().slice(0, 1000),
      category: catInput,
      deadline: deadlineInput,
      status: statusInput,
      tasks: existing?.tasks || [],
      notes: notesInput.trim(),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await persistProject(record);
    if (selectedFolderForNew) {
      await assignItemToWorkspaceFolder(
        workspaceItemKey('project', record.id),
        selectedFolderForNew
      );
    } else if (existing) {
      await assignItemToWorkspaceFolder(workspaceItemKey('project', record.id), null);
    }
    setSelectedProjectId(record.id);
    setNotesDraft(null);
    resetForm();
  };

  const handleAddInlineTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newTaskTitle.trim()) return;
    const newTask: ProjectTaskItem = {
      id: `pt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: newTaskTitle.trim().slice(0, 160),
      priority: newTaskPriority,
      status: 'To Do',
      dueDate: '',
      assignee: '',
      isMilestone: false,
      notes: '',
    };
    await persistProject({
      ...activeProject,
      tasks: [...activeProject.tasks, newTask],
      updatedAt: Date.now(),
    });
    setNewTaskTitle('');
  };

  const toggleInlineTask = async (taskId: string) => {
    if (!activeProject) return;
    const nextTasks = activeProject.tasks.map((t) =>
      t.id === taskId
        ? { ...t, status: t.status === 'Done' ? ('To Do' as const) : ('Done' as const) }
        : t
    );
    await persistProject({ ...activeProject, tasks: nextTasks, updatedAt: Date.now() });
  };

  const deleteInlineTask = async (taskId: string) => {
    if (!activeProject) return;
    const nextTasks = activeProject.tasks.filter((t) => t.id !== taskId);
    await persistProject({ ...activeProject, tasks: nextTasks, updatedAt: Date.now() });
  };

  const handleSaveNotes = async () => {
    if (!activeProject || notesDraft === null) return;
    await persistProject({
      ...activeProject,
      notes: notesDraft,
      updatedAt: Date.now(),
    });
    setNotesDraft(null);
  };

  const handleExportProject = async (proj: ProjectRecord, format: 'txt' | 'pdf') => {
    const lines = [
      `PROJECT: ${proj.name}`,
      `Category: ${proj.category} · Status: ${proj.status}`,
      proj.deadline ? `Deadline: ${proj.deadline}` : '',
      proj.description ? `\nDescription:\n${proj.description}` : '',
      proj.notes ? `\nNotes:\n${proj.notes}` : '',
      `\nTasks (${proj.tasks.length}):`,
      ...proj.tasks.map(
        (t) => `- [${t.status === 'Done' ? 'x' : ' '}] ${t.title} (${t.priority} · ${t.status})`
      ),
    ]
      .filter(Boolean)
      .join('\n');

    const slug = proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project';
    if (format === 'txt') {
      downloadCareerText(lines, `${slug}.txt`);
    } else {
      await downloadCareerPdf(proj.name, lines, `${slug}.pdf`, `${proj.category} · ${proj.status}`);
    }
  };

  const linkedTodoList = useMemo(
    () => (activeProject ? tasks.filter((t) => t.projectId === activeProject.id) : []),
    [activeProject, tasks]
  );

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.wsNavProjects}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
              Organize projects into folders, track status, manage deliverables and notes, or continue in Project Planner.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowCreateForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.wsNewProjectBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTool('project-planner')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
            >
              <span>{t.commonOpen}</span>
              <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
            </button>
          </div>
        </div>

        {/* Search, Status, Sort & Folder Filters */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.wsSearchPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
            />
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              aria-label="Sort projects"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'updated-desc' | 'deadline-asc' | 'name-asc' | 'progress-desc')
              }
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs font-medium text-slate-700 dark:text-white"
            >
              <option value="updated-desc">Recently Updated</option>
              <option value="deadline-asc">Earliest Deadline</option>
              <option value="name-asc">Name (A–Z)</option>
              <option value="progress-desc">Highest Progress</option>
            </select>
            <select
              aria-label="Filter projects by folder"
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs font-medium text-slate-700 dark:text-white"
            >
              <option value="ALL">{t.commonAll}</option>
              <option value="UNFILED">Unfiled</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...PROJECT_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'border-[#2878FF] bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]'
                  : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF]/50'
              }`}
            >
              {st === 'All' ? t.commonAll : st}
            </button>
          ))}
        </div>

        {/* Create / Edit Project Inline Panel */}
        {showCreateForm && (
          <form
            onSubmit={handleSaveForm}
            className="rounded-xl border border-[#2878FF]/35 bg-slate-50 dark:bg-[#102442] p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {editingId ? t.commonEdit : t.wsNewProjectBtn}
              </h3>
              <button
                type="button"
                onClick={resetForm}
                aria-label="Close project form"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {formError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Project name *"
                className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <select
                aria-label="Project category"
                value={catInput}
                onChange={(e) => setCatInput(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Project status"
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value as ProjectStatus)}
                className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="Short project description..."
                className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  aria-label="Project deadline"
                  value={deadlineInput}
                  onChange={(e) => setDeadlineInput(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
                <select
                  aria-label="Assign folder"
                  value={selectedFolderForNew}
                  onChange={(e) => setSelectedFolderForNew(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">No Folder</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <textarea
              rows={2}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Project notes, links, or key context..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8]"
              >
                {t.commonCancel}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white"
              >
                {editingId ? t.commonSave : t.commonCreate}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Master-Detail Split */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 space-y-2.5">
          {filteredProjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-8 text-center space-y-2">
              <FolderKanban className="h-7 w-7 text-[#2878FF] mx-auto" />
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                {t.wsEmptyProjects}
              </p>
            </div>
          ) : (
            filteredProjects.map((proj) => {
              const selected = activeProject?.id === proj.id;
              const stats = filterProjectTasksCount(proj, tasks);
              const folder = folderLookup.get(workspaceItemKey('project', proj.id));
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(proj.id);
                    setNotesDraft(null);
                  }}
                  className={`w-full text-start rounded-2xl border p-4 transition space-y-2.5 ${
                    selected
                      ? 'border-[#2878FF] bg-[#2878FF]/10 dark:bg-[#172C49]'
                      : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#172C49]/85 hover:border-[#2878FF]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                        {proj.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] mt-0.5">
                        {proj.category} · {proj.status}
                        {folder ? ` · ${folder.name}` : ''}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#2878FF] dark:text-[#66A3FF] tabular-nums shrink-0">
                      {stats.percent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#081426] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2878FF] to-[#7654E8]"
                      style={{ width: `${stats.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                    <span>
                      {stats.done}/{stats.total} {t.wsTaskCompletedLabel}
                    </span>
                    <span>{proj.deadline ? `${proj.deadline}` : formatRelativeTime(proj.updatedAt, t)}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Project Detail Workspace */}
        <div className="lg:col-span-7">
          {!activeProject ? (
            <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-8 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                Select or create a project to view its tasks, notes, folder assignment, and progress.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 dark:border-[#2878FF]/20 pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                    {activeProject.category} · {activeProject.status}
                    {activeProject.deadline ? ` · Due ${activeProject.deadline}` : ''}
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    {activeProject.name}
                  </h3>
                  {activeProject.description && (
                    <p className="text-xs text-slate-600 dark:text-[#AFC4E8]">
                      {activeProject.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {onRequestRename && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequestRename(t.commonRename, activeProject.name, async (newName) => {
                          await persistProject({
                            ...activeProject,
                            name: newName,
                            updatedAt: Date.now(),
                          });
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                    >
                      <span>{t.commonRename}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEditProject(activeProject)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{t.commonEdit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onRequestAssignFolder(
                        workspaceItemKey('project', activeProject.id),
                        activeProject.name
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                  >
                    <Folder className="h-3.5 w-3.5" />
                    <span>{t.wsNavFolders}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingCareerItemLaunch('project', activeProject.id);
                      onOpenTool('project-planner');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <span>{t.commonOpen}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                  </button>
                </div>
              </div>

              {/* Quick Status & Export Row */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <label className="font-semibold text-slate-600 dark:text-[#AFC4E8]">Status:</label>
                  <select
                    aria-label="Update project status"
                    value={activeProject.status}
                    onChange={(e) =>
                      void persistProject({
                        ...activeProject,
                        status: e.target.value as ProjectStatus,
                      })
                    }
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-white"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleExportProject(activeProject, 'txt')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8]"
                  >
                    <Download className="h-3 w-3" />
                    <span>TXT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportProject(activeProject, 'pdf')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8]"
                  >
                    <FileText className="h-3 w-3" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onRequestConfirm({
                        title: t.wsConfirmDeleteTitle,
                        message: `${t.wsConfirmDeleteDesc} ("${activeProject.name}")`,
                        confirmLabel: t.commonDelete,
                        onConfirm: async () => {
                          await deleteCareerItem(activeProject.id);
                          setSelectedProjectId('');
                        },
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t.commonDelete}</span>
                  </button>
                </div>
              </div>

              {/* Project Deliverables / Inline Tasks */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#AFC4E8]">
                    Project Tasks ({activeProject.tasks.length})
                  </h4>
                </div>

                <form onSubmit={handleAddInlineTask} className="flex gap-2">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Add a deliverable or task to this project..."
                    className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <select
                    aria-label="Task priority"
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                    className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!newTaskTitle.trim()}
                    className="rounded-xl bg-[#2878FF] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-45 shrink-0"
                  >
                    Add
                  </button>
                </form>

                {activeProject.tasks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                    No inline tasks yet. Add one above or link tasks inside My Tasks.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {activeProject.tasks.map((t) => {
                      const done = t.status === 'Done';
                      return (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-[#2878FF]/15 bg-slate-50/70 dark:bg-[#102442] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => void toggleInlineTask(t.id)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-start"
                          >
                            <span
                              className={`flex h-4.5 w-4.5 items-center justify-center rounded-md border shrink-0 ${
                                done
                                  ? 'border-emerald-500 bg-emerald-500 text-white'
                                  : 'border-slate-300 dark:border-[#2878FF]/40'
                              }`}
                            >
                              {done && <Check className="h-3 w-3" />}
                            </span>
                            <span
                              className={`text-xs truncate ${
                                done
                                  ? 'line-through text-slate-400'
                                  : 'font-medium text-slate-800 dark:text-white'
                              }`}
                            >
                              {t.title}
                            </span>
                          </button>
                          <span className="text-[11px] text-slate-500 dark:text-[#AFC4E8] shrink-0">
                            {t.priority}
                          </span>
                          <button
                            type="button"
                            onClick={() => void deleteInlineTask(t.id)}
                            aria-label={`Remove task ${t.title}`}
                            className="rounded-md p-1 text-slate-400 hover:text-rose-500 shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {linkedTodoList.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#2878FF]/15 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-[#AFC4E8]">
                      {t.wsNavTasks} ({linkedTodoList.filter((x) => x.completed).length}/
                      {linkedTodoList.length} {t.wsTaskCompletedLabel})
                    </div>
                    {linkedTodoList.map((todo) => (
                      <div
                        key={todo.id}
                        className="flex items-center justify-between text-xs text-slate-700 dark:text-[#AFC4E8] ps-1"
                      >
                        <span className={todo.completed ? 'line-through opacity-60' : ''}>
                          • {todo.title}
                        </span>
                        <span className="text-[11px]">{todo.dueDate || todo.priority}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Project Notes */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-[#2878FF]/20">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#AFC4E8]">
                    <StickyNote className="h-3.5 w-3.5 text-[#7654E8]" />
                    <span>Project Notes</span>
                  </div>
                  {notesDraft !== null && notesDraft !== (activeProject.notes || '') && (
                    <button
                      type="button"
                      onClick={() => void handleSaveNotes()}
                      className="rounded-lg bg-[#2878FF] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      {t.commonSave}
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={notesDraft !== null ? notesDraft : activeProject.notes || ''}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Write project notes, meeting takeaways, or milestones..."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface WorkspaceTasksSectionProps {
  tasks: TodoTaskItem[];
  projects: ProjectRecord[];
  onOpenTool: (toolId: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}

const getNormalizedTaskStatus = (t: TodoTaskItem): TodoTaskStatus => {
  if (t.completed || t.status === 'Completed') return 'Completed';
  if (t.status === 'In Progress') return 'In Progress';
  return 'Pending';
};

export const WorkspaceTasksSection: React.FC<WorkspaceTasksSectionProps> = ({
  tasks,
  projects,
  onOpenTool,
  onRequestConfirm,
}) => {
  const { saveCareerItem, deleteCareerItem, t } = useWorkspace();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('Work');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [taskStatusInput, setTaskStatusInput] = useState<TodoTaskStatus>('Pending');
  const [dueDate, setDueDate] = useState('');
  const [projectId, setProjectId] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'priority' | 'dueDate' | 'updated' | 'title'>('priority');
  const [statusFilter, setStatusFilter] = useState<'all' | TodoTaskStatus>('all');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [formError, setFormError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => getNormalizedTaskStatus(t) === 'Completed').length;
    const inProgress = tasks.filter((t) => getNormalizedTaskStatus(t) === 'In Progress').length;
    const pending = total - completed - inProgress;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, pending, pct };
  }, [tasks]);

  const persistTask = async (task: TodoTaskItem) => {
    const normStatus = getNormalizedTaskStatus(task);
    const done = normStatus === 'Completed';
    const nextTask: TodoTaskItem = {
      ...task,
      status: normStatus,
      completed: done,
      completedAt: done ? task.completedAt || Date.now() : null,
    };
    await saveCareerItem(
      packCareerEnvelope({
        id: nextTask.id,
        toolType: 'todo',
        title: nextTask.title,
        status: normStatus === 'Completed' ? 'completed' : normStatus === 'In Progress' ? 'in-progress' : nextTask.priority.toLowerCase(),
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(nextTask.dueDate) ? nextTask.dueDate : '',
        progress: done ? 100 : normStatus === 'In Progress' ? 50 : 0,
        payload: nextTask,
        createdAt: nextTask.createdAt,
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
    setProjectId('');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a task title.');
      return;
    }
    const existing = editingId ? tasks.find((t) => t.id === editingId) : undefined;
    const linkedProject = projectId ? projects.find((p) => p.id === projectId) : undefined;
    const now = Date.now();
    const done = taskStatusInput === 'Completed';
    const record: TodoTaskItem = {
      id:
        existing?.id ||
        sanitizeCareerId(`todo_${now}_${Math.random().toString(36).slice(2, 6)}`, 'todo'),
      title: title.trim().slice(0, 140),
      notes: notes.trim().slice(0, 400),
      category: category || 'Work',
      priority,
      status: taskStatusInput,
      dueDate,
      completed: done,
      completedAt: done ? existing?.completedAt || now : null,
      ...(linkedProject ? { projectId: linkedProject.id, projectName: linkedProject.name } : {}),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await persistTask(record);
    resetForm();
  };

  const startEdit = (task: TodoTaskItem) => {
    setEditingId(task.id);
    setTitle(task.title);
    setNotes(task.notes);
    setCategory(task.category);
    setPriority(task.priority);
    setTaskStatusInput(getNormalizedTaskStatus(task));
    setDueDate(task.dueDate);
    setProjectId(task.projectId || '');
    setFormError(null);
  };

  const changeTaskStatus = async (task: TodoTaskItem, nextStatus: TodoTaskStatus) => {
    const nextDone = nextStatus === 'Completed';
    await persistTask({
      ...task,
      status: nextStatus,
      completed: nextDone,
      completedAt: nextDone ? Date.now() : null,
      updatedAt: Date.now(),
    });
  };

  const toggleComplete = async (task: TodoTaskItem) => {
    const nextDone = !task.completed;
    await changeTaskStatus(task, nextDone ? 'Completed' : 'Pending');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      const st = getNormalizedTaskStatus(t);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (projectFilter === 'UNLINKED' && t.projectId) return false;
      if (projectFilter !== 'ALL' && projectFilter !== 'UNLINKED' && t.projectId !== projectFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.projectName || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'updated') return b.updatedAt - a.updatedAt;
      if (sortBy === 'dueDate') {
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      }
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const pRank = { High: 0, Medium: 1, Low: 2 };
      if (pRank[a.priority] !== pRank[b.priority]) return pRank[a.priority] - pRank[b.priority];
      return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
    });
  }, [projectFilter, search, sortBy, statusFilter, tasks]);

  return (
    <div className="space-y-5">
      {/* Task Progress & Creator */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t.wsNavTasks}
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
              Track due dates, priorities, and completion progress—and link tasks to any Workspace project.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenTool('to-do-list')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] shrink-0"
          >
            <span>{t.commonOpen}</span>
            <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
          </button>
        </div>

        {/* Completion Progress Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#102442] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-[#AFC4E8] tabular-nums">
              {stats.completed}/{stats.total} {t.wsTaskCompletedLabel} · {stats.pending} {t.wsTaskPendingLabel}
            </span>
            <span className="font-mono font-bold text-[#2878FF] dark:text-[#66A3FF] tabular-nums">
              {stats.pct}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#081426] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2878FF] to-[#7654E8] transition-all"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>

        {/* Add / Edit Task Form */}
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
          )}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title *"
              className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="date"
              aria-label="Due date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <select
              aria-label="Task priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  Priority: {p}
                </option>
              ))}
            </select>
            <select
              aria-label="Task status"
              value={taskStatusInput}
              onChange={(e) => setTaskStatusInput(e.target.value as TodoTaskStatus)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="Pending">Status: Pending</option>
              <option value="In Progress">Status: In Progress</option>
              <option value="Completed">Status: Completed</option>
            </select>
            <select
              aria-label="Link task to project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="">No Linked Project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Project: {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Task category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional notes..."
              className="flex-1 min-w-[180px] rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8]"
              >
                {t.commonCancel}
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{editingId ? t.commonSave : t.wsNewTaskBtn}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Filters + Task List */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.wsSearchPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
            />
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              aria-label="Sort tasks"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'priority' | 'dueDate' | 'updated' | 'title')
              }
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-700 dark:text-white"
            >
              <option value="priority">Sort: Priority</option>
              <option value="dueDate">Sort: Due Date</option>
              <option value="updated">Sort: Recently Updated</option>
              <option value="title">Sort: Title (A–Z)</option>
            </select>
            <select
              aria-label="Filter tasks by linked project"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs text-slate-700 dark:text-white"
            >
              <option value="ALL">{t.commonAll}</option>
              <option value="UNLINKED">Unlinked Tasks</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `${t.commonAll} (${tasks.length})` },
              { id: 'Pending', label: `${t.wsTaskPendingLabel} (${stats.pending})` },
              { id: 'In Progress', label: `In Progress (${stats.inProgress})` },
              { id: 'Completed', label: `${t.wsTaskCompletedLabel} (${stats.completed})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.id
                  ? 'border-[#2878FF] bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]'
                  : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-600 dark:text-[#AFC4E8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-8 text-center space-y-2">
            <ListTodo className="h-7 w-7 text-[#2878FF] mx-auto" />
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
              {t.wsEmptyTasks}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-[#2878FF]/15">
            {filtered.map((task) => {
              const linkedName =
                task.projectId
                  ? projects.find((p) => p.id === task.projectId)?.name || task.projectName
                  : '';
              return (
                <div
                  key={task.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void toggleComplete(task)}
                      aria-label={`Mark ${task.title} as ${task.completed ? 'pending' : 'completed'}`}
                      className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-md border shrink-0 transition ${
                        task.completed
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 dark:border-[#2878FF]/45 hover:border-[#2878FF]'
                      }`}
                    >
                      {task.completed && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </button>
                    <div className="min-w-0 space-y-0.5">
                      <div
                        className={`text-xs sm:text-sm font-semibold ${
                          task.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                        <span
                          className={
                            task.priority === 'High'
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : task.priority === 'Medium'
                              ? 'text-[#2878FF] dark:text-[#66A3FF] font-semibold'
                              : ''
                          }
                        >
                          {task.priority} priority
                        </span>
                        <span>·</span>
                        <span>{task.category}</span>
                        {task.dueDate && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {task.dueDate}
                            </span>
                          </>
                        )}
                        {linkedName && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-[#7654E8] dark:text-[#B49EFF]">
                              Project: {linkedName}
                            </span>
                          </>
                        )}
                      </div>
                      {task.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] line-clamp-1">
                          {task.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0 ps-8 sm:ps-0">
                    <select
                      aria-label={`Status for ${task.title}`}
                      value={getNormalizedTaskStatus(task)}
                      onChange={(e) =>
                        void changeTaskStatus(task, e.target.value as TodoTaskStatus)
                      }
                      className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                        getNormalizedTaskStatus(task) === 'Completed'
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : getNormalizedTaskStatus(task) === 'In Progress'
                          ? 'border-[#2878FF]/45 bg-[#2878FF]/12 text-[#2878FF] dark:text-[#66A3FF]'
                          : 'border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] text-slate-600 dark:text-[#AFC4E8]'
                      }`}
                    >
                      <option value="Pending">{t.wsTaskPendingLabel}</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">{t.wsTaskCompletedLabel}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => startEdit(task)}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                    >
                      {t.commonEdit}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestConfirm({
                          title: t.wsConfirmDeleteTitle,
                          message: `${t.wsConfirmDeleteDesc} ("${task.title}")`,
                          confirmLabel: t.commonDelete,
                          onConfirm: async () => {
                            await deleteCareerItem(task.id);
                          },
                        })
                      }
                      className="rounded-lg border border-rose-200 dark:border-rose-900/50 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      {t.commonDelete}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
