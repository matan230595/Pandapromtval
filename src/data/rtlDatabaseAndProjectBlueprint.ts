export interface RtlTableColumn {
  name: string;
  type: string;
  constraints: string;
  rtlNoteHe: string;
  rtlNoteEn: string;
}

export interface RtlTableProposal {
  id: string;
  tableName: string;
  firestorePath: string;
  titleHe: string;
  titleEn: string;
  summaryHe: string;
  summaryEn: string;
  columns: RtlTableColumn[];
}

export interface WebStarterFile {
  id: string;
  path: string;
  titleHe: string;
  titleEn: string;
  language: string;
  code: string;
}

export const RTL_DB_TABLES: RtlTableProposal[] = [
  {
    id: 'user_profiles',
    tableName: 'user_profiles',
    firestorePath: '/users/{userId}',
    titleHe: 'פרופילי משתמשים והעדפות שפה (RTL)',
    titleEn: 'User Profiles & RTL Preferences',
    summaryHe:
      'שומר את זהות המשתמש לצד העדפת שפת ממשק (ברירת מחדל he), כיוון פריסה (rtl/ltr), אזור זמן וערכת נושא.',
    summaryEn:
      'Stores user identity alongside UI locale (default he), layout direction (rtl/ltr), timezone, and theme.',
    columns: [
      {
        name: 'id',
        type: 'UUID PRIMARY KEY',
        constraints: 'FK -> auth.users(id)',
        rtlNoteHe: 'מזהה ייחודי בלתי ניתן לשינוי מהאימות',
        rtlNoteEn: 'Immutable auth identity UUID',
      },
      {
        name: 'display_name',
        type: 'VARCHAR(120)',
        constraints: 'NOT NULL',
        rtlNoteHe: 'תומך מלא ביוניקוד (עברית/אנגלית) בקידוד UTF-8',
        rtlNoteEn: 'Full UTF-8 support for Hebrew & Latin names',
      },
      {
        name: 'preferred_locale',
        type: 'VARCHAR(10)',
        constraints: "NOT NULL DEFAULT 'he'",
        rtlNoteHe: 'קוד שפת הממשק (he, en, ar) לניהול i18n ופורמט תאריכים',
        rtlNoteEn: 'UI locale tag (he, en, ar) for i18n & Intl formatting',
      },
      {
        name: 'text_direction',
        type: 'VARCHAR(3)',
        constraints: "CHECK (IN ('rtl','ltr')) DEFAULT 'rtl'",
        rtlNoteHe: 'כיוון מסמך ברירת מחדל (<html dir="rtl">)',
        rtlNoteEn: 'Default document direction (<html dir="rtl">)',
      },
      {
        name: 'timezone',
        type: 'VARCHAR(64)',
        constraints: "NOT NULL DEFAULT 'Asia/Jerusalem'",
        rtlNoteHe: 'אזור זמן לחישוב תזכורות ותאריכים מקומיים',
        rtlNoteEn: 'Timezone for localized reminders & dates',
      },
      {
        name: 'updated_at',
        type: 'TIMESTAMPTZ',
        constraints: 'NOT NULL DEFAULT NOW()',
        rtlNoteHe: 'חותמת זמן לסנכרון חוצה-מכשירים',
        rtlNoteEn: 'Cross-device sync timestamp',
      },
    ],
  },
  {
    id: 'categories',
    tableName: 'categories',
    firestorePath: '/users/{userId}/categories/{categoryId}',
    titleHe: 'קטגוריות רב-לשוניות (Localized Categories)',
    titleEn: 'Localized Prompt Categories',
    summaryHe:
      'טבלת קטגוריות שתומכת גם בקטגוריות מערכת גלובליות וגם בקטגוריות אישיות, עם תוויות מתורגמות ב-JSONB.',
    summaryEn:
      'Supports both system defaults and user-defined categories with JSONB localized label maps.',
    columns: [
      {
        name: 'id',
        type: 'UUID PRIMARY KEY',
        constraints: 'DEFAULT gen_random_uuid()',
        rtlNoteHe: 'מפתח ראשי של הקטגוריה',
        rtlNoteEn: 'Category primary identifier',
      },
      {
        name: 'user_id',
        type: 'UUID NULL',
        constraints: 'FK -> user_profiles(id) ON DELETE CASCADE',
        rtlNoteHe: 'NULL עבור קטגוריות מערכת, או מזהה המשתמש לקטגוריות אישיות',
        rtlNoteEn: 'NULL for shared system categories, user UUID for custom ones',
      },
      {
        name: 'slug',
        type: 'VARCHAR(64)',
        constraints: 'NOT NULL, UNIQUE(user_id, slug)',
        rtlNoteHe: 'מזהה URL יציב באנגלית (כגון writing, coding) שאינו תלוי שפה',
        rtlNoteEn: 'Language-agnostic stable key (e.g. writing, coding)',
      },
      {
        name: 'labels',
        type: 'JSONB',
        constraints: 'NOT NULL',
        rtlNoteHe: 'מיפוי שפות: {"he": "כתיבה ושיווק", "en": "Writing & Marketing"}',
        rtlNoteEn: 'Locale map: {"he": "כתיבה ושיווק", "en": "Writing & Marketing"}',
      },
      {
        name: 'color_hex',
        type: 'VARCHAR(16)',
        constraints: "NOT NULL DEFAULT '#4F46E5'",
        rtlNoteHe: 'צבע מזהה לקטגוריה בלוח הצד',
        rtlNoteEn: 'Visual accent token for sidebar and filters',
      },
      {
        name: 'sort_order',
        type: 'INTEGER',
        constraints: 'NOT NULL DEFAULT 0',
        rtlNoteHe: 'סדר תצוגה מותאם אישית בתפריט הניווט',
        rtlNoteEn: 'Custom ordering inside navigation sidebar',
      },
    ],
  },
  {
    id: 'prompts',
    tableName: 'prompts',
    firestorePath: '/users/{userId}/prompts/{promptId}',
    titleHe: 'אחסון פרומפטים מקוטלגים עם תמיכת BiDi',
    titleEn: 'Categorized Prompt Storage (BiDi-Ready)',
    summaryHe:
      'הטבלה המרכזית לפרומפטים: שומרת כיוון תוכן עצמאי (auto/rtl/ltr), משתני {{VAR}}, שיוך לקטגוריה ואינדקס חיפוש עברי.',
    summaryEn:
      'Core prompt table storing per-prompt BiDi direction (auto/rtl/ltr), {{VAR}} definitions, category FK, and Hebrew trigram search index.',
    columns: [
      {
        name: 'id',
        type: 'UUID PRIMARY KEY',
        constraints: 'DEFAULT gen_random_uuid()',
        rtlNoteHe: 'מזהה ייחודי לפרומפט',
        rtlNoteEn: 'Unique prompt identifier',
      },
      {
        name: 'user_id',
        type: 'UUID',
        constraints: 'NOT NULL FK -> user_profiles(id) ON DELETE CASCADE',
        rtlNoteHe: 'מבודד בעלות ל-Row-Level Security / כללי Firestore',
        rtlNoteEn: 'Ownership boundary for RLS / Firestore rules',
      },
      {
        name: 'category_id',
        type: 'UUID NULL',
        constraints: 'FK -> categories(id) ON DELETE SET NULL',
        rtlNoteHe: 'שיוך לקטגוריה ראשית (ללא מחיקת פרומפט אם הקטגוריה נמחקת)',
        rtlNoteEn: 'Primary category FK (preserves prompt on category delete)',
      },
      {
        name: 'title',
        type: 'VARCHAR(200)',
        constraints: 'NOT NULL',
        rtlNoteHe: 'כותרת בעברית/אנגלית עם מיון אלפביתי עברי (he-IL-x-icu)',
        rtlNoteEn: 'Title supporting Hebrew ICU collation sorting',
      },
      {
        name: 'content',
        type: 'TEXT',
        constraints: 'NOT NULL CHECK (char_length(content) <= 50000)',
        rtlNoteHe: 'גוף הפרומפט כולל בלוקי קוד ומשתני {{PLACEHOLDER}}',
        rtlNoteEn: 'Prompt body supporting Markdown code blocks & {{PLACEHOLDER}}',
      },
      {
        name: 'content_direction',
        type: 'VARCHAR(4)',
        constraints: "CHECK (IN ('auto','rtl','ltr')) DEFAULT 'auto'",
        rtlNoteHe: 'מאפשר פרומפטים באנגלית בתוך ממשק עברי RTL ללא שיבוש סימני פיסוק',
        rtlNoteEn: 'Allows English prompts inside a Hebrew RTL shell cleanly',
      },
      {
        name: 'variables',
        type: 'JSONB',
        constraints: "NOT NULL DEFAULT '[]'::jsonb",
        rtlNoteHe: 'מערך משתנים דינמיים עם תווית בעברית וערך ברירת מחדל',
        rtlNoteEn: 'Structured {{VAR}} definitions with localized labels',
      },
      {
        name: 'is_favorite / is_archived',
        type: 'BOOLEAN',
        constraints: 'NOT NULL DEFAULT FALSE',
        rtlNoteHe: 'סינון מהיר למועדפים ולארכיון',
        rtlNoteEn: 'Fast boolean flags for Favorites and Archive views',
      },
    ],
  },
  {
    id: 'tags',
    tableName: 'tags',
    firestorePath: '/users/{userId}/tags/{tagId}',
    titleHe: 'מערכת תגיות עם נירמול עברי (Tags)',
    titleEn: 'Normalized Tagging System',
    summaryHe:
      'מונע כפילויות בין תגיות עם רווחים, אותיות גדולות או ניקוד באמצעות עמודת normalized_name ייחודית לכל משתמש.',
    summaryEn:
      'Prevents duplicate Hebrew/English tags via per-user normalized_name (trimmed, lowercased, diacritics-stripped).',
    columns: [
      {
        name: 'id',
        type: 'UUID PRIMARY KEY',
        constraints: 'DEFAULT gen_random_uuid()',
        rtlNoteHe: 'מזהה תגית',
        rtlNoteEn: 'Tag identifier',
      },
      {
        name: 'user_id',
        type: 'UUID',
        constraints: 'NOT NULL FK -> user_profiles(id) ON DELETE CASCADE',
        rtlNoteHe: 'תגיות פרטיות ברמת המשתמש',
        rtlNoteEn: 'User-scoped tag ownership',
      },
      {
        name: 'name',
        type: 'VARCHAR(60)',
        constraints: 'NOT NULL',
        rtlNoteHe: 'שם התגית לתצוגה (למשל: "שיווק דיגיטלי", "React")',
        rtlNoteEn: 'Display tag label (e.g. "שיווק דיגיטלי", "React")',
      },
      {
        name: 'normalized_name',
        type: 'VARCHAR(60)',
        constraints: 'NOT NULL, UNIQUE(user_id, normalized_name)',
        rtlNoteHe: 'טקסט מנורמל ללא ניקוד/רווחים מיותרים למניעת כפילויות',
        rtlNoteEn: 'Stripped/lowercased token preventing duplicate tags',
      },
      {
        name: 'color_key',
        type: 'VARCHAR(24)',
        constraints: "NOT NULL DEFAULT 'indigo'",
        rtlNoteHe: 'מפתח צבע עקבי עבור סינון ותצוגת התגית',
        rtlNoteEn: 'Consistent visual color token',
      },
    ],
  },
  {
    id: 'prompt_tags',
    tableName: 'prompt_tags',
    firestorePath: 'Embedded tags[] array on /users/{userId}/prompts/{promptId}',
    titleHe: 'טבלת קישור רבים-לרבים (Prompt ↔ Tags)',
    titleEn: 'Many-to-Many Join Table (Prompt ↔ Tags)',
    summaryHe:
      'מחברת בין פרומפטים למספר בלתי מוגבל של תגיות עם אינדקס הפוך לסינון מהיר לפי תגית אחת או צירוף תגיות.',
    summaryEn:
      'Associates prompts with multiple tags using a composite PK and reverse index for instant tag filtering.',
    columns: [
      {
        name: 'prompt_id',
        type: 'UUID',
        constraints: 'PK, FK -> prompts(id) ON DELETE CASCADE',
        rtlNoteHe: 'מחיקה אוטומטית של קישורים בעת מחיקת פרומפט',
        rtlNoteEn: 'Auto-cascades cleanup when prompt is deleted',
      },
      {
        name: 'tag_id',
        type: 'UUID',
        constraints: 'PK, FK -> tags(id) ON DELETE CASCADE',
        rtlNoteHe: 'מאונדקס לסינון מהיר של כל הפרומפטים תחת תגית',
        rtlNoteEn: 'Indexed for fast reverse lookup by tag',
      },
      {
        name: 'created_at',
        type: 'TIMESTAMPTZ',
        constraints: 'NOT NULL DEFAULT NOW()',
        rtlNoteHe: 'מועד השיוך לצורך תגיות אחרונות בשימוש',
        rtlNoteEn: 'Association timestamp for recently used tags',
      },
    ],
  },
];

export const RTL_SQL_DDL = `-- Prompt Vault: RTL & Hebrew-Ready PostgreSQL Schema (UTF-8 + pg_trgm)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. User Profiles with RTL & Hebrew Localization Defaults
CREATE TABLE user_profiles (
  id                UUID PRIMARY KEY,
  email             VARCHAR(255) NOT NULL UNIQUE,
  display_name      VARCHAR(120) NOT NULL,
  preferred_locale  VARCHAR(10)  NOT NULL DEFAULT 'he' CHECK (preferred_locale IN ('he', 'en', 'ar')),
  text_direction    VARCHAR(3)   NOT NULL DEFAULT 'rtl' CHECK (text_direction IN ('rtl', 'ltr')),
  timezone          VARCHAR(64)  NOT NULL DEFAULT 'Asia/Jerusalem',
  theme             VARCHAR(12)  NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Categorized Storage with Localized JSONB Labels (Hebrew + English)
CREATE TABLE categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
  slug        VARCHAR(64) NOT NULL,
  labels      JSONB NOT NULL, -- e.g. {"he": "כתיבה ושיווק", "en": "Writing & Marketing"}
  color_hex   VARCHAR(16) NOT NULL DEFAULT '#4F46E5',
  icon_key    VARCHAR(32) NOT NULL DEFAULT 'folder',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_system   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug)
);

-- 3. Categorized Prompts with Per-Document BiDi Direction & {{Variables}}
CREATE TABLE prompts (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  category_id       UUID REFERENCES categories(id) ON DELETE SET NULL,
  title             VARCHAR(200) NOT NULL,
  description       VARCHAR(500) NOT NULL DEFAULT '',
  content           TEXT NOT NULL CHECK (char_length(content) <= 50000),
  language_code     VARCHAR(10) NOT NULL DEFAULT 'he',
  content_direction VARCHAR(4)  NOT NULL DEFAULT 'auto' CHECK (content_direction IN ('auto', 'rtl', 'ltr')),
  platform          VARCHAR(48) NOT NULL DEFAULT 'ChatGPT',
  variables         JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_favorite       BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived       BOOLEAN NOT NULL DEFAULT FALSE,
  use_count         INTEGER NOT NULL DEFAULT 0 CHECK (use_count >= 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Hebrew-friendly trigram search indexes (handles prefixes like ה / ב / ל / מ seamlessly)
CREATE INDEX idx_prompts_user_updated ON prompts (user_id, updated_at DESC);
CREATE INDEX idx_prompts_user_category ON prompts (user_id, category_id);
CREATE INDEX idx_prompts_title_trgm   ON prompts USING GIN (title gin_trgm_ops);
CREATE INDEX idx_prompts_content_trgm ON prompts USING GIN (content gin_trgm_ops);

-- 4. Tagging System with Deduplicated Normalized Hebrew Labels
CREATE TABLE tags (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  name            VARCHAR(60) NOT NULL,
  normalized_name VARCHAR(60) NOT NULL,
  color_key       VARCHAR(24) NOT NULL DEFAULT 'indigo',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, normalized_name)
);

-- 5. Many-to-Many Prompt <-> Tag Join Table
CREATE TABLE prompt_tags (
  prompt_id  UUID NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
  tag_id     UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (prompt_id, tag_id)
);

CREATE INDEX idx_prompt_tags_tag_lookup ON prompt_tags (tag_id, prompt_id);

-- Seed Default Hebrew-Localized Categories
INSERT INTO categories (user_id, slug, labels, color_hex, icon_key, sort_order, is_system) VALUES
  (NULL, 'writing',   '{"he": "כתיבה ותוכן",   "en": "Writing & Content"}', '#8B5CF6', 'pen-tool',  1, TRUE),
  (NULL, 'coding',    '{"he": "פיתוח וקוד",    "en": "Coding & Dev"}',      '#10B981', 'code-2',    2, TRUE),
  (NULL, 'marketing', '{"he": "שיווק ומכירות", "en": "Marketing & Sales"}', '#0EA5E9', 'megaphone', 3, TRUE),
  (NULL, 'art',       '{"he": "עיצוב ותמונות", "en": "AI Art & Design"}',   '#EC4899', 'palette',   4, TRUE);`;

export const RTL_FIRESTORE_EQUIVALENT = `// Equivalent Firebase Firestore Document Model (Active in Prompt Vault)
// Collections are scoped under /users/{uid} for zero-leak multi-tenant isolation.

/users/{userId}
  {
    uid: string,
    email: string,
    displayName: string,
    preferredLocale: "he" | "en",
    textDirection: "rtl" | "ltr",
    timezone: "Asia/Jerusalem",
    updatedAt: ISO8601String
  }

/users/{userId}/categories/{categoryId}
  {
    id: string,
    slug: string,
    labels: { he: string, en: string },
    colorHex: string,
    sortOrder: number
  }

/users/{userId}/prompts/{promptId}
  {
    id: string,
    title: string,               // <= 200 chars (UTF-8 Hebrew/Latin)
    content: string,             // <= 50,000 chars
    categoryId: string | null,
    categories: string[],        // Multi-category array-contains queries
    tags: string[],              // Normalized tag names for fast filtering
    contentDirection: "auto" | "rtl" | "ltr",
    variables: [{ name: string, labelHe?: string, defaultValue?: string }],
    favorite: boolean,
    folder: string,
    updatedAt: ISO8601String
  }

/users/{userId}/tags/{tagId}
  {
    id: string,
    name: string,
    normalizedName: string,      // Stripped niqqud + lowercase
    colorKey: string
  }`;

export const REACT_TAILWIND_RTL_TREE = `prompt-vault-web/
├── index.html                        # <html lang="he" dir="rtl"> + Heebo & Rubik fonts
├── package.json                      # React 19, Vite, Tailwind CSS v4, lucide-react
├── vite.config.ts
└── src/
    ├── main.tsx                      # App bootstrap + DirectionProvider
    ├── index.css                     # @import "tailwindcss"; + RTL typography & BiDi rules
    ├── i18n/
    │   ├── index.ts                  # Typed t() helper, applyDocumentLocale('he' | 'en')
    │   └── locales/
    │       ├── he.ts                 # Primary Hebrew dictionary (source of truth)
    │       └── en.ts                 # Type-checked Record<keyof typeof he, string>
    ├── types/
    │   └── prompt.ts                 # UserProfile, Category, Prompt, Tag interfaces
    ├── services/
    │   ├── firebase.ts               # Firebase Auth + Firestore init
    │   └── promptRepository.ts       # CRUD + tag normalization + offline persistence
    ├── components/
    │   ├── layout/
    │   │   ├── AppShell.tsx          # RTL two-column layout (Sidebar + Main)
    │   │   └── HebrewSidebar.tsx     # Logical-CSS RTL navigation sidebar + mobile drawer
    │   ├── prompts/
    │   │   ├── PromptCard.tsx        # RTL card with one-click copy & tag chips
    │   │   ├── PromptEditor.tsx      # BiDi-aware editor (dir="auto") + {{VAR}} parser
    │   │   └── CategoryTagFilter.tsx # Multi-tag AND/OR filter bar
    │   └── auth/
    │       └── AuthModal.tsx         # Hebrew RTL login / signup modal
    └── App.tsx`;

export const REACT_RTL_STARTER_FILES: WebStarterFile[] = [
  {
    id: 'index-html',
    path: 'index.html',
    titleHe: 'הגדרת RTL ברירת מחדל ופונטים בעברית',
    titleEn: 'Default RTL Document & Hebrew Fonts',
    language: 'html',
    code: `<!doctype html>
<html lang="he" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Prompt Vault — כספת הפרומפטים</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&family=Rubik:wght@500;600;700;800&display=swap"
      rel="stylesheet"
    />
  </head>
  <body class="bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>`,
  },
  {
    id: 'index-css',
    path: 'src/index.css',
    titleHe: 'Tailwind v4 + טיפוגרפיה עברית ובידוד BiDi',
    titleEn: 'Tailwind v4 + Hebrew Typography & BiDi Isolation',
    language: 'css',
    code: `@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@layer base {
  html[dir="rtl"] body,
  html[lang="he"] body {
    font-family: "Heebo", "Rubik", -apple-system, BlinkMacSystemFont, sans-serif;
    line-height: 1.6;
  }

  html[dir="rtl"] h1,
  html[dir="rtl"] h2,
  html[dir="rtl"] h3 {
    font-family: "Rubik", "Heebo", sans-serif;
  }

  /* Keep code blocks, emails, and {{VARIABLES}} readable LTR inside RTL prose */
  code,
  pre,
  kbd,
  .font-mono {
    font-family: "JetBrains Mono", ui-monospace, monospace;
    direction: ltr;
    unicode-bidi: isolate;
  }

  /* Smart mixed-language inputs */
  input[dir="auto"],
  textarea[dir="auto"] {
    unicode-bidi: plaintext;
    text-align: start;
  }
}`,
  },
  {
    id: 'hebrew-sidebar',
    path: 'src/components/layout/HebrewSidebar.tsx',
    titleHe: 'סרגל ניווט צדי בעברית (RTL + Logical Tailwind)',
    titleEn: 'Hebrew RTL Navigation Sidebar Component',
    language: 'tsx',
    code: `import React from 'react';
import {
  LayoutDashboard,
  FolderOpen,
  Star,
  Tags,
  Archive,
  Plus,
  X,
  ChevronLeft,
} from 'lucide-react';

export type NavSection = 'dashboard' | 'all' | 'favorites' | 'tags' | 'archive';

interface HebrewSidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onCreatePrompt: () => void;
  categories: { id: string; labelHe: string; count: number; color: string }[];
  activeCategoryId: string | null;
  onSelectCategory: (id: string | null) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'לוח בקרה', icon: LayoutDashboard },
  { id: 'all', label: 'כל הפרומפטים', icon: FolderOpen },
  { id: 'favorites', label: 'מועדפים', icon: Star },
  { id: 'tags', label: 'תגיות וקטגוריות', icon: Tags },
  { id: 'archive', label: 'ארכיון', icon: Archive },
];

export const HebrewSidebar: React.FC<HebrewSidebarProps> = ({
  activeSection,
  onSelectSection,
  onCreatePrompt,
  categories,
  activeCategoryId,
  onSelectCategory,
  isMobileOpen,
  onCloseMobile,
}) => {
  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Logical RTL Sidebar: anchored to inline-start (right edge in RTL), border-e on inner edge */}
      <aside
        aria-label="ניווט ראשי"
        className={\`fixed inset-y-0 start-0 z-50 flex w-72 flex-col bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 transition-transform duration-200 ease-out lg:static lg:translate-x-0 \${
          isMobileOpen ? 'translate-x-0' : 'ltr:-translate-x-full rtl:translate-x-full'
        }\`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="text-start">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Prompt Vault
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">כספת פרומפטים חכמה</p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="סגור תפריט"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary CTA */}
        <div className="p-4">
          <button
            type="button"
            onClick={onCreatePrompt}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>פרומפט חדש</span>
          </button>
        </div>

        {/* Primary Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id && !activeCategoryId;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectCategory(null);
                  onSelectSection(id);
                  onCloseMobile();
                }}
                className={\`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-start transition-colors \${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }\`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
                {isActive && <ChevronLeft className="w-4 h-4 ms-auto ltr:rotate-180 opacity-70" />}
              </button>
            );
          })}

          {/* Localized Categories Section */}
          <div className="pt-5 pb-2 px-3">
            <h2 className="text-xs font-semibold text-slate-400 dark:text-slate-500">
              קטגוריות
            </h2>
          </div>
          <div className="space-y-1">
            {categories.map((cat) => {
              const isSelected = activeCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.id);
                    onSelectSection('all');
                    onCloseMobile();
                  }}
                  className={\`w-full min-h-[40px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-sm text-start transition-colors \${
                    isSelected
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }\`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="truncate">{cat.labelHe}</span>
                  <span className="ms-auto text-xs text-slate-400 tabular-nums">{cat.count}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </aside>
    </>
  );
};`,
  },
  {
    id: 'app-shell',
    path: 'src/components/layout/AppShell.tsx',
    titleHe: 'מעטפת פריסת RTL מלאה (AppShell)',
    titleEn: 'Root RTL AppShell Layout',
    language: 'tsx',
    code: `import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { HebrewSidebar, NavSection } from './HebrewSidebar';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [section, setSection] = useState<NavSection>('all');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div dir="rtl" className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <HebrewSidebar
        activeSection={section}
        onSelectSection={setSection}
        onCreatePrompt={() => console.log('Open new prompt editor')}
        categories={[
          { id: 'writing', labelHe: 'כתיבה ותוכן', count: 14, color: '#8B5CF6' },
          { id: 'coding', labelHe: 'פיתוח וקוד', count: 22, color: '#10B981' },
          { id: 'marketing', labelHe: 'שיווק ומכירות', count: 9, color: '#0EA5E9' },
        ]}
        activeCategoryId={categoryId}
        onSelectCategory={setCategoryId}
        isMobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200"
            aria-label="פתח תפריט ניווט"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm">Prompt Vault</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
};`,
  },
];

export interface ApiEndpointSpec {
  id: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  summaryHe: string;
  summaryEn: string;
  authRule: string;
  payloadSummary: string;
  responseCodes: string;
}

export const BACKEND_API_ENDPOINTS: ApiEndpointSpec[] = [
  {
    id: 'list-prompts',
    method: 'GET',
    path: '/api/v1/prompts',
    summaryHe: 'שליפת פרומפטים של המשתמש עם סינון לפי קטגוריה, תגיות (AND/OR), חיפוש ועימוד cursor',
    summaryEn: 'List authenticated user prompts with category, multi-tag (AND/OR), Hebrew search, and cursor pagination',
    authRule: 'Bearer JWT -> WHERE user_id = req.user.uid',
    payloadSummary: '?q=&categoryId=&tags=a,b&match=AND&cursor=&limit=20',
    responseCodes: '200 OK · 401 Unauthorized',
  },
  {
    id: 'get-prompt',
    method: 'GET',
    path: '/api/v1/prompts/:id',
    summaryHe: 'שליפת פרומפט בודד כולל תגיות, משתני תבנית והיסטוריית גרסאות',
    summaryEn: 'Retrieve a single prompt with tags, template variables, and revision metadata',
    authRule: 'Owner check (prompt.user_id === req.user.uid)',
    payloadSummary: 'Path param: id (UUID / safe ID)',
    responseCodes: '200 OK · 401 · 404 Not Found',
  },
  {
    id: 'create-prompt',
    method: 'POST',
    path: '/api/v1/prompts',
    summaryHe: 'שמירת פרומפט חדש עם ולידציית סכמה, שיוך קטגוריה ונירמול תגיות אטומי',
    summaryEn: 'Create a new prompt with Zod schema validation, category link, and atomic tag upsert',
    authRule: 'Bearer JWT + Zod bounds (title<=200, content<=50k) + rate limit',
    payloadSummary: '{ title, content, categoryId?, tags[], contentDirection?, variables[] }',
    responseCodes: '201 Created · 400 Bad Request · 401 · 429',
  },
  {
    id: 'update-prompt',
    method: 'PATCH',
    path: '/api/v1/prompts/:id',
    summaryHe: 'עדכון חלקי של פרומפט קיים, תגיות, מועדף או העברה לארכיון (כולל שמירת גרסה)',
    summaryEn: 'Partial update of prompt fields, tags, favorite/archive flags, and version snapshot',
    authRule: 'Owner check + immutable user_id / id + Zod partial schema',
    payloadSummary: '{ title?, content?, categoryId?, tags?, isFavorite?, isArchived? }',
    responseCodes: '200 OK · 400 · 401 · 404',
  },
  {
    id: 'delete-prompt',
    method: 'DELETE',
    path: '/api/v1/prompts/:id',
    summaryHe: 'מחיקה מאובטחת של פרומפט וניקוי קישורי התגיות (ON DELETE CASCADE)',
    summaryEn: 'Securely delete a prompt and cascade-clean associated prompt_tags rows',
    authRule: 'Owner check inside parameterized DELETE WHERE id=$1 AND user_id=$2',
    payloadSummary: 'Path param: id (optional ?hard=true vs soft archive)',
    responseCodes: '204 No Content · 401 · 404',
  },
  {
    id: 'manage-tags',
    method: 'GET',
    path: '/api/v1/tags',
    summaryHe: 'שליפת כל התגיות המנורמלות של המשתמש עם מונה שימוש לסינון בסרגל הצד',
    summaryEn: 'Fetch normalized user tags with prompt counts for sidebar & filter bar',
    authRule: 'Bearer JWT -> scoped strictly to req.user.uid',
    payloadSummary: '?search= (normalized Hebrew/Latin prefix)',
    responseCodes: '200 OK · 401',
  },
  {
    id: 'profile-locale',
    method: 'PATCH',
    path: '/api/v1/me/profile',
    summaryHe: 'עדכון העדפות שפה (he/en), כיוון RTL/LTR, אזור זמן וערכת נושא',
    summaryEn: 'Update user locale (he/en), RTL/LTR direction, timezone, and theme preference',
    authRule: 'Bearer JWT -> updates only self profile row',
    payloadSummary: '{ displayName?, preferredLocale?, textDirection?, timezone? }',
    responseCodes: '200 OK · 400 · 401',
  },
  {
    id: 'sync-pull',
    method: 'GET',
    path: '/api/v1/sync/pull',
    summaryHe: 'סנכרון דלתא חוצה-מכשירים: משיכת פרומפטים, תיקיות וצבעים ששונו מאז חותמת הזמן האחרונה',
    summaryEn: 'Cross-device delta sync: pull prompts, folders, colors & tombstones updated since last cursor',
    authRule: 'Bearer JWT -> strictly scoped to req.user.uid',
    payloadSummary: '?since=2026-11-28T10:00:00Z&deviceId=ios-1&limit=100',
    responseCodes: '200 OK { upserts[], deletedIds[], serverTime } · 401',
  },
  {
    id: 'sync-push',
    method: 'POST',
    path: '/api/v1/sync/push',
    summaryHe: 'דחיפת שינויים מקומיים מהמכשיר עם בדיקת גרסה אופטימית (Optimistic Locking) למניעת התנגשויות',
    summaryEn: 'Push batched offline mutations with optimistic version checks and server-side conflict detection',
    authRule: 'Bearer JWT + Idempotency-Key + Zod batch schema',
    payloadSummary: '{ deviceId, mutations: [{ entity, id, op, clientUpdatedAt, payload }] }',
    responseCodes: '200 OK { applied[], conflicts[] } · 409 Conflict',
  },
  {
    id: 'gemini-live-test',
    method: 'POST',
    path: '/api/gemini/live-test',
    summaryHe: 'הרצת בדיקה חיה של פרומפט ותרחישי משתנים מול Gemini (Interactions API, stateless)',
    summaryEn: 'Run stateless live prompt tests and saved variable scenarios via Gemini Interactions API',
    authRule: 'Server-side GEMINI_API_KEY proxy + strict model allowlist',
    payloadSummary: '{ prompt | messages[], systemInstruction?, model?, thinkingLevel? }',
    responseCodes: '200 OK { text, model, latencyMs, estimatedOutputTokens } · 400 · 500',
  },
  {
    id: 'gemini-chain-step',
    method: 'POST',
    path: '/api/gemini/run-chain-step',
    summaryHe: 'הרצת שלב בודד בסטודיו שרשראות הפרומפטים עם הזרקת {{input}} ו-{{prev_output}}',
    summaryEn: 'Execute an individual step in Prompt Chain Studio with model and thinkingLevel controls',
    authRule: 'Server-side GEMINI_API_KEY proxy + strict model allowlist (store: false)',
    payloadSummary: '{ prompt, systemInstruction?, model?, thinkingLevel? }',
    responseCodes: '200 OK { text, model, latencyMs, estimatedTokens } · 400 · 500',
  },
  {
    id: 'gemini-prompt-coach',
    method: 'POST',
    path: '/api/gemini/coach',
    summaryHe: 'מאמן פרומפטים AI — הערכת רובריקה מובנית ב-6 מדדים ושכתוב ממוקד להשוואת Diff',
    summaryEn: 'AI Prompt Coach returning structured 6-criterion rubric scores and rewrite for word-level diff',
    authRule: 'Server-side GEMINI_API_KEY proxy + JSON schema response_format',
    payloadSummary: '{ title?, content, platform?, goal?, language? }',
    responseCodes: '200 OK { overallScore, estimatedImprovedScore, rubric[], rewrittenPrompt } · 400 · 502',
  },
];

export const FLUTTER_RTL_FILES: WebStarterFile[] = [
  {
    id: 'flutter-pubspec',
    path: 'pubspec.yaml',
    titleHe: 'הגדרת חבילות הלוקליזציה והפונט העברי ב-Flutter',
    titleEn: 'Flutter Localization & Hebrew Font Configuration',
    language: 'yaml',
    code: `name: prompt_vault_mobile
description: Hebrew-first RTL Prompt Vault app in Flutter

environment:
  sdk: ">=3.4.0 <4.0.0"

dependencies:
  flutter:
    sdk: flutter
  flutter_localizations:
    sdk: flutter
  intl: ^0.19.0
  firebase_core: ^3.6.0
  firebase_auth: ^5.3.1
  cloud_firestore: ^5.4.4
  google_fonts: ^6.2.1

flutter:
  generate: true          # Generates AppLocalizations from lib/l10n/*.arb
  uses-material-design: true`,
  },
  {
    id: 'flutter-l10n-he',
    path: 'lib/l10n/app_he.arb',
    titleHe: 'קובץ תרגום ראשי לעברית (ARB)',
    titleEn: 'Primary Hebrew ARB Localization File',
    language: 'json',
    code: `{
  "@@locale": "he",
  "appTitle": "כספת הפרומפטים",
  "navAllPrompts": "כל הפרומפטים",
  "navFavorites": "מועדפים",
  "navCategories": "קטגוריות ותגיות",
  "navArchive": "ארכיון",
  "actionNewPrompt": "פרומפט חדש",
  "actionCopy": "העתק ללוח",
  "copiedToast": "הפרומפט הועתק בהצלחה",
  "searchPlaceholder": "חיפוש פרומפטים, תגיות או תיקיות...",
  "promptCount": "{count, plural, =0{אין פרומפטים} =1{פרומפט אחד} =2{שני פרומפטים} other{{count} פרומפטים}}",
  "@promptCount": {
    "placeholders": {
      "count": { "type": "int" }
    }
  }
}`,
  },
  {
    id: 'flutter-l10n-en',
    path: 'lib/l10n/app_en.arb',
    titleHe: 'קובץ תרגום מקביל באנגלית (ARB)',
    titleEn: 'Parallel English ARB Localization File',
    language: 'json',
    code: `{
  "@@locale": "en",
  "appTitle": "Prompt Vault",
  "navAllPrompts": "All Prompts",
  "navFavorites": "Favorites",
  "navCategories": "Categories & Tags",
  "navArchive": "Archive",
  "actionNewPrompt": "New Prompt",
  "actionCopy": "Copy to Clipboard",
  "copiedToast": "Prompt copied to clipboard",
  "searchPlaceholder": "Search prompts, tags, or folders...",
  "promptCount": "{count, plural, =0{No prompts} =1{1 prompt} other{{count} prompts}}"
}`,
  },
  {
    id: 'flutter-main',
    path: 'lib/main.dart',
    titleHe: 'אתחול MaterialApp עם תמיכת RTL אוטומטית לעברית',
    titleEn: 'MaterialApp Bootstrap with Native Hebrew RTL Mirroring',
    language: 'dart',
    code: `import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_gen/gen_l10n/app_localizations.dart';
import 'package:google_fonts/google_fonts.dart';
import 'widgets/hebrew_rtl_drawer.dart';

void main() => runApp(const PromptVaultApp());

class PromptVaultApp extends StatefulWidget {
  const PromptVaultApp({super.key});
  @override
  State<PromptVaultApp> createState() => _PromptVaultAppState();
}

class _PromptVaultAppState extends State<PromptVaultApp> {
  Locale _locale = const Locale('he'); // Hebrew RTL by default

  void _toggleLocale() {
    setState(() {
      _locale = _locale.languageCode == 'he'
          ? const Locale('en')
          : const Locale('he');
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      locale: _locale,
      supportedLocales: const [Locale('he'), Locale('en')],
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: ThemeData(
        useMaterial3: true,
        textTheme: GoogleFonts.heeboTextTheme(),
        colorSchemeSeed: const Color(0xFF4F46E5),
      ),
      home: PromptHomeScreen(onToggleLocale: _toggleLocale),
    );
  }
}`,
  },
  {
    id: 'flutter-drawer',
    path: 'lib/widgets/hebrew_rtl_drawer.dart',
    titleHe: 'מגירת ניווט ושדות טקסט מראת-RTL ב-Flutter',
    titleEn: 'RTL-Mirrored Navigation Drawer & BiDi TextField in Flutter',
    language: 'dart',
    code: `import 'package:flutter/material.dart';
import 'package:flutter_gen/gen_l10n/app_localizations.dart';

class PromptHomeScreen extends StatelessWidget {
  const PromptHomeScreen({super.key, required this.onToggleLocale});
  final VoidCallback onToggleLocale;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context)!;
    // MaterialApp automatically sets Directionality.of(context) == TextDirection.rtl for Locale('he')
    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.appTitle),
        actions: [
          IconButton(
            onPressed: onToggleLocale,
            icon: const Icon(Icons.translate),
          ),
        ],
      ),
      // Drawer automatically opens from the RIGHT edge in Hebrew RTL!
      drawer: Drawer(
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 16),
            children: [
              ListTile(
                leading: const Icon(Icons.folder_open),
                title: Text(l10n.navAllPrompts),
                trailing: const Icon(Icons.chevron_right), // Mirrors cleanly in RTL
                onTap: () => Navigator.pop(context),
              ),
              ListTile(
                leading: const Icon(Icons.star_outline),
                title: Text(l10n.navFavorites),
                onTap: () => Navigator.pop(context),
              ),
            ],
          ),
        ),
      ),
      body: Padding(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            TextField(
              textAlign: TextAlign.start, // Right-aligned in RTL, left-aligned in LTR
              decoration: InputDecoration(
                hintText: l10n.searchPlaceholder,
                prefixIcon: const Icon(Icons.search),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}`,
  },
];

export const API_AUTH_MIDDLEWARE_SNIPPET = `import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

// 1. Verify Bearer ID token on every /api/v1/* request
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }
  try {
    const token = header.slice(7);
    const decoded = await verifyIdToken(token); // Firebase Auth / OIDC verifier
    req.user = { uid: decoded.uid, email: decoded.email ?? '' };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

// 2. Strict payload validation matching DB & Firestore limits
export const SavePromptSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().min(1).max(50000),
  categoryId: z.string().uuid().nullable().optional(),
  contentDirection: z.enum(['auto', 'rtl', 'ltr']).default('auto'),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
});

// 3. Ownership-scoped parameterized DELETE (zero IDOR risk)
export async function deletePromptHandler(req: Request, res: Response) {
  const { id } = req.params;
  const uid = req.user!.uid;
  const result = await db.query(
    'DELETE FROM prompts WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, uid]
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'Prompt not found' });
  }
  return res.status(204).send();
}`;

export const I18N_PROVIDER_PATTERN_SNIPPET = `// src/i18n/I18nContext.tsx — Central Translation Provider & RTL Sync
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { he } from './locales/he';
import { en } from './locales/en';

export type Locale = 'he' | 'en';
export type TranslationKey = keyof typeof he;

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = { he, en };

interface I18nContextValue {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  setLocale: (next: Locale) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = localStorage.getItem('promptvault_locale');
    return saved === 'en' ? 'en' : 'he'; // Default Hebrew (RTL)
  });

  const dir: 'rtl' | 'ltr' = locale === 'he' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    localStorage.setItem('promptvault_locale', locale);
  }, [locale, dir]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      let text = DICTIONARIES[locale][key] ?? DICTIONARIES.he[key] ?? key;
      if (vars) {
        Object.entries(vars).forEach(([k, v]) => {
          text = text.replace(new RegExp(\`\\\\{\\\\{\${k}\\\\}\\\\}\`, 'g'), String(v));
        });
      }
      return text;
    },
    [locale]
  );

  return (
    <I18nContext.Provider value={{ locale, dir, setLocale: setLocaleState, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}`;

