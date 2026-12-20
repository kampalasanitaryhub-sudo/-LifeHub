import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type {
  CalendarContentType,
  CalendarPlatform,
  CalendarPostStatus,
  SocialCalendarPost,
  SocialPlatform,
  SocialToolId,
  SocialWorkspaceItem,
  SocialWorkspaceKind,
} from '../types/social';

export const SOCIAL_WORKSPACE_STORAGE_KEY = 'lifehub_social_workspace_v1';
export const SOCIAL_CALENDAR_STORAGE_KEY = 'lifehub_social_calendar_v1';
export const SOCIAL_CUSTOM_FOLDERS_KEY = 'lifehub_social_folders_v1';
export const PENDING_SOCIAL_LAUNCH_KEY = 'lifehub_pending_social_launch';

export const DEFAULT_SOCIAL_FOLDERS = [
  'General',
  'Instagram',
  'TikTok',
  'YouTube',
  'Bios & Handles',
  'Post Ideas',
  'Campaigns',
];

const ALLOWED_KINDS = new Set<SocialWorkspaceKind>([
  'caption',
  'hashtags',
  'bio',
  'username',
  'post-idea',
  'youtube-description',
]);

const ALLOWED_PLATFORMS = new Set<SocialPlatform>([
  'Instagram',
  'TikTok',
  'YouTube',
  'X / Twitter',
  'LinkedIn',
  'Facebook',
  'Threads',
  'General',
]);

const ALLOWED_CALENDAR_PLATFORMS = new Set<CalendarPlatform>([
  'Instagram',
  'TikTok',
  'YouTube',
  'X / Twitter',
  'LinkedIn',
  'Facebook',
  'Threads',
]);

const ALLOWED_CONTENT_TYPES = new Set<CalendarContentType>([
  'Reel / Short',
  'Carousel',
  'Single Post',
  'Story',
  'Video',
  'Thread / Text',
  'Live',
]);

const ALLOWED_STATUSES = new Set<CalendarPostStatus>([
  'scheduled',
  'published',
  'draft',
  'cancelled',
]);

function cleanId(raw: unknown, prefix: string): string {
  const s = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);
  return s || `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizeSocialWorkspaceItem(
  raw: Partial<SocialWorkspaceItem> & { id?: string }
): SocialWorkspaceItem {
  const now = Date.now();
  const kind: SocialWorkspaceKind = ALLOWED_KINDS.has(raw.kind as SocialWorkspaceKind)
    ? (raw.kind as SocialWorkspaceKind)
    : 'caption';
  const platform: SocialPlatform = ALLOWED_PLATFORMS.has(raw.platform as SocialPlatform)
    ? (raw.platform as SocialPlatform)
    : 'General';
  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 64))
        .slice(0, 30)
    : [];

  return {
    id: cleanId(raw.id, 'soc'),
    kind,
    platform,
    toolId: String(raw.toolId || 'social-workspace').trim().slice(0, 64) || 'social-workspace',
    title: String(raw.title || 'Saved Social Item').trim().slice(0, 120) || 'Saved Social Item',
    folder: String(raw.folder || 'General').trim().slice(0, 50) || 'General',
    content: String(raw.content ?? '').slice(0, 20000),
    tags,
    favorite: Boolean(raw.favorite),
    createdAt: Number(raw.createdAt || now),
    updatedAt: Number(raw.updatedAt || now),
  };
}

export function sanitizeSocialCalendarPost(
  raw: Partial<SocialCalendarPost> & { id?: string }
): SocialCalendarPost {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const dateKey =
    typeof raw.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dateKey)
      ? raw.dateKey
      : today;
  const time =
    typeof raw.time === 'string' && /^[0-2]\d:[0-5]\d$/.test(raw.time) ? raw.time : '09:00';
  const platform: CalendarPlatform = ALLOWED_CALENDAR_PLATFORMS.has(
    raw.platform as CalendarPlatform
  )
    ? (raw.platform as CalendarPlatform)
    : 'Instagram';
  const contentType: CalendarContentType = ALLOWED_CONTENT_TYPES.has(
    raw.contentType as CalendarContentType
  )
    ? (raw.contentType as CalendarContentType)
    : 'Single Post';
  const status: CalendarPostStatus = ALLOWED_STATUSES.has(raw.status as CalendarPostStatus)
    ? (raw.status as CalendarPostStatus)
    : 'scheduled';

  return {
    id: cleanId(raw.id, 'calpost'),
    title: String(raw.title || 'Scheduled Post').trim().slice(0, 120) || 'Scheduled Post',
    description: String(raw.description ?? '').slice(0, 2500),
    platform,
    contentType,
    dateKey,
    time,
    status,
    folder: String(raw.folder || 'Campaigns').trim().slice(0, 50) || 'Campaigns',
    notes: String(raw.notes ?? '').slice(0, 500),
    createdAt: Number(raw.createdAt || now),
    updatedAt: Number(raw.updatedAt || now),
  };
}

export function buildFirestoreSocialWorkspacePayload(item: SocialWorkspaceItem): {
  kind: SocialWorkspaceKind;
  platform: SocialPlatform;
  toolId: string;
  title: string;
  folder: string;
  content: string;
  tags: string[];
  favorite: boolean;
} {
  const clean = sanitizeSocialWorkspaceItem(item);
  return {
    kind: clean.kind,
    platform: clean.platform,
    toolId: clean.toolId,
    title: clean.title,
    folder: clean.folder,
    content: clean.content,
    tags: clean.tags,
    favorite: clean.favorite,
  };
}

export function buildFirestoreSocialCalendarPayload(post: SocialCalendarPost): {
  title: string;
  description: string;
  platform: CalendarPlatform;
  contentType: CalendarContentType;
  dateKey: string;
  time: string;
  status: CalendarPostStatus;
  folder: string;
  notes: string;
} {
  const clean = sanitizeSocialCalendarPost(post);
  return {
    title: clean.title,
    description: clean.description,
    platform: clean.platform,
    contentType: clean.contentType,
    dateKey: clean.dateKey,
    time: clean.time,
    status: clean.status,
    folder: clean.folder,
    notes: clean.notes,
  };
}

export function readLocalSocialWorkspace(): SocialWorkspaceItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SOCIAL_WORKSPACE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => sanitizeSocialWorkspaceItem(item))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function writeLocalSocialWorkspace(items: SocialWorkspaceItem[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      SOCIAL_WORKSPACE_STORAGE_KEY,
      JSON.stringify(items.map((x) => sanitizeSocialWorkspaceItem(x)))
    );
  } catch {
    // ignore quota issues
  }
}

export function readLocalSocialCalendar(): SocialCalendarPost[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SOCIAL_CALENDAR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((post) => sanitizeSocialCalendarPost(post))
      .sort((a, b) => `${a.dateKey}${a.time}`.localeCompare(`${b.dateKey}${b.time}`));
  } catch {
    return [];
  }
}

export function writeLocalSocialCalendar(posts: SocialCalendarPost[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      SOCIAL_CALENDAR_STORAGE_KEY,
      JSON.stringify(posts.map((p) => sanitizeSocialCalendarPost(p)))
    );
  } catch {
    // ignore quota issues
  }
}

export function readCustomSocialFolders(): string[] {
  if (typeof localStorage === 'undefined') return DEFAULT_SOCIAL_FOLDERS;
  try {
    const raw = localStorage.getItem(SOCIAL_CUSTOM_FOLDERS_KEY);
    if (!raw) return DEFAULT_SOCIAL_FOLDERS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SOCIAL_FOLDERS;
    const merged = Array.from(
      new Set([
        ...DEFAULT_SOCIAL_FOLDERS,
        ...parsed.filter((f): f is string => typeof f === 'string' && f.trim().length > 0),
      ])
    ).slice(0, 30);
    return merged;
  } catch {
    return DEFAULT_SOCIAL_FOLDERS;
  }
}

export function writeCustomSocialFolders(folders: string[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const clean = Array.from(
      new Set([...DEFAULT_SOCIAL_FOLDERS, ...folders.map((f) => f.trim().slice(0, 50)).filter(Boolean)])
    ).slice(0, 30);
    localStorage.setItem(SOCIAL_CUSTOM_FOLDERS_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
}

export interface PendingSocialLaunch {
  toolId: SocialToolId;
  title?: string;
  content?: string;
  platform?: CalendarPlatform;
  contentType?: CalendarContentType;
  notes?: string;
  dateKey?: string;
}

export function setPendingSocialLaunch(launch: PendingSocialLaunch): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_SOCIAL_LAUNCH_KEY, JSON.stringify(launch));
  } catch {
    // ignore
  }
}

export function consumePendingSocialLaunch(toolId: string): PendingSocialLaunch | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_SOCIAL_LAUNCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingSocialLaunch;
    if (parsed.toolId === toolId) {
      sessionStorage.removeItem(PENDING_SOCIAL_LAUNCH_KEY);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function downloadSocialTextFile(
  text: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function toWinAnsiSafe(line: string): string {
  return line
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export async function generateSocialPdfBytes(
  title: string,
  bodyText: string,
  subtitle?: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  const lineHeight = 16;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - margin;

  const safeTitle = toWinAnsiSafe(title.trim());
  if (safeTitle) {
    page.drawText(safeTitle.slice(0, 90), {
      x: margin,
      y: cursorY,
      size: 16,
      font: bold,
      color: rgb(0.08, 0.14, 0.28),
    });
    cursorY -= 22;
  }

  if (subtitle) {
    const safeSub = toWinAnsiSafe(subtitle.trim());
    if (safeSub) {
      page.drawText(safeSub.slice(0, 110), {
        x: margin,
        y: cursorY,
        size: 10,
        font: regular,
        color: rgb(0.38, 0.45, 0.55),
      });
      cursorY -= 16;
    }
  }

  if (safeTitle || subtitle) {
    page.drawLine({
      start: { x: margin, y: cursorY },
      end: { x: pageWidth - margin, y: cursorY },
      thickness: 0.75,
      color: rgb(0.82, 0.86, 0.92),
    });
    cursorY -= 20;
  }

  const ensureSpace = () => {
    if (cursorY < margin + 18) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - margin;
    }
  };

  for (const raw of bodyText.split(/\r?\n/)) {
    const cleanLine = toWinAnsiSafe(raw);
    if (!cleanLine.trim()) {
      cursorY -= lineHeight * 0.65;
      ensureSpace();
      continue;
    }

    const words = cleanLine.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (regular.widthOfTextAtSize(candidate, 10.5) > maxWidth && current) {
        ensureSpace();
        page.drawText(current, {
          x: margin,
          y: cursorY,
          size: 10.5,
          font: regular,
          color: rgb(0.1, 0.14, 0.2),
        });
        cursorY -= lineHeight;
        current = word;
      } else {
        current = candidate;
      }
    }

    if (current) {
      ensureSpace();
      page.drawText(current, {
        x: margin,
        y: cursorY,
        size: 10.5,
        font: regular,
        color: rgb(0.1, 0.14, 0.2),
      });
      cursorY -= lineHeight;
    }
  }

  return pdfDoc.save();
}

export async function downloadSocialPdf(
  title: string,
  bodyText: string,
  filename: string,
  subtitle?: string
): Promise<void> {
  if (typeof document === 'undefined') return;
  const bytes = await generateSocialPdfBytes(title, bodyText, subtitle);
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
