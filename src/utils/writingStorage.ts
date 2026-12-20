import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { WritingDocument, WritingToolId, WritingVocabProgress } from '../types/writing';

const DB_NAME = 'lifehub_writing_db';
const STORE_NAME = 'documents';
const DB_VERSION = 1;
const VOCAB_STORAGE_KEY = 'lifehub_writing_vocab_v1';
const PENDING_DOC_KEY = 'lifehub_pending_writing_doc_launch';

export const DEFAULT_WRITING_FOLDERS = [
  'General',
  'Essays & Articles',
  'Emails & Letters',
  'Stories & Creative',
  'Social & Captions',
  'Career & Applications',
];

export interface PendingWritingLaunch {
  toolId: WritingToolId | 'shared-workspace';
  documentId?: string;
  content?: string;
  title?: string;
}

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof indexedDB !== 'undefined';
}

function openWritingDb(): Promise<IDBDatabase> {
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
    req.onerror = () => reject(req.error || new Error('Failed to open writing IndexedDB'));
  });
}

export async function listLocalWritingDocuments(): Promise<WritingDocument[]> {
  if (!isBrowser()) return [];
  try {
    const db = await openWritingDb();
    return await new Promise<WritingDocument[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? (req.result as WritingDocument[]) : [];
        items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function putLocalWritingDocument(doc: WritingDocument): Promise<WritingDocument> {
  if (!isBrowser()) return doc;
  try {
    const db = await openWritingDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage quota issues cleanly
  }
  return doc;
}

export async function removeLocalWritingDocument(docId: string): Promise<void> {
  if (!isBrowser()) return;
  try {
    const db = await openWritingDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function defaultWritingVocabProgress(): WritingVocabProgress {
  return {
    favoriteWords: [],
    masteredWords: [],
    savedCaptions: [],
    quizCorrect: 0,
    quizTotal: 0,
    dailyChallengeDate: getTodayIsoDate(),
    dailyChallengeCompleted: false,
    updatedAt: Date.now(),
  };
}

export function normalizeVocabProgress(raw: Partial<WritingVocabProgress> | null | undefined): WritingVocabProgress {
  const today = getTodayIsoDate();
  const base = defaultWritingVocabProgress();
  if (!raw || typeof raw !== 'object') return base;

  const dateVal =
    typeof raw.dailyChallengeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dailyChallengeDate)
      ? raw.dailyChallengeDate
      : today;

  return {
    favoriteWords: Array.isArray(raw.favoriteWords)
      ? raw.favoriteWords.filter((x): x is string => typeof x === 'string' && x.length > 0).map((x) => x.slice(0, 64)).slice(0, 150)
      : [],
    masteredWords: Array.isArray(raw.masteredWords)
      ? raw.masteredWords.filter((x): x is string => typeof x === 'string' && x.length > 0).map((x) => x.slice(0, 64)).slice(0, 150)
      : [],
    savedCaptions: Array.isArray(raw.savedCaptions)
      ? raw.savedCaptions.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim().slice(0, 400)).slice(0, 50)
      : [],
    quizCorrect: Math.min(100000, Math.max(0, Math.round(Number(raw.quizCorrect || 0)))),
    quizTotal: Math.min(100000, Math.max(0, Math.round(Number(raw.quizTotal || 0)))),
    dailyChallengeDate: dateVal,
    dailyChallengeCompleted: dateVal === today ? Boolean(raw.dailyChallengeCompleted) : false,
    updatedAt: Number(raw.updatedAt || Date.now()),
  };
}

export function readLocalVocabProgress(): WritingVocabProgress {
  if (typeof localStorage === 'undefined') return defaultWritingVocabProgress();
  try {
    const raw = localStorage.getItem(VOCAB_STORAGE_KEY);
    if (!raw) return defaultWritingVocabProgress();
    return normalizeVocabProgress(JSON.parse(raw) as Partial<WritingVocabProgress>);
  } catch {
    return defaultWritingVocabProgress();
  }
}

export function writeLocalVocabProgress(progress: WritingVocabProgress): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(VOCAB_STORAGE_KEY, JSON.stringify(normalizeVocabProgress(progress)));
  } catch {
    // ignore quota issues
  }
}

// Strict Firestore payload sanitizers enforcing firebase-blueprint.json & firestore.rules bounds
export function buildFirestoreWritingDocPayload(doc: WritingDocument): {
  title: string;
  folder: string;
  toolId: string;
  content: string;
  wordCount: number;
  charCount: number;
  favorite: boolean;
} {
  const safeContent = String(doc.content ?? '').slice(0, 250000);
  const words = safeContent.trim() ? safeContent.trim().split(/\s+/).length : 0;
  return {
    title: (doc.title.trim() || 'Untitled Draft').slice(0, 120),
    folder: (doc.folder.trim() || 'General').slice(0, 50),
    toolId: (doc.toolId || 'shared-workspace').slice(0, 64),
    content: safeContent,
    wordCount: Math.min(1000000, Math.max(0, Math.round(doc.wordCount ?? words))),
    charCount: Math.min(5000000, Math.max(0, Math.round(doc.charCount ?? safeContent.length))),
    favorite: Boolean(doc.favorite),
  };
}

export function buildFirestoreVocabStatePayload(progress: WritingVocabProgress): {
  favoriteWords: string[];
  masteredWords: string[];
  savedCaptions: string[];
  quizCorrect: number;
  quizTotal: number;
  dailyChallengeDate: string;
  dailyChallengeCompleted: boolean;
} {
  const norm = normalizeVocabProgress(progress);
  return {
    favoriteWords: norm.favoriteWords,
    masteredWords: norm.masteredWords,
    savedCaptions: norm.savedCaptions,
    quizCorrect: norm.quizCorrect,
    quizTotal: norm.quizTotal,
    dailyChallengeDate: norm.dailyChallengeDate,
    dailyChallengeCompleted: norm.dailyChallengeCompleted,
  };
}

export function setPendingWritingLaunch(launch: PendingWritingLaunch): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(PENDING_DOC_KEY, JSON.stringify(launch));
  } catch {
    // ignore
  }
}

export function consumePendingWritingLaunch(toolId: string): PendingWritingLaunch | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(PENDING_DOC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingWritingLaunch;
    if (parsed.toolId === toolId) {
      sessionStorage.removeItem(PENDING_DOC_KEY);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function downloadTextFile(text: string, filename: string, mimeType = 'text/plain;charset=utf-8'): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

// Sanitize characters to WinAnsi-safe ASCII equivalents so Helvetica PDF generation never throws on Unicode punctuation
function toWinAnsiSafe(line: string): string {
  return line
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export async function generatePdfBytesFromText(
  title: string,
  bodyText: string,
  subtitle?: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 54;
  const maxWidth = pageWidth - margin * 2;
  const lineHeight = 17;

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
    cursorY -= 22;
  }

  const rawLines = bodyText.split(/\r?\n/);

  const ensureSpace = () => {
    if (cursorY < margin + 18) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - margin;
    }
  };

  for (const raw of rawLines) {
    const cleanLine = toWinAnsiSafe(raw);
    if (!cleanLine.trim()) {
      cursorY -= lineHeight * 0.7;
      ensureSpace();
      continue;
    }

    const words = cleanLine.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (regular.widthOfTextAtSize(candidate, 11) > maxWidth && current) {
        ensureSpace();
        page.drawText(current, {
          x: margin,
          y: cursorY,
          size: 11,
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
        size: 11,
        font: regular,
        color: rgb(0.1, 0.14, 0.2),
      });
      cursorY -= lineHeight;
    }
  }

  return pdfDoc.save();
}

export async function downloadWritingPdf(
  title: string,
  bodyText: string,
  filename: string,
  subtitle?: string
): Promise<void> {
  if (typeof document === 'undefined') return;
  const bytes = await generatePdfBytesFromText(title, bodyText, subtitle);
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
