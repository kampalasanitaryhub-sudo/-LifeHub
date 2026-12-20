import type {
  DesignPage,
  DesignProject,
  DesignTemplateCategory,
  GraphicDesignStudioToolId,
  SavedColorPalette,
} from '../types/graphicDesign';

const DB_NAME = 'lifehub_graphic_designs_db';
const STORE_NAME = 'projects';
const DB_VERSION = 1;

const PALETTE_STORAGE_KEY = 'lifehub_saved_color_palettes_v1';
const PENDING_LAUNCH_KEY = 'lifehub_pending_design_launch';

export interface PendingDesignLaunch {
  toolId: string;
  templateId?: string;
  projectId?: string;
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open graphic design IndexedDB'));
  });
}

export async function listLocalGraphicDesigns(): Promise<DesignProject[]> {
  if (!isBrowser()) return [];
  try {
    const db = await openDb();
    return await new Promise<DesignProject[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as DesignProject[]) : [];
        items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function putLocalGraphicDesign(project: DesignProject): Promise<DesignProject> {
  if (!isBrowser()) return project;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore quota errors cleanly
  }
  return project;
}

export async function removeLocalGraphicDesign(projectId: string): Promise<void> {
  if (!isBrowser()) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(projectId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export function projectHasCustomMedia(pages: DesignPage[]): boolean {
  return pages.some((page) => {
    if (page.background.imageSrc && page.background.imageSrc.startsWith('data:image/') && page.background.imageSrc.length > 8000) {
      return true;
    }
    return page.elements.some(
      (el) => el.type === 'image' && el.src.startsWith('data:image/') && el.src.length > 8000
    );
  });
}

function stripOversizedDataUrls(pages: DesignPage[]): DesignPage[] {
  return pages.map((page) => ({
    ...page,
    background: {
      ...page.background,
      imageSrc:
        page.background.imageSrc &&
        page.background.imageSrc.startsWith('data:image/') &&
        page.background.imageSrc.length > 10000
          ? undefined
          : page.background.imageSrc,
    },
    elements: page.elements.map((el) => {
      if (el.type === 'image' && el.src.startsWith('data:image/') && el.src.length > 10000) {
        return { ...el, src: '' };
      }
      return el;
    }),
  }));
}

export function buildFirestoreGraphicDesignPayload(project: DesignProject): {
  kind: 'design';
  toolId: string;
  title: string;
  category: DesignTemplateCategory | string;
  width: number;
  height: number;
  designJson: string;
  previewDataUrl?: string;
} {
  const firstPage = project.pages[0];
  let sanitizedPages = stripOversizedDataUrls(project.pages);
  let json = JSON.stringify({ pages: sanitizedPages });
  if (json.length > 175000) {
    // Safety trim to ensure Firestore rule <= 180000 bytes never rejects
    sanitizedPages = sanitizedPages.slice(0, 6);
    json = JSON.stringify({ pages: sanitizedPages }).slice(0, 175000);
  }

  const payload: {
    kind: 'design';
    toolId: string;
    title: string;
    category: string;
    width: number;
    height: number;
    designJson: string;
    previewDataUrl?: string;
  } = {
    kind: 'design',
    toolId: (project.toolId || 'logo-maker').slice(0, 64),
    title: (project.title.trim() || 'Untitled Design').slice(0, 80),
    category: (project.category || 'Modern').slice(0, 40),
    width: Math.min(8000, Math.max(100, Math.round(firstPage?.width || 1080))),
    height: Math.min(8000, Math.max(100, Math.round(firstPage?.height || 1080))),
    designJson: json,
  };

  if (project.previewDataUrl && project.previewDataUrl.length <= 78000) {
    payload.previewDataUrl = project.previewDataUrl;
  }

  return payload;
}

export function buildFirestorePalettePayload(palette: SavedColorPalette): {
  kind: 'palette';
  toolId: string;
  title: string;
  category: string;
  width: number;
  height: number;
  designJson: string;
} {
  return {
    kind: 'palette',
    toolId: 'color-palette-generator',
    title: (palette.title.trim() || 'Saved Palette').slice(0, 80),
    category: String(palette.mode || 'random').slice(0, 40),
    width: 0,
    height: 0,
    designJson: JSON.stringify({
      mode: palette.mode,
      baseHex: palette.baseHex,
      colors: palette.colors.slice(0, 12),
      createdAt: palette.createdAt,
    }).slice(0, 175000),
  };
}

export function parseCloudGraphicDesignDoc(
  id: string,
  data: Record<string, unknown>
): { project?: DesignProject; palette?: SavedColorPalette } {
  const updatedAt =
    data.updatedAt && typeof (data.updatedAt as { toMillis?: () => number }).toMillis === 'function'
      ? (data.updatedAt as { toMillis: () => number }).toMillis()
      : Date.now();
  const kind = String(data.kind || 'design');
  const rawJson = String(data.designJson || '{}');

  if (kind === 'palette') {
    try {
      const parsed = JSON.parse(rawJson) as {
        mode?: SavedColorPalette['mode'];
        baseHex?: string;
        colors?: string[];
        createdAt?: number;
      };
      return {
        palette: {
          id,
          title: String(data.title || 'Saved Palette'),
          mode: parsed.mode || 'random',
          baseHex: String(parsed.baseHex || '#2563EB'),
          colors: Array.isArray(parsed.colors) ? parsed.colors.filter((c) => typeof c === 'string') : [],
          createdAt: Number(parsed.createdAt || updatedAt),
          updatedAt,
          source: 'cloud',
        },
      };
    } catch {
      return {};
    }
  }

  try {
    const parsed = JSON.parse(rawJson) as { pages?: DesignPage[] };
    const pages = Array.isArray(parsed.pages) ? parsed.pages : [];
    return {
      project: {
        id,
        toolId: String(data.toolId || 'logo-maker') as GraphicDesignStudioToolId,
        title: String(data.title || 'Untitled Design'),
        category: String(data.category || 'Modern') as DesignTemplateCategory,
        pages,
        updatedAt,
        previewDataUrl: typeof data.previewDataUrl === 'string' ? data.previewDataUrl : undefined,
        source: 'cloud',
      },
    };
  } catch {
    return {};
  }
}

export function readLocalColorPalettes(): SavedColorPalette[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedColorPalette[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalColorPalettes(palettes: SavedColorPalette[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(palettes.slice(0, 100)));
  } catch {
    // ignore
  }
}

export function setPendingDesignLaunch(launch: PendingDesignLaunch): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_LAUNCH_KEY, JSON.stringify(launch));
  } catch {
    // ignore
  }
}

export function consumePendingDesignLaunch(toolId: string): PendingDesignLaunch | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_LAUNCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingDesignLaunch;
    if (parsed.toolId === toolId) {
      sessionStorage.removeItem(PENDING_LAUNCH_KEY);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
