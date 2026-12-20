import type { AIConversation } from '../../types/ai';
import type { CareerRecordEnvelope, ProjectRecord, TodoTaskItem } from '../../types/career';
import type { DesignProject, SavedColorPalette } from '../../types/graphicDesign';
import type { SavedAiCreationRecord, WorkspaceCloudFileRecord, WorkspaceFolderRecord } from '../../types/workspace';
import type { WritingDocument } from '../../types/writing';
import type { SavedImageProject } from '../../utils/imageProjectsStorage';
import type { DocumentHistoryRecord } from '../../utils/pdfDocumentStorage';
import type { SavedWallpaperCreation } from '../../utils/wallpaperStorage';
import type { TranslationBundle } from '../../i18n/types';
import { formatByteSize, parseWorkspaceItemKey, workspaceItemKey } from '../../utils/workspaceStorage';

export function formatWorkspaceTime(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return 'Recently';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return 'Recently';
  }
}

export function formatRelativeTime(ts: number, t?: TranslationBundle): string {
  if (!ts || !Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return t?.justNowLabel || 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}${t?.minutesAgoSuffix || 'm ago'}`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}${t?.hoursAgoSuffix || 'h ago'}`;
  if (diffSec < 7 * 86400) return `${Math.floor(diffSec / 86400)}${t?.daysAgoSuffix || 'd ago'}`;
  return formatWorkspaceTime(ts);
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function triggerDataUrlDownload(dataUrl: string, filename: string): void {
  if (typeof document === 'undefined' || !dataUrl) return;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export interface WorkspaceStorageSummary {
  cloudFilesBytes: number;
  cloudDocsBytes: number;
  totalCloudBytes: number;
  localDocBlobsBytes: number;
  localImageProjectsBytes: number;
  localStorageBytes: number;
  totalLocalBytes: number;
  formattedCloud: string;
  formattedLocal: string;
}

export function computeWorkspaceStorageSummary(params: {
  workspaceCloudFiles: WorkspaceCloudFileRecord[];
  documentRecords: DocumentHistoryRecord[];
  imageProjects: SavedImageProject[];
}): WorkspaceStorageSummary {
  const cloudFilesBytes = params.workspaceCloudFiles.reduce(
    (sum, f) => sum + Math.max(0, f.sizeBytes || 0),
    0
  );
  const cloudDocsBytes = params.documentRecords
    .filter((d) => d.hasCloudFile)
    .reduce((sum, d) => sum + Math.max(0, d.outputSizeBytes || d.origSizeBytes || 0), 0);

  const localDocBlobsBytes = params.documentRecords
    .filter((d) => d.hasLocalBlob && !d.hasCloudFile)
    .reduce((sum, d) => sum + Math.max(0, d.outputSizeBytes || d.origSizeBytes || 0), 0);

  const localImageProjectsBytes = params.imageProjects.reduce(
    (sum, p) => sum + (p.previewDataUrl?.length || 0) + (p.sourceDataUrl?.length || 0),
    0
  );

  let localStorageBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith('lifehub_')) continue;
      const v = localStorage.getItem(k);
      if (v) localStorageBytes += v.length * 2;
    }
  } catch {
    localStorageBytes = 0;
  }

  const totalCloudBytes = cloudFilesBytes + cloudDocsBytes;
  const totalLocalBytes = localDocBlobsBytes + localImageProjectsBytes + localStorageBytes;

  return {
    cloudFilesBytes,
    cloudDocsBytes,
    totalCloudBytes,
    localDocBlobsBytes,
    localImageProjectsBytes,
    localStorageBytes,
    totalLocalBytes,
    formattedCloud: formatByteSize(totalCloudBytes),
    formattedLocal: formatByteSize(totalLocalBytes),
  };
}

export interface ResolvedWorkspaceItemRef {
  itemKey: string;
  title: string;
  subtitle: string;
  updatedAt: number;
  kindLabel: string;
}

export function buildWorkspaceItemIndex(params: {
  projects: ProjectRecord[];
  documentRecords: DocumentHistoryRecord[];
  writingDocuments: WritingDocument[];
  careerDocs: CareerRecordEnvelope[];
  graphicDesigns: DesignProject[];
  wallpaperCreations: SavedWallpaperCreation[];
  savedColorPalettes: SavedColorPalette[];
  imageProjects: SavedImageProject[];
  aiCreations: SavedAiCreationRecord[];
  aiConversations: AIConversation[];
  workspaceCloudFiles: WorkspaceCloudFileRecord[];
}): Map<string, ResolvedWorkspaceItemRef> {
  const map = new Map<string, ResolvedWorkspaceItemRef>();

  for (const p of params.projects) {
    const key = workspaceItemKey('project', p.id);
    map.set(key, {
      itemKey: key,
      title: p.name,
      subtitle: `${p.category} · ${p.status}`,
      updatedAt: p.updatedAt,
      kindLabel: 'Project',
    });
  }
  for (const d of params.documentRecords) {
    const key = workspaceItemKey('doc', d.id);
    map.set(key, {
      itemKey: key,
      title: d.title,
      subtitle: `${d.sourceKind.toUpperCase()} · ${formatByteSize(d.outputSizeBytes || d.origSizeBytes)}`,
      updatedAt: d.updatedAt,
      kindLabel: 'PDF / Doc',
    });
  }
  for (const w of params.writingDocuments) {
    const key = workspaceItemKey('writing', w.id);
    map.set(key, {
      itemKey: key,
      title: w.title,
      subtitle: `${w.wordCount} words`,
      updatedAt: w.updatedAt,
      kindLabel: 'Writing Draft',
    });
  }
  for (const c of params.careerDocs) {
    const key = workspaceItemKey('career', c.id);
    map.set(key, {
      itemKey: key,
      title: c.title,
      subtitle: c.toolType.toUpperCase(),
      updatedAt: c.updatedAt,
      kindLabel:
        c.toolType === 'cv'
          ? 'CV'
          : c.toolType === 'letter'
          ? 'Letter'
          : c.toolType === 'meeting'
          ? 'Meeting Notes'
          : c.toolType === 'business-plan'
          ? 'Business Plan'
          : 'Bio',
    });
  }
  for (const g of params.graphicDesigns) {
    const key = workspaceItemKey('design', g.id);
    const w = g.pages[0]?.width ?? 1080;
    const h = g.pages[0]?.height ?? 1080;
    map.set(key, {
      itemKey: key,
      title: g.title,
      subtitle: `${w}x${h} px`,
      updatedAt: g.updatedAt,
      kindLabel: 'Design',
    });
  }
  for (const wp of params.wallpaperCreations) {
    const key = workspaceItemKey('wall', wp.id);
    map.set(key, {
      itemKey: key,
      title: wp.title,
      subtitle: `${wp.width}x${wp.height} px`,
      updatedAt: wp.updatedAt,
      kindLabel: 'Wallpaper',
    });
  }
  for (const pal of params.savedColorPalettes) {
    const key = workspaceItemKey('palette', pal.id);
    map.set(key, {
      itemKey: key,
      title: pal.title,
      subtitle: `${pal.colors.length} colors`,
      updatedAt: pal.updatedAt,
      kindLabel: 'Palette',
    });
  }
  for (const img of params.imageProjects) {
    const key = workspaceItemKey('imgproj', img.id);
    map.set(key, {
      itemKey: key,
      title: img.title,
      subtitle: `${img.width}x${img.height} px`,
      updatedAt: img.updatedAt,
      kindLabel: 'Image Project',
    });
  }
  for (const ai of params.aiCreations) {
    const key = workspaceItemKey('ai', ai.id);
    map.set(key, {
      itemKey: key,
      title: ai.title,
      subtitle: ai.categoryFocus,
      updatedAt: ai.updatedAt,
      kindLabel: 'AI Creation',
    });
  }
  for (const conv of params.aiConversations) {
    const key = workspaceItemKey('aiconv', conv.id);
    map.set(key, {
      itemKey: key,
      title: conv.title,
      subtitle: `${conv.messages.length} messages`,
      updatedAt: conv.updatedAt,
      kindLabel: 'AI Chat',
    });
  }
  for (const f of params.workspaceCloudFiles) {
    const key = workspaceItemKey('cloudfile', f.id);
    map.set(key, {
      itemKey: key,
      title: f.name,
      subtitle: formatByteSize(f.sizeBytes),
      updatedAt: f.updatedAt,
      kindLabel: 'Cloud File',
    });
  }

  return map;
}

export function buildFolderLookup(
  folders: WorkspaceFolderRecord[]
): Map<string, WorkspaceFolderRecord> {
  const map = new Map<string, WorkspaceFolderRecord>();
  for (const folder of folders) {
    for (const k of folder.itemKeys) {
      if (!map.has(k)) {
        map.set(k, folder);
      }
    }
  }
  return map;
}

export function getFolderAccentClasses(accent: WorkspaceFolderRecord['accent']): string {
  switch (accent) {
    case 'violet':
      return 'bg-[#7654E8]/15 text-[#7654E8] dark:text-[#B49EFF] border-[#7654E8]/30';
    case 'emerald':
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30';
    case 'slate':
      return 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30';
    default:
      return 'bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF] border-[#2878FF]/30';
  }
}

export function filterProjectTasksCount(project: ProjectRecord, todos: TodoTaskItem[]) {
  const inlineTotal = project.tasks.length;
  const inlineDone = project.tasks.filter((t) => t.status === 'Done').length;
  const linkedTodos = todos.filter((t) => t.projectId === project.id);
  const linkedDone = linkedTodos.filter((t) => t.completed).length;
  const total = inlineTotal + linkedTodos.length;
  const done = inlineDone + linkedDone;
  const percent = total > 0 ? Math.round((done / total) * 100) : project.status === 'Completed' ? 100 : 0;
  return { total, done, percent };
}

export function describeItemKeySection(key: string):
  | 'projects'
  | 'documents'
  | 'designs'
  | 'ai'
  | 'storage' {
  const parsed = parseWorkspaceItemKey(key);
  if (!parsed) return 'documents';
  switch (parsed.kind) {
    case 'project':
      return 'projects';
    case 'design':
    case 'wall':
    case 'palette':
    case 'imgproj':
      return 'designs';
    case 'ai':
    case 'aiconv':
      return 'ai';
    case 'cloudfile':
      return 'storage';
    default:
      return 'documents';
  }
}
