import type { AICategoryFocus } from '../types/ai';
import type {
  SavedAiCreationRecord,
  WorkspaceCloudFileRecord,
  WorkspaceFolderAccent,
  WorkspaceFolderRecord,
  WorkspaceItemKind,
  WorkspaceSectionId,
} from '../types/workspace';

const FOLDERS_KEY = 'lifehub_workspace_folders_v1';
const CLOUD_FILES_KEY = 'lifehub_workspace_files_v1';
const AI_CREATIONS_KEY = 'lifehub_ai_creations_v1';
const PENDING_CAREER_KEY = 'lifehub_pending_career_launch';
const PENDING_WORKSPACE_SECTION_KEY = 'lifehub_pending_workspace_section';

export const WORKSPACE_CLOUD_MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

const VALID_ACCENTS = new Set<WorkspaceFolderAccent>(['blue', 'violet', 'slate', 'emerald']);
const VALID_AI_FOCUS = new Set<AICategoryFocus>([
  'general',
  'writing',
  'education',
  'business',
  'productivity',
  'technology',
]);

export function sanitizeWorkspaceId(raw: string, fallbackPrefix = 'ws'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

export function workspaceItemKey(kind: WorkspaceItemKind, id: string): string {
  return `${kind}:${sanitizeWorkspaceId(id)}`.slice(0, 140);
}

export function parseWorkspaceItemKey(
  key: string
): { kind: WorkspaceItemKind; id: string } | null {
  const idx = key.indexOf(':');
  if (idx <= 0) return null;
  const kind = key.slice(0, idx) as WorkspaceItemKind;
  const id = key.slice(idx + 1);
  if (!id) return null;
  return { kind, id };
}

export function formatByteSize(bytes: number): string {
  const safe = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (safe < 1024) return `${safe} B`;
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  if (safe < 1024 * 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function sanitizeWorkspaceFolder(raw: unknown): WorkspaceFolderRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = sanitizeWorkspaceId(typeof obj.id === 'string' ? obj.id : `fld_${Date.now()}`);
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 60) : '';
  if (!name) return null;
  const description =
    typeof obj.description === 'string' ? obj.description.trim().slice(0, 240) : '';
  const accent: WorkspaceFolderAccent =
    typeof obj.accent === 'string' && VALID_ACCENTS.has(obj.accent as WorkspaceFolderAccent)
      ? (obj.accent as WorkspaceFolderAccent)
      : 'blue';

  const seen = new Set<string>();
  const itemKeys: string[] = [];
  if (Array.isArray(obj.itemKeys)) {
    for (const entry of obj.itemKeys) {
      if (typeof entry !== 'string') continue;
      const trimmed = entry.trim().slice(0, 140);
      if (trimmed.length < 3 || !trimmed.includes(':') || seen.has(trimmed)) continue;
      seen.add(trimmed);
      itemKeys.push(trimmed);
      if (itemKeys.length >= 200) break;
    }
  }

  const now = Date.now();
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now;

  return { id, name, description, accent, itemKeys, createdAt, updatedAt };
}

export function readLocalWorkspaceFolders(): WorkspaceFolderRecord[] {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeWorkspaceFolder)
      .filter((f): f is WorkspaceFolderRecord => f !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function writeLocalWorkspaceFolders(list: WorkspaceFolderRecord[]): void {
  try {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(list.slice(0, 80)));
  } catch {
    // ignore quota issues
  }
}

export function buildFirestoreWorkspaceFolderPayload(folder: WorkspaceFolderRecord) {
  return {
    name: (folder.name.trim() || 'Untitled Folder').slice(0, 60),
    description: (folder.description || '').trim().slice(0, 240),
    accent: VALID_ACCENTS.has(folder.accent) ? folder.accent : ('blue' as const),
    itemKeys: folder.itemKeys
      .filter((k) => typeof k === 'string' && k.length >= 3 && k.length <= 140)
      .slice(0, 200),
  };
}

export function sanitizeWorkspaceCloudFile(raw: unknown): WorkspaceCloudFileRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = sanitizeWorkspaceId(typeof obj.id === 'string' ? obj.id : `file_${Date.now()}`);
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 140) : '';
  const storagePath = typeof obj.storagePath === 'string' ? obj.storagePath.trim().slice(0, 300) : '';
  const storageUrl = typeof obj.storageUrl === 'string' ? obj.storageUrl.trim().slice(0, 1000) : '';
  if (!name || !storagePath || !storageUrl.startsWith('https://')) return null;

  const mimeType =
    typeof obj.mimeType === 'string' && obj.mimeType.trim()
      ? obj.mimeType.trim().slice(0, 120)
      : 'application/octet-stream';
  const sizeBytes = Math.min(
    WORKSPACE_CLOUD_MAX_FILE_BYTES,
    Math.max(0, Math.round(Number(obj.sizeBytes || 0)))
  );

  const now = Date.now();
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now;

  return {
    id,
    name,
    mimeType,
    sizeBytes,
    storagePath,
    storageUrl,
    createdAt,
    updatedAt,
  };
}

export function readLocalWorkspaceCloudFiles(): WorkspaceCloudFileRecord[] {
  try {
    const raw = localStorage.getItem(CLOUD_FILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeWorkspaceCloudFile)
      .filter((f): f is WorkspaceCloudFileRecord => f !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function buildFirestoreWorkspaceCloudFilePayload(file: WorkspaceCloudFileRecord) {
  return {
    name: (file.name.trim() || 'Uploaded File').slice(0, 140),
    mimeType: (file.mimeType.trim() || 'application/octet-stream').slice(0, 120),
    sizeBytes: Math.min(WORKSPACE_CLOUD_MAX_FILE_BYTES, Math.max(0, Math.round(file.sizeBytes || 0))),
    storagePath: file.storagePath.slice(0, 300),
    storageUrl: file.storageUrl.slice(0, 1000),
  };
}

export function sanitizeSavedAiCreation(raw: unknown): SavedAiCreationRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = sanitizeWorkspaceId(typeof obj.id === 'string' ? obj.id : `aic_${Date.now()}`);
  const content = typeof obj.content === 'string' ? obj.content.slice(0, 40000) : '';
  if (!content.trim()) return null;

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, 120)
      : 'AI Creation';
  const prompt = typeof obj.prompt === 'string' ? obj.prompt.trim().slice(0, 1000) : '';
  const categoryFocus: AICategoryFocus =
    typeof obj.categoryFocus === 'string' && VALID_AI_FOCUS.has(obj.categoryFocus as AICategoryFocus)
      ? (obj.categoryFocus as AICategoryFocus)
      : 'general';
  const sourceConvId =
    typeof obj.sourceConvId === 'string' ? obj.sourceConvId.trim().slice(0, 128) : '';
  const favorite = Boolean(obj.favorite);

  const now = Date.now();
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now;

  return {
    id,
    title,
    prompt,
    content,
    categoryFocus,
    sourceConvId,
    favorite,
    createdAt,
    updatedAt,
  };
}

export function readLocalAiCreations(): SavedAiCreationRecord[] {
  try {
    const raw = localStorage.getItem(AI_CREATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeSavedAiCreation)
      .filter((c): c is SavedAiCreationRecord => c !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 100);
  } catch {
    return [];
  }
}

export function writeLocalAiCreations(list: SavedAiCreationRecord[]): void {
  try {
    localStorage.setItem(AI_CREATIONS_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // ignore quota issues
  }
}

export function buildFirestoreAiCreationPayload(creation: SavedAiCreationRecord) {
  return {
    title: (creation.title.trim() || 'AI Creation').slice(0, 120),
    prompt: (creation.prompt || '').slice(0, 1000),
    content: creation.content.slice(0, 40000),
    categoryFocus: VALID_AI_FOCUS.has(creation.categoryFocus) ? creation.categoryFocus : 'general',
    sourceConvId: (creation.sourceConvId || '').slice(0, 128),
    favorite: Boolean(creation.favorite),
  };
}

export function setPendingCareerItemLaunch(toolType: string, itemId: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_CAREER_KEY, JSON.stringify({ toolType, itemId }));
  } catch {
    // ignore
  }
}

export function consumePendingCareerItemLaunch(toolType: string): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_CAREER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { toolType?: string; itemId?: string };
    if (parsed.toolType === toolType && typeof parsed.itemId === 'string' && parsed.itemId) {
      sessionStorage.removeItem(PENDING_CAREER_KEY);
      return parsed.itemId;
    }
    return null;
  } catch {
    return null;
  }
}

export function setPendingWorkspaceSection(section: WorkspaceSectionId): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_WORKSPACE_SECTION_KEY, section);
  } catch {
    // ignore
  }
}

export function consumePendingWorkspaceSection(): WorkspaceSectionId | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_WORKSPACE_SECTION_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PENDING_WORKSPACE_SECTION_KEY);
    return raw as WorkspaceSectionId;
  } catch {
    return null;
  }
}

const PENDING_WORKSPACE_PROJECT_KEY = 'lifehub_pending_workspace_project_id';

export function setPendingWorkspaceProjectId(projectId: string | null): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    if (projectId) sessionStorage.setItem(PENDING_WORKSPACE_PROJECT_KEY, projectId);
    else sessionStorage.removeItem(PENDING_WORKSPACE_PROJECT_KEY);
  } catch {
    // ignore
  }
}

export function consumePendingWorkspaceProjectId(): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const id = sessionStorage.getItem(PENDING_WORKSPACE_PROJECT_KEY);
    if (id) sessionStorage.removeItem(PENDING_WORKSPACE_PROJECT_KEY);
    return id;
  } catch {
    return null;
  }
}
