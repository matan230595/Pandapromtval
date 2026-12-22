import { create } from 'zustand';
import { Prompt, Folder, Category, TagRecord } from '../types';
import { db, sanitizePromptForFirestore } from '../firebase';
import { collection, doc, setDoc, onSnapshot, Unsubscribe, query, limit } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import { loadCategories, saveCategories, normalizeCategoryLabels } from '../utils/categories';
import {
  buildTagRecordsFromPrompts,
  sanitizeCategoryForFirestore,
  sanitizeFolderForFirestore,
  sanitizeTagForFirestore,
  slugifyTagId,
} from '../services/vaultDatabase';
import { renameCustomTagColor } from '../utils/colors';
import {
  applyPendingQueueToCategories,
  applyPendingQueueToFolders,
  applyPendingQueueToPrompts,
  applyPendingQueueToTags,
  executeOrQueueMutation,
  flushOfflineQueue,
  FlushQueueResult,
  getPendingQueueCount,
  isOfflineOrTransientError,
  subscribeOfflineQueue,
} from '../utils/offlineSyncQueue';

export const INITIAL_PROMPTS: Prompt[] = [
  {
    id: "p1",
    title: "ניתוח ושיפור קוד (Code Review)",
    content: "אתה מהנדס תוכנה בכיר. נתח את הקוד הבא לפרטי פרטים, חפש באגים, בעיות אבטחה וביצועים, והצע שיפורים עם דוגמאות קוד:\n\n```\n$(CODE)\n```",
    platform: "Gemini",
    tags: ["פיתוח", "קוד", "Review"],
    folder: "work",
    favorite: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    useCount: 12,
    usageHistory: Array.from({ length: 12 }, () => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()),
    projectId: "default",
    language: "he"
  },
  {
    id: "p2",
    title: "פוסט שיווקי לרשתות חברתיות",
    content: "כתוב פוסט שיווקי ומרתק עבור רשת $(PLATFORM) בנושא: $(TOPIC).\nקהל היעד: $(AUDIENCE).\nהקפד להשתמש באימוג'ים מתאימים, כותרת שתתפוס את העין, והנעה ברורה לפעולה בסוף.",
    platform: "Claude",
    tags: ["שיווק", "פוסט", "כתיבה"],
    folder: "writing",
    favorite: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    useCount: 5,
    usageHistory: Array.from({ length: 5 }, () => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()),
    projectId: "default",
    language: "he"
  },
  {
    id: "p3",
    title: "אופטימיזציה של קורות חיים ל-ATS",
    content: "אני מגיש מועמדות למשרת $(ROLE) בחברת $(COMPANY). הנה קורות החיים שלי:\n$(RESUME)\n\nוהנה תיאור המשרה:\n$(JOB_DESCRIPTION)\n\nהתאם את קורות החיים למשרה, הדגש מילות מפתח למערכות ATS, והצע שינויים לשיפור.",
    platform: "ChatGPT",
    tags: ["קריירה", "קורות חיים", "ATS"],
    folder: "work",
    favorite: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    useCount: 8,
    usageHistory: Array.from({ length: 8 }, () => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()),
    projectId: "default",
    language: "he"
  }
];

export const INITIAL_FOLDERS: Folder[] = [
  { id: "work", name: "עבודה מקצועית", icon: "briefcase" },
  { id: "writing", name: "כתיבה ותוכן", icon: "pen-tool" },
  { id: "personal", name: "אישי ופנאי", icon: "coffee" }
];

const loadInitialPrompts = (): Prompt[] => {
  try {
    const saved = localStorage.getItem("promptvault_prompts");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error("Failed to parse stored prompts", e);
  }
  return INITIAL_PROMPTS;
};

const loadInitialFolders = (): Folder[] => {
  try {
    const saved = localStorage.getItem("promptvault_folders");
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error("Failed to parse stored folders", e);
  }
  return INITIAL_FOLDERS;
};

const TAGS_STORAGE_KEY = 'promptvault_tag_records';

const loadInitialTagRecords = (prompts: Prompt[]): TagRecord[] => {
  try {
    const saved = localStorage.getItem(TAGS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return buildTagRecordsFromPrompts(prompts, parsed);
      }
    }
  } catch (e) {
    console.error("Failed to parse stored tag records", e);
  }
  return buildTagRecordsFromPrompts(prompts, []);
};

export type SyncStatusType = "idle" | "syncing" | "saved" | "error" | "offline";

interface PromptState {
  prompts: Prompt[];
  folders: Folder[];
  categories: Category[];
  tagRecords: TagRecord[];
  user: User | null;
  selectedPromptId: string | null;
  selectedFolder: string;
  searchQuery: string;
  tagFilter: string;
  sortOrder: "recent" | "alpha" | "created" | "popular" | "custom";
  syncStatus: SyncStatusType;
  lastSyncTime: Date | null;
  pendingQueueCount: number;
  dailyGoal: number;
  isSmartGrouping: boolean;
  unsubscribers: Unsubscribe[];

  // Actions
  setUser: (user: User | null) => void;
  setPrompts: (prompts: Prompt[]) => void;
  setFolders: (folders: Folder[]) => void;
  setCategories: (categories: Category[]) => void;
  setTagRecords: (tagRecords: TagRecord[]) => void;
  setSelectedPromptId: (id: string | null) => void;
  setSelectedFolder: (folderId: string) => void;
  setSearchQuery: (query: string) => void;
  setTagFilter: (tag: string) => void;
  setSortOrder: (order: "recent" | "alpha" | "created" | "popular" | "custom") => void;
  setSyncStatus: (status: SyncStatusType) => void;
  setDailyGoal: (goal: number) => void;
  setIsSmartGrouping: (val: boolean) => void;
  recordPromptUsage: (promptId: string) => Promise<void>;

  // Data persistence (offline-queue aware)
  savePrompt: (prompt: Prompt) => Promise<void>;
  deletePrompt: (promptId: string) => Promise<void>;
  duplicatePrompt: (prompt: Prompt) => Promise<Prompt>;
  saveFolder: (folder: Folder) => Promise<void>;
  deleteFolder: (folderId: string) => Promise<void>;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  saveCategoriesList: (nextCategories: Category[]) => Promise<void>;
  saveTagRecord: (tag: TagRecord) => Promise<void>;
  deleteTagRecord: (tagId: string) => Promise<void>;
  syncTagsFromPrompts: (promptsList?: Prompt[]) => Promise<void>;
  renameTagAcrossPrompts: (oldTag: string, newTag: string) => Promise<{ updatedPromptCount: number; merged: boolean; finalTag: string }>;
  bulkUpdatePrompts: (updates: { id: string; changes: Partial<Prompt> }[]) => Promise<void>;
  bulkDeletePrompts: (ids: string[]) => Promise<void>;

  // Real-time listener binder & Offline Queue sync
  bindRealtimeListeners: (user: User | null) => void;
  flushPendingQueue: () => Promise<FlushQueueResult>;
  triggerManualSync: () => Promise<FlushQueueResult>;
}

let queueSubscriptionCleanup: (() => void) | null = null;
let onlineListenerBound = false;

export const usePromptStore = create<PromptState>((set, get) => {
  const initialPrompts = loadInitialPrompts();
  return {
  prompts: initialPrompts,
  folders: loadInitialFolders(),
  categories: loadCategories(),
  tagRecords: loadInitialTagRecords(initialPrompts),
  user: null,
  selectedPromptId: null,
  selectedFolder: "all",
  searchQuery: "",
  tagFilter: "all",
  sortOrder: "recent",
  syncStatus: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "idle",
  lastSyncTime: null,
  pendingQueueCount: getPendingQueueCount(),
  dailyGoal: (() => {
    try {
      const g = localStorage.getItem("promptvault_daily_goal");
      return g ? Math.max(1, parseInt(g, 10)) : 5;
    } catch {
      return 5;
    }
  })(),
  isSmartGrouping: (() => {
    try {
      return localStorage.getItem("promptvault_smart_grouping") === "true";
    } catch {
      return false;
    }
  })(),
  unsubscribers: [],

  setUser: (user) => {
    const uid = user?.uid;
    set({
      user,
      pendingQueueCount: getPendingQueueCount(uid),
    });

    if (queueSubscriptionCleanup) {
      queueSubscriptionCleanup();
    }
    queueSubscriptionCleanup = subscribeOfflineQueue(() => {
      const currentUid = get().user?.uid;
      set({ pendingQueueCount: getPendingQueueCount(currentUid) });
    });

    if (typeof window !== "undefined" && !onlineListenerBound) {
      onlineListenerBound = true;
      window.addEventListener("online", () => {
        const currentUser = get().user;
        if (currentUser && getPendingQueueCount(currentUser.uid) > 0) {
          get().flushPendingQueue().catch((err) => {
            console.error("[OfflineQueue] Auto-flush on reconnect failed:", err);
          });
        } else {
          set({ syncStatus: "idle" });
        }
      });
      window.addEventListener("offline", () => {
        set({ syncStatus: "offline" });
      });
    }

    get().bindRealtimeListeners(user);

    // Automatically flush any queued offline mutations if signed in & online
    if (user && (typeof navigator === "undefined" || navigator.onLine) && getPendingQueueCount(user.uid) > 0) {
      get().flushPendingQueue().catch((err) => {
        console.error("[OfflineQueue] Startup flush failed:", err);
      });
    }
  },

  setPrompts: (prompts) => {
    set({ prompts });
    localStorage.setItem("promptvault_prompts", JSON.stringify(prompts));
  },

  setFolders: (folders) => {
    set({ folders });
    localStorage.setItem("promptvault_folders", JSON.stringify(folders));
  },

  setCategories: (categories) => {
    const normalized = normalizeCategoryLabels(categories);
    set({ categories: normalized });
    saveCategories(normalized);
  },

  setTagRecords: (tagRecords) => {
    set({ tagRecords });
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(tagRecords));
  },

  setSelectedPromptId: (selectedPromptId) => set({ selectedPromptId }),
  setSelectedFolder: (selectedFolder) => set({ selectedFolder }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setTagFilter: (tagFilter) => set({ tagFilter }),
  setSortOrder: (sortOrder) => set({ sortOrder }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),

  setDailyGoal: (dailyGoal) => {
    const val = Math.max(1, dailyGoal);
    set({ dailyGoal: val });
    try {
      localStorage.setItem("promptvault_daily_goal", val.toString());
    } catch (e) {
      console.error(e);
    }
  },

  setIsSmartGrouping: (isSmartGrouping) => {
    set({ isSmartGrouping });
    try {
      localStorage.setItem("promptvault_smart_grouping", isSmartGrouping ? "true" : "false");
    } catch (e) {
      console.error(e);
    }
  },

  recordPromptUsage: async (promptId: string) => {
    const { prompts, savePrompt } = get();
    const target = prompts.find(p => p.id === promptId);
    if (!target) return;
    const now = new Date().toISOString();
    const currentHistory = Array.isArray(target.usageHistory) ? target.usageHistory : [];
    const updated: Prompt = {
      ...target,
      useCount: (target.useCount || 0) + 1,
      lastUsedAt: now,
      usageHistory: [...currentHistory, now],
    };
    await savePrompt(updated);
  },

  savePrompt: async (prompt) => {
    const { user, prompts } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const now = new Date().toISOString();
    const updatedPrompt = sanitizePromptForFirestore<Prompt>({
      ...prompt,
      updatedAt: now,
      createdAt: prompt.createdAt || now,
    });

    const exists = prompts.some(p => p.id === updatedPrompt.id);
    const updatedList = exists
      ? prompts.map(p => p.id === updatedPrompt.id ? updatedPrompt : p)
      : [updatedPrompt, ...prompts];

    set({ prompts: updatedList, lastSyncTime: isOnline ? new Date() : get().lastSyncTime });
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedList));

    if (user) {
      const path = `users/${user.uid}/prompts/${updatedPrompt.id}`;
      try {
        const { queued } = await executeOrQueueMutation({
          userId: user.uid,
          entityType: "prompt",
          entityId: updatedPrompt.id,
          operation: "upsert",
          payload: updatedPrompt,
        });
        set({
          syncStatus: queued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: queued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  deletePrompt: async (promptId) => {
    const { user, prompts, selectedPromptId } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const updatedList = prompts.filter(p => p.id !== promptId);
    set({
      prompts: updatedList,
      selectedPromptId: selectedPromptId === promptId ? null : selectedPromptId,
      lastSyncTime: isOnline ? new Date() : get().lastSyncTime,
    });
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedList));

    if (user) {
      const path = `users/${user.uid}/prompts/${promptId}`;
      try {
        const { queued } = await executeOrQueueMutation({
          userId: user.uid,
          entityType: "prompt",
          entityId: promptId,
          operation: "delete",
        });
        set({
          syncStatus: queued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: queued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  duplicatePrompt: async (prompt) => {
    const newId = "p_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
    const duplicated: Prompt = {
      ...prompt,
      id: newId,
      title: `${prompt.title} (עותק)`,
      useCount: 0,
      usageHistory: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await get().savePrompt(duplicated);
    set({ selectedPromptId: newId });
    return duplicated;
  },

  saveFolder: async (folder) => {
    const { user, folders } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const exists = folders.some(f => f.id === folder.id);
    const updatedList = exists
      ? folders.map(f => f.id === folder.id ? folder : f)
      : [...folders, folder];

    set({ folders: updatedList, lastSyncTime: isOnline ? new Date() : get().lastSyncTime });
    localStorage.setItem("promptvault_folders", JSON.stringify(updatedList));

    if (user) {
      const path = `users/${user.uid}/folders/${folder.id}`;
      try {
        const { queued } = await executeOrQueueMutation({
          userId: user.uid,
          entityType: "folder",
          entityId: folder.id,
          operation: "upsert",
          payload: folder,
        });
        set({
          syncStatus: queued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: queued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  deleteFolder: async (folderId) => {
    const { user, folders, prompts, selectedFolder } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const updatedFolders = folders.filter(f => f.id !== folderId);
    const updatedPrompts = prompts.map(p => p.folder === folderId ? { ...p, folder: 'work' } : p);

    set({
      folders: updatedFolders,
      prompts: updatedPrompts,
      selectedFolder: selectedFolder === folderId ? 'all' : selectedFolder,
      lastSyncTime: isOnline ? new Date() : get().lastSyncTime,
    });
    localStorage.setItem("promptvault_folders", JSON.stringify(updatedFolders));
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedPrompts));

    if (user) {
      const path = `users/${user.uid}/folders/${folderId}`;
      try {
        const { queued } = await executeOrQueueMutation({
          userId: user.uid,
          entityType: "folder",
          entityId: folderId,
          operation: "delete",
        });
        set({
          syncStatus: queued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: queued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  saveCategory: async (category) => {
    const { user, categories } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const sanitized = sanitizeCategoryForFirestore(category);
    const exists = categories.some(c => c.id === sanitized.id);
    const updatedList = exists
      ? categories.map(c => c.id === sanitized.id ? sanitized : c)
      : [...categories, sanitized];

    set({ categories: updatedList, lastSyncTime: isOnline ? new Date() : get().lastSyncTime });
    saveCategories(updatedList);

    if (user) {
      const path = `users/${user.uid}/categories/${sanitized.id}`;
      try {
        const { queued } = await executeOrQueueMutation({
          userId: user.uid,
          entityType: "category",
          entityId: sanitized.id,
          operation: "upsert",
          payload: sanitized,
        });
        set({
          syncStatus: queued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: queued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  deleteCategory: async (categoryId) => {
    const { user, categories } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const updatedList = categories.filter(c => c.id !== categoryId);
    set({ categories: updatedList, lastSyncTime: isOnline ? new Date() : get().lastSyncTime });
    saveCategories(updatedList);

    if (user) {
      const path = `users/${user.uid}/categories/${categoryId}`;
      try {
        const { queued } = await executeOrQueueMutation({
          userId: user.uid,
          entityType: "category",
          entityId: categoryId,
          operation: "delete",
        });
        set({
          syncStatus: queued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: queued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  saveCategoriesList: async (nextCategories) => {
    const { user, categories: prevCategories } = get();
    const sanitizedNext = normalizeCategoryLabels(nextCategories).map(c => sanitizeCategoryForFirestore(c));
    set({ categories: sanitizedNext });
    saveCategories(sanitizedNext);

    if (!user) return;
    const prevIds = new Set(prevCategories.map(c => c.id));
    const nextIds = new Set(sanitizedNext.map(c => c.id));

    let anyQueued = false;
    try {
      for (const cat of sanitizedNext) {
        const { queued } = await executeOrQueueMutation({
          userId: user.uid,
          entityType: "category",
          entityId: cat.id,
          operation: "upsert",
          payload: cat,
        });
        if (queued) anyQueued = true;
      }
      for (const oldId of prevIds) {
        if (!nextIds.has(oldId)) {
          const { queued } = await executeOrQueueMutation({
            userId: user.uid,
            entityType: "category",
            entityId: oldId,
            operation: "delete",
          });
          if (queued) anyQueued = true;
        }
      }
      set({
        syncStatus: anyQueued ? "offline" : "saved",
        pendingQueueCount: getPendingQueueCount(user.uid),
        lastSyncTime: anyQueued ? get().lastSyncTime : new Date(),
      });
    } catch (err) {
      set({ syncStatus: "error" });
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/categories`);
    }
  },

  saveTagRecord: async (tag) => {
    const { user, tagRecords } = get();
    const sanitized = sanitizeTagForFirestore(tag);
    const exists = tagRecords.some(t => t.id === sanitized.id);
    const updatedList = exists
      ? tagRecords.map(t => t.id === sanitized.id ? sanitized : t)
      : [...tagRecords, sanitized];
    set({ tagRecords: updatedList });
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(updatedList));

    if (!user) return;
    const path = `users/${user.uid}/tags/${sanitized.id}`;
    try {
      await executeOrQueueMutation({
        userId: user.uid,
        entityType: "tag",
        entityId: sanitized.id,
        operation: "upsert",
        payload: sanitized,
      });
    } catch (err) {
      handleFirestoreError(err, exists ? OperationType.UPDATE : OperationType.CREATE, path);
    }
  },

  deleteTagRecord: async (tagId) => {
    const { user, tagRecords } = get();
    const updatedList = tagRecords.filter(t => t.id !== tagId);
    set({ tagRecords: updatedList });
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(updatedList));

    if (!user) return;
    const path = `users/${user.uid}/tags/${tagId}`;
    try {
      await executeOrQueueMutation({
        userId: user.uid,
        entityType: "tag",
        entityId: tagId,
        operation: "delete",
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  syncTagsFromPrompts: async (promptsList) => {
    const { user, prompts, tagRecords } = get();
    const source = promptsList || prompts;
    const nextRecords = buildTagRecordsFromPrompts(source, tagRecords);
    const prevMap = new Map(tagRecords.map(t => [t.id, t]));
    set({ tagRecords: nextRecords });
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(nextRecords));

    if (!user) return;
    // Only write tags whose usageCount or name changed to minimize Firestore writes
    for (const rec of nextRecords) {
      const prev = prevMap.get(rec.id);
      if (!prev || prev.usageCount !== rec.usageCount || prev.name !== rec.name || prev.color !== rec.color) {
        try {
          await executeOrQueueMutation({
            userId: user.uid,
            entityType: "tag",
            entityId: rec.id,
            operation: "upsert",
            payload: rec,
          });
        } catch (err) {
          if (!isOfflineOrTransientError(err)) {
            console.error(`Failed syncing tag ${rec.id}:`, err);
          }
        }
      }
    }
  },

  renameTagAcrossPrompts: async (oldTag, newTag) => {
    const { user, prompts, tagRecords, tagFilter } = get();
    const oldClean = String(oldTag || '').trim().replace(/^#+/, '').slice(0, 60);
    const newClean = String(newTag || '').trim().replace(/^#+/, '').slice(0, 60);

    if (!oldClean || !newClean || oldClean === newClean) {
      return { updatedPromptCount: 0, merged: false, finalTag: newClean || oldClean };
    }

    const oldLower = oldClean.toLowerCase();
    const newLower = newClean.toLowerCase();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    const now = new Date().toISOString();

    const merged = prompts.some(
      (p) =>
        (p.tags || []).some((t) => t.trim().toLowerCase() === newLower) &&
        oldLower !== newLower
    );

    const affectedPrompts: Prompt[] = [];
    const updatedPrompts = prompts.map((p) => {
      const currentTags = Array.isArray(p.tags) ? p.tags : [];
      const hasOldTag = currentTags.some((t) => t.trim().toLowerCase() === oldLower);
      if (!hasOldTag) return p;

      const seenLower = new Set<string>();
      const nextTags: string[] = [];
      for (const raw of currentTags) {
        const cleaned = String(raw || '').trim().replace(/^#+/, '').slice(0, 60);
        if (!cleaned) continue;
        const candidate = cleaned.toLowerCase() === oldLower ? newClean : cleaned;
        const key = candidate.toLowerCase();
        if (!seenLower.has(key)) {
          seenLower.add(key);
          nextTags.push(candidate);
        }
      }

      const updatedPrompt = sanitizePromptForFirestore<Prompt>({
        ...p,
        tags: nextTags.slice(0, 25),
        updatedAt: now,
      });
      affectedPrompts.push(updatedPrompt);
      return updatedPrompt;
    });

    const oldTagId = slugifyTagId(oldClean);
    const newTagId = slugifyTagId(newClean);
    const oldTagRecord = tagRecords.find((t) => t.id === oldTagId || t.name.toLowerCase() === oldLower);
    const filteredExistingRecords = tagRecords.filter(
      (t) => t.id !== oldTagId && t.name.toLowerCase() !== oldLower
    );

    const nextTagRecords = buildTagRecordsFromPrompts(updatedPrompts, [
      ...filteredExistingRecords,
      ...(oldTagRecord?.color
        ? [
            sanitizeTagForFirestore({
              id: newTagId,
              name: newClean,
              color: oldTagRecord.color,
              createdAt: oldTagRecord.createdAt || now,
              updatedAt: now,
            }),
          ]
        : []),
    ]);

    renameCustomTagColor(oldClean, newClean);

    // Instant optimistic update to Zustand state and localStorage
    set({
      prompts: updatedPrompts,
      tagRecords: nextTagRecords,
      tagFilter: tagFilter.toLowerCase() === oldLower ? newClean : tagFilter,
      syncStatus: user ? (isOnline ? "syncing" : "offline") : "saved",
      lastSyncTime: isOnline ? new Date() : get().lastSyncTime,
    });
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedPrompts));
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(nextTagRecords));

    if (user && (affectedPrompts.length > 0 || oldTagRecord)) {
      try {
        let anyQueued = false;

        for (const promptDoc of affectedPrompts) {
          const { queued } = await executeOrQueueMutation({
            userId: user.uid,
            entityType: "prompt",
            entityId: promptDoc.id,
            operation: "upsert",
            payload: promptDoc,
          });
          if (queued) anyQueued = true;
        }

        if (oldTagId !== newTagId) {
          const { queued } = await executeOrQueueMutation({
            userId: user.uid,
            entityType: "tag",
            entityId: oldTagId,
            operation: "delete",
          });
          if (queued) anyQueued = true;
        }

        const newTagDoc = nextTagRecords.find((t) => t.id === newTagId);
        if (newTagDoc) {
          const { queued } = await executeOrQueueMutation({
            userId: user.uid,
            entityType: "tag",
            entityId: newTagDoc.id,
            operation: "upsert",
            payload: newTagDoc,
          });
          if (queued) anyQueued = true;
        }

        set({
          syncStatus: anyQueued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: anyQueued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/prompts`);
      }
    }

    return {
      updatedPromptCount: affectedPrompts.length,
      merged,
      finalTag: newClean,
    };
  },

  bulkUpdatePrompts: async (updates) => {
    const { user, prompts } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const updateMap = new Map(updates.map(u => [u.id, u.changes]));
    const now = new Date().toISOString();

    const updatedList = prompts.map(p => {
      const changes = updateMap.get(p.id);
      if (changes) {
        return sanitizePromptForFirestore<Prompt>({ ...p, ...changes, updatedAt: now });
      }
      return p;
    });

    set({ prompts: updatedList, lastSyncTime: isOnline ? new Date() : get().lastSyncTime });
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedList));

    if (user) {
      try {
        let anyQueued = false;
        for (const update of updates) {
          const fullPrompt = updatedList.find(p => p.id === update.id);
          if (fullPrompt) {
            const { queued } = await executeOrQueueMutation({
              userId: user.uid,
              entityType: "prompt",
              entityId: fullPrompt.id,
              operation: "upsert",
              payload: fullPrompt,
            });
            if (queued) anyQueued = true;
          }
        }
        set({
          syncStatus: anyQueued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: anyQueued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/prompts`);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  bulkDeletePrompts: async (ids) => {
    const { user, prompts, selectedPromptId } = get();
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });

    const idSet = new Set(ids);
    const updatedList = prompts.filter(p => !idSet.has(p.id));

    set({
      prompts: updatedList,
      selectedPromptId: selectedPromptId && idSet.has(selectedPromptId) ? null : selectedPromptId,
      lastSyncTime: isOnline ? new Date() : get().lastSyncTime,
    });
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedList));

    if (user) {
      try {
        let anyQueued = false;
        for (const id of ids) {
          const { queued } = await executeOrQueueMutation({
            userId: user.uid,
            entityType: "prompt",
            entityId: id,
            operation: "delete",
          });
          if (queued) anyQueued = true;
        }
        set({
          syncStatus: anyQueued ? "offline" : "saved",
          pendingQueueCount: getPendingQueueCount(user.uid),
          lastSyncTime: anyQueued ? get().lastSyncTime : new Date(),
        });
      } catch (err) {
        set({ syncStatus: "error" });
        handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/prompts`);
      }
    } else {
      set({ syncStatus: "saved" });
    }
  },

  bindRealtimeListeners: (user) => {
    const { unsubscribers } = get();
    unsubscribers.forEach(unsub => unsub());

    if (!user) {
      const localPrompts = loadInitialPrompts();
      set({
        unsubscribers: [],
        prompts: localPrompts,
        folders: loadInitialFolders(),
        categories: loadCategories(),
        tagRecords: loadInitialTagRecords(localPrompts),
        syncStatus: typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "idle",
        pendingQueueCount: 0,
      });
      return;
    }

    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine;
    set({ syncStatus: isOnline ? "syncing" : "offline" });
    const promptsPath = `users/${user.uid}/prompts`;
    const foldersPath = `users/${user.uid}/folders`;
    const categoriesPath = `users/${user.uid}/categories`;
    const tagsPath = `users/${user.uid}/tags`;

    const promptsMigratedKey = `promptvault_cloud_migrated_prompts_${user.uid}`;
    const foldersMigratedKey = `promptvault_cloud_migrated_folders_${user.uid}`;
    const categoriesMigratedKey = `promptvault_cloud_migrated_categories_${user.uid}`;
    const tagsMigratedKey = `promptvault_cloud_migrated_tags_${user.uid}`;

    const unsubPrompts = onSnapshot(
      query(collection(db, "users", user.uid, "prompts"), limit(500)),
      (snapshot) => {
        if (!snapshot.empty) {
          localStorage.setItem(promptsMigratedKey, "1");
          const serverLoaded = snapshot.docs.map(d => d.data() as Prompt);
          const merged = applyPendingQueueToPrompts(serverLoaded, user.uid);
          const pending = getPendingQueueCount(user.uid);
          set({
            prompts: merged,
            lastSyncTime: new Date(),
            pendingQueueCount: pending,
            syncStatus: !navigator.onLine ? "offline" : pending > 0 ? "syncing" : "saved",
          });
          localStorage.setItem("promptvault_prompts", JSON.stringify(merged));
        } else {
          const alreadyMigrated = localStorage.getItem(promptsMigratedKey) === "1";
          const current = get().prompts;
          if (!alreadyMigrated && current.length > 0 && navigator.onLine) {
            localStorage.setItem(promptsMigratedKey, "1");
            current.forEach(p => {
              const sanitized = sanitizePromptForFirestore(p);
              setDoc(doc(db, "users", user.uid, "prompts", sanitized.id), sanitized).catch(err => {
                if (!isOfflineOrTransientError(err)) {
                  handleFirestoreError(err, OperationType.CREATE, `${promptsPath}/${sanitized.id}`);
                }
              });
            });
          } else if (alreadyMigrated) {
            const merged = applyPendingQueueToPrompts([], user.uid);
            set({
              prompts: merged,
              lastSyncTime: new Date(),
              pendingQueueCount: getPendingQueueCount(user.uid),
              syncStatus: navigator.onLine ? "saved" : "offline",
            });
            localStorage.setItem("promptvault_prompts", JSON.stringify(merged));
            return;
          }
          set({ syncStatus: navigator.onLine ? "saved" : "offline" });
        }
      },
      (error) => {
        if (isOfflineOrTransientError(error)) {
          set({ syncStatus: "offline" });
          return;
        }
        set({ syncStatus: "error" });
        handleFirestoreError(error, OperationType.LIST, promptsPath);
      }
    );

    const unsubFolders = onSnapshot(
      query(collection(db, "users", user.uid, "folders"), limit(100)),
      (snapshot) => {
        if (!snapshot.empty) {
          localStorage.setItem(foldersMigratedKey, "1");
          const serverLoaded = snapshot.docs.map(d => sanitizeFolderForFirestore(d.data() as Folder, d.id));
          const merged = applyPendingQueueToFolders(serverLoaded, user.uid);
          set({ folders: merged, syncStatus: navigator.onLine ? "saved" : "offline" });
          localStorage.setItem("promptvault_folders", JSON.stringify(merged));
        } else {
          const alreadyMigrated = localStorage.getItem(foldersMigratedKey) === "1";
          const current = get().folders;
          if (!alreadyMigrated && current.length > 0 && navigator.onLine) {
            localStorage.setItem(foldersMigratedKey, "1");
            current.forEach(f => {
              const sanitized = sanitizeFolderForFirestore(f);
              setDoc(doc(db, "users", user.uid, "folders", sanitized.id), sanitized).catch(err => {
                if (!isOfflineOrTransientError(err)) {
                  handleFirestoreError(err, OperationType.CREATE, `${foldersPath}/${sanitized.id}`);
                }
              });
            });
          } else if (alreadyMigrated) {
            const merged = applyPendingQueueToFolders([], user.uid);
            set({ folders: merged, syncStatus: navigator.onLine ? "saved" : "offline" });
            localStorage.setItem("promptvault_folders", JSON.stringify(merged));
          }
        }
      },
      (error) => {
        if (isOfflineOrTransientError(error)) {
          set({ syncStatus: "offline" });
          return;
        }
        handleFirestoreError(error, OperationType.LIST, foldersPath);
      }
    );

    const unsubCategories = onSnapshot(
      query(collection(db, "users", user.uid, "categories"), limit(100)),
      (snapshot) => {
        if (!snapshot.empty) {
          localStorage.setItem(categoriesMigratedKey, "1");
          const serverLoaded = normalizeCategoryLabels(
            snapshot.docs.map(d => sanitizeCategoryForFirestore(d.data() as Category, d.id))
          );
          const merged = applyPendingQueueToCategories(serverLoaded, user.uid);
          set({ categories: merged });
          saveCategories(merged);
        } else {
          const alreadyMigrated = localStorage.getItem(categoriesMigratedKey) === "1";
          const current = get().categories;
          if (!alreadyMigrated && current.length > 0 && navigator.onLine) {
            localStorage.setItem(categoriesMigratedKey, "1");
            current.forEach(c => {
              const sanitized = sanitizeCategoryForFirestore(c);
              setDoc(doc(db, "users", user.uid, "categories", sanitized.id), sanitized).catch(err => {
                if (!isOfflineOrTransientError(err)) {
                  handleFirestoreError(err, OperationType.CREATE, `${categoriesPath}/${sanitized.id}`);
                }
              });
            });
          } else if (alreadyMigrated) {
            const merged = applyPendingQueueToCategories([], user.uid);
            set({ categories: merged });
            saveCategories(merged);
          }
        }
      },
      (error) => {
        if (isOfflineOrTransientError(error)) return;
        handleFirestoreError(error, OperationType.LIST, categoriesPath);
      }
    );

    const unsubTags = onSnapshot(
      query(collection(db, "users", user.uid, "tags"), limit(500)),
      (snapshot) => {
        if (!snapshot.empty) {
          localStorage.setItem(tagsMigratedKey, "1");
          const serverLoaded = snapshot.docs.map(d => sanitizeTagForFirestore(d.data() as TagRecord, d.id));
          const merged = applyPendingQueueToTags(serverLoaded, user.uid);
          set({ tagRecords: merged });
          localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(merged));
        } else {
          const alreadyMigrated = localStorage.getItem(tagsMigratedKey) === "1";
          const derived = buildTagRecordsFromPrompts(get().prompts, get().tagRecords);
          if (!alreadyMigrated && derived.length > 0 && navigator.onLine) {
            localStorage.setItem(tagsMigratedKey, "1");
            derived.slice(0, 50).forEach(t => {
              setDoc(doc(db, "users", user.uid, "tags", t.id), t).catch(err => {
                if (!isOfflineOrTransientError(err)) {
                  handleFirestoreError(err, OperationType.CREATE, `${tagsPath}/${t.id}`);
                }
              });
            });
          } else if (alreadyMigrated) {
            const merged = applyPendingQueueToTags([], user.uid);
            set({ tagRecords: merged });
            localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(merged));
          }
        }
      },
      (error) => {
        if (isOfflineOrTransientError(error)) return;
        handleFirestoreError(error, OperationType.LIST, tagsPath);
      }
    );

    set({ unsubscribers: [unsubPrompts, unsubFolders, unsubCategories, unsubTags] });
  },

  flushPendingQueue: async () => {
    const { user } = get();
    if (!user) {
      return { syncedCount: 0, remainingCount: 0, failedCount: 0, skippedOffline: false };
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      set({ syncStatus: "offline", pendingQueueCount: getPendingQueueCount(user.uid) });
      return {
        syncedCount: 0,
        remainingCount: getPendingQueueCount(user.uid),
        failedCount: 0,
        skippedOffline: true,
      };
    }

    set({ syncStatus: "syncing" });
    const result = await flushOfflineQueue(user.uid);
    const nextStatus: SyncStatusType =
      result.skippedOffline
        ? "offline"
        : result.remainingCount > 0 && result.failedCount > 0
          ? "error"
          : "saved";

    set({
      pendingQueueCount: result.remainingCount,
      syncStatus: nextStatus,
      lastSyncTime: result.syncedCount > 0 ? new Date() : get().lastSyncTime,
    });

    if (nextStatus === "saved") {
      setTimeout(() => {
        if (get().syncStatus === "saved") {
          set({ syncStatus: "idle" });
        }
      }, 2500);
    }

    return result;
  },

  triggerManualSync: async () => {
    const { user, prompts, folders, categories, tagRecords } = get();
    set({ syncStatus: "syncing" });
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        set({ syncStatus: "offline", pendingQueueCount: getPendingQueueCount(user?.uid) });
        return {
          syncedCount: 0,
          remainingCount: getPendingQueueCount(user?.uid),
          failedCount: 0,
          skippedOffline: true,
        };
      }

      if (user) {
        // 1. Flush any queued offline mutations first in exact FIFO order
        const queueResult = await flushOfflineQueue(user.uid);

        // 2. Ensure remaining local items (prompts, folders, categories, tags) are up-to-date on Firestore
        for (const p of prompts) {
          const sanitized = sanitizePromptForFirestore(p);
          await setDoc(doc(db, "users", user.uid, "prompts", sanitized.id), sanitized, { merge: true });
        }
        for (const f of folders) {
          const sanitized = sanitizeFolderForFirestore(f);
          await setDoc(doc(db, "users", user.uid, "folders", sanitized.id), sanitized, { merge: true });
        }
        for (const c of categories) {
          const sanitized = sanitizeCategoryForFirestore(c);
          await setDoc(doc(db, "users", user.uid, "categories", sanitized.id), sanitized, { merge: true });
        }
        const derivedTags = buildTagRecordsFromPrompts(prompts, tagRecords);
        for (const t of derivedTags) {
          await setDoc(doc(db, "users", user.uid, "tags", t.id), t, { merge: true });
        }

        const remaining = getPendingQueueCount(user.uid);
        set({ lastSyncTime: new Date(), syncStatus: "saved", pendingQueueCount: remaining, tagRecords: derivedTags });
        setTimeout(() => {
          if (get().syncStatus === "saved") {
            set({ syncStatus: "idle" });
          }
        }, 3000);
        return queueResult;
      } else {
        localStorage.setItem("promptvault_prompts", JSON.stringify(prompts));
        localStorage.setItem("promptvault_folders", JSON.stringify(folders));
        saveCategories(categories);
        localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(tagRecords));
        await new Promise(r => setTimeout(r, 350));
        set({ lastSyncTime: new Date(), syncStatus: "saved" });
        setTimeout(() => {
          if (get().syncStatus === "saved") {
            set({ syncStatus: "idle" });
          }
        }, 3000);
        return { syncedCount: 0, remainingCount: 0, failedCount: 0, skippedOffline: false };
      }
    } catch (err) {
      console.error("Manual sync failed", err);
      set({ syncStatus: isOfflineOrTransientError(err) ? "offline" : "error" });
      throw err;
    }
  }
};
});
