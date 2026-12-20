import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cloud,
  Download,
  FileText,
  FolderKanban,
  Folders,
  HardDrive,
  Heart,
  HelpCircle,
  History,
  ListTodo,
  Palette,
  Pin,
  Plus,
  Upload,
} from 'lucide-react';
import type { HelpTab } from '../HelpCentrePage';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getLocalizedTool } from '../../i18n/catalogTranslations';
import { getToolById } from '../../tools/registry';
import type { ProjectRecord, TodoTaskItem } from '../../types/career';
import type { WorkspaceSectionId } from '../../types/workspace';
import { exportWorkspaceBackupJson, restoreWorkspaceBackupJson } from '../../utils/crossToolWorkflows';
import { setPendingCareerItemLaunch, workspaceItemKey } from '../../utils/workspaceStorage';
import { setPendingDesignLaunch } from '../../utils/graphicDesignStorage';
import { setPendingWallpaperLaunch } from '../../utils/wallpaperStorage';
import { setPendingWritingLaunch } from '../../utils/writingStorage';
import { setPendingWorkspaceDocId } from '../../utils/pdfDocumentStorage';
import {
  computeWorkspaceStorageSummary,
  filterProjectTasksCount,
  formatRelativeTime,
  triggerBlobDownload,
  type ResolvedWorkspaceItemRef,
} from './workspaceHelpers';

interface WorkspaceDashboardSectionProps {
  projects: ProjectRecord[];
  tasks: TodoTaskItem[];
  allItems: ResolvedWorkspaceItemRef[];
  onNavigateSection: (section: WorkspaceSectionId) => void;
  onOpenTool: (toolId: string) => void;
  onOpenItem?: (itemKey: string) => void;
  onOpenAssistant: () => void;
  onOpenHelpCentre?: (tab?: HelpTab) => void;
}

export const WorkspaceDashboardSection: React.FC<WorkspaceDashboardSectionProps> = ({
  projects,
  tasks,
  allItems,
  onNavigateSection,
  onOpenTool,
  onOpenItem,
  onOpenAssistant,
  onOpenHelpCentre,
}) => {
  const {
    t,
    language,
    user,
    userProfile,
    syncStatus,
    pendingSyncCount,
    favorites,
    pinnedTools,
    recentTools,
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
    careerItems,
  } = useWorkspace();

  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const storageSummary = useMemo(
    () =>
      computeWorkspaceStorageSummary({
        workspaceCloudFiles,
        documentRecords,
        imageProjects,
      }),
    [documentRecords, imageProjects, workspaceCloudFiles]
  );

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === 'Active' || p.status === 'On Hold'),
    [projects]
  );

  const pendingTasksCount = useMemo(() => tasks.filter((t) => !t.completed).length, [tasks]);
  const inProgressTasksCount = useMemo(
    () => tasks.filter((t) => !t.completed && t.status === 'In Progress').length,
    [tasks]
  );
  const completedTasksCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);

  const docsTotalCount = useMemo(
    () =>
      documentRecords.length +
      writingDocuments.length +
      careerItems.filter(
        (c) =>
          c.toolType === 'cv' ||
          c.toolType === 'letter' ||
          c.toolType === 'bio' ||
          c.toolType === 'meeting' ||
          c.toolType === 'business-plan'
      ).length,
    [careerItems, documentRecords.length, writingDocuments.length]
  );

  const designsTotalCount =
    graphicDesigns.length +
    wallpaperCreations.length +
    imageProjects.length +
    savedColorPalettes.length;

  const recentFiles = useMemo(() => {
    const careerToolRouteMap: Record<string, { kind: string; toolId: string }> = {
      cv: { kind: 'CV / Resume', toolId: 'career-cv-builder' },
      letter: { kind: 'Cover Letter', toolId: 'job-application-letter-maker' },
      bio: { kind: 'Professional Bio', toolId: 'professional-bio-generator' },
      meeting: { kind: 'Meeting Notes', toolId: 'meeting-notes-maker' },
      'business-plan': { kind: 'Business Plan', toolId: 'business-plan-generator' },
    };

    const fileItems = [
      ...documentRecords.map((d) => ({
        id: d.id,
        title: d.title,
        kind: d.sourceKind.toUpperCase(),
        updatedAt: d.updatedAt,
        action: () => {
          setPendingWorkspaceDocId(d.id);
          onOpenTool(d.toolId || 'pdf-merger');
        },
      })),
      ...writingDocuments.map((w) => ({
        id: w.id,
        title: w.title,
        kind: 'Writing Draft',
        updatedAt: w.updatedAt,
        action: () => {
          setPendingWritingLaunch({ toolId: 'shared-workspace', documentId: w.id });
          onOpenTool('text-formatter');
        },
      })),
      ...careerItems
        .filter((c) => Boolean(careerToolRouteMap[c.toolType]))
        .map((c) => {
          const meta = careerToolRouteMap[c.toolType];
          return {
            id: c.id,
            title: c.title,
            kind: meta.kind,
            updatedAt: c.updatedAt,
            action: () => {
              setPendingCareerItemLaunch(c.toolType as 'cv' | 'letter' | 'bio' | 'meeting' | 'business-plan', c.id);
              onOpenTool(meta.toolId);
            },
          };
        }),
      ...workspaceCloudFiles.map((f) => ({
        id: f.id,
        title: f.name,
        kind: 'Cloud File',
        updatedAt: f.updatedAt,
        action: () => onNavigateSection('storage'),
      })),
      ...graphicDesigns.map((g) => ({
        id: g.id,
        title: g.title,
        kind: 'Graphic Design',
        updatedAt: g.updatedAt,
        action: () => {
          setPendingDesignLaunch({ toolId: g.toolId, projectId: g.id });
          onOpenTool(g.toolId);
        },
      })),
      ...wallpaperCreations.map((wp) => ({
        id: wp.id,
        title: wp.title,
        kind: 'Wallpaper',
        updatedAt: wp.updatedAt,
        action: () => {
          setPendingWallpaperLaunch(wp.id);
          onOpenTool(wp.design?.sourceToolId || 'free-wallpapers');
        },
      })),
    ];
    return fileItems.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  }, [
    careerItems,
    documentRecords,
    graphicDesigns,
    onNavigateSection,
    onOpenTool,
    wallpaperCreations,
    workspaceCloudFiles,
    writingDocuments,
  ]);

  const recentActivity = useMemo(() => {
    const entries: Array<{
      id: string;
      title: string;
      meta: string;
      ts: number;
      onOpen: () => void;
    }> = [];

    for (const item of allItems.slice(0, 8)) {
      entries.push({
        id: item.itemKey,
        title: item.title,
        meta: `${item.kindLabel} · ${formatRelativeTime(item.updatedAt, t)}`,
        ts: item.updatedAt,
        onOpen: () => {
          if (onOpenItem) {
            onOpenItem(item.itemKey);
            return;
          }
          if (item.itemKey.startsWith('project:')) {
            onNavigateSection('projects');
          } else if (
            item.itemKey.startsWith('design:') ||
            item.itemKey.startsWith('wall:') ||
            item.itemKey.startsWith('palette:') ||
            item.itemKey.startsWith('imgproj:')
          ) {
            onNavigateSection('designs');
          } else if (item.itemKey.startsWith('ai:') || item.itemKey.startsWith('aiconv:')) {
            onNavigateSection('ai');
          } else if (item.itemKey.startsWith('cloudfile:')) {
            onNavigateSection('storage');
          } else {
            onNavigateSection('documents');
          }
        },
      });
    }

    for (const tid of recentTools.slice(0, 5)) {
      const tool = getToolById(tid);
      if (!tool) continue;
      entries.push({
        id: `tool_${tid}`,
        title: getLocalizedTool(tool, language).name,
        meta: t.openToolLabel,
        ts: 0,
        onOpen: () => onOpenTool(tid),
      });
    }

    return entries.slice(0, 7);
  }, [allItems, language, onNavigateSection, onOpenItem, onOpenTool, recentTools, t]);

  const pinnedToolList = useMemo(
    () =>
      pinnedTools
        .map((id) => getToolById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .map((tool) => getLocalizedTool(tool, language))
        .slice(0, 6),
    [language, pinnedTools]
  );

  const handleExportBackup = () => {
    const payload = exportWorkspaceBackupJson();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, `lifehub-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`);
    setBackupNotice({
      ok: true,
      text: `Exported ${payload.keyCount} local LifeHub workspace keys to JSON.`,
    });
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = restoreWorkspaceBackupJson(text);
      if (result.ok) {
        setBackupNotice({
          ok: true,
          text: `Restored ${result.restoredKeys} workspace entries. Reload to reflect all restored settings.`,
        });
      } else {
        setBackupNotice({ ok: false, text: result.error });
      }
    } catch {
      setBackupNotice({ ok: false, text: 'Unable to read the selected backup file.' });
    }
  };

  const displayName =
    userProfile.displayName || user?.displayName || (user?.email ? user.email.split('@')[0] : 'Personal');

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49]/95 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#2878FF] dark:text-[#66A3FF]">
              {user && user.emailVerified ? t.wsSyncStatusSynced : t.wsSyncStatusLocal}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {displayName} · {t.workspaceTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] max-w-2xl">
              {t.workspaceSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateSection('projects')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.wsNewProjectBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('tasks')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF]"
            >
              <ListTodo className="h-3.5 w-3.5 text-[#2878FF]" />
              <span>{t.wsNewTaskBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.commonExport} JSON</span>
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.restoreDefaultBtn}</span>
            </button>
            <input
              ref={restoreInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleRestoreBackup(e)}
              className="hidden"
            />
          </div>
        </div>

        {backupNotice && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              backupNotice.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            {backupNotice.text}
          </div>
        )}

        {/* Quick Access Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              id: 'projects' as const,
              label: t.wsNavProjects,
              value: projects.length,
              sub: `${activeProjects.length}`,
              icon: FolderKanban,
            },
            {
              id: 'tasks' as const,
              label: t.wsNavTasks,
              value: pendingTasksCount,
              sub:
                inProgressTasksCount > 0
                  ? `${inProgressTasksCount} · ${completedTasksCount} ${t.wsTaskCompletedLabel}`
                  : `${completedTasksCount} ${t.wsTaskCompletedLabel}`,
              icon: ListTodo,
            },
            {
              id: 'documents' as const,
              label: t.wsNavDocuments,
              value: docsTotalCount,
              sub: t.searchFilterDocuments,
              icon: FileText,
            },
            {
              id: 'designs' as const,
              label: t.wsNavDesigns,
              value: designsTotalCount,
              sub: t.searchFilterDesigns,
              icon: Palette,
            },
            {
              id: 'ai' as const,
              label: t.wsNavAi,
              value: aiCreations.length + aiConversations.length,
              sub: t.searchFilterAi,
              icon: Bot,
            },
            {
              id: 'folders' as const,
              label: t.wsNavFolders,
              value: workspaceFolders.length,
              sub: `${workspaceCloudFiles.length}`,
              icon: Folders,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigateSection(card.id)}
                className="group text-start rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50/90 dark:bg-[#102442] p-3.5 hover:border-[#2878FF] transition space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className="h-4.5 w-4.5 text-[#2878FF] dark:text-[#66A3FF]" />
                  <span className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {card.value}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF]">
                    {card.label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                    {card.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Two-Column Overview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Active Projects & Recently Saved Files */}
        <div className="lg:col-span-7 space-y-6">
          {/* Active Projects */}
          <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4.5 w-4.5 text-[#2878FF]" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {t.wsNavProjects}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('projects')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                <span>{t.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>

            {activeProjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#2878FF]/25 p-5 text-center space-y-2">
                <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                  {t.wsEmptyProjects}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateSection('projects')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.wsNewProjectBtn}</span>
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {activeProjects.slice(0, 4).map((proj) => {
                  const stats = filterProjectTasksCount(proj, tasks);
                  return (
                    <div
                      key={workspaceItemKey('project', proj.id)}
                      className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#102442] p-3.5 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                            {proj.name}
                          </h4>
                          <span className="font-mono text-xs font-bold text-[#2878FF] dark:text-[#66A3FF] tabular-nums shrink-0">
                            {stats.percent}%
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                          {proj.category} · {stats.done}/{stats.total} tasks
                          {proj.deadline ? ` · Due ${proj.deadline}` : ''}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#081426] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#2878FF] to-[#7654E8]"
                            style={{ width: `${stats.percent}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onNavigateSection('projects')}
                            className="text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                          >
                            {t.commonPreview}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPendingCareerItemLaunch('project', proj.id);
                              onOpenTool('project-planner');
                            }}
                            className="text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
                          >
                            {t.commonOpen}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recently Saved Files */}
          <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4.5 w-4.5 text-[#7654E8]" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {t.wsNavDocuments}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('documents')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                <span>{t.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>

            {recentFiles.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8] py-3">
                {t.wsEmptyDocuments}
              </p>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-[#2878FF]/15">
                {recentFiles.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                        {item.kind} · {formatRelativeTime(item.updatedAt, t)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={item.action}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF] shrink-0"
                    >
                      {t.commonContinue}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Storage Information, Pinned Tools & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Storage Breakdown (Genuine Bytes) */}
          <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4.5 w-4.5 text-[#2878FF]" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {t.wsNavStorage}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('storage')}
                className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                {t.commonOpen}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#102442] p-3.5 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-[#AFC4E8]">
                  <Cloud className="h-3.5 w-3.5 text-[#2878FF]" />
                  <span>{t.wsNavStorage}</span>
                </div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  {storageSummary.formattedCloud}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                  {workspaceCloudFiles.length +
                    documentRecords.filter((d) => d.hasCloudFile).length}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#102442] p-3.5 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-[#AFC4E8]">
                  <HardDrive className="h-3.5 w-3.5 text-[#7654E8]" />
                  <span>{t.browserLocalLabel}</span>
                </div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  {storageSummary.formattedLocal}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                  {t.wsSyncStatusLocal}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
              <span className="text-slate-600 dark:text-[#AFC4E8] tabular-nums">
                {projects.length} · {docsTotalCount} · {designsTotalCount}
              </span>
              <span
                className={`rounded-lg px-2 py-0.5 ${
                  user && user.emailVerified
                    ? pendingSyncCount > 0 || syncStatus === 'offline'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-[#102442] text-slate-600 dark:text-[#AFC4E8]'
                }`}
              >
                {user && user.emailVerified
                  ? pendingSyncCount > 0
                    ? `${pendingSyncCount}`
                    : syncStatus === 'offline'
                    ? t.pwaOfflineBanner
                    : syncStatus === 'syncing'
                    ? t.commonLoading
                    : t.wsSyncStatusSynced
                  : t.wsSyncStatusLocal}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] leading-relaxed">
              {user && user.emailVerified ? t.wsSyncStatusSynced : t.wsCloudSignInNotice}
            </p>
          </section>

          {/* Recent Activity */}
          <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History className="h-4.5 w-4.5 text-[#2878FF]" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {t.wsNavRecent}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateSection('recent')}
                className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                {t.viewAll}
              </button>
            </div>

            {recentActivity.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                {t.emptyRecent}
              </p>
            ) : (
              <div className="space-y-2">
                {recentActivity.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.onOpen}
                    className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-[#2878FF]/15 bg-slate-50/70 dark:bg-[#102442] px-3 py-2 text-start hover:border-[#2878FF] transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {act.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                        {act.meta}
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0 rtl:rotate-180" />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Pinned & Shortcuts */}
          <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/95 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Pin className="h-4 w-4 text-[#7654E8]" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t.quickAccessHeading}
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenAssistant}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7654E8] dark:text-[#B49EFF] hover:underline"
              >
                <Bot className="h-3.5 w-3.5" />
                <span>{t.aiTitle}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {pinnedToolList.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-[#2878FF]"
                >
                  <CheckCircle2 className="h-3 w-3 text-[#2878FF]" />
                  <span>{tool.name}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => onNavigateSection('favorites')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
              >
                <Heart className="h-3 w-3 text-rose-500" />
                <span>{favorites.length} {t.wsNavFavorites}</span>
              </button>
              {onOpenHelpCentre && (
                <button
                  type="button"
                  onClick={() => onOpenHelpCentre('getting-started')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                >
                  <HelpCircle className="h-3 w-3 text-[#2878FF]" />
                  <span>{t.navHelp}</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
