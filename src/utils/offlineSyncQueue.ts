import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, sanitizePromptForFirestore } from '../firebase';
import { Prompt, Folder, Category, TagRecord } from '../types';

export type QueueEntityType = 'prompt' | 'folder' | 'category' | 'tag' | 'settings';
export type QueueOperation = 'upsert' | 'patch' | 'delete';

export interface QueuedMutation {
  id: string;
  userId: string;
  entityType: QueueEntityType;
  entityId: string;
  operation: QueueOperation;
  payload?: Record<string, any>;
  enqueuedAt: string;
  attempts: number;
  lastError?: string;
}

export interface FlushQueueResult {
  syncedCount: number;
  remainingCount: number;
  failedCount: number;
  skippedOffline: boolean;
}

const QUEUE_STORAGE_KEY = 'promptvault_offline_sync_queue_v1';
const MAX_QUEUE_SIZE = 500;

type QueueListener = (queue: QueuedMutation[]) => void;
const listeners = new Set<QueueListener>();
let isFlushing = false;

function readQueueFromStorage(): QueuedMutation[] {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueueToStorage(queue: QueuedMutation[]): void {
  try {
    const bounded = queue.slice(-MAX_QUEUE_SIZE);
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(bounded));
  } catch (err) {
    console.error('[OfflineQueue] Failed to persist queue:', err);
  }
  notifyListeners(queue);
}

function notifyListeners(queue: QueuedMutation[]): void {
  listeners.forEach((listener) => {
    try {
      listener(queue);
    } catch (err) {
      console.error('[OfflineQueue] Listener error:', err);
    }
  });
}

export function subscribeOfflineQueue(listener: QueueListener): () => void {
  listeners.add(listener);
  listener(readQueueFromStorage());
  return () => {
    listeners.delete(listener);
  };
}

export function getOfflineQueue(userId?: string): QueuedMutation[] {
  const all = readQueueFromStorage();
  return userId ? all.filter((item) => item.userId === userId) : all;
}

export function getPendingQueueCount(userId?: string): number {
  return getOfflineQueue(userId).length;
}

export function isOfflineOrTransientError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const code = String((error as any)?.code || '').toLowerCase();
  const msg = String((error as any)?.message || error || '').toLowerCase();
  return (
    code.includes('unavailable') ||
    code.includes('deadline-exceeded') ||
    code.includes('network-request-failed') ||
    code.includes('failed-precondition') ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('client is offline')
  );
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Adds a mutation to the persistent offline queue, coalescing redundant
 * operations targeting the exact same (userId, entityType, entityId).
 */
export function enqueueOfflineMutation(input: {
  userId: string;
  entityType: QueueEntityType;
  entityId: string;
  operation: QueueOperation;
  payload?: Record<string, any>;
}): QueuedMutation {
  const queue = readQueueFromStorage();
  const existingIdx = queue.findIndex(
    (item) =>
      item.userId === input.userId &&
      item.entityType === input.entityType &&
      item.entityId === input.entityId
  );

  const now = new Date().toISOString();
  const cleanPayload = input.payload ? stripUndefined(input.payload) : undefined;

  if (existingIdx !== -1) {
    const existing = queue[existingIdx];

    if (input.operation === 'delete') {
      const replacement: QueuedMutation = {
        ...existing,
        operation: 'delete',
        payload: undefined,
        enqueuedAt: now,
        lastError: undefined,
      };
      queue[existingIdx] = replacement;
      writeQueueToStorage(queue);
      return replacement;
    }

    if (input.operation === 'upsert') {
      const replacement: QueuedMutation = {
        ...existing,
        operation: 'upsert',
        payload: cleanPayload,
        enqueuedAt: now,
        lastError: undefined,
      };
      queue[existingIdx] = replacement;
      writeQueueToStorage(queue);
      return replacement;
    }

    // input.operation === 'patch'
    if (existing.operation === 'upsert' || existing.operation === 'patch') {
      const merged: QueuedMutation = {
        ...existing,
        payload: { ...(existing.payload || {}), ...(cleanPayload || {}) },
        enqueuedAt: now,
        lastError: undefined,
      };
      queue[existingIdx] = merged;
      writeQueueToStorage(queue);
      return merged;
    }
  }

  const entry: QueuedMutation = {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    userId: input.userId,
    entityType: input.entityType,
    entityId: input.entityId,
    operation: input.operation,
    payload: cleanPayload,
    enqueuedAt: now,
    attempts: 0,
  };

  queue.push(entry);
  writeQueueToStorage(queue);
  return entry;
}

export function clearOfflineQueue(userId?: string): void {
  if (!userId) {
    writeQueueToStorage([]);
    return;
  }
  const remaining = readQueueFromStorage().filter((item) => item.userId !== userId);
  writeQueueToStorage(remaining);
}

async function applySingleMutationToFirebase(item: QueuedMutation): Promise<void> {
  const { userId, entityType, entityId, operation, payload } = item;

  if (entityType === 'prompt') {
    const ref = doc(db, 'users', userId, 'prompts', entityId);
    if (operation === 'delete') {
      await deleteDoc(ref);
      return;
    }
    if (operation === 'upsert' && payload) {
      const sanitized = sanitizePromptForFirestore(payload as Prompt);
      await setDoc(ref, sanitized);
      return;
    }
    if (operation === 'patch' && payload) {
      try {
        await updateDoc(ref, payload);
      } catch (err: any) {
        if (String(err?.code || '').includes('not-found')) {
          return;
        }
        throw err;
      }
      return;
    }
  }

  if (entityType === 'folder') {
    const ref = doc(db, 'users', userId, 'folders', entityId);
    if (operation === 'delete') {
      await deleteDoc(ref);
      return;
    }
    if (payload) {
      const cleanFolder: Record<string, any> = {
        id: String(payload.id || entityId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
        name: String(payload.name || 'תיקייה').trim().slice(0, 100) || 'תיקייה',
        updatedAt: String(payload.updatedAt || new Date().toISOString()).slice(0, 64),
      };
      if (payload.color) cleanFolder.color = String(payload.color).slice(0, 32);
      if (payload.icon) cleanFolder.icon = String(payload.icon).slice(0, 64);
      if (Array.isArray(payload.sharedWith)) {
        cleanFolder.sharedWith = payload.sharedWith.map(String).slice(0, 50);
      }
      if (payload.createdAt) cleanFolder.createdAt = String(payload.createdAt).slice(0, 64);
      await setDoc(ref, cleanFolder, { merge: operation === 'patch' });
      return;
    }
  }

  if (entityType === 'category') {
    const ref = doc(db, 'users', userId, 'categories', entityId);
    if (operation === 'delete') {
      await deleteDoc(ref);
      return;
    }
    if (payload) {
      const cleanCategory: Record<string, any> = {
        id: String(payload.id || entityId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
        name: String(payload.name || 'קטגוריה').trim().slice(0, 80) || 'קטגוריה',
        color: String(payload.color || '#6366f1').trim().slice(0, 32) || '#6366f1',
        updatedAt: String(payload.updatedAt || new Date().toISOString()).slice(0, 64),
      };
      if (payload.icon) cleanCategory.icon = String(payload.icon).slice(0, 64);
      if (payload.description) cleanCategory.description = String(payload.description).slice(0, 300);
      if (payload.createdAt) cleanCategory.createdAt = String(payload.createdAt).slice(0, 64);
      await setDoc(ref, cleanCategory, { merge: operation === 'patch' });
      return;
    }
  }

  if (entityType === 'tag') {
    const ref = doc(db, 'users', userId, 'tags', entityId);
    if (operation === 'delete') {
      await deleteDoc(ref);
      return;
    }
    if (payload) {
      const cleanTag: Record<string, any> = {
        id: String(payload.id || entityId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
        name: String(payload.name || 'תגית').trim().replace(/^#+/, '').slice(0, 60) || 'תגית',
        updatedAt: String(payload.updatedAt || new Date().toISOString()).slice(0, 64),
      };
      if (payload.color) cleanTag.color = String(payload.color).slice(0, 32);
      if (typeof payload.usageCount === 'number' && payload.usageCount >= 0) {
        cleanTag.usageCount = Math.floor(payload.usageCount);
      }
      if (payload.createdAt) cleanTag.createdAt = String(payload.createdAt).slice(0, 64);
      await setDoc(ref, cleanTag, { merge: operation === 'patch' });
      return;
    }
  }

  if (entityType === 'settings') {
    const ref = doc(db, 'users', userId, 'settings', entityId);
    if (operation === 'delete') {
      await deleteDoc(ref);
      return;
    }
    if (payload) {
      await setDoc(ref, payload, { merge: true });
    }
  }
}

/**
 * Executes a Firebase mutation immediately when online, or persists it into
 * the offline sync queue if currently offline or if a transient network error occurs.
 */
export async function executeOrQueueMutation(input: {
  userId: string;
  entityType: QueueEntityType;
  entityId: string;
  operation: QueueOperation;
  payload?: Record<string, any>;
}): Promise<{ queued: boolean }> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  const cleanPayload = input.payload ? stripUndefined(input.payload) : undefined;

  if (!isOnline) {
    enqueueOfflineMutation({ ...input, payload: cleanPayload });
    return { queued: true };
  }

  const transientEntry: QueuedMutation = {
    id: 'direct',
    userId: input.userId,
    entityType: input.entityType,
    entityId: input.entityId,
    operation: input.operation,
    payload: cleanPayload,
    enqueuedAt: new Date().toISOString(),
    attempts: 0,
  };

  try {
    await applySingleMutationToFirebase(transientEntry);
    // Remove any stale queued item for this same entity if direct write succeeded
    const current = readQueueFromStorage();
    const filtered = current.filter(
      (q) =>
        !(
          q.userId === input.userId &&
          q.entityType === input.entityType &&
          q.entityId === input.entityId
        )
    );
    if (filtered.length !== current.length) {
      writeQueueToStorage(filtered);
    }
    return { queued: false };
  } catch (err) {
    if (isOfflineOrTransientError(err)) {
      enqueueOfflineMutation({ ...input, payload: cleanPayload });
      return { queued: true };
    }
    throw err;
  }
}

/**
 * Flushes all queued offline mutations for the signed-in user to Firebase in FIFO order.
 */
export async function flushOfflineQueue(userId: string): Promise<FlushQueueResult> {
  if (!userId) {
    return { syncedCount: 0, remainingCount: 0, failedCount: 0, skippedOffline: false };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      syncedCount: 0,
      remainingCount: getPendingQueueCount(userId),
      failedCount: 0,
      skippedOffline: true,
    };
  }

  if (isFlushing) {
    return {
      syncedCount: 0,
      remainingCount: getPendingQueueCount(userId),
      failedCount: 0,
      skippedOffline: false,
    };
  }

  isFlushing = true;
  let syncedCount = 0;
  let failedCount = 0;

  try {
    let queue = readQueueFromStorage();
    const userItems = queue.filter((item) => item.userId === userId);

    for (const item of userItems) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        break;
      }

      try {
        await applySingleMutationToFirebase(item);
        syncedCount++;
        queue = queue.filter((q) => q.id !== item.id);
        writeQueueToStorage(queue);
      } catch (err: any) {
        if (isOfflineOrTransientError(err)) {
          queue = queue.map((q) =>
            q.id === item.id
              ? { ...q, attempts: q.attempts + 1, lastError: String(err?.message || 'Offline') }
              : q
          );
          writeQueueToStorage(queue);
          break;
        }
        // Non-transient error (e.g. validation/permission) — keep up to 3 attempts, then drop to avoid poison pill
        failedCount++;
        const nextAttempts = item.attempts + 1;
        if (nextAttempts >= 3) {
          console.error('[OfflineQueue] Dropping non-recoverable mutation after 3 attempts:', item, err);
          queue = queue.filter((q) => q.id !== item.id);
        } else {
          queue = queue.map((q) =>
            q.id === item.id
              ? { ...q, attempts: nextAttempts, lastError: String(err?.message || 'Sync error') }
              : q
          );
        }
        writeQueueToStorage(queue);
      }
    }

    const remainingCount = queue.filter((item) => item.userId === userId).length;
    return { syncedCount, remainingCount, failedCount, skippedOffline: false };
  } finally {
    isFlushing = false;
  }
}

/**
 * Overlays locally queued prompt mutations on top of incoming Firestore snapshot data
 * so unsynced offline changes are never overwritten by stale server snapshots.
 */
export function applyPendingQueueToPrompts(serverPrompts: Prompt[], userId: string): Prompt[] {
  const pending = getOfflineQueue(userId).filter((item) => item.entityType === 'prompt');
  if (pending.length === 0) return serverPrompts;

  const map = new Map<string, Prompt>();
  serverPrompts.forEach((p) => map.set(p.id, p));

  for (const item of pending) {
    if (item.operation === 'delete') {
      map.delete(item.entityId);
    } else if (item.operation === 'upsert' && item.payload) {
      map.set(item.entityId, item.payload as Prompt);
    } else if (item.operation === 'patch' && item.payload) {
      const prev = map.get(item.entityId);
      if (prev) {
        map.set(item.entityId, { ...prev, ...item.payload } as Prompt);
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Overlays locally queued folder mutations on top of incoming Firestore snapshot data.
 */
export function applyPendingQueueToFolders(serverFolders: Folder[], userId: string): Folder[] {
  const pending = getOfflineQueue(userId).filter((item) => item.entityType === 'folder');
  if (pending.length === 0) return serverFolders;

  const map = new Map<string, Folder>();
  serverFolders.forEach((f) => map.set(f.id, f));

  for (const item of pending) {
    if (item.operation === 'delete') {
      map.delete(item.entityId);
    } else if (item.payload) {
      const prev = map.get(item.entityId);
      map.set(item.entityId, { ...(prev || {}), ...item.payload } as Folder);
    }
  }

  return Array.from(map.values());
}

/**
 * Overlays locally queued category mutations on top of incoming Firestore snapshot data.
 */
export function applyPendingQueueToCategories(serverCategories: Category[], userId: string): Category[] {
  const pending = getOfflineQueue(userId).filter((item) => item.entityType === 'category');
  if (pending.length === 0) return serverCategories;

  const map = new Map<string, Category>();
  serverCategories.forEach((c) => map.set(c.id, c));

  for (const item of pending) {
    if (item.operation === 'delete') {
      map.delete(item.entityId);
    } else if (item.payload) {
      const prev = map.get(item.entityId);
      map.set(item.entityId, { ...(prev || {}), ...item.payload } as Category);
    }
  }

  return Array.from(map.values());
}

/**
 * Overlays locally queued tag mutations on top of incoming Firestore snapshot data.
 */
export function applyPendingQueueToTags(serverTags: TagRecord[], userId: string): TagRecord[] {
  const pending = getOfflineQueue(userId).filter((item) => item.entityType === 'tag');
  if (pending.length === 0) return serverTags;

  const map = new Map<string, TagRecord>();
  serverTags.forEach((t) => map.set(t.id, t));

  for (const item of pending) {
    if (item.operation === 'delete') {
      map.delete(item.entityId);
    } else if (item.payload) {
      const prev = map.get(item.entityId);
      map.set(item.entityId, { ...(prev || {}), ...item.payload } as TagRecord);
    }
  }

  return Array.from(map.values());
}
