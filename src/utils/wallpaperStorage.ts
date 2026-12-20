import type { WallpaperDesign } from '../tools/wallpaperCatalog';

export interface SavedWallpaperCreation {
  id: string;
  title: string;
  category: string;
  width: number;
  height: number;
  design: WallpaperDesign;
  previewDataUrl: string;
  updatedAt: number;
  hasCustomPhoto?: boolean;
  source?: 'local' | 'cloud';
}

const DB_NAME = 'lifehub_wallpapers_db';
const DB_VERSION = 1;
const STORE_NAME = 'creations';

function openWallpaperDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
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
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function listLocalWallpaperCreations(): Promise<SavedWallpaperCreation[]> {
  try {
    const db = await openWallpaperDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (Array.isArray(req.result) ? req.result : []) as SavedWallpaperCreation[];
        rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function putLocalWallpaperCreation(creation: SavedWallpaperCreation): Promise<void> {
  try {
    const db = await openWallpaperDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put({ ...creation, source: 'local' });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Failed to save wallpaper locally'));
    });
  } catch (err) {
    console.warn('[LifeHub WallpaperStorage] Local save skipped:', err);
  }
}

export async function removeLocalWallpaperCreation(id: string): Promise<void> {
  try {
    const db = await openWallpaperDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export function buildFirestoreWallpaperPayload(creation: SavedWallpaperCreation): {
  title: string;
  category: string;
  width: number;
  height: number;
  designJson: string;
  previewDataUrl?: string;
} {
  // Strip raw inline base64 uploaded photos before syncing to Firestore so documents stay well under limits.
  const lightweightDesign: WallpaperDesign = {
    ...creation.design,
    photoDataUrl: undefined,
    coupleConfig: creation.design.coupleConfig
      ? {
          ...creation.design.coupleConfig,
          photoA: undefined,
          photoB: undefined,
        }
      : undefined,
    collageConfig: creation.design.collageConfig
      ? {
          ...creation.design.collageConfig,
          photos: [],
        }
      : undefined,
    layers: creation.design.layers.filter((l) => l.kind !== 'image'),
  };
  const json = JSON.stringify(lightweightDesign).slice(0, 118000);
  const preview =
    creation.previewDataUrl && creation.previewDataUrl.length <= 75000
      ? creation.previewDataUrl
      : undefined;

  return {
    title: (creation.title.trim() || 'Untitled Wallpaper').slice(0, 80),
    category: (creation.category.trim() || 'Abstract').slice(0, 40),
    width: Math.min(8000, Math.max(100, Math.round(creation.width))),
    height: Math.min(8000, Math.max(100, Math.round(creation.height))),
    designJson: json,
    ...(preview ? { previewDataUrl: preview } : {}),
  };
}

const PENDING_LAUNCH_KEY = 'lifehub_pending_wallpaper_launch';

export function setPendingWallpaperLaunch(creationId: string): void {
  try {
    sessionStorage.setItem(PENDING_LAUNCH_KEY, creationId);
  } catch {
    // ignore storage restriction
  }
}

export function consumePendingWallpaperLaunch(): string | null {
  try {
    const val = sessionStorage.getItem(PENDING_LAUNCH_KEY);
    if (val) sessionStorage.removeItem(PENDING_LAUNCH_KEY);
    return val;
  } catch {
    return null;
  }
}

