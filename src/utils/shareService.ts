import { db, auth } from '../firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { Prompt, SharedPromptLink, ShareVisibility } from '../types';
import { handleFirestoreError, OperationType } from './firestoreErrors';

const LOCAL_SHARES_KEY = 'promptvault_local_shares';

function loadLocalShares(): SharedPromptLink[] {
  try {
    const raw = localStorage.getItem(LOCAL_SHARES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalShare(share: SharedPromptLink): void {
  try {
    const existing = loadLocalShares();
    const updated = [share, ...existing.filter((s) => s.id !== share.id)].slice(0, 50);
    localStorage.setItem(LOCAL_SHARES_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

function removeLocalShare(shareId: string): void {
  try {
    const existing = loadLocalShares();
    localStorage.setItem(
      LOCAL_SHARES_KEY,
      JSON.stringify(existing.filter((s) => s.id !== shareId))
    );
  } catch {
    // ignore
  }
}

const SHORT_ID_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateShareId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `sh_${Date.now()}_${rand}`;
}

export function generateShortShareId(length = 7): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let slug = '';
  for (let i = 0; i < length; i++) {
    slug += SHORT_ID_ALPHABET[bytes[i] % SHORT_ID_ALPHABET.length];
  }
  return slug;
}

export function buildShareUrl(shareId: string): string {
  const baseUrl =
    typeof window !== 'undefined'
      ? (window.location.origin + window.location.pathname).replace(/\/$/, '')
      : '';
  return `${baseUrl}?share=${shareId}`;
}

export function buildShortShareUrl(shareId: string): string {
  const baseUrl =
    typeof window !== 'undefined'
      ? (window.location.origin + window.location.pathname).replace(/\/$/, '')
      : '';
  return `${baseUrl}/?s=${shareId}`;
}

export function parseShareIdFromInput(rawInput: string): {
  type: 'share' | 'shared' | 'b64' | 'unknown';
  value: string;
} {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return { type: 'unknown', value: '' };

  if (trimmed.includes('?') || trimmed.startsWith('http')) {
    try {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://dummy.local/${trimmed}`);
      const shortParam = url.searchParams.get('s');
      if (shortParam) return { type: 'share', value: shortParam.trim() };
      const s = url.searchParams.get('share');
      if (s) return { type: 'share', value: s.trim() };
      const pub = url.searchParams.get('shared');
      if (pub) return { type: 'shared', value: pub.trim() };
      const b64 = url.searchParams.get('shared_prompt_b64');
      if (b64) return { type: 'b64', value: b64.trim() };
    } catch {
      // fall through
    }
  }

  if (trimmed.startsWith('sh_') || /^[2-9a-zA-Z]{6,10}$/.test(trimmed)) {
    return { type: 'share', value: trimmed };
  }
  return { type: 'shared', value: trimmed };
}

export interface CreateShareParams {
  prompt: Prompt;
  visibility: ShareVisibility;
  recipientEmails?: string[];
  message?: string;
  allowRemix?: boolean;
  existingShareId?: string;
}

export async function createOrUpdatePrivateShare({
  prompt,
  visibility,
  recipientEmails = [],
  message = '',
  allowRemix = true,
  existingShareId,
}: CreateShareParams): Promise<SharedPromptLink> {
  const currentUser = auth.currentUser;
  const shareId = existingShareId && /^[a-zA-Z0-9_\-]+$/.test(existingShareId)
    ? existingShareId.slice(0, 128)
    : generateShareId();

  const now = new Date().toISOString();
  const cleanEmails = Array.from(
    new Set(
      recipientEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    )
  ).slice(0, 20);

  const payload: SharedPromptLink = {
    id: shareId,
    promptId: String(prompt.id || shareId).slice(0, 128),
    ownerId: currentUser?.uid || 'local_owner',
    ownerName: (currentUser?.displayName || currentUser?.email?.split('@')[0] || 'משתמש PromptVault').slice(0, 120),
    visibility,
    ...(visibility === 'private_friends' ? { recipientEmails: cleanEmails } : {}),
    ...(message.trim() ? { message: message.trim().slice(0, 1000) } : {}),
    allowRemix: Boolean(allowRemix),
    title: (prompt.title || 'פרומפט משותף').slice(0, 200),
    ...(prompt.description ? { description: prompt.description.slice(0, 2000) } : {}),
    content: (prompt.content || '').slice(0, 50000),
    platform: (prompt.platform || 'General').slice(0, 80),
    tags: (prompt.tags || []).slice(0, 20).map((t) => String(t)),
    categories: (prompt.categories || []).slice(0, 10).map((c) => String(c)),
    type: prompt.type || 'text',
    variables: (prompt.variables || []).slice(0, 30).map((v) => String(v)),
    createdAt: now,
    updatedAt: now,
  };

  // Persist locally as well for offline / quick lookup
  saveLocalShare(payload);

  if (currentUser) {
    const path = `shared_links/${shareId}`;
    try {
      await setDoc(doc(db, 'shared_links', shareId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  return payload;
}

export async function fetchSharedLinkById(shareId: string): Promise<SharedPromptLink | null> {
  if (!shareId || !/^[a-zA-Z0-9_\-]+$/.test(shareId)) return null;

  const path = `shared_links/${shareId}`;
  try {
    const snap = await getDoc(doc(db, 'shared_links', shareId));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as any) } as SharedPromptLink;
    }
  } catch (error: any) {
    // Check local backup first if permission or offline
    const local = loadLocalShares().find((s) => s.id === shareId);
    if (local) return local;
    if (error?.code === 'permission-denied') {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  return loadLocalShares().find((s) => s.id === shareId) || null;
}

export async function fetchPromptsSharedWithMe(userEmail: string): Promise<SharedPromptLink[]> {
  const cleanEmail = (userEmail || '').trim().toLowerCase();
  if (!cleanEmail || !auth.currentUser) {
    return loadLocalShares().filter(
      (s) => s.visibility === 'private_friends' && (s.recipientEmails || []).includes(cleanEmail)
    );
  }

  const path = 'shared_links';
  try {
    const q = query(
      collection(db, 'shared_links'),
      where('recipientEmails', 'array-contains', cleanEmail),
      limit(40)
    );
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as SharedPromptLink));
    remote.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return remote;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMySharedLinks(ownerId?: string): Promise<SharedPromptLink[]> {
  const uid = ownerId || auth.currentUser?.uid;
  const local = loadLocalShares().filter((s) => !uid || s.ownerId === uid || s.ownerId === 'local_owner');

  if (!uid || !auth.currentUser) {
    return local;
  }

  const path = 'shared_links';
  try {
    const q = query(
      collection(db, 'shared_links'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as SharedPromptLink));
    const map = new Map<string, SharedPromptLink>();
    local.forEach((s) => map.set(s.id, s));
    remote.forEach((s) => map.set(s.id, s));
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function revokeSharedLink(shareId: string): Promise<void> {
  removeLocalShare(shareId);
  if (auth.currentUser) {
    const path = `shared_links/${shareId}`;
    try {
      await deleteDoc(doc(db, 'shared_links', shareId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

/**
 * Creates or refreshes a compact short public link (`/?s=<7-char-slug>`) for a prompt.
 * Reuses an existing short unlisted share for the same prompt if already cached locally.
 */
export async function createQuickShortShareLink(
  prompt: Prompt
): Promise<{ share: SharedPromptLink; shortUrl: string }> {
  const existingShort = loadLocalShares().find(
    (s) =>
      s.promptId === prompt.id &&
      s.visibility === 'unlisted' &&
      s.id.length <= 12 &&
      !s.id.startsWith('sh_')
  );

  const shortId = existingShort?.id || generateShortShareId(7);
  const share = await createOrUpdatePrivateShare({
    prompt,
    visibility: 'unlisted',
    allowRemix: true,
    existingShareId: shortId,
  });

  return {
    share,
    shortUrl: buildShortShareUrl(share.id),
  };
}
