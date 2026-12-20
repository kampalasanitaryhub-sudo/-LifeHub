import type { DocumentSourceKind } from './pdfProcessing';

export type DocumentProcessingStatus = 'uploaded' | 'processing' | 'completed' | 'error';

export interface DocumentHistoryRecord {
  id: string;
  title: string;
  originalName: string;
  mimeType: string;
  sourceKind: DocumentSourceKind;
  toolId: string;
  status: DocumentProcessingStatus;
  favorite: boolean;
  origSizeBytes: number;
  outputSizeBytes: number;
  pageCount: number;
  summaryNote?: string;
  previewThumbUrl?: string;
  createdAt: number;
  updatedAt: number;
  hasLocalBlob?: boolean;
  hasCloudFile?: boolean;
  storageUrl?: string;
  source?: 'local' | 'cloud';
}

export interface DocumentWorkspacePreferences {
  defaultPageSize: 'a4' | 'letter';
  defaultCompression: 'light' | 'balanced' | 'maximum';
  defaultImageFormat: 'png' | 'jpeg';
}

export const DEFAULT_DOCUMENT_PREFS: DocumentWorkspacePreferences = {
  defaultPageSize: 'a4',
  defaultCompression: 'balanced',
  defaultImageFormat: 'png',
};

const DB_NAME = 'lifehub_pdf_docs_db';
const DB_VERSION = 1;
const RECORDS_STORE = 'records';
const BLOBS_STORE = 'blobs';
const PENDING_DOC_KEY = 'lifehub_pending_pdf_doc_id';
const PREFS_STORAGE_KEY = 'lifehub_doc_workspace_prefs';

function openDocsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RECORDS_STORE)) {
        db.createObjectStore(RECORDS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BLOBS_STORE)) {
        db.createObjectStore(BLOBS_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Unable to open Document Workspace database'));
  });
}

export async function listLocalDocumentRecords(): Promise<DocumentHistoryRecord[]> {
  try {
    const db = await openDocsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction([RECORDS_STORE, BLOBS_STORE], 'readonly');
      const recStore = tx.objectStore(RECORDS_STORE);
      const blobStore = tx.objectStore(BLOBS_STORE);
      const recReq = recStore.getAll();
      const keyReq = blobStore.getAllKeys();
      recReq.onsuccess = () => {
        keyReq.onsuccess = () => {
          const blobKeys = new Set((keyReq.result || []).map(String));
          const rows = (Array.isArray(recReq.result) ? recReq.result : []) as DocumentHistoryRecord[];
          const enriched = rows
            .map((r) => ({
              ...r,
              hasLocalBlob: blobKeys.has(r.id),
              source: 'local' as const,
            }))
            .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          resolve(enriched);
        };
        keyReq.onerror = () => resolve([]);
      };
      recReq.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function putLocalDocumentRecord(
  record: DocumentHistoryRecord,
  blob?: Blob | null
): Promise<DocumentHistoryRecord> {
  const clean: DocumentHistoryRecord = {
    ...record,
    title: (record.title.trim() || record.originalName || 'Untitled Document').slice(0, 120),
    originalName: (record.originalName || record.title || 'document.pdf').slice(0, 120),
    mimeType: (record.mimeType || 'application/octet-stream').slice(0, 120),
    summaryNote: record.summaryNote?.slice(0, 300),
    previewThumbUrl:
      record.previewThumbUrl && record.previewThumbUrl.length <= 60000
        ? record.previewThumbUrl
        : undefined,
    hasLocalBlob: Boolean(blob) || Boolean(record.hasLocalBlob),
    source: 'local',
  };

  try {
    const db = await openDocsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([RECORDS_STORE, BLOBS_STORE], 'readwrite');
      tx.objectStore(RECORDS_STORE).put(clean);
      if (blob) {
        tx.objectStore(BLOBS_STORE).put(blob, clean.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save document locally.'));
    });
  } catch (err) {
    console.warn('[LifeHub DocWorkspace] IndexedDB save skipped:', err);
  }
  return clean;
}

export async function getLocalDocumentBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDocsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(BLOBS_STORE, 'readonly');
      const req = tx.objectStore(BLOBS_STORE).get(id);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function removeLocalDocumentRecord(id: string): Promise<void> {
  try {
    const db = await openDocsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction([RECORDS_STORE, BLOBS_STORE], 'readwrite');
      tx.objectStore(RECORDS_STORE).delete(id);
      tx.objectStore(BLOBS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export function buildFirestoreDocumentPayload(record: DocumentHistoryRecord) {
  const payload: Record<string, unknown> = {
    title: record.title.trim().slice(0, 120) || 'Untitled Document',
    originalName: record.originalName.trim().slice(0, 120) || 'document.pdf',
    mimeType: record.mimeType.slice(0, 120) || 'application/pdf',
    sourceKind: record.sourceKind,
    toolId: record.toolId.slice(0, 64) || 'workspace-upload',
    status: record.status,
    favorite: Boolean(record.favorite),
    origSizeBytes: Math.min(500000000, Math.max(0, Math.round(record.origSizeBytes || 0))),
    outputSizeBytes: Math.min(500000000, Math.max(0, Math.round(record.outputSizeBytes || 0))),
    pageCount: Math.min(10000, Math.max(0, Math.round(record.pageCount || 0))),
  };
  if (record.summaryNote) {
    payload.summaryNote = record.summaryNote.slice(0, 300);
  }
  if (record.previewThumbUrl && record.previewThumbUrl.length <= 60000) {
    payload.previewThumbUrl = record.previewThumbUrl;
  }
  if (typeof record.hasCloudFile === 'boolean') {
    payload.hasCloudFile = record.hasCloudFile;
  }
  if (record.storageUrl && record.storageUrl.startsWith('https://') && record.storageUrl.length <= 1000) {
    payload.storageUrl = record.storageUrl;
  }
  return payload;
}

export function setPendingWorkspaceDocId(docId: string | null): void {
  try {
    if (docId) sessionStorage.setItem(PENDING_DOC_KEY, docId);
    else sessionStorage.removeItem(PENDING_DOC_KEY);
  } catch {
    // ignore
  }
}

export function consumePendingWorkspaceDocId(): string | null {
  try {
    const id = sessionStorage.getItem(PENDING_DOC_KEY);
    if (id) sessionStorage.removeItem(PENDING_DOC_KEY);
    return id;
  } catch {
    return null;
  }
}

export function readDocumentPrefs(): DocumentWorkspacePreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_DOCUMENT_PREFS;
    const parsed = JSON.parse(raw) as Partial<DocumentWorkspacePreferences>;
    return {
      defaultPageSize: parsed.defaultPageSize === 'letter' ? 'letter' : 'a4',
      defaultCompression:
        parsed.defaultCompression === 'light' ||
        parsed.defaultCompression === 'maximum' ||
        parsed.defaultCompression === 'balanced'
          ? parsed.defaultCompression
          : 'balanced',
      defaultImageFormat: parsed.defaultImageFormat === 'jpeg' ? 'jpeg' : 'png',
    };
  } catch {
    return DEFAULT_DOCUMENT_PREFS;
  }
}

export function saveDocumentPrefs(prefs: DocumentWorkspacePreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
