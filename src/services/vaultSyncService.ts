import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  Unsubscribe,
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { Prompt, Folder } from "../types";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface SessionSyncSnapshot {
  sessionId: string;
  fromCache: boolean;
  hasPendingWrites: boolean;
  lastSyncedAt: string;
  connectedTabs: number;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const MAX_TITLE_LENGTH = 200;
const MAX_CONTENT_LENGTH = 50000;
const MAX_FOLDER_NAME_LENGTH = 100;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Sanitizes and clamps a Prompt payload to match firebase-blueprint.json & firestore.rules
 * volumetric constraints before writing to Firestore.
 */
export function sanitizePromptForFirestore(prompt: Prompt): Prompt {
  const safeId =
    prompt.id && VALID_ID_REGEX.test(prompt.id)
      ? prompt.id.slice(0, 128)
      : `prompt_${Date.now()}`;

  return {
    ...prompt,
    id: safeId,
    title: (prompt.title || "Untitled Prompt").trim().slice(0, MAX_TITLE_LENGTH),
    content: (prompt.content || "").slice(0, MAX_CONTENT_LENGTH),
    tags: Array.isArray(prompt.tags)
      ? prompt.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 30)
      : [],
    categories: Array.isArray(prompt.categories)
      ? prompt.categories.map((c) => String(c).trim()).filter(Boolean).slice(0, 15)
      : [],
    updatedAt: prompt.updatedAt || new Date().toISOString(),
    createdAt: prompt.createdAt || new Date().toISOString(),
  };
}

export function sanitizeFolderForFirestore(folder: Folder): Folder {
  const safeId =
    folder.id && VALID_ID_REGEX.test(folder.id)
      ? folder.id.slice(0, 128)
      : `folder_${Date.now()}`;

  return {
    ...folder,
    id: safeId,
    name: (folder.name || "New Folder").trim().slice(0, MAX_FOLDER_NAME_LENGTH),
  };
}

/**
 * Persists a user's prompt to Firestore under /users/{uid}/prompts/{promptId}
 * with blueprint validation and structured error reporting.
 */
export async function syncPromptToCloud(userId: string, prompt: Prompt): Promise<Prompt> {
  const sanitized = sanitizePromptForFirestore(prompt);
  const path = `users/${userId}/prompts/${sanitized.id}`;
  try {
    await setDoc(doc(db, "users", userId, "prompts", sanitized.id), sanitized, { merge: true });
    broadcastSessionEvent({ type: "PROMPT_UPDATED", promptId: sanitized.id, timestamp: Date.now() });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePromptFromCloud(userId: string, promptId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(promptId)) return;
  const path = `users/${userId}/prompts/${promptId}`;
  try {
    await deleteDoc(doc(db, "users", userId, "prompts", promptId));
    broadcastSessionEvent({ type: "PROMPT_DELETED", promptId, timestamp: Date.now() });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncFolderToCloud(userId: string, folder: Folder): Promise<Folder> {
  const sanitized = sanitizeFolderForFirestore(folder);
  const path = `users/${userId}/folders/${sanitized.id}`;
  try {
    await setDoc(doc(db, "users", userId, "folders", sanitized.id), sanitized, { merge: true });
    broadcastSessionEvent({ type: "FOLDER_UPDATED", folderId: sanitized.id, timestamp: Date.now() });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Subscribes to real-time prompt updates across devices and sessions via Firestore onSnapshot.
 * Exposes snapshot metadata (fromCache / hasPendingWrites) for accurate sync diagnostics.
 */
export function subscribeToUserPrompts(
  userId: string,
  onData: (prompts: Prompt[], meta: { fromCache: boolean; hasPendingWrites: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `users/${userId}/prompts`;
  return onSnapshot(
    collection(db, "users", userId, "prompts"),
    { includeMetadataChanges: true },
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as Prompt));
      onData(items, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

// Cross-tab multi-session synchronization via BroadcastChannel
type SessionBroadcastPayload =
  | { type: "PROMPT_UPDATED"; promptId: string; timestamp: number }
  | { type: "PROMPT_DELETED"; promptId: string; timestamp: number }
  | { type: "FOLDER_UPDATED"; folderId: string; timestamp: number }
  | { type: "PING"; sessionId: string }
  | { type: "PONG"; sessionId: string };

const CURRENT_SESSION_ID = `sess_${Math.random().toString(36).slice(2, 10)}`;
let channelInstance: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!channelInstance) {
    channelInstance = new BroadcastChannel("promptvault_session_sync");
  }
  return channelInstance;
}

export function broadcastSessionEvent(payload: SessionBroadcastPayload): void {
  try {
    getChannel()?.postMessage(payload);
  } catch {
    // Ignore broadcast failures in restricted contexts
  }
}

export function subscribeToCrossTabSessions(
  onUpdate: (info: { sessionId: string; peerCount: number; lastEventAt: number }) => void
): () => void {
  const ch = getChannel();
  const peers = new Set<string>([CURRENT_SESSION_ID]);

  if (!ch) {
    onUpdate({ sessionId: CURRENT_SESSION_ID, peerCount: 1, lastEventAt: Date.now() });
    return () => {};
  }

  const handler = (event: MessageEvent<SessionBroadcastPayload>) => {
    const data = event.data;
    if (!data) return;
    if (data.type === "PING" && data.sessionId !== CURRENT_SESSION_ID) {
      peers.add(data.sessionId);
      ch.postMessage({ type: "PONG", sessionId: CURRENT_SESSION_ID });
    } else if (data.type === "PONG" && data.sessionId !== CURRENT_SESSION_ID) {
      peers.add(data.sessionId);
    }
    onUpdate({
      sessionId: CURRENT_SESSION_ID,
      peerCount: peers.size,
      lastEventAt: Date.now(),
    });
  };

  ch.addEventListener("message", handler);
  ch.postMessage({ type: "PING", sessionId: CURRENT_SESSION_ID });
  onUpdate({ sessionId: CURRENT_SESSION_ID, peerCount: peers.size, lastEventAt: Date.now() });

  return () => {
    ch.removeEventListener("message", handler);
  };
}
