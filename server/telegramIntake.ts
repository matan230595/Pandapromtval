import crypto from "crypto";
import type express from "express";
import { GoogleGenAI, Type } from "@google/genai";

export interface TaxonomyFolder {
  id: string;
  name: string;
}

export interface TaxonomyCategory {
  id: string;
  name: string;
  description?: string;
}

export interface UserTaxonomyContext {
  folders: TaxonomyFolder[];
  categories: TaxonomyCategory[];
  tags: string[];
  updatedAt: string;
}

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

interface TelegramBotMeta {
  id: number;
  username: string;
  firstName: string;
}

interface TelegramRuntimeState {
  sessionToken: string | null;
  botMeta: TelegramBotMeta | null;
  allowedChatId: string;
  webhookSecret: string;
  webhookRegisteredUrl: string | null;
  intakeToken: string;
  autoSave: boolean;
  autoReply: boolean;
  lastUpdateId: number;
  taxonomy: UserTaxonomyContext;
  inbox: IntakeInboxItem[];
  processedUpdateIds: Set<number>;
  stats: {
    totalProcessed: number;
    lastReceivedAt: string | null;
  };
}

export interface RegisterTelegramIntakeDeps {
  app: express.Application;
  authMiddleware: express.RequestHandler;
  rateLimiter: express.RequestHandler;
  getGeminiClient: (req?: express.Request) => GoogleGenAI;
  cleanAndParseJson: <T>(rawText: string | undefined | null, fallback: T) => T;
  withGeminiRetry: <T>(operation: () => Promise<T>, maxRetries?: number, initialDelayMs?: number) => Promise<T>;
}

const DEFAULT_CATEGORIES: TaxonomyCategory[] = [
  { id: "cat-coding", name: "פיתוח ותכנות" },
  { id: "cat-writing", name: "כתיבה ותוכן" },
  { id: "cat-marketing", name: "שיווק ופרסום" },
  { id: "cat-art", name: "אמנות ותמונות AI" },
  { id: "cat-research", name: "מחקר וניתוח" },
  { id: "cat-productivity", name: "פרודוקטיביות ועסקים" },
];

const DEFAULT_FOLDERS: TaxonomyFolder[] = [
  { id: "work", name: "עבודה" },
  { id: "writing", name: "כתיבה" },
  { id: "personal", name: "אישי" },
];

function timingSafeEqualStr(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function maskToken(token: string | null): string | null {
  if (!token) return null;
  if (token.length <= 12) return "••••••••";
  return `${token.slice(0, 6)}••••••${token.slice(-4)}`;
}

function extractVariablesFromText(text: string): string[] {
  const vars = new Set<string>();
  const dollarMatches = text.matchAll(/\$\(([^)\n]{1,64})\)/g);
  for (const m of dollarMatches) {
    const clean = m[1].trim();
    if (clean) vars.add(clean);
  }
  const braceMatches = text.matchAll(/\{\{([^}\n]{1,64})\}\}/g);
  for (const m of braceMatches) {
    const clean = m[1].trim();
    if (clean) vars.add(clean);
  }
  return Array.from(vars).slice(0, 30);
}

function escapeTelegramHtml(input: string): string {
  return String(input || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function registerTelegramIntakeRoutes({
  app,
  authMiddleware,
  rateLimiter,
  getGeminiClient,
  cleanAndParseJson,
  withGeminiRetry,
}: RegisterTelegramIntakeDeps) {
  const state: TelegramRuntimeState = {
    sessionToken: null,
    botMeta: null,
    allowedChatId: (process.env.TELEGRAM_ALLOWED_CHAT_ID || "").trim(),
    webhookSecret:
      (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim() ||
      crypto.randomBytes(20).toString("hex"),
    webhookRegisteredUrl: null,
    intakeToken:
      (process.env.INTAKE_WEBHOOK_TOKEN || "").trim() ||
      crypto.randomBytes(24).toString("hex"),
    autoSave: true,
    autoReply: true,
    lastUpdateId: 0,
    taxonomy: {
      folders: DEFAULT_FOLDERS,
      categories: DEFAULT_CATEGORIES,
      tags: [],
      updatedAt: new Date().toISOString(),
    },
    inbox: [],
    processedUpdateIds: new Set<number>(),
    stats: {
      totalProcessed: 0,
      lastReceivedAt: null,
    },
  };

  function getActiveBotToken(): string | null {
    const envToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
    if (envToken) return envToken;
    return state.sessionToken;
  }

  function isTokenFromEnv(): boolean {
    return Boolean((process.env.TELEGRAM_BOT_TOKEN || "").trim());
  }

  function getPublicBaseUrl(req?: express.Request): string {
    const configured = (process.env.APP_URL || "").trim().replace(/\/$/, "");
    if (configured && configured !== "MY_APP_URL" && /^https?:\/\//i.test(configured)) {
      return configured;
    }
    if (req) {
      const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
        .split(",")[0]
        .trim();
      const host = String(req.headers["x-forwarded-host"] || req.get("host") || "")
        .split(",")[0]
        .trim();
      if (host) {
        return `${proto}://${host}`.replace(/\/$/, "");
      }
    }
    return "";
  }

  async function callTelegramApi<T = any>(
    token: string,
    method: string,
    body?: Record<string, any>
  ): Promise<{ ok: boolean; result?: T; description?: string; error_code?: number }> {
    const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/${method}`;
    const res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }));
    return data;
  }

  async function downloadTelegramFile(
    token: string,
    fileId: string,
    maxBytes = 10 * 1024 * 1024
  ): Promise<{ base64: string; filePath: string } | null> {
    const fileInfo = await callTelegramApi<{ file_path?: string; file_size?: number }>(
      token,
      "getFile",
      { file_id: fileId }
    );
    if (!fileInfo.ok || !fileInfo.result?.file_path) return null;
    if (fileInfo.result.file_size && fileInfo.result.file_size > maxBytes) {
      throw new Error("הקובץ גדול מדי לעיבוד אוטומטי (מקסימום 10MB).");
    }
    const safePath = fileInfo.result.file_path.replace(/^\/+/, "");
    const downloadUrl = `https://api.telegram.org/file/bot${encodeURIComponent(token)}/${safePath}`;
    const res = await fetch(downloadUrl, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength > maxBytes) {
      throw new Error("הקובץ חורג ממגבלת הגודל המותרת.");
    }
    return {
      base64: Buffer.from(arrayBuf).toString("base64"),
      filePath: safePath,
    };
  }

  async function ensureBotMeta(token: string): Promise<TelegramBotMeta | null> {
    if (state.botMeta) return state.botMeta;
    try {
      const me = await callTelegramApi<any>(token, "getMe");
      if (me.ok && me.result) {
        state.botMeta = {
          id: me.result.id,
          username: me.result.username || "",
          firstName: me.result.first_name || "PandaPrompt Bot",
        };
        return state.botMeta;
      }
    } catch {
      // ignore transient check failures
    }
    return null;
  }

  async function analyzeAndEnrichPrompt(params: {
    rawText: string;
    imageBase64?: string;
    imageMimeType?: string;
    audioBase64?: string;
    audioMimeType?: string;
    taxonomy?: Partial<UserTaxonomyContext>;
    req?: express.Request;
  }): Promise<SmartIntakeAnalysisResult> {
    const ai = getGeminiClient(params.req);

    let effectiveText = (params.rawText || "").trim().slice(0, 25000);
    let voiceTranscribed = false;

    // Transcribe audio if a Telegram voice note or audio attachment was sent
    if (params.audioBase64) {
      const transcriptionRes = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: [
            {
              inlineData: {
                data: params.audioBase64!,
                mimeType: params.audioMimeType || "audio/ogg",
              },
            },
            {
              text: "Transcribe this voice recording accurately (Hebrew or English). Return ONLY the exact transcription without extra explanations.",
            },
          ],
        })
      );
      const transcript = (transcriptionRes.text || "").trim();
      if (transcript) {
        voiceTranscribed = true;
        effectiveText = effectiveText
          ? `${effectiveText}\n\n[תמלול הודעה קולית]:\n${transcript}`
          : transcript;
      }
    }

    if (!effectiveText && !params.imageBase64) {
      throw new Error("לא התקבל טקסט, תמונה או הקלטה לניתוח.");
    }

    const activeFolders =
      params.taxonomy?.folders && params.taxonomy.folders.length > 0
        ? params.taxonomy.folders.slice(0, 40)
        : state.taxonomy.folders;
    const activeCategories =
      params.taxonomy?.categories && params.taxonomy.categories.length > 0
        ? params.taxonomy.categories.slice(0, 40)
        : state.taxonomy.categories;
    const knownTags =
      params.taxonomy?.tags && params.taxonomy.tags.length > 0
        ? params.taxonomy.tags.slice(0, 60)
        : state.taxonomy.tags;

    const instruction = `You are the core AI Smart-Intake Architect for PandaPrompt (an advanced Hebrew/English AI prompt vault).
The user just sent a raw message, forwarded prompt, rough idea, format, or screenshot.

Your mission is to:
1. Deeply understand the input and transform/clean it into a structured, ready-to-use prompt entry.
2. Automatically FILL IN ALL MISSING FIELDS intelligently:
   - "title": Crisp, memorable Hebrew title (3-8 words) describing the prompt's purpose.
   - "content": The clean, complete, reusable prompt template. Preserve the original prompt's language and intent. If it's a rough idea or missing structure, polish it lightly and convert variable placeholders into $(VARIABLE_NAME) syntax where helpful. If an image/screenshot was provided, extract or engineer the prompt from the image.
   - "description": Concise 1-2 sentence explanation in Hebrew of what this prompt achieves and when to use it.
   - "summary": Single short sentence in Hebrew summarizing the core value.
   - "type": Strictly one of "text", "image", or "code".
   - "platform": Best matching AI platform (e.g., "ChatGPT", "Claude", "Gemini", "Midjourney", "FLUX", "Cursor", "Perplexity", or "General").
   - "language": "he" if the prompt content is primarily Hebrew, otherwise "en".
   - "folderId": MUST be the single best matching folder 'id' strictly from Available Folders below.
   - "categoryIds": 1 to 2 matching category 'id's strictly from Available Categories below.
   - "newCategorySuggestion": Empty string "" if existing categories fit well; otherwise suggest a concise Hebrew category name.
   - "tags": 3 to 6 concise, high-signal tags (no '#' prefix). Prefer reusing matching tags from Known User Tags when relevant.
   - "variables": Array of dynamic placeholder variable names found or created inside "content" (without $() wrapper).
   - "imageModel": Only if type === "image" (e.g. "Midjourney v6", "FLUX.1", "Imagen 3"), else "".
   - "aspectRatio": Only if type === "image" (e.g. "16:9", "1:1", "9:16"), else "".
   - "negativePrompt": Only if type === "image", else "".
   - "codeLanguage": Only if type === "code" (e.g. "TypeScript", "Python", "SQL"), else "".
   - "codeFramework": Only if type === "code" (e.g. "React", "Next.js", "FastAPI"), else "".
   - "completedFields": Array of concise Hebrew labels listing the fields you inferred or completed automatically (e.g. ["כותרת", "תיאור", "קטגוריה", "תיקייה", "תגיות", "פלטפורמה", "משתנים דינמיים"]).
   - "aiReviewNotes": 1-2 short sentences in Hebrew explaining what you understood, what missing fields you filled in, and why you chose this folder/category.
   - "qualityScore": Integer 0-100 rating the prompt's clarity and reusability.
   - "suggestions": 1-3 short actionable Hebrew tips to make the prompt even stronger.

Available Folders: ${JSON.stringify(activeFolders)}
Available Categories: ${JSON.stringify(activeCategories)}
Known User Tags: ${JSON.stringify(knownTags)}`;

    const parts: any[] = [{ text: instruction }];
    if (params.imageBase64) {
      parts.push({
        inlineData: {
          data: params.imageBase64,
          mimeType: params.imageMimeType || "image/jpeg",
        },
      });
    }
    parts.push({
      text: effectiveText
        ? `Raw user message / prompt to analyze:\n"""\n${effectiveText}\n"""`
        : "Analyze the attached image/screenshot and extract or create a structured reusable prompt template.",
    });

    const requestConfig = {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          content: { type: Type.STRING },
          description: { type: Type.STRING },
          summary: { type: Type.STRING },
          type: { type: Type.STRING },
          platform: { type: Type.STRING },
          language: { type: Type.STRING },
          folderId: { type: Type.STRING },
          categoryIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          newCategorySuggestion: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          variables: { type: Type.ARRAY, items: { type: Type.STRING } },
          imageModel: { type: Type.STRING },
          aspectRatio: { type: Type.STRING },
          negativePrompt: { type: Type.STRING },
          codeLanguage: { type: Type.STRING },
          codeFramework: { type: Type.STRING },
          completedFields: { type: Type.ARRAY, items: { type: Type.STRING } },
          aiReviewNotes: { type: Type.STRING },
          qualityScore: { type: Type.INTEGER },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          "title",
          "content",
          "description",
          "type",
          "platform",
          "folderId",
          "categoryIds",
          "tags",
          "completedFields",
          "aiReviewNotes",
        ],
      },
    };

    let response;
    try {
      response = await withGeminiRetry(
        () =>
          ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: parts,
            config: requestConfig,
          }),
        2,
        800
      );
    } catch {
      response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: parts,
        config: requestConfig,
      });
    }

    const parsed = cleanAndParseJson<Record<string, any>>(response.text, {});

    const cleanContent = String(parsed.content || effectiveText || "").trim().slice(0, 50000);
    const cleanType: "text" | "image" | "code" =
      parsed.type === "image" || parsed.type === "code" ? parsed.type : "text";
    const cleanLanguage: "he" | "en" =
      parsed.language === "en" ? "en" : /[\u0590-\u05FF]/.test(cleanContent) ? "he" : "en";

    const matchedFolder =
      activeFolders.find((f) => f.id === parsed.folderId) ||
      activeFolders.find(
        (f) => f.name.toLowerCase() === String(parsed.folderId || "").toLowerCase()
      ) ||
      activeFolders[0] || { id: "work", name: "עבודה" };

    const validCategoryIds = Array.isArray(parsed.categoryIds)
      ? Array.from(
          new Set(
            parsed.categoryIds
              .map((cid: unknown) => {
                const str = String(cid || "").trim();
                const found =
                  activeCategories.find((c) => c.id === str) ||
                  activeCategories.find((c) => c.name.toLowerCase() === str.toLowerCase());
                return found ? found.id : null;
              })
              .filter(Boolean) as string[]
          )
        ).slice(0, 3)
      : [];

    const categoryNames = validCategoryIds.map(
      (cid) => activeCategories.find((c) => c.id === cid)?.name || cid
    );

    const cleanTags = Array.isArray(parsed.tags)
      ? Array.from(
          new Set(
            parsed.tags
              .map((t: unknown) => String(t || "").replace(/^#/, "").trim().slice(0, 60))
              .filter(Boolean)
          )
        ).slice(0, 8)
      : [];

    const extractedVars = Array.from(
      new Set([
        ...extractVariablesFromText(cleanContent),
        ...(Array.isArray(parsed.variables)
          ? parsed.variables
              .map((v: unknown) => String(v || "").replace(/^\$\(|\)$/g, "").trim().slice(0, 64))
              .filter(Boolean)
          : []),
      ])
    ).slice(0, 30);

    const completedFields: string[] = Array.isArray(parsed.completedFields)
      ? parsed.completedFields.map((f: unknown) => String(f || "").trim()).filter(Boolean).slice(0, 12)
      : ["כותרת", "תיאור", "קטגוריה", "תיקייה", "תגיות", "פלטפורמה"];

    if (voiceTranscribed && !completedFields.includes("תמלול קולי")) {
      completedFields.unshift("תמלול קולי");
    }
    if (params.imageBase64 && !completedFields.includes("ניתוח תמונה")) {
      completedFields.unshift("ניתוח תמונה");
    }

    const enrichedPrompt: EnrichedIntakePrompt = {
      title: String(parsed.title || "פרומפט חדש מקליטה חכמה").trim().slice(0, 200),
      content: cleanContent,
      description: String(parsed.description || "").trim().slice(0, 3000),
      summary: String(parsed.summary || parsed.description || "").trim().slice(0, 3000),
      type: cleanType,
      platform: String(parsed.platform || "General").trim().slice(0, 80),
      language: cleanLanguage,
      folder: matchedFolder.id,
      folderName: matchedFolder.name,
      categories: validCategoryIds,
      categoryNames,
      ...(parsed.newCategorySuggestion && String(parsed.newCategorySuggestion).trim()
        ? { newCategorySuggestion: String(parsed.newCategorySuggestion).trim().slice(0, 80) }
        : {}),
      tags: cleanTags,
      variables: extractedVars,
      favorite: false,
      ...(cleanType === "image" && parsed.imageModel
        ? { imageModel: String(parsed.imageModel).slice(0, 80) }
        : {}),
      ...(cleanType === "image" && parsed.aspectRatio
        ? { aspectRatio: String(parsed.aspectRatio).slice(0, 32) }
        : {}),
      ...(cleanType === "image" && parsed.negativePrompt
        ? { negativePrompt: String(parsed.negativePrompt).slice(0, 1000) }
        : {}),
      ...(cleanType === "code" && parsed.codeLanguage
        ? { codeLanguage: String(parsed.codeLanguage).slice(0, 64) }
        : {}),
      ...(cleanType === "code" && parsed.codeFramework
        ? { codeFramework: String(parsed.codeFramework).slice(0, 64) }
        : {}),
      notes: String(parsed.aiReviewNotes || "").trim().slice(0, 1500),
    };

    return {
      prompt: enrichedPrompt,
      completedFields,
      aiReviewNotes: String(
        parsed.aiReviewNotes ||
          "הפרומפט נסקר ע\"י Gemini, שדות חסרים הושלמו והוא שויך לתיקייה ולקטגוריות המתאימות."
      ).slice(0, 1000),
      qualityScore: Math.min(100, Math.max(0, Number(parsed.qualityScore) || 82)),
      suggestions: Array.isArray(parsed.suggestions)
        ? parsed.suggestions.map((s: unknown) => String(s || "").trim()).filter(Boolean).slice(0, 4)
        : [],
    };
  }

  function pushInboxItem(item: IntakeInboxItem) {
    state.inbox.unshift(item);
    if (state.inbox.length > 100) {
      state.inbox = state.inbox.slice(0, 100);
    }
    state.stats.totalProcessed += 1;
    state.stats.lastReceivedAt = item.receivedAt;
  }

  async function processTelegramUpdate(
    token: string,
    update: any
  ): Promise<{ handled: boolean; item?: IntakeInboxItem; info?: string }> {
    const updateId = typeof update?.update_id === "number" ? update.update_id : null;
    if (updateId !== null) {
      if (state.processedUpdateIds.has(updateId)) {
        return { handled: false, info: "duplicate_update" };
      }
      state.processedUpdateIds.add(updateId);
      if (state.processedUpdateIds.size > 500) {
        const first = state.processedUpdateIds.values().next().value;
        if (typeof first === "number") state.processedUpdateIds.delete(first);
      }
      if (updateId >= state.lastUpdateId) {
        state.lastUpdateId = updateId + 1;
      }
    }

    // Handle inline keyboard callbacks (Favorite / Undo)
    if (update?.callback_query) {
      const cb = update.callback_query;
      const chatId = String(cb.message?.chat?.id || "");
      const data = String(cb.data || "");

      if (state.allowedChatId && chatId !== state.allowedChatId) {
        await callTelegramApi(token, "answerCallbackQuery", {
          callback_query_id: cb.id,
          text: "אין הרשאה לבצע פעולה זו.",
          show_alert: true,
        }).catch(() => {});
        return { handled: true, info: "unauthorized_callback" };
      }

      if (data.startsWith("dismiss:")) {
        const itemId = data.slice("dismiss:".length);
        const target = state.inbox.find((i) => i.id === itemId);
        if (target) target.status = "dismissed";
        await callTelegramApi(token, "answerCallbackQuery", {
          callback_query_id: cb.id,
          text: "הפרומפט בוטל והוסר מתיבת הקליטה.",
        }).catch(() => {});
        if (cb.message?.message_id) {
          await callTelegramApi(token, "editMessageText", {
            chat_id: chatId,
            message_id: cb.message.message_id,
            text: "🗑️ השמירה בוטלה בהצלחה.",
          }).catch(() => {});
        }
        return { handled: true, info: "dismissed" };
      }

      if (data.startsWith("fav:")) {
        const itemId = data.slice("fav:".length);
        const target = state.inbox.find((i) => i.id === itemId);
        if (target) {
          target.analysis.prompt.favorite = !target.analysis.prompt.favorite;
        }
        await callTelegramApi(token, "answerCallbackQuery", {
          callback_query_id: cb.id,
          text: target?.analysis.prompt.favorite
            ? "⭐ סומן כמועדף!"
            : "הוסר מהמועדפים",
        }).catch(() => {});
        return { handled: true, info: "toggled_favorite" };
      }

      return { handled: false };
    }

    const msg = update?.message || update?.edited_message;
    if (!msg || !msg.chat?.id) return { handled: false };

    const chatId = String(msg.chat.id);
    const senderName = [msg.from?.first_name, msg.from?.last_name]
      .filter(Boolean)
      .join(" ") || msg.from?.username || "Telegram User";
    const textBody = String(msg.text || msg.caption || "").trim();

    // Always allow /start so user can easily discover their own Chat ID during initial setup
    if (textBody.startsWith("/start")) {
      const lockNote = state.allowedChatId
        ? state.allowedChatId === chatId
          ? "✅ החשבון שלך מאומת ומחובר ל-PandaPrompt!"
          : "⚠️ הבוט נעול כרגע ל-Chat ID אחר."
        : "💡 העתק את ה-Chat ID שלך למסך ההגדרות באפליקציה כדי לנעול את הבוט רק אליך.";

      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `🐼 <b>ברוך הבא לבוט הקליטה החכמה של PandaPrompt!</b>\n\n` +
          `🆔 ה-Chat ID שלך: <code>${escapeTelegramHtml(chatId)}</code>\n` +
          `${lockNote}\n\n` +
          `<b>איך עובדים איתי?</b>\n` +
          `• שלח או העבר (Forward) כל פרומפט, רעיון, טקסט או פורמט\n` +
          `• שלח צילום מסך של פרומפט או תמונה להשראה\n` +
          `• שלח הודעה קולית (בעברית או באנגלית)\n\n` +
          `אני אסקור את ההודעה עם Gemini, אשלים שדות חסרים (כותרת, תיאור, משתנים, פלטפורמה), אשייך לתיקייה ולקטגוריות שלך ואשמור אוטומטית למערכת!`,
      }).catch(() => {});
      return { handled: true, info: "start_command" };
    }

    // Strict authorization check once allowedChatId is configured
    if (state.allowedChatId && chatId !== state.allowedChatId) {
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        text: "🔒 בוט זה אישי ומוגן. אין לך הרשאה לשמור פרומפטים בחשבון זה.",
      }).catch(() => {});
      return { handled: true, info: "unauthorized_chat" };
    }

    if (textBody.startsWith("/status")) {
      const pendingCount = state.inbox.filter((i) => i.status === "pending").length;
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `📊 <b>סטטוס PandaPrompt Bot</b>\n` +
          `• מצב שמירה: ${state.autoSave ? "אוטומטית לכספת" : "ממתין לאישור באפליקציה"}\n` +
          `• תיקיות מסונכרנות: ${state.taxonomy.folders.length}\n` +
          `• קטגוריות מסונכרנות: ${state.taxonomy.categories.length}\n` +
          `• עובדו בסשן הנוכחי: ${state.stats.totalProcessed}\n` +
          `• ממתינים לסנכרון באפליקציה: ${pendingCount}`,
      }).catch(() => {});
      return { handled: true, info: "status_command" };
    }

    if (textBody.startsWith("/categories")) {
      const catList = state.taxonomy.categories
        .map((c) => `• ${escapeTelegramHtml(c.name)}`)
        .join("\n");
      const folderList = state.taxonomy.folders
        .map((f) => `• ${escapeTelegramHtml(f.name)}`)
        .join("\n");
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `📂 <b>התיקיות שלך:</b>\n${folderList || "—"}\n\n` +
          `🏷️ <b>הקטגוריות שלך:</b>\n${catList || "—"}`,
      }).catch(() => {});
      return { handled: true, info: "categories_command" };
    }

    if (textBody.startsWith("/help")) {
      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `🤖 <b>פקודות ויכולות הבוט:</b>\n` +
          `• שלח כל טקסט / הודעה מועברת → ניתוח, השלמת שדות וסיווג אוטומטי\n` +
          `• שלח תמונה / צילום מסך → חילוץ ויצירת פרומפט מהתמונה\n` +
          `• שלח הודעה קולית → תמלול אוטומטי והפיכה לפרומפט מובנה\n` +
          `• /status — בדיקת סטטוס החיבור\n` +
          `• /categories — הצגת התיקיות והקטגוריות המסונכרנות\n` +
          `• /start — הצגת ה-Chat ID שלך`,
      }).catch(() => {});
      return { handled: true, info: "help_command" };
    }

    // Check if there's text, photo, or voice/audio to process
    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;
    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;

    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      const largest = msg.photo[msg.photo.length - 1];
      const downloaded = await downloadTelegramFile(token, largest.file_id);
      if (downloaded) {
        imageBase64 = downloaded.base64;
        imageMimeType = downloaded.filePath.endsWith(".png") ? "image/png" : "image/jpeg";
      }
    } else if (msg.voice?.file_id || msg.audio?.file_id) {
      const media = msg.voice || msg.audio;
      const downloaded = await downloadTelegramFile(token, media.file_id);
      if (downloaded) {
        audioBase64 = downloaded.base64;
        audioMimeType = media.mime_type || "audio/ogg";
      }
    }

    if (!textBody && !imageBase64 && !audioBase64) {
      return { handled: false, info: "unsupported_message_type" };
    }

    // Show typing indicator immediately
    await callTelegramApi(token, "sendChatAction", {
      chat_id: chatId,
      action: "typing",
    }).catch(() => {});

    const analysis = await analyzeAndEnrichPrompt({
      rawText: textBody,
      imageBase64,
      imageMimeType,
      audioBase64,
      audioMimeType,
    });

    const intakeItem: IntakeInboxItem = {
      id: `tg_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      source: "telegram",
      status: "pending",
      rawInputPreview: (textBody || (imageBase64 ? "[תמונה / צילום מסך]" : "[הודעה קולית]")).slice(0, 240),
      telegramChatId: chatId,
      telegramMessageId: msg.message_id,
      telegramSenderName: senderName,
      analysis,
      receivedAt: new Date().toISOString(),
    };

    pushInboxItem(intakeItem);

    if (state.autoReply) {
      const p = analysis.prompt;
      const tagsPreview = p.tags.length > 0 ? p.tags.map((t) => `#${t.replace(/\s+/g, "_")}`).join(" ") : "—";
      const catsPreview = p.categoryNames.length > 0 ? p.categoryNames.join(", ") : p.newCategorySuggestion || "כללי";
      const completedPreview = analysis.completedFields.join(" · ");

      await callTelegramApi(token, "sendMessage", {
        chat_id: chatId,
        reply_to_message_id: msg.message_id,
        parse_mode: "HTML",
        text:
          `✅ <b>הפרומפט נסקר ועובד בהצלחה!</b>\n\n` +
          `📌 <b>כותרת:</b> ${escapeTelegramHtml(p.title)}\n` +
          `📁 <b>תיקייה:</b> ${escapeTelegramHtml(p.folderName)}\n` +
          `🏷️ <b>קטגוריות:</b> ${escapeTelegramHtml(catsPreview)}\n` +
          `🤖 <b>פלטפורמה:</b> ${escapeTelegramHtml(p.platform)} (${p.type})\n` +
          `🔖 <b>תגיות:</b> ${escapeTelegramHtml(tagsPreview)}\n` +
          `✨ <b>שדות שהושלמו אוטומטית:</b> ${escapeTelegramHtml(completedPreview)}\n` +
          `⭐ <b>ציון איכות:</b> ${analysis.qualityScore}/100\n\n` +
          `💡 <i>${escapeTelegramHtml(analysis.aiReviewNotes)}</i>\n\n` +
          `${state.autoSave ? "🔄 הפרומפט יישמר אוטומטית לכספת שלך ב-PandaPrompt." : "📥 הפרומפט ממתין לאישור סופי בתיבת הקליטה באפליקציה."}`,
        reply_markup: {
          inline_keyboard: [
            [
              { text: "⭐ סמן כמועדף", callback_data: `fav:${intakeItem.id}` },
              { text: "🗑️ בטל שמירה", callback_data: `dismiss:${intakeItem.id}` },
            ],
          ],
        },
      }).catch(() => {});
    }

    return { handled: true, item: intakeItem };
  }

  // Protected Management & Sync Routes
  app.use("/api/telegram/status", rateLimiter, authMiddleware);
  app.use("/api/telegram/config", rateLimiter, authMiddleware);
  app.use("/api/telegram/test", rateLimiter, authMiddleware);
  app.use("/api/telegram/disconnect", rateLimiter, authMiddleware);
  app.use("/api/telegram/webhook/register", rateLimiter, authMiddleware);
  app.use("/api/telegram/webhook/remove", rateLimiter, authMiddleware);
  app.use("/api/telegram/webhook/rotate-secret", rateLimiter, authMiddleware);
  app.use("/api/telegram/detect-chat-id", rateLimiter, authMiddleware);
  app.use("/api/telegram/sync", rateLimiter, authMiddleware);
  app.use("/api/telegram/context", rateLimiter, authMiddleware);
  app.use("/api/telegram/inbox", rateLimiter, authMiddleware);
  app.use("/api/intake/analyze", rateLimiter, authMiddleware);
  app.use("/api/intake/token/rotate", rateLimiter, authMiddleware);

  // 1. Live Status Endpoint
  app.get("/api/telegram/status", async (req, res) => {
    try {
      const token = getActiveBotToken();
      let webhookInfo: { url?: string; pending_update_count?: number; last_error_message?: string } | null = null;
      if (token) {
        await ensureBotMeta(token);
        const wh = await callTelegramApi<any>(token, "getWebhookInfo").catch(() => null);
        if (wh?.ok && wh.result) {
          webhookInfo = {
            url: wh.result.url || "",
            pending_update_count: wh.result.pending_update_count || 0,
            last_error_message: wh.result.last_error_message || "",
          };
          state.webhookRegisteredUrl = wh.result.url || null;
        }
      }

      const publicBaseUrl = getPublicBaseUrl(req);
      const suggestedWebhookUrl = publicBaseUrl
        ? `${publicBaseUrl}/api/telegram/webhook/${state.webhookSecret}`
        : "";
      const quickIntakeUrl = publicBaseUrl ? `${publicBaseUrl}/api/intake/quick` : "";

      res.json({
        connected: Boolean(token),
        tokenSource: isTokenFromEnv() ? "env" : state.sessionToken ? "session" : "none",
        maskedToken: maskToken(token),
        bot: state.botMeta,
        allowedChatId: state.allowedChatId,
        autoSave: state.autoSave,
        autoReply: state.autoReply,
        webhookRegisteredUrl: state.webhookRegisteredUrl,
        webhookInfo,
        suggestedWebhookUrl,
        maskedWebhookSecret: maskToken(state.webhookSecret),
        webhookSecretFromEnv: Boolean((process.env.TELEGRAM_WEBHOOK_SECRET || "").trim()),
        quickIntakeUrl,
        intakeTokenFromEnv: Boolean((process.env.INTAKE_WEBHOOK_TOKEN || "").trim()),
        taxonomyCounts: {
          folders: state.taxonomy.folders.length,
          categories: state.taxonomy.categories.length,
          tags: state.taxonomy.tags.length,
        },
        pendingCount: state.inbox.filter((i) => i.status === "pending").length,
        totalProcessed: state.stats.totalProcessed,
        lastReceivedAt: state.stats.lastReceivedAt,
      });
    } catch (err: any) {
      console.error("Telegram Status Error:", err);
      res.status(500).json({ error: err?.message || "שגיאה בקבלת סטטוס בוט הטלגרם" });
    }
  });

  // 2. Connect / Update Bot Configuration
  app.post("/api/telegram/config", async (req, res) => {
    try {
      const { botToken, allowedChatId, autoSave, autoReply } = req.body || {};

      if (typeof botToken === "string" && botToken.trim()) {
        const candidate = botToken.trim();
        if (!/^\d{6,15}:[A-Za-z0-9_-]{20,80}$/.test(candidate)) {
          return res.status(400).json({
            error: "פורמט טוקן הבוט אינו תקין. העתק את הטוקן המלא מ-@BotFather (לדוגמה: 123456789:AAH...).",
          });
        }
        const me = await callTelegramApi<any>(candidate, "getMe");
        if (!me.ok || !me.result) {
          return res.status(400).json({
            error: me.description || "טלגרם דחה את הטוקן. בדוק שהעתקת אותו נכון מ-@BotFather.",
          });
        }
        state.sessionToken = candidate;
        state.botMeta = {
          id: me.result.id,
          username: me.result.username || "",
          firstName: me.result.first_name || "PandaPrompt Bot",
        };
      }

      if (typeof allowedChatId === "string") {
        const cleanChat = allowedChatId.trim();
        if (cleanChat && !/^-?\d{4,20}$/.test(cleanChat)) {
          return res.status(400).json({
            error: "מזהה ה-Chat ID חייב להיות מספרי בלבד (לדוגמה: 123456789).",
          });
        }
        state.allowedChatId = cleanChat;
      }

      if (typeof autoSave === "boolean") state.autoSave = autoSave;
      if (typeof autoReply === "boolean") state.autoReply = autoReply;

      const activeToken = getActiveBotToken();
      if (activeToken && !state.botMeta) {
        await ensureBotMeta(activeToken);
      }

      res.json({
        connected: Boolean(activeToken),
        tokenSource: isTokenFromEnv() ? "env" : state.sessionToken ? "session" : "none",
        maskedToken: maskToken(activeToken),
        bot: state.botMeta,
        allowedChatId: state.allowedChatId,
        autoSave: state.autoSave,
        autoReply: state.autoReply,
      });
    } catch (err: any) {
      console.error("Telegram Config Error:", err);
      res.status(500).json({ error: err?.message || "שגיאה בשמירת הגדרות בוט הטלגרם" });
    }
  });

  // 3. Disconnect Session Bot
  app.post("/api/telegram/disconnect", async (req, res) => {
    try {
      const { removeWebhook = true } = req.body || {};
      const token = getActiveBotToken();
      if (token && removeWebhook) {
        await callTelegramApi(token, "deleteWebhook", { drop_pending_updates: false }).catch(() => {});
        state.webhookRegisteredUrl = null;
      }
      if (!isTokenFromEnv()) {
        state.sessionToken = null;
        state.botMeta = null;
      }
      res.json({ ok: true, connected: Boolean(getActiveBotToken()) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "שגיאה בניתוק הבוט" });
    }
  });

  // 4. Register Telegram Webhook (Production / Public URL)
  app.post("/api/telegram/webhook/register", async (req, res) => {
    try {
      const token = getActiveBotToken();
      if (!token) {
        return res.status(400).json({ error: "יש לחבר טוקן בוט טלגרם לפני הפעלת Webhook." });
      }
      const customBase = typeof req.body?.baseUrl === "string" ? req.body.baseUrl.trim().replace(/\/$/, "") : "";
      const baseUrl = customBase && /^https:\/\//i.test(customBase) ? customBase : getPublicBaseUrl(req);
      if (!baseUrl || !baseUrl.startsWith("https://")) {
        return res.status(400).json({
          error: "טלגרם מחייב כתובת HTTPS ציבורית תקינה ל-Webhook. הזן את כתובת האפליקציה או השתמש בסנכרון ישיר.",
        });
      }

      const webhookUrl = `${baseUrl}/api/telegram/webhook/${state.webhookSecret}`;
      const result = await callTelegramApi(token, "setWebhook", {
        url: webhookUrl,
        secret_token: state.webhookSecret,
        allowed_updates: ["message", "edited_message", "callback_query"],
      });

      if (!result.ok) {
        return res.status(400).json({ error: result.description || "רישום ה-Webhook נכשל בטלגרם." });
      }

      state.webhookRegisteredUrl = webhookUrl;
      res.json({ ok: true, webhookUrl });
    } catch (err: any) {
      console.error("Telegram Webhook Register Error:", err);
      res.status(500).json({ error: err?.message || "שגיאה ברישום ה-Webhook" });
    }
  });

  // 5. Remove Telegram Webhook (switch back to on-demand sync/polling)
  app.post("/api/telegram/webhook/remove", async (_req, res) => {
    try {
      const token = getActiveBotToken();
      if (!token) {
        return res.status(400).json({ error: "אין בוט טלגרם מחובר." });
      }
      const result = await callTelegramApi(token, "deleteWebhook", { drop_pending_updates: false });
      if (!result.ok) {
        return res.status(400).json({ error: result.description || "הסרת ה-Webhook נכשלה." });
      }
      state.webhookRegisteredUrl = null;
      res.json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "שגיאה בהסרת ה-Webhook" });
    }
  });

  // 5b. Rotate Telegram Webhook Secret Token (CSPRNG + auto re-register if webhook is active)
  app.post("/api/telegram/webhook/rotate-secret", async (req, res) => {
    try {
      if ((process.env.TELEGRAM_WEBHOOK_SECRET || "").trim()) {
        return res.json({
          rotated: false,
          fromEnv: true,
          maskedSecret: maskToken(state.webhookSecret),
          message: "טוקן האבטחה של ה-Webhook מנוהל דרך משתנה הסביבה TELEGRAM_WEBHOOK_SECRET בשרת.",
        });
      }

      const previousSecret = state.webhookSecret;
      const newSecret = crypto.randomBytes(24).toString("hex");
      state.webhookSecret = newSecret;

      const publicBaseUrl = getPublicBaseUrl(req);
      const customBase = typeof req.body?.baseUrl === "string" ? req.body.baseUrl.trim().replace(/\/$/, "") : "";
      const effectiveBase = customBase && /^https:\/\//i.test(customBase) ? customBase : publicBaseUrl;
      const suggestedWebhookUrl = effectiveBase ? `${effectiveBase}/api/telegram/webhook/${newSecret}` : "";

      let webhookReRegistered = false;
      let webhookWarning: string | null = null;
      const token = getActiveBotToken();

      if (token && state.webhookRegisteredUrl) {
        let baseFromExisting = effectiveBase;
        try {
          const parsedExisting = new URL(state.webhookRegisteredUrl);
          baseFromExisting = `${parsedExisting.protocol}//${parsedExisting.host}`;
        } catch {
          // fallback to effectiveBase
        }
        if (baseFromExisting && baseFromExisting.startsWith("https://")) {
          const updatedWebhookUrl = `${baseFromExisting}/api/telegram/webhook/${newSecret}`;
          const setRes = await callTelegramApi(token, "setWebhook", {
            url: updatedWebhookUrl,
            secret_token: newSecret,
            allowed_updates: ["message", "edited_message", "callback_query"],
          });
          if (setRes.ok) {
            state.webhookRegisteredUrl = updatedWebhookUrl;
            webhookReRegistered = true;
          } else {
            // Roll back secret if Telegram failed updating active webhook so incoming traffic doesn't break silently
            state.webhookSecret = previousSecret;
            return res.status(400).json({
              error: setRes.description || "עדכון ה-Webhook עם הטוקן החדש נכשל בטלגרם; הטוקן הקודם נשמר.",
            });
          }
        } else {
          webhookWarning = "נוצר טוקן חדש; יש להפעיל מחדש את ה-Webhook עם כתובת HTTPS ציבורית.";
        }
      }

      res.json({
        rotated: true,
        fromEnv: false,
        secretToken: newSecret,
        maskedSecret: maskToken(newSecret),
        webhookReRegistered,
        webhookUrl: state.webhookRegisteredUrl,
        suggestedWebhookUrl,
        warning: webhookWarning,
      });
    } catch (err: any) {
      console.error("Telegram Webhook Rotate Secret Error:", err);
      res.status(500).json({ error: err?.message || "שגיאה בהחלפת טוקן האבטחה של ה-Webhook" });
    }
  });

  // 5c. Test Bot Connection (pings Telegram getMe and returns bot username, status, and latency)
  app.post("/api/telegram/test", async (req, res) => {
    try {
      const providedToken = typeof req.body?.botToken === "string" ? req.body.botToken.trim() : "";
      const activeToken = getActiveBotToken();
      const tokenToTest = providedToken || activeToken;

      if (!tokenToTest) {
        return res.status(400).json({
          ok: false,
          status: "disconnected",
          error: "אין טוקן בוט מחובר לבדיקה. הדבק טוקן מ-@BotFather או חבר בוט תחילה.",
        });
      }

      if (!/^\d{6,15}:[A-Za-z0-9_-]{20,80}$/.test(tokenToTest)) {
        return res.status(400).json({
          ok: false,
          status: "invalid_format",
          error: "פורמט טוקן הבוט אינו תקין. ודא שהעתקת את הטוקן המלא מ-@BotFather.",
        });
      }

      const startedAt = Date.now();
      const me = await callTelegramApi<any>(tokenToTest, "getMe");
      const latencyMs = Date.now() - startedAt;

      if (!me.ok || !me.result) {
        return res.status(400).json({
          ok: false,
          status: "error",
          latencyMs,
          error: me.description || "טלגרם דחה את הבקשה (getMe נכשל). בדוק שהטוקן תקף ופעיל.",
        });
      }

      const botInfo = {
        id: me.result.id,
        username: me.result.username || "",
        firstName: me.result.first_name || "PandaPrompt Bot",
        canJoinGroups: Boolean(me.result.can_join_groups),
        supportsInlineQueries: Boolean(me.result.supports_inline_queries),
      };

      if (!providedToken || providedToken === activeToken) {
        state.botMeta = {
          id: botInfo.id,
          username: botInfo.username,
          firstName: botInfo.firstName,
        };
      }

      res.json({
        ok: true,
        status: "online",
        latencyMs,
        bot: botInfo,
        webhookActive: Boolean(state.webhookRegisteredUrl),
        testedUnsavedToken: Boolean(providedToken && providedToken !== activeToken),
      });
    } catch (err: any) {
      console.error("Telegram Test Connection Error:", err);
      res.status(500).json({
        ok: false,
        status: "error",
        error: err?.message || "שגיאת תקשורת מול שרתי טלגרם",
      });
    }
  });

  // 6. Auto-Detect User's Chat ID from latest /start message
  app.post("/api/telegram/detect-chat-id", async (_req, res) => {
    try {
      const token = getActiveBotToken();
      if (!token) {
        return res.status(400).json({ error: "חבר תחילה את טוקן הבוט שלך." });
      }
      if (state.webhookRegisteredUrl) {
        return res.status(400).json({
          error: "Webhook פעיל כרגע — שלח /start לבוט בטלגרם והוא יענה לך מיד עם ה-Chat ID שלך להעתקה.",
        });
      }
      const updatesRes = await callTelegramApi<any[]>(token, "getUpdates", { limit: 20, timeout: 0 });
      if (!updatesRes.ok || !Array.isArray(updatesRes.result)) {
        return res.status(400).json({ error: updatesRes.description || "לא ניתן היה לבדוק הודעות אחרונות." });
      }
      for (let i = updatesRes.result.length - 1; i >= 0; i--) {
        const msg = updatesRes.result[i]?.message;
        if (msg?.chat?.id) {
          const detectedId = String(msg.chat.id);
          const sender = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ") || msg.from?.username || "";
          return res.json({ chatId: detectedId, sender });
        }
      }
      return res.status(404).json({
        error: "עדיין לא התקבלה הודעה בבוט. פתח את הבוט בטלגרם, שלח לו /start ונסה שוב.",
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || "שגיאה בזיהוי Chat ID" });
    }
  });

  // 7. Manual / On-Demand Sync via getUpdates (works even without public webhook!)
  app.post("/api/telegram/sync", async (_req, res) => {
    try {
      const token = getActiveBotToken();
      if (!token) {
        return res.status(400).json({ error: "אין בוט טלגרם מחובר." });
      }
      if (state.webhookRegisteredUrl) {
        // When webhook is active, return current pending inbox items directly
        return res.json({
          mode: "webhook",
          syncedCount: 0,
          newItems: [],
          inbox: state.inbox.slice(0, 50),
        });
      }

      const updatesRes = await callTelegramApi<any[]>(token, "getUpdates", {
        offset: state.lastUpdateId > 0 ? state.lastUpdateId : undefined,
        limit: 10,
        timeout: 0,
      });

      if (!updatesRes.ok || !Array.isArray(updatesRes.result)) {
        return res.status(400).json({ error: updatesRes.description || "שגיאה במשיכת הודעות מטלגרם." });
      }

      const newItems: IntakeInboxItem[] = [];
      for (const upd of updatesRes.result) {
        try {
          const outcome = await processTelegramUpdate(token, upd);
          if (outcome.item) newItems.push(outcome.item);
        } catch (itemErr) {
          console.error("Failed processing Telegram update:", itemErr);
        }
      }

      res.json({
        mode: "polling",
        syncedCount: newItems.length,
        newItems,
        inbox: state.inbox.slice(0, 50),
      });
    } catch (err: any) {
      console.error("Telegram Sync Error:", err);
      res.status(500).json({ error: err?.message || "שגיאה בסנכרון הודעות מטלגרם" });
    }
  });

  // 8. Sync User's Real Taxonomy (Folders, Categories, Tags) to the AI Intake Engine
  app.post("/api/telegram/context", (req, res) => {
    const { folders, categories, tags } = req.body || {};
    if (Array.isArray(folders) && folders.length > 0) {
      state.taxonomy.folders = folders
        .slice(0, 50)
        .map((f: any) => ({ id: String(f.id || "").slice(0, 128), name: String(f.name || "").slice(0, 100) }))
        .filter((f) => f.id && f.name);
    }
    if (Array.isArray(categories) && categories.length > 0) {
      state.taxonomy.categories = categories
        .slice(0, 50)
        .map((c: any) => ({
          id: String(c.id || "").slice(0, 128),
          name: String(c.name || "").slice(0, 80),
          ...(c.description ? { description: String(c.description).slice(0, 200) } : {}),
        }))
        .filter((c) => c.id && c.name);
    }
    if (Array.isArray(tags)) {
      state.taxonomy.tags = Array.from(
        new Set(tags.map((t: unknown) => String(t || "").trim().slice(0, 60)).filter(Boolean))
      ).slice(0, 100);
    }
    state.taxonomy.updatedAt = new Date().toISOString();
    res.json({
      ok: true,
      counts: {
        folders: state.taxonomy.folders.length,
        categories: state.taxonomy.categories.length,
        tags: state.taxonomy.tags.length,
      },
    });
  });

  // 9. Inbox Management
  app.get("/api/telegram/inbox", (_req, res) => {
    res.json({
      items: state.inbox.slice(0, 50),
      pendingCount: state.inbox.filter((i) => i.status === "pending").length,
      autoSave: state.autoSave,
    });
  });

  app.post("/api/telegram/inbox/:id/ack", (req, res) => {
    const { id } = req.params;
    const { status = "saved", savedPromptId } = req.body || {};
    const target = state.inbox.find((item) => item.id === id);
    if (!target) {
      return res.status(404).json({ error: "פריט הקליטה לא נמצא" });
    }
    target.status = status === "dismissed" ? "dismissed" : "saved";
    if (typeof savedPromptId === "string" && savedPromptId.trim()) {
      target.savedPromptId = savedPromptId.trim().slice(0, 128);
    }
    res.json({ ok: true, item: target });
  });

  app.delete("/api/telegram/inbox/:id", (req, res) => {
    const { id } = req.params;
    state.inbox = state.inbox.filter((item) => item.id !== id);
    res.json({ ok: true });
  });

  // 10. Public Telegram Webhook Receiver (verified via timing-safe secret path + header)
  app.post("/api/telegram/webhook/:secret", async (req, res) => {
    const pathSecret = String(req.params.secret || "");
    const headerSecret = String(req.headers["x-telegram-bot-api-secret-token"] || "");
    const secretValid =
      timingSafeEqualStr(pathSecret, state.webhookSecret) &&
      (!headerSecret || timingSafeEqualStr(headerSecret, state.webhookSecret));

    if (!secretValid) {
      return res.status(403).json({ error: "Invalid webhook secret" });
    }

    const token = getActiveBotToken();
    if (!token) {
      return res.status(200).json({ ok: true, ignored: "bot_not_configured" });
    }

    // Respond quickly so Telegram does not time out, while processing reliably
    try {
      await processTelegramUpdate(token, req.body);
    } catch (err) {
      console.error("Telegram Webhook Processing Error:", err);
    }
    return res.status(200).json({ ok: true });
  });

  // 11. Direct AI Smart-Intake Analysis Endpoint (Web Live Tester & PWA Share Target)
  app.post("/api/intake/analyze", async (req, res) => {
    try {
      const {
        rawText = "",
        imageBase64,
        imageMimeType,
        folders,
        categories,
        tags,
        addToInbox = false,
        source = "web",
      } = req.body || {};

      if (typeof rawText !== "string" && !imageBase64) {
        return res.status(400).json({ error: "יש להזין טקסט, פורמט או לצרף תמונה לניתוח." });
      }
      if (!String(rawText).trim() && !imageBase64) {
        return res.status(400).json({ error: "יש להזין תוכן לניתוח." });
      }

      const analysis = await analyzeAndEnrichPrompt({
        rawText: String(rawText || ""),
        imageBase64: typeof imageBase64 === "string" ? imageBase64 : undefined,
        imageMimeType: typeof imageMimeType === "string" ? imageMimeType : undefined,
        taxonomy: {
          folders: Array.isArray(folders) ? folders : undefined,
          categories: Array.isArray(categories) ? categories : undefined,
          tags: Array.isArray(tags) ? tags : undefined,
        },
        req,
      });

      let inboxItem: IntakeInboxItem | undefined;
      if (addToInbox) {
        inboxItem = {
          id: `web_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
          source: source === "pwa_share" ? "pwa_share" : "web",
          status: "pending",
          rawInputPreview: String(rawText || "[תמונה]").trim().slice(0, 240),
          analysis,
          receivedAt: new Date().toISOString(),
        };
        pushInboxItem(inboxItem);
      }

      res.json({ analysis, inboxItem });
    } catch (err: any) {
      console.error("Smart Intake Analyze Error:", err);
      res.status(500).json({ error: err?.message || "שגיאה בניתוח החכם של הפרומפט" });
    }
  });

  // 12. Quick-Capture Webhook for iOS Shortcuts / Android / Zapier / Make
  app.post("/api/intake/quick", rateLimiter, async (req, res) => {
    try {
      const authHeader = String(req.headers.authorization || "");
      const providedToken = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : String(req.headers["x-intake-token"] || "").trim();

      if (!timingSafeEqualStr(providedToken, state.intakeToken)) {
        return res.status(401).json({ error: "Unauthorized: Invalid intake token" });
      }

      const rawText = String(req.body?.text || req.body?.content || req.body?.prompt || "").trim();
      if (!rawText) {
        return res.status(400).json({ error: "Field 'text' or 'content' is required" });
      }

      const analysis = await analyzeAndEnrichPrompt({ rawText });
      const inboxItem: IntakeInboxItem = {
        id: `wh_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
        source: "webhook",
        status: "pending",
        rawInputPreview: rawText.slice(0, 240),
        analysis,
        receivedAt: new Date().toISOString(),
      };
      pushInboxItem(inboxItem);

      res.json({
        ok: true,
        id: inboxItem.id,
        title: analysis.prompt.title,
        folder: analysis.prompt.folderName,
        categories: analysis.prompt.categoryNames,
        tags: analysis.prompt.tags,
        completedFields: analysis.completedFields,
        aiReviewNotes: analysis.aiReviewNotes,
      });
    } catch (err: any) {
      console.error("Quick Intake Webhook Error:", err);
      res.status(500).json({ error: err?.message || "Failed to process quick intake" });
    }
  });

  // 13. Reveal / Rotate Quick-Capture Token (Authenticated only)
  app.post("/api/intake/token/rotate", (_req, res) => {
    if ((process.env.INTAKE_WEBHOOK_TOKEN || "").trim()) {
      return res.json({
        token: null,
        fromEnv: true,
        message: "הטוקן מנוהל דרך משתנה הסביבה INTAKE_WEBHOOK_TOKEN בשרת.",
      });
    }
    state.intakeToken = crypto.randomBytes(24).toString("hex");
    res.json({
      token: state.intakeToken,
      fromEnv: false,
    });
  });
}
