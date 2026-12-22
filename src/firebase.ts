import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, initializeFirestore, doc, getDocFromServer } from "firebase/firestore";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword } from "firebase/auth";
import firebaseAppletConfig from "../firebase-applet-config.json";

const app = getApps().length ? getApp() : initializeApp(firebaseAppletConfig);
const databaseId = firebaseAppletConfig.firestoreDatabaseId || undefined;

function initDb() {
  if (typeof window === "undefined") {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 20,
        },
        ignoreUndefinedProperties: true,
      },
      databaseId
    );
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = initDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

async function testConnection() {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

export const loginWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error: any) {
    if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
      return null;
    }
    console.error("Error signing in with Google", error);
    throw error;
  }
};

export const loginWithEmail = async (email: string, pass: string) => {
  const res = await signInWithEmailAndPassword(auth, email, pass);
  return res.user;
};

export const signupWithEmail = async (email: string, pass: string) => {
  const res = await createUserWithEmailAndPassword(auth, email, pass);
  return res.user;
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Strips undefined values recursively and enforces Firestore rule length constraints
 * so outgoing prompt documents never fail client/server validation.
 */
export function sanitizePromptForFirestore<T extends { id: string; title: string; content: string }>(
  prompt: T
): T {
  const raw = prompt as Record<string, any>;
  const safeId = String(raw.id || `p_${Date.now()}`)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128) || `p_${Date.now()}`;
  const safeTags = Array.isArray(raw.tags)
    ? Array.from(
        new Set(
          raw.tags
            .map((t: unknown) => String(t ?? '').trim().slice(0, 60))
            .filter(Boolean)
        )
      ).slice(0, 25)
    : [];
  const safeCategories = Array.isArray(raw.categories)
    ? Array.from(
        new Set(
          raw.categories
            .map((c: unknown) => String(c ?? '').trim().slice(0, 128))
            .filter(Boolean)
        )
      ).slice(0, 15)
    : [];
  const safeLanguage = raw.language === 'en' ? 'en' : 'he';
  const safeUseCount =
    typeof raw.useCount === 'number' && Number.isFinite(raw.useCount) && raw.useCount >= 0
      ? raw.useCount
      : 0;

  const safeVariables = Array.isArray(raw.variables)
    ? raw.variables.map((v: unknown) => String(v ?? '').trim().slice(0, 128)).filter(Boolean).slice(0, 50)
    : undefined;
  const safeUsageHistory = Array.isArray(raw.usageHistory)
    ? raw.usageHistory.map((ts: unknown) => String(ts ?? '').slice(0, 64)).filter(Boolean).slice(-2000)
    : undefined;

  const cleaned = JSON.parse(
    JSON.stringify({
      ...raw,
      id: safeId,
      title: String(raw.title || 'פרומפט ללא כותרת').slice(0, 200),
      content: String(raw.content || '').slice(0, 50000),
      ...(raw.description !== undefined && raw.description !== null
        ? { description: String(raw.description).slice(0, 3000) }
        : {}),
      ...(raw.notes !== undefined && raw.notes !== null
        ? { notes: String(raw.notes).slice(0, 10000) }
        : {}),
      ...(raw.summary !== undefined && raw.summary !== null
        ? { summary: String(raw.summary).slice(0, 3000) }
        : {}),
      folder: raw.folder ? String(raw.folder).slice(0, 128) : 'work',
      platform: raw.platform ? String(raw.platform).slice(0, 80) : 'General',
      language: safeLanguage,
      favorite: Boolean(raw.favorite),
      ...(raw.isPublic !== undefined ? { isPublic: Boolean(raw.isPublic) } : {}),
      ...(typeof raw.status === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.status.trim())
        ? { status: raw.status.trim() }
        : {}),
      ...(typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.accentColor.trim())
        ? { accentColor: raw.accentColor.trim() }
        : {}),
      useCount: safeUseCount,
      tags: safeTags,
      categories: safeCategories,
      ...(safeVariables ? { variables: safeVariables } : {}),
      ...(safeUsageHistory ? { usageHistory: safeUsageHistory } : {}),
      ...(raw.createdAt ? { createdAt: String(raw.createdAt).slice(0, 64) } : {}),
      ...(raw.updatedAt ? { updatedAt: String(raw.updatedAt).slice(0, 64) } : {}),
    })
  );
  return cleaned as T;
}

export const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out", error);
    throw error;
  }
};
