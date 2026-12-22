import {
  collection,
  getDocs,
  limit,
  query,
  where,
  orderBy,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { db, sanitizePromptForFirestore } from '../firebase';
import { Prompt, Folder, Category, TagRecord } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import { executeOrQueueMutation } from '../utils/offlineSyncQueue';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

/**
 * Normalizes any identifier into a Firestore rule-compliant document ID (^[a-zA-Z0-9_\-]+$, 1..128).
 */
export function sanitizeDocId(rawId: string, prefix = 'doc'): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 128);
  if (cleaned && SAFE_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${prefix}_${hashString(String(rawId || Date.now()))}`.slice(0, 128);
}

/**
 * Deterministic ASCII document ID generator for Hebrew or English tag labels.
 */
export function slugifyTagId(tagName: string): string {
  const normalized = String(tagName || '').trim().toLowerCase();
  const asciiPart = normalized
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const hash = hashString(normalized);
  return asciiPart ? `tag_${asciiPart}_${hash}` : `tag_${hash}`;
}

function hashString(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Sanitizes a Folder document to strictly match `isValidFolder` in firestore.rules
 * and `Folder` in firebase-blueprint.json.
 */
export function sanitizeFolderForFirestore(folder: Partial<Folder>, fallbackId?: string): Folder {
  const now = new Date().toISOString();
  const id = sanitizeDocId(folder.id || fallbackId || `folder_${Date.now()}`, 'folder');
  const name = String(folder.name || 'תיקייה').trim().slice(0, 100) || 'תיקייה';

  const result: Folder = {
    id,
    name,
  };
  if (folder.color) result.color = String(folder.color).slice(0, 32);
  if (folder.icon) result.icon = String(folder.icon).slice(0, 64);
  if (Array.isArray(folder.sharedWith)) {
    result.sharedWith = folder.sharedWith
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .slice(0, 50);
  }
  if (folder.createdAt) result.createdAt = String(folder.createdAt).slice(0, 64);
  result.updatedAt = String(folder.updatedAt || now).slice(0, 64);

  return result;
}

/**
 * Sanitizes a Category document to strictly match `isValidCategory` in firestore.rules
 * and `Category` in firebase-blueprint.json.
 */
export function sanitizeCategoryForFirestore(
  category: Partial<Category>,
  fallbackId?: string
): Category {
  const now = new Date().toISOString();
  const id = sanitizeDocId(category.id || fallbackId || `cat_${Date.now()}`, 'cat');
  const name = String(category.name || 'קטגוריה').trim().slice(0, 80) || 'קטגוריה';
  const color = String(category.color || '#6366f1').trim().slice(0, 32) || '#6366f1';

  const result: Category = {
    id,
    name,
    color,
  };
  if (category.icon) result.icon = String(category.icon).slice(0, 64);
  if (category.description) result.description = String(category.description).slice(0, 300);
  if (category.createdAt) result.createdAt = String(category.createdAt).slice(0, 64);
  result.updatedAt = String(category.updatedAt || now).slice(0, 64);

  return result;
}

/**
 * Sanitizes a TagRecord document to strictly match `isValidTag` in firestore.rules
 * and `Tag` in firebase-blueprint.json.
 */
export function sanitizeTagForFirestore(tag: Partial<TagRecord>, fallbackId?: string): TagRecord {
  const now = new Date().toISOString();
  const name = String(tag.name || '').trim().replace(/^#+/, '').slice(0, 60) || 'תגית';
  const id = sanitizeDocId(tag.id || fallbackId || slugifyTagId(name), 'tag');

  const result: TagRecord = {
    id,
    name,
  };
  if (tag.color) result.color = String(tag.color).slice(0, 32);
  if (typeof tag.usageCount === 'number' && Number.isFinite(tag.usageCount) && tag.usageCount >= 0) {
    result.usageCount = Math.floor(tag.usageCount);
  }
  if (tag.createdAt) result.createdAt = String(tag.createdAt).slice(0, 64);
  result.updatedAt = String(tag.updatedAt || now).slice(0, 64);

  return result;
}

/**
 * Derives normalized TagRecord entities (with live usage counts) from prompts + existing tag records.
 */
export function buildTagRecordsFromPrompts(
  prompts: Prompt[],
  existing: TagRecord[] = []
): TagRecord[] {
  const counts = new Map<string, number>();
  for (const prompt of prompts) {
    for (const rawTag of prompt.tags || []) {
      const clean = String(rawTag || '').trim().replace(/^#+/, '').slice(0, 60);
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }
  }

  const byId = new Map<string, TagRecord>();
  for (const rec of existing) {
    const clean = sanitizeTagForFirestore(rec);
    byId.set(clean.id, { ...clean, usageCount: counts.get(clean.name) ?? 0 });
  }

  const now = new Date().toISOString();
  for (const [name, usageCount] of counts.entries()) {
    const id = slugifyTagId(name);
    const prev = byId.get(id);
    byId.set(
      id,
      sanitizeTagForFirestore({
        id,
        name,
        color: prev?.color,
        usageCount,
        createdAt: prev?.createdAt || now,
        updatedAt: now,
      })
    );
  }

  return Array.from(byId.values()).sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0));
}

// ============================================================================
// Typed Firestore Vault CRUD & Query Operations (Prompts, Folders, Categories, Tags)
// ============================================================================

export async function upsertUserPrompt(userId: string, prompt: Prompt): Promise<{ queued: boolean; data: Prompt }> {
  const sanitized = sanitizePromptForFirestore(prompt);
  const path = `users/${userId}/prompts/${sanitized.id}`;
  try {
    const res = await executeOrQueueMutation({
      userId,
      entityType: 'prompt',
      entityId: sanitized.id,
      operation: 'upsert',
      payload: sanitized,
    });
    return { queued: res.queued, data: sanitized };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserPrompt(userId: string, promptId: string): Promise<{ queued: boolean }> {
  const safeId = sanitizeDocId(promptId, 'p');
  const path = `users/${userId}/prompts/${safeId}`;
  try {
    return await executeOrQueueMutation({
      userId,
      entityType: 'prompt',
      entityId: safeId,
      operation: 'delete',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertUserFolder(userId: string, folder: Folder): Promise<{ queued: boolean; data: Folder }> {
  const sanitized = sanitizeFolderForFirestore(folder);
  const path = `users/${userId}/folders/${sanitized.id}`;
  try {
    const res = await executeOrQueueMutation({
      userId,
      entityType: 'folder',
      entityId: sanitized.id,
      operation: 'upsert',
      payload: sanitized,
    });
    return { queued: res.queued, data: sanitized };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserFolder(userId: string, folderId: string): Promise<{ queued: boolean }> {
  const safeId = sanitizeDocId(folderId, 'folder');
  const path = `users/${userId}/folders/${safeId}`;
  try {
    return await executeOrQueueMutation({
      userId,
      entityType: 'folder',
      entityId: safeId,
      operation: 'delete',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertUserCategory(
  userId: string,
  category: Category
): Promise<{ queued: boolean; data: Category }> {
  const sanitized = sanitizeCategoryForFirestore(category);
  const path = `users/${userId}/categories/${sanitized.id}`;
  try {
    const res = await executeOrQueueMutation({
      userId,
      entityType: 'category',
      entityId: sanitized.id,
      operation: 'upsert',
      payload: sanitized,
    });
    return { queued: res.queued, data: sanitized };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserCategory(userId: string, categoryId: string): Promise<{ queued: boolean }> {
  const safeId = sanitizeDocId(categoryId, 'cat');
  const path = `users/${userId}/categories/${safeId}`;
  try {
    return await executeOrQueueMutation({
      userId,
      entityType: 'category',
      entityId: safeId,
      operation: 'delete',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertUserTag(
  userId: string,
  tag: Partial<TagRecord> & { name: string }
): Promise<{ queued: boolean; data: TagRecord }> {
  const sanitized = sanitizeTagForFirestore(tag);
  const path = `users/${userId}/tags/${sanitized.id}`;
  try {
    const res = await executeOrQueueMutation({
      userId,
      entityType: 'tag',
      entityId: sanitized.id,
      operation: 'upsert',
      payload: sanitized,
    });
    return { queued: res.queued, data: sanitized };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserTag(userId: string, tagId: string): Promise<{ queued: boolean }> {
  const safeId = sanitizeDocId(tagId, 'tag');
  const path = `users/${userId}/tags/${safeId}`;
  try {
    return await executeOrQueueMutation({
      userId,
      entityType: 'tag',
      entityId: safeId,
      operation: 'delete',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Bounded query helper for fetching prompts filtered by folder, category, or tag.
 */
export async function queryUserPrompts(
  userId: string,
  filters?: { folderId?: string; categoryId?: string; tagName?: string; maxResults?: number }
): Promise<Prompt[]> {
  const path = `users/${userId}/prompts`;
  try {
    const constraints: any[] = [];
    if (filters?.folderId && filters.folderId !== 'all') {
      constraints.push(where('folder', '==', filters.folderId));
    }
    if (filters?.categoryId) {
      constraints.push(where('categories', 'array-contains', filters.categoryId));
    } else if (filters?.tagName) {
      constraints.push(where('tags', 'array-contains', filters.tagName));
    }
    constraints.push(orderBy('updatedAt', 'desc'));
    constraints.push(limit(Math.min(500, Math.max(1, filters?.maxResults || 200))));

    const snap = await getDocs(query(collection(db, 'users', userId, 'prompts'), ...constraints));
    return snap.docs.map((d) => d.data() as Prompt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Real-time subscription helpers for user categories and tags subcollections.
 */
export function subscribeUserCategories(
  userId: string,
  onData: (categories: Category[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${userId}/categories`;
  const q = query(collection(db, 'users', userId, 'categories'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => sanitizeCategoryForFirestore(d.data() as Category, d.id)));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserTags(
  userId: string,
  onData: (tags: TagRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${userId}/tags`;
  const q = query(collection(db, 'users', userId, 'tags'), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => sanitizeTagForFirestore(d.data() as TagRecord, d.id)));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
