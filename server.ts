import express from "express";
import http from "http";
import path from "path";
import dns from "dns/promises";
import net from "net";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import dotenv from "dotenv";
import { registerTelegramIntakeRoutes } from "./server/telegramIntake";

dotenv.config();

if (!getApps().length) {
  initializeApp({ projectId: firebaseConfig.projectId });
} else {
  getApp();
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  // Hardening: remove Express signature & set iframe-safe security headers
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=(self)");
    next();
  });

  // Support large base64 uploads for images and audio
  app.use(express.json({ limit: "50mb" }));

  // Malformed JSON guard: never leak Express HTML stack traces
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === "entity.parse.failed" || err instanceof SyntaxError)) {
      return res.status(400).json({ error: "Invalid JSON payload" });
    }
    if (err && err.type === "entity.too.large") {
      return res.status(413).json({ error: "Payload too large" });
    }
    return next(err);
  });

  // Explicit CORS preflight support for same-origin / configured APP_URL API calls
  app.use("/api", (req, res, next) => {
    const origin = req.headers.origin;
    const allowedOrigin = process.env.APP_URL;
    if (origin && allowedOrigin && origin === allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,x-gemini-api-key,x-intake-token");
    }
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
    return next();
  });

  // Sliding-window rate limiter on /api/gemini to prevent abuse & quota exhaustion
  const rateLimitWindowMs = Math.max(1000, Number(process.env.API_RATE_LIMIT_WINDOW_MS) || 60_000);
  const rateLimitMax = Math.max(5, Number(process.env.API_RATE_LIMIT_MAX) || 60);
  const rateBuckets = new Map<string, number[]>();

  const apiRateLimiter = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const timestamps = (rateBuckets.get(clientIp) || []).filter((t) => now - t < rateLimitWindowMs);
    if (timestamps.length >= rateLimitMax) {
      const retryAfterSec = Math.ceil((rateLimitWindowMs - (now - timestamps[0])) / 1000);
      res.setHeader("Retry-After", String(Math.max(1, retryAfterSec)));
      res.setHeader("X-RateLimit-Limit", String(rateLimitMax));
      res.setHeader("X-RateLimit-Remaining", "0");
      return res.status(429).json({ error: "Too many requests. Please try again shortly." });
    }
    timestamps.push(now);
    rateBuckets.set(clientIp, timestamps);
    if (rateBuckets.size > 5000) {
      // Opportunistic sweep to bound memory under high-cardinality traffic
      for (const [key, list] of rateBuckets.entries()) {
        if (!list.length || now - list[list.length - 1] >= rateLimitWindowMs) {
          rateBuckets.delete(key);
        }
      }
    }
    res.setHeader("X-RateLimit-Limit", String(rateLimitMax));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, rateLimitMax - timestamps.length)));
    return next();
  };

  // Authentication Middleware
  const authMiddleware = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const idToken = authHeader.split('Bearer ')[1];
      try {
        const decodedToken = await getAuth().verifyIdToken(idToken);
        (req as any).user = decodedToken;
        return next();
      } catch (error) {
        console.error('Auth Error:', error);
        return res.status(403).json({ error: 'Unauthorized: Invalid token' });
      }
    }

    // Guest fallback: Allow unauthenticated requests if an API key (custom or server-side) exists
    const customKey = req.headers["x-gemini-api-key"] as string;
    const hasApiKey = !!customKey || !!process.env.GEMINI_API_KEY;
    if (hasApiKey) {
      return next();
    }

    return res.status(401).json({ error: 'Unauthorized: Please sign in or provide a valid API key' });
  };

  app.use('/api/gemini', apiRateLimiter, authMiddleware);


  // Helper to safely get the GoogleGenAI client
  function getGeminiClient(req?: express.Request) {
    const customKey = req?.headers?.["x-gemini-api-key"] as string | undefined;
    const apiKey = customKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("מפתח ה-API של Gemini אינו מוגדר. אנא הזן מפתח API תקין בהגדרות האפליקציה או בשרת.");
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }

  // Helper to safely clean and parse JSON from Gemini responses (stripping markdown codeblocks)
  function cleanAndParseJson<T>(rawText: string | undefined | null, fallback: T): T {
    if (!rawText) return fallback;
    try {
      let clean = rawText.trim();
      if (clean.startsWith("```json")) {
        clean = clean.slice(7);
      } else if (clean.startsWith("```")) {
        clean = clean.slice(3);
      }
      if (clean.endsWith("```")) {
        clean = clean.slice(0, -3);
      }
      return JSON.parse(clean.trim());
    } catch (e) {
      console.error("JSON parsing error, falling back:", e);
      return fallback;
    }
  }

  // Helper to retry Gemini operations with exponential backoff on model overload or rate-limits
  async function withGeminiRetry<T>(operation: () => Promise<T>, maxRetries = 3, initialDelayMs = 1000): Promise<T> {
    let attempt = 0;
    while (attempt < maxRetries) {
      try {
        return await operation();
      } catch (err: any) {
        attempt++;
        const msg = String(err?.message || err || '');
        const isTransient = 
          msg.includes("overloaded") || 
          msg.includes("429") || 
          msg.includes("503") || 
          msg.includes("RESOURCE_EXHAUSTED") || 
          msg.includes("UNAVAILABLE") ||
          msg.includes("Rate limit");
        if (attempt >= maxRetries || !isTransient) {
          throw err;
        }
        const delay = initialDelayMs * Math.pow(1.8, attempt - 1);
        console.warn(`[Gemini Retry] Model API transient error/overloaded. Retrying attempt ${attempt}/${maxRetries} in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    throw new Error("Gemini operation failed after maximum retries.");
  }

  // Supported free-tier-safe Gemini models allowlist
  const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
  const ALLOWED_CHAT_MODELS = new Set(["gemini-helium", "gemini-4-hydrogen", "gemini-3.5-flash-lite"]);

  function resolveSafeGeminiModel(requested?: unknown): string {
    if (typeof requested === "string" && ALLOWED_CHAT_MODELS.has(requested.trim())) {
      return requested.trim();
    }
    return DEFAULT_GEMINI_MODEL;
  }

  // SSRF protection: validate that a URL is public HTTP(S) and does not resolve to private/loopback/metadata IPs
  function isPrivateOrReservedIp(ip: string): boolean {
    const cleanIp = ip.replace(/^::ffff:/i, "");
    if (net.isIPv4(cleanIp)) {
      const parts = cleanIp.split(".").map(Number);
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true; // link-local / cloud metadata
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
      if (a >= 224) return true; // multicast / reserved
      return false;
    }
    if (net.isIPv6(cleanIp)) {
      const lower = cleanIp.toLowerCase();
      if (lower === "::1" || lower === "::" || lower === "0:0:0:0:0:0:0:1") return true;
      if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("ff")) {
        return true;
      }
      return false;
    }
    return true;
  }

  async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error("כתובת ה-URL אינה תקינה.");
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("מותר לייבא רק מכתובות HTTP או HTTPS.");
    }
    if (parsed.username || parsed.password) {
      throw new Error("כתובות עם פרטי התחברות מוטמעים אינן מורשות.");
    }
    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (
      !hostname ||
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal")
    ) {
      throw new Error("כתובת פנימית או מקומית אינה מורשית לייבוא.");
    }
    if (net.isIP(hostname)) {
      if (isPrivateOrReservedIp(hostname)) {
        throw new Error("כתובת IP פרטית או שמורה אינה מורשית לייבוא.");
      }
      return parsed;
    }
    let addresses: { address: string }[];
    try {
      addresses = await dns.lookup(hostname, { all: true });
    } catch {
      throw new Error("לא ניתן לאתר את הדומיין המבוקש.");
    }
    if (!addresses.length || addresses.some((entry) => isPrivateOrReservedIp(entry.address))) {
      throw new Error("כתובת היעד מפנה לרשת פנימית ואינה מורשית לייבוא.");
    }
    return parsed;
  }

  async function safeFetchPublicText(rawUrl: string, maxRedirects = 3): Promise<string> {
    let currentUrl = rawUrl;
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const validated = await assertSafePublicUrl(currentUrl);
      const res = await fetch(validated.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
        headers: {
          "User-Agent": "PromptVault-Importer/1.0",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) {
          throw new Error("הפניה לא תקינה מהאתר המבוקש.");
        }
        currentUrl = new URL(location, validated).toString();
        continue;
      }
      if (!res.ok) {
        throw new Error(`שגיאה בטעינת הכתובת (סטטוס ${res.status}).`);
      }
      const text = await res.text();
      return text;
    }
    throw new Error("יותר מדי הפניות בכתובת המבוקשת.");
  }

  // API Route: Check API key status
  app.get("/api/health", (req, res) => {
    const customKey = req.headers["x-gemini-api-key"] as string;
    const hasKey = !!customKey || !!process.env.GEMINI_API_KEY;
    res.json({ status: "ok", hasApiKey: hasKey });
  });

  // API Route: Text-To-Speech (TTS)
  app.post("/api/gemini/tts", async (req, res) => {
    try {
      const { text, voice = "Kore" } = req.body || {};
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text is required for TTS" });
      }
      const ai = getGeminiClient(req);
      const prompt = `Say cheerfully: ${text}`;
      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [{ parts: [{ text: prompt }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice },
            },
          },
        },
      });
      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error("No audio data returned from Gemini TTS model");
      }
      res.json({ audio: base64Audio });
    } catch (error: any) {
      console.error("TTS Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate speech" });
    }
  });

  // API Route: Transcribe audio
  app.post("/api/gemini/transcribe", async (req, res) => {
    try {
      const { audio, mimeType = "audio/webm" } = req.body || {};
      if (typeof audio !== "string" || !audio.trim()) {
        return res.status(400).json({ error: "Audio data is required for transcription" });
      }
      const ai = getGeminiClient(req);
      const audioPart = {
        inlineData: {
          data: audio,
          mimeType,
        },
      };
      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: [
          audioPart,
          { text: "Transcribe this audio recording exactly. It may be in Hebrew or English. Write down exactly what was said. Do not add any explanations, introductory text, or greetings. Return ONLY the direct transcription." }
        ],
      });
      res.json({ text: response.text || "" });
    } catch (error: any) {
      console.error("Transcription Error:", error);
      res.status(500).json({ error: error.message || "Failed to transcribe audio" });
    }
  });

  
  // API Route: Classify Prompt
  app.post("/api/gemini/classify", async (req, res) => {
    try {
      const { content } = req.body || {};
      if (typeof content !== "string" || !content.trim()) {
        return res.status(400).json({ error: "Content is required to classify prompt" });
      }
      const ai = getGeminiClient(req);
      
      const instruction = `You are an AI assistant that classifies prompt templates. Given the prompt content, return a JSON object with:
      - "title": A short, catchy title for the prompt in Hebrew.
      - "tags": An array of 3-5 relevant string tags in Hebrew.
      - "platform": One of the following: "ChatGPT", "Claude", "Midjourney", "Gemini", "Copy.ai", or "General". Pick the most likely target platform.`;

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          { text: instruction },
          { text: `Content:\n${content}` }
        ],
        config: {
          responseMimeType: "application/json"
        }
      }));
      
      const text = response.text || "{}";
      const data = cleanAndParseJson(text, {});
      res.json(data);
    } catch (error) {
      console.error("Classify Error:", error);
      res.status(500).json({ error: error.message || "Failed to classify prompt" });
    }
  });

  // API Route: AI Prompt Tagging & Analysis (using gemini-4-hydrogen)
  app.post("/api/gemini/suggest-tags", async (req, res) => {
    try {
      const {
        title = "",
        content = "",
        platform = "General",
        existingTags = [],
        categories = [],
        language = "he",
      } = req.body;
      if (!content && !title) {
        return res.status(400).json({ error: "Content or title is required" });
      }
      const ai = getGeminiClient(req);
      const isEnglish = language === "en";
      const categoryList = Array.isArray(categories)
        ? categories.map((c: any) => ({ id: String(c.id), name: String(c.name) })).slice(0, 50)
        : [];

      const instruction = `You are an elite AI prompt engineer and cataloging specialist.
Analyze the prompt title, platform, and content carefully.
Return a strict JSON object with:
1. "tags": 4 to 7 concise, search-optimized tags capturing domain, task, role, or format (no '#' prefix, do NOT duplicate any of Existing Tags: ${JSON.stringify(existingTags)}). Match the prompt's language (or use clear ${isEnglish ? "English" : "Hebrew/English"} tags).
2. "suggestedCategoryIds": 1 to 2 matching category IDs strictly from Existing Categories below (empty array if none fit well).
3. "suggestedCategoryNames": the exact names corresponding to suggestedCategoryIds.
4. "categorySuggestion": the single best high-level category name in ${isEnglish ? "English" : "Hebrew"} (prefer an Existing Category name if one fits, otherwise suggest a crisp new category name).
5. "summary": one concise sentence in ${isEnglish ? "English" : "Hebrew"} summarizing what this prompt accomplishes.

Existing Categories: ${JSON.stringify(categoryList)}`;

      const requestConfig = {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedCategoryIds: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedCategoryNames: { type: Type.ARRAY, items: { type: Type.STRING } },
            categorySuggestion: { type: Type.STRING },
            summary: { type: Type.STRING },
          },
        },
      };

      const promptParts = [
        { text: instruction },
        { text: `Title: ${title}\nPlatform: ${platform}\nContent:\n${String(content).slice(0, 4000)}` },
      ];

      let response;
      try {
        response = await withGeminiRetry(() => ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: promptParts,
          config: requestConfig,
        }), 2, 800);
      } catch (err) {
        console.warn("[Gemini Fallback] gemini-4-hydrogen unavailable, trying gemini-3.5-flash-lite...");
        response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: promptParts,
          config: requestConfig,
        });
      }

      const text = response.text || "{}";
      const data = cleanAndParseJson(text, {
        tags: [],
        suggestedCategoryIds: [],
        suggestedCategoryNames: [],
        categorySuggestion: "",
        summary: "",
      });
      res.json(data);
    } catch (error: any) {
      console.error("Suggest Tags Error:", error);
      res.status(500).json({ error: error.message || "Failed to suggest tags" });
    }
  });

  // API Route: AI Quality Insight (clarity, specificity, tone, platform analysis)
  app.post("/api/gemini/quality-insight", async (req, res) => {
    try {
      const { content = "", title = "", platform = "General", language = "he" } = req.body;
      if (!content || !content.trim()) {
        return res.status(400).json({ error: "Content is required for quality insight" });
      }
      const ai = getGeminiClient(req);

      const instruction = `You are a world-class AI Prompt Engineering Expert, LLM evaluator, and Prompt Architect.
Analyze the provided prompt template specifically tailored for the target platform: "${platform}".

Evaluate the prompt across three core dimensions:
1. Clarity (בהירות וחדות): Are the instructions unambiguous, structured, and easy for the model to parse?
2. Specificity (ספציפיות והקשר): Does the prompt provide sufficient context, constraints, examples, and output specifications?
3. Tone & Persona (סגנון וטון דיבור): Is the persona/role well-defined, and is the tone appropriate for the task and platform?

Also provide Platform-Specific Optimization Advice for "${platform}" (e.g. ChatGPT, Claude, Gemini, Midjourney, FLUX, etc.), and concrete actionable improvements for each dimension that can be applied directly to the prompt, preserving all placeholders like {{VARIABLE}} or $(VARIABLE).

Return a strictly formatted JSON object with:
- "overallScore": integer between 0 and 100
- "grade": string in Hebrew, one of: "מעולה" (90-100), "טוב מאוד" (75-89), "דורש שיפור" (55-74), "בסיסי" (<55)
- "summary": a 1-2 sentence executive summary in Hebrew
- "clarity": object with:
    - "score": integer 0-100
    - "feedback": concise Hebrew explanation
    - "suggestions": array of 1-3 practical Hebrew suggestions
    - "actionableImprovements": array of 1-2 objects:
        [ { "id": "clarity_1", "title": "כותרת קצרה לשיפור", "description": "הסבר מה השיפור עושה", "appliedContent": "טקסט הפרומפט המלא והמעודכן עם השיפור של בהירות מוטמע בו" } ]
- "specificity": object with:
    - "score": integer 0-100
    - "feedback": concise Hebrew explanation
    - "suggestions": array of 1-3 practical Hebrew suggestions
    - "actionableImprovements": array of 1-2 objects:
        [ { "id": "specificity_1", "title": "כותרת קצרה לשיפור", "description": "הסבר מה השיפור עושה", "appliedContent": "טקסט הפרומפט המלא והמעודכן עם השיפור של ספציפיות מוטמע בו" } ]
- "tone": object with:
    - "score": integer 0-100
    - "feedback": concise Hebrew explanation
    - "platformTips": array of 1-3 practical Hebrew bullet points
    - "actionableImprovements": array of 1-2 objects:
        [ { "id": "tone_1", "title": "כותרת קצרה לשיפור", "description": "הסבר מה השיפור עושה", "appliedContent": "טקסט הפרומפט המלא והמעודכן עם השיפור של טון ופרסונה מוטמע בו" } ]
- "platformOptimization": object with:
    - "platform": string
    - "isWellFormatted": boolean
    - "advice": array of 2-3 Hebrew bullet points on platform best practices
- "improvedVersion": a refined and polished version of the entire prompt (in ${language === 'en' ? 'English' : 'Hebrew/original language'}, preserving placeholders)`;

      let response;
      try {
        response = await withGeminiRetry(() => ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: [
            { text: instruction },
            { text: `Title: ${title}\nPlatform: ${platform}\nPrompt Content:\n${content.slice(0, 5000)}` }
          ],
          config: {
            responseMimeType: "application/json"
          }
        }), 2, 800);
      } catch (err) {
        console.warn("[Gemini Fallback] gemini-4-hydrogen unavailable, trying gemini-3.5-flash-lite...");
        response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: [
            { text: instruction },
            { text: `Title: ${title}\nPlatform: ${platform}\nPrompt Content:\n${content.slice(0, 5000)}` }
          ],
          config: {
            responseMimeType: "application/json"
          }
        });
      }

      const text = response.text || "{}";
      const data = cleanAndParseJson(text, {
        overallScore: 75,
        grade: "טוב מאוד",
        summary: "פרומפט מוגדר היטב עם מקום לשיפור בספציפיות, בהירות וטון.",
        clarity: { 
          score: 75, 
          feedback: "ההוראות ברורות אך ניתן להוסיף מבנה שלבי מובחן.", 
          suggestions: ["הגדר שלבי עבודה ברורים", "ציין פורמט פלט מבוקש"],
          actionableImprovements: [
            {
              id: "clarity_steps",
              title: "הוספת מבנה שלבים ממוספר",
              description: "מארגן את ההוראות בסדר פעולות עקבי המונע טעויות",
              appliedContent: `${content}\n\nהנחיות לביצוע לפי שלבים:\n1. נתח את הבקשה וההקשר\n2. בצע בדיקה של כל האילוצים\n3. הצג את התוצאה המבוקשת באופן מסודר`
            }
          ]
        },
        specificity: { 
          score: 70, 
          feedback: "ההקשר טוב אך מומלץ להוסיף אילוצים ודוגמאות לפלט.", 
          suggestions: ["הוסף אילוצי תוכן ושלילה", "הגדר גבולות לתוצאה"],
          actionableImprovements: [
            {
              id: "spec_constraints",
              title: "הוספת אילוצים וספציפיות",
              description: "מגדיר בדיוק מה לכלול וממה להימנע",
              appliedContent: `${content}\n\nאילוצים ספציפיים:\n- הימנע מתשובות גנריות או חזרות\n- התמקד בתוכן תכליתי ומדויק בלבד\n- ספק דוגמה קונקרטית במידת הצורך`
            }
          ]
        },
        tone: { 
          score: 75, 
          feedback: "הטון מתאים למשימה אך הגדרת פרסונה תחזק את התוצאה.", 
          platformTips: ["הגדר תפקיד (Persona) מדויק בראש הפרומפט"],
          actionableImprovements: [
            {
              id: "tone_persona",
              title: "הגדרת פרסונה מקצועית וטון מדויק",
              description: "ממקם את המודל כמומחה מוביל בתחום",
              appliedContent: `פעל כמומחה בכיר ומנוסה בתחום.\n${content}`
            }
          ]
        },
        platformOptimization: { platform, isWellFormatted: true, advice: [`מותאם לעבודה ב-${platform}`] },
        improvedVersion: content
      });
      res.json(data);
    } catch (error: any) {
      console.error("Quality Insight Error:", error);
      res.status(500).json({ error: error.message || "Failed to analyze prompt quality" });
    }
  });

  // API Route: Enhance Prompt or Create Prompt using Gemini with HIGH Thinking
  app.post("/api/gemini/enhance", async (req, res) => {
    try {
      const { promptText, mode = "enhance", description = "", language = "he" } = req.body || {};
      if (mode === "enhance" && (typeof promptText !== "string" || !promptText.trim())) {
        return res.status(400).json({ error: "promptText is required when mode is 'enhance'" });
      }
      if (mode !== "enhance" && (typeof description !== "string" || !description.trim())) {
        return res.status(400).json({ error: "description is required to generate a prompt" });
      }
      const ai = getGeminiClient(req);

      const isHebrew = language === "he";
      const formatStr = isHebrew ? "$(שם_המשתנה)" : "$(VARIABLE_NAME)";
      
      let systemInstruction = `You are an expert prompt engineer. You help users create high-performing, clean, and flexible AI prompts with variables formatted as ${formatStr}. IMPORTANT: Write the prompt entirely in ${isHebrew ? "Hebrew" : "English"}.`;
      
      let userPrompt = "";
      if (mode === "enhance") {
        userPrompt = `Please optimize and enhance the following prompt. Keep variables in the format ${formatStr} intact. Improve its clarity, structure, role definitions, and output expectations. Write the final prompt in ${isHebrew ? "Hebrew" : "English"}.
Prompt to enhance:
"""
${promptText}
"""
Return the enhanced prompt template directly. Do not wrap it in markdown block quotes or explanations.`;
      } else {
        userPrompt = `Write a high-quality prompt template based on the following description: "${description}".
Make sure to include placeholders/variables in the format of ${formatStr} (for example: ${isHebrew ? "$(נושא), $(שפה)" : "$(TOPIC), $(TONE)"}) so that the user can reuse it dynamically. 
Write the final prompt entirely in ${isHebrew ? "Hebrew" : "English"}.
Return ONLY the direct prompt content without any meta-talk or introductory greetings.`;
      }

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: userPrompt,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH
          }
        }
      }));
      res.json({ text: response.text || "" });
    } catch (error: any) {
      console.error("Enhance Error:", error);
      res.status(500).json({ error: error.message || "Failed to process prompt with Gemini" });
    }
  });

  // API Route: Analyze Image to extract prompt
  app.post("/api/gemini/analyze-image", async (req, res) => {
    try {
      const { image, mimeType = "image/jpeg", language = "he" } = req.body || {};
      if (typeof image !== "string" || !image.trim()) {
        return res.status(400).json({ error: "Image data is required" });
      }
      
      const isHebrew = language === "he";
      const formatStr = isHebrew ? "$(שם_המשתנה)" : "$(VARIABLE_NAME)";
      
      const ai = getGeminiClient(req);
      const imagePart = {
        inlineData: {
          data: image,
          mimeType,
        },
      };

      const instruction = `Analyze this image and design a professional prompt template for an AI model (like ChatGPT, Claude, Midjourney, etc.) that can reconstruct, analyze, or generate similar contents/styles. Include placeholders/variables in the ${formatStr} format so the prompt is reusable. Write the prompt entirely in ${isHebrew ? "Hebrew" : "English"}. Return ONLY the final prompt template.`;

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          imagePart,
          { text: instruction }
        ],
      }));
      res.json({ text: response.text || "" });
    } catch (error: any) {
      console.error("Image Analysis Error:", error);
      res.status(500).json({ error: error.message || "Failed to analyze image" });
    }
  });

  
  // API Route: Magic Suggest
  app.post("/api/gemini/suggest", async (req, res) => {
    try {
      const { content, language = "he" } = req.body || {};
      if (typeof content !== "string" || !content.trim()) {
        return res.status(400).json({ error: "Content is required for suggestions" });
      }
      const ai = getGeminiClient(req);
      const isHebrew = language === "he";
      
      const instruction = `You are a prompt engineering assistant. Analyze the given prompt and return a JSON object with helpful suggestions.
      Format: 
      {
        "missingRole": "Suggested role if missing (or empty string)",
        "suggestedVariables": ["var1", "var2"],
        "improvements": ["tip1", "tip2"]
      }
      Write all suggestions in ${isHebrew ? "Hebrew" : "English"}.`;
      
      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          { text: instruction },
          { text: `Prompt:\n${content}` }
        ],
        config: {
          responseMimeType: "application/json"
        }
      }));
      const data = cleanAndParseJson(response.text, {});
      res.json(data);
    } catch(err: any) {
      res.status(500).json({ error: err.message || "Failed to get suggestions" });
    }
  });

  // API Route: Semantic Search
  app.post("/api/gemini/semantic-search", async (req, res) => {
    try {
      const { query, prompts } = req.body || {};
      if (typeof query !== "string" || !query.trim()) {
        return res.status(400).json({ error: "Search query is required" });
      }
      if (!Array.isArray(prompts) || prompts.length === 0) {
        return res.status(400).json({ error: "Prompts array is required" });
      }
      const ai = getGeminiClient(req);
      
      const promptList = prompts.slice(0, 100).map((p: any) => `ID: ${p.id} | Title: ${p.title} | Tags: ${(p.tags || []).join(',')}`).join('\n');
      const instruction = `You are a semantic search engine. The user is searching for: "${query}".
      Here are the available prompts:
      ${promptList}
      
      Return ONLY a JSON array of string prompt IDs that best match the search intent, ordered by relevance. Max 10 results. Example: ["id1", "id2"]`;
      
      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: instruction,
        config: {
          responseMimeType: "application/json"
        }
      }));
      const data = cleanAndParseJson(response.text, []);
      res.json({ results: data });
    } catch(err: any) {
      res.status(500).json({ error: err.message || "Failed to search" });
    }
  });

  // API Route: Chat Playground for testing prompts (Multi-turn & single-turn)
  app.post("/api/gemini/chat", async (req, res) => {
    try {
      const { messages, message, systemInstruction, temperature, modelId, model } = req.body;
      let contents: { role: string; parts: { text: string }[] }[];

      if (Array.isArray(messages) && messages.length > 0) {
        contents = messages.map((m: any) => ({
          role: m.role === "assistant" || m.role === "model" ? "model" : "user",
          parts: [{ text: String(m.content ?? "") }]
        }));
      } else if (typeof message === "string" && message.trim().length > 0) {
        contents = [
          {
            role: "user",
            parts: [{ text: message }]
          }
        ];
      } else {
        return res.status(400).json({ error: "A message or messages array is required" });
      }

      const ai = getGeminiClient(req);
      const resolvedModel = resolveSafeGeminiModel(modelId || model);
      const config: Record<string, any> = {
        systemInstruction: systemInstruction || "You are a helpful AI assistant testing a custom prompt.",
      };
      if (resolvedModel !== "gemini-4-hydrogen" && typeof temperature === "number") {
        config.temperature = Math.max(0, Math.min(2, temperature));
      }

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: resolvedModel,
        contents,
        config,
      }));
      const replyText = response.text || "";
      res.json({ text: replyText, reply: replyText });
    } catch (error: any) {
      console.error("Chat Error:", error);
      res.status(500).json({ error: error.message || "Failed to chat with Gemini" });
    }
  });

  // API Route: Live Prompt Editor Test Runner (Interactions API, stateless store: false)
  app.post("/api/gemini/live-test", async (req, res) => {
    const startedAt = Date.now();
    try {
      const { prompt, messages, systemInstruction, model, thinkingLevel } = req.body || {};

      const requestedModel = typeof model === "string" && ALLOWED_CHAT_MODELS.has(model.trim())
        ? model.trim()
        : "gemini-helium";

      let inputPayload: any;
      if (Array.isArray(messages) && messages.length > 0) {
        const sanitizedTurns = messages
          .filter((m: any) => m && typeof m.content === "string" && m.content.trim().length > 0)
          .slice(-12);
        if (sanitizedTurns.length === 0) {
          return res.status(400).json({ error: "A non-empty prompt or messages array is required" });
        }
        if (sanitizedTurns.length === 1 && sanitizedTurns[0].role === "user") {
          inputPayload = sanitizedTurns[0].content;
        } else {
          inputPayload = sanitizedTurns.map((m: any) =>
            m.role === "assistant" || m.role === "model"
              ? { type: "model_output", content: [{ type: "text", text: String(m.content) }] }
              : { type: "user_input", content: [{ type: "text", text: String(m.content) }] }
          );
        }
      } else if (typeof prompt === "string" && prompt.trim().length > 0) {
        inputPayload = prompt;
      } else {
        return res.status(400).json({ error: "A non-empty prompt is required" });
      }

      const ai = getGeminiClient(req);
      const interactionParams: Record<string, any> = {
        model: requestedModel,
        input: inputPayload,
        store: false,
      };

      if (typeof systemInstruction === "string" && systemInstruction.trim().length > 0) {
        interactionParams.system_instruction = systemInstruction.trim();
      }

      if (typeof thinkingLevel === "string" && thinkingLevel !== "auto") {
        const validLevels =
          requestedModel === "gemini-helium"
            ? new Set(["minimal", "low", "medium", "high"])
            : requestedModel === "gemini-4-hydrogen"
              ? new Set(["low", "medium", "high"])
              : new Set(["minimal"]);
        if (validLevels.has(thinkingLevel)) {
          interactionParams.generation_config = { thinking_level: thinkingLevel };
        }
      }

      const interaction = await withGeminiRetry(() =>
        ai.interactions.create(interactionParams as any)
      );

      const text = interaction.output_text ?? "";
      const latencyMs = Date.now() - startedAt;
      const estimatedOutputTokens = text ? Math.max(1, Math.ceil(text.length / 4)) : 0;

      res.json({
        text,
        model: requestedModel,
        latencyMs,
        estimatedOutputTokens,
      });
    } catch (error: any) {
      console.error("Live Test Error:", error);
      const statusCode = Number(error?.status) >= 400 && Number(error?.status) < 600 ? Number(error.status) : 500;
      res.status(statusCode).json({
        error: error?.message || "שגיאה בהרצת הבדיקה החיה מול Gemini",
      });
    }
  });

  // API Route: Multi-Step Prompt Chain Execution Step (Interactions API, stateless)
  app.post("/api/gemini/run-chain-step", async (req, res) => {
    const startedAt = Date.now();
    try {
      const { prompt, systemInstruction, model, thinkingLevel } = req.body || {};
      if (typeof prompt !== "string" || !prompt.trim()) {
        return res.status(400).json({ error: "נדרש תוכן פרומפט שאינו ריק עבור שלב זה בשרשרת." });
      }

      const requestedModel =
        typeof model === "string" && ALLOWED_CHAT_MODELS.has(model.trim())
          ? model.trim()
          : "gemini-helium";

      const ai = getGeminiClient(req);
      const interactionParams: Record<string, any> = {
        model: requestedModel,
        input: prompt.slice(0, 24000),
        store: false,
      };

      if (typeof systemInstruction === "string" && systemInstruction.trim()) {
        interactionParams.system_instruction = systemInstruction.trim().slice(0, 6000);
      }

      if (typeof thinkingLevel === "string" && thinkingLevel !== "auto") {
        const validLevels =
          requestedModel === "gemini-helium"
            ? new Set(["minimal", "low", "medium", "high"])
            : requestedModel === "gemini-4-hydrogen"
              ? new Set(["low", "medium", "high"])
              : new Set(["minimal"]);
        if (validLevels.has(thinkingLevel)) {
          interactionParams.generation_config = { thinking_level: thinkingLevel };
        }
      }

      const interaction = await withGeminiRetry(() =>
        ai.interactions.create(interactionParams as any)
      );

      const text = interaction.output_text ?? "";
      const latencyMs = Date.now() - startedAt;
      const estimatedTokens = text ? Math.max(1, Math.ceil(text.length / 4)) : 0;

      res.json({
        text,
        model: requestedModel,
        latencyMs,
        estimatedTokens,
      });
    } catch (error: any) {
      console.error("Chain Step Execution Error:", error);
      const statusCode =
        Number(error?.status) >= 400 && Number(error?.status) < 600 ? Number(error.status) : 500;
      res.status(statusCode).json({
        error: error?.message || "שגיאה בהרצת שלב השרשרת מול Gemini",
      });
    }
  });

  // API Route: AI Prompt Coach with Rubric Scoring & Production Rewrite (Interactions API)
  app.post("/api/gemini/coach", async (req, res) => {
    const startedAt = Date.now();
    try {
      const {
        title = "",
        content = "",
        platform = "general",
        goal = "production",
        language = "he",
      } = req.body || {};

      if (typeof content !== "string" || !content.trim()) {
        return res.status(400).json({ error: "יש לספק תוכן פרומפט לניתוח ושכתוב." });
      }

      const goalDirectives: Record<string, string> = {
        production:
          "Elevate the prompt to production-grade engineering quality: clear role/persona, sharp task boundaries, explicit output structure, edge-case constraints, and reusable {{variable}} placeholders.",
        clarity:
          "Maximize clarity and eliminate ambiguity. Replace vague instructions with concrete, verifiable criteria and unambiguous wording.",
        structured:
          "Optimize for strict, machine-friendly structured output (explicit Markdown headings, tables, or JSON schema with examples and field constraints).",
        concise:
          "Tighten and compress the prompt to cut token overhead by 25-45% while preserving 100% of core instructions and strengthening precision.",
        creative:
          "Enhance voice, tone guidance, stylistic nuances, audience resonance, and rich creative direction without losing structural control.",
      };

      const selectedDirective = goalDirectives[String(goal)] || goalDirectives.production;
      const feedbackLang = language === "en" ? "English" : "Hebrew";

      const systemInstruction = `You are a Principal Prompt Engineer and LLM Evaluation Architect.
Evaluate the user's prompt honestly and rigorously against a 6-criterion production rubric, then produce an immediately usable, substantially improved rewrite.

Rules:
- Score honestly based ONLY on the actual prompt text provided. Do not inflate scores.
- Evaluate these exact 6 criteria (keys): "role", "clarity", "specificity", "output_format", "constraints", "variables".
- Write all explanatory text (summary, rubric labels, findings, fixes, changesSummary) in ${feedbackLang}.
- Keep the rewrittenPrompt in the SAME primary language as the user's original prompt so it drops straight into their workflow.
- Preserve existing variable tokens like {{var}} or [var] and standardize reusable inputs with clean {{snake_case}} variables when helpful.
- Focus directive: ${selectedDirective}
- Return strictly valid JSON matching the schema.`;

      const coachSchema = {
        type: "object",
        properties: {
          overallScore: { type: "number" },
          estimatedImprovedScore: { type: "number" },
          summary: { type: "string" },
          rubric: {
            type: "array",
            items: {
              type: "object",
              properties: {
                criterion: { type: "string" },
                label: { type: "string" },
                score: { type: "number" },
                status: { type: "string", enum: ["strong", "needs_work", "missing"] },
                finding: { type: "string" },
                fix: { type: "string" },
              },
              required: ["criterion", "label", "score", "status", "finding", "fix"],
            },
          },
          changesSummary: {
            type: "array",
            items: { type: "string" },
          },
          rewrittenPrompt: { type: "string" },
          suggestedVariables: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: [
          "overallScore",
          "estimatedImprovedScore",
          "summary",
          "rubric",
          "changesSummary",
          "rewrittenPrompt",
          "suggestedVariables",
        ],
      };

      const ai = getGeminiClient(req);
      const interaction = await withGeminiRetry(() =>
        ai.interactions.create({
          model: "gemini-helium",
          input: `Target Platform: ${String(platform)}\nPrompt Title: ${String(title).slice(0, 200)}\n\nPrompt Content:\n${content.slice(0, 12000)}`,
          system_instruction: systemInstruction,
          response_format: coachSchema as any,
          store: false,
        })
      );

      const rawText = interaction.output_text ?? "";
      const parsed = cleanAndParseJson<{
        overallScore: number;
        estimatedImprovedScore: number;
        summary: string;
        rubric: Array<{
          criterion: string;
          label: string;
          score: number;
          status: "strong" | "needs_work" | "missing";
          finding: string;
          fix: string;
        }>;
        changesSummary: string[];
        rewrittenPrompt: string;
        suggestedVariables: string[];
      }>(rawText, null as any);

      if (!parsed || typeof parsed.rewrittenPrompt !== "string" || !parsed.rewrittenPrompt.trim()) {
        return res.status(502).json({
          error: "המודל החזיר תגובה לא תקינה ממאמן הפרומפטים. נסה שוב.",
        });
      }

      const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(Number(n) || 0)));
      const normalizedRubric = Array.isArray(parsed.rubric)
        ? parsed.rubric.slice(0, 6).map((item) => ({
            criterion: String(item.criterion || ""),
            label: String(item.label || item.criterion || ""),
            score: clamp(item.score),
            status:
              item.status === "strong" || item.status === "needs_work" || item.status === "missing"
                ? item.status
                : clamp(item.score) >= 75
                  ? "strong"
                  : clamp(item.score) >= 45
                    ? "needs_work"
                    : "missing",
            finding: String(item.finding || ""),
            fix: String(item.fix || ""),
          }))
        : [];

      res.json({
        overallScore: clamp(parsed.overallScore),
        estimatedImprovedScore: clamp(parsed.estimatedImprovedScore),
        summary: String(parsed.summary || ""),
        rubric: normalizedRubric,
        changesSummary: Array.isArray(parsed.changesSummary)
          ? parsed.changesSummary.map((s) => String(s)).filter(Boolean).slice(0, 6)
          : [],
        rewrittenPrompt: parsed.rewrittenPrompt.trim(),
        suggestedVariables: Array.isArray(parsed.suggestedVariables)
          ? parsed.suggestedVariables.map((v) => String(v)).filter(Boolean).slice(0, 12)
          : [],
        latencyMs: Date.now() - startedAt,
      });
    } catch (error: any) {
      console.error("Prompt Coach Error:", error);
      const statusCode =
        Number(error?.status) >= 400 && Number(error?.status) < 600 ? Number(error.status) : 500;
      res.status(statusCode).json({
        error: error?.message || "שגיאה בהפעלת מאמן הפרומפטים מול Gemini",
      });
    }
  });


  // 1. Gemini-powered Folder Suggestion based on user's existing folder structure
  app.post("/api/gemini/suggest-folder", async (req, res) => {
    try {
      const { title = "", content = "", folders = [], promptsContext = [] } = req.body;
      if (!String(content).trim() && !String(title).trim()) {
        return res.status(400).json({ error: "יש להזין כותרת או תוכן פרומפט לפני קבלת המלצת תיקייה." });
      }
      if (!Array.isArray(folders) || folders.length === 0) {
        return res.status(400).json({ error: "לא נמצאו תיקיות קיימות להשוואה." });
      }

      const ai = getGeminiClient(req);
      const normalizedFolders = folders.map((f: any) => ({
        id: String(f.id),
        name: String(f.name || ""),
      }));
      const contextSummary = Array.isArray(promptsContext)
        ? promptsContext.slice(0, 30)
        : [];

      const instruction = `You are an expert prompt organization assistant.
Analyze the prompt title and content, and select the SINGLE most appropriate folder strictly from the user's Existing Folders list below.
Use both the folder names and the sample existing prompts per folder to understand the user's taxonomy.

Existing Folders:
${JSON.stringify(normalizedFolders)}

Sample Existing Prompts per Folder:
${JSON.stringify(contextSummary)}

Rules:
- folderId MUST be an exact 'id' from Existing Folders (or empty string "" only if none are remotely related).
- folderName MUST be the matching folder 'name'.
- confidence MUST be an integer between 0 and 100.
- reason MUST be a concise, helpful 1-sentence explanation in Hebrew (max 16 words) explaining why this folder fits best.`;

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: [
            { text: instruction },
            {
              text: `Prompt Title: ${String(title).slice(0, 200)}\nPrompt Content:\n${String(content).slice(0, 4000)}`,
            },
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                folderId: { type: Type.STRING },
                folderName: { type: Type.STRING },
                confidence: { type: Type.INTEGER },
                reason: { type: Type.STRING },
              },
              required: ["folderId", "folderName", "confidence", "reason"],
            },
          },
        })
      );

      const parsed = cleanAndParseJson<{
        folderId?: string | null;
        folderName?: string | null;
        confidence?: number;
        reason?: string;
      }>(response.text, { folderId: null, folderName: null, confidence: 0, reason: "" });

      // Validate that suggested folder exists in user's folder list
      const matchedFolder =
        normalizedFolders.find((f) => f.id === parsed.folderId) ||
        normalizedFolders.find(
          (f) =>
            parsed.folderName &&
            f.name.trim().toLowerCase() === String(parsed.folderName).trim().toLowerCase()
        ) ||
        null;

      res.json({
        folderId: matchedFolder ? matchedFolder.id : null,
        folderName: matchedFolder ? matchedFolder.name : null,
        confidence: matchedFolder ? Math.min(100, Math.max(0, Number(parsed.confidence) || 80)) : 0,
        reason: parsed.reason || "",
      });
    } catch (err: any) {
      console.error("[Gemini suggest-folder error]:", err);
      res.status(500).json({ error: err?.message || "שגיאה בקבלת המלצת תיקייה מ-Gemini" });
    }
  });

  // 1b. AI Suggest Folder and Tags (Unified Metadata Suggestion)
  app.post("/api/gemini/suggest-metadata", async (req, res) => {
    try {
      const { content, title = "", folders = [], categories = [], existingTags = [] } = req.body;
      if (!content || !content.trim()) {
        return res.status(400).json({ error: "Content is required" });
      }
      const ai = getGeminiClient(req);
      const folderList = folders.map((f: any) => ({ id: f.id, name: f.name }));
      const categoryList = categories.map((c: any) => ({ id: c.id, name: c.name }));

      const instruction = `You are an expert AI prompt librarian and smart grouping specialist.
Analyze the prompt title and content and recommend the best organization metadata:
1. suggestedCategoryIds: 1-2 matching category IDs strictly from the Existing Categories list below (empty array if none fit).
2. suggestedCategoryNames: the matching category names for those IDs.
3. suggestedFolderId: the single most appropriate folder ID from Existing Folders (or null if none fit well).
4. suggestedFolderName: the folder name for that ID (or null).
5. folderReason: a short Hebrew explanation (max 10 words) of why this grouping fits.
6. suggestedTags: 3-5 concise, high-value tags in Hebrew or English (prefer reusing matching tags from Existing Known Tags when relevant, no '#' prefix).
7. suggestedTitle: a short, clear Hebrew title if the prompt needs one.

Existing Categories: ${JSON.stringify(categoryList)}
Existing Folders: ${JSON.stringify(folderList)}
Existing Known Tags: ${JSON.stringify(existingTags.slice(0, 40))}`;

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          { text: instruction },
          { text: `Prompt Title: ${title}\nPrompt Content:\n${String(content).slice(0, 4000)}` }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedCategoryIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedCategoryNames: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedFolderId: { type: Type.STRING, nullable: true },
              suggestedFolderName: { type: Type.STRING, nullable: true },
              folderReason: { type: Type.STRING },
              suggestedTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedTitle: { type: Type.STRING },
            },
          },
        }
      }));
      res.json(cleanAndParseJson(response.text, {
        suggestedCategoryIds: [],
        suggestedCategoryNames: [],
        suggestedFolderId: null,
        suggestedFolderName: null,
        folderReason: "",
        suggestedTags: [],
        suggestedTitle: "",
      }));
    } catch (err: any) {
      console.error("Suggest Metadata Error:", err);
      res.status(500).json({ error: err.message || "Failed to suggest metadata" });
    }
  });

  // 2. Collection Chat Assistant
  app.post("/api/gemini/collection-chat", async (req, res) => {
    try {
      const { messages, collectionData = [] } = req.body || {};
      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "Messages array is required" });
      }
      const ai = getGeminiClient(req);
      
      const systemInstruction = `You are "Vault Bot", an AI assistant managing the user's prompt collection.
Answer questions based ONLY on the following collection data. 
Be concise and reply in Hebrew.
Collection: ${JSON.stringify(collectionData)}`;

      const contents = messages.map((m: any) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content ?? "") }]
      }));

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents,
        config: { systemInstruction }
      }));
      res.json({ text: response.text || "" });
    } catch(err: any) {
      res.status(500).json({ error: err.message || "Failed to process collection chat" });
    }
  });

  // 3. Readability & Complexity Score for AI Model Processing
  app.post("/api/gemini/analyze-readability", async (req, res) => {
    try {
      const { content } = req.body || {};
      if (typeof content !== "string" || !content.trim()) {
        return res.status(400).json({ error: "Content is required for readability analysis" });
      }
      const ai = getGeminiClient(req);
      
      const instruction = `You are an expert in Large Language Models (LLM) prompt engineering and AI processing efficiency.
Analyze the clarity, structure, token readability, and AI-comprehension complexity of the given prompt text.

Return ONLY a JSON object:
{
  "score": number (0-100, 100 being perfectly structured and crystal-clear for AI models),
  "clarityScore": number (0-100, how unambiguous and specific the instructions are),
  "complexityLevel": "אופטימלית" | "פשוטה" | "בינונית" | "מורכבת מידי",
  "roleDefined": boolean (true if prompt clearly assigns a persona/role like "אתה מומחה...", "Act as..."),
  "hasOutputConstraints": boolean (true if prompt specifies output format like JSON, Markdown, table, tone),
  "hasVariables": boolean (true if prompt contains template variables like $(VAR) or {VAR}),
  "strengths": ["array of 2-3 positive aspects in Hebrew"],
  "issues": ["array of structural issues or ambiguities in Hebrew"],
  "suggestions": ["array of 2-3 concrete actionable suggestions in Hebrew to improve AI model comprehension and output accuracy"]
}`;

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          { text: instruction },
          { text: `Prompt:\n${content}` }
        ],
        config: { responseMimeType: "application/json" }
      }));
      res.json(cleanAndParseJson(response.text, {}));
    } catch(err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 5. Smart Import (URL / Text Parsing)
  app.post("/api/gemini/smart-import", async (req, res) => {
    try {
      const { type, data } = req.body;
      if (typeof data !== "string" || !data.trim()) {
        return res.status(400).json({ error: "נדרש תוכן או כתובת לייבוא." });
      }
      const ai = getGeminiClient(req);
      
      let rawText = data;
      
      // Safe URL fetching with scheme, hostname, and DNS/IP validation
      if (type === 'url') {
         try {
           rawText = await safeFetchPublicText(data.trim());
         } catch (urlErr: any) {
           return res.status(400).json({ error: urlErr?.message || "כתובת URL לא תקינה או לא מורשית לייבוא." });
         }
         // Basic cleanup: remove script/style tags
         rawText = rawText.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
         rawText = rawText.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
         // Strip HTML tags roughly
         rawText = rawText.replace(/<[^>]+>/g, ' ');
         rawText = rawText.substring(0, 15000); // Limit size for API
      }

      const instruction = `You are a data extraction tool. Extract prompt templates from the provided text or document content.
Return a JSON array of objects representing the extracted prompts. 
If none found, return an empty array [].
Each object format:
{
  "title": "Short title in Hebrew",
  "content": "The actual prompt text",
  "tags": ["tag1", "tag2"]
}`;

      const parts: any[] = [{ text: instruction }];
      
      if (type === 'pdf') {
         // data is base64 string
         parts.push({
           inlineData: {
             data,
             mimeType: "application/pdf"
           }
         });
      } else {
         parts.push({ text: `Content:\n${rawText}` });
      }

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: parts,
        config: { responseMimeType: "application/json" }
      }));
      res.json({ prompts: cleanAndParseJson(response.text, []) });
    } catch(err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // 6. Bulk AI Organizer Endpoint
  app.post("/api/gemini/bulk-organize", async (req, res) => {
    try {
      const { prompts, folders, language = "he" } = req.body;
      if (!prompts || !Array.isArray(prompts) || prompts.length === 0) {
        return res.status(400).json({ error: "Prompts array is required" });
      }
      const ai = getGeminiClient(req);

      const instruction = `You are an elite AI Prompt Librarian & Taxonomy Specialist.
Your task is to analyze the following batch of prompt templates, assign each one to the best existing folder, generate 3-5 high-precision tags, and suggest a cleaner/more descriptive title if needed.

Available Folders:
${JSON.stringify(folders || [])}

Prompts to organize:
${JSON.stringify(prompts.map((p: any) => ({
  id: p.id,
  title: p.title,
  content: (p.content || "").substring(0, 500),
  currentFolder: p.folder,
  currentTags: p.tags
})))}

Output Format: Return ONLY a JSON object:
{
  "results": [
    {
      "id": "prompt_id",
      "suggestedFolderId": "matching folder id or keep current if best",
      "suggestedFolderName": "name of folder in Hebrew",
      "suggestedTags": ["tag1", "tag2", "tag3"],
      "improvedTitle": "Clean professional title in Hebrew",
      "reason": "Brief reason in Hebrew"
    }
  ]
}`;

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: instruction,
        config: {
          responseMimeType: "application/json"
        }
      }));

      const parsed = cleanAndParseJson(response.text, { results: [] });
      res.json(parsed);
    } catch (err: any) {
      console.error("Bulk Organize Error:", err);
      res.status(500).json({ error: err.message || "Failed to bulk organize prompts" });
    }
  });

  // 7. Meta-Prompting / Everyday Language Generator Endpoint
  app.post("/api/gemini/meta-prompt", async (req, res) => {
    try {
      const { userIdea, targetPlatform = "General", tone = "Professional", language = "he" } = req.body;
      if (!userIdea || typeof userIdea !== "string" || !userIdea.trim()) {
        return res.status(400).json({ error: "userIdea is required" });
      }
      const ai = getGeminiClient(req);
      const isHebrew = language === "he";

      const instruction = `You are a world-class Meta-Prompt Architect.
The user will give you a raw, casual idea or request in everyday language.
Transform it into a production-grade, highly effective, reusable prompt template for LLMs (${targetPlatform}).

Requirements for the generated prompt:
1. Role Definition: Clear persona and expertise for the AI.
2. Context & Objective: What the model must achieve.
3. Detailed Step-by-Step Instructions: Concrete directives.
4. Dynamic Variables: Insert placeholders in $(VARIABLE_NAME) format (e.g. $(TOPIC), $(TARGET_AUDIENCE), $(CONTEXT)) so the prompt is reusable.
5. Constraints & Output Formatting: Specify formatting, length, exclusions, and tone (${tone}).
6. Few-Shot Example or Output Structure: Outline the expected output layout.

Language: Generate everything in ${isHebrew ? "Hebrew" : "English"}.

Output Format: Return ONLY a valid JSON object matching this schema:
{
  "title": "Short descriptive title (3-6 words)",
  "platform": "${targetPlatform}",
  "content": "The complete, formatted prompt template with $(VARIABLE) placeholders",
  "tags": ["tag1", "tag2", "tag3", "tag4"],
  "folderSuggestion": "work" | "writing" | "personal",
  "variables": [
    {
      "name": "VARIABLE_NAME",
      "description": "What the user should enter here in Hebrew",
      "sample": "A realistic sample value"
    }
  ],
  "explanation": "Brief overview (2-3 sentences) of the prompt engineering techniques applied in Hebrew"
}`;

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          { text: instruction },
          { text: `User Idea:\n"${userIdea.trim()}"` }
        ],
        config: {
          responseMimeType: "application/json",
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH
          }
        }
      }));

      const parsed = cleanAndParseJson(response.text, {});
      res.json(parsed);
    } catch (err: any) {
      console.error("Meta-Prompt Error:", err);
      res.status(500).json({ error: err.message || "Failed to generate meta-prompt" });
    }
  });

  // 8. Summarize Prompt Endpoint
  app.post("/api/gemini/summarize", async (req, res) => {
    try {
      const { content, title } = req.body;
      if (!content || typeof content !== "string") {
        return res.status(400).json({ error: "content is required" });
      }
      const ai = getGeminiClient(req);
      const instruction = `Summarize the following prompt content in 1-2 concise, engaging sentences in Hebrew. Capture its core purpose, target, and what it achieves. Return ONLY the summary text, without markdown codeblocks or extra pleasantries.`;

      const response = await withGeminiRetry(() => ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
          { text: instruction },
          { text: `Title: ${title || ''}\n\nContent:\n${content}` }
        ]
      }));

      res.json({ summary: response.text?.trim() || "" });
    } catch (err: any) {
      console.error("Summarize Error:", err);
      res.status(500).json({ error: err.message || "Failed to summarize prompt" });
    }
  });

  // Register Telegram Bot & Smart AI Intake Routes (Webhook, Polling Sync, Live Analyzer, Quick Webhook)
  registerTelegramIntakeRoutes({
    app,
    authMiddleware,
    rateLimiter: apiRateLimiter,
    getGeminiClient,
    cleanAndParseJson,
    withGeminiRetry,
  });

  // Explicit JSON 404 for unknown /api/* routes (avoid SPA HTML fallback)
  app.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  // Vite Integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server: httpServer },
        watch: process.env.DISABLE_HMR === "true" ? null : undefined,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Final Express error guard so unhandled errors never expose stack traces
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("Unhandled Express Error:", err);
    if (res.headersSent) return;
    res.status(500).json({ error: "Internal server error" });
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.info(`Server running on port ${PORT}`);
  });
}

startServer();
