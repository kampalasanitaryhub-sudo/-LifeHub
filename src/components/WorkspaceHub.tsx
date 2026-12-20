import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Cloud,
  FileText,
  FolderKanban,
  Folders,
  Heart,
  HelpCircle,
  History,
  LayoutDashboard,
  ListTodo,
  Palette,
  Search,
  X,
} from 'lucide-react';
import type { HelpTab } from './HelpCentrePage';
import { useWorkspace } from '../context/WorkspaceContext';
import type { ProjectRecord, ProjectStatus, TodoTaskItem } from '../types/career';
import type { WorkspaceSectionId } from '../types/workspace';
import { unpackCareerRecords } from '../utils/careerStorage';
import { setPendingAiLaunch } from '../utils/aiStorage';
import { setPendingDesignLaunch } from '../utils/graphicDesignStorage';
import { setPendingReopenProjectId } from '../utils/imageProjectsStorage';
import { setPendingWorkspaceDocId } from '../utils/pdfDocumentStorage';
import { setPendingWallpaperLaunch } from '../utils/wallpaperStorage';
import { setPendingWritingLaunch } from '../utils/writingStorage';
import {
  consumePendingWorkspaceSection,
  parseWorkspaceItemKey,
  setPendingCareerItemLaunch,
  setPendingWorkspaceProjectId,
} from '../utils/workspaceStorage';
import { WorkspaceDashboardSection } from './workspace/WorkspaceDashboardSection';
import {
  WorkspaceProjectsSection,
  WorkspaceTasksSection,
} from './workspace/WorkspaceProjectsTasksSection';
import { WorkspaceDocumentsSection } from './workspace/WorkspaceDocumentsSection';
import { WorkspaceDesignsSection } from './workspace/WorkspaceDesignsSection';
import { WorkspaceAiCreationsSection } from './workspace/WorkspaceAiCreationsSection';
import {
  WorkspaceCloudStorageSection,
  WorkspaceFoldersSection,
} from './workspace/WorkspaceFoldersStorageSection';
import {
  WorkspaceFavoritesSection,
  WorkspaceRecentSection,
} from './workspace/WorkspaceActivityFavoritesSection';
import {
  AssignFolderModal,
  ConfirmActionModal,
  PreviewItemModal,
  RenameItemModal,
  type AssignFolderState,
  type ConfirmDialogState,
  type PreviewModalState,
  type RenameDialogState,
} from './workspace/WorkspaceModals';
import { ShareCreationModal } from './share/ShareCreationModal';
import type { ShareDraftRequest } from '../utils/shareService';
import {
  buildFolderLookup,
  buildWorkspaceItemIndex,
  describeItemKeySection,
  formatRelativeTime,
} from './workspace/workspaceHelpers';

interface WorkspaceHubProps {
  onBackHome: () => void;
  onOpenTool: (toolId: string) => void;
  onOpenAssistant?: () => void;
  onOpenHelpCentre?: (tab?: HelpTab) => void;
}

const VALID_PROJECT_STATUSES: ProjectStatus[] = ['Active', 'On Hold', 'Completed', 'Archived'];

const WORKSPACE_TABS: {
  id: WorkspaceSectionId;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'tasks', label: 'My Tasks', icon: ListTodo },
  { id: 'documents', label: 'My Documents', icon: FileText },
  { id: 'designs', label: 'My Designs', icon: Palette },
  { id: 'ai', label: 'My AI Creations', icon: Bot },
  { id: 'folders', label: 'My Folders', icon: Folders },
  { id: 'storage', label: 'Cloud Storage', icon: Cloud },
  { id: 'favorites', label: 'My Favourites', icon: Heart },
  { id: 'recent', label: 'Recent Activity', icon: History },
];

export const WorkspaceHub: React.FC<WorkspaceHubProps> = ({
  onBackHome,
  onOpenTool,
  onOpenAssistant,
  onOpenHelpCentre,
}) => {
  const {
    t,
    careerItems,
    documentRecords,
    writingDocuments,
    graphicDesigns,
    wallpaperCreations,
    savedColorPalettes,
    imageProjects,
    aiCreations,
    aiConversations,
    workspaceFolders,
    workspaceCloudFiles,
    favorites,
    recentTools,
    createWorkspaceFolder,
    assignItemToWorkspaceFolder,
  } = useWorkspace();

  const tabLabelMap: Record<WorkspaceSectionId, string> = {
    overview: t.wsNavOverview,
    projects: t.wsNavProjects,
    tasks: t.wsNavTasks,
    documents: t.wsNavDocuments,
    designs: t.wsNavDesigns,
    ai: t.wsNavAi,
    folders: t.wsNavFolders,
    storage: t.wsNavStorage,
    favorites: t.wsNavFavorites,
    recent: t.wsNavRecent,
  };

  const [activeSection, setActiveSection] = useState<WorkspaceSectionId>(() => {
    const pending = consumePendingWorkspaceSection();
    if (pending) return pending;
    if (typeof window !== 'undefined') {
      const hashQuery = window.location.hash.split('?')[1];
      if (hashQuery) {
        const sec = new URLSearchParams(hashQuery).get('section') as WorkspaceSectionId | null;
        if (sec && WORKSPACE_TABS.some((t) => t.id === sec)) return sec;
      }
    }
    return 'overview';
  });

  useEffect(() => {
    const syncSectionFromLocation = () => {
      const pending = consumePendingWorkspaceSection();
      if (pending) {
        setActiveSection(pending);
        return;
      }
      if (typeof window !== 'undefined') {
        const hashQuery = window.location.hash.split('?')[1];
        if (hashQuery) {
          const sec = new URLSearchParams(hashQuery).get('section') as WorkspaceSectionId | null;
          if (sec && WORKSPACE_TABS.some((t) => t.id === sec)) {
            setActiveSection(sec);
          }
        }
      }
    };
    syncSectionFromLocation();
    window.addEventListener('hashchange', syncSectionFromLocation);
    return () => window.removeEventListener('hashchange', syncSectionFromLocation);
  }, []);

  const [globalSearch, setGlobalSearch] = useState('');
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [renameState, setRenameState] = useState<RenameDialogState | null>(null);
  const [assignFolderState, setAssignFolderState] = useState<AssignFolderState | null>(null);
  const [previewState, setPreviewState] = useState<PreviewModalState | null>(null);
  const [shareDraftState, setShareDraftState] = useState<{
    draft: ShareDraftRequest;
    onDownload?: () => void;
  } | null>(null);

  const projects = useMemo<ProjectRecord[]>(
    () =>
      unpackCareerRecords<ProjectRecord>(careerItems, 'project', (parsed, env) => ({
        id: env.id,
        name: String(parsed.name || env.title || 'Untitled Project'),
        description: String(parsed.description || ''),
        category: String(parsed.category || 'Work'),
        deadline: String(parsed.deadline || ''),
        status: VALID_PROJECT_STATUSES.includes(parsed.status as ProjectStatus)
          ? (parsed.status as ProjectStatus)
          : 'Active',
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })).sort((a, b) => b.updatedAt - a.updatedAt),
    [careerItems]
  );

  const tasks = useMemo<TodoTaskItem[]>(
    () =>
      unpackCareerRecords<TodoTaskItem>(careerItems, 'todo', (parsed, env) => {
        const done = Boolean(parsed.completed);
        const status = done
          ? ('Completed' as const)
          : parsed.status === 'In Progress'
          ? ('In Progress' as const)
          : ('Pending' as const);
        return {
          id: env.id,
          title: String(parsed.title || env.title || 'Task'),
          notes: String(parsed.notes || ''),
          category: String(parsed.category || 'Work'),
          priority:
            parsed.priority === 'High' || parsed.priority === 'Low' ? parsed.priority : 'Medium',
          status,
          dueDate: String(parsed.dueDate || ''),
          completed: done,
          completedAt: typeof parsed.completedAt === 'number' ? parsed.completedAt : null,
          ...(typeof parsed.projectId === 'string' && parsed.projectId
            ? { projectId: parsed.projectId }
            : {}),
          ...(typeof parsed.projectName === 'string' && parsed.projectName
            ? { projectName: parsed.projectName }
            : {}),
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

  const careerDocs = useMemo(
    () =>
      careerItems.filter(
        (c) =>
          c.toolType === 'cv' ||
          c.toolType === 'letter' ||
          c.toolType === 'bio' ||
          c.toolType === 'meeting' ||
          c.toolType === 'business-plan'
      ),
    [careerItems]
  );

  const itemIndex = useMemo(
    () =>
      buildWorkspaceItemIndex({
        projects,
        documentRecords,
        writingDocuments,
        careerDocs,
        graphicDesigns,
        wallpaperCreations,
        savedColorPalettes,
        imageProjects,
        aiCreations,
        aiConversations,
        workspaceCloudFiles,
      }),
    [
      aiConversations,
      aiCreations,
      careerDocs,
      documentRecords,
      graphicDesigns,
      imageProjects,
      projects,
      savedColorPalettes,
      wallpaperCreations,
      workspaceCloudFiles,
      writingDocuments,
    ]
  );

  const allItems = useMemo(
    () => Array.from(itemIndex.values()).sort((a, b) => b.updatedAt - a.updatedAt),
    [itemIndex]
  );

  const folderLookup = useMemo(() => buildFolderLookup(workspaceFolders), [workspaceFolders]);

  const counts = useMemo<Record<WorkspaceSectionId, number>>(
    () => ({
      overview: allItems.length,
      projects: projects.length,
      tasks: tasks.filter((t) => !t.completed).length,
      documents: documentRecords.length + writingDocuments.length + careerDocs.length,
      designs:
        graphicDesigns.length +
        wallpaperCreations.length +
        imageProjects.length +
        savedColorPalettes.length,
      ai: aiCreations.length + aiConversations.length,
      folders: workspaceFolders.length,
      storage: workspaceCloudFiles.length,
      favorites: favorites.length,
      recent: recentTools.length + allItems.length,
    }),
    [
      aiConversations.length,
      aiCreations.length,
      allItems.length,
      careerDocs.length,
      documentRecords.length,
      favorites.length,
      graphicDesigns.length,
      imageProjects.length,
      projects.length,
      recentTools.length,
      savedColorPalettes.length,
      tasks,
      wallpaperCreations.length,
      workspaceCloudFiles.length,
      workspaceFolders.length,
      writingDocuments.length,
    ]
  );

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: {
      id: string;
      title: string;
      subtitle: string;
      kindLabel: string;
      updatedAt: number;
      section: WorkspaceSectionId;
    }[] = [];

    for (const item of allItems) {
      if (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.kindLabel.toLowerCase().includes(q)
      ) {
        results.push({
          id: item.itemKey,
          title: item.title,
          subtitle: item.subtitle,
          kindLabel: item.kindLabel,
          updatedAt: item.updatedAt,
          section: describeItemKeySection(item.itemKey),
        });
      }
    }

    for (const task of tasks) {
      if (
        task.title.toLowerCase().includes(q) ||
        task.notes.toLowerCase().includes(q) ||
        (task.projectName || '').toLowerCase().includes(q)
      ) {
        results.push({
          id: `task:${task.id}`,
          title: task.title,
          subtitle: `${task.priority} priority${task.projectName ? ` · ${task.projectName}` : ''}`,
          kindLabel: 'Task',
          updatedAt: task.updatedAt,
          section: 'tasks',
        });
      }
    }

    for (const folder of workspaceFolders) {
      if (
        folder.name.toLowerCase().includes(q) ||
        folder.description.toLowerCase().includes(q)
      ) {
        results.push({
          id: `folder:${folder.id}`,
          title: folder.name,
          subtitle: `${folder.itemKeys.length} items`,
          kindLabel: 'Folder',
          updatedAt: folder.updatedAt,
          section: 'folders',
        });
      }
    }

    return results.slice(0, 14);
  }, [allItems, globalSearch, tasks, workspaceFolders]);

  const handleOpenAssistant = () => {
    if (onOpenAssistant) {
      onOpenAssistant();
    } else if (typeof window !== 'undefined') {
      window.location.hash = '#assistant';
    }
  };

  const handleOpenWorkspaceItem = (itemKey: string) => {
    const parsed = parseWorkspaceItemKey(itemKey);
    if (!parsed) return;

    switch (parsed.kind) {
      case 'project':
        setPendingWorkspaceProjectId(parsed.id);
        setActiveSection('projects');
        return;
      case 'doc': {
        const doc = documentRecords.find((d) => d.id === parsed.id);
        setPendingWorkspaceDocId(parsed.id);
        onOpenTool(doc?.toolId || 'pdf-merger');
        return;
      }
      case 'writing':
        setPendingWritingLaunch({ toolId: 'shared-workspace', documentId: parsed.id });
        onOpenTool('text-formatter');
        return;
      case 'career': {
        const env = careerItems.find((c) => c.id === parsed.id);
        if (!env) {
          setActiveSection('documents');
          return;
        }
        const toolMap: Record<string, string> = {
          cv: 'career-cv-builder',
          letter: 'job-application-letter-maker',
          bio: 'professional-bio-generator',
          meeting: 'meeting-notes-maker',
          'business-plan': 'business-plan-generator',
          project: 'project-planner',
          todo: 'to-do-list',
        };
        setPendingCareerItemLaunch(env.toolType, env.id);
        onOpenTool(toolMap[env.toolType] || 'career-cv-builder');
        return;
      }
      case 'design': {
        const design = graphicDesigns.find((g) => g.id === parsed.id);
        if (design) {
          setPendingDesignLaunch({ toolId: design.toolId, projectId: design.id });
          onOpenTool(design.toolId);
        } else {
          setActiveSection('designs');
        }
        return;
      }
      case 'wall': {
        const wp = wallpaperCreations.find((w) => w.id === parsed.id);
        setPendingWallpaperLaunch(parsed.id);
        onOpenTool(wp?.design?.sourceToolId || 'free-wallpapers');
        return;
      }
      case 'palette':
        onOpenTool('color-palette-generator');
        return;
      case 'imgproj': {
        const img = imageProjects.find((p) => p.id === parsed.id);
        setPendingReopenProjectId(parsed.id);
        onOpenTool(img?.toolId || 'image-filters');
        return;
      }
      case 'ai': {
        const ai = aiCreations.find((a) => a.id === parsed.id);
        if (ai?.sourceConvId && aiConversations.some((c) => c.id === ai.sourceConvId)) {
          setPendingAiLaunch(ai.sourceConvId);
        }
        handleOpenAssistant();
        return;
      }
      case 'aiconv':
        setPendingAiLaunch(parsed.id);
        handleOpenAssistant();
        return;
      case 'cloudfile':
        setActiveSection('storage');
        return;
    }
  };

  const handleRequestRename = (
    title: string,
    currentName: string,
    onSave: (nextName: string) => Promise<void>
  ) => {
    setRenameState({ title, currentName, onSave });
  };

  const handleRequestAssignFolder = (itemKey: string, itemTitle: string) => {
    setAssignFolderState({ itemKey, itemTitle });
  };

  const handleCreateAndAssignFolder = async (name: string, itemKey: string) => {
    const created = await createWorkspaceFolder({ name, accent: 'blue' });
    if (created) {
      await assignItemToWorkspaceFolder(itemKey, created.id);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Global Search */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 dark:border-[#2878FF]/20 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{t.backHome}</span>
            </button>
            {onOpenHelpCentre && (
              <button
                type="button"
                onClick={() => onOpenHelpCentre('getting-started')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
                <span>{t.navHelp}</span>
              </button>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.workspaceTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
            {t.workspaceSubtitle}
          </p>
        </div>

        <div className="relative w-full lg:w-96">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder={t.wsSearchPlaceholder}
            aria-label={t.wsSearchPlaceholder}
            className="w-full rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] ps-10 pe-9 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2878FF] shadow-xs"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              aria-label={t.commonClear}
              className="absolute end-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Global Search Results Drawer */}
      {globalSearch.trim() !== '' && (
        <div className="rounded-2xl border border-[#2878FF]/30 bg-white dark:bg-[#102442] p-4 space-y-3 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t.searchResultsTitle} ({searchResults.length})
            </h2>
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]"
            >
              {t.commonClose}
            </button>
          </div>

          {searchResults.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8] py-3">
              {t.noSearchResults} &ldquo;{globalSearch}&rdquo;
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {searchResults.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => {
                    if (res.id.startsWith('task:') || res.id.startsWith('folder:')) {
                      setActiveSection(res.section);
                    } else {
                      handleOpenWorkspaceItem(res.id);
                    }
                    setGlobalSearch('');
                  }}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#172C49] px-3.5 py-2.5 text-start hover:border-[#2878FF] transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {res.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                      {res.kindLabel} · {res.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-[#2878FF] dark:text-[#66A3FF]">
                    <span>{formatRelativeTime(res.updatedAt, t)}</span>
                    <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mobile Section Strip */}
      <div className="lg:hidden -mx-1 px-1 flex items-center gap-1.5 overflow-x-auto pb-1">
        {WORKSPACE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                active
                  ? 'border-[#2878FF] bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white shadow-sm'
                  : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] text-slate-700 dark:text-[#AFC4E8]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tabLabelMap[tab.id]}</span>
              <span
                className={`text-[10px] tabular-nums ${
                  active ? 'text-white/90' : 'text-slate-400 dark:text-[#AFC4E8]/70'
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Desktop Split Shell */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside className="hidden lg:block w-60 shrink-0 sticky top-24 rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442]/95 p-2.5 space-y-1 shadow-sm">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white shadow-sm'
                    : 'text-slate-700 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49] hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tabLabelMap[tab.id]}</span>
                </span>
                <span
                  className={`text-[11px] tabular-nums shrink-0 ${
                    active ? 'text-white/90' : 'text-slate-400 dark:text-[#AFC4E8]/70'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Active Section Body */}
        <section className="flex-1 min-w-0 w-full">
          {activeSection === 'overview' && (
            <WorkspaceDashboardSection
              projects={projects}
              tasks={tasks}
              allItems={allItems}
              onNavigateSection={setActiveSection}
              onOpenTool={onOpenTool}
              onOpenItem={handleOpenWorkspaceItem}
              onOpenAssistant={handleOpenAssistant}
              onOpenHelpCentre={onOpenHelpCentre}
            />
          )}

          {activeSection === 'projects' && (
            <WorkspaceProjectsSection
              projects={projects}
              tasks={tasks}
              folders={workspaceFolders}
              folderLookup={folderLookup}
              onOpenTool={onOpenTool}
              onRequestRename={handleRequestRename}
              onRequestAssignFolder={handleRequestAssignFolder}
              onRequestConfirm={setConfirmState}
            />
          )}

          {activeSection === 'tasks' && (
            <WorkspaceTasksSection
              tasks={tasks}
              projects={projects}
              onOpenTool={onOpenTool}
              onRequestConfirm={setConfirmState}
            />
          )}

          {activeSection === 'documents' && (
            <WorkspaceDocumentsSection
              folders={workspaceFolders}
              folderLookup={folderLookup}
              onOpenTool={onOpenTool}
              onRequestPreview={setPreviewState}
              onRequestShareCreation={setShareDraftState}
              onRequestRename={handleRequestRename}
              onRequestAssignFolder={handleRequestAssignFolder}
              onRequestConfirm={setConfirmState}
            />
          )}

          {activeSection === 'designs' && (
            <WorkspaceDesignsSection
              folders={workspaceFolders}
              folderLookup={folderLookup}
              onOpenTool={onOpenTool}
              onRequestPreview={setPreviewState}
              onRequestShareCreation={setShareDraftState}
              onRequestRename={handleRequestRename}
              onRequestAssignFolder={handleRequestAssignFolder}
              onRequestConfirm={setConfirmState}
            />
          )}

          {activeSection === 'ai' && (
            <WorkspaceAiCreationsSection
              folders={workspaceFolders}
              folderLookup={folderLookup}
              onOpenAssistant={handleOpenAssistant}
              onRequestPreview={setPreviewState}
              onRequestShareCreation={setShareDraftState}
              onRequestRename={handleRequestRename}
              onRequestAssignFolder={handleRequestAssignFolder}
              onRequestConfirm={setConfirmState}
            />
          )}

          {activeSection === 'folders' && (
            <WorkspaceFoldersSection
              allItems={allItems}
              itemIndex={itemIndex}
              onNavigateSection={setActiveSection}
              onOpenItem={handleOpenWorkspaceItem}
              onRequestRename={handleRequestRename}
              onRequestAssignFolder={handleRequestAssignFolder}
              onRequestConfirm={setConfirmState}
            />
          )}

          {activeSection === 'storage' && (
            <WorkspaceCloudStorageSection
              folderLookup={folderLookup}
              onRequestPreview={setPreviewState}
              onRequestRename={handleRequestRename}
              onRequestAssignFolder={handleRequestAssignFolder}
              onRequestConfirm={setConfirmState}
            />
          )}

          {activeSection === 'favorites' && (
            <WorkspaceFavoritesSection onOpenTool={onOpenTool} />
          )}

          {activeSection === 'recent' && (
            <WorkspaceRecentSection
              allItems={allItems}
              onNavigateSection={setActiveSection}
              onOpenTool={onOpenTool}
              onOpenItem={handleOpenWorkspaceItem}
              onRequestConfirm={setConfirmState}
            />
          )}
        </section>
      </div>

      {/* Shared In-App Modals */}
      <ConfirmActionModal state={confirmState} onClose={() => setConfirmState(null)} />
      <RenameItemModal state={renameState} onClose={() => setRenameState(null)} />
      <AssignFolderModal
        state={assignFolderState}
        folders={workspaceFolders}
        currentFolderId={
          assignFolderState ? folderLookup.get(assignFolderState.itemKey)?.id ?? null : null
        }
        onAssign={assignItemToWorkspaceFolder}
        onCreateAndAssign={handleCreateAndAssignFolder}
        onClose={() => setAssignFolderState(null)}
      />
      <PreviewItemModal state={previewState} onClose={() => setPreviewState(null)} />
      <ShareCreationModal
        draft={shareDraftState?.draft ?? null}
        onDownload={shareDraftState?.onDownload}
        onClose={() => setShareDraftState(null)}
      />
    </div>
  );
};
