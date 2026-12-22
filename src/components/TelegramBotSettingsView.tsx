import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Send,
  Bot,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Copy,
  Check,
  Eye,
  EyeOff,
  Trash2,
  BookmarkPlus,
  Link2,
  Unlink,
  Smartphone,
  Inbox,
  Wand2,
  ShieldCheck,
  Folder as FolderIcon,
  Tag as TagIcon,
  Layers,
  KeyRound,
  Upload,
  X,
  ExternalLink,
  Sliders,
  Loader2,
  MessageSquare,
  Zap,
  Info,
  Activity,
  RotateCw,
  ChevronDown,
  Clock,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Category, Folder, Prompt } from "../types";
import { apiFetch } from "../utils/api";

export interface EnrichedIntakePrompt {
  title: string;
  content: string;
  description: string;
  summary: string;
  type: "text" | "image" | "code";
  platform: string;
  language: "he" | "en";
  folder: string;
  folderName: string;
  categories: string[];
  categoryNames: string[];
  newCategorySuggestion?: string;
  tags: string[];
  variables: string[];
  favorite: boolean;
  imageModel?: string;
  aspectRatio?: string;
  negativePrompt?: string;
  codeLanguage?: string;
  codeFramework?: string;
  notes?: string;
}

export interface SmartIntakeAnalysisResult {
  prompt: EnrichedIntakePrompt;
  completedFields: string[];
  aiReviewNotes: string;
  qualityScore: number;
  suggestions: string[];
}

export interface IntakeInboxItem {
  id: string;
  source: "telegram" | "webhook" | "web" | "pwa_share";
  status: "pending" | "saved" | "dismissed";
  rawInputPreview: string;
  telegramChatId?: string;
  telegramMessageId?: number;
  telegramSenderName?: string;
  analysis: SmartIntakeAnalysisResult;
  receivedAt: string;
  savedPromptId?: string;
}

export interface TelegramBotStatus {
  connected: boolean;
  tokenSource: "env" | "session" | "none";
  maskedToken: string | null;
  bot: {
    id: number;
    username: string;
    firstName: string;
  } | null;
  allowedChatId: string;
  autoSave: boolean;
  autoReply: boolean;
  webhookRegisteredUrl: string | null;
  webhookInfo: {
    url?: string;
    pending_update_count?: number;
    last_error_message?: string;
  } | null;
  suggestedWebhookUrl: string;
  maskedWebhookSecret?: string | null;
  webhookSecretFromEnv?: boolean;
  quickIntakeUrl: string;
  intakeTokenFromEnv: boolean;
  taxonomyCounts: {
    folders: number;
    categories: number;
    tags: number;
  };
  pendingCount: number;
  totalProcessed: number;
  lastReceivedAt: string | null;
}

interface TelegramBotSettingsViewProps {
  appLanguage?: "he" | "en";
  folders: Folder[];
  categories: Category[];
  allTags: string[];
  onSavePrompt: (promptData: Partial<Prompt>) => Promise<void> | void;
  onCreateCategoryByName?: (name: string) => string;
  showToast: (msg: string, type: "success" | "info" | "error") => void;
  onPendingCountChange?: (count: number) => void;
  initialSharedText?: string;
  onClearInitialSharedText?: () => void;
  compact?: boolean;
  onOpenFullPage?: () => void;
}

type SubTab = "connect" | "playground" | "inbox" | "shortcuts";

const SAMPLE_PROMPTS_HE = [
  {
    label: "פרומפט שיווקי גולמי",
    text: "תכתוב לי פוסט לינקדאין חזק שמסביר למה עסקים קטנים מפסידים כסף כשהם לא עושים אוטומציה לוואטסאפ. צריך להתחיל בהוק חד, להוסיף 3 נקודות מעשיות ולסיים בקריאה לפעולה.",
  },
  {
    label: "פרומפט קוד ודיבאג",
    text: "act as senior typescript engineer, review my react hook for memory leaks, race conditions, and unnecessary re-renders. Output a table of issues + fixed code.",
  },
  {
    label: "פרומפט תמונה (Midjourney)",
    text: "תמונת מוצר יוקרתית לבקבוק בושם מזכוכית כהה על אבן בזלת רטובה, תאורת סטודיו דרמטית, צילום מאקרו 85mm, יחס 4:5",
  },
];

export const TelegramBotSettingsView: React.FC<TelegramBotSettingsViewProps> = ({
  appLanguage = "he",
  folders,
  categories,
  allTags,
  onSavePrompt,
  onCreateCategoryByName,
  showToast,
  onPendingCountChange,
  initialSharedText,
  onClearInitialSharedText,
  compact = false,
  onOpenFullPage,
}) => {
  const isHe = appLanguage !== "en";

  const [activeTab, setActiveTab] = useState<SubTab>(initialSharedText ? "playground" : "connect");
  const [status, setStatus] = useState<TelegramBotStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Bot configuration form state (never persisted in localStorage)
  const [botTokenInput, setBotTokenInput] = useState("");
  const [showBotToken, setShowBotToken] = useState(false);
  const [allowedChatIdInput, setAllowedChatIdInput] = useState("");
  const [webhookBaseUrlInput, setWebhookBaseUrlInput] = useState("");
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isDetectingChat, setIsDetectingChat] = useState(false);
  const [isTogglingWebhook, setIsTogglingWebhook] = useState(false);
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [showBotFatherGuide, setShowBotFatherGuide] = useState(true);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    status: string;
    latencyMs?: number;
    bot?: { id: number; username: string; firstName: string };
    webhookActive?: boolean;
    testedUnsavedToken?: boolean;
    error?: string;
    checkedAt: string;
  } | null>(null);
  const [isRotatingWebhookSecret, setIsRotatingWebhookSecret] = useState(false);
  const [revealedWebhookSecret, setRevealedWebhookSecret] = useState<string | null>(null);
  const [pingLogs, setPingLogs] = useState<
    Array<{
      id: string;
      timestamp: string;
      httpStatus: number;
      ok: boolean;
      statusLabel: string;
      latencyMs?: number;
      botUsername?: string;
      error?: string;
    }>
  >([]);
  const [isPingLogOpen, setIsPingLogOpen] = useState(false);

  // Inbox state
  const [inboxItems, setInboxItems] = useState<IntakeInboxItem[]>([]);
  const [isLoadingInbox, setIsLoadingInbox] = useState(false);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);

  // Live AI Smart-Intake Playground state
  const [rawInputText, setRawInputText] = useState(initialSharedText || "");
  const [uploadedImage, setUploadedImage] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<SmartIntakeAnalysisResult | null>(null);
  const [editableDraft, setEditableDraft] = useState<EnrichedIntakePrompt | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [createSuggestedCat, setCreateSuggestedCat] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Quick-Capture Webhook / Shortcuts state
  const [revealedIntakeToken, setRevealedIntakeToken] = useState<string | null>(null);
  const [isRotatingToken, setIsRotatingToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showToast(isHe ? "הועתק ללוח" : "Copied to clipboard", "success");
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      showToast(isHe ? "שגיאה בהעתקה" : "Copy failed", "error");
    }
  };

  const syncTaxonomyToServer = useCallback(async () => {
    try {
      await apiFetch("/api/telegram/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folders: folders.map((f) => ({ id: f.id, name: f.name })),
          categories: categories.map((c) => ({ id: c.id, name: c.name, description: c.description })),
          tags: allTags.slice(0, 100),
        }),
      });
    } catch {
      // silent background sync
    }
  }, [folders, categories, allTags]);

  const fetchStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await apiFetch("/api/telegram/status");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load status");
      setStatus(data);
      setAllowedChatIdInput(data.allowedChatId || "");
      if (data.connected) {
        setShowBotFatherGuide(false);
      }
      if (!webhookBaseUrlInput && typeof window !== "undefined" && window.location.origin.startsWith("https://")) {
        setWebhookBaseUrlInput(window.location.origin);
      }
      onPendingCountChange?.(Number(data.pendingCount || 0));
    } catch (err: any) {
      setStatusError(err?.message || (isHe ? "לא ניתן לטעון סטטוס חיבור" : "Could not load status"));
    } finally {
      setIsLoadingStatus(false);
    }
  }, [isHe, onPendingCountChange, webhookBaseUrlInput]);

  const fetchInbox = useCallback(async () => {
    setIsLoadingInbox(true);
    try {
      const res = await apiFetch("/api/telegram/inbox");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load inbox");
      const items: IntakeInboxItem[] = Array.isArray(data.items) ? data.items : [];
      setInboxItems(items);
      onPendingCountChange?.(Number(data.pendingCount || 0));
    } catch {
      // handled softly
    } finally {
      setIsLoadingInbox(false);
    }
  }, [onPendingCountChange]);

  useEffect(() => {
    syncTaxonomyToServer().then(() => {
      fetchStatus();
      fetchInbox();
    });
  }, [syncTaxonomyToServer, fetchStatus, fetchInbox]);

  useEffect(() => {
    if (initialSharedText && initialSharedText.trim()) {
      setRawInputText(initialSharedText);
      setActiveTab("playground");
      onClearInitialSharedText?.();
    }
  }, [initialSharedText, onClearInitialSharedText]);

  const handleConnectOrSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    try {
      const payload: Record<string, any> = {
        allowedChatId: allowedChatIdInput.trim(),
      };
      if (botTokenInput.trim()) {
        payload.botToken = botTokenInput.trim();
      }
      const res = await apiFetch("/api/telegram/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save config");

      setBotTokenInput("");
      showToast(
        data.bot?.username
          ? isHe
            ? `הבוט @${data.bot.username} חובר ונשמר בהצלחה!`
            : `Bot @${data.bot.username} connected successfully!`
          : isHe
            ? "הגדרות הבוט נשמרו בהצלחה"
            : "Bot settings saved",
        "success"
      );
      await fetchStatus();
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בחיבור הבוט" : "Error connecting bot"), "error");
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleToggleSetting = async (field: "autoSave" | "autoReply", nextValue: boolean) => {
    try {
      const res = await apiFetch("/api/telegram/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: nextValue }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update setting");
      setStatus((prev) => (prev ? { ...prev, [field]: nextValue } : prev));
      showToast(
        field === "autoSave"
          ? nextValue
            ? isHe ? "שמירה אוטומטית לכספת הופעלה" : "Auto-save enabled"
            : isHe ? "פרומפטים ימתינו לאישור בתיבת הקליטה" : "Manual review enabled"
          : nextValue
            ? isHe ? "מענה מפורט בטלגרם הופעל" : "Telegram auto-reply enabled"
            : isHe ? "מענה אוטומטי בטלגרם כובה" : "Telegram auto-reply disabled",
        "info"
      );
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בעדכון הגדרה" : "Failed to update"), "error");
    }
  };

  const handleDetectChatId = async () => {
    setIsDetectingChat(true);
    try {
      const res = await apiFetch("/api/telegram/detect-chat-id", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to detect chat ID");
      if (data.chatId) {
        setAllowedChatIdInput(String(data.chatId));
        showToast(
          isHe
            ? `זוהה Chat ID: ${data.chatId}${data.sender ? ` (${data.sender})` : ""} — לחץ "שמור הגדרות" לנעילה`
            : `Detected Chat ID: ${data.chatId} — click Save to lock`,
          "success"
        );
      }
    } catch (err: any) {
      showToast(err?.message || (isHe ? "לא זוהתה הודעה עדיין" : "No message detected yet"), "error");
    } finally {
      setIsDetectingChat(false);
    }
  };

  const handleRegisterWebhook = async () => {
    setIsTogglingWebhook(true);
    try {
      const res = await apiFetch("/api/telegram/webhook/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: webhookBaseUrlInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Webhook registration failed");
      showToast(isHe ? "Webhook בזמן אמת הופעל בהצלחה בטלגרם!" : "Real-time Webhook activated!", "success");
      await fetchStatus();
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בהפעלת Webhook" : "Webhook error"), "error");
    } finally {
      setIsTogglingWebhook(false);
    }
  };

  const handleRemoveWebhook = async () => {
    setIsTogglingWebhook(true);
    try {
      const res = await apiFetch("/api/telegram/webhook/remove", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove webhook");
      showToast(isHe ? "ה-Webhook הוסר — הבוט עבר למצב סנכרון ישיר" : "Webhook removed", "info");
      await fetchStatus();
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בהסרת Webhook" : "Error removing webhook"), "error");
    } finally {
      setIsTogglingWebhook(false);
    }
  };

  const handleSyncMessagesNow = async () => {
    setIsSyncingNow(true);
    try {
      await syncTaxonomyToServer();
      const res = await apiFetch("/api/telegram/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed");
      if (Array.isArray(data.inbox)) {
        setInboxItems(data.inbox);
      } else {
        await fetchInbox();
      }
      await fetchStatus();

      const count = Number(data.syncedCount || 0);
      if (count > 0) {
        showToast(
          isHe ? `נקלטו ועובדו ${count} הודעות חדשות מטלגרם!` : `Processed ${count} new Telegram messages!`,
          "success"
        );
        setActiveTab("inbox");
      } else {
        showToast(
          data.mode === "webhook"
            ? isHe
              ? "Webhook פעיל — תיבת הקליטה מעודכנת בזמן אמת"
              : "Webhook active — inbox refreshed"
            : isHe
              ? "אין הודעות חדשות בטלגרם כרגע"
              : "No new Telegram messages right now",
          "info"
        );
      }
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בסנכרון מטלגרם" : "Telegram sync error"), "error");
    } finally {
      setIsSyncingNow(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      const res = await apiFetch("/api/telegram/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removeWebhook: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Disconnect failed");
      showToast(isHe ? "הבוט נותק וה-Webhook הוסר" : "Bot disconnected", "info");
      await fetchStatus();
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בניתוק הבוט" : "Error disconnecting"), "error");
    } finally {
      setIsDisconnecting(false);
    }
  };

  // Live Smart-Intake Playground handlers
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast(isHe ? "גודל התמונה מוגבל ל-10MB" : "Max image size is 10MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      setUploadedImage({ base64, mimeType: file.type || "image/jpeg", name: file.name });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAnalyzeLive = async () => {
    if (!rawInputText.trim() && !uploadedImage) {
      showToast(isHe ? "הדבק פורמט, פרומפט גולמי או העלה תמונה לניתוח" : "Enter text or upload an image", "error");
      return;
    }
    setIsAnalyzing(true);
    setAnalysisResult(null);
    setEditableDraft(null);
    setCreateSuggestedCat(false);
    try {
      const res = await apiFetch("/api/intake/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: rawInputText,
          imageBase64: uploadedImage?.base64,
          imageMimeType: uploadedImage?.mimeType,
          folders: folders.map((f) => ({ id: f.id, name: f.name })),
          categories: categories.map((c) => ({ id: c.id, name: c.name, description: c.description })),
          tags: allTags.slice(0, 100),
          addToInbox: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      if (data.analysis) {
        setAnalysisResult(data.analysis);
        setEditableDraft(data.analysis.prompt);
        showToast(isHe ? "הפרומפט נסקר והושלם בהצלחה ב-AI!" : "Prompt analyzed & enriched!", "success");
      }
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בניתוח ה-AI" : "AI analysis error"), "error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const buildPromptPayload = (draft: EnrichedIntakePrompt, createNewCat = false): Partial<Prompt> => {
    const finalCategories = [...(draft.categories || [])];
    if (createNewCat && draft.newCategorySuggestion && onCreateCategoryByName) {
      const newCatId = onCreateCategoryByName(draft.newCategorySuggestion);
      if (newCatId && !finalCategories.includes(newCatId)) {
        finalCategories.push(newCatId);
      }
    }
    return {
      title: draft.title.trim() || (isHe ? "פרומפט חדש" : "New Prompt"),
      content: draft.content.trim(),
      description: draft.description,
      summary: draft.summary,
      type: draft.type,
      platform: draft.platform,
      language: draft.language,
      folder: draft.folder || folders[0]?.id || "personal",
      categories: finalCategories,
      tags: draft.tags,
      variables: draft.variables,
      favorite: Boolean(draft.favorite),
      ...(draft.type === "image"
        ? {
            imageModel: draft.imageModel,
            aspectRatio: draft.aspectRatio,
            negativePrompt: draft.negativePrompt,
          }
        : {}),
      ...(draft.type === "code"
        ? {
            codeLanguage: draft.codeLanguage,
            codeFramework: draft.codeFramework,
          }
        : {}),
      ...(draft.notes ? { notes: draft.notes } : {}),
    };
  };

  const handleSaveDraftToVault = async () => {
    if (!editableDraft) return;
    setIsSavingDraft(true);
    try {
      const payload = buildPromptPayload(editableDraft, createSuggestedCat);
      await onSavePrompt(payload);
      showToast(isHe ? `"${editableDraft.title}" נשמר בכספת הפרומפטים!` : "Saved to vault!", "success");
      setRawInputText("");
      setUploadedImage(null);
      setAnalysisResult(null);
      setEditableDraft(null);
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בשמירת הפרומפט" : "Save error"), "error");
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSaveInboxItem = async (item: IntakeInboxItem) => {
    setSavingItemId(item.id);
    try {
      const payload = buildPromptPayload(item.analysis.prompt, false);
      await onSavePrompt(payload);
      await apiFetch(`/api/telegram/inbox/${encodeURIComponent(item.id)}/ack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "saved" }),
      });
      showToast(isHe ? `"${item.analysis.prompt.title}" נשמר לכספת!` : "Saved to vault!", "success");
      await fetchInbox();
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בשמירה" : "Error saving item"), "error");
    } finally {
      setSavingItemId(null);
    }
  };

  const handleDismissInboxItem = async (item: IntakeInboxItem) => {
    try {
      await apiFetch(`/api/telegram/inbox/${encodeURIComponent(item.id)}/ack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "dismissed" }),
      });
      await fetchInbox();
      showToast(isHe ? "הפריט סומן כנדחה" : "Item dismissed", "info");
    } catch {
      showToast(isHe ? "שגיאה בעדכון פריט" : "Failed updating item", "error");
    }
  };

  const handleDeleteInboxItem = async (id: string) => {
    try {
      await apiFetch(`/api/telegram/inbox/${encodeURIComponent(id)}`, { method: "DELETE" });
      setInboxItems((prev) => prev.filter((item) => item.id !== id));
    } catch {
      showToast(isHe ? "שגיאה במחיקת פריט" : "Failed deleting item", "error");
    }
  };

  const handleOpenInboxInPlayground = (item: IntakeInboxItem) => {
    setRawInputText(item.analysis.prompt.content);
    setAnalysisResult(item.analysis);
    setEditableDraft({ ...item.analysis.prompt });
    setActiveTab("playground");
  };

  const handleTestBotConnection = async () => {
    setIsTestingConnection(true);
    const clientStartedAt = Date.now();
    try {
      const payload: Record<string, string> = {};
      if (botTokenInput.trim()) {
        payload.botToken = botTokenInput.trim();
      }
      const res = await apiFetch("/api/telegram/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      const clientElapsed = Date.now() - clientStartedAt;
      const checkedAt = new Date().toLocaleTimeString(isHe ? "he-IL" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const resolvedLatency = typeof data.latencyMs === "number" ? data.latencyMs : clientElapsed;

      if (!res.ok || !data.ok) {
        const errMsg = data.error || (isHe ? "בדיקת החיבור נכשלה" : "Connection test failed");
        setTestResult({
          ok: false,
          status: data.status || "error",
          latencyMs: resolvedLatency,
          error: errMsg,
          checkedAt,
        });
        setPingLogs((prev) =>
          [
            {
              id: `ping_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              timestamp: checkedAt,
              httpStatus: res.status,
              ok: false,
              statusLabel: data.status || "error",
              latencyMs: resolvedLatency,
              error: errMsg,
            },
            ...prev,
          ].slice(0, 15)
        );
        showToast(errMsg, "error");
        return;
      }

      setTestResult({
        ok: true,
        status: data.status || "online",
        latencyMs: resolvedLatency,
        bot: data.bot,
        webhookActive: data.webhookActive,
        testedUnsavedToken: data.testedUnsavedToken,
        checkedAt,
      });
      setPingLogs((prev) =>
        [
          {
            id: `ping_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            timestamp: checkedAt,
            httpStatus: res.status,
            ok: true,
            statusLabel: data.status || "online",
            latencyMs: resolvedLatency,
            botUsername: data.bot?.username || data.bot?.firstName,
          },
          ...prev,
        ].slice(0, 15)
      );
      showToast(
        isHe
          ? `חיבור תקין! @${data.bot?.username || data.bot?.firstName} פעיל (${resolvedLatency}ms)`
          : `Connected! @${data.bot?.username || data.bot?.firstName} online (${resolvedLatency}ms)`,
        "success"
      );
      if (!data.testedUnsavedToken) {
        await fetchStatus();
      }
    } catch (err: any) {
      const clientElapsed = Date.now() - clientStartedAt;
      const checkedAt = new Date().toLocaleTimeString(isHe ? "he-IL" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const errMsg = err?.message || (isHe ? "שגיאת רשת בבדיקת הבוט" : "Network error testing bot");
      setTestResult({
        ok: false,
        status: "network_error",
        latencyMs: clientElapsed,
        error: errMsg,
        checkedAt,
      });
      setPingLogs((prev) =>
        [
          {
            id: `ping_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            timestamp: checkedAt,
            httpStatus: 0,
            ok: false,
            statusLabel: "network_error",
            latencyMs: clientElapsed,
            error: errMsg,
          },
          ...prev,
        ].slice(0, 15)
      );
      showToast(errMsg, "error");
    } finally {
      setIsTestingConnection(false);
    }
  };

  const handleRotateWebhookSecret = async () => {
    setIsRotatingWebhookSecret(true);
    try {
      const res = await apiFetch("/api/telegram/webhook/rotate-secret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: webhookBaseUrlInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed rotating webhook secret");

      if (data.fromEnv) {
        showToast(
          data.message ||
            (isHe
              ? "טוקן האבטחה של ה-Webhook מנוהל דרך משתנה הסביבה בשרת"
              : "Webhook secret is managed via server env"),
          "info"
        );
        return;
      }

      if (data.secretToken) {
        setRevealedWebhookSecret(data.secretToken);
      }
      showToast(
        data.webhookReRegistered
          ? isHe
            ? "טוקן האבטחה של ה-Webhook הוחלף ועודכן אוטומטית בטלגרם!"
            : "Webhook secret rotated and updated on Telegram!"
          : isHe
            ? "נוצר טוקן אבטחה חדש ל-Webhook בהצלחה!"
            : "New secure webhook secret generated!",
        "success"
      );
      await fetchStatus();
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה בהחלפת טוקן ה-Webhook" : "Failed rotating webhook secret"), "error");
    } finally {
      setIsRotatingWebhookSecret(false);
    }
  };

  const handleRotateIntakeToken = async () => {
    setIsRotatingToken(true);
    try {
      const res = await apiFetch("/api/intake/token/rotate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed rotating token");
      if (data.fromEnv) {
        showToast(data.message || (isHe ? "הטוקן מוגדר במשתני הסביבה של השרת" : "Token managed via env"), "info");
      } else if (data.token) {
        setRevealedIntakeToken(data.token);
        showToast(isHe ? "נוצר טוקן אישי חדש ל-iOS Shortcut / Webhook" : "New intake token generated", "success");
      }
    } catch (err: any) {
      showToast(err?.message || (isHe ? "שגיאה ביצירת טוקן" : "Error generating token"), "error");
    } finally {
      setIsRotatingToken(false);
    }
  };

  const pendingInboxCount = inboxItems.filter((i) => i.status === "pending").length;
  const prevPendingInboxRef = useRef(pendingInboxCount);
  const [inboxBadgeBump, setInboxBadgeBump] = useState(0);

  useEffect(() => {
    if (pendingInboxCount > prevPendingInboxRef.current) {
      setInboxBadgeBump((k) => k + 1);
    }
    prevPendingInboxRef.current = pendingInboxCount;
  }, [pendingInboxCount]);

  const webhookHealth: "active" | "idle" | "error" =
    statusError || status?.webhookInfo?.last_error_message
      ? "error"
      : status?.connected && status?.webhookRegisteredUrl
        ? "active"
        : "idle";

  const quickEndpoint =
    status?.quickIntakeUrl ||
    (typeof window !== "undefined" ? `${window.location.origin}/api/intake/quick` : "/api/intake/quick");

  const sampleCurlCommand = `curl -X POST "${quickEndpoint}" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${revealedIntakeToken || "<YOUR_INTAKE_TOKEN>"}" \\
  -d '{"text": "תכתוב לי מייל מעקב מקצועי ללקוח אחרי פגישת הדגמה"}'`;

  return (
    <div
      dir={isHe ? "rtl" : "ltr"}
      className={compact ? "space-y-4" : "max-w-5xl mx-auto px-3 sm:px-6 py-4 sm:py-8 pb-28 md:pb-8 space-y-5 sm:space-y-6"}
    >
      {/* Top Hero Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-sky-500/10 dark:bg-sky-500/15 border border-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <Send className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className={`${compact ? "text-base" : "text-lg sm:text-xl"} font-extrabold text-slate-900 dark:text-white tracking-tight`}>
                {isHe ? "בוט טלגרם וקליטה חכמה ב-AI" : "Telegram Bot & AI Smart Intake"}
              </h1>
              {status && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                    status.connected
                      ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                      : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                  }`}
                >
                  {status.connected ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{status.bot?.username ? `@${status.bot.username}` : isHe ? "מחובר" : "Connected"}</span>
                    </>
                  ) : (
                    <span>{isHe ? "ממתין לחיבור" : "Not connected"}</span>
                  )}
                </span>
              )}

              {/* Webhook Endpoint Connection Status Indicator Badge (Active / Idle / Error) */}
              {!isLoadingStatus && (
                <span
                  title={
                    webhookHealth === "error"
                      ? status?.webhookInfo?.last_error_message || statusError || (isHe ? "שגיאה בנקודת הקצה של ה-Webhook" : "Webhook error")
                      : webhookHealth === "active"
                        ? status?.webhookRegisteredUrl || (isHe ? "Webhook פעיל ומאזין בזמן אמת" : "Webhook endpoint active")
                        : isHe
                          ? "Webhook לא פעיל — ניתן לסנכרן ישירות או להפעיל Webhook"
                          : "Webhook idle — using direct sync or awaiting activation"
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${
                    webhookHealth === "active"
                      ? "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30"
                      : webhookHealth === "error"
                        ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30"
                        : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
                  }`}
                >
                  {webhookHealth === "error" ? (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <span className="relative flex h-2 w-2 shrink-0">
                      {webhookHealth === "active" && (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                      )}
                      <span
                        className={`relative inline-flex rounded-full h-2 w-2 ${
                          webhookHealth === "active" ? "bg-sky-500" : "bg-amber-500"
                        }`}
                      />
                    </span>
                  )}
                  <span>
                    {webhookHealth === "active"
                      ? isHe ? "Webhook פעיל" : "Webhook Active"
                      : webhookHealth === "error"
                        ? isHe ? "שגיאת Webhook" : "Webhook Error"
                        : isHe ? "Webhook בהמתנה" : "Webhook Idle"}
                  </span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              {isHe
                ? "שלח כל פורמט, טקסט, צילום מסך או הודעה קולית בטלגרם — Gemini יסקור, ישלים שדות חסרים, ימיין לתיקייה ולקטגוריות שלך וישמור בכספת."
                : "Send any format, text, screenshot, or voice note on Telegram — Gemini reviews it, auto-fills missing fields, categorizes it into your vault taxonomy, and saves it."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {compact && onOpenFullPage && (
            <button
              type="button"
              onClick={onOpenFullPage}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isHe ? "פתח מסך מלא" : "Full View"}</span>
            </button>
          )}
          {status?.connected && (
            <button
              type="button"
              disabled={isSyncingNow}
              onClick={handleSyncMessagesNow}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[38px] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingNow ? "animate-spin" : ""}`} />
              <span>{isHe ? "סנכרן הודעות עכשיו" : "Sync Now"}</span>
            </button>
          )}
          <button
            type="button"
            disabled={isLoadingStatus}
            onClick={() => {
              syncTaxonomyToServer().then(() => {
                fetchStatus();
                fetchInbox();
              });
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] sm:min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
            title={isHe ? "רענן סטטוס" : "Refresh status"}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{isHe ? "רענן" : "Refresh"}</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs (44px touch targets, horizontally scrollable on small mobile) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
        {[
          { id: "connect" as SubTab, label: isHe ? "חיבור והגדרות בוט" : "Bot Connection", icon: Sliders },
          { id: "playground" as SubTab, label: isHe ? "בדיקה וקליטה חיה ב-AI" : "Live AI Intake", icon: Sparkles },
          {
            id: "inbox" as SubTab,
            label: isHe ? "תיבת קליטה" : "Intake Inbox",
            icon: Inbox,
            badge: pendingInboxCount,
          },
          { id: "shortcuts" as SubTab, label: isHe ? "שיתוף מהיר מהנייד" : "Mobile Quick-Capture", icon: Smartphone },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors border shrink-0 ${
                active
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                  : "bg-white dark:bg-[#141417] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              <AnimatePresence mode="popLayout">
                {typeof tab.badge === "number" && tab.badge > 0 && (
                  <motion.span
                    key={`${tab.id}-${inboxBadgeBump}`}
                    initial={{ scale: 0.45, opacity: 0, y: -4 }}
                    animate={{
                      scale: [0.45, 1.24, 0.92, 1.06, 1],
                      opacity: 1,
                      y: [0, -3, 0, -1, 0],
                    }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="relative inline-flex items-center"
                  >
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-md bg-sky-400 opacity-60" />
                    <span
                      className={`relative px-1.5 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${
                        active ? "bg-white/25 text-white" : "bg-sky-500 text-white"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>

      {statusError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 flex items-center gap-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{statusError}</span>
        </div>
      )}

      {/* ==================== TAB 1: BOT CONNECTION & SETTINGS ==================== */}
      {activeTab === "connect" && (
        <div className="space-y-5">
          {/* Synced Taxonomy Strip */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="p-2.5 sm:p-3.5 rounded-2xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                <FolderIcon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span className="truncate">{isHe ? "תיקיות" : "Folders"}</span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {folders.length}
              </div>
            </div>
            <div className="p-2.5 sm:p-3.5 rounded-2xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                <Layers className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                <span className="truncate">{isHe ? "קטגוריות" : "Categories"}</span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {categories.length}
              </div>
            </div>
            <div className="p-2.5 sm:p-3.5 rounded-2xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                <TagIcon className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span className="truncate">{isHe ? "עובדו" : "Processed"}</span>
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                {status?.totalProcessed ?? 0}
              </div>
            </div>
          </div>

          {/* 3-Step BotFather Setup Guide */}
          <div className="bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBotFatherGuide((v) => !v)}
              className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 text-start hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors min-h-[48px]"
            >
              <div className="flex items-center gap-2.5">
                <Bot className="w-4 h-4 text-sky-500 shrink-0" />
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  {isHe ? "מדריך חיבור מהיר (דקה אחת דרך @BotFather)" : "1-Minute Setup Guide via @BotFather"}
                </span>
              </div>
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {showBotFatherGuide ? (isHe ? "הסתר" : "Hide") : (isHe ? "הצג שלבים" : "Show steps")}
              </span>
            </button>

            {showBotFatherGuide && (
              <div className="px-4 sm:px-5 pb-4 pt-1 border-t border-slate-100 dark:border-white/5 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 space-y-1.5">
                  <div className="font-extrabold text-sky-600 dark:text-sky-400">
                    {isHe ? "שלב 1 — פתיחת בוט פרטי" : "Step 1 — Create Private Bot"}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isHe
                      ? "פתח בטלגרם את @BotFather, שלח את הפקודה /newbot, בחר שם (למשל MyPandaVault) וקבל את טוקן ה-HTTP API."
                      : "Open @BotFather in Telegram, send /newbot, pick a name, and copy the HTTP API token."}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 space-y-1.5">
                  <div className="font-extrabold text-indigo-600 dark:text-indigo-400">
                    {isHe ? "שלב 2 — חיבור ונעילה לחשבונך" : "Step 2 — Connect & Lock Chat ID"}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isHe
                      ? "הדבק את הטוקן כאן למטה ולחץ 'חבר בוט'. לאחר מכן שלח /start לבוט שלך בטלגרם ולחץ 'זהה Chat ID אוטומטית'."
                      : "Paste the token below and connect. Send /start to your bot in Telegram and click Auto-Detect Chat ID."}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 space-y-1.5">
                  <div className="font-extrabold text-emerald-600 dark:text-emerald-400">
                    {isHe ? "שלב 3 — שלח פורמט וצפה בקסם" : "Step 3 — Send Anything"}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isHe
                      ? "שלח או העבר לבוט כל טקסט, צילום מסך או הודעה קולית. הבוט ינתח עם Gemini, ישלים את כל השדות ויענה לך בסיכום מלא."
                      : "Forward any prompt, screenshot, or voice note to your bot. Gemini reviews it, completes missing fields, and replies with a summary."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Connection Form Card */}
          <form
            onSubmit={handleConnectOrSaveConfig}
            className="bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-500" />
                  <span>{isHe ? "פרטי חיבור הבוט ואבטחה" : "Bot Credentials & Security"}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {status?.tokenSource === "env"
                    ? isHe
                      ? "הטוקן מוגדר בצורה קבועה בשרת (TELEGRAM_BOT_TOKEN) ומוגן לחלוטין."
                      : "Bot token is configured persistently via server environment variable."
                    : isHe
                      ? "הטוקן נשמר בזיכרון השרת המאובטח בלבד (ללא שמירה בדפדפן). לחיבור קבוע לאחר אתחול שרת הגדר TELEGRAM_BOT_TOKEN."
                      : "Token is kept strictly in server memory (never in browser storage). For persistent production restarts set TELEGRAM_BOT_TOKEN."}
                </p>
              </div>
              {status?.maskedToken && (
                <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 self-start sm:self-auto" dir="ltr">
                  {status.maskedToken}
                </span>
              )}
            </div>

            {/* Bot Token Input */}
            {status?.tokenSource !== "env" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isHe
                    ? status?.connected
                      ? "החלף טוקן בוט (אופציונלי)"
                      : "טוקן בוט טלגרם מ-@BotFather"
                    : "Telegram Bot Token from @BotFather"}
                </label>
                <div className="relative">
                  <input
                    type={showBotToken ? "text" : "password"}
                    value={botTokenInput}
                    onChange={(e) => setBotTokenInput(e.target.value)}
                    dir="ltr"
                    autoComplete="off"
                    placeholder="1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    className="w-full pe-12 ps-3.5 py-3 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowBotToken((v) => !v)}
                    className="absolute end-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                    aria-label={showBotToken ? "הסתר טוקן" : "הצג טוקן"}
                  >
                    {showBotToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Allowed Chat ID Input */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{isHe ? "נעילה לחשבון האישי שלך (Allowed Chat ID)" : "Lock to Your Personal Chat ID"}</span>
                </label>
                {status?.connected && (
                  <button
                    type="button"
                    disabled={isDetectingChat}
                    onClick={handleDetectChatId}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-xs font-bold transition-colors"
                  >
                    {isDetectingChat ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    <span>{isHe ? "זהה Chat ID אוטומטית" : "Auto-Detect Chat ID"}</span>
                  </button>
                )}
              </div>
              <input
                type="text"
                value={allowedChatIdInput}
                onChange={(e) => setAllowedChatIdInput(e.target.value)}
                dir="ltr"
                placeholder={isHe ? "לדוגמה: 512904812 (מומלץ לאבטחה)" : "e.g. 512904812 (recommended)"}
                className="w-full px-3.5 py-3 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isHe
                  ? "מומלץ בחום: כאשר מוגדר Chat ID, הבוט יתעלם מהודעות של כל משתמש אחר בטלגרם. שלח /start לבוט כדי לקבל את ה-ID שלך."
                  : "Recommended: When set, the bot rejects messages from any other Telegram user. Send /start to your bot to get your ID."}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={isSavingConfig || (!botTokenInput.trim() && !status?.connected)}
                  className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold transition-colors"
                >
                  {isSavingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>
                    {status?.connected
                      ? isHe ? "שמור הגדרות חיבור" : "Save Connection Settings"
                      : isHe ? "חבר בוט טלגרם" : "Connect Telegram Bot"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isTestingConnection || (!botTokenInput.trim() && !status?.connected)}
                  onClick={handleTestBotConnection}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/30 disabled:opacity-50 text-sky-700 dark:text-sky-300 text-xs sm:text-sm font-bold transition-colors"
                >
                  {isTestingConnection ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
                  <span>{isHe ? "בדוק חיבור בוט" : "Test Bot Connection"}</span>
                </button>
              </div>

              {status?.connected && status.tokenSource === "session" && (
                <button
                  type="button"
                  disabled={isDisconnecting}
                  onClick={handleDisconnect}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-xs font-bold transition-colors"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>{isHe ? "נתק בוט" : "Disconnect Bot"}</span>
                </button>
              )}
            </div>

            {/* Live Test Bot Connection Result Banner */}
            {testResult && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  testResult.ok
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-700/50 text-emerald-900 dark:text-emerald-200"
                    : "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-700/50 text-rose-800 dark:text-rose-200"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {testResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-0.5 min-w-0">
                    {testResult.ok && testResult.bot ? (
                      <>
                        <div className="font-extrabold flex flex-wrap items-center gap-1.5">
                          <span>{isHe ? "סטטוס הבוט: מחובר ופעיל (Online)" : "Bot Status: Online"}</span>
                          <span className="font-mono px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200" dir="ltr">
                            @{testResult.bot.username || testResult.bot.firstName}
                          </span>
                        </div>
                        <div className="text-[11px] opacity-90 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span>{isHe ? `שם: ${testResult.bot.firstName}` : `Name: ${testResult.bot.firstName}`}</span>
                          <span dir="ltr">ID: {testResult.bot.id}</span>
                          {typeof testResult.latencyMs === "number" && (
                            <span dir="ltr">{testResult.latencyMs}ms</span>
                          )}
                          <span>
                            {testResult.webhookActive
                              ? isHe ? "מצב: Webhook בזמן אמת" : "Mode: Real-time Webhook"
                              : isHe ? "מצב: סנכרון ישיר" : "Mode: Direct Sync"}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="font-extrabold">{isHe ? "בדיקת החיבור נכשלה" : "Connection Test Failed"}</div>
                        <p className="text-[11px] opacity-90">{testResult.error}</p>
                      </>
                    )}
                  </div>
                </div>
                <span className="text-[11px] font-mono opacity-75 shrink-0 self-end sm:self-center">
                  {testResult.checkedAt}
                </span>
              </div>
            )}

            {/* Collapsible Recent Ping Log */}
            <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] overflow-hidden">
              <div className="flex items-center justify-between px-3.5 min-h-[42px]">
                <button
                  type="button"
                  onClick={() => setIsPingLogOpen((open) => !open)}
                  aria-expanded={isPingLogOpen}
                  className="flex-1 flex items-center gap-2 py-2 text-start text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      isPingLogOpen ? "rotate-180" : ""
                    }`}
                  />
                  <Clock className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span>{isHe ? "יומן בדיקות חיבור אחרונות (Ping Log)" : "Recent Ping Log"}</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-white/10 text-[10px] font-extrabold text-slate-600 dark:text-slate-300 tabular-nums">
                    {pingLogs.length}
                  </span>
                </button>
                {pingLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPingLogs([])}
                    className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                  >
                    {isHe ? "נקה" : "Clear"}
                  </button>
                )}
              </div>

              <AnimatePresence initial={false}>
                {isPingLogOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="overflow-hidden border-t border-slate-200/70 dark:border-white/5"
                  >
                    {pingLogs.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {isHe
                          ? "טרם בוצעו בדיקות חיבור בסשן זה. לחץ על 'בדוק חיבור בוט' כדי לתעד קריאת getMe."
                          : "No connection tests yet this session. Click 'Test Bot Connection' to log a getMe ping."}
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-200/60 dark:divide-white/5 max-h-52 overflow-y-auto">
                        {pingLogs.map((entry) => (
                          <div
                            key={entry.id}
                            className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white/60 dark:bg-transparent"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                dir="ltr"
                                className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-extrabold shrink-0 ${
                                  entry.ok
                                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                }`}
                              >
                                {entry.httpStatus > 0 ? `HTTP ${entry.httpStatus}` : "NET ERR"}
                              </span>
                              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {entry.ok
                                  ? entry.botUsername
                                    ? `@${entry.botUsername} · ${isHe ? "תקין" : "Online"}`
                                    : isHe ? "חיבור תקין" : "Online"
                                  : entry.error || entry.statusLabel}
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0" dir="ltr">
                              {typeof entry.latencyMs === "number" && <span>{entry.latencyMs}ms</span>}
                              <span>{entry.timestamp}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </form>

          {/* Automation Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {isHe ? "שמירה אוטומטית לכספת" : "Auto-Save to Vault"}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {isHe
                    ? "שומר אוטומטית פרומפטים חדשים מהבוט ישירות ל-Firestore. אם כבוי — ימתינו לאישורך בתיבת הקליטה."
                    : "Automatically save incoming prompts into Firestore, or hold in Inbox for review."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(status?.autoSave)}
                onClick={() => handleToggleSetting("autoSave", !(status?.autoSave ?? true))}
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  status?.autoSave ?? true ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-sm transition ${
                    status?.autoSave ?? true ? (isHe ? "-translate-x-6" : "translate-x-6") : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {isHe ? "מענה מפורט בטלגרם" : "Detailed Telegram Reply"}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {isHe
                    ? "הבוט משיב מיד בסיכום השדות שהושלמו, התיקייה, הקטגוריות, ציון האיכות וכפתורי מועדף/ביטול."
                    : "Bot replies immediately with completed fields, folder, categories, score, and action buttons."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(status?.autoReply)}
                onClick={() => handleToggleSetting("autoReply", !(status?.autoReply ?? true))}
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  status?.autoReply ?? true ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-sm transition ${
                    status?.autoReply ?? true ? (isHe ? "-translate-x-6" : "translate-x-6") : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Webhook vs Direct Sync Card */}
          <div className="bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-sky-500" />
                  <span>{isHe ? "מצב קבלת הודעות: Webhook בזמן אמת או סנכרון ישיר" : "Delivery Mode: Real-Time Webhook or Direct Sync"}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isHe
                    ? "Webhook מזרים כל הודעה מטלגרם מידית לשרת. אם האתר סגור מאחורי התחברות פרטית, השתמש בסנכרון ישיר בלחיצת כפתור."
                    : "Webhook pushes messages instantly to the server. If running behind private auth, use 1-click Direct Sync."}
                </p>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  status?.webhookRegisteredUrl
                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                {status?.webhookRegisteredUrl
                  ? isHe ? "Webhook בזמן אמת פעיל" : "Webhook Active"
                  : isHe ? "מצב סנכרון ישיר (Polling)" : "Direct Sync Mode"}
              </span>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                {isHe ? "כתובת HTTPS ציבורית של האפליקציה לרישום Webhook" : "Public HTTPS App URL for Webhook"}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  dir="ltr"
                  value={webhookBaseUrlInput}
                  onChange={(e) => setWebhookBaseUrlInput(e.target.value)}
                  placeholder="https://your-app-domain.run.app"
                  className="flex-1 px-3.5 py-2.5 text-xs font-mono rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!status?.connected || isTogglingWebhook}
                    onClick={handleRegisterWebhook}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-[40px] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    {isTogglingWebhook ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                    <span>{isHe ? "הפעל Webhook" : "Enable Webhook"}</span>
                  </button>
                  {status?.webhookRegisteredUrl && (
                    <button
                      type="button"
                      disabled={isTogglingWebhook}
                      onClick={handleRemoveWebhook}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      <span>{isHe ? "הסר" : "Remove"}</span>
                    </button>
                  )}
                </div>
              </div>
              {status?.webhookInfo?.last_error_message && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {isHe
                      ? `הערה מטלגרם: ${status.webhookInfo.last_error_message} — ניתן לעבור למצב סנכרון ישיר (הסר Webhook) ולמשוך הודעות בלחיצה.`
                      : `Telegram notice: ${status.webhookInfo.last_error_message}`}
                  </span>
                </div>
              )}

              {/* Webhook Secret Token Rotation Control */}
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/5 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{isHe ? "טוקן אבטחה ל-Webhook (Secret Token)" : "Secure Webhook Secret Token"}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {status?.webhookSecretFromEnv
                        ? isHe
                          ? "מנוהל בצורה קבועה דרך משתנה הסביבה TELEGRAM_WEBHOOK_SECRET בשרת."
                          : "Managed persistently via server environment variable TELEGRAM_WEBHOOK_SECRET."
                        : isHe
                          ? "מאמת שכל בקשת Webhook מגיעה באמת מטלגרם. החלפת הטוקן תעדכן אוטומטית את ה-Webhook הפעיל."
                          : "Verifies every webhook request genuinely comes from Telegram. Rotating auto-updates active webhooks."}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {status?.maskedWebhookSecret && !revealedWebhookSecret && (
                      <span
                        dir="ltr"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 text-[11px] font-mono text-slate-600 dark:text-slate-300"
                      >
                        {status.maskedWebhookSecret}
                      </span>
                    )}
                    {!status?.webhookSecretFromEnv && (
                      <button
                        type="button"
                        disabled={isRotatingWebhookSecret}
                        onClick={handleRotateWebhookSecret}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[38px] rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white/10 dark:hover:bg-white/15 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {isRotatingWebhookSecret ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCw className="w-3.5 h-3.5" />
                        )}
                        <span>{isHe ? "צור והחלף טוקן אבטחה" : "Generate & Rotate Secret"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {revealedWebhookSecret && (
                  <div className="flex items-center gap-2">
                    <code
                      dir="ltr"
                      className="flex-1 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-700/50 text-xs font-mono text-emerald-800 dark:text-emerald-200 overflow-x-auto"
                    >
                      {revealedWebhookSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(revealedWebhookSecret, "webhook-secret")}
                      className="inline-flex items-center justify-center gap-1 px-3 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                    >
                      {copiedKey === "webhook-secret" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{isHe ? "העתק" : "Copy"}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: LIVE AI SMART-INTAKE PLAYGROUND ==================== */}
      {activeTab === "playground" && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wand2 className="w-4 h-4 text-indigo-500" />
                  <span>{isHe ? "סריקה, הבנה והשלמת שדות אוטומטית ב-AI" : "Live AI Review & Auto-Enrichment"}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isHe
                    ? "הדבק כל פורמט חופשי, פרומפט גולמי, רעיון קצר או צילום מסך — בדיוק אותו מנוע שפועל בבוט הטלגרם."
                    : "Paste any raw text, messy draft, or upload a screenshot — powered by the exact same Gemini engine as the Telegram bot."}
                </p>
              </div>
            </div>

            {/* Quick Example Chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                {isHe ? "נסה דוגמה:" : "Try sample:"}
              </span>
              {SAMPLE_PROMPTS_HE.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setRawInputText(sample.text)}
                  className="px-3 min-h-[36px] rounded-xl bg-slate-100 hover:bg-indigo-50 dark:bg-white/5 dark:hover:bg-indigo-500/15 text-slate-700 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs font-semibold whitespace-nowrap transition-colors shrink-0"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <textarea
              rows={5}
              value={rawInputText}
              onChange={(e) => setRawInputText(e.target.value)}
              placeholder={
                isHe
                  ? "הדבק כאן כל פורמט, טיוטת פרומפט, הנחיה חלקית או הודעה מועברת... המנוע יבין את הכוונה, ישלים שדות חסרים, יזהה משתנים $(VAR) וישייך לקטגוריות ולתיקיות שלך."
                  : "Paste any raw prompt, rough note, or forwarded message here..."
              }
              className="w-full p-3.5 text-sm rounded-2xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
            />

            {/* Image attachment & Analyze action row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
                >
                  <Upload className="w-4 h-4 text-indigo-500" />
                  <span>{isHe ? "צרף צילום מסך / תמונה" : "Attach Screenshot / Image"}</span>
                </button>
                {uploadedImage && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
                    <span className="max-w-[160px] truncate">{uploadedImage.name}</span>
                    <button
                      type="button"
                      onClick={() => setUploadedImage(null)}
                      className="p-0.5 hover:text-rose-500"
                      aria-label="הסר תמונה"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={isAnalyzing || (!rawInputText.trim() && !uploadedImage)}
                onClick={handleAnalyzeLive}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold transition-colors shadow-xs"
              >
                {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {isAnalyzing
                    ? isHe ? "מנתח ומשלים שדות..." : "Analyzing & enriching..."
                    : isHe ? "סרוק, הבן והשלם שדות ב-AI" : "Review & Auto-Fill with AI"}
                </span>
              </button>
            </div>
          </div>

          {/* Enriched Result Editor & Save Card */}
          {analysisResult && editableDraft && (
            <div className="bg-white dark:bg-[#141417] border-2 border-indigo-200 dark:border-indigo-500/40 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isHe ? `ציון איכות: ${analysisResult.qualityScore}/100` : `Quality: ${analysisResult.qualityScore}/100`}</span>
                    </span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                      {editableDraft.platform} · {editableDraft.type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {analysisResult.aiReviewNotes}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isSavingDraft}
                  onClick={handleSaveDraftToVault}
                  className="inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold transition-colors shrink-0"
                >
                  {isSavingDraft ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookmarkPlus className="w-4 h-4" />}
                  <span>{isHe ? "שמור לכספת שלי" : "Save to My Vault"}</span>
                </button>
              </div>

              {/* Auto-Completed Fields Badges */}
              {analysisResult.completedFields.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {isHe ? "שדות שהושלמו אוטומטית:" : "Auto-completed:"}
                  </span>
                  {analysisResult.completedFields.map((field) => (
                    <span
                      key={field}
                      className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold"
                    >
                      ✓ {field}
                    </span>
                  ))}
                </div>
              )}

              {/* Editable Title & Folder / Platform / Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    {isHe ? "כותרת" : "Title"}
                  </label>
                  <input
                    type="text"
                    value={editableDraft.title}
                    onChange={(e) => setEditableDraft({ ...editableDraft, title: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm font-semibold rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      {isHe ? "תיקייה" : "Folder"}
                    </label>
                    <select
                      value={editableDraft.folder}
                      onChange={(e) => {
                        const f = folders.find((x) => x.id === e.target.value);
                        setEditableDraft({ ...editableDraft, folder: e.target.value, folderName: f?.name || e.target.value });
                      }}
                      className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                    >
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      {isHe ? "פלטפורמה" : "Platform"}
                    </label>
                    <select
                      value={editableDraft.platform}
                      onChange={(e) => setEditableDraft({ ...editableDraft, platform: e.target.value })}
                      className="w-full px-3 py-2.5 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                    >
                      {["ChatGPT", "Claude", "Gemini", "Midjourney", "FLUX", "DALL-E", "Cursor", "Copy.ai", "General"].map((pl) => (
                        <option key={pl} value={pl}>
                          {pl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Summary & Description */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {isHe ? "תיאור ותקציר (הושלם אוטומטית)" : "Description (Auto-filled)"}
                </label>
                <input
                  type="text"
                  value={editableDraft.description}
                  onChange={(e) => setEditableDraft({ ...editableDraft, description: e.target.value, summary: e.target.value })}
                  className="w-full px-3 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200"
                />
              </div>

              {/* Cleaned / Enriched Prompt Content */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  {isHe ? "תוכן הפרומפט המובנה (מוכן לשימוש)" : "Structured Prompt Content"}
                </label>
                <textarea
                  rows={6}
                  value={editableDraft.content}
                  onChange={(e) => setEditableDraft({ ...editableDraft, content: e.target.value })}
                  className="w-full p-3 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white resize-y"
                />
              </div>

              {/* Categories, Tags & Variables */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 space-y-2">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isHe ? "קטגוריות מותאמות" : "Matched Categories"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((cat) => {
                      const selected = editableDraft.categories.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            const next = selected
                              ? editableDraft.categories.filter((c) => c !== cat.id)
                              : [...editableDraft.categories, cat.id];
                            setEditableDraft({ ...editableDraft, categories: next });
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                            selected
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white dark:bg-[#141417] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10"
                          }`}
                        >
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                  {editableDraft.newCategorySuggestion && onCreateCategoryByName && (
                    <label className="flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createSuggestedCat}
                        onChange={(e) => setCreateSuggestedCat(e.target.checked)}
                        className="rounded border-indigo-400"
                      />
                      <span>
                        {isHe
                          ? `צור ושייך קטגוריה חדשה מומלצת: "${editableDraft.newCategorySuggestion}"`
                          : `Create & assign suggested category: "${editableDraft.newCategorySuggestion}"`}
                      </span>
                    </label>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 space-y-2">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isHe ? "תגיות ומשתנים שזוהו" : "Tags & Detected Variables"}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {editableDraft.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() =>
                            setEditableDraft({
                              ...editableDraft,
                              tags: editableDraft.tags.filter((t) => t !== tag),
                            })
                          }
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  {editableDraft.variables.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/60 dark:border-white/5">
                      <span className="text-[11px] text-slate-400">{isHe ? "משתנים:" : "Vars:"}</span>
                      {editableDraft.variables.map((v) => (
                        <span
                          key={v}
                          dir="ltr"
                          className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-bold"
                        >
                          $({v})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* AI Improvement Suggestions */}
              {analysisResult.suggestions.length > 0 && (
                <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/60 dark:border-indigo-500/20 space-y-1">
                  <div className="text-xs font-bold text-indigo-800 dark:text-indigo-300">
                    {isHe ? "המלצות AI נוספות לשדרוג:" : "AI Suggestions:"}
                  </div>
                  <ul className="list-disc list-inside text-xs text-slate-700 dark:text-slate-300 space-y-0.5">
                    {analysisResult.suggestions.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: SMART INTAKE INBOX ==================== */}
      {activeTab === "inbox" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isHe ? "תיבת קליטה והיסטוריית הודעות" : "Smart Intake Inbox"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isHe
                  ? "כל הפרומפטים שנקלטו מטלגרם או מ-Webhook מהנייד, כולל פירוט השדות שהושלמו."
                  : "All prompts captured from Telegram or Mobile Webhook, with AI-enriched metadata."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {status?.connected && (
                <button
                  type="button"
                  disabled={isSyncingNow}
                  onClick={handleSyncMessagesNow}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[38px] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingNow ? "animate-spin" : ""}`} />
                  <span>{isHe ? "משוך הודעות מטלגרם" : "Pull from Telegram"}</span>
                </button>
              )}
              <button
                type="button"
                disabled={isLoadingInbox}
                onClick={fetchInbox}
                className="inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingInbox ? "animate-spin" : ""}`} />
                <span>{isHe ? "רענן" : "Refresh"}</span>
              </button>
            </div>
          </div>

          {inboxItems.length === 0 ? (
            <div className="p-10 text-center bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl space-y-2">
              <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {isHe ? "תיבת הקליטה ריקה כרגע" : "Intake Inbox is empty"}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {isHe
                  ? "שלח הודעה לבוט הטלגרם שלך או השתמש בטאב 'בדיקה וקליטה חיה ב-AI' כדי לראות כיצד Gemini ממיין ומשלים שדות אוטומטית."
                  : "Send a message to your Telegram bot or try the Live AI Intake tab."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {inboxItems.map((item) => {
                const p = item.analysis.prompt;
                const isPending = item.status === "pending";
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[11px] font-bold">
                            {item.source === "telegram"
                              ? "Telegram"
                              : item.source === "webhook"
                                ? "Webhook"
                                : "Web"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                              item.status === "saved"
                                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : item.status === "dismissed"
                                  ? "bg-slate-100 dark:bg-white/10 text-slate-500"
                                  : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {item.status === "saved"
                              ? isHe ? "נשמר לכספת ✓" : "Saved ✓"
                              : item.status === "dismissed"
                                ? isHe ? "נדחה" : "Dismissed"
                                : isHe ? "ממתין לשמירה" : "Pending"}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(item.receivedAt).toLocaleString(isHe ? "he-IL" : "en-US")}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{p.title}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{p.description || p.summary}</p>
                      </div>

                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 shrink-0 self-start">
                        {item.analysis.qualityScore}/100
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold">
                        📁 {p.folderName}
                      </span>
                      {p.categoryNames.map((cn) => (
                        <span
                          key={cn}
                          className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 font-semibold"
                        >
                          {cn}
                        </span>
                      ))}
                      {p.tags.slice(0, 5).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/5">
                      {isPending && (
                        <button
                          type="button"
                          disabled={savingItemId === item.id}
                          onClick={() => handleSaveInboxItem(item)}
                          className="inline-flex items-center gap-1.5 px-4 min-h-[44px] sm:min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                        >
                          {savingItemId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <BookmarkPlus className="w-3.5 h-3.5" />
                          )}
                          <span>{isHe ? "שמור לכספת" : "Save to Vault"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenInboxInPlayground(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[36px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>{isHe ? "ערוך ובדוק" : "Edit & Review"}</span>
                      </button>
                      {isPending && (
                        <button
                          type="button"
                          onClick={() => handleDismissInboxItem(item)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[36px] rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white text-xs font-semibold"
                        >
                          <span>{isHe ? "דחה" : "Dismiss"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteInboxItem(item.id)}
                        className="ms-auto inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        aria-label={isHe ? "מחק פריט" : "Delete item"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4: MOBILE QUICK-CAPTURE (iOS SHORTCUT / PWA / WEBHOOK) ==================== */}
      {activeTab === "shortcuts" && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#141417] border border-slate-200 dark:border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-indigo-500" />
                <span>{isHe ? "שיתוף מהיר מהנייד (iOS Shortcut, Android PWA, Zapier/Make)" : "Mobile Quick-Capture & Webhook API"}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {isHe
                  ? "בנוסף לטלגרם, ניתן לשלוח כל טקסט מסומן באייפון (דרך Apple Shortcuts) או באנדרואיד (דרך תפריט השיתוף של האפליקציה המותקנת) ישירות למנוע הסריקה של Gemini."
                  : "In addition to Telegram, capture text directly from iPhone Share Sheet (Apple Shortcuts), Android PWA Share Target, or automation tools."}
              </p>
            </div>

            {/* Endpoint URL */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isHe ? "כתובת Webhook לקליטה חכמה (POST)" : "Smart Intake Webhook Endpoint (POST)"}
              </label>
              <div className="flex items-center gap-2">
                <code
                  dir="ltr"
                  className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0d0d10] border border-slate-200 dark:border-white/10 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto"
                >
                  {quickEndpoint}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(quickEndpoint, "endpoint")}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold shrink-0"
                >
                  {copiedKey === "endpoint" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  <span>{isHe ? "העתק" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Personal Token Generation */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {isHe ? "טוקן אימות אישי ל-Webhook (Bearer Token)" : "Personal Webhook Bearer Token"}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {status?.intakeTokenFromEnv
                      ? isHe
                        ? "מוגדר קבוע במשתנה הסביבה INTAKE_WEBHOOK_TOKEN בשרת."
                        : "Configured via INTAKE_WEBHOOK_TOKEN env var."
                      : isHe
                        ? "לחץ להנפקת טוקן אישי מאובטח לשימוש ב-Apple Shortcuts / Make."
                        : "Generate a fresh personal token for Apple Shortcuts or Make."}
                  </p>
                </div>
                {!status?.intakeTokenFromEnv && (
                  <button
                    type="button"
                    disabled={isRotatingToken}
                    onClick={handleRotateIntakeToken}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    {isRotatingToken ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                    <span>{revealedIntakeToken ? (isHe ? "החלף טוקן" : "Rotate Token") : (isHe ? "הנפק טוקן אישי" : "Generate Token")}</span>
                  </button>
                )}
              </div>

              {revealedIntakeToken && (
                <div className="flex items-center gap-2">
                  <code
                    dir="ltr"
                    className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#0d0d10] border border-indigo-200 dark:border-indigo-500/30 text-xs font-mono text-indigo-700 dark:text-indigo-300 overflow-x-auto"
                  >
                    {revealedIntakeToken}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(revealedIntakeToken, "token")}
                    className="inline-flex items-center justify-center px-3 min-h-[38px] rounded-lg bg-indigo-600 text-white text-xs font-bold"
                  >
                    {copiedKey === "token" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}
            </div>

            {/* Sample cURL & Apple Shortcuts Recipe */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isHe ? "דוגמת קריאה (cURL / iOS Shortcut — Get Contents of URL)" : "Sample Request (cURL / iOS Shortcut)"}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(sampleCurlCommand, "curl")}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {copiedKey === "curl" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isHe ? "העתק פקודה" : "Copy command"}</span>
                </button>
              </div>
              <pre
                dir="ltr"
                className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed"
              >
                {sampleCurlCommand}
              </pre>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/40 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
              <div className="font-extrabold">
                {isHe ? "📱 שיתוף ישיר באנדרואיד (PWA Share Target פעיל)" : "📱 Android Direct Share (PWA Share Target Ready)"}
              </div>
              <p className="leading-relaxed">
                {isHe
                  ? "כאשר PandaPrompt מותקנת כאפליקציה על מסך הבית, ניתן לסמן כל טקסט בכל אפליקציה ← 'שתף' ← 'PandaPrompt', והמערכת תפתח אוטומטית את הסורק החכם עם הטקסט מוכן להשלמת שדות ושמירה."
                  : "When installed as a PWA, share any text from any app directly to PandaPrompt to open the Smart Intake analyzer pre-filled."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
