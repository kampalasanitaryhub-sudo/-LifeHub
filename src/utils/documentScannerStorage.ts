import type { QuadCorners, ScanFilterMode } from './documentScannerEngine';

export interface SavedScanPageMetadata {
  id: string;
  corners: QuadCorners;
  rotation: number;
  filter: ScanFilterMode;
  width: number;
  height: number;
  thumbDataUrl: string;
}

export interface SavedScanDocumentRecord {
  id: string;
  name: string;
  pageCount: number;
  ocrText: string;
  ocrLanguage: string;
  previewThumbUrl: string;
  pages: SavedScanPageMetadata[];
  createdAt: number;
  updatedAt: number;
}

export interface ReopenedScanPage {
  id: string;
  originalBlob: Blob;
  processedBlob: Blob;
  corners: QuadCorners;
  rotation: number;
  filter: ScanFilterMode;
  width: number;
  height: number;
  thumbDataUrl: string;
}

const DB_NAME = 'lifehub_doc_scanner_db';
const DB_VERSION = 1;
const DOCS_STORE = 'scan_docs';
const PAGE_BLOBS_STORE = 'scan_page_blobs';

function openScannerDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Local browser IndexedDB storage is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DOCS_STORE)) {
        db.createObjectStore(DOCS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PAGE_BLOBS_STORE)) {
        db.createObjectStore(PAGE_BLOBS_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || new Error('Unable to open local Document Scanner storage.'));
  });
}

export async function listSavedScanDocuments(): Promise<SavedScanDocumentRecord[]> {
  try {
    const db = await openScannerDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(DOCS_STORE, 'readonly');
      const req = tx.objectStore(DOCS_STORE).getAll();
      req.onsuccess = () => {
        const list = (Array.isArray(req.result) ? req.result : []) as SavedScanDocumentRecord[];
        resolve(list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function saveScanDocumentLocally(params: {
  id?: string;
  name: string;
  ocrText: string;
  ocrLanguage: string;
  pages: ReopenedScanPage[];
  existingCreatedAt?: number;
}): Promise<SavedScanDocumentRecord> {
  const now = Date.now();
  const docId =
    params.id || `scan_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = (params.name.trim() || `Scanned Document ${new Date(now).toLocaleDateString()}`).slice(0, 120);

  const pageMeta: SavedScanPageMetadata[] = params.pages.map((p) => ({
    id: p.id,
    corners: p.corners,
    rotation: p.rotation,
    filter: p.filter,
    width: p.width,
    height: p.height,
    thumbDataUrl: p.thumbDataUrl,
  }));

  const record: SavedScanDocumentRecord = {
    id: docId,
    name: cleanName,
    pageCount: params.pages.length,
    ocrText: params.ocrText.slice(0, 200000),
    ocrLanguage: params.ocrLanguage || 'eng',
    previewThumbUrl: params.pages[0]?.thumbDataUrl || '',
    pages: pageMeta,
    createdAt: params.existingCreatedAt || now,
    updatedAt: now,
  };

  const db = await openScannerDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([DOCS_STORE, PAGE_BLOBS_STORE], 'readwrite');
      const docsStore = tx.objectStore(DOCS_STORE);
      const blobsStore = tx.objectStore(PAGE_BLOBS_STORE);

      docsStore.put(record);
      for (const page of params.pages) {
        blobsStore.put(page.originalBlob, `${docId}:${page.id}:orig`);
        blobsStore.put(page.processedBlob, `${docId}:${page.id}:proc`);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(
          tx.error ||
            new Error(
              'Unable to save document locally. Your browser storage may be full or restricted in private mode.'
            )
        );
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (msg.toLowerCase().includes('quota')) {
      throw new Error(
        'Device browser storage quota reached. Delete older saved scans in "My Scans" to free space.'
      );
    }
    throw err;
  }

  return record;
}

export async function loadSavedScanDocument(docId: string): Promise<{
  record: SavedScanDocumentRecord;
  pages: ReopenedScanPage[];
} | null> {
  const db = await openScannerDb();
  const record = await new Promise<SavedScanDocumentRecord | null>((resolve, reject) => {
    const tx = db.transaction(DOCS_STORE, 'readonly');
    const req = tx.objectStore(DOCS_STORE).get(docId);
    req.onsuccess = () => resolve((req.result as SavedScanDocumentRecord) || null);
    req.onerror = () => reject(req.error || new Error('Could not load saved scan.'));
  });

  if (!record) return null;

  const pages: ReopenedScanPage[] = [];
  for (const meta of record.pages) {
    const [orig, proc] = await new Promise<[Blob | null, Blob | null]>((resolve) => {
      const tx = db.transaction(PAGE_BLOBS_STORE, 'readonly');
      const store = tx.objectStore(PAGE_BLOBS_STORE);
      const r1 = store.get(`${docId}:${meta.id}:orig`);
      const r2 = store.get(`${docId}:${meta.id}:proc`);
      let b1: Blob | null = null;
      let b2: Blob | null = null;
      r1.onsuccess = () => {
        b1 = (r1.result as Blob) || null;
      };
      r2.onsuccess = () => {
        b2 = (r2.result as Blob) || null;
      };
      tx.oncomplete = () => resolve([b1, b2]);
      tx.onerror = () => resolve([null, null]);
    });

    if (orig && proc) {
      pages.push({
        id: meta.id,
        originalBlob: orig,
        processedBlob: proc,
        corners: meta.corners,
        rotation: meta.rotation,
        filter: meta.filter,
        width: meta.width,
        height: meta.height,
        thumbDataUrl: meta.thumbDataUrl,
      });
    }
  }

  return { record, pages };
}

export async function renameSavedScanDocument(
  docId: string,
  newName: string
): Promise<SavedScanDocumentRecord | null> {
  const trimmed = newName.trim().slice(0, 120);
  if (!trimmed) return null;
  const db = await openScannerDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOCS_STORE, 'readwrite');
    const store = tx.objectStore(DOCS_STORE);
    const getReq = store.get(docId);
    getReq.onsuccess = () => {
      const existing = getReq.result as SavedScanDocumentRecord | undefined;
      if (!existing) {
        resolve(null);
        return;
      }
      const updated: SavedScanDocumentRecord = {
        ...existing,
        name: trimmed,
        updatedAt: Date.now(),
      };
      store.put(updated);
      tx.oncomplete = () => resolve(updated);
    };
    tx.onerror = () => reject(tx.error || new Error('Could not rename saved scan.'));
  });
}

export async function deleteSavedScanDocument(docId: string): Promise<void> {
  const db = await openScannerDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([DOCS_STORE, PAGE_BLOBS_STORE], 'readwrite');
    const docsStore = tx.objectStore(DOCS_STORE);
    const blobsStore = tx.objectStore(PAGE_BLOBS_STORE);
    const getReq = docsStore.get(docId);

    getReq.onsuccess = () => {
      const existing = getReq.result as SavedScanDocumentRecord | undefined;
      if (existing) {
        for (const p of existing.pages) {
          blobsStore.delete(`${docId}:${p.id}:orig`);
          blobsStore.delete(`${docId}:${p.id}:proc`);
        }
      }
      docsStore.delete(docId);
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not delete saved scan.'));
  });
}
