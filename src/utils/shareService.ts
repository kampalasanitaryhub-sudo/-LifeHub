import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { safeParseApiJson } from './safeApiJson';

export type SharedItemKind =
  | 'graphic'
  | 'wallpaper'
  | 'image'
  | 'palette'
  | 'writing'
  | 'ai'
  | 'document-summary';

export interface ShareDraftRequest {
  sourceKey: string;
  itemKind: SharedItemKind;
  title: string;
  subtitle: string;
  toolId: string;
  previewDataUrl?: string;
  paletteColors?: string[];
  contentText?: string;
}

export interface OwnedShareRecord {
  shareId: string;
  sourceKey: string;
  itemKind: SharedItemKind;
  title: string;
  subtitle: string;
  toolId: string;
  previewDataUrl?: string;
  paletteColors?: string[];
  ownerSecret?: string;
  revoked: boolean;
  createdAt: number;
  revokedAt?: number;
}

export interface PublicSharedItem {
  shareId: string;
  itemKind: SharedItemKind;
  title: string;
  subtitle: string;
  toolId: string;
  previewDataUrl: string;
  paletteColors: string[];
  contentText: string;
  createdAt: number;
}

export type FetchSharedResult =
  | { status: 'ok'; item: PublicSharedItem }
  | { status: 'revoked' }
  | { status: 'not-found' };

const OWNED_SHARES_KEY = 'lifehub_owned_shares_v1';
export const SHARES_CHANGED_EVENT = 'lifehub-shares-changed';
const SHARE_ID_RE = /^[a-zA-Z0-9_-]{12,64}$/;

function generateShareId(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `sh_${hex}`;
}

function readLocalOwnedShares(): OwnedShareRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OWNED_SHARES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is OwnedShareRecord =>
        Boolean(r && typeof r === 'object' && typeof r.shareId === 'string' && SHARE_ID_RE.test(r.shareId))
    );
  } catch {
    return [];
  }
}

function writeLocalOwnedShares(list: OwnedShareRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(OWNED_SHARES_KEY, JSON.stringify(list.slice(0, 120)));
    window.dispatchEvent(new CustomEvent(SHARES_CHANGED_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export async function compressPreviewDataUrl(dataUrl?: string): Promise<string> {
  if (!dataUrl || typeof dataUrl !== 'string') return '';
  const trimmed = dataUrl.trim();
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) return '';
  if (trimmed.length <= 165000) return trimmed;

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return '';
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        resolve(compressed.length <= 175000 ? compressed : canvas.toDataURL('image/jpeg', 0.55));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = trimmed;
  });
}

export function getOwnedSharesSnapshot(): OwnedShareRecord[] {
  return readLocalOwnedShares().sort((a, b) => b.createdAt - a.createdAt);
}

export function findActiveShareForSourceKey(sourceKey: string): OwnedShareRecord | undefined {
  return readLocalOwnedShares().find((s) => s.sourceKey === sourceKey && !s.revoked);
}

export async function syncOwnedSharesFromCloud(): Promise<OwnedShareRecord[]> {
  const local = readLocalOwnedShares();
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return local.sort((a, b) => b.createdAt - a.createdAt);
  }
  try {
    const q = query(collection(db, 'sharedItems'), where('ownerId', '==', currentUser.uid));
    const snap = await getDocs(q);
    const byId = new Map<string, OwnedShareRecord>();
    for (const item of local) {
      byId.set(item.shareId, item);
    }
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const createdAt =
        data.createdAt && typeof data.createdAt.toMillis === 'function'
          ? data.createdAt.toMillis()
          : Date.now();
      const existing = byId.get(docSnap.id);
      byId.set(docSnap.id, {
        shareId: docSnap.id,
        sourceKey: String(data.sourceKey || existing?.sourceKey || ''),
        itemKind: (data.itemKind || existing?.itemKind || 'graphic') as SharedItemKind,
        title: String(data.title || existing?.title || 'Shared Creation'),
        subtitle: String(data.subtitle || existing?.subtitle || ''),
        toolId: String(data.toolId || existing?.toolId || ''),
        previewDataUrl:
          typeof data.previewDataUrl === 'string' && data.previewDataUrl
            ? data.previewDataUrl
            : existing?.previewDataUrl,
        paletteColors: Array.isArray(data.paletteColors)
          ? (data.paletteColors as string[])
          : existing?.paletteColors,
        ownerSecret: existing?.ownerSecret,
        revoked: Boolean(data.revoked),
        createdAt,
        revokedAt: data.revoked ? Date.now() : undefined,
      });
    });
    const merged = Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
    writeLocalOwnedShares(merged);
    return merged;
  } catch {
    return local.sort((a, b) => b.createdAt - a.createdAt);
  }
}

export async function createConfirmedPublicShare(
  draft: ShareDraftRequest,
  explicitPermissionConfirmed: boolean
): Promise<OwnedShareRecord> {
  if (!explicitPermissionConfirmed) {
    throw new Error('Please confirm permission before creating a public share link.');
  }

  const cleanTitle = (draft.title || '').trim().slice(0, 120);
  if (!cleanTitle) {
    throw new Error('Item title is required to create a share link.');
  }

  const shareId = generateShareId();
  const safePreview = await compressPreviewDataUrl(draft.previewDataUrl);
  const safeColors = Array.isArray(draft.paletteColors)
    ? draft.paletteColors.filter((c) => /^#[0-9a-fA-F]{3,8}$/.test(c)).slice(0, 16)
    : [];
  const safeContent = (draft.contentText || '').slice(0, 40000);
  const safeSubtitle = (draft.subtitle || '').trim().slice(0, 160);
  const safeToolId = (draft.toolId || '').trim().slice(0, 64);

  const currentUser = auth.currentUser;
  let idToken: string | null = null;
  if (currentUser) {
    try {
      idToken = await currentUser.getIdToken();
    } catch {
      idToken = null;
    }
  }

  // Step 1: Server-side permission & input validation + token registration
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;

  const resp = await fetch('/api/shares', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      shareId,
      explicitPermissionConfirmed: true,
      sourceKey: draft.sourceKey,
      itemKind: draft.itemKind,
      title: cleanTitle,
      subtitle: safeSubtitle,
      toolId: safeToolId,
      previewDataUrl: safePreview,
      paletteColors: safeColors,
      contentText: safeContent,
    }),
  });

  const parsed = await safeParseApiJson<{
    ok?: boolean;
    shareId?: string;
    ownerSecret?: string;
    error?: string;
  }>(resp, 'Server could not validate share permission.');
  const data = parsed.ok ? parsed.data : {};
  if (!resp.ok || !parsed.ok || !data.ok) {
    throw new Error(
      data.error ||
        (!parsed.ok ? parsed.errorMessage : 'Server could not validate share permission.')
    );
  }

  // Step 2: Persist to Firestore when signed-in verified user so cross-device lookups also work via Firestore
  if (currentUser && currentUser.emailVerified) {
    try {
      await setDoc(doc(db, 'sharedItems', shareId), {
        ownerId: currentUser.uid,
        sourceKey: draft.sourceKey.slice(0, 140),
        itemKind: draft.itemKind,
        title: cleanTitle,
        subtitle: safeSubtitle,
        toolId: safeToolId,
        previewDataUrl: safePreview,
        paletteColors: safeColors,
        contentText: safeContent,
        revoked: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[LifeHub Share] Cloud share persistence skipped or rejected:', err);
    }
  }

  const record: OwnedShareRecord = {
    shareId,
    sourceKey: draft.sourceKey,
    itemKind: draft.itemKind,
    title: cleanTitle,
    subtitle: safeSubtitle,
    toolId: safeToolId,
    previewDataUrl: safePreview || undefined,
    paletteColors: safeColors.length > 0 ? safeColors : undefined,
    ownerSecret: data.ownerSecret,
    revoked: false,
    createdAt: Date.now(),
  };

  const prev = readLocalOwnedShares().filter((r) => r.shareId !== shareId);
  writeLocalOwnedShares([record, ...prev]);
  return record;
}

export async function revokeConfirmedPublicShare(shareId: string): Promise<void> {
  if (!SHARE_ID_RE.test(shareId)) {
    throw new Error('Invalid share identifier.');
  }

  const localList = readLocalOwnedShares();
  const matched = localList.find((item) => item.shareId === shareId);

  const currentUser = auth.currentUser;
  let idToken: string | null = null;
  if (currentUser) {
    try {
      idToken = await currentUser.getIdToken();
    } catch {
      idToken = null;
    }
  }

  // Revoke in Firestore if signed-in owner
  if (currentUser && currentUser.emailVerified) {
    try {
      await updateDoc(doc(db, 'sharedItems', shareId), {
        revoked: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[LifeHub Share] Firestore revoke update error:', err);
    }
  }

  // Revoke on server with proof of ownership
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  if (matched?.ownerSecret) headers['X-Share-Owner-Secret'] = matched.ownerSecret;

  const resp = await fetch(`/api/shares/${encodeURIComponent(shareId)}/revoke`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...(matched?.ownerSecret ? { ownerSecret: matched.ownerSecret } : {}),
    }),
  });

  if (!resp.ok && resp.status !== 404) {
    const parsedErr = await safeParseApiJson<{ error?: string }>(
      resp,
      'Unable to revoke this shared link.'
    );
    const msg = parsedErr.ok ? parsedErr.data.error : parsedErr.errorMessage;
    throw new Error(msg || 'Unable to revoke this shared link.');
  }

  const next = localList.map((item) =>
    item.shareId === shareId ? { ...item, revoked: true, revokedAt: Date.now() } : item
  );
  writeLocalOwnedShares(next);
}

export async function fetchPublicSharedItem(shareId: string): Promise<FetchSharedResult> {
  const cleanId = shareId.trim();
  if (!SHARE_ID_RE.test(cleanId)) {
    return { status: 'not-found' };
  }

  try {
    const resp = await fetch(`/api/shares/${encodeURIComponent(cleanId)}`);
    if (resp.status === 410) {
      return { status: 'revoked' };
    }
    if (resp.ok) {
      const parsed = await safeParseApiJson<{ ok?: boolean; item?: PublicSharedItem }>(resp);
      if (parsed.ok && parsed.data.ok && parsed.data.item) {
        return { status: 'ok', item: parsed.data.item };
      }
    }
  } catch {
    // fallback to Firestore SDK lookup
  }

  try {
    const snap = await getDoc(doc(db, 'sharedItems', cleanId));
    if (!snap.exists()) {
      return { status: 'not-found' };
    }
    const data = snap.data();
    if (data.revoked) {
      return { status: 'revoked' };
    }
    const createdAt =
      data.createdAt && typeof data.createdAt.toMillis === 'function'
        ? data.createdAt.toMillis()
        : Date.now();
    return {
      status: 'ok',
      item: {
        shareId: cleanId,
        itemKind: (data.itemKind || 'graphic') as SharedItemKind,
        title: String(data.title || 'Shared LifeHub Creation'),
        subtitle: String(data.subtitle || ''),
        toolId: String(data.toolId || ''),
        previewDataUrl: String(data.previewDataUrl || ''),
        paletteColors: Array.isArray(data.paletteColors) ? (data.paletteColors as string[]) : [],
        contentText: String(data.contentText || ''),
        createdAt,
      },
    };
  } catch {
    return { status: 'not-found' };
  }
}
