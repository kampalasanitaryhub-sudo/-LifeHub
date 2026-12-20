// Local IndexedDB storage for saved Image & Photo Studio projects.
// Allows users to save, preview, reopen, and delete edited creations without server uploads.

export interface SavedImageProject {
  id: string;
  toolId: string;
  title: string;
  width: number;
  height: number;
  format: string;
  previewDataUrl: string; // Edited result or thumbnail data URL
  sourceDataUrl?: string; // Original or working source data URL so original is never lost
  settingsJson?: string;  // Optional serialized tool parameters
  updatedAt: number;
}

const DB_NAME = 'lifehub_image_projects_db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

function openProjectsDb(): Promise<IDBDatabase> {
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
    req.onerror = () => reject(req.error || new Error('Failed to open projects database'));
  });
}

export async function listSavedImageProjects(): Promise<SavedImageProject[]> {
  try {
    const db = await openProjectsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (Array.isArray(req.result) ? req.result : []) as SavedImageProject[];
        rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(rows);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveImageProject(
  project: Omit<SavedImageProject, 'updatedAt'> & { updatedAt?: number }
): Promise<SavedImageProject> {
  const normalized: SavedImageProject = {
    ...project,
    id: project.id || `imgproj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: (project.title.trim() || 'Untitled Image Project').slice(0, 80),
    updatedAt: Date.now(),
  };

  try {
    const db = await openProjectsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(normalized);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error('Could not save project locally'));
    });
  } catch (err) {
    console.warn('[LifeHub ImageProjects] Local IndexedDB save skipped:', err);
  }

  return normalized;
}

export async function deleteSavedImageProject(id: string): Promise<void> {
  try {
    const db = await openProjectsDb();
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

export async function renameSavedImageProject(id: string, nextTitle: string): Promise<void> {
  const trimmed = nextTitle.trim().slice(0, 80);
  if (!trimmed) return;
  try {
    const db = await openProjectsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as SavedImageProject | undefined;
        if (existing) {
          store.put({
            ...existing,
            title: trimmed,
            updatedAt: Date.now(),
          });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to serialize image data.'));
    reader.readAsDataURL(blob);
  });
}

const REOPEN_STORAGE_KEY = 'lifehub_image_reopen_project_id';

export function setPendingReopenProjectId(projectId: string | null): void {
  try {
    if (projectId) {
      sessionStorage.setItem(REOPEN_STORAGE_KEY, projectId);
    } else {
      sessionStorage.removeItem(REOPEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function consumePendingReopenProjectId(): string | null {
  try {
    const id = sessionStorage.getItem(REOPEN_STORAGE_KEY);
    if (id) sessionStorage.removeItem(REOPEN_STORAGE_KEY);
    return id;
  } catch {
    return null;
  }
}
