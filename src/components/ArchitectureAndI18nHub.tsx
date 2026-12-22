import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  Globe,
  Shield,
  RefreshCw,
  Copy,
  Check,
  LogIn,
  Layers,
  Code2,
  Type,
  Box,
  Radio,
  FileJson,
  ArrowLeftRight,
  Lock,
  CheckCircle2,
  Smartphone,
  FileCode2,
  ListChecks,
  CheckSquare,
  Square,
  Table2,
  FolderTree,
  PanelRight,
  LayoutDashboard,
  FolderOpen,
  Star,
  Tags,
  Archive,
  Plus,
  ChevronLeft,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  Language,
  getDirection,
  getTranslation,
  formatHebrewPlural,
  formatLocalizedDate,
  formatLocalizedNumber,
  getLocalizationCoverage,
} from '../i18n';
import {
  subscribeToCrossTabSessions,
  broadcastSessionEvent,
} from '../services/vaultSyncService';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  RN_IMPLEMENTATION_PHASES,
  RN_STARTER_FILES,
} from '../data/reactNativeBlueprint';
import {
  RTL_DB_TABLES,
  RTL_SQL_DDL,
  RTL_FIRESTORE_EQUIVALENT,
  REACT_TAILWIND_RTL_TREE,
  REACT_RTL_STARTER_FILES,
  BACKEND_API_ENDPOINTS,
  API_AUTH_MIDDLEWARE_SNIPPET,
  I18N_PROVIDER_PATTERN_SNIPPET,
  FLUTTER_RTL_FILES,
} from '../data/rtlDatabaseAndProjectBlueprint';

interface ArchitectureAndI18nHubProps {
  user: any;
  promptsCount: number;
  foldersCount: number;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onOpenAuth: () => void;
  onManualSync: () => void | Promise<void>;
  lastSyncTime: Date | null;
  syncStatus: 'idle' | 'syncing' | 'saved' | 'error' | 'offline';
  onShowToast: (message: string, type?: any) => void;
  onOpen3DVault: () => void;
}

interface SchemaCollectionSpec {
  id: string;
  path: string;
  titleHe: string;
  titleEn: string;
  accessHe: string;
  accessEn: string;
  descriptionHe: string;
  descriptionEn: string;
  fields: { name: string; type: string; rule: string }[];
}

const FIRESTORE_COLLECTIONS: SchemaCollectionSpec[] = [
  {
    id: 'users',
    path: '/users/{userId}',
    titleHe: 'פרופיל והעדפות משתמש',
    titleEn: 'User Profile & Preferences',
    accessHe: 'בעלים בלבד (request.auth.uid == userId)',
    accessEn: 'Owner only (request.auth.uid == userId)',
    descriptionHe: 'שומר את פרטי המשתמש, תפקיד (role), והעדפות סנכרון חוצה-מכשירים.',
    descriptionEn: 'Stores user identity metadata, role, and cross-device workspace preferences.',
    fields: [
      { name: 'uid', type: 'string', rule: 'Must match auth.uid (immutable)' },
      { name: 'email', type: 'string', rule: 'Normalized email address' },
      { name: 'displayName', type: 'string', rule: 'Optional <= 120 chars' },
      { name: 'role', type: '"user" | "admin"', rule: 'Cannot self-escalate on update' },
      { name: 'following', type: 'string[]', rule: 'Followed community creator IDs (<= 5000)' },
      { name: 'updatedAt', type: 'ISO string', rule: 'Last session sync timestamp' },
    ],
  },
  {
    id: 'prompts',
    path: '/users/{userId}/prompts/{promptId}',
    titleHe: 'כספת פרומפטים פרטית',
    titleEn: 'Private Prompt Vault',
    accessHe: 'קריאה וכתיבה לבעלים בלבד',
    accessEn: 'Owner read/write only',
    descriptionHe: 'מסמכי הפרומפטים של המשתמש עם תגיות, תיקיות, משתני תבנית והיסטוריית גרסאות.',
    descriptionEn: 'User-owned prompt documents with tags, folders, template variables, and revision history.',
    fields: [
      { name: 'id', type: 'string', rule: 'Regex /^[a-zA-Z0-9_-]+$/, <= 128 chars' },
      { name: 'title', type: 'string', rule: 'Required, 1..200 chars' },
      { name: 'content', type: 'string', rule: 'Required, <= 50,000 chars' },
      { name: 'folder', type: 'string', rule: 'Folder ID reference' },
      { name: 'tags', type: 'string[]', rule: 'Array up to 30 normalized tags' },
      { name: 'variables', type: 'PromptVariable[]', rule: 'Extracted {{PLACEHOLDER}} definitions' },
      { name: 'updatedAt', type: 'ISO string', rule: 'Monotonic ISO-8601 timestamp' },
    ],
  },
  {
    id: 'folders',
    path: '/users/{userId}/folders/{folderId}',
    titleHe: 'תיקיות מותאמות אישית',
    titleEn: 'Custom Folders',
    accessHe: 'בעלים בלבד',
    accessEn: 'Owner only',
    descriptionHe: 'מבנה הארגון של תיקיות המשתמש עם סדר מותאם וסנכרון מיידי.',
    descriptionEn: 'User folder hierarchy and custom ordering synchronized across devices.',
    fields: [
      { name: 'id', type: 'string', rule: 'Valid doc ID <= 128 chars' },
      { name: 'name', type: 'string', rule: 'Required, 1..100 chars' },
      { name: 'icon', type: 'string', rule: 'Lucide icon key' },
      { name: 'color', type: 'string', rule: 'Optional accent token' },
    ],
  },
  {
    id: 'public_prompts',
    path: '/public_prompts/{promptId}',
    titleHe: 'ספריית קהילה ציבורית',
    titleEn: 'Community Shared Prompts',
    accessHe: 'קריאה לכולם, כתיבה ומחיקה למחבר בלבד',
    accessEn: 'Public read, author-only write/delete',
    descriptionHe: 'פרומפטים שפורסמו לקהילה עם לייקים, שיבוטים ותגובות מאומתות.',
    descriptionEn: 'Prompts published to the community feed with likes, forks, and verified comments.',
    fields: [
      { name: 'authorId', type: 'string', rule: 'Must equal request.auth.uid on create' },
      { name: 'title', type: 'string', rule: 'Required, <= 200 chars' },
      { name: 'content', type: 'string', rule: 'Required, <= 50,000 chars' },
      { name: 'likes', type: 'string[]', rule: 'UIDs who liked the prompt' },
      { name: 'ratings', type: 'Record<uid, 1..5>', rule: 'Per-user star ratings + averageRating / ratingsCount' },
      { name: 'tags', type: 'string[]', rule: 'Filterable discovery labels' },
    ],
  },
  {
    id: 'shared_links',
    path: '/shared_links/{shareId}',
    titleHe: 'קישורי שיתוף פרטיים',
    titleEn: 'Private Share Links',
    accessHe: 'קריאה לפי מזהה קישור, יצירה ומחיקה לבעלים',
    accessEn: 'Read by share ID, owner create/revoke',
    descriptionHe: 'שיתוף לקריאה בלבד של פרומפט ספציפי באמצעות מזהה ייחודי ללא חשיפת הכספת.',
    descriptionEn: 'Read-only snapshots of individual prompts shared via opaque link IDs.',
    fields: [
      { name: 'ownerId', type: 'string', rule: 'Authenticated owner UID' },
      { name: 'promptSnapshot', type: 'object', rule: 'Sanitized prompt payload' },
      { name: 'createdAt', type: 'ISO string', rule: 'Creation timestamp' },
    ],
  },
];

const RTL_LOGICAL_MAPPING = [
  { physical: 'ml-4 / mr-4', logical: 'ms-4 / me-4', purposeHe: 'מרווחים חיצוניים שמתהפכים אוטומטית בין RTL ל-LTR', purposeEn: 'Inline-start / inline-end margins that flip automatically' },
  { physical: 'pl-3 / pr-3', logical: 'ps-3 / pe-3', purposeHe: 'ריפוד פנימי בשדות חיפוש וכפתורים עם אייקון', purposeEn: 'Inline padding for inputs and icon-leading controls' },
  { physical: 'left-0 / right-0', logical: 'start-0 / end-0', purposeHe: 'מיקום אבסולוטי של תפריטים, תגיות ומגירות צד', purposeEn: 'Absolute positioning for drawers, dropdowns, and icons' },
  { physical: 'text-left / text-right', logical: 'text-start / text-end', purposeHe: 'יישור טקסט תלוי שפה ללא שבירת אנגלית', purposeEn: 'Locale-aware text alignment without hardcoding sides' },
  { physical: 'border-r / border-l', logical: 'border-e / border-s', purposeHe: 'מפרידים בין עמודות בסרגל הצד ובתצוגת פיצול', purposeEn: 'Column dividers in sidebars and split panes' },
  { physical: '<code> inline', logical: 'dir="ltr" + unicode-bidi: isolate', purposeHe: 'בידוד קוד, JSON ומשתני {{VAR}} בתוך משפט עברי', purposeEn: 'Isolates code tokens and {{VAR}} inside Hebrew prose' },
];

const AUTH_SNIPPET = `import { GoogleAuthProvider, signInWithPopup, onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";

export async function signInWithGoogleSession() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export function observeSession(onUser: (uid: string | null) => void) {
  return onAuthStateChanged(auth, (user) => {
    onUser(user ? user.uid : null);
  });
}`;

const SYNC_SNIPPET = `import { collection, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";
import { subscribeToCrossTabSessions } from "./services/vaultSyncService";

export function bindMultiSessionSync(uid: string, onSync: (docs: unknown[]) => void) {
  const unsubCloud = onSnapshot(
    collection(db, "users", uid, "prompts"),
    { includeMetadataChanges: true },
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onSync(items);
    }
  );
  const unsubTabs = subscribeToCrossTabSessions((peerInfo) => {
    console.debug("Active browser tabs:", peerInfo.peerCount);
  });
  return () => { unsubCloud(); unsubTabs(); };
}`;

const RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(userId) {
      return request.auth != null && request.auth.uid == userId;
    }
    function isValidPrompt(data) {
      return data.title is string && data.title.size() > 0 && data.title.size() <= 200
          && data.content is string && data.content.size() <= 50000;
    }
    match /users/{userId}/prompts/{promptId} {
      allow read, delete: if isOwner(userId);
      allow create, update: if isOwner(userId) && isValidPrompt(request.resource.data);
    }
  }
}`;

const I18N_STRUCTURE_SNIPPET = `src/
├── i18n.ts                  # Typed getTranslation(), applyDocumentLocale(), Intl formatters
└── i18n/
    └── locales/
        ├── he.ts            # Source-of-truth Hebrew dictionary (RTL)
        └── en.ts            # Strict Record<keyof typeof he, string> English parity

// Usage with interpolation & automatic document direction:
applyDocumentLocale('he'); // sets <html lang="he" dir="rtl" data-locale="he">
const label = formatHebrewPlural(3, 'פרומפט', 'פרומפטים', 'שני פרומפטים'); // "3 פרומפטים"`;

const HEBREW_FONT_CSS_SNIPPET = `/* index.html: Heebo (Hebrew UI), Rubik (display), Plus Jakarta Sans (Latin), JetBrains Mono (code) */
html[dir="rtl"] body,
html[lang="he"] body {
  font-family: 'Heebo', 'Rubik', 'Plus Jakarta Sans', -apple-system, sans-serif;
  line-height: 1.6;
}

code, pre, kbd, .font-mono {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  direction: ltr;
  unicode-bidi: isolate;
}

input[dir="auto"], textarea[dir="auto"] {
  unicode-bidi: plaintext;
}`;

export const ArchitectureAndI18nHub: React.FC<ArchitectureAndI18nHubProps> = ({
  user,
  promptsCount,
  foldersCount,
  language,
  onChangeLanguage,
  onOpenAuth,
  onManualSync,
  lastSyncTime,
  syncStatus,
  onShowToast,
  onOpen3DVault,
}) => {
  const isHe = language === 'he';
  const [activeTab, setActiveTab] = useState<'rtlSchema' | 'mobile' | 'backend' | 'hebrew'>('rtlSchema');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('prompts');
  const [selectedRtlTableId, setSelectedRtlTableId] = useState<string>(RTL_DB_TABLES[0].id);
  const [schemaDialect, setSchemaDialect] = useState<'sql' | 'firestore'>('sql');
  const [selectedWebFileId, setSelectedWebFileId] = useState<string>(REACT_RTL_STARTER_FILES[2].id);
  const [previewNav, setPreviewNav] = useState<'dashboard' | 'all' | 'favorites' | 'tags' | 'archive' | 'editor'>('all');
  const [previewCat, setPreviewCat] = useState<string | null>(null);
  const [previewPromptTitle, setPreviewPromptTitle] = useState('סיכום פגישה בעברית');
  const [previewPromptCategory, setPreviewPromptCategory] = useState<'writing' | 'coding' | 'marketing'>('writing');
  const [previewPromptDir, setPreviewPromptDir] = useState<'rtl' | 'ltr' | 'auto'>('rtl');
  const [previewPromptBody, setPreviewPromptBody] = useState(
    'אתה עוזר מנהלים בכיר. סכם את {{MEETING_NOTES}} לטבלת משימות, החלטות ותאריכי יעד.'
  );
  const [selectedFileId, setSelectedFileId] = useState<string>(RN_STARTER_FILES[1].id);
  const [mobileFramework, setMobileFramework] = useState<'react-native' | 'flutter'>('react-native');
  const [selectedFlutterFileId, setSelectedFlutterFileId] = useState<string>(
    FLUTTER_RTL_FILES[3]?.id ?? FLUTTER_RTL_FILES[0].id
  );
  const [completedPhases, setCompletedPhases] = useState<string[]>(['bootstrap']);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionPeers, setSessionPeers] = useState<{
    sessionId: string;
    peerCount: number;
    lastEventAt: number;
  }>({
    sessionId: 'initializing',
    peerCount: 1,
    lastEventAt: Date.now(),
  });

  // Live RTL & Hebrew sandbox state
  const [sandboxDir, setSandboxDir] = useState<'rtl' | 'ltr' | 'auto'>('rtl');
  const [sandboxCount, setSandboxCount] = useState<number>(2);
  const [sandboxInput, setSandboxInput] = useState<string>(
    'כתוב סיכום ארכיטקטוני עבור {{PROJECT_NAME}} עם דוגמת קוד `const sync = onSnapshot(ref)` ושמור ב-Firestore.'
  );

  useEffect(() => {
    const unsubscribe = subscribeToCrossTabSessions((info) => {
      setSessionPeers(info);
    });
    return unsubscribe;
  }, []);

  const coverage = useMemo(() => getLocalizationCoverage(), []);
  const selectedCollection =
    FIRESTORE_COLLECTIONS.find((c) => c.id === selectedCollectionId) ?? FIRESTORE_COLLECTIONS[1];

  const handleCopyBlock = async (id: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedId(id);
      onShowToast(
        isHe ? 'קטע הקוד הועתק ללוח בהצלחה' : 'Code snippet copied to clipboard',
        'success'
      );
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    }
  };

  const handlePingTabs = () => {
    broadcastSessionEvent({ type: 'PING', sessionId: sessionPeers.sessionId });
    onShowToast(
      isHe
        ? `שודר אות סנכרון לכל הלשוניות הפעילות (${sessionPeers.peerCount})`
        : `Broadcast sync ping sent to ${sessionPeers.peerCount} active tab(s)`,
      'info'
    );
  };

  const t = (key: string) => getTranslation(language, key);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 pb-28 md:pb-8 space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-white/10">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
            {isHe ? 'ארכיטקטורת מערכת ולוקליזציה' : 'System Architecture & Localization'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t('arch.title')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {t('arch.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpen3DVault}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
          >
            <Box className="w-3.5 h-3.5" />
            <span>{isHe ? 'פתח סטודיו 3D' : 'Open 3D Studio'}</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeLanguage(isHe ? 'en' : 'he')}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141414] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-500" />
            <span>{isHe ? 'החלף לאנגלית (LTR)' : 'Switch to Hebrew (RTL)'}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label={isHe ? 'תחומי ארכיטקטורה' : 'Architecture sections'}
        className="flex flex-nowrap sm:flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 w-full sm:w-fit overflow-x-auto no-scrollbar scroll-strip-x"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'rtlSchema'}
          onClick={() => setActiveTab('rtlSchema')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
            activeTab === 'rtlSchema'
              ? 'bg-white dark:bg-[#1a1a1a] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Table2 className="w-4 h-4 text-violet-500" />
          <span>{t('arch.tabRtlSchema')}</span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'mobile'}
          onClick={() => setActiveTab('mobile')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
            activeTab === 'mobile'
              ? 'bg-white dark:bg-[#1a1a1a] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Smartphone className="w-4 h-4 text-emerald-500" />
          <span>{t('arch.tabMobile')}</span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'backend'}
          onClick={() => setActiveTab('backend')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
            activeTab === 'backend'
              ? 'bg-white dark:bg-[#1a1a1a] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Database className="w-4 h-4 text-indigo-500" />
          <span>{t('arch.tabBackend')}</span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'hebrew'}
          onClick={() => setActiveTab('hebrew')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
            activeTab === 'hebrew'
              ? 'bg-white dark:bg-[#1a1a1a] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Globe className="w-4 h-4 text-blue-500" />
          <span>{t('arch.tabHebrew')}</span>
        </button>
      </div>

      {activeTab === 'rtlSchema' ? (
        <div className="space-y-6">
          {/* 1. RTL Database Schema Proposal */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Table2 className="w-4 h-4 text-violet-500" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {isHe
                      ? 'הצעת סכמת בסיס נתונים מוכנה ל-RTL ולממשק עברי'
                      : 'RTL & Hebrew-Ready Database Schema Proposal'}
                  </h2>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isHe
                    ? 'פרופילי משתמשים עם העדפת שפה/כיוון, קטגוריות מתורגמות (JSONB), אחסון פרומפטים BiDi ומערכת תגיות מנורמלת.'
                    : 'User profiles with locale/direction preferences, localized JSONB categories, BiDi prompt storage, and normalized Hebrew tagging.'}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 w-fit">
                <button
                  type="button"
                  onClick={() => setSchemaDialect('sql')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    schemaDialect === 'sql'
                      ? 'bg-white dark:bg-[#1c1c1e] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  PostgreSQL DDL
                </button>
                <button
                  type="button"
                  onClick={() => setSchemaDialect('firestore')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    schemaDialect === 'firestore'
                      ? 'bg-white dark:bg-[#1c1c1e] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Firestore NoSQL
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Table Selector */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-white/10 p-3 space-y-1.5">
                {RTL_DB_TABLES.map((tbl) => {
                  const active = tbl.id === selectedRtlTableId;
                  return (
                    <button
                      key={tbl.id}
                      type="button"
                      onClick={() => setSelectedRtlTableId(tbl.id)}
                      className={`w-full text-start px-3.5 py-2.5 rounded-xl transition-colors border ${
                        active
                          ? 'bg-violet-50/80 dark:bg-violet-500/10 border-violet-300 dark:border-violet-500/40'
                          : 'border-transparent hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white" dir="ltr">
                          {tbl.tableName}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {tbl.columns.length} {isHe ? 'עמודות' : 'cols'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {isHe ? tbl.titleHe : tbl.titleEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Active Table Columns Detail */}
              {(() => {
                const activeTable =
                  RTL_DB_TABLES.find((item) => item.id === selectedRtlTableId) || RTL_DB_TABLES[0];
                return (
                  <div className="lg:col-span-8 p-5 space-y-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {isHe ? activeTable.titleHe : activeTable.titleEn}
                        </h3>
                        <span
                          dir="ltr"
                          className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400"
                        >
                          Firestore: {activeTable.firestorePath}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {isHe ? activeTable.summaryHe : activeTable.summaryEn}
                      </p>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400">
                          <tr>
                            <th className="text-start font-semibold px-3 py-2">
                              {isHe ? 'עמודה' : 'Column'}
                            </th>
                            <th className="text-start font-semibold px-3 py-2">
                              {isHe ? 'טיפוס ואילוצים' : 'Type & Constraints'}
                            </th>
                            <th className="text-start font-semibold px-3 py-2">
                              {isHe ? 'התאמת RTL / עברית' : 'RTL / Hebrew Design Note'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                          {activeTable.columns.map((col) => (
                            <tr key={col.name} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                              <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap" dir="ltr">
                                {col.name}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[11px] text-indigo-600 dark:text-indigo-400" dir="ltr">
                                <div>{col.type}</div>
                                <div className="text-slate-400 text-[10px]">{col.constraints}</div>
                              </td>
                              <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300 leading-relaxed">
                                {isHe ? col.rtlNoteHe : col.rtlNoteEn}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Copyable Full DDL / Firestore Schema */}
            <div className="border-t border-slate-200 dark:border-white/10">
              <div className="px-5 py-3 bg-slate-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {schemaDialect === 'sql'
                    ? isHe
                      ? 'קובץ SQL מלא (PostgreSQL + pg_trgm לחיפוש עברי + JSONB)'
                      : 'Full PostgreSQL DDL (UTF-8 + pg_trgm Hebrew search + JSONB)'
                    : isHe
                      ? 'מבנה מקביל ב-Firebase Firestore (NoSQL)'
                      : 'Equivalent Firebase Firestore Document Model'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyBlock(
                      `rtl-schema-${schemaDialect}`,
                      schemaDialect === 'sql' ? RTL_SQL_DDL : RTL_FIRESTORE_EQUIVALENT
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
                >
                  {copiedId === `rtl-schema-${schemaDialect}` ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{isHe ? 'העתק סכמה' : 'Copy Schema'}</span>
                </button>
              </div>
              <pre
                dir="ltr"
                className="p-4 text-[11px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto max-h-80"
              >
                <code>{schemaDialect === 'sql' ? RTL_SQL_DDL : RTL_FIRESTORE_EQUIVALENT}</code>
              </pre>
            </div>
          </section>

          {/* 2. React + Tailwind RTL Project Structure & Interactive Hebrew Sidebar Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Project Structure Tree */}
            <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderTree className="w-4 h-4 text-indigo-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isHe ? 'מבנה פרויקט React + Tailwind CSS (RTL)' : 'React + Tailwind CSS (RTL) Project Structure'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyBlock('web-tree', REACT_TAILWIND_RTL_TREE)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                  title={isHe ? 'העתק עץ תיקיות' : 'Copy directory tree'}
                >
                  {copiedId === 'web-tree' ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
              <pre
                dir="ltr"
                className="flex-1 p-4 text-[11px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto"
              >
                <code>{REACT_TAILWIND_RTL_TREE}</code>
              </pre>
            </section>

            {/* Live Interactive Hebrew RTL Sidebar Preview */}
            <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PanelRight className="w-4 h-4 text-emerald-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isHe ? 'תצוגה חיה: סרגל ניווט צדי בעברית (RTL)' : 'Live Preview: Hebrew RTL Navigation Sidebar'}
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-slate-400" dir="ltr">
                  dir=&quot;rtl&quot; · border-e · ms-auto
                </span>
              </div>

              <div
                dir="rtl"
                className="flex-1 flex flex-col sm:flex-row bg-slate-50 dark:bg-[#0b0b0d] min-h-[340px]"
              >
                {/* Mini Hebrew RTL Sidebar */}
                <aside className="w-full sm:w-52 shrink-0 bg-white dark:bg-[#151518] border-b sm:border-b-0 sm:border-e border-slate-200 dark:border-white/10 flex flex-col">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">Prompt Vault</div>
                    <div className="text-[11px] text-slate-400">כספת פרומפטים בעברית</div>
                  </div>
                  <div className="p-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewCat(null);
                        setPreviewNav('editor');
                      }}
                      className={`w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                        previewNav === 'editor'
                          ? 'bg-indigo-700 text-white ring-2 ring-indigo-400/40'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>פרומפט חדש / עריכה</span>
                    </button>
                  </div>
                  <nav className="flex-1 px-2.5 pb-3 space-y-0.5 text-xs">
                    {[
                      { id: 'dashboard' as const, label: 'לוח בקרה', icon: LayoutDashboard },
                      { id: 'all' as const, label: 'כל הפרומפטים', icon: FolderOpen },
                      { id: 'favorites' as const, label: 'מועדפים', icon: Star },
                      { id: 'tags' as const, label: 'תגיות וקטגוריות', icon: Tags },
                      { id: 'archive' as const, label: 'ארכיון', icon: Archive },
                    ].map(({ id, label, icon: Icon }) => {
                      const active = previewNav === id && !previewCat;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setPreviewCat(null);
                            setPreviewNav(id);
                          }}
                          className={`w-full min-h-[36px] flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-start transition-colors ${
                            active
                              ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 font-medium'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{label}</span>
                          {active && <ChevronLeft className="w-3.5 h-3.5 ms-auto opacity-70" />}
                        </button>
                      );
                    })}

                    <div className="pt-3 pb-1 px-2 text-[10px] font-bold text-slate-400">קטגוריות</div>
                    {[
                      { id: 'writing', label: 'כתיבה ותוכן', count: 14, color: '#8B5CF6' },
                      { id: 'coding', label: 'פיתוח וקוד', count: 22, color: '#10B981' },
                      { id: 'marketing', label: 'שיווק ומכירות', count: 9, color: '#0EA5E9' },
                    ].map((cat) => {
                      const active = previewCat === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setPreviewCat(cat.id);
                            setPreviewNav('all');
                          }}
                          className={`w-full min-h-[34px] flex items-center gap-2 px-2.5 py-1 rounded-lg text-start transition-colors ${
                            active
                              ? 'bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white font-bold'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5'
                          }`}
                        >
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                          <span className="truncate">{cat.label}</span>
                          <span className="ms-auto text-[11px] text-slate-400 tabular-nums">{cat.count}</span>
                        </button>
                      );
                    })}
                  </nav>
                </aside>

                {/* Preview Canvas: Dashboard / Category Filter / Dedicated Create-Edit RTL Interface */}
                <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                  {previewNav === 'editor' ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                            ממשק יצירה / עריכה ייעודי (Create/Edit RTL)
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            עריכת פרומפט דו-כיווני
                          </h4>
                        </div>
                        <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-0.5 rounded-lg text-[10px] font-mono" dir="ltr">
                          {(['rtl', 'auto', 'ltr'] as const).map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setPreviewPromptDir(d)}
                              className={`px-2 py-0.5 rounded-md uppercase ${
                                previewPromptDir === d
                                  ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 font-bold'
                                  : 'text-slate-500'
                              }`}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={previewPromptTitle}
                          onChange={(e) => setPreviewPromptTitle(e.target.value)}
                          dir={previewPromptDir}
                          placeholder="כותרת הפרומפט..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#151518] text-xs font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                        />
                        <select
                          value={previewPromptCategory}
                          onChange={(e) => setPreviewPromptCategory(e.target.value as 'writing' | 'coding' | 'marketing')}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#151518] text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/40"
                        >
                          <option value="writing">קטגוריה: כתיבה ותוכן</option>
                          <option value="coding">קטגוריה: פיתוח וקוד</option>
                          <option value="marketing">קטגוריה: שיווק ומכירות</option>
                        </select>
                      </div>

                      <textarea
                        rows={3}
                        value={previewPromptBody}
                        onChange={(e) => setPreviewPromptBody(e.target.value)}
                        dir={previewPromptDir}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#151518] text-xs text-slate-800 dark:text-slate-200 leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
                      />

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewPromptBody((prev) => `${prev} {{VARIABLE}}`)}
                          className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 hover:underline"
                          dir="ltr"
                        >
                          + {'{{VARIABLE}}'}
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewNav('all')}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                          >
                            ביטול
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewNav('all');
                              onShowToast(
                                isHe ? 'הפרומפט נשמר בתצוגה המקדימה (RTL)' : 'Saved in RTL navigation preview',
                                'success'
                              );
                            }}
                            className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                          >
                            שמור פרומפט
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                          תצוגה פעילה בתוך פריסת RTL
                        </div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">
                          {previewCat === 'writing'
                            ? 'קטגוריה: כתיבה ותוכן'
                            : previewCat === 'coding'
                              ? 'קטגוריה: פיתוח וקוד'
                              : previewCat === 'marketing'
                                ? 'קטגוריה: שיווק ומכירות'
                                : previewNav === 'dashboard'
                                  ? 'לוח בקרה ראשי'
                                  : previewNav === 'favorites'
                                    ? 'פרומפטים מועדפים'
                                    : previewNav === 'tags'
                                      ? 'תגיות וקטגוריות'
                                      : previewNav === 'archive'
                                        ? 'ארכיון פרומפטים'
                                        : 'כל הפרומפטים'}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          סרגל הצד מעוגן לצד ימין (<code className="text-indigo-500">start-0</code>), הגבול הפנימי מוגדר עם{' '}
                          <code className="text-indigo-500">border-e</code>, והמונים מיושרים לשמאל באמצעות{' '}
                          <code className="text-indigo-500">ms-auto</code>.
                        </p>
                      </div>

                      <div className="rounded-xl bg-white dark:bg-[#151518] border border-slate-200 dark:border-white/10 p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                            {previewPromptTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPreviewNav('editor')}
                            className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                          >
                            ערוך
                          </button>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 line-clamp-2" dir={previewPromptDir}>
                          {previewPromptBody}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* 3. Copyable React + Tailwind RTL Starter Files */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCode2 className="w-4 h-4 text-indigo-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isHe ? 'קבצי תצורה ורכיב סרגל הניווט (React + Tailwind RTL)' : 'Starter Config & Hebrew RTL Sidebar Files'}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {REACT_RTL_STARTER_FILES.map((file) => {
                  const active = file.id === selectedWebFileId;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setSelectedWebFileId(file.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white font-semibold'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                      }`}
                      dir="ltr"
                    >
                      {file.path.split('/').pop()}
                    </button>
                  );
                })}
              </div>
            </div>

            {(() => {
              const activeFile =
                REACT_RTL_STARTER_FILES.find((f) => f.id === selectedWebFileId) ||
                REACT_RTL_STARTER_FILES[0];
              return (
                <div>
                  <div className="px-5 py-2.5 bg-slate-50/70 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                        {activeFile.path}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {isHe ? activeFile.titleHe : activeFile.titleEn}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyBlock(`web-file-${activeFile.id}`, activeFile.code)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors"
                    >
                      {copiedId === `web-file-${activeFile.id}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{isHe ? 'העתק קובץ' : 'Copy File'}</span>
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="p-4 text-[11px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto max-h-[420px]"
                  >
                    <code>{activeFile.code}</code>
                  </pre>
                </div>
              );
            })()}
          </section>
        </div>
      ) : activeTab === 'mobile' ? (
        <div className="space-y-6">
          {/* Step-by-Step Implementation Plan */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ListChecks className="w-4 h-4 text-indigo-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isHe
                    ? 'תוכנית יישום שלב-אחר-שלב: React Native (Expo) + Firebase'
                    : 'Step-by-Step Implementation Plan: React Native (Expo) + Firebase'}
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                {isHe
                  ? `${completedPhases.length} מתוך ${RN_IMPLEMENTATION_PHASES.length} שלבים הושלמו`
                  : `${completedPhases.length} of ${RN_IMPLEMENTATION_PHASES.length} phases checked`}
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {RN_IMPLEMENTATION_PHASES.map((phase) => {
                const isDone = completedPhases.includes(phase.id);
                const deliverables = isHe ? phase.deliverablesHe : phase.deliverablesEn;
                return (
                  <div
                    key={phase.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCompletedPhases((prev) =>
                            prev.includes(phase.id)
                              ? prev.filter((id) => id !== phase.id)
                              : [...prev, phase.id]
                          )
                        }
                        aria-label={isHe ? `סמן שלב ${phase.step}` : `Toggle phase ${phase.step}`}
                        className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0"
                      >
                        {isDone ? (
                          <CheckSquare className="w-5 h-5" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                        )}
                      </button>

                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                            {isHe ? phase.durationHe : phase.durationEn}
                          </span>
                          <span>·</span>
                          <span className="font-mono text-[11px]" dir="ltr">
                            {phase.packages.join(' · ')}
                          </span>
                        </div>

                        <h3 className={`text-sm sm:text-base font-bold ${isDone ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>
                          {phase.step}. {isHe ? phase.titleHe : phase.titleEn}
                        </h3>

                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                          {isHe ? phase.summaryHe : phase.summaryEn}
                        </p>

                        <ul className="pt-1 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                          {deliverables.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span className="text-indigo-500 font-bold">·</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 lg:pt-1">
                      {phase.fileIds.map((fId) => {
                        const file = RN_STARTER_FILES.find((f) => f.id === fId);
                        if (!file) return null;
                        const active = selectedFileId === fId;
                        return (
                          <button
                            key={fId}
                            type="button"
                            onClick={() => setSelectedFileId(fId)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-indigo-400'
                            }`}
                            dir="ltr"
                          >
                            <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{file.path.split('/').pop()}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Interactive React Native & Flutter RTL Starter Code Explorer */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Code2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {isHe
                      ? 'קוד התחלה ומדריך RTL למובייל (React Native & Flutter)'
                      : 'Mobile RTL & Hebrew Localization Explorer (React Native & Flutter)'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {mobileFramework === 'react-native'
                      ? isHe
                        ? 'כולל AuthScreen, DashboardScreen, SavePromptScreen, אתחול Firebase ו-I18nManager ל-RTL'
                        : 'Includes AuthScreen, DashboardScreen, SavePromptScreen, Firebase persistence & I18nManager RTL'
                      : isHe
                        ? 'כולל קבצי לוקליזציה ARB בעברית/אנגלית, תפריט Drawer מימין, EdgeInsetsDirectional ושדות BiDi'
                        : 'Includes Hebrew/English ARB files, MaterialApp RTL mirroring, RTL Drawer, EdgeInsetsDirectional & BiDi fields'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setMobileFramework('react-native')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      mobileFramework === 'react-native'
                        ? 'bg-white dark:bg-[#1c1c1e] text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    React Native (Expo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileFramework('flutter')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      mobileFramework === 'flutter'
                        ? 'bg-white dark:bg-[#1c1c1e] text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Flutter RTL & ARB
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const files = mobileFramework === 'react-native' ? RN_STARTER_FILES : FLUTTER_RTL_FILES;
                    const bundleKey = mobileFramework === 'react-native' ? 'rn-all-files' : 'flutter-all-files';
                    const bundle = files.map((f) => `// ===== ${f.path} =====\n${f.code}`).join('\n\n');
                    handleCopyBlock(bundleKey, bundle);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors shrink-0"
                >
                  {copiedId === (mobileFramework === 'react-native' ? 'rn-all-files' : 'flutter-all-files') ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedId === (mobileFramework === 'react-native' ? 'rn-all-files' : 'flutter-all-files')
                      ? isHe ? 'כל הקבצים הועתקו!' : 'All files copied!'
                      : isHe ? 'העתק את כל חבילת הקוד' : 'Copy full starter bundle'}
                  </span>
                </button>
              </div>
            </div>

            {mobileFramework === 'react-native' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Starter File Tree */}
                <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5">
                  {RN_STARTER_FILES.map((file) => {
                    const active = file.id === selectedFileId;
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => setSelectedFileId(file.id)}
                        className={`w-full text-start px-4 py-3 transition-colors ${
                          active
                            ? 'bg-indigo-50/80 dark:bg-indigo-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400 truncate" dir="ltr">
                          {file.path}
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                          {isHe ? file.titleHe : file.titleEn}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {isHe ? file.summaryHe : file.summaryEn}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Active File Viewer */}
                {(() => {
                  const activeFile =
                    RN_STARTER_FILES.find((f) => f.id === selectedFileId) ?? RN_STARTER_FILES[0];
                  return (
                    <div className="lg:col-span-8 flex flex-col min-w-0">
                      <div className="px-5 py-3.5 bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate" dir="ltr">
                            {activeFile.path}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {isHe ? activeFile.summaryHe : activeFile.summaryEn}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyBlock(activeFile.id, activeFile.code)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1a1d] text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors shrink-0"
                        >
                          {copiedId === activeFile.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{isHe ? 'העתק קובץ' : 'Copy file'}</span>
                        </button>
                      </div>

                      <pre
                        dir="ltr"
                        className="flex-1 p-5 text-xs leading-relaxed font-mono bg-[#0d1117] text-slate-200 overflow-x-auto max-h-[540px]"
                      >
                        <code>{activeFile.code}</code>
                      </pre>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Flutter File Tree */}
                <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5">
                  {FLUTTER_RTL_FILES.map((file) => {
                    const active = file.id === selectedFlutterFileId;
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => setSelectedFlutterFileId(file.id)}
                        className={`w-full text-start px-4 py-3 transition-colors ${
                          active
                            ? 'bg-sky-50/80 dark:bg-sky-950/35'
                            : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400 truncate" dir="ltr">
                          {file.path}
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                          {isHe ? file.titleHe : file.titleEn}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 uppercase">
                          {file.language}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Active Flutter File Viewer */}
                {(() => {
                  const activeFile =
                    FLUTTER_RTL_FILES.find((f) => f.id === selectedFlutterFileId) ?? FLUTTER_RTL_FILES[0];
                  return (
                    <div className="lg:col-span-8 flex flex-col min-w-0">
                      <div className="px-5 py-3.5 bg-slate-50 dark:bg-white/[0.03] border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate" dir="ltr">
                            {activeFile.path}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {isHe ? activeFile.titleHe : activeFile.titleEn}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyBlock(activeFile.id, activeFile.code)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1a1d] text-slate-700 dark:text-slate-200 hover:border-sky-400 transition-colors shrink-0"
                        >
                          {copiedId === activeFile.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{isHe ? 'העתק קובץ' : 'Copy file'}</span>
                        </button>
                      </div>

                      <pre
                        dir="ltr"
                        className="flex-1 p-5 text-xs leading-relaxed font-mono bg-[#0d1117] text-slate-200 overflow-x-auto max-h-[540px]"
                      >
                        <code>{activeFile.code}</code>
                      </pre>
                    </div>
                  );
                })()}
              </div>
            )}
          </section>
        </div>
      ) : activeTab === 'backend' ? (
        <div className="space-y-6">
          {/* Live Telemetry Summary Strip (clean tabular layout, zero pills) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{isHe ? 'אימות Firebase Auth' : 'Firebase Auth'}</span>
                <Lock className="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {user ? user.email || user.displayName : isHe ? 'מצב מקומי (אורח)' : 'Local Guest Mode'}
              </div>
              {!user ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline pt-0.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isHe ? 'התחבר לסנכרון ענן' : 'Sign in for cloud sync'}</span>
                </button>
              ) : (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {isHe ? 'מחובר ומאומת' : 'Authenticated session'}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{isHe ? 'מסד נתונים Firestore' : 'Firestore Instance'}</span>
                <Database className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <div className="text-xs font-mono font-semibold text-slate-900 dark:text-white truncate" dir="ltr">
                {firebaseConfig.firestoreDatabaseId || '(default)'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {isHe
                  ? `${formatLocalizedNumber(promptsCount, 'he')} פרומפטים · ${formatLocalizedNumber(foldersCount, 'he')} תיקיות`
                  : `${formatLocalizedNumber(promptsCount, 'en')} prompts · ${formatLocalizedNumber(foldersCount, 'en')} folders`}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{isHe ? 'סנכרון חוצה-סשנים' : 'Multi-Session Tabs'}</span>
                <Radio className="w-3.5 h-3.5 text-emerald-500" />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                {isHe
                  ? `${sessionPeers.peerCount} לשוניות פעילות`
                  : `${sessionPeers.peerCount} active tab(s)`}
              </div>
              <button
                type="button"
                onClick={handlePingTabs}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {isHe ? 'בדיקת תקשורת BroadcastChannel' : 'Ping BroadcastChannel peers'}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{isHe ? 'סטטוס סנכרון' : 'Cloud Sync State'}</span>
                <RefreshCw
                  className={`w-3.5 h-3.5 text-slate-500 ${syncStatus === 'syncing' ? 'animate-spin text-indigo-500' : ''}`}
                />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {syncStatus === 'syncing'
                  ? isHe
                    ? 'מסנכרן כעת...'
                    : 'Syncing now...'
                  : syncStatus === 'saved'
                  ? isHe
                    ? 'מעודכן מול הענן'
                    : 'Synced with cloud'
                  : syncStatus === 'error'
                  ? isHe
                    ? 'שגיאת חיבור'
                    : 'Sync error'
                  : isHe
                  ? 'מוכן לסנכרון'
                  : 'Ready to sync'}
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {lastSyncTime
                    ? formatLocalizedDate(lastSyncTime, language, {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })
                    : isHe
                    ? 'טרם סונכרן'
                    : 'Not synced yet'}
                </span>
                <button
                  type="button"
                  onClick={() => onManualSync()}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {isHe ? 'סנכרן עכשיו' : 'Sync now'}
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Schema Explorer */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FileJson className="w-4 h-4 text-indigo-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isHe ? 'סכימת מסד הנתונים ב-Firestore' : 'Firestore Collection Schema Explorer'}
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                firebase-blueprint.json · firestore.rules
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Collection List */}
              <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5">
                {FIRESTORE_COLLECTIONS.map((col) => {
                  const active = col.id === selectedCollection.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setSelectedCollectionId(col.id)}
                      className={`w-full text-start px-4 py-3.5 transition-colors ${
                        active
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400 truncate" dir="ltr">
                        {col.path}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {isHe ? col.titleHe : col.titleEn}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {isHe ? col.accessHe : col.accessEn}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Collection Detail */}
              <div className="lg:col-span-8 p-5 space-y-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                    {selectedCollection.path}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {isHe ? selectedCollection.titleHe : selectedCollection.titleEn}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {isHe ? selectedCollection.descriptionHe : selectedCollection.descriptionEn}
                  </p>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-white/5 text-xs text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="text-start font-semibold px-3.5 py-2.5">
                          {isHe ? 'שדה' : 'Field'}
                        </th>
                        <th className="text-start font-semibold px-3.5 py-2.5">
                          {isHe ? 'טיפוס' : 'Type'}
                        </th>
                        <th className="text-start font-semibold px-3.5 py-2.5">
                          {isHe ? 'אימות ואבטחה' : 'Validation & Bounds'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {selectedCollection.fields.map((field) => (
                        <tr key={field.name} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                          <td className="px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100" dir="ltr">
                            {field.name}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-xs text-indigo-600 dark:text-indigo-400" dir="ltr">
                            {field.type}
                          </td>
                          <td className="px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                            {field.rule}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          {/* Implementation Blueprint Code Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              {
                id: 'auth',
                icon: Shield,
                title: isHe ? '1. אימות משתמשים (Auth)' : '1. User Authentication',
                desc: isHe
                  ? 'התחברות מאובטחת באמצעות Google Sign-In עם האזנה לשינויי סשן.'
                  : 'Popup-based Google OAuth with reactive session hydration.',
                code: AUTH_SNIPPET,
              },
              {
                id: 'rules',
                icon: Lock,
                title: isHe ? '2. חוקי אבטחה ואימות' : '2. Firestore Security Rules',
                desc: isHe
                  ? 'בידוד מלא לפי UID, אימות אורך שדות ומניעת הסלמת הרשאות.'
                  : 'Strict UID ownership scoping, payload bounds, and immutable keys.',
                code: RULES_SNIPPET,
              },
              {
                id: 'sync',
                icon: Layers,
                title: isHe ? '3. סנכרון רב-מכשירים ולשוניות' : '3. Multi-Session Sync',
                desc: isHe
                  ? 'מאזין זמן אמת ב-Firestore בשילוב BroadcastChannel לסנכרון לשוניות.'
                  : 'Real-time Firestore onSnapshot paired with BroadcastChannel tab sync.',
                code: SYNC_SNIPPET,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="flex flex-col rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden"
                >
                  <div className="p-4 border-b border-slate-200 dark:border-white/10 flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <Icon className="w-4 h-4 text-indigo-500 shrink-0" />
                        <span>{card.title}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{card.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyBlock(card.id, card.code)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors shrink-0"
                      title={isHe ? 'העתק קוד' : 'Copy code'}
                    >
                      {copiedId === card.id ? (
                        <Check className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="flex-1 p-4 text-[11px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto"
                  >
                    <code>{card.code}</code>
                  </pre>
                </div>
              );
            })}
          </div>

          {/* Secure Backend REST API Endpoints & Middleware Pattern */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isHe
                    ? 'נקודות קצה מאובטחות (REST API Endpoints) לניהול פרומפטים ותגיות'
                    : 'Secure Backend REST API Endpoints Specification'}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-400" dir="ltr">
                Bearer Token · Zod Validation · Owner-Scoped Queries
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-start font-semibold px-4 py-2.5">{isHe ? 'שיטה ונתיב' : 'Method & Route'}</th>
                    <th className="text-start font-semibold px-4 py-2.5">{isHe ? 'תיאור פעולה' : 'Purpose'}</th>
                    <th className="text-start font-semibold px-4 py-2.5">{isHe ? 'אבטחה והרשאה' : 'Security & Auth'}</th>
                    <th className="text-start font-semibold px-4 py-2.5">{isHe ? 'פרמטרים / גוף בקשה' : 'Payload / Query'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {BACKEND_API_ENDPOINTS.map((ep) => (
                    <tr key={ep.id} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3 whitespace-nowrap font-mono" dir="ltr">
                        <span
                          className={`inline-block me-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            ep.method === 'GET'
                              ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                              : ep.method === 'POST'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : ep.method === 'PATCH'
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                          }`}
                        >
                          {ep.method}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">{ep.path}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        <div>{isHe ? ep.summaryHe : ep.summaryEn}</div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5" dir="ltr">
                          {ep.responseCodes}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-[11px]" dir="ltr">
                        {ep.authRule}
                      </td>
                      <td className="px-4 py-3 text-indigo-600 dark:text-indigo-400 font-mono text-[11px]" dir="ltr">
                        {ep.payloadSummary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-200 dark:border-white/10">
              <div className="px-5 py-2.5 bg-slate-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isHe
                    ? 'דפוס Middleware מאובטח: אימות Token, ולידציית Zod ומחיקה מוגנת IDOR'
                    : 'Secure Express Pattern: Bearer Auth, Zod Schema Validation & IDOR-Safe Delete'}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyBlock('api-auth-mw', API_AUTH_MIDDLEWARE_SNIPPET)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors"
                >
                  {copiedId === 'api-auth-mw' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{isHe ? 'העתק קוד' : 'Copy Code'}</span>
                </button>
              </div>
              <pre
                dir="ltr"
                className="p-4 text-[11px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto max-h-80"
              >
                <code>{API_AUTH_MIDDLEWARE_SNIPPET}</code>
              </pre>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Live Localization Audit Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isHe ? 'כיוון מסמך פעיל' : 'Active Document Direction'}
              </div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white uppercase font-mono" dir="ltr">
                {language} · {getDirection(language)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isHe ? 'מסונכרן אוטומטית עם תגית <html>' : 'Auto-synced on <html> root'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isHe ? 'כיסוי מילון עברית / אנגלית' : 'Dictionary Parity Audit'}
              </div>
              <div className="flex items-center gap-1.5 text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                <CheckCircle2 className="w-4 h-4" />
                <span>{coverage.coveragePct}%</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {isHe
                  ? `${coverage.heCount} מחרוזות עברית · ${coverage.enCount} אנגלית`
                  : `${coverage.heCount} HE keys · ${coverage.enCount} EN keys`}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isHe ? 'משפחת פונטים עברית' : 'Hebrew Font Stack'}
              </div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white">
                Heebo · Rubik
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                JetBrains Mono (LTR isolate)
              </p>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isHe ? 'פורמט תאריך ומספרים (Intl)' : 'Locale Intl Formatting'}
              </div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                {formatLocalizedDate(new Date(), language)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatHebrewPlural(promptsCount, 'פרומפט', 'פרומפטים', 'שני פרומפטים')}
              </p>
            </div>
          </div>

          {/* Interactive Hebrew & BiDi Live Tester */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Type className="w-4 h-4 text-blue-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isHe ? 'מעבדת בדיקת עברית, RTL וטקסט דו-כיווני (BiDi)' : 'Live Hebrew, RTL & Bi-Directional Sandbox'}
                </h2>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/15 overflow-hidden text-xs font-semibold">
                {(['rtl', 'auto', 'ltr'] as const).map((dirOption) => (
                  <button
                    key={dirOption}
                    type="button"
                    onClick={() => setSandboxDir(dirOption)}
                    className={`px-3 py-1.5 uppercase transition-colors ${
                      sandboxDir === dirOption
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-[#161616] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    dir="{dirOption}"
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isHe ? 'קלט דו-כיווני (עברית + קוד + משתנים)' : 'Mixed Hebrew + Code + Variable Input'}
                </label>
                <textarea
                  dir={sandboxDir}
                  value={sandboxInput}
                  onChange={(e) => setSandboxInput(e.target.value)}
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0d0d0d] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {isHe ? 'תצוגה מרונדרת עם בידוד קוד LTR' : 'Rendered Preview with LTR Code Isolation'}
                </div>
                <div
                  dir={sandboxDir}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#161616] p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 min-h-[76px]"
                >
                  {sandboxInput.split(/(`[^`]+`|\{\{[^}]+\}\})/g).map((segment, idx) => {
                    if (segment.startsWith('`') && segment.endsWith('`')) {
                      return (
                        <code
                          key={idx}
                          className="mx-1 px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-white/10 text-indigo-700 dark:text-indigo-300 text-xs"
                        >
                          {segment.slice(1, -1)}
                        </code>
                      );
                    }
                    if (segment.startsWith('{{') && segment.endsWith('}}')) {
                      return (
                        <code
                          key={idx}
                          className="mx-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 text-xs font-semibold"
                        >
                          {segment}
                        </code>
                      );
                    }
                    return <React.Fragment key={idx}>{segment}</React.Fragment>;
                  })}
                </div>

                {/* Hebrew Pluralization Tester */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span>{isHe ? 'ריבוי עברי (יחיד/זוגי/רבים):' : 'Hebrew Pluralization:'}</span>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      value={sandboxCount}
                      onChange={(e) => setSandboxCount(Number(e.target.value))}
                      className="w-24 accent-indigo-600"
                    />
                  </div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatHebrewPlural(sandboxCount, 'פרומפט', 'פרומפטים', 'שני פרומפטים')}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* RTL Logical CSS Table */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isHe ? 'מדריך התאמות פריסת RTL ב-Tailwind CSS' : 'Tailwind CSS Logical RTL Layout Matrix'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-white/5 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-start font-semibold px-4 py-2.5">
                      {isHe ? 'מחלקה פיזית (להימנע)' : 'Physical (Avoid)'}
                    </th>
                    <th className="text-start font-semibold px-4 py-2.5">
                      {isHe ? 'מחלקה לוגית מומלצת' : 'Logical RTL-Safe'}
                    </th>
                    <th className="text-start font-semibold px-4 py-2.5">
                      {isHe ? 'שימוש מומלץ' : 'Purpose'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {RTL_LOGICAL_MAPPING.map((row) => (
                    <tr key={row.logical} className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-2.5 font-mono text-xs text-rose-600 dark:text-rose-400" dir="ltr">
                        {row.physical}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400" dir="ltr">
                        {row.logical}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                        {isHe ? row.purposeHe : row.purposeEn}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Code Structure & Font Strategy Snippets */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              {
                id: 'i18n-struct',
                title: isHe ? 'מבנה קבצי תרגום מודולרי (Type-Safe)' : 'Modular Type-Safe Locale Structure',
                code: I18N_STRUCTURE_SNIPPET,
              },
              {
                id: 'hebrew-fonts',
                title: isHe ? 'ניהול פונטים עבריים ובידוד קוד (CSS)' : 'Hebrew Typography & BiDi Isolation CSS',
                code: HEBREW_FONT_CSS_SNIPPET,
              },
            ].map((block) => (
              <div
                key={block.id}
                className="flex flex-col rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {block.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyBlock(block.id, block.code)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                    title={isHe ? 'העתק קוד' : 'Copy code'}
                  >
                    {copiedId === block.id ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <pre
                  dir="ltr"
                  className="flex-1 p-4 text-[11px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto"
                >
                  <code>{block.code}</code>
                </pre>
              </div>
            ))}
          </div>

          {/* Central I18nProvider & useI18n Hook Pattern */}
          <section className="rounded-2xl bg-white dark:bg-[#121212] border border-slate-200 dark:border-white/10 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {isHe
                  ? 'דפוס I18nProvider ו-Hook מרכזי (useI18n) עם סנכרון אוטומטי של dir="rtl"'
                  : 'Central I18nProvider & useI18n() Hook Pattern with Automatic RTL Sync'}
              </span>
              <button
                type="button"
                onClick={() => handleCopyBlock('i18n-provider', I18N_PROVIDER_PATTERN_SNIPPET)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1a1a1a] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors"
              >
                {copiedId === 'i18n-provider' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{isHe ? 'העתק קוד' : 'Copy Code'}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-4 text-[11px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto max-h-96"
            >
              <code>{I18N_PROVIDER_PATTERN_SNIPPET}</code>
            </pre>
          </section>
        </div>
      )}
    </div>
  );
};
