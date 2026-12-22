import { apiFetch } from './utils/api';
import React, { useState, useEffect, useMemo, useRef } from "react";
import { BookOpen, Cloud, CloudOff, 
  FileCode, Calendar, FileDown, Lock, Unlock, Tag,
  Plus, Search, Folder as FolderIcon, FolderOpen, Heart, Activity, 
  Settings, Sun, Moon, ChevronRight, Copy, Check, Share2, CopyPlus, 
  Trash2, FolderDown, Edit3, Download, Play, MessageSquare, History, AlignLeft, ArrowDownAZ, Clock, FileText,
  Smartphone, Monitor, ChevronLeft, Sparkles, X, Menu, Command, Wand2, Loader2, HelpCircle, Maximize2, Minimize2, BarChart2, Printer, Star, Terminal
, Shield, AlertTriangle, Filter, Bot, User as UserIcon, Code2, Beaker, Globe, LayoutGrid, List, Kanban, Clipboard, Link2, Mic, Bell, CalendarClock, Link, Save, RotateCcw, Share, XCircle, LayoutTemplate, GitMerge, Users, ChevronDown, Mail, Camera, Tags, QrCode, SlidersHorizontal, Trophy, Volume2, VolumeX, Database, FolderUp, MoreHorizontal, Layers, Zap, Bookmark, Palette, Calculator, Archive, GitFork, FileSpreadsheet, Focus } from "lucide-react";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { differenceInDays } from "date-fns";
import { db, auth, loginWithGoogle, logout, OperationType, handleFirestoreError, sanitizePromptForFirestore } from "./firebase";
import { collection, doc, setDoc, onSnapshot, deleteDoc, query, where, limit } from "firebase/firestore";
import { onAuthStateChanged, User } from "firebase/auth";
import { Language, getTranslation, applyDocumentLocale } from "./i18n";
import { useBatteryStatus } from "./hooks/useBatteryStatus";

import { Prompt, Folder, PlatformConfig, ChatMessage, Project, PromptVersion, AutomationRule, PromptWorkflowStatus } from "./types";
import { KanbanBoardView } from "./components/KanbanBoardView";
import { BrandLogo } from "./components/BrandLogo";
import { MultiTagFilterToolbar } from "./components/MultiTagFilterToolbar";
import { QuickFillVariablesDrawer, extractPromptVariables } from "./components/QuickFillVariablesDrawer";
import { createQuickShortShareLink } from "./utils/shareService";
import {
  estimatePromptTokenMetrics,
  exportPromptToJson,
  exportPromptToMarkdown,
} from "./utils/promptSingleExport";

import { UserProfileView } from "./components/UserProfileView";
import { FilterRulesModal } from "./components/FilterRulesModal";
import { TagCombobox } from "./components/TagCombobox";
import { PromptTester } from "./components/PromptTester";
import { PromptEditor } from "./components/PromptEditor";
import { AppSidebar } from "./components/layout/AppSidebar";
import { MobileBottomNav } from "./components/layout/MobileBottomNav";
import { MobileFilterSheet } from "./components/layout/MobileFilterSheet";
import { MobileDetailActionSheet } from "./components/layout/MobileDetailActionSheet";
import { Toast, ToastType } from "./components/Toast";
import { CommandPalette } from "./components/CommandPalette";
import { SmartVariablesModal } from "./components/SmartVariablesModal";
import { Joyride, STATUS } from "react-joyride";
import { ReadabilityScore } from "./components/ReadabilityScore";
import { CollectionAssistant } from "./components/CollectionAssistant";
import { SmartImportModal } from "./components/SmartImportModal";
import { MoveFolderModal } from "./components/MoveFolderModal";
import { NewFolderModal } from "./components/NewFolderModal";
import { PromptCardExportModal } from "./components/PromptCardExportModal";
import { FormattedPromptView } from "./components/FormattedPromptView";
import { CategoryAndTagBrowser } from "./components/CategoryAndTagBrowser";
import { VersionHistoryDrawer } from "./components/VersionHistoryDrawer";
import { ScoreAchievementsModal } from "./components/ScoreAchievementsModal";
import { getScoreState, recordScoreAction, ScoreState } from "./utils/scoreSystem";
import { copyTextToClipboard } from "./utils/clipboard";

import { updateDoc } from "firebase/firestore";
import { getTagColor } from "./utils/colors";
import { FloatingActionBar } from "./components/FloatingActionBar";
import { DiffViewer } from "./components/DiffViewer";
import { usePromptStore } from "./store/promptStore";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { BulkOrganizerModal } from "./components/BulkOrganizerModal";
import { MetaPromptModal } from "./components/MetaPromptModal";



import { DeleteConfirmModal } from "./components/DeleteConfirmModal";
import { AuthModal } from "./components/AuthModal";
import { Category, PromptReminder } from "./types";
import { loadCategories, saveCategories } from "./utils/categories";
import { ManageCategoriesModal } from "./components/ManageCategoriesModal";
import { AdvancedSearchModal } from "./components/AdvancedSearchModal";
import { QuickReminderModal } from "./components/QuickReminderModal";
import { RemindersModal } from "./components/RemindersModal";
import { SpeedReadingModal } from "./components/SpeedReadingModal";
import { PromptBookmarks } from "./components/PromptBookmarks";
import {
  playReminderChime,
  getReminderSoundPreference,
  setReminderSoundPreference,
} from "./utils/notificationSound";
import {
  exportEncryptedVaultZip,
  decryptEncryptedVaultZip,
  FullVaultBackupPayload,
} from "./utils/vaultZipExport";
import {
  executeOrQueueMutation,
  getPendingQueueCount,
  subscribeOfflineQueue,
} from "./utils/offlineSyncQueue";

import Editor from 'react-simple-code-editor';
import Prism from 'prismjs';
import 'prismjs/components/prism-markdown';
import 'prismjs/themes/prism-tomorrow.css';
import html2pdf from 'html2pdf.js';

import { ShortcutsModal } from "./components/ShortcutsModal";
import { SettingsModal } from "./components/SettingsModal";
import { TelegramBotSettingsView, IntakeInboxItem } from "./components/TelegramBotSettingsView";
import { EnterpriseSuiteModal } from "./components/EnterpriseSuiteModal";
import { DeepAiDiagnosticSuite } from "./components/DeepAiDiagnosticSuite";
import { PromptChainBuilderModal } from "./components/PromptChainBuilderModal";
import { AutoTagModal } from "./components/AutoTagModal";
import { loadCustomShortcuts, saveCustomShortcuts, matchesShortcut, ShortcutBinding } from "./utils/customShortcuts";
import { PromptGeneratorModal } from "./components/PromptGeneratorModal";
import { SyncStatus } from "./components/SyncStatus";
import { BulkTagModal } from "./components/BulkTagModal";
import { BulkRenameModal } from "./components/BulkRenameModal";
import { BulkTagRenameModal } from "./components/BulkTagRenameModal";
import { EmptyState } from "./components/EmptyStates";
import { RTLTestResults } from './components/RTLTestResults';
import { ComparePromptsView } from './components/ComparePromptsView';
import { DueReminderModal } from './components/DueReminderModal';
import { TeamComments } from './components/TeamComments';
import { SharedPromptView } from './components/SharedPromptView';
import { IntegrationPanel } from './components/IntegrationPanel';
import { PromptQrCodeModal } from './components/PromptQrCodeModal';
import { ComplexityScoreBadge } from './components/ComplexityScoreBadge';
import { SharePromptModal } from './components/SharePromptModal';
import { RecommendationsSection } from './components/RecommendationsSection';
import { PromptTemplateModal } from './components/PromptTemplateModal';
import { OnboardingTourModal } from './components/OnboardingTourModal';
import { TagColorPickerModal } from './components/TagColorPickerModal';
import { DeveloperCodeModal } from './components/DeveloperCodeModal';
import { PromptPlaybooksModal } from './components/PromptPlaybooksModal';
import { PromptRemixModal } from './components/PromptRemixModal';
import { PromptVersionDiffModal } from './components/PromptVersionDiffModal';
import { calculatePromptReadability, getReadabilityBadgeStyle } from './utils/readability';
import { extractPlaceholders } from './utils/templatingEngine';
import { searchAndFilterPrompts, SearchMatchField } from './utils/searchEngine';

import { CommunityView } from "./components/CommunityView";
import { DashboardView } from "./components/DashboardView";
import { InsightsDashboard } from "./components/InsightsDashboard";
import { TemplatesGallery } from "./components/TemplatesGallery";
import { VisualWorkflow } from "./components/VisualWorkflow";
import { PromptOptimizerModal } from "./components/PromptOptimizerModal";
import { CuratedPromptPack } from "./types";
import { PromptCalendarView } from "./components/PromptCalendarView";
import { PromptVault3DScene } from "./components/three/PromptVault3DScene";
import { ArchitectureAndI18nHub } from "./components/ArchitectureAndI18nHub";
import { BatchExportPdfModal } from './components/BatchExportPdfModal';
import { AiQualityInsight } from './components/AiQualityInsight';
import { LazyPromptGrid } from './components/LazyPromptGrid';
import {
  ReadAloudControls,
  ReadAloudSettings,
  loadReadAloudSettings,
  saveReadAloudSettings,
} from './components/ReadAloudControls';

import { EvaluationPanel } from './components/EvaluationPanel';

import { detectLanguage, getLanguageFlag } from "./utils/language";


const HighlightText = ({ text, highlight }: { text: string; highlight: string }) => {
  if (!highlight.trim()) return <>{text}</>;
  const regex = new RegExp(`(${highlight})`, 'gi');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, i) => 
        regex.test(part) ? <mark key={i} className="bg-yellow-200 dark:bg-yellow-900/50 text-inherit rounded-sm px-0.5">{part}</mark> : <span key={i}>{part}</span>
      )}
    </>
  );
};

const PLATFORMS: Record<string, PlatformConfig> = {
  ChatGPT: { id: "ChatGPT", name: "ChatGPT", color: "#10a37f", bgColor: "bg-[#10a37f]/10", textColor: "text-[#10a37f]" },
  Claude: { id: "Claude", name: "Claude", color: "#d9775f", bgColor: "bg-[#d9775f]/10", textColor: "text-[#d9775f]" },
  Gemini: { id: "Gemini", name: "Gemini", color: "#1a73e8", bgColor: "bg-[#1a73e8]/10", textColor: "text-[#1a73e8]" },
  Midjourney: { id: "Midjourney", name: "Midjourney", color: "#ff007f", bgColor: "bg-[#ff007f]/10", textColor: "text-[#ff007f]" },
  "DALL-E": { id: "DALL-E", name: "DALL-E", color: "#9c27b0", bgColor: "bg-[#9c27b0]/10", textColor: "text-[#9c27b0]" },
  General: { id: "General", name: "כללי", color: "#64748b", bgColor: "bg-[#64748b]/10", textColor: "text-[#64748b]" }
};

const INITIAL_PROMPTS: Prompt[] = [
  {
    id: "p1",
    title: "ניתוח ושיפור קוד (Coding & Review)",
    content: "אתה מהנדס תוכנה בכיר. נתח את הקוד הבא לפרטי פרטים, חפש באגים, בעיות אבטחה וביצועים, והצע שיפורים עם דוגמאות קוד:\n\n```\n$(CODE)\n```",
    platform: "Gemini",
    categories: ["cat-coding"],
    tags: ["Coding", "פיתוח", "קוד", "Review", "ארכיטקטורה"],
    folder: "work",
    favorite: true,
    type: "code",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    useCount: 12, usageHistory: Array.from({length: 12}, (_, i) => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()), projectId: "default", language: "he"
  },
  {
    id: "p2",
    title: "פוסט שיווקי לרשתות חברתיות (Writing & Marketing)",
    content: "כתוב פוסט שיווקי ומרתק עבור רשת $(PLATFORM) בנושא: $(TOPIC).\nקהל היעד: $(AUDIENCE).\nהקפד להשתמש באימוג'ים מתאימים, כותרת שתתפוס את העין, והנעה ברורה לפעולה בסוף.",
    platform: "Claude",
    categories: ["cat-writing", "cat-marketing"],
    tags: ["Writing", "שיווק", "פוסט", "כתיבה", "רשתות"],
    folder: "writing",
    favorite: false,
    type: "text",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    useCount: 5, usageHistory: Array.from({length: 5}, (_, i) => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()), projectId: "default", language: "he"
  },
  {
    id: "p3",
    title: "אופטימיזציה של קורות חיים ל-ATS (Writing & Productivity)",
    content: "אני מגיש מועמדות למשרת $(ROLE) בחברת $(COMPANY). הנה קורות החיים שלי:\n$(RESUME)\n\nוהנה תיאור המשרה:\n$(JOB_DESCRIPTION)\n\nהתאם את קורות החיים למשרה, הדגש מילות מפתח למערכות ATS, והצע שינויים לשיפור.",
    platform: "ChatGPT",
    categories: ["cat-writing", "cat-productivity"],
    tags: ["Writing", "קריירה", "קורות חיים", "ATS"],
    folder: "work",
    favorite: true,
    type: "text",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    useCount: 8, usageHistory: Array.from({length: 8}, (_, i) => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()), projectId: "default", language: "he"
  },
  {
    id: "p4",
    title: "יצירת פורטרט אמנותי היפר-ריאליסטי (Art & Creative)",
    content: "cinematic portrait of $(SUBJECT), dramatic studio lighting, rich colors, intricate details, 8k resolution, photorealistic, masterpiece --ar 16:9 --v 6.0",
    platform: "Midjourney",
    categories: ["cat-art"],
    tags: ["Art", "Midjourney", "תמונות", "אמנות", "עיצוב"],
    folder: "writing",
    favorite: true,
    type: "image",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    useCount: 15, usageHistory: Array.from({length: 15}, (_, i) => new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()), projectId: "default", language: "en"
  }
];

const INITIAL_FOLDERS: Folder[] = [
  { id: "work", name: "עבודה מקצועית", icon: "briefcase" },
  { id: "writing", name: "כתיבה ותוכן", icon: "pen-tool" },
  { id: "personal", name: "אישי ופנאי", icon: "coffee" }
];


const checkPromptValidation = (content: string) => {
  if (!content) return null;
  if (/\[.*?\]|\{.*?\}|<.*?>|\(.*?\)/.test(content)) {
    return "שים לב: הפרומפט מכיל משתנים או מקומות ריקים שיש למלא טרם השימוש (לדוגמה [כאן]).";
  }
  if (content.length < 20) {
    return "הפרומפט נראה קצר מדי. כדאי להוסיף הקשר, תפקיד למודל (Role) או פירוט לתוצאות טובות יותר.";
  }
  return null;
};

function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const sharedLinkId = urlParams.get('s') || urlParams.get('share');
  const sharedPromptId = urlParams.get('shared') || (urlParams.get('shared_prompt_b64') ? 'b64' : null);
  if (sharedLinkId || sharedPromptId) {
    return <SharedPromptView promptId={sharedPromptId} shareId={sharedLinkId} />;
  }

  const [user, setUser] = useState<User | null>(null);
  type ThemeMode = 'light' | 'dark' | 'system' | 'scheduled';
  
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>(() => {
    try {
      const saved = localStorage.getItem("promptvault_rules");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse promptvault_rules:", e);
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem("promptvault_rules", JSON.stringify(automationRules));
  }, [automationRules]);


  
  const [isFilterRulesModalOpen, setIsFilterRulesModalOpen] = useState(false);
  const [isPromptChainOpen, setIsPromptChainOpen] = useState(false);
  const [isAutoTagOpen, setIsAutoTagOpen] = useState(false);
  const [autoTagTargetPrompt, setAutoTagTargetPrompt] = useState<Prompt | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => localStorage.getItem('promptvault_onboarded_v1') !== 'true');
const [folderSortOrder, setFolderSortOrder] = useState<"alphabetical" | "recent" | "alpha" | "custom" | "uses" | "date">("alphabetical");
  const [tagForColorPicker, setTagForColorPicker] = useState<string | null>(null);
const [appLanguage, setAppLanguage] = useState<Language>(() => {
    return (localStorage.getItem("promptvault_lang") as Language) || 'he';
  });

  useEffect(() => {
    applyDocumentLocale(appLanguage);
    localStorage.setItem("promptvault_lang", appLanguage);
  }, [appLanguage]);

  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(appLanguage, key);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    return (localStorage.getItem("promptvault_theme") as ThemeMode) || 'system';
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [autoTagOnSave, setAutoTagOnSave] = useState<boolean>(() => {
    const saved = localStorage.getItem("promptvault_auto_tag_on_save");
    return saved === null ? true : saved === 'true';
  });

  useEffect(() => {
    localStorage.setItem("promptvault_auto_tag_on_save", autoTagOnSave ? 'true' : 'false');
  }, [autoTagOnSave]);

  const [colorTheme, setColorTheme] = useState<string>(() => {
    return localStorage.getItem("promptvault_color_theme") || 'indigo';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-color-theme', colorTheme);
    localStorage.setItem("promptvault_color_theme", colorTheme);
  }, [colorTheme]);
  
  useEffect(() => {
    const applyTheme = () => {
      const mediaDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setSystemPrefersDark(mediaDark);
      let isDark = false;
      if (themeMode === 'dark') isDark = true;
      else if (themeMode === 'system') {
        isDark = mediaDark;
      } else if (themeMode === 'scheduled') {
        const hour = new Date().getHours();
        isDark = hour >= 20 || hour < 7;
      }
      document.documentElement.classList.toggle("dark", isDark);
      document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      localStorage.setItem("promptvault_theme", themeMode);
    };
    
    applyTheme();
    
    if (themeMode === 'system') {
      const matcher = window.matchMedia('(prefers-color-scheme: dark)');
      matcher.addEventListener('change', applyTheme);
      return () => matcher.removeEventListener('change', applyTheme);
    }
    
    if (themeMode === 'scheduled') {
      const interval = setInterval(applyTheme, 60000); // Check every minute
      return () => clearInterval(interval);
    }
  }, [themeMode]);

  const cycleTheme = () => {
    setThemeMode(prev => prev === 'light' ? 'dark' : prev === 'dark' ? 'system' : prev === 'system' ? 'scheduled' : 'light');
  };

  const isCurrentlyDark = useMemo(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;
    if (themeMode === 'system') {
      return systemPrefersDark;
    }
    if (themeMode === 'scheduled') {
      const h = new Date().getHours();
      return h >= 20 || h < 7;
    }
    return false;
  }, [themeMode, systemPrefersDark]);

  const handleForceToggleTheme = () => {
    const nextMode: ThemeMode = isCurrentlyDark ? 'light' : 'dark';
    setThemeMode(nextMode);
    document.documentElement.classList.toggle("dark", nextMode === 'dark');
    document.documentElement.style.colorScheme = nextMode === 'dark' ? 'dark' : 'light';
    localStorage.setItem("promptvault_theme", nextMode);
    showToast(
      nextMode === 'dark'
        ? (appLanguage === 'en' ? 'Dark mode enabled' : 'הופעל מצב כהה')
        : (appLanguage === 'en' ? 'Light mode enabled' : 'הופעל מצב בהיר'),
      "info"
    );
  };
  
  

  const handleOpenNewEditor = () => {
    const draft = localStorage.getItem("promptvault_draft");
    if (draft) {
      if (true) { // Auto-restore draft without window.confirm due to iframe restrictions
        try {
          setEditingPrompt(JSON.parse(draft));
          setIsEditing(true);
          setSelectedPromptId(null);
          setIsMobileMenuOpen(false);
          setCurrentView("library");
          return;
        } catch (e) {}
      }
    }
    setEditingPrompt({});
    setIsEditing(true);
    setSelectedPromptId(null);
    setIsMobileMenuOpen(false);
    setCurrentView("library");
  };

  
  
  // Backwards compatibility for the dark background class in App.tsx wrapper:
  const isDarkCurrent = document.documentElement.classList.contains('dark');
  
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [toast, setToast] = useState<{message: string, type: ToastType, action?: {label: string, onClick: () => void}} | null>(null);

  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [inlineEditValue, setInlineEditValue] = useState<string>('');
  const [isSavingInline, setIsSavingInline] = useState(false);

  const handleInlineSave = async (id: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inlineEditValue.trim() || isSavingInline) {
      setInlineEditingId(null);
      return;
    }

    const nextTitle = inlineEditValue.trim();
    const now = new Date().toISOString();
    setIsSavingInline(true);
    const updated = prompts.map(p => p.id === id ? { ...p, title: nextTitle, updatedAt: now } : p);
    setPrompts(updated);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updated));

    if (user) {
      try {
        const res = await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: id,
          operation: 'patch',
          payload: { title: nextTitle, updatedAt: now },
        });
        showToast(
          res.queued
            ? (appLanguage === 'en' ? 'Saved offline — will sync automatically' : 'נשמר במצב לא מקוון — יסונכרן אוטומטית')
            : (appLanguage === 'en' ? 'Prompt title updated' : 'שם הפרומפט שונה בהצלחה'),
          res.queued ? 'info' : 'success'
        );
      } catch (err) {
        console.error('Error inline saving prompt:', err);
        showToast(appLanguage === 'en' ? 'Saved locally (cloud sync retry queued)' : 'נשמר מקומית', 'info');
      }
    }
    setIsSavingInline(false);
    setInlineEditingId(null);
  };

  const [folders, setFolders] = useState<Folder[]>(INITIAL_FOLDERS);
  
  const [currentView, setCurrentView] = useState<"dashboard" | "library" | "insights" | "settings" | "profile" | "community" | "templates" | "workflows" | "calendar" | "vault3d" | "architecture" | "telegram">("dashboard");
  const [pendingIntakeCount, setPendingIntakeCount] = useState<number>(0);
  const [sharedIntakeText, setSharedIntakeText] = useState<string>("");
  const autoSavedIntakeIdsRef = useRef<Set<string>>(new Set());
  const [selectedFolder, setSelectedFolder] = useState<string>("all");
  const [isEditing, setIsEditing] = useState(false);
  const [isBatchExportPdfOpen, setIsBatchExportPdfOpen] = useState(false);
  const [batchExportFolderId, setBatchExportFolderId] = useState<string | undefined>(undefined);
  const [batchExportPromptIds, setBatchExportPromptIds] = useState<string[]>([]);

  const handleOpenBatchExport = (folderId?: string, promptIds?: string[]) => {
    setBatchExportFolderId(folderId);
    setBatchExportPromptIds(promptIds || (selectedIds.length > 0 ? selectedIds : []));
    setIsBatchExportPdfOpen(true);
  };

  


  

  const [isReadingMode, setIsReadingMode] = useState(false);
  const [readingFontSize, setReadingFontSize] = useState<'normal' | 'large' | 'xlarge'>('large');
  const [readingWidth, setReadingWidth] = useState<'wide' | 'narrow'>('wide');
  const [readingScrollProgress, setReadingScrollProgress] = useState(0);
  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [isDetailMoreMenuOpen, setIsDetailMoreMenuOpen] = useState(false);
  const [isSpeedReadingOpen, setIsSpeedReadingOpen] = useState(false);
  const [isBookmarksDrawerOpen, setIsBookmarksDrawerOpen] = useState(false);
  const detailPaneRef = useRef<HTMLDivElement>(null);
  const detailScrollRef = useRef<HTMLDivElement>(null);

  const [isScoreModalOpen, setIsScoreModalOpen] = useState(false);
  const [scoreData, setScoreData] = useState<ScoreState>(() => getScoreState());

  useEffect(() => {
    const handleScoreUpdated = (e: any) => {
      if (e.detail) setScoreData(e.detail);
      else setScoreData(getScoreState());
    };
    window.addEventListener('promptvault_score_updated', handleScoreUpdated);
    return () => window.removeEventListener('promptvault_score_updated', handleScoreUpdated);
  }, []);

  const [readAloudSettings, setReadAloudSettings] = useState<ReadAloudSettings>(() =>
    loadReadAloudSettings()
  );

  const handleChangeReadAloudSettings = (next: ReadAloudSettings) => {
    setReadAloudSettings(next);
    saveReadAloudSettings(next);
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleReadingScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const maxScroll = scrollHeight - clientHeight;
    if (maxScroll > 0) {
      setReadingScrollProgress(Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)));
    } else {
      setReadingScrollProgress(100);
    }
  };

  const handleToggleReadAloud = () => {
    if (!('speechSynthesis' in window)) {
      showToast('הדפדפן שלך אינו תומך בהקראה קולית (Web Speech API)', 'error');
      return;
    }

    if (isReadingAloud) {
      window.speechSynthesis.cancel();
      setIsReadingAloud(false);
      showToast('ההקראה הקולית נעצרה', 'info');
      return;
    }

    const currentPrompt = selectedPromptRef.current;
    if (!currentPrompt?.content) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentPrompt.content);
    const hasHebrew = /[\u0590-\u05FF]/.test(currentPrompt.content);
    const resolvedLang =
      readAloudSettings.language === 'auto'
        ? hasHebrew
          ? 'he-IL'
          : 'en-US'
        : readAloudSettings.language;

    const voices = window.speechSynthesis.getVoices() || [];
    const chosenVoice = readAloudSettings.voiceURI
      ? voices.find((v) => v.voiceURI === readAloudSettings.voiceURI)
      : voices.find((v) => v.lang.toLowerCase().startsWith(resolvedLang.split('-')[0].toLowerCase()));

    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    } else {
      utterance.lang = resolvedLang;
    }

    utterance.rate = readAloudSettings.rate;
    utterance.pitch = readAloudSettings.pitch;

    utterance.onstart = () => {
      setIsReadingAloud(true);
      recordScoreAction('read_aloud');
      const voiceLabel = chosenVoice ? chosenVoice.name : utterance.lang;
      showToast(
        appLanguage === 'en'
          ? `Reading aloud (${voiceLabel})`
          : `הקראה קולית מופעלת (${voiceLabel})`,
        'info'
      );
    };

    utterance.onend = () => {
      setIsReadingAloud(false);
    };

    utterance.onerror = () => {
      setIsReadingAloud(false);
    };

    window.speechSynthesis.speak(utterance);
  };
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "saved" | "error" | "offline">("idle");
  const [pendingQueueCount, setPendingQueueCount] = useState<number>(() => getPendingQueueCount());
  const promptListScrollRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchScope, setSearchScope] = useState<'all' | 'content' | 'title'>('all');
  const [semanticResults, setSemanticResults] = useState<string[] | null>(null);
  const [isSemanticSearching, setIsSemanticSearching] = useState(false);
  const [isMagicSuggesting, setIsMagicSuggesting] = useState(false);
  const [magicSuggestions, setMagicSuggestions] = useState<any>(null);


  const [viewMode, setViewMode] = useState<"grid" | "list" | "kanban">("grid");
  const [tagFilter, setTagFilter] = useState("all");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<'AND' | 'OR'>('AND');
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [favoriteOnlyFilter, setFavoriteOnlyFilter] = useState<boolean>(false);
  const [draggingPromptId, setDraggingPromptId] = useState<string | null>(null);

  const [sortOrder, setSortOrder] = useState<"recent" | "alpha" | "created" | "popular" | "most_used" | "custom" | "relevance">("recent");
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('recentSearches') || '[]'); } catch(e) { return []; }
  });
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [isMobileDetailActionsOpen, setIsMobileDetailActionsOpen] = useState(false);
  const [isQuickFillDrawerOpen, setIsQuickFillDrawerOpen] = useState(false);
  const [isDetailExportMenuOpen, setIsDetailExportMenuOpen] = useState(false);
  const [isLibraryToolsMenuOpen, setIsLibraryToolsMenuOpen] = useState(false);
  const [isDesktopFiltersOpen, setIsDesktopFiltersOpen] = useState(false);
  const [isCleanFocusMode, setIsCleanFocusMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('promptvault_clean_focus_mode') === 'true';
    } catch {
      return false;
    }
  });
  const libraryToolsMenuRef = useRef<HTMLDivElement | null>(null);
  const detailMoreMenuRef = useRef<HTMLDivElement | null>(null);
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);

  const toggleCleanFocusMode = () => {
    setIsCleanFocusMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('promptvault_clean_focus_mode', String(next));
      } catch {}
      showToast(
        next
          ? 'מצב מיקוד נקי הופעל — סרגלים וכלים משניים הוסתרו (Alt+F ליציאה)'
          : 'חזרה למצב עבודה מלא',
        'info'
      );
      return next;
    });
  };

  useEffect(() => {
    if (!isLibraryToolsMenuOpen && !isDetailMoreMenuOpen && !isDetailExportMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (isLibraryToolsMenuOpen && libraryToolsMenuRef.current && !libraryToolsMenuRef.current.contains(target)) {
        setIsLibraryToolsMenuOpen(false);
      }
      if (isDetailMoreMenuOpen && detailMoreMenuRef.current && !detailMoreMenuRef.current.contains(target)) {
        setIsDetailMoreMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isLibraryToolsMenuOpen, isDetailMoreMenuOpen, isDetailExportMenuOpen]);

  // Smooth scroll to prompt details when selecting a prompt card
  useEffect(() => {
    if (!selectedPromptId || isEditing || isReadingMode) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = prefersReduced ? 'auto' : 'smooth';

    const rafId = requestAnimationFrame(() => {
      detailScrollRef.current?.scrollTo({ top: 0, behavior });
      detailPaneRef.current?.scrollIntoView({
        behavior,
        block: 'start',
        inline: 'nearest',
      });
    });

    return () => cancelAnimationFrame(rafId);
  }, [selectedPromptId, isEditing, isReadingMode]);
  
  const [editingPrompt, setEditingPrompt] = useState<Partial<Prompt> | null>(null);

  const [showDraftModal, setShowDraftModal] = useState(false);
  const [draftData, setDraftData] = useState<Partial<Prompt> | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isEnterpriseSuiteOpen, setIsEnterpriseSuiteOpen] = useState(false);
  const [isDeepDiagnosticOpen, setIsDeepDiagnosticOpen] = useState(false);
  const [sharedPrompt, setSharedPrompt] = useState<Prompt | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedB64 = params.get('shared_prompt_b64');
    if (sharedB64) {
      try {
        const decoded = JSON.parse(decodeURIComponent(escape(atob(sharedB64))));
        setSharedPrompt(decoded);
      } catch(e) {}
    }
    const savedDraft = localStorage.getItem('prompt_draft');
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        setDraftData(parsed);
        setShowDraftModal(true);
      } catch(e){}
    }
    if ("Notification" in window && Notification.permission !== "denied") {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      prompts.forEach(p => {
        if (p.dueDate) {
          const due = new Date(p.dueDate);
          if (Math.abs(now.getTime() - due.getTime()) < 60000) {
            if (Notification.permission === "granted") {
              const n = new Notification("תזכורת לפרומפט!", { body: p.title });
              n.onclick = () => { window.focus(); setDuePrompt(p); };
            }
            setDuePrompt(p);
          }
        }
      });
    }, 60000);
    return () => clearInterval(interval);
  }, [prompts]);

  useEffect(() => {
    if (isEditing && editingPrompt && Object.keys(editingPrompt).length > 0) {
      localStorage.setItem('prompt_draft', JSON.stringify(editingPrompt));
    } else {
      localStorage.removeItem('prompt_draft');
    }
  }, [editingPrompt, isEditing]);

  const handleShareLink = (p: Prompt) => {
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(p))));
    const link = window.location.origin + window.location.pathname + '?shared_prompt_b64=' + b64;
    navigator.clipboard.writeText(link);
    showToast("קישור השיתוף הועתק ללוח", "success");
  };

  const startDictation = () => {
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast("הדפדפן שלך לא תומך בהכתבה קולית", "error");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'he-IL';
    recognition.interimResults = false;
    recognition.onstart = () => setIsRecording(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setEditingPrompt((prev: any) => ({ ...prev, content: (prev?.content || '') + ' ' + transcript }));
    };
    recognition.onerror = () => {
      setIsRecording(false);
      showToast("שגיאה בזיהוי קול", "error");
    };
    recognition.onend = () => setIsRecording(false);
    recognition.start();
  };

  useEffect(() => {
    if (isEditing && editingPrompt && !editingPrompt.id) { // Only auto-suggest for new prompts
       const text = (editingPrompt.content || '') + ' ' + (editingPrompt.tags?.join(' ') || '') + ' ' + (editingPrompt.title || '');
       if (text.length > 5) {
         const lower = text.toLowerCase();
         let bestFolder = editingPrompt.folder;
         for (const f of folders) {
           if (f.name && lower.includes(f.name.toLowerCase())) {
             bestFolder = f.id;
             break;
           }
         }
         if (bestFolder !== editingPrompt.folder) {
           setEditingPrompt(prev => prev ? {...prev, folder: bestFolder} : prev);
         }
       }
    }
  }, [editingPrompt?.content, editingPrompt?.title, editingPrompt?.tags, isEditing, folders]);

  
  // Auto-save draft
  useEffect(() => {
    if (isEditing && editingPrompt) {
      const timeout = setTimeout(() => {
        localStorage.setItem("promptvault_draft", JSON.stringify(editingPrompt));
      }, 1000);
      return () => clearTimeout(timeout);
    }
  }, [isEditing, editingPrompt]);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'general' | 'shortcuts' | 'backup' | 'telegram'>('general');
  const [customShortcuts, setCustomShortcuts] = useState<Record<string, ShortcutBinding>>(() => loadCustomShortcuts());
  const customShortcutsRef = useRef(customShortcuts);
  customShortcutsRef.current = customShortcuts;
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [coachTarget, setCoachTarget] = useState<{
    id?: string;
    title?: string;
    content: string;
    platform?: string;
  } | null>(null);
  const [communityInitialTab, setCommunityInitialTab] = useState<'discover' | 'packs' | 'shared_with_me' | 'my_shares'>('discover');
  const [smartVarsText, setSmartVarsText] = useState<string | null>(null);
  const [chainingText, setChainingText] = useState<string | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [isBulkRenameModalOpen, setIsBulkRenameModalOpen] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [duePrompt, setDuePrompt] = useState<Prompt | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [isMobileActionMenuOpen, setIsMobileActionMenuOpen] = useState(false);

  // Categories State
  const [categories, setCategories] = useState<Category[]>(() => loadCategories());
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isManageCategoriesOpen, setIsManageCategoriesOpen] = useState(false);

  // Detail View Quick Tag / Category Inline Controls
  const [isAddingDetailTag, setIsAddingDetailTag] = useState(false);
  const [detailTagInput, setDetailTagInput] = useState("");
  const [isDetailCategoryMenuOpen, setIsDetailCategoryMenuOpen] = useState(false);

  // Tag Colors State & Helpers
  const [tagColors, setTagColors] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('prompt_vault_tag_colors');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('prompt_vault_tag_colors', JSON.stringify(tagColors));
    } catch {}
  }, [tagColors]);

  const TAG_PALETTE = [
    '#6366f1', '#ec4899', '#8b5cf6', '#3b82f6', '#10b981', 
    '#f59e0b', '#ef4444', '#14b8a6', '#f97316', '#64748b'
  ];

  const getTagColor = (tagName: string) => {
    if (tagColors[tagName]) return tagColors[tagName];
    let hash = 0;
    for (let i = 0; i < tagName.length; i++) {
      hash = tagName.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % TAG_PALETTE.length;
    return TAG_PALETTE[index];
  };

  const updatePromptField = async (promptId: string, fields: Partial<Prompt>) => {
    const now = new Date().toISOString();
    setPrompts(prev => {
      const updated = prev.map(p => {
        if (p.id === promptId) {
          return { ...p, ...fields, updatedAt: now };
        }
        return p;
      });
      localStorage.setItem("promptvault_prompts", JSON.stringify(updated));
      return updated;
    });

    if (user) {
      executeOrQueueMutation({
        userId: user.uid,
        entityType: 'prompt',
        entityId: promptId,
        operation: 'patch',
        payload: { ...fields, updatedAt: now },
      }).catch(err => console.error("Error updating prompt field in Firestore:", err));
    }
  };

  const handleSummarizePrompt = async (promptId: string, content: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      showToast('מייצר סיכום AI...', 'info');
      const res = await apiFetch('/api/gemini/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, title })
      });
      if (!res.ok) throw new Error('Failed to generate summary');
      const data = await res.json();
      if (data.summary) {
        updatePromptField(promptId, { summary: data.summary });
        showToast('סיכום AI נוצר והועדכן בהצלחה!', 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'שגיאה ביצירת סיכום AI', 'error');
    }
  };

  // Advanced Search State
  const [isAdvancedSearchOpen, setIsAdvancedSearchOpen] = useState(false);

  // Reminders State
  const [isRemindersModalOpen, setIsRemindersModalOpen] = useState(false);
  const [quickReminderPrompt, setQuickReminderPrompt] = useState<Prompt | null>(null);

  const handleSaveCategories = (newCats: Category[]) => {
    setCategories(newCats);
    usePromptStore.getState().saveCategoriesList(newCats).catch((err) => {
      console.error('Failed persisting categories to Firestore:', err);
    });
  };

  const handleCreateCategoryByName = (name: string): string => {
    const clean = name.trim();
    if (!clean) return '';
    const existing = categories.find(
      (c) => c.name.toLowerCase().trim() === clean.toLowerCase()
    );
    if (existing) return existing.id;
    const palette = ['#6366f1', '#10b981', '#8b5cf6', '#0ea5e9', '#f59e0b', '#ec4899'];
    const newCat: Category = {
      id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      color: palette[categories.length % palette.length],
    };
    const updated = [...categories, newCat];
    handleSaveCategories(updated);
    return newCat.id;
  };

  const handleSaveReminder = (promptId: string, reminder: PromptReminder | null) => {
    const now = new Date().toISOString();
    setPrompts(prev => {
      const updated = prev.map(p => {
        if (p.id === promptId) {
          return { ...p, reminder: reminder || undefined, updatedAt: now };
        }
        return p;
      });
      localStorage.setItem("promptvault_prompts", JSON.stringify(updated));
      return updated;
    });

    if (user) {
      const targetPrompt = prompts.find(p => p.id === promptId);
      if (targetPrompt) {
        const sanitized = sanitizePromptForFirestore({
          ...targetPrompt,
          reminder: reminder || undefined,
          updatedAt: now,
        });
        executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: promptId,
          operation: 'upsert',
          payload: sanitized,
        }).catch(err => console.error("Error saving reminder to Firestore:", err));
      }
    }

    if (editingPrompt && editingPrompt.id === promptId) {
      setEditingPrompt((prev: any) => ({ ...prev, reminder: reminder || undefined }));
    }
  };

  // Listen for community comments on the signed-in user's own public prompts (bounded & delta-checked)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;
    const q = query(
      collection(db, 'public_prompts'),
      where('authorId', '==', uid),
      limit(25)
    );
    let initialLoad = true;
    const commentCounts = new Map<string, number>();
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (initialLoad) {
          snapshot.docs.forEach((docSnap) => {
            const d = docSnap.data();
            commentCounts.set(docSnap.id, typeof d.commentsCount === 'number' ? d.commentsCount : 0);
          });
          initialLoad = false;
          return;
        }
        snapshot.docChanges().forEach((change) => {
          const data = change.doc.data();
          const nextCount = typeof data.commentsCount === 'number' ? data.commentsCount : 0;
          const prevCount = commentCounts.get(change.doc.id) ?? 0;
          if (change.type === 'modified' && nextCount > prevCount) {
            showToast(`מישהו הגיב לפרומפט שלך: "${data.title}"`, 'community');
          }
          if (change.type === 'removed') {
            commentCounts.delete(change.doc.id);
          } else {
            commentCounts.set(change.doc.id, nextCount);
          }
        });
      },
      () => {
        // Ignore transient offline/permission listener errors for non-critical comment notifications
      }
    );
    return () => unsub();
  }, [user?.uid]);

  const [moveTargetId, setMoveTargetId] = useState<string | null>(null);
  const [focusedPromptIndex, setFocusedPromptIndex] = useState<number>(-1);




  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [qrTargetPrompt, setQrTargetPrompt] = useState<Prompt | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareTargetPrompt, setShareTargetPrompt] = useState<Prompt | null>(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateTargetPrompt, setTemplateTargetPrompt] = useState<Prompt | Partial<Prompt> | null>(null);
  const [isRtlTestsOpen, setIsRtlTestsOpen] = useState(false);
  const [pulsingPromptId, setPulsingPromptId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [dragOverPromptId, setDragOverPromptId] = useState<string | null>(null);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [showInlineDiff, setShowInlineDiff] = useState(false);

  // New Features 1-5 Modals State
  const [isVersionDiffOpen, setIsVersionDiffOpen] = useState(false);
  const [versionDiffPrompt, setVersionDiffPrompt] = useState<Prompt | null>(null);
  const [isDeveloperCodeOpen, setIsDeveloperCodeOpen] = useState(false);
  const [developerCodePrompt, setDeveloperCodePrompt] = useState<Prompt | null>(null);
  const [isPlaybooksOpen, setIsPlaybooksOpen] = useState(false);
  const [isRemixOpen, setIsRemixOpen] = useState(false);
  const [remixTargetPrompt, setRemixTargetPrompt] = useState<Prompt | null>(null);

  // Search input ref & Prompt Card Export Modal & Smart Grouping
  const searchRef = useRef<HTMLInputElement>(null);
  const [exportingPrompt, setExportingPrompt] = useState<Prompt | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const isSmartGrouping = usePromptStore(state => state.isSmartGrouping);
  const setIsSmartGrouping = usePromptStore(state => state.setIsSmartGrouping);


  const [showImportModal, setShowImportModal] = useState(false);
  const [runTour, setRunTour] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('promptvault_tour_seen')) {
      setRunTour(true);
    }
  }, []);

  const handleJoyrideCallback = (data: any) => {
    const { status } = data;
    if ([STATUS.FINISHED, STATUS.SKIPPED].includes(status as any)) {
      setRunTour(false);
      localStorage.setItem('promptvault_tour_seen', 'true');
    }
  };

  const tourSteps = [
    {
      target: '.tour-new-prompt',
      content: 'ברוך הבא! כאן תוכל ליצור פרומפטים חדשים או להשתמש באשף ה-AI שלנו.',
      disableBeacon: true,
    },
    {
      target: '.tour-folders',
      content: 'נהל את כל הפרומפטים שלך בתיקיות מסודרות לגישה מהירה.',
    },
    {
      target: '.tour-search',
      content: 'השתמש בשורת החיפוש כדי לאתר פרומפטים לפי שם, תוכן או חיפוש סמנטי (AI).',
    },
    {
      target: '.tour-smart-import',
      content: 'חדש! ייבא פרומפטים אוטומטית מקישורים או מקובצי PDF באמצעות ייבוא חכם.',
    }
  ];

  
  useEffect(() => {
    if (isEditing && editingPrompt && !editingPrompt.folder && editingPrompt.content?.length > 30) {
      const timer = setTimeout(async () => {
         try {
           const key = localStorage.getItem("promptvault_gemini_key") || "";
           const res = await apiFetch("/api/gemini/suggest-folder", {
             method: "POST",
             headers: { "Content-Type": "application/json", ...(key ? { "x-gemini-api-key": key } : {}) },
             body: JSON.stringify({ 
               content: editingPrompt.content, 
               folders: folders.map(f => ({id: f.id, name: f.name})),
               promptsContext: prompts.slice(0, 10).map(p => ({title: p.title, folder: p.folder})) 
             })
           });
           const data = await res.json();
           if (data.folderId) {
             const f = folders.find(x => x.id === data.folderId);
             if (f) setMlSuggestedFolder({id: f.id, name: f.name});
           }
         } catch(e) {}
      }, 2000);
      return () => clearTimeout(timer);
    } else {
      setMlSuggestedFolder(null);
    }
  }, [editingPrompt?.content, isEditing]);

  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [isBulkOrganizerOpen, setIsBulkOrganizerOpen] = useState(false);
  const [isMetaPromptOpen, setIsMetaPromptOpen] = useState(false);
  const [isBulkTagModalOpen, setIsBulkTagModalOpen] = useState(false);
  const [isBulkTagRenameOpen, setIsBulkTagRenameOpen] = useState(false);
  const [bulkTagRenameInitialTag, setBulkTagRenameInitialTag] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [varSuggest, setVarSuggest] = useState({show: false, filter: '', cursorIndex: 0});
  const [promptToDelete, setPromptToDelete] = useState<string | null>(null);
  const [mlSuggestedFolder, setMlSuggestedFolder] = useState<{id: string, name: string} | null>(null);
  const suggestedFolder = useMemo(() => {
    if (!editingPrompt?.content || folders.length === 0) return null;
    const lower = editingPrompt.content.toLowerCase();
    for (const f of folders) {
      if (f.id === 'all' || f.id === 'favorites') continue;
      if (lower.includes(f.name.toLowerCase())) return f;
    }
    return null;
  }, [editingPrompt?.content, folders]);


  const COMMON_VARS = [
    { name: 'DATE', desc: 'תאריך נוכחי (לדוגמה: ' + new Date().toLocaleDateString('he-IL') + ')', format: 'System / Date', type: 'system' },
    { name: 'TIME', desc: 'שעה נוכחית (לדוגמה: ' + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + ')', format: 'System / Time', type: 'system' },
    { name: 'DAY_OF_WEEK', desc: 'יום השבוע הנוכחי (לדוגמה: יום ' + ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][new Date().getDay()] + ')', format: 'System / String', type: 'system' },
    { name: 'CLIPBOARD', desc: 'תוכן לוח הגזירים (Clipboard)', format: 'System / Dynamic', type: 'system' },
    { name: 'PLATFORM', desc: 'פלטפורמת ה-AI (ChatGPT, Claude...)', format: 'System / Platform', type: 'system' },
    { name: 'TOPIC', desc: 'נושא הפרומפט המרכזי', format: 'String', type: 'prompt' },
    { name: 'AUDIENCE', desc: 'קהל היעד של הפלט', format: 'String', type: 'prompt' },
    { name: 'LANGUAGE', desc: 'שפת הפלט המבוקשת', format: 'String', type: 'prompt' },
    { name: 'TONE', desc: 'הטון או סגנון הכתיבה', format: 'String', type: 'prompt' },
    { name: 'FORMAT', desc: 'פורמט הפלט (Markdown, JSON, PDF)', format: 'String', type: 'prompt' }
  ];


  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // History viewing state
  const [showHistory, setShowHistory] = useState(false);
  const [isVersionDrawerOpen, setIsVersionDrawerOpen] = useState(false);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [historyCompareIndex, setHistoryCompareIndex] = useState<number>(-1);


  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      usePromptStore.getState().setUser(u);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const syncFromStore = (state: ReturnType<typeof usePromptStore.getState>) => {
      setPrompts(state.prompts);
      setFolders(state.folders);
      setCategories(state.categories);
      if (state.lastSyncTime) setLastSyncTime(state.lastSyncTime);
      setSyncStatus(state.syncStatus);
      setPendingQueueCount(state.pendingQueueCount);
    };
    syncFromStore(usePromptStore.getState());
    const unsubStore = usePromptStore.subscribe(syncFromStore);
    return () => unsubStore();
  }, []);

  // Keep offline queue counter synced & auto-flush with user feedback on reconnect
  useEffect(() => {
    const uid = user?.uid;
    setPendingQueueCount(getPendingQueueCount(uid));
    const unsubQueue = subscribeOfflineQueue((queue) => {
      const count = uid ? queue.filter((item) => item.userId === uid).length : queue.length;
      setPendingQueueCount(count);
    });

    const handleReconnectFlush = async () => {
      if (!uid) return;
      const beforeCount = getPendingQueueCount(uid);
      if (beforeCount === 0) return;
      const res = await usePromptStore.getState().flushPendingQueue();
      if (res.syncedCount > 0) {
        showToast(
          appLanguage === 'en'
            ? `Back online — synced ${res.syncedCount} queued ${res.syncedCount === 1 ? 'change' : 'changes'} to Firebase`
            : `החיבור חזר — ${res.syncedCount} שינויים שהמתינו בתור סונכרנו ל-Firebase`,
          'success'
        );
      }
    };

    window.addEventListener('online', handleReconnectFlush);
    return () => {
      unsubQueue();
      window.removeEventListener('online', handleReconnectFlush);
    };
  }, [user?.uid, appLanguage]);


  // Reminders and Notification Service (exact-time Toast + alert sound + direct Open Prompt action)
  useEffect(() => {
    if ("Notification" in window && Notification.permission !== "granted" && Notification.permission !== "denied") {
      Notification.requestPermission();
    }

    const openPromptDirectly = (promptId: string) => {
      setCurrentView("library");
      setSelectedPromptId(promptId);
      setIsEditing(false);
    };

    const checkReminders = () => {
      const now = new Date();
      let updatedAny = false;
      const notifiedIds: string[] = [];

      const nextPrompts = prompts.map(p => {
        // 1. Specific Date & Time Task Reminder
        if (p.reminder && p.reminder.dateTime && !p.reminder.isCompleted && !p.reminder.notified) {
          const remDate = new Date(p.reminder.dateTime);
          if (!Number.isNaN(remDate.getTime()) && remDate <= now) {
            playReminderChime();

            if ("Notification" in window && Notification.permission === "granted") {
              try {
                const notif = new Notification(`תזכורת לפרומפט: ${p.title}`, {
                  body: p.reminder.note || `הגיע הזמן לעבוד על הפרומפט "${p.title}"!`,
                  icon: "/favicon.ico"
                });
                notif.onclick = () => {
                  window.focus();
                  openPromptDirectly(p.id);
                };
              } catch (e) {
                console.warn('Browser notification error:', e);
              }
            }

            showToast(
              appLanguage === 'en'
                ? `Reminder: ${p.title}${p.reminder.note ? ` — ${p.reminder.note}` : ''}`
                : `תזכורת לפרומפט: ${p.title}${p.reminder.note ? ` — ${p.reminder.note}` : ''}`,
              'reminder',
              {
                label: appLanguage === 'en' ? 'Open Prompt' : 'פתח פרומפט',
                onClick: () => openPromptDirectly(p.id),
              }
            );

            updatedAny = true;
            notifiedIds.push(p.id);
            return {
              ...p,
              reminder: {
                ...p.reminder,
                notified: true,
              },
            };
          }
        }

        // 2. Legacy Due Date check
        if (p.dueDate && !p.reminder) {
          let notifiedDue: Record<string, boolean> = {};
          try {
            notifiedDue = JSON.parse(localStorage.getItem('notified_prompts') || '{}');
          } catch {
            notifiedDue = {};
          }
          const dueDate = new Date(p.dueDate);
          if (!Number.isNaN(dueDate.getTime()) && dueDate <= now && !notifiedDue[p.id]) {
            playReminderChime();
            if ("Notification" in window && Notification.permission === "granted") {
              try {
                const notif = new Notification("תזכורת: פרומפט דורש טיפול", {
                  body: p.title,
                  icon: "/favicon.ico"
                });
                notif.onclick = () => {
                  window.focus();
                  openPromptDirectly(p.id);
                };
              } catch (e) {
                console.warn('Browser notification error:', e);
              }
            }
            showToast(
              appLanguage === 'en' ? `Due reminder: ${p.title}` : `תזכורת מועד יעד: ${p.title}`,
              'reminder',
              {
                label: appLanguage === 'en' ? 'Open Prompt' : 'פתח פרומפט',
                onClick: () => openPromptDirectly(p.id),
              }
            );
            notifiedDue[p.id] = true;
            localStorage.setItem('notified_prompts', JSON.stringify(notifiedDue));
          }
        }

        return p;
      });

      if (updatedAny) {
        setPrompts(nextPrompts);
        localStorage.setItem("promptvault_prompts", JSON.stringify(nextPrompts));
        if (user) {
          notifiedIds.forEach((pid) => {
            const target = nextPrompts.find((item) => item.id === pid);
            if (target?.reminder) {
              executeOrQueueMutation({
                userId: user.uid,
                entityType: 'prompt',
                entityId: pid,
                operation: 'patch',
                payload: { reminder: target.reminder },
              }).catch(() => {});
            }
          });
        }
      }
    };

    checkReminders();
    const isPowerSave = typeof document !== 'undefined' && document.documentElement.classList.contains('power-saving-mode');
    const interval = setInterval(checkReminders, isPowerSave ? 10000 : 2000);
    return () => clearInterval(interval);
  }, [prompts, user, appLanguage]);

  const { totalRemindersCount, overdueRemindersCount } = useMemo(() => {
    const now = new Date();
    let total = 0;
    let overdue = 0;
    prompts.forEach(p => {
      if (p.reminder && p.reminder.dateTime && !p.reminder.isCompleted) {
        total++;
        if (new Date(p.reminder.dateTime) < now) {
          overdue++;
        }
      }
    });
    return { totalRemindersCount: total, overdueRemindersCount: overdue };
  }, [prompts]);

  // Prompts, folders, categories, and tags realtime sync + offline queue reconciliation
  // are managed centrally by usePromptStore.bindRealtimeListeners(user).

  const allTags = useMemo(() => Array.from(new Set(prompts.flatMap(p => p.tags || []))).filter(Boolean).sort(), [prompts]);

  // Handle PWA Share Target query params (?intake_text=... / ?intake_title=... / ?intake_url=...)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const sharedTitle = params.get("intake_title") || "";
    const sharedText = params.get("intake_text") || "";
    const sharedUrl = params.get("intake_url") || "";
    const combined = [sharedTitle, sharedText, sharedUrl].filter((s) => s.trim()).join("\n\n");
    if (combined) {
      setSharedIntakeText(combined);
      setCurrentView("telegram");
      params.delete("intake_title");
      params.delete("intake_text");
      params.delete("intake_url");
      const nextSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  }, []);

  // Keep server-side Telegram/Smart-Intake AI synced with user's live folders, categories, and tags
  useEffect(() => {
    const timer = window.setTimeout(() => {
      apiFetch("/api/telegram/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folders: folders.map((f) => ({ id: f.id, name: f.name })),
          categories: categories.map((c) => ({ id: c.id, name: c.name, description: c.description })),
          tags: allTags.slice(0, 100),
        }),
      }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(timer);
  }, [folders, categories, allTags]);

  
  


  const handleSearchSubmit = (query: string) => {
    if (!query.trim()) return;
    const newSearches = [query, ...recentSearches.filter(s => s !== query)].slice(0, 5);
    setRecentSearches(newSearches);
    localStorage.setItem('recentSearches', JSON.stringify(newSearches));
    setSearchQuery(query);
    setIsSearchFocused(false);
  };

  const sortedFolders = useMemo(() => {
    const sorted = [...folders];
    if (folderSortOrder === "alphabetical") {
      sorted.sort((a, b) => a.name.localeCompare(b.name, "he"));
    } else {
      // By recent: we can check the newest prompt in that folder
      sorted.sort((a, b) => {
        const aPrompts = prompts.filter(p => p.folder === a.id);
        const bPrompts = prompts.filter(p => p.folder === b.id);
        const aMax = Math.max(...aPrompts.map(p => new Date(p.updatedAt).getTime()), 0);
        const bMax = Math.max(...bPrompts.map(p => new Date(p.updatedAt).getTime()), 0);
        return bMax - aMax;
      });
    }
    return sorted;
  }, [folders, prompts, folderSortOrder]);

  // Unique categories and platforms for filtering
  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    prompts.forEach(p => {
      if (p.platform) cats.add(p.platform);
      if (p.topic) cats.add(p.topic);
      (p.categories || []).forEach(cId => {
        const found = categories.find(c => c.id === cId || c.name === cId);
        if (found) cats.add(found.name);
        else cats.add(cId);
      });
    });
    categories.forEach(c => cats.add(c.name));
    ['ChatGPT', 'Claude', 'Gemini', 'Midjourney', 'DALL-E', 'General'].forEach(c => cats.add(c));
    return Array.from(cats).sort();
  }, [prompts, categories]);

  // Top tags with usage counts for quick filter chips
  const topTagsWithCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    prompts.forEach(p => {
      (p.tags || []).forEach(t => {
        if (t && t.trim()) {
          const tag = t.trim();
          counts[tag] = (counts[tag] || 0) + 1;
        }
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [prompts]);

  const effectiveSelectedTags = useMemo(() => {
    const set = new Set<string>(selectedTags);
    if (tagFilter && tagFilter !== 'all') set.add(tagFilter);
    return Array.from(set);
  }, [selectedTags, tagFilter]);

  const handleToggleTagFilter = (tag: string) => {
    if (tag === 'all') {
      setSelectedTags([]);
      setTagFilter('all');
      return;
    }
    const next = effectiveSelectedTags.includes(tag)
      ? effectiveSelectedTags.filter(t => t !== tag)
      : [...effectiveSelectedTags, tag];
    setSelectedTags(next);
    setTagFilter(next.length === 1 ? next[0] : 'all');
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedFolder.startsWith("type:")) count++;
    if (selectedCategory) count++;
    if (categoryFilter !== "all") count++;
    if (effectiveSelectedTags.length > 0) count += effectiveSelectedTags.length;
    if (favoriteOnlyFilter) count++;
    if (sortOrder !== "recent") count++;
    return count;
  }, [selectedFolder, selectedCategory, categoryFilter, effectiveSelectedTags, favoriteOnlyFilter, sortOrder]);

  const { filteredPrompts, searchScoreMap } = useMemo(() => {
    if (semanticResults !== null) {
      const idMap = new Map<string, number>();
      semanticResults.forEach((id, idx) => idMap.set(id, idx));
      const semanticList = prompts
        .filter(p => idMap.has(p.id))
        .sort((a, b) => (idMap.get(a.id) ?? 0) - (idMap.get(b.id) ?? 0));
      return {
        filteredPrompts: semanticList,
        searchScoreMap: new Map<string, { score: number; matchedIn: SearchMatchField[] }>(),
      };
    }

    const activeCat = selectedCategory || categoryFilter;
    const scored = searchAndFilterPrompts(prompts, categories, {
      query: searchQuery,
      selectedCategory: activeCat,
      selectedTags: effectiveSelectedTags,
      tagMatchMode,
      folderId: selectedFolder,
      favoriteOnly: favoriteOnlyFilter,
      searchScope,
      sortOrder,
      language: appLanguage === 'en' ? 'en' : 'he',
    });

    const map = new Map<string, { score: number; matchedIn: SearchMatchField[] }>();
    scored.forEach(item => map.set(item.prompt.id, { score: item.score, matchedIn: item.matchedIn }));

    return {
      filteredPrompts: scored.map(item => item.prompt),
      searchScoreMap: map,
    };
  }, [
    prompts,
    categories,
    selectedFolder,
    favoriteOnlyFilter,
    selectedCategory,
    categoryFilter,
    effectiveSelectedTags,
    tagMatchMode,
    searchQuery,
    searchScope,
    semanticResults,
    sortOrder,
    appLanguage
  ]);
    


  const selectedPrompt = useMemo(() => prompts.find(p => p.id === selectedPromptId), [prompts, selectedPromptId]);
  const selectedPromptVariables = useMemo(
    () => extractPromptVariables(selectedPrompt || null),
    [selectedPrompt]
  );
  const selectedPromptMetrics = useMemo(
    () => estimatePromptTokenMetrics(selectedPrompt?.content || ''),
    [selectedPrompt?.content]
  );

  // Reset history index, quick-fill drawer & export menu when prompt changes
  useEffect(() => {
    setHistoryIndex(0);
    setShowHistory(false);
    setIsQuickFillDrawerOpen(false);
    setIsDetailExportMenuOpen(false);
  }, [selectedPromptId]);

  useEffect(() => {
    if (!isDetailExportMenuOpen) return;
    const handleClose = () => setIsDetailExportMenuOpen(false);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsDetailExportMenuOpen(false);
    };
    window.addEventListener('click', handleClose);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('click', handleClose);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isDetailExportMenuOpen]);

    const showToast = (message: string, type: ToastType = 'success', action?: {label: string, onClick: () => void}) => {
    setToast({message, type, action});
  };

  const battery = useBatteryStatus((triggeredLevel) => {
    showToast(
      appLanguage === 'en'
        ? `Low battery (${triggeredLevel}%) - Energy Saving Mode enabled to reduce animations and save power 🌿`
        : `סוללה נמוכה (${triggeredLevel}%) - מצב חיסכון באנרגיה הופעל אוטומטית להפחתת אנימציות וצריכת משאבים 🌿`,
      'info'
    );
  });

  const handleSemanticSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSemanticSearching(true);
    try {
      const simplifiedPrompts = prompts.map(p => ({id: p.id, title: p.title, tags: p.tags}));
      const res = await apiFetch("/api/gemini/semantic-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery, prompts: simplifiedPrompts })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.results && Array.isArray(data.results)) {
          setSemanticResults(data.results);
        }
      }
    } catch(err) {
      console.error(err);
    } finally {
      setIsSemanticSearching(false);
    }
  };

  const handleMagicSuggest = async () => {
    if (!editingPrompt.content?.trim()) return;
    setIsMagicSuggesting(true);
    try {
      const res = await apiFetch("/api/gemini/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // assuming isRtl is not defined, we'll just check if it contains hebrew chars
        body: JSON.stringify({ content: editingPrompt.content, language: /[\u0590-\u05FF]/.test(editingPrompt.content || '') ? 'he' : 'en' })
      });
      if (res.ok) {
        const data = await res.json();
        setMagicSuggestions(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsMagicSuggesting(false);
    }
  };

  const handleSave = async (promptData: Partial<Prompt>) => {
    const isNew = !promptData.id;
    const now = new Date().toISOString();
    let newPrompt: Prompt;

    if (isNew) {
      newPrompt = {
        id: (crypto.randomUUID ? (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36)) : Math.random().toString(36).substring(2)),
        title: promptData.title || "פרומפט חדש",
        content: promptData.content || "",
        platform: promptData.platform || "General",
        tags: promptData.tags || [],
        categories: promptData.categories || [],
        reminder: promptData.reminder || undefined,
        dueDate: promptData.dueDate || undefined,
        folder: promptData.folder || folders[0]?.id,
        favorite: false,
        createdAt: now,
        updatedAt: now,
        useCount: 0,
        projectId: "default",
        language: "he",
        ...promptData
      };
    } else {

      const existing = prompts.find(p => p.id === promptData.id);
      if (!existing) return;
      
      const newHistory = existing.history ? [...existing.history] : [];
      if (existing.content !== promptData.content || (promptData.currentVersionName && existing.currentVersionName !== promptData.currentVersionName)) {
        newHistory.unshift({
          content: existing.content,
          updatedAt: existing.updatedAt,
          versionName: existing.currentVersionName,
          versionId: (crypto.randomUUID ? (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36)) : Math.random().toString(36).substring(2))
        });
      }


      newPrompt = {
        ...existing,
        ...promptData,
        updatedAt: now,
        history: newHistory
      } as Prompt;
    }

    
    // Apply automation rules
    if (isNew) {
      for (const rule of automationRules) {
      if (!rule.isActive) continue;
      const lowerKeyword = rule.keyword.toLowerCase();
      let match = false;
      const tagsString = (newPrompt.tags || []).join(' ').toLowerCase();
      const contentString = (newPrompt.content || "").toLowerCase();
      const titleString = (newPrompt.title || '').toLowerCase();
      
      if (rule.matchIn === 'tags') {
        match = tagsString.includes(lowerKeyword);
      } else if (rule.matchIn === 'content') {
        match = contentString.includes(lowerKeyword) || titleString.includes(lowerKeyword);
      } else if (rule.matchIn === 'both') {
        match = tagsString.includes(lowerKeyword) || contentString.includes(lowerKeyword) || titleString.includes(lowerKeyword);
      }
      
      if (match) {
        newPrompt.folder = rule.targetFolderId;
        break; // First matching rule wins
      }
    }
    } // End if(isNew)

    const sanitizedPrompt = sanitizePromptForFirestore(newPrompt);

    // Optimistic local state + localStorage persistence first (always works offline)
    const updatedLocal = isNew
      ? [sanitizedPrompt, ...prompts]
      : prompts.map(p => p.id === sanitizedPrompt.id ? sanitizedPrompt : p);
    setPrompts(updatedLocal);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedLocal));

    if (user) {
      const promptPath = `users/${user.uid}/prompts/${sanitizedPrompt.id}`;
      setSyncStatus(navigator.onLine ? "syncing" : "offline");
      try {
        const res = await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: sanitizedPrompt.id,
          operation: 'upsert',
          payload: sanitizedPrompt,
        });
        if (res.queued) {
          setSyncStatus("offline");
          showToast(
            appLanguage === 'en'
              ? 'Saved locally — queued for automatic Firebase sync when online'
              : 'נשמר מקומית — נוסף לתור ויסונכרן אוטומטית ל-Firebase כשהרשת תחזור',
            'info'
          );
        } else {
          setSyncStatus("saved");
          setTimeout(() => setSyncStatus("idle"), 2000);
        }
      } catch (error) {
        setSyncStatus("idle");
        handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, promptPath);
      }
    }
    
    setIsEditing(false);
    setSelectedPromptId(sanitizedPrompt.id);
    // Keep normalized user tags subcollection synchronized with prompt tags & usage counts
    usePromptStore.getState().syncTagsFromPrompts(updatedLocal).catch((err) => {
      console.error('Failed syncing tags to Firestore:', err);
    });
    const scoreResult = recordScoreAction('save_prompt', prompts.length + (isNew ? 1 : 0));
    if (scoreResult.unlockedAchievements.length > 0) {
      showToast(scoreResult.message, 'success');
    }

    // Fallback AI tag & category suggestion if a new prompt was saved directly (e.g. via shortcut or quick-create) without tags/categories
    if (
      isNew &&
      autoTagOnSave &&
      (sanitizedPrompt.content || '').trim().length >= 12 &&
      (sanitizedPrompt.tags || []).length === 0 &&
      (sanitizedPrompt.categories || []).length === 0
    ) {
      setAutoTagTargetPrompt(sanitizedPrompt);
      setIsAutoTagOpen(true);
    }
  };

  const handleManualSync = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast(
        appLanguage === 'en'
          ? `Offline mode — ${pendingQueueCount} changes queued and ready to sync automatically on reconnect.`
          : `מצב לא מקוון — ${pendingQueueCount} שינויים ממתינים בתור ויסונכרנו אוטומטית בחזרת הרשת.`,
        'info'
      );
      return;
    }
    try {
      const beforeQueue = getPendingQueueCount(user?.uid);
      await usePromptStore.getState().triggerManualSync();
      const afterQueue = getPendingQueueCount(user?.uid);
      const syncedQueued = Math.max(0, beforeQueue - afterQueue);
      showToast(
        syncedQueued > 0
          ? (appLanguage === 'en'
              ? `Synced ${syncedQueued} queued changes with Firebase!`
              : `סונכרנו ${syncedQueued} שינויים מהתור אל Firebase בהצלחה!`)
          : (appLanguage === 'en'
              ? "Synced with Firebase successfully!"
              : "הסנכרון מול Firebase הושלם בהצלחה!"),
        "success"
      );
    } catch (e) {
      showToast(appLanguage === 'en' ? "Sync error. Check network connection." : "שגיאה בסנכרון לענן. בדוק את החיבור לרשת.", "error");
    }
  };

  // Keyboard Shortcuts (Ctrl+S, Ctrl+Enter, Ctrl+F, Shift+Space, Ctrl+K, Ctrl+N, Esc)
  const isEditingRef = useRef(isEditing);
  isEditingRef.current = isEditing;
  const editingPromptRef = useRef(editingPrompt);
  editingPromptRef.current = editingPrompt;
  const selectedPromptRef = useRef(selectedPrompt);
  selectedPromptRef.current = selectedPrompt;
  const isReadingModeRef = useRef(isReadingMode);
  isReadingModeRef.current = isReadingMode;
  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;

  const handleSaveRef = useRef(handleSave);
  handleSaveRef.current = handleSave;

  // Background auto-sync for Telegram / Mobile Webhook Smart Intake Inbox
  useEffect(() => {
    let cancelled = false;
    const checkInbox = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const res = await apiFetch("/api/telegram/inbox");
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const items: IntakeInboxItem[] = Array.isArray(data.items) ? data.items : [];
        const pendingItems = items.filter((item) => item.status === "pending");
        setPendingIntakeCount(pendingItems.length);

        if (data.autoSave && pendingItems.length > 0) {
          let newlySaved = 0;
          for (const item of pendingItems) {
            if (autoSavedIntakeIdsRef.current.has(item.id)) continue;
            autoSavedIntakeIdsRef.current.add(item.id);
            const p = item.analysis?.prompt;
            if (!p || !p.content) continue;
            try {
              await handleSaveRef.current({
                title: p.title,
                content: p.content,
                description: p.description,
                summary: p.summary,
                type: p.type,
                platform: p.platform,
                language: p.language,
                folder: p.folder || "personal",
                categories: p.categories || [],
                tags: p.tags || [],
                variables: p.variables || [],
                favorite: Boolean(p.favorite),
                ...(p.type === "image"
                  ? {
                      imageModel: p.imageModel,
                      aspectRatio: p.aspectRatio,
                      negativePrompt: p.negativePrompt,
                    }
                  : {}),
                ...(p.type === "code"
                  ? {
                      codeLanguage: p.codeLanguage,
                      codeFramework: p.codeFramework,
                    }
                  : {}),
                ...(p.notes ? { notes: p.notes } : {}),
              });
              await apiFetch(`/api/telegram/inbox/${encodeURIComponent(item.id)}/ack`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "saved" }),
              });
              newlySaved++;
            } catch {
              autoSavedIntakeIdsRef.current.delete(item.id);
            }
          }
          if (newlySaved > 0 && !cancelled) {
            setPendingIntakeCount((prev) => Math.max(0, prev - newlySaved));
            showToast(
              appLanguage === "en"
                ? `${newlySaved} prompt(s) auto-saved from Telegram/Intake!`
                : `${newlySaved} פרומפטים נקלטו ונשמרו אוטומטית מהבוט לכספת!`,
              "success"
            );
          }
        }
      } catch {
        // silent background poll
      }
    };

    const initialTimer = window.setTimeout(checkInbox, 2500);
    const interval = window.setInterval(checkInbox, battery.powerSaveMode ? 60000 : 25000);
    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [appLanguage, battery.powerSaveMode]);
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;

  useEffect(() => {
    const handleGlobalKeys = (e: KeyboardEvent) => {
      const isInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      
      // Escape: Exit Focus / Reading Mode or clear bulk selection or close modals
      if (e.key === 'Escape') {
        if (isReadingModeRef.current) {
          setIsReadingMode(false);
          return;
        }
        if (selectedIdsRef.current.length > 0) {
          setSelectedIds([]);
          showToast(appLanguage === 'en' ? "Selection cleared" : "בוטלה בחירת הפריטים", "info");
          return;
        }
        setIsShortcutsOpen(false);
        setIsGeneratorOpen(false);
        setIsBulkTagModalOpen(false);
        setIsBulkTagRenameOpen(false);
        setIsPaletteOpen(false);
        setIsMobileMenuOpen(false);
        setIsLibraryToolsMenuOpen(false);
        setIsDetailMoreMenuOpen(false);
        setIsDetailExportMenuOpen(false);
      }

      // Alt+F: Toggle Clean Workspace Focus Mode
      if (!isInput && e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleCleanFocusMode();
        return;
      }

      // Bulk Actions Shortcut: Ctrl+Delete or Cmd+Delete when multiple items selected
      if (!isInput && selectedIdsRef.current.length > 0) {
        if ((e.metaKey || e.ctrlKey) && (e.key === 'Delete' || e.key === 'Backspace')) {
          e.preventDefault();
          handleBulkDelete();
          return;
        }
      }

      // Global Quick Copy Shortcut: Copies selected prompt directly to clipboard without entering reading mode
      if (customShortcutsRef.current.copy && matchesShortcut(e, customShortcutsRef.current.copy)) {
        const hasTextSelection = typeof window !== 'undefined' && window.getSelection && window.getSelection()?.toString().length > 0;
        if (isInput && hasTextSelection) {
          // Allow standard copy when text is actively selected inside an input/textarea
        } else {
          const targetPrompt = selectedPromptRef.current || prompts.find(p => p.id === selectedPromptId);
          if (targetPrompt) {
            e.preventDefault();
            handleCopy(targetPrompt.content, targetPrompt.id);
            showToast(
              appLanguage === 'en' 
                ? `Prompt "${targetPrompt.title}" copied! 📋 (No reading mode needed)` 
                : `תוכן הפרומפט "${targetPrompt.title}" הועתק ללוח! 📋 (ללא צורך במצב קריאה)`, 
              "success"
            );
            return;
          } else {
            e.preventDefault();
            showToast(
              appLanguage === 'en' 
                ? "Select a prompt from the list to copy" 
                : "בחר פרומפט מהרשימה להעתקה מהירה", 
              "info"
            );
            return;
          }
        }
      }
      
      // Share: Custom shortcut or Ctrl+Shift+S fallback
      if ((customShortcutsRef.current.share && matchesShortcut(e, customShortcutsRef.current.share)) || ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 's' || e.key === 'S'))) {
        e.preventDefault();
        if (selectedPromptRef.current) {
          setShareTargetPrompt(selectedPromptRef.current);
          setIsShareModalOpen(true);
        } else {
          showToast(appLanguage === 'en' ? "Select a prompt to share" : "בחר פרומפט לשיתוף", "info");
        }
        return;
      }

      // Save: Custom shortcut or Ctrl+S / Cmd+S fallback
      if ((customShortcutsRef.current.save && matchesShortcut(e, customShortcutsRef.current.save)) || ((e.metaKey || e.ctrlKey) && !e.shiftKey && (e.key === 's' || e.key === 'S'))) {
        e.preventDefault();
        if (isEditingRef.current && editingPromptRef.current) {
          handleSave(editingPromptRef.current);
          showToast(appLanguage === 'en' ? "Prompt saved! (Ctrl+S)" : "הפרומפט נשמר בענן בהצלחה! (Ctrl+S)", "success");
        } else if (selectedPromptRef.current) {
          handleSave(selectedPromptRef.current);
          showToast(appLanguage === 'en' ? "Prompt saved & synced! (Ctrl+S)" : "הפרומפט סונכרן ונשמר! (Ctrl+S)", "success");
        } else {
          handleManualSync();
        }
        return;
      }

      // QR: Custom shortcut or Ctrl+Q fallback
      if ((customShortcutsRef.current.qr && matchesShortcut(e, customShortcutsRef.current.qr)) || ((e.metaKey || e.ctrlKey) && (e.key === 'q' || e.key === 'Q'))) {
        e.preventDefault();
        if (selectedPromptRef.current) {
          setQrTargetPrompt(selectedPromptRef.current);
          setIsQrModalOpen(true);
        } else {
          showToast(appLanguage === 'en' ? "Select a prompt to generate QR code" : "בחר פרומפט ליצירת קוד QR", "info");
        }
        return;
      }

      // Template: Custom shortcut or Alt+T fallback
      if (!isInput && ((customShortcutsRef.current.template && matchesShortcut(e, customShortcutsRef.current.template)) || (e.altKey && (e.key === 't' || e.key === 'T')))) {
        e.preventDefault();
        if (selectedPromptRef.current) {
          setTemplateTargetPrompt(selectedPromptRef.current);
          setIsTemplateModalOpen(true);
        } else {
          showToast(appLanguage === 'en' ? "Select a prompt to fill template" : "בחר פרומפט למילוי שדות תבנית", "info");
        }
        return;
      }

      // Run / Sandbox: Custom shortcut or Ctrl+Enter fallback
      if ((customShortcutsRef.current.run && matchesShortcut(e, customShortcutsRef.current.run)) || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
        e.preventDefault();
        if (isEditingRef.current && editingPromptRef.current) {
          const currentP = editingPromptRef.current;
          handleSave(currentP);
          showToast(appLanguage === 'en' ? "Sent to Sandbox! (Ctrl+Enter)" : "הפרומפט נשמר ונשלח ל-Sandbox! (Ctrl+Enter)", "info");
          setTimeout(() => {
            const startBtn = document.getElementById('start-test-btn');
            if (startBtn) {
              startBtn.click();
            } else {
              const chatInput = document.getElementById('sandbox-chat-input');
              chatInput?.focus();
            }
          }, 350);
        } else if (selectedPromptRef.current) {
          const startBtn = document.getElementById('start-test-btn');
          const sendBtn = document.getElementById('sandbox-send-btn');
          if (startBtn) {
            startBtn.click();
            showToast(appLanguage === 'en' ? "Running test in Sandbox... (Ctrl+Enter)" : "מריץ בדיקה ב-Sandbox... (Ctrl+Enter)", "info");
          } else if (sendBtn) {
            sendBtn.click();
          } else {
            const chatInput = document.getElementById('sandbox-chat-input');
            chatInput?.focus();
            showToast(appLanguage === 'en' ? "Sandbox active (Ctrl+Enter)" : "הפרומפט טעון ב-Sandbox (Ctrl+Enter)", "info");
          }
        } else {
          // If no prompt is currently selected, switch to library and select the first prompt if available
          if (currentViewRef.current !== 'library') {
            setCurrentView('library');
          }
          const allPrompts = usePromptStore.getState().prompts;
          if (allPrompts.length > 0) {
            setSelectedPromptId(allPrompts[0].id);
            showToast(appLanguage === 'en' ? "Selected first prompt for Sandbox (Ctrl+Enter)" : "נבחר הפרומפט הראשון לבדיקה ב-Sandbox (Ctrl+Enter)", "info");
            setTimeout(() => {
              const startBtn = document.getElementById('start-test-btn');
              startBtn?.click();
            }, 300);
          } else {
            showToast(appLanguage === 'en' ? "Create a prompt first to test in Sandbox" : "צור פרומפט תחילה כדי לבדוק אותו ב-Sandbox", "info");
          }
        }
        return;
      }

      // Search: Custom shortcut or Ctrl+F / Shift+Space fallback
      if ((customShortcutsRef.current.search && matchesShortcut(e, customShortcutsRef.current.search)) || ((e.metaKey || e.ctrlKey) && (e.key === 'f' || e.key === 'F')) || (e.shiftKey && (e.code === 'Space' || e.key === ' '))) {
        e.preventDefault();
        if (isReadingModeRef.current) {
          setIsReadingMode(false);
        }
        if (currentViewRef.current !== 'library') {
          setCurrentView('library');
        }
        setTimeout(() => {
          searchRef.current?.focus();
          searchRef.current?.select();
          setIsSearchFocused(true);
        }, 50);
        return;
      }
      
      // Command Palette: Custom shortcut or Ctrl+K fallback
      if ((customShortcutsRef.current.palette && matchesShortcut(e, customShortcutsRef.current.palette)) || ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K'))) {
        e.preventDefault();
        setIsPaletteOpen(prev => !prev);
        return;
      }
      
      // New Prompt: Custom shortcut or Ctrl+N fallback
      if (!isInput && ((customShortcutsRef.current.new && matchesShortcut(e, customShortcutsRef.current.new)) || ((e.metaKey || e.ctrlKey) && (e.key === 'n' || e.key === 'N')))) {
        e.preventDefault();
        setEditingPrompt({});
        setIsEditing(true);
        setSelectedPromptId(null);
        return;
      }
      
      // Shift+?: Help / Interactive Shortcuts Overlay HUD
      if ((e.key === '?' || (e.shiftKey && (e.key === '/' || e.code === 'Slash'))) && !isInput) {
        e.preventDefault();
        setIsShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [handleSave]);

  const handleShortcutAction = (actionKey: string) => {
    switch (actionKey) {
      case 'copy':
        if (selectedPromptRef.current) {
          handleCopy(selectedPromptRef.current.content, selectedPromptRef.current.id);
          showToast(appLanguage === 'en' ? "Prompt copied to clipboard!" : "תוכן הפרומפט הועתק בהצלחה ללוח!", "success");
        } else {
          showToast(appLanguage === 'en' ? "Select a prompt to copy" : "בחר פרומפט תחילה להעתקה", "info");
        }
        break;
      case 'save':
        if (isEditingRef.current && editingPromptRef.current) {
          handleSave(editingPromptRef.current);
          showToast(appLanguage === 'en' ? "Prompt saved! (Ctrl+S)" : "הפרומפט נשמר בענן בהצלחה! (Ctrl+S)", "success");
        } else if (selectedPromptRef.current) {
          handleSave(selectedPromptRef.current);
          showToast(appLanguage === 'en' ? "Prompt saved & synced! (Ctrl+S)" : "הפרומפט סונכרן ונשמר! (Ctrl+S)", "success");
        } else {
          handleManualSync();
        }
        break;
      case 'sandbox':
        if (selectedPromptRef.current || (isEditingRef.current && editingPromptRef.current)) {
          const startBtn = document.getElementById('start-test-btn');
          const sendBtn = document.getElementById('sandbox-send-btn');
          if (startBtn) startBtn.click();
          else if (sendBtn) sendBtn.click();
          else {
            const chatInput = document.getElementById('sandbox-chat-input');
            chatInput?.focus();
          }
        } else {
          if (currentView !== 'library') setCurrentView('library');
          const all = usePromptStore.getState().prompts;
          if (all.length > 0) setSelectedPromptId(all[0].id);
        }
        break;
      case 'new':
        handleOpenNewEditor();
        break;
      case 'palette':
        setIsPaletteOpen(true);
        break;
      case 'coach': {
        const target = selectedPromptRef.current || usePromptStore.getState().prompts[0];
        if (target) {
          setCoachTarget({
            id: target.id,
            title: target.title,
            content: target.content,
            platform: target.platform,
          });
        } else {
          showToast(appLanguage === 'en' ? 'Create a prompt first to launch AI Coach' : 'צור פרומפט ראשון כדי להפעיל את מאמן ה-AI', 'info');
        }
        break;
      }
      case 'workflows':
        setCurrentView('workflows');
        break;
      case 'packs':
        setCommunityInitialTab('packs');
        setCurrentView('community');
        break;
      case 'search':
        if (isReadingModeRef.current) setIsReadingMode(false);
        if (currentView !== 'library') setCurrentView('library');
        setTimeout(() => {
          searchRef.current?.focus();
          searchRef.current?.select();
          setIsSearchFocused(true);
        }, 50);
        break;
      case 'esc':
        setIsReadingMode(false);
        break;
      case 'help':
        setIsShortcutsOpen(true);
        break;
      case 'qr':
        if (selectedPromptRef.current) {
          setQrTargetPrompt(selectedPromptRef.current);
          setIsQrModalOpen(true);
        } else {
          showToast(appLanguage === 'en' ? "Select a prompt first to generate QR" : "בחר פרומפט תחילה ליצירת קוד QR", "info");
        }
        break;
      case 'share':
        if (selectedPromptRef.current) {
          setShareTargetPrompt(selectedPromptRef.current);
          setIsShareModalOpen(true);
        } else {
          showToast(appLanguage === 'en' ? "Select a prompt first to share" : "בחר פרומפט תחילה לשיתוף", "info");
        }
        break;
      case 'template':
        if (selectedPromptRef.current) {
          setTemplateTargetPrompt(selectedPromptRef.current);
          setIsTemplateModalOpen(true);
        } else {
          showToast(appLanguage === 'en' ? "Select a prompt first to fill template" : "בחר פרומפט תחילה למילוי שדות תבנית", "info");
        }
        break;
    }
  };

    
  const handleDragStart = (e: React.DragEvent, promptId: string) => {
    e.dataTransfer.setData('text/plain', promptId);
    e.dataTransfer.effectAllowed = 'move';
  };

  
  const handlePromptDragOver = (e: React.DragEvent, targetPromptId: string) => {
    e.preventDefault();
    if (dragOverPromptId !== targetPromptId) {
      setDragOverPromptId(targetPromptId);
    }
  };

  const handlePromptDrop = async (e: React.DragEvent, targetPromptId: string) => {
    e.preventDefault();
    e.stopPropagation(); // prevent folder drop
    setDragOverPromptId(null);
    const draggedPromptId = e.dataTransfer.getData('text/plain');
    if (!draggedPromptId || draggedPromptId === targetPromptId) return;

    if (sortOrder !== 'custom') {
      setSortOrder('custom');
    }

    const list = [...filteredPrompts];
    const draggedIdx = list.findIndex(p => p.id === draggedPromptId);
    const targetIdx = list.findIndex(p => p.id === targetPromptId);
    
    if (draggedIdx === -1 || targetIdx === -1) return;

    const draggedPrompt = list[draggedIdx];
    list.splice(draggedIdx, 1);
    list.splice(targetIdx, 0, draggedPrompt);
    
    const updates = list.map((p, index) => ({
      ...p,
      sortIndex: index
    }));
    
    setPrompts(prev => {
      const next = prev.map(p => {
        const updated = updates.find(u => u.id === p.id);
        return updated ? updated : p;
      });
      localStorage.setItem("promptvault_prompts", JSON.stringify(next));
      return next;
    });

    if (auth.currentUser) {
      for (const p of updates) {
        executeOrQueueMutation({
          userId: auth.currentUser.uid,
          entityType: 'prompt',
          entityId: p.id,
          operation: 'patch',
          payload: { sortIndex: p.sortIndex },
        }).catch(console.error);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverFolderId !== folderId) {
      setDragOverFolderId(folderId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverFolderId(null);
  };

  const handleDropToFolder = async (e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    setDragOverFolderId(null);
    const promptId = e.dataTransfer.getData('text/plain');
    if (!promptId || folderId === 'all' || folderId === 'favorites') return;
    
    const prompt = prompts.find(p => p.id === promptId);
    if (prompt && prompt.folder !== folderId) {
      const updated = sanitizePromptForFirestore({ ...prompt, folder: folderId, updatedAt: new Date().toISOString() });
      const newPrompts = prompts.map(p => p.id === promptId ? updated : p);
      setPrompts(newPrompts);
      localStorage.setItem("promptvault_prompts", JSON.stringify(newPrompts));
      if (user) {
        const promptPath = `users/${user.uid}/prompts/${promptId}`;
        try {
          const res = await executeOrQueueMutation({
            userId: user.uid,
            entityType: 'prompt',
            entityId: promptId,
            operation: 'upsert',
            payload: updated,
          });
          showToast(
            res.queued
              ? (appLanguage === 'en' ? 'Moved locally — queued for cloud sync' : 'הועבר לתיקייה מקומית — יסונכרן בחזרת הרשת')
              : (appLanguage === 'en' ? 'Moved and synced successfully' : 'הועבר וסונכרן בהצלחה'),
            res.queued ? 'info' : 'success'
          );
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, promptPath);
        }
      }
    }
  };

  const handleDuplicate = async (prompt: Prompt) => {
    const newPrompt: Prompt = sanitizePromptForFirestore({
      ...prompt,
      id: (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36)),
      title: `${prompt.title} (העתק)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [{ content: prompt.content, updatedAt: new Date().toISOString() }],
      useCount: 0,
      favorite: false
    });
    
    const updated = [newPrompt, ...prompts];
    setPrompts(updated);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updated));
    if (user) {
      const promptPath = `users/${user.uid}/prompts/${newPrompt.id}`;
      try {
        await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: newPrompt.id,
          operation: 'upsert',
          payload: newPrompt,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, promptPath);
      }
    }
    
    setPulsingPromptId(newPrompt.id);
    setTimeout(() => setPulsingPromptId(null), 1500);
  };
  
  const handleDelete = async (id: string) => {
    const updated = prompts.filter(p => p.id !== id);
    setPrompts(updated);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updated));
    if (selectedPromptId === id) setSelectedPromptId(null);

    if (user) {
      const promptPath = `users/${user.uid}/prompts/${id}`;
      setSyncStatus(navigator.onLine ? "syncing" : "offline");
      try {
        const res = await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: id,
          operation: 'delete',
        });
        if (res.queued) {
          setSyncStatus("offline");
          showToast(
            appLanguage === 'en' ? 'Deleted offline — queued for Firebase sync' : 'נמחק מקומית — המחיקה תסונכרן בחזרת הרשת',
            'info'
          );
        } else {
          setSyncStatus("saved");
          setTimeout(() => setSyncStatus("idle"), 2000);
        }
      } catch (error) {
        setSyncStatus("idle");
        handleFirestoreError(error, OperationType.DELETE, promptPath);
      }
    }
  };

  
  
  const handleCreateFolder = async (name: string, color?: string, stayOnCurrentView?: boolean) => {
    const newFolder: Folder = {
      id: "folder_" + (crypto.randomUUID ? (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36)) : Math.random().toString(36).substring(2)),
      name: String(name || '').trim().slice(0, 100),
      color: color || '#4f46e5',
    };
    const updated = [...folders, newFolder];
    setFolders(updated);
    localStorage.setItem("promptvault_folders", JSON.stringify(updated));
    if (user) {
      const folderPath = `users/${user.uid}/folders/${newFolder.id}`;
      try {
        await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'folder',
          entityId: newFolder.id,
          operation: 'upsert',
          payload: {
            ...newFolder,
            createdAt: new Date().toISOString(),
          },
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, folderPath);
      }
    }
    if (!stayOnCurrentView) {
      setSelectedFolder(newFolder.id);
      setCurrentView("library");
    }
  };

  const handleUpdateFolderColor = async (folderId: string, color: string) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const updatedFolder: Folder = { ...target, color };
    const updated = folders.map((f) => (f.id === folderId ? updatedFolder : f));
    setFolders(updated);
    localStorage.setItem("promptvault_folders", JSON.stringify(updated));

    if (user) {
      const folderPath = `users/${user.uid}/folders/${folderId}`;
      try {
        await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'folder',
          entityId: folderId,
          operation: 'patch',
          payload: updatedFolder,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, folderPath);
      }
    }

    showToast(
      appLanguage === 'en'
        ? `Updated color for "${target.name}"`
        : `צבע התיקייה "${target.name}" עודכן`,
      'success'
    );
  };

  
  const handleSnooze = (minutes: number) => {
    if (duePrompt) {
      const newDue = new Date();
      newDue.setMinutes(newDue.getMinutes() + minutes);
      handleSave({...duePrompt, dueDate: newDue.toISOString()});
      setDuePrompt(null);
    }
  };


  const handleBulkAutoTagUntagged = async () => {
    const untagged = prompts.filter(p => !p.tags || p.tags.length === 0);
    if (untagged.length === 0) {
      showToast(appLanguage === 'en' ? "All prompts are already tagged!" : "כל הפרומפטים כבר מתויגים!", "success");
      return;
    }
    
    showToast(appLanguage === 'en' ? "Starting AI auto-tagging..." : "מתחיל תיוג אוטומטי בעזרת AI...", "info");
    
    let taggedCount = 0;
    const updatedPrompts = [...prompts];
    for (const p of untagged) {
      try {
        const key = localStorage.getItem("promptvault_gemini_key") || "";
        const res = await apiFetch('/api/gemini/classify', {
          method: 'POST',
          headers: { 
             "Content-Type": "application/json",
             ...(key ? { "x-gemini-api-key": key } : {})
          },
          body: JSON.stringify({ content: p.content })
        });
        const data = await res.json();
        if (data.tags && data.tags.length > 0) {
          const now = new Date().toISOString();
          if (user) {
            await executeOrQueueMutation({
              userId: user.uid,
              entityType: 'prompt',
              entityId: p.id,
              operation: 'patch',
              payload: { tags: data.tags, updatedAt: now },
            });
          }
          const idx = updatedPrompts.findIndex(item => item.id === p.id);
          if (idx !== -1) {
            updatedPrompts[idx] = { ...updatedPrompts[idx], tags: data.tags, updatedAt: now };
          }
          taggedCount++;
        }
      } catch (err) {
        console.error("Failed to auto-tag", p.id, err);
      }
    }

    setPrompts(updatedPrompts);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedPrompts));
    showToast(appLanguage === 'en' ? `Auto-tagging completed! (${taggedCount} tagged)` : `תיוג אוטומטי הושלם! (${taggedCount} תוייגו)`, "success");
  };

  const handleBulkTag = async (tagsToAdd: string[], tagsToRemove: string[]) => {
    const now = new Date().toISOString();
    const idsToMove = moveTargetId ? [moveTargetId] : selectedIds;
    const updated = prompts.map(p => {
      if (!idsToMove.includes(p.id)) return p;
      let newTags = [...(p.tags || [])];
      for (const t of tagsToAdd) if (!newTags.includes(t)) newTags.push(t);
      newTags = newTags.filter(t => !tagsToRemove.includes(t));
      return { ...p, tags: newTags, updatedAt: now };
    });
    setPrompts(updated);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updated));

    if (user) {
      for (const id of idsToMove) {
        const p = updated.find(pr => pr.id === id);
        if (p) {
          await executeOrQueueMutation({
            userId: user.uid,
            entityType: 'prompt',
            entityId: id,
            operation: 'patch',
            payload: { tags: p.tags, updatedAt: now },
          });
        }
      }
    }
    const idsCount = moveTargetId ? 1 : selectedIds.length;
    setSelectedIds([]);
    if (idsCount > 0 && (tagsToAdd.length > 0 || tagsToRemove.length > 0)) {
      const parts: string[] = [];
      if (tagsToAdd.length > 0) parts.push(`נוספו ${tagsToAdd.length} תגיות`);
      if (tagsToRemove.length > 0) parts.push(`הוסרו ${tagsToRemove.length} תגיות`);
      showToast(`${parts.join(' ו')} ב-${idsCount} פרומפטים`, "success");
    }
  };


  const [isRefining, setIsRefining] = useState(false);
  const [isAutoTagging, setIsAutoTagging] = useState(false);


  const handlePasteAndParse = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return;

      // Extract variables in format {{var}} or [var]
      const varRegex = /\{\{([^}]+)\}\}/g;
      const bracketRegex = /\[([^\]]+)\]/g;
      
      let match;
      const detectedTags = new Set<string>();
      
      while ((match = varRegex.exec(text)) !== null) {
        if (match[1] && match[1].length > 1 && match[1].length < 20) {
          detectedTags.add(match[1].toLowerCase().replace(/[^a-zא-ת0-9\-]/g, ''));
        }
      }
      while ((match = bracketRegex.exec(text)) !== null) {
        if (match[1] && match[1].length > 1 && match[1].length < 20) {
          detectedTags.add(match[1].toLowerCase().replace(/[^a-zא-ת0-9\-]/g, ''));
        }
      }

      setEditingPrompt(prev => {
        if (!prev) return prev;
        const currentTags = prev.tags || [];
        const newTags = [...new Set([...currentTags, ...detectedTags])].filter(Boolean);
        return {
          ...prev,
          content: (prev.content ? prev.content + '\n\n' : '') + text,
          tags: newTags
        };
      });
      showToast("הטקסט הודבק ופוענח", "success");
    } catch (e) {
      showToast("שגיאה בגישה ללוח הגזירים", "error");
    }
  };

  const handleRefinePrompt = async () => {
    if (!editingPrompt || !editingPrompt.content) return;
    setIsRefining(true);
    try {
      const response = await apiFetch('/api/gemini/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promptText: editingPrompt.content,
          mode: 'enhance',
          language: editingPrompt.language || 'he'
        })
      });
      const data = await response.json();
      if (data.text) {
        setEditingPrompt(prev => prev ? {...prev, content: data.text} : prev);
        showToast('הפרומפט שודרג בהצלחה ע"י AI', 'success');
      }
    } catch (err) {
      console.error(err);
      showToast('שגיאה בשדרוג הפרומפט', 'error');
    }
    setIsRefining(false);
  };

  const handleAutoTag = async () => {
    if (!editingPrompt || !editingPrompt.content) return;
    setIsAutoTagging(true);
    try {
      const response = await apiFetch('/api/gemini/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: editingPrompt.content
        })
      });
      const data = await response.json();
      if (data.tags || data.platform || data.title) {
        setEditingPrompt(prev => prev ? {
          ...prev, 
          tags: Array.from(new Set([...(prev.tags || []), ...(data.tags || [])])),
          platform: prev.platform === 'General' && data.platform ? data.platform : prev.platform,
          title: prev.title === 'פרומפט חדש' && data.title ? data.title : prev.title
        } : prev);
        showToast('תגיות הוספו בהצלחה ע"י AI', 'success');
      }
    } catch (err) {
      console.error(err);
      showToast('שגיאה בסיווג הפרומפט', 'error');
    }
    setIsAutoTagging(false);
  };

  const handleSmartAssign = () => {
    if (!editingPrompt) return;
    const text = (editingPrompt.content || '') + ' ' + (editingPrompt.tags?.join(' ') || '') + ' ' + (editingPrompt.title || '');
    const lower = text.toLowerCase();
    let bestFolder = editingPrompt.folder;
    for (const f of folders) {
      if (f.name && lower.includes(f.name.toLowerCase())) {
        bestFolder = f.id;
        break;
      }
    }
    setEditingPrompt({...editingPrompt, folder: bestFolder});
  };

  
  const handlePublishToCommunity = async (prompt: Prompt) => {
    if (!user) {
      showToast(appLanguage === 'en' ? "Please sign in to publish to community" : "יש להתחבר כדי לפרסם בקהילה", "error");
      return;
    }
    try {
      const publicPrompt = {
        ...prompt,
        type: prompt.type || 'text',
        authorId: user.uid,
        authorName: user.displayName || 'משתמש אנונימי',
        ...(user.photoURL ? { authorPhoto: user.photoURL } : {}),
        likes: [user.uid],
        ratings: {},
        ratingsCount: 0,
        averageRating: 0,
        commentsCount: 0,
        trendingScore: 100
      };
      await setDoc(doc(db, "public_prompts", prompt.id), publicPrompt);
      updatePromptField(prompt.id, { isPublic: true });
      const scoreRes = recordScoreAction('publish_prompt');
      if (scoreRes.unlockedAchievements.length > 0) {
        showToast(`פורסם לקהילה! נפתח הישג: ${scoreRes.unlockedAchievements.map(a => a.title).join(', ')} 🏆`, "success");
      } else {
        showToast(appLanguage === 'en' ? "Prompt published to community successfully! (+50 pts)" : "הפרומפט פורסם לקהילה בהצלחה! (+50 נק')", "success");
      }
    } catch (e) {
      console.error('Publish to community failed:', e);
      showToast(appLanguage === 'en' ? "Failed to publish to community" : "שגיאה בפרסום לקהילה", "error");
    }
  };

  const handleCopyList = () => {
    const selected = prompts.filter(p => selectedIds.includes(p.id));
    const markdown = selected.map(p => `# ${p.title}\n${p.content}`).join('\n\n');
    navigator.clipboard.writeText(markdown);
    showToast("הועתק כרשימה!", "success");
    setSelectedIds([]);
  };

  const handleBulkMove = async (folderId: string) => {
    const now = new Date().toISOString();
    const targetIds = [...selectedIds];
    const updated = prompts.map(p =>
      targetIds.includes(p.id) ? { ...p, folder: folderId, updatedAt: now } : p
    );
    setPrompts(updated);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updated));

    if (user) {
      for (const id of targetIds) {
        await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: id,
          operation: 'patch',
          payload: { folder: folderId, updatedAt: now },
        });
      }
    }
    setSelectedIds([]);
  };



  const handleBulkRename = async (pattern: string, startNumber: number) => {
    let currentNumber = startNumber;
    const now = new Date().toISOString();
    const targetIds = [...selectedIds];
    const renameMap = new Map<string, string>();
    for (const id of targetIds) {
      renameMap.set(id, pattern.replace('{n}', currentNumber.toString()));
      currentNumber++;
    }

    const updatedPrompts = prompts.map(p =>
      renameMap.has(p.id) ? { ...p, title: renameMap.get(p.id)!, updatedAt: now } : p
    );
    setPrompts(updatedPrompts);
    localStorage.setItem('promptvault_prompts', JSON.stringify(updatedPrompts));

    if (user) {
      for (const [id, newTitle] of renameMap.entries()) {
        await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: id,
          operation: 'patch',
          payload: { title: newTitle, updatedAt: now },
        });
      }
    }
    showToast("השמות שונו בהצלחה", "success");
    setSelectedIds([]);
  };

  const handleBulkTagRename = async (oldTag: string, newTag: string) => {
    const oldClean = oldTag.trim().replace(/^#+/, '');
    const result = await usePromptStore.getState().renameTagAcrossPrompts(oldClean, newTag);
    const updatedStorePrompts = usePromptStore.getState().prompts;
    setPrompts(updatedStorePrompts);

    const oldLower = oldClean.toLowerCase();
    if (tagFilter !== 'all' && tagFilter.trim().toLowerCase() === oldLower) {
      setTagFilter(result.finalTag);
    }
    setSelectedTags(prev =>
      Array.from(
        new Set(
          prev.map(t => (t.trim().toLowerCase() === oldLower ? result.finalTag : t))
        )
      )
    );
    if (isEditing && editingPrompt?.tags?.some(t => t.trim().toLowerCase() === oldLower)) {
      const seen = new Set<string>();
      const nextEditingTags: string[] = [];
      for (const raw of editingPrompt.tags) {
        const candidate = raw.trim().toLowerCase() === oldLower ? result.finalTag : raw.trim();
        const key = candidate.toLowerCase();
        if (candidate && !seen.has(key)) {
          seen.add(key);
          nextEditingTags.push(candidate);
        }
      }
      setEditingPrompt(prev => ({ ...prev, tags: nextEditingTags }));
    }

    if (result.updatedPromptCount > 0) {
      showToast(
        result.merged
          ? `התגית #${oldClean} אוחדה אל #${result.finalTag} ב-${result.updatedPromptCount} פרומפטים`
          : `התגית #${oldClean} שונתה ל-#${result.finalTag} ב-${result.updatedPromptCount} פרומפטים`,
        "success"
      );
    } else {
      showToast("לא נמצאו פרומפטים לעדכון עבור התגית שנבחרה", "info");
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    
    // We will simulate soft delete first
    const idsToDelete = [...selectedIds];
    const itemsToDelete = prompts.filter(p => idsToDelete.includes(p.id));
    
    // Remove from UI immediately
    setPrompts(prev => prev.filter(p => !idsToDelete.includes(p.id)));
    setSelectedIds([]);
    if (selectedPromptId && idsToDelete.includes(selectedPromptId)) setSelectedPromptId(null);
    
    // Set a toast with Undo action
    let timeoutId: any;
    
    const executeDelete = async () => {
      let stored: any[] = [];
      try {
        stored = JSON.parse(localStorage.getItem("promptvault_prompts") || "[]");
      } catch {
        stored = [];
      }
      const updated = stored.filter((p: any) => !idsToDelete.includes(p.id));
      localStorage.setItem("promptvault_prompts", JSON.stringify(updated));

      if (user) {
        for (const id of idsToDelete) {
          await executeOrQueueMutation({
            userId: user.uid,
            entityType: 'prompt',
            entityId: id,
            operation: 'delete',
          });
        }
      }
    };
    
    timeoutId = setTimeout(executeDelete, 5000);
    
    setToast({
      message: `${idsToDelete.length} פריטים הועברו לאשפה`,
      type: 'success',
      action: {
        label: 'בטל פעולה',
        onClick: () => {
          clearTimeout(timeoutId);
          // Restore items
          setPrompts(prev => [...prev, ...itemsToDelete]);
          showToast('פעולת המחיקה בוטלה', 'info');
        }
      }
    });
  };




  const handleExportPDF = (prompt: Prompt) => {
    const element = document.createElement('div');
    element.innerHTML = `
      <div style="font-family: system-ui, sans-serif; direction: rtl; padding: 40px; color: #111;">
        <h1 style="font-size: 24px; font-weight: bold; margin-bottom: 8px;">${prompt.title}</h1>
        <div style="font-size: 14px; color: #666; margin-bottom: 24px;">תאריך: ${new Date().toLocaleDateString('he-IL')}</div>
        ${prompt.tags ? `<div style="margin-bottom: 24px;">${prompt.tags.map(t => `<span style="background: #f1f5f9; padding: 4px 8px; border-radius: 4px; font-size: 12px; margin-left: 8px;">${t}</span>`).join('')}</div>` : ''}
        <pre style="background: #f8fafc; padding: 20px; border-radius: 8px; font-family: monospace; font-size: 14px; white-space: pre-wrap; line-height: 1.6; border: 1px solid #e2e8f0;">${prompt.content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
        ${prompt.exampleOutput ? `
          <h3 style="font-size: 16px; margin-top: 32px; font-weight: bold;">פלט לדוגמה:</h3>
          <pre style="background: #f8fafc; padding: 20px; border-radius: 8px; font-family: monospace; font-size: 14px; white-space: pre-wrap; line-height: 1.6; border: 1px solid #e2e8f0;">${prompt.exampleOutput.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
        ` : ''}
      </div>
    `;
    
    html2pdf().from(element).set({
      margin: 10,
      filename: `${prompt.title || 'prompt'}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    }).save();
    showToast('ה-PDF בתהליך יצירה', 'info');
  };

  
  const handleExportCSV = () => {
    // Neatly formatted CSV export with dedicated columns for Title, Content, Tags, Created Date, and metadata
    const headers = [
      "כותרת (Title)",
      "תוכן הפרומפט (Content)",
      "תגיות (Tags)",
      "תאריך יצירה (Creation Date)",
      "פלטפורמה (Platform)",
      "תיקייה (Folder)",
      "נושא (Topic)",
      "מונה שימושים (Usage Count)",
      "מועדף (Favorite)",
      "מזהה ייחודי (ID)"
    ];
    
    // RFC 4180 compliant CSV escaping
    const escapeCSV = (val: any) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const formatDateForCSV = (dateVal?: any) => {
      if (!dateVal) return '';
      try {
        const d = new Date(dateVal);
        if (isNaN(d.getTime())) return String(dateVal);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      } catch {
        return String(dateVal);
      }
    };
    
    const rows = prompts.map(p => {
      const folderName = folders.find(f => f.id === p.folder)?.name || (p.folder === 'all' ? 'כללי' : p.folder || '');
      const tagsString = Array.isArray(p.tags) ? p.tags.join('; ') : '';
      const formattedDate = formatDateForCSV(p.createdAt);

      return [
        escapeCSV(p.title || 'ללא כותרת'),
        escapeCSV(p.content || ''),
        escapeCSV(tagsString),
        escapeCSV(formattedDate),
        escapeCSV(p.platform || 'General'),
        escapeCSV(folderName),
        escapeCSV(p.topic || ''),
        escapeCSV(p.useCount || 0),
        escapeCSV(p.favorite ? 'כן' : 'לא'),
        escapeCSV(p.id)
      ].join(',');
    });
    
    // Add UTF-8 BOM so Excel and spreadsheet applications display Hebrew characters seamlessly
    const bom = "\uFEFF";
    const csvContent = bom + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `promptvault_export_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(
      appLanguage === 'en' 
        ? `Exported ${prompts.length} prompts to CSV successfully! 📊` 
        : `כל ${prompts.length} הפרומפטים יוצאו בהצלחה לקובץ CSV מסודר! 📊`, 
      'success'
    );
  };

  
  const handleExportMarkdown = () => {
    let md = "# Prompt Vault Backup\n\n";
    // Group prompts by folder
    const grouped = prompts.reduce((acc, p) => {
      const folderName = folders.find(f => f.id === p.folder)?.name || "ללא תיקייה";
      if (!acc[folderName]) acc[folderName] = [];
      acc[folderName].push(p);
      return acc;
    }, {} as Record<string, typeof prompts>);

    for (const [folder, pList] of Object.entries(grouped as Record<string, typeof prompts>)) {
      md += `## 📁 ${folder}\n\n`;
      for (const p of pList) {
        md += `### ${p.title}\n\n`;
        if (p.tags && p.tags.length > 0) md += `**תגיות:** ${p.tags.join(', ')}\n\n`;
        md += `**פלטפורמה:** ${p.platform}\n\n`;
        md += "```text\n" + (p.content || "") + "\n```\n\n";
      }
    }

    const dataStr = "data:text/markdown;charset=utf-8," + encodeURIComponent(md);
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `promptvault_backup_${new Date().toISOString().split('T')[0]}.md`;
    a.click();
    showToast('יוצא בהצלחה כ-Markdown', 'success');
  };

  const handleExportAll = () => {
    const backupData = {
      version: 2,
      app: 'PandaPrompt',
      exportedAt: new Date().toISOString(),
      stats: {
        totalPrompts: prompts.length,
        totalFolders: folders.length,
        totalTags: allTags.length,
      },
      prompts,
      folders,
      tags: allTags
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `pandaprompt_full_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    showToast(`גיבוי מלא הורד בהצלחה! (${prompts.length} פרומפטים, ${folders.length} תיקיות)`, 'success');
  };

  const handleExportEncryptedZip = async (passphrase: string) => {
    let tagColors: Record<string, string> = {};
    try {
      tagColors = JSON.parse(localStorage.getItem('promptvault_tag_colors') || '{}');
    } catch {
      tagColors = {};
    }

    const rawGoal = Number(localStorage.getItem('promptvault_daily_goal') || '5');
    const payload: FullVaultBackupPayload = {
      version: 3,
      app: 'PandaPrompt',
      exportedAt: new Date().toISOString(),
      user: {
        name: user?.displayName || 'Local User',
        email: user?.email || null,
        uid: user?.uid || null,
      },
      stats: {
        totalPrompts: prompts.length,
        totalFolders: folders.length,
        totalCategories: categories.length,
        totalTags: allTags.length,
      },
      prompts,
      folders,
      categories,
      tags: allTags,
      settings: {
        appLanguage,
        themeMode,
        colorTheme,
        dailyGoal: Number.isFinite(rawGoal) ? rawGoal : 5,
        isSmartGrouping,
        powerSaveMode: battery.powerSaveMode,
        reminderSound: getReminderSoundPreference(),
        customShortcuts,
        automationRules,
        tagColors,
      },
    };

    const { fileName } = await exportEncryptedVaultZip(payload, passphrase);
    showToast(
      appLanguage === 'en'
        ? `Encrypted ZIP exported: ${fileName}`
        : `קובץ ה-ZIP המוצפן הורד בהצלחה: ${fileName}`,
      'success'
    );
  };

  const handleRestoreEncryptedZip = async (file: File, passphrase: string) => {
    const payload = await decryptEncryptedVaultZip(file, passphrase);
    const importedPrompts = Array.isArray(payload.prompts) ? payload.prompts : [];
    const importedFolders = Array.isArray(payload.folders) ? payload.folders : [];
    const importedCategories = Array.isArray(payload.categories) ? payload.categories : [];

    // 1. Restore folders (merge by id)
    if (importedFolders.length > 0) {
      const mergedFolders = [
        ...importedFolders,
        ...folders.filter((f) => !importedFolders.some((i) => i.id === f.id)),
      ];
      setFolders(mergedFolders);
      localStorage.setItem('promptvault_folders', JSON.stringify(mergedFolders));
    }

    // 2. Restore prompts (merge by id)
    if (importedPrompts.length > 0) {
      const mergedPrompts = [
        ...importedPrompts,
        ...prompts.filter((p) => !importedPrompts.some((i) => i.id === p.id)),
      ];
      setPrompts(mergedPrompts);
      localStorage.setItem('promptvault_prompts', JSON.stringify(mergedPrompts));
    }

    // 3. Restore categories
    if (importedCategories.length > 0) {
      handleSaveCategories(importedCategories);
    }

    // 4. Restore user settings
    if (payload.settings) {
      const s = payload.settings;
      if (s.appLanguage === 'he' || s.appLanguage === 'en') setAppLanguage(s.appLanguage);
      if (s.themeMode) setThemeMode(s.themeMode);
      if (s.colorTheme) setColorTheme(s.colorTheme);
      if (typeof s.dailyGoal === 'number' && Number.isFinite(s.dailyGoal)) {
        localStorage.setItem('promptvault_daily_goal', String(s.dailyGoal));
      }
      if (typeof s.isSmartGrouping === 'boolean') setIsSmartGrouping(s.isSmartGrouping);
      if (s.reminderSound) setReminderSoundPreference(s.reminderSound);
      if (s.customShortcuts && typeof s.customShortcuts === 'object') {
        setCustomShortcuts(s.customShortcuts);
        saveCustomShortcuts(s.customShortcuts);
      }
      if (Array.isArray(s.automationRules)) {
        setAutomationRules(s.automationRules);
        localStorage.setItem('promptvault_rules', JSON.stringify(s.automationRules));
      }
      if (s.tagColors && typeof s.tagColors === 'object') {
        localStorage.setItem('promptvault_tag_colors', JSON.stringify(s.tagColors));
      }
    }

    // 5. Sync or queue restored folders & prompts to Firebase if signed in
    let queuedCount = 0;
    if (user) {
      for (const f of importedFolders) {
        const res = await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'folder',
          entityId: f.id,
          operation: 'upsert',
          payload: f,
        });
        if (res.queued) queuedCount++;
      }
      for (const p of importedPrompts) {
        const res = await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: p.id,
          operation: 'upsert',
          payload: sanitizePromptForFirestore(p),
        });
        if (res.queued) queuedCount++;
      }
    }

    showToast(
      queuedCount > 0
        ? (appLanguage === 'en'
            ? `Decrypted & restored ${importedPrompts.length} prompts, ${importedFolders.length} folders & settings (${queuedCount} queued for cloud sync)`
            : `שוחזרו ${importedPrompts.length} פרומפטים, ${importedFolders.length} תיקיות והגדרות (${queuedCount} נוספו לתור הסנכרון)`)
        : (appLanguage === 'en'
            ? `Decrypted & restored ${importedPrompts.length} prompts, ${importedFolders.length} folders & all settings!`
            : `הגיבוי המוצפן פוענח ושוחזר בהצלחה! (${importedPrompts.length} פרומפטים, ${importedFolders.length} תיקיות והגדרות)`),
      'success'
    );
  };

  const handleImportAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const raw = JSON.parse(event.target?.result as string);
        let importedPrompts: Prompt[] = [];
        let importedFolders: Folder[] = [];

        if (Array.isArray(raw)) {
          // Legacy array of prompts
          importedPrompts = raw;
        } else if (raw && Array.isArray(raw.prompts)) {
          // Complete full backup object
          importedPrompts = raw.prompts;
          if (Array.isArray(raw.folders)) {
            importedFolders = raw.folders;
          }
        } else {
          showToast('פורמט קובץ גיבוי לא תקין', 'error');
          return;
        }

        // Always update local state + localStorage immediately
        if (importedFolders.length > 0) {
          const mergedFolders = [...importedFolders, ...folders.filter(f => !importedFolders.some(i => i.id === f.id))];
          setFolders(mergedFolders);
          localStorage.setItem("promptvault_folders", JSON.stringify(mergedFolders));
        }
        const mergedPrompts = [...importedPrompts, ...prompts.filter(p => !importedPrompts.some(i => i.id === p.id))];
        setPrompts(mergedPrompts);
        localStorage.setItem("promptvault_prompts", JSON.stringify(mergedPrompts));

        if (user) {
          let queuedCount = 0;
          for (const f of importedFolders) {
            const res = await executeOrQueueMutation({
              userId: user.uid,
              entityType: 'folder',
              entityId: f.id,
              operation: 'upsert',
              payload: f,
            });
            if (res.queued) queuedCount++;
          }
          for (const p of importedPrompts) {
            const res = await executeOrQueueMutation({
              userId: user.uid,
              entityType: 'prompt',
              entityId: p.id,
              operation: 'upsert',
              payload: sanitizePromptForFirestore(p),
            });
            if (res.queued) queuedCount++;
          }
          showToast(
            queuedCount > 0
              ? `שוחזרו ${importedPrompts.length} פרומפטים ו-${importedFolders.length} תיקיות (${queuedCount} ממתינים לסנכרון)`
              : `שוחזרו ${importedPrompts.length} פרומפטים ו-${importedFolders.length} תיקיות וסונכרנו לענן!`,
            'success'
          );
        } else {
          showToast(`שוחזרו בהצלחה ${importedPrompts.length} פרומפטים ו-${importedFolders.length} תיקיות!`, 'success');
        }
      } catch (err) {
        showToast('שגיאה בקריאת קובץ הגיבוי', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleBulkExport = () => {
    const toExport = prompts.filter(p => selectedIds.includes(p.id));
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(toExport, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = "prompts_export.json";
    a.click();
    setSelectedIds([]);
  };

  
  
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursor = e.target.selectionStart;
    setEditingPrompt({...editingPrompt, content: val, language: detectLanguage(val)});
    
    // Check if we just typed '$(...' or '{{...'
    const textBeforeCursor = val.substring(0, cursor);
    const match = textBeforeCursor.match(/(?:\$\(|{{)([a-zA-Z0-9_]*)$/);
    if (match) {
      setVarSuggest({show: true, filter: match[1].toUpperCase(), cursorIndex: cursor});
    } else {
      setVarSuggest({show: false, filter: '', cursorIndex: 0});
    }
  };

  const handleVarSelect = (varName: string) => {
    if (!editingPrompt?.content) return;
    const content = editingPrompt.content;
    const textBeforeCursor = content.substring(0, varSuggest.cursorIndex);
    const isDoubleCurly = textBeforeCursor.lastIndexOf('{{') > textBeforeCursor.lastIndexOf('$(');
    const before = content.substring(0, varSuggest.cursorIndex - varSuggest.filter.length);
    const after = content.substring(varSuggest.cursorIndex);
    const closing = isDoubleCurly ? '}}' : ')';
    const newContent = before + varName + closing + after;
    setEditingPrompt({...editingPrompt, content: newContent, language: detectLanguage(newContent)});
    setVarSuggest({show: false, filter: '', cursorIndex: 0});
  };

  const handleEnhancePrompt = async () => {
    if (!editingPrompt?.content) return;
    setIsEnhancing(true);
    try {
      const res = await apiFetch("/api/gemini/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptText: editingPrompt.content })
      });
      const data = await res.json();
      if (data.text) {
        setEditingPrompt(prev => ({ ...prev, content: data.text, aiOptimized: true }));
      }
    } catch (e) {
      showToast("שגיאה בשיפור הפרומפט", "error");
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleCopy = async (content: string, id?: string, options?: { openTemplateIfPlaceholders?: boolean }) => {
    const targetPrompt = id ? prompts.find(pr => pr.id === id) : selectedPrompt;
    const copiedId = id || targetPrompt?.id;
    if (copiedId) {
      setCopiedCardId(copiedId);
      setTimeout(() => setCopiedCardId(prev => (prev === copiedId ? null : prev)), 1800);
    }
    if (id && targetPrompt) {
      handleSave({
        ...targetPrompt,
        useCount: (targetPrompt.useCount || 0) + 1,
        lastUsedAt: new Date().toISOString(),
        usageHistory: [...(targetPrompt.usageHistory || []), new Date().toISOString()]
      });
    }

    if (options?.openTemplateIfPlaceholders) {
      const placeholders = extractPlaceholders(content, targetPrompt?.customPlaceholders || []);
      if (placeholders.length > 0) {
        setTemplateTargetPrompt(targetPrompt || selectedPrompt);
        setIsTemplateModalOpen(true);
        return;
      }
    }

    const copied = await copyTextToClipboard(content);
    if (copied) {
      const promptLabel = targetPrompt?.title ? `: "${targetPrompt.title}"` : "";
      showToast(
        appLanguage === 'en'
          ? `Copied to clipboard${promptLabel}!`
          : `הועתק ללוח בהצלחה${promptLabel}!`,
        "success"
      );
    } else {
      showToast(
        appLanguage === 'en' ? "Failed to copy text to clipboard" : "לא ניתן להעתיק ללוח",
        "error"
      );
    }
  };

  const toggleFavorite = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const prompt = prompts.find(p => p.id === id);
    if (!prompt) return;

    const nextFav = !prompt.favorite;
    const now = new Date().toISOString();
    const updatedPrompt: Prompt = { ...prompt, favorite: nextFav, updatedAt: now };

    const updatedPrompts = prompts.map(p => p.id === id ? updatedPrompt : p);
    setPrompts(updatedPrompts);
    localStorage.setItem("promptvault_prompts", JSON.stringify(updatedPrompts));

    if (user) {
      try {
        await executeOrQueueMutation({
          userId: user.uid,
          entityType: 'prompt',
          entityId: id,
          operation: 'patch',
          payload: {
            favorite: nextFav,
            updatedAt: now,
          },
        });
      } catch (err) {
        console.error("Error updating favorite status in Firestore", err);
      }
    }

    showToast(
      nextFav
        ? (appLanguage === 'en' ? 'Added to favorites ⭐' : 'נוסף למועדפים ⭐')
        : (appLanguage === 'en' ? 'Removed from favorites' : 'הוסר מהמועדפים'),
      'info'
    );
  };
  
  const handleQuickArchive = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const prompt = prompts.find(p => p.id === id);
    if (prompt) handleSave({ ...prompt, folder: "archive" });
  };


  const handleQuickTest = (prompt: Prompt) => {
    setSelectedPromptId(prompt.id);
    setIsEditing(false);
  };

  return (
    <MotionConfig reducedMotion={battery.powerSaveMode ? "always" : "user"}>
      <div className={`flex flex-col md:flex-row h-[100dvh] overflow-hidden font-sans bg-[#fcfcfc] dark:bg-[#0a0a0a] text-slate-800 dark:text-slate-200 relative`}>
        <OfflineIndicator
          pendingQueueCount={pendingQueueCount}
          isSyncing={syncStatus === 'syncing'}
          onSyncNow={handleManualSync}
          language={appLanguage}
        />
        
        {/* Sidebar Mobile Overlay */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />
        )}
        
        {/* Sidebar */}
      <AppSidebar 
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
        isFullscreen={isFullscreen || isReadingMode || isCleanFocusMode}
        t={t}
        setShowImportModal={setShowImportModal}
        handleBulkAutoTagUntagged={handleBulkAutoTagUntagged}
        setIsGeneratorOpen={setIsGeneratorOpen}
        setIsBulkOrganizerOpen={setIsBulkOrganizerOpen}
        setIsMetaPromptOpen={setIsMetaPromptOpen}
        setIsRtlTestsOpen={setIsRtlTestsOpen}
        setIsShortcutsOpen={setIsShortcutsOpen}
        cycleTheme={cycleTheme}
        themeMode={themeMode}
        setEditingPrompt={setEditingPrompt}
        setIsEditing={setIsEditing}
        setSelectedPromptId={setSelectedPromptId}
        currentView={currentView}
        setCurrentView={setCurrentView}
        selectedFolder={selectedFolder}
        setSelectedFolder={setSelectedFolder}
        onUpdateFolderColor={handleUpdateFolderColor}
        setIsFilterRulesModalOpen={setIsFilterRulesModalOpen}
        folderSortOrder={folderSortOrder}
        setFolderSortOrder={setFolderSortOrder}
        setIsNewFolderModalOpen={setIsNewFolderModalOpen}
        sortedFolders={sortedFolders}
        prompts={prompts}
        isSmartGrouping={isSmartGrouping}
        setIsSmartGrouping={setIsSmartGrouping}
        handleDragOver={handleDragOver}
        handleDragLeave={handleDragLeave}
        handleDropToFolder={handleDropToFolder}
        dragOverFolderId={dragOverFolderId}
        handleExportCSV={handleExportCSV}
        handleExportMarkdown={handleExportMarkdown}
        handleExportAll={handleExportAll}
        handleExportZip={() => {
          setSettingsInitialTab('backup');
          setIsSettingsModalOpen(true);
        }}
        lastSyncTime={lastSyncTime}
        syncStatus={syncStatus as any}
        pendingQueueCount={pendingQueueCount}
        onManualSync={handleManualSync}
        setIsSettingsModalOpen={setIsSettingsModalOpen}
        appLanguage={appLanguage}
        setAppLanguage={setAppLanguage}
        user={user}
        logout={logout}
        setIsAuthModalOpen={setIsAuthModalOpen}
        showToast={showToast}
        onOpenScoreModal={() => setIsScoreModalOpen(true)}
        scorePoints={scoreData.points}
        levelTitle={scoreData.levelTitle}
        battery={battery}
        categories={categories}
        selectedCategory={selectedCategory || (categoryFilter !== 'all' ? categoryFilter : null)}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          setCategoryFilter(cat || 'all');
        }}
        onOpenManageCategories={() => setIsManageCategoriesOpen(true)}
        selectedTags={effectiveSelectedTags}
        onToggleTag={handleToggleTagFilter}
        tagMatchMode={tagMatchMode}
        onChangeTagMatchMode={setTagMatchMode}
        onClearCategoryAndTagFilters={() => {
          setSelectedCategory(null);
          setCategoryFilter('all');
          setSelectedTags([]);
          setTagFilter('all');
        }}
        sortOrder={sortOrder}
        onChangeSortOrder={setSortOrder}
        onOpenRemindersModal={() => setIsRemindersModalOpen(true)}
        remindersCount={totalRemindersCount}
        overdueRemindersCount={overdueRemindersCount}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenPlaybooks={() => setIsPlaybooksOpen(true)}
        onOpenCoach={() => {
          const target = selectedPrompt || prompts[0];
          if (target) {
            setCoachTarget({
              id: target.id,
              title: target.title,
              content: target.content,
              platform: target.platform,
            });
          } else {
            showToast(appLanguage === 'en' ? 'Create a prompt first to launch AI Coach' : 'צור פרומפט ראשון כדי להפעיל את מאמן ה-AI', 'info');
          }
        }}
        onOpenCommunityPacks={() => {
          setCommunityInitialTab('packs');
          setCurrentView('community');
        }}
        onOpenCommandPalette={() => setIsPaletteOpen(true)}
        onOpenBatchExportPdf={handleOpenBatchExport}
        pendingIntakeCount={pendingIntakeCount}
      />
  {/* Streamlined Mobile Header (Main View Only — obeys <=15% sticky height cap with BottomNav) */}
    {!isReadingMode && !selectedPromptId && !isEditing && (
      <header
        className="md:hidden flex items-center justify-between min-h-[52px] px-2 bg-white/95 dark:bg-[#101012]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 shrink-0 sticky top-0 z-30"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-700 dark:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all shrink-0"
            aria-label={appLanguage === 'en' ? 'Open menu' : 'פתח תפריט'}
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo size="xs" />
          <span className="font-extrabold tracking-tight text-[15px] text-slate-900 dark:text-white truncate">
            {currentView === 'library'
              ? 'PandaPrompt'
              : currentView === 'dashboard'
                ? (appLanguage === 'en' ? 'Dashboard' : 'דאשבורד')
                : currentView === 'community'
                  ? (appLanguage === 'en' ? 'Community' : 'קהילה')
                  : currentView === 'calendar'
                    ? (appLanguage === 'en' ? 'Calendar' : 'לוח שנה')
                    : currentView === 'insights'
                      ? (appLanguage === 'en' ? 'Insights' : 'תובנות')
                      : currentView === 'templates'
                        ? (appLanguage === 'en' ? 'Templates' : 'תבניות')
                        : currentView === 'workflows'
                          ? (appLanguage === 'en' ? 'Chain Studio' : 'סטודיו שרשראות')
                          : currentView === 'profile'
                            ? (appLanguage === 'en' ? 'Profile' : 'פרופיל')
                            : currentView === 'telegram'
                              ? (appLanguage === 'en' ? 'Telegram Bot' : 'בוט טלגרם')
                              : currentView === 'architecture'
                                ? (appLanguage === 'en' ? 'Architecture' : 'ארכיטקטורה')
                                : currentView === 'vault3d'
                                  ? '3D Vault'
                                  : 'PandaPrompt'}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsRemindersModalOpen(true)}
            className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 active:scale-95 transition-all"
            aria-label={appLanguage === 'en' ? 'Reminders' : 'תזכורות משימה'}
          >
            <Bell className="w-5 h-5" />
            {totalRemindersCount > 0 && (
              <span className="absolute top-2 end-2 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {totalRemindersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleForceToggleTheme}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all"
            aria-label={appLanguage === 'en' ? 'Toggle theme' : 'החלף מצב תצוגה'}
          >
            {isCurrentlyDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPromptId(null);
              setIsEditing(false);
              setCurrentView('profile');
            }}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl active:scale-95 transition-all ${
              currentView === 'profile'
                ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
            aria-label={appLanguage === 'en' ? 'Profile' : 'פרופיל אישי'}
          >
            <UserIcon className="w-5 h-5" />
          </button>
        </div>
      </header>
    )}

      {/* Subtle Floating Focus Mode Exit Button when outside Library Header on Desktop */}
      {isCleanFocusMode && !isReadingMode && (currentView !== 'library' || selectedFolder === 'community') && (
        <button
          type="button"
          onClick={toggleCleanFocusMode}
          className="hidden md:inline-flex fixed bottom-5 end-5 z-40 items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-bold shadow-xl backdrop-blur-md hover:scale-[1.02] transition-transform whitespace-nowrap"
          title="יציאה ממצב מיקוד נקי (Alt+F)"
        >
          <Focus className="w-3.5 h-3.5" />
          <span>יציאה ממיקוד (Alt+F)</span>
        </button>
      )}

            {/* Main Area */}
      <div className="flex-1 flex min-w-0 overflow-hidden bg-slate-50/50 dark:bg-[#0a0a0a]">
        {currentView === "profile" ? (
          <div className="flex-1 overflow-y-auto pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
            <UserProfileView onShowToast={showToast} />
          </div>
        ) : currentView === "community" ? (
          <div className="flex-1 overflow-y-auto pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
            <CommunityView 
              userPrompts={prompts}
              categories={categories}
              initialTab={communityInitialTab}
              onImport={(p) => { setEditingPrompt(p); setIsEditing(true); setSelectedPromptId(null); setCurrentView("library"); }} 
              onImportPack={async (pack: CuratedPromptPack) => {
                const now = new Date().toISOString();
                const existingFolder = folders.find(f => f.name === pack.title);
                const targetFolderId = existingFolder ? existingFolder.id : `f_pack_${Date.now()}`;
                if (!existingFolder) {
                  const newFolder = { id: targetFolderId, name: pack.title, color: pack.accentColor || '#6366f1' };
                  const nextFolders = [...folders, newFolder];
                  setFolders(nextFolders);
                  localStorage.setItem("promptvault_folders", JSON.stringify(nextFolders));
                  if (user) {
                    executeOrQueueMutation({
                      userId: user.uid,
                      entityType: 'folder',
                      entityId: newFolder.id,
                      operation: 'upsert',
                      payload: newFolder,
                    }).catch(() => {});
                  }
                }
                const newPrompts: Prompt[] = pack.prompts.map((item, idx) =>
                  sanitizePromptForFirestore({
                    id: `p_pack_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
                    title: item.title,
                    description: item.description,
                    content: item.content,
                    platform: item.platform || 'General',
                    tags: Array.from(new Set([...(item.tags || []), 'ערכה-קהילתית'])),
                    categories: [],
                    type: item.type || 'text',
                    folder: targetFolderId,
                    favorite: false,
                    createdAt: now,
                    updatedAt: now,
                    useCount: 0,
                    projectId: 'default',
                    language: 'he',
                  })
                );
                const updatedLocal = [...newPrompts, ...prompts];
                setPrompts(updatedLocal);
                localStorage.setItem("promptvault_prompts", JSON.stringify(updatedLocal));
                if (user) {
                  for (const sp of newPrompts) {
                    executeOrQueueMutation({
                      userId: user.uid,
                      entityType: 'prompt',
                      entityId: sp.id,
                      operation: 'upsert',
                      payload: sp,
                    }).catch(() => {});
                  }
                }
                usePromptStore.getState().syncTagsFromPrompts(updatedLocal).catch(() => {});
                setSelectedFolder(targetFolderId);
                setSelectedPromptId(newPrompts[0]?.id || null);
                setIsEditing(false);
                setCurrentView("library");
                showToast(`יובאה ערכת "${pack.title}" (${newPrompts.length} פרומפטים) לתיקייה ייעודית!`, "success");
              }}
              onShowToast={showToast} 
            />
          </div>
        ) : currentView === "dashboard" ? (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
            <DashboardView 
              prompts={prompts} 
              folders={folders} 
              platforms={PLATFORMS}
              categories={categories}
              language={appLanguage}
              onSelectPrompt={(id) => { setSelectedPromptId(id); setIsEditing(false); setCurrentView("library"); }}
              onCreatePrompt={handleOpenNewEditor}
              onNavigateToLibrary={(folderId) => { if (folderId) setSelectedFolder(folderId); setCurrentView("library"); }}
              onNavigateToInsights={() => setCurrentView("insights")}
              onSelectTag={(tag) => {
                setSelectedTags([tag]);
                setTagFilter(tag);
                setSelectedFolder("all");
                setCurrentView("library");
                showToast(`סינון לפי תגית #${tag}`, "info");
              }}
              onCopyPrompt={handleCopy}
              copiedPromptId={copiedCardId}
              powerSaveMode={battery.powerSaveMode}
              togglePowerSaveMode={battery.togglePowerSaveMode}
              onSaveReminder={handleSaveReminder}
              onOpenRemindersModal={() => setIsRemindersModalOpen(true)}
              onNavigateToCalendar={() => setCurrentView('calendar')}
              onNavigateToWorkflows={() => setCurrentView('workflows')}
              onOpenCoach={() => {
                const target = selectedPrompt || prompts[0];
                if (target) {
                  setCoachTarget({
                    id: target.id,
                    title: target.title,
                    content: target.content,
                    platform: target.platform,
                  });
                } else {
                  showToast('צור פרומפט ראשון כדי להפעיל את מאמן ה-AI', 'info');
                }
              }}
              onNavigateToCommunityPacks={() => {
                setCommunityInitialTab('packs');
                setCurrentView('community');
              }}
              onOpenCommandPalette={() => setIsPaletteOpen(true)}
            />
          </div>
        ) : currentView === "insights" ? (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
            <InsightsDashboard 
              prompts={prompts} 
              platforms={PLATFORMS} 
              folders={folders}
              categories={categories}
              language={appLanguage} 
              powerSaveMode={battery.powerSaveMode}
              togglePowerSaveMode={battery.togglePowerSaveMode}
              onSelectPrompt={(id) => { setSelectedPromptId(id); setIsEditing(false); setCurrentView("library"); }}
            />
          </div>
        ) : currentView === "templates" ? (
          <div className="flex-1 overflow-y-auto p-4 md:p-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
            <TemplatesGallery
              onImport={(template) => {
                setEditingPrompt({...template, isAIOptimized: true});
                setIsEditing(true);
                setSelectedPromptId(null);
                setCurrentView("library");
              }}
              onShowToast={showToast}
            />
          </div>
        ) : currentView === "workflows" ? (
          <div className="flex-1 p-0 overflow-hidden pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
            <VisualWorkflow
              prompts={prompts}
              onShowToast={showToast}
              onSelectPrompt={(id) => {
                setSelectedPromptId(id);
                setIsEditing(false);
                setCurrentView("library");
              }}
              onOpenCoach={(p) => setCoachTarget(p)}
              onSavePromptAsNew={(data) => {
                handleSave({
                  title: data.title,
                  content: data.content,
                  description: data.description,
                  tags: data.tags || ['שרשרת-AI'],
                  platform: data.platform || 'Gemini',
                });
                showToast(`נשמר לספרייה: "${data.title}"`, "success");
              }}
            />
          </div>
        ) : currentView === "calendar" ? (
          <div className="flex-1 flex overflow-hidden pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
            <PromptCalendarView 
              prompts={prompts}
              folders={folders}
              platforms={PLATFORMS}
              onSelectPrompt={(id) => { setSelectedPromptId(id); setIsEditing(false); setCurrentView("library"); }}
              onEditPrompt={(p) => { setEditingPrompt(p); setIsEditing(true); setSelectedPromptId(null); setCurrentView("library"); }}
              onSaveReminder={handleSaveReminder}
              onUpdateDueDate={(promptId, dueDate) => updatePromptField(promptId, { dueDate })}
              onOpenQuickReminder={(p) => setQuickReminderPrompt(p)}
              onShowToast={showToast}
              onBackToLibrary={() => setCurrentView("library")}
            />
          </div>
        ) : currentView === "vault3d" ? (
          <div className="flex-1 h-full overflow-hidden pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
            <PromptVault3DScene
              prompts={prompts}
              language={appLanguage}
              onSelectPrompt={(id) => { setSelectedPromptId(id); setIsEditing(false); setCurrentView("library"); }}
              onCopyPrompt={handleCopy}
              copiedPromptId={copiedCardId}
              powerSaveMode={battery.powerSaveMode}
            />
          </div>
        ) : currentView === "architecture" ? (
          <div className="flex-1 overflow-y-auto pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
            <ArchitectureAndI18nHub
              user={user}
              promptsCount={prompts.length}
              foldersCount={folders.length}
              language={appLanguage}
              onChangeLanguage={setAppLanguage}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onManualSync={handleManualSync}
              lastSyncTime={lastSyncTime}
              syncStatus={syncStatus}
              onShowToast={showToast}
              onOpen3DVault={() => setCurrentView("vault3d")}
            />
          </div>
        ) : currentView === "telegram" ? (
          <div className="flex-1 overflow-y-auto pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-8">
            <TelegramBotSettingsView
              appLanguage={appLanguage}
              folders={folders}
              categories={categories}
              allTags={allTags}
              onSavePrompt={handleSave}
              onCreateCategoryByName={handleCreateCategoryByName}
              showToast={showToast}
              onPendingCountChange={setPendingIntakeCount}
              initialSharedText={sharedIntakeText}
              onClearInitialSharedText={() => setSharedIntakeText("")}
            />
          </div>
        ) : (
          <>
            {/* List View */}
            <div className={`flex flex-col min-w-0 border-e border-slate-200 dark:border-white/10 bg-white dark:bg-[#111] transition-all duration-300 ${selectedPromptId || isEditing ? "hidden md:flex w-80 shrink-0" : "flex-1"} ${(isFullscreen || isReadingMode) ? "!hidden" : ""}`}>
              <div className={`px-3 py-2.5 sm:p-4 border-b border-slate-200 dark:border-white/10 ${!selectedPromptId && !isEditing ? (isCleanFocusMode ? "md:px-8 md:py-5" : "md:px-8 md:py-6") : ""}`}>
                {!selectedPromptId && !isEditing && (
                  <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2.5 md:mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="hidden md:flex w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                        {selectedFolder === "all" ? <FolderOpen className="w-5 h-5" /> : 
                         selectedFolder === "favorites" ? <Heart className="w-5 h-5 text-red-500" /> : 
                         selectedFolder === "archive" ? <Download className="w-5 h-5" /> : 
                         selectedFolder === "community" ? <Sparkles className="w-5 h-5 text-purple-500" /> : 
                         selectedFolder === "type:image" ? <Sparkles className="w-5 h-5 text-purple-500" /> : 
                         selectedFolder === "type:code" ? <Code2 className="w-5 h-5 text-emerald-500" /> : 
                         selectedFolder === "type:text" ? <FileText className="w-5 h-5 text-blue-500" /> : 
                         selectedFolder.startsWith("smart-tag:") ? <Tags className="w-5 h-5 text-purple-600 dark:text-purple-400" /> : 
                         <FolderIcon className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0 flex items-baseline md:block gap-2">
                        <h2 className="text-lg md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                          {selectedFolder === "all" ? "כל הפרומפטים" : 
                           selectedFolder === "favorites" ? "מועדפים" : 
                           selectedFolder === "archive" ? "ארכיון" : 
                           selectedFolder === "community" ? "תבניות קהילה" : 
                           selectedFolder === "type:image" ? "פרומפטי תמונות AI" : 
                           selectedFolder === "type:code" ? "פרומפטי קוד ותכנות" : 
                           selectedFolder === "type:text" ? "פרומפטי טקסט (LLM)" : 
                           selectedFolder.startsWith("smart-tag:") ? `תגית: ${selectedFolder.replace("smart-tag:", "")}` : 
                           folders.find(f => f.id === selectedFolder)?.name || "ספריה"}
                        </h2>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums flex items-center gap-1.5 shrink-0">
                          <span>{filteredPrompts.length}</span>
                          <span className="hidden md:inline">פרומפטים</span>
                          {isCleanFocusMode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">מיקוד</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    {selectedFolder !== "community" && (
                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {/* Quick New Prompt CTA when sidebar is tucked away in Clean Focus Mode */}
                        {isCleanFocusMode && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPrompt({});
                              setIsEditing(true);
                              setSelectedPromptId(null);
                            }}
                            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4 shrink-0" />
                            <span className="hidden sm:inline">פרומפט חדש</span>
                          </button>
                        )}

                        {/* Clean Workspace Focus Mode Toggle (Desktop — mobile already has it in top app bar) */}
                        <button
                          type="button"
                          onClick={toggleCleanFocusMode}
                          aria-pressed={isCleanFocusMode}
                          className={`hidden md:inline-flex min-h-[36px] items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl transition-colors text-xs font-bold whitespace-nowrap border ${
                            isCleanFocusMode
                              ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 shadow-xs'
                              : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border-transparent'
                          }`}
                          title="מצב מיקוד נקי (Alt+F) — מסתיר סרגלים וכלים משניים"
                        >
                          <Focus className="w-4 h-4 shrink-0" />
                          <span className="hidden sm:inline">
                            {isCleanFocusMode ? 'יציאה ממיקוד' : 'מצב מיקוד'}
                          </span>
                        </button>

                        {/* View Mode Switcher (Desktop inline — mobile switches cleanly inside MobileFilterSheet) */}
                        <div className="hidden md:flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl">
                          <button type="button" title="תצוגת גריד" aria-label="תצוגת גריד" onClick={() => setViewMode('grid')} className={`min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-lg transition-colors active:scale-95 ${viewMode === 'grid' ? 'bg-white dark:bg-[#222634] shadow-sm text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}><LayoutGrid className="w-4 h-4" /></button>
                          <button type="button" title="תצוגת רשימה" aria-label="תצוגת רשימה" onClick={() => setViewMode('list')} className={`min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-lg transition-colors active:scale-95 ${viewMode === 'list' ? 'bg-white dark:bg-[#222634] shadow-sm text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}><List className="w-4 h-4" /></button>
                          <button type="button" title="תצוגת לוח קנבן (Kanban)" aria-label="תצוגת לוח קנבן" onClick={() => setViewMode('kanban')} className={`min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-lg transition-colors active:scale-95 ${viewMode === 'kanban' ? 'bg-white dark:bg-[#222634] shadow-sm text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}><Kanban className="w-4 h-4" /></button>
                        </div>

                        {/* Quick Dark / Light Mode Toggle (Desktop — mobile already has it in top app bar) */}
                        <button
                          type="button"
                          onClick={handleForceToggleTheme}
                          className="hidden md:inline-flex min-h-[36px] min-w-[36px] items-center justify-center px-2.5 py-1.5 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl transition-colors text-slate-700 dark:text-slate-200 text-xs font-bold whitespace-nowrap"
                          title={isCurrentlyDark ? 'עבור למצב בהיר' : 'עבור למצב כהה'}
                          aria-label={isCurrentlyDark ? 'עבור למצב בהיר' : 'עבור למצב כהה'}
                        >
                          {isCurrentlyDark ? (
                            <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <Moon className="w-4 h-4 text-indigo-600 shrink-0" />
                          )}
                        </button>

                        {/* Consolidated Power Tools Overflow Menu */}
                        <div className="relative" ref={libraryToolsMenuRef}>
                          <button
                            type="button"
                            onClick={() => setIsLibraryToolsMenuOpen((prev) => !prev)}
                            aria-expanded={isLibraryToolsMenuOpen}
                            aria-haspopup="menu"
                            className={`relative min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-colors active:scale-95 text-xs font-bold whitespace-nowrap ${
                              isLibraryToolsMenuOpen
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                : 'bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                            }`}
                            title="כלים נוספים, ייצוא וניהול ספרייה"
                            aria-label="תפריט כלים נוספים"
                          >
                            <MoreHorizontal className="w-4 h-4 shrink-0" />
                            <span className="hidden lg:inline">כלים</span>
                            {totalRemindersCount > 0 && (
                              <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                                {totalRemindersCount}
                              </span>
                            )}
                          </button>

                          {isLibraryToolsMenuOpen && (
                            <div
                              role="menu"
                              className="absolute end-0 top-full mt-2 w-60 max-h-[70dvh] overflow-y-auto overscroll-contain bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl p-1.5 z-[70] text-xs font-semibold space-y-0.5 text-start"
                            >
                              <div className="px-2.5 py-1 text-[11px] font-bold text-slate-400">
                                ניהול וארגון
                              </div>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  setIsRemindersModalOpen(true);
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <span className="flex items-center gap-2">
                                  <Bell className="w-4 h-4 text-amber-500 shrink-0" />
                                  <span>מרכז תזכורות ומשימות</span>
                                </span>
                                {totalRemindersCount > 0 && (
                                  <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                                    {totalRemindersCount}
                                  </span>
                                )}
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  setIsManageCategoriesOpen(true);
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <Layers className="w-4 h-4 text-indigo-500 shrink-0" />
                                <span>ניהול קטגוריות</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  setIsBulkOrganizerOpen(true);
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <Wand2 className="w-4 h-4 text-purple-500 shrink-0" />
                                <span>ארגון ספרייה ב-AI</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  setIsAdvancedSearchOpen(true);
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <SlidersHorizontal className="w-4 h-4 text-blue-500 shrink-0" />
                                <span>חיפוש מתקדם</span>
                              </button>

                              <div className="my-1 border-t border-slate-100 dark:border-white/10" />
                              <div className="px-2.5 py-1 text-[11px] font-bold text-slate-400">
                                ייצוא וגיבוי
                              </div>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  handleOpenBatchExport(selectedFolder !== 'all' && !selectedFolder.includes(':') ? selectedFolder : undefined);
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <FileText className="w-4 h-4 text-purple-500 shrink-0" />
                                <span>ייצוא תיקייה ל-PDF</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  handleExportCSV();
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                                <span>ייצוא כל הפרומפטים ל-CSV</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  handleExportAll();
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <Download className="w-4 h-4 text-slate-500 shrink-0" />
                                <span>גיבוי מלא (JSON)</span>
                              </button>

                              <div className="my-1 border-t border-slate-100 dark:border-white/10" />

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  toggleCleanFocusMode();
                                }}
                                className="md:hidden w-full min-h-[44px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <Focus className="w-4 h-4 text-indigo-500 shrink-0" />
                                <span>{isCleanFocusMode ? 'יציאה ממצב מיקוד' : 'מצב מיקוד נקי'}</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  setIsFullscreen(!isFullscreen);
                                }}
                                className="hidden md:flex w-full min-h-[36px] items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                {isFullscreen ? <Minimize2 className="w-4 h-4 text-slate-500 shrink-0" /> : <Maximize2 className="w-4 h-4 text-slate-500 shrink-0" />}
                                <span>{isFullscreen ? 'יציאה ממסך מלא' : 'תצוגת מסך מלא'}</span>
                              </button>

                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setIsLibraryToolsMenuOpen(false);
                                  setIsSettingsModalOpen(true);
                                }}
                                className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                              >
                                <Settings className="w-4 h-4 text-slate-500 shrink-0" />
                                <span>הגדרות מערכת</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Search & Filters */}
                <div className="flex flex-col gap-3">
                  {/* Search Input Bar + Advanced Search + Mobile Filter Button */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        ref={searchRef}
                        type="text"
                        placeholder="חפש לפי מילות מפתח, תגיות (#tag), קטגוריות או תוכן..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onFocus={() => setIsSearchFocused(true)}
                        onBlur={() => setTimeout(() => setIsSearchFocused(false), 250)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleSearchSubmit(searchQuery);
                          }
                        }}
                        className="w-full min-h-[44px] bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl ps-10 pe-11 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/50 text-slate-900 dark:text-white"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute end-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 active:scale-95 transition-colors"
                          title={t('search.clearFilters')}
                          aria-label={t('search.clearFilters')}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}

                      {/* Live Quick Access Results & Recent Searches Dropdown */}
                      {isSearchFocused && (
                        <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-[#181818] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl z-[70] overflow-hidden max-h-[60dvh] sm:max-h-96 flex flex-col">
                          {searchQuery.trim().length > 0 ? (
                            <div className="overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-white/5">
                              <div className="px-4 py-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50 dark:bg-[#111] flex items-center justify-between">
                                <span>תוצאות מהירות ({filteredPrompts.slice(0, 5).length})</span>
                                <span className="text-[10px] text-indigo-500 font-bold">לחץ לגישה מיידית</span>
                              </div>
                              {filteredPrompts.slice(0, 6).map(p => {
                                const pCat = p.categories && p.categories.length > 0 
                                  ? categories.find(c => c.id === p.categories![0] || c.name === p.categories![0])
                                  : null;
                                const matchMeta = searchScoreMap.get(p.id);
                                const FIELD_HE: Record<SearchMatchField, string> = {
                                  title: 'כותרת',
                                  tags: 'תגית',
                                  category: 'קטגוריה',
                                  description: 'תיאור',
                                  content: 'תוכן',
                                  platform: 'פלטפורמה',
                                };
                                return (
                                  <div
                                    key={p.id}
                                    onPointerDown={() => {
                                      setSelectedPromptId(p.id);
                                      setIsEditing(false);
                                      setCurrentView("library");
                                      setIsSearchFocused(false);
                                    }}
                                    className="min-h-[44px] p-3 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 cursor-pointer flex items-center justify-between gap-3 text-xs transition-colors"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-bold text-slate-900 dark:text-white truncate text-xs flex items-center gap-1.5 flex-wrap">
                                        <span>{p.title}</span>
                                        {pCat && (
                                          <span 
                                            className="px-1.5 py-0.2 rounded text-[9px] font-bold text-white shrink-0"
                                            style={{ backgroundColor: pCat.color }}
                                          >
                                            {pCat.name}
                                          </span>
                                        )}
                                        {matchMeta?.matchedIn.slice(0, 2).map(m => (
                                          <span key={m} className="px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 text-[9px] font-bold">
                                            {FIELD_HE[m]}
                                          </span>
                                        ))}
                                      </div>
                                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                        {p.content}
                                      </p>
                                    </div>
                                    <span className="text-[10px] font-bold px-2 py-1 rounded bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 shrink-0">
                                      פתח
                                    </span>
                                  </div>
                                );
                              })}
                              {filteredPrompts.length === 0 && (
                                <div className="p-4 text-center text-xs text-slate-400">
                                  לא נמצאו תוצאות עבור &quot;{searchQuery}&quot;
                                </div>
                              )}
                              <div 
                                onPointerDown={() => {
                                  setIsAdvancedSearchOpen(true);
                                  setIsSearchFocused(false);
                                }}
                                className="min-h-[44px] p-2.5 bg-slate-50 dark:bg-[#111] hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer text-center text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center justify-center gap-1.5"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>פתח בחלונית חיפוש מתקדם...</span>
                              </div>
                            </div>
                          ) : recentSearches.length > 0 ? (
                            <div className="overflow-y-auto overscroll-contain">
                              <div className="px-4 py-2 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-50 dark:bg-[#111]">{t('search.recentSearches')}</div>
                              {recentSearches.map((search, idx) => (
                                <div 
                                  key={idx} 
                                  className="min-h-[44px] px-4 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 flex items-center gap-3 border-t border-slate-100 dark:border-white/5 text-sm"
                                  onPointerDown={() => {
                                    setSearchQuery(search);
                                    setIsSearchFocused(false);
                                  }}
                                >
                                  <Search className="w-4 h-4 text-slate-400" />
                                  <span className="text-slate-700 dark:text-slate-300">{search}</span>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>

                    {/* Desktop Compact Filters & Sort Drawer Toggle */}
                    <button
                      type="button"
                      onClick={() => setIsDesktopFiltersOpen((prev) => !prev)}
                      aria-expanded={isDesktopFiltersOpen}
                      className={`hidden md:inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors shrink-0 whitespace-nowrap ${
                        isDesktopFiltersOpen || activeFilterCount > 0 || sortOrder !== 'recent'
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                      }`}
                      title="הצג או הסתר מסננים ומיון"
                    >
                      <Filter className="w-3.5 h-3.5 shrink-0" />
                      <span>סינון ומיון</span>
                      {activeFilterCount > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>

                    {/* Mobile Filters & Sort Bottom Sheet Trigger */}
                    <button
                      type="button"
                      onClick={() => setIsMobileFilterOpen(true)}
                      className={`md:hidden min-h-[44px] px-3.5 py-2 rounded-xl border flex items-center gap-1.5 text-xs font-bold shrink-0 active:scale-95 transition-all ${
                        activeFilterCount > 0 
                          ? 'bg-blue-50 border-blue-300 text-blue-600 dark:bg-blue-900/30 dark:border-blue-700 dark:text-blue-400 shadow-xs' 
                          : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                      }`}
                      title="סננים ומיון"
                    >
                      <Filter className="w-4 h-4" />
                      <span>סננים</span>
                      {activeFilterCount > 0 && (
                        <span className="min-w-[20px] h-[20px] px-1 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold tabular-nums">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Full-Text Search Scope Toggle (visible when typing or scoped) */}
                  {(searchQuery.trim().length > 0 || searchScope !== 'all') && (
                    <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 overflow-x-auto no-scrollbar max-w-full">
                        <span className="px-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                          חיפוש ב:
                        </span>
                        {([
                          { id: 'all', label: 'הכל' },
                          { id: 'content', label: 'טקסט הפרומפט' },
                          { id: 'title', label: 'כותרת בלבד' },
                        ] as const).map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSearchScope(opt.id)}
                            className={`px-2.5 py-1 min-h-[40px] sm:min-h-[30px] rounded-lg text-xs sm:text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                              searchScope === opt.id
                                ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
                        נמצאו {filteredPrompts.length} פרומפטים תואמים
                      </span>
                    </div>
                  )}

                  {/* Mobile Single-Line Quick Filter Strip (All, Favorites, Categories — replaces 3 stacked mobile bars) */}
                  <div className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x snap-x -mx-3 px-3">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedFolder.startsWith("type:")) setSelectedFolder("all");
                        setFavoriteOnlyFilter(false);
                        setSelectedCategory(null);
                        setCategoryFilter("all");
                      }}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 snap-start active:scale-95 transition-all whitespace-nowrap ${
                        !selectedFolder.startsWith("type:") && !favoriteOnlyFilter && !selectedCategory && categoryFilter === "all"
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      הכל
                    </button>

                    <button
                      type="button"
                      onClick={() => setFavoriteOnlyFilter(!favoriteOnlyFilter)}
                      className={`min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 snap-start active:scale-95 transition-all whitespace-nowrap ${
                        favoriteOnlyFilter
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${favoriteOnlyFilter ? 'fill-white' : 'text-amber-500'}`} />
                      <span>מועדפים</span>
                    </button>

                    {categories.map((cat) => {
                      const activeCat = selectedCategory || categoryFilter;
                      const isCatSelected = activeCat === cat.id || activeCat === cat.name;
                      const shortName = cat.name.replace(/\s*\([^)]*\)/, '');
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setSelectedCategory(null);
                            setCategoryFilter(isCatSelected ? 'all' : cat.id);
                          }}
                          className={`min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 snap-start active:scale-95 transition-all border whitespace-nowrap ${
                            isCatSelected
                              ? 'shadow-xs'
                              : 'bg-slate-100/90 dark:bg-white/5 border-transparent text-slate-700 dark:text-slate-300'
                          }`}
                          style={
                            isCatSelected
                              ? {
                                  backgroundColor: `${cat.color}18`,
                                  borderColor: cat.color,
                                  color: cat.color,
                                }
                              : undefined
                          }
                        >
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                          <span>{shortName}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Desktop Advanced Filters & Sorting Controls (On-Demand Collapsible) */}
                  {isDesktopFiltersOpen && (
                  <div className="hidden md:flex items-center justify-between gap-2 flex-wrap pt-1.5 border-t border-slate-100 dark:border-white/5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Prompt Type Filter Dropdown */}
                      <div className="relative shrink-0">
                        <select
                          value={selectedFolder.startsWith("type:") ? selectedFolder : "all_types"}
                          onChange={(e) => {
                            if (e.target.value === "all_types") {
                              if (selectedFolder.startsWith("type:")) setSelectedFolder("all");
                            } else {
                              setSelectedFolder(e.target.value);
                            }
                          }}
                          className="bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer"
                          title="סנן לפי סוג פרומפט"
                        >
                          <option value="all_types">סוג פרומפט: הכל</option>
                          <option value="type:text">📝 טקסט / LLM</option>
                          <option value="type:image">🎨 תמונות AI</option>
                          <option value="type:code">💻 קוד ותכנות</option>
                        </select>
                      </div>

                      {/* Category / Platform Dropdown */}
                      <div className="relative shrink-0">
                        <select
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                          className="bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer"
                          title={t('search.categoryFilter')}
                        >
                          <option value="all">{t('search.allCategories')}</option>
                          {availableCategories.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                      </div>

                      {/* Tag Dropdown Combobox */}
                      <TagCombobox 
                        tags={Array.from(new Set(prompts.flatMap(p => p.tags || []))).filter(Boolean)} 
                        selectedTag={effectiveSelectedTags[0] || tagFilter} 
                        onSelectTag={(next) => {
                          if (next === 'all') {
                            setSelectedTags([]);
                            setTagFilter('all');
                          } else {
                            handleToggleTagFilter(next);
                          }
                        }} 
                      />

                      {/* Favorites-Only Toggle Button */}
                      <button
                        type="button"
                        onClick={() => setFavoriteOnlyFilter(!favoriteOnlyFilter)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border ${
                          favoriteOnlyFilter
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400 ring-2 ring-amber-400/20'
                            : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                        title={t('search.favoritesOnly')}
                      >
                        <Star className={`w-3.5 h-3.5 ${favoriteOnlyFilter ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
                        <span className="hidden sm:inline">{t('search.favoritesOnly')}</span>
                      </button>
                    </div>

                    {/* Sort Order Button & Dropdown */}
                    <div className="relative">
                      <button 
                        type="button"
                        onClick={() => setShowFilters(!showFilters)}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-center transition-colors text-xs font-bold gap-1.5 ${
                          showFilters || sortOrder !== 'recent' 
                            ? 'bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-900/30 dark:border-blue-800/50 dark:text-blue-400' 
                            : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                        title={t('search.sortOrder')}
                      >
                        <Filter className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{t('search.sortOrder')}</span>
                        {sortOrder !== 'recent' && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
                      </button>
                      {showFilters && (
                        <div className="absolute end-0 top-full mt-2 w-52 bg-white/95 dark:bg-[#1a1a1a]/95 backdrop-blur-xl border border-slate-200/60 dark:border-white/10 rounded-2xl shadow-2xl p-2 z-[60]">
                          <div className="text-[10px] font-bold text-slate-400 mb-1.5 px-3 py-1 uppercase tracking-wider">{t('search.sortOrder')}</div>
                          <button onClick={() => { setSortOrder('relevance'); setShowFilters(false); }} className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-all ${sortOrder === 'relevance' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>הכי רלוונטי (Relevance)</button>
                          <button onClick={() => { setSortOrder('most_used'); setShowFilters(false); }} className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-all ${sortOrder === 'most_used' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 font-bold' : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>הכי הרבה בשימוש (Most Used)</button>
                          <button onClick={() => { setSortOrder('recent'); setShowFilters(false); }} className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-all ${sortOrder === 'recent' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>{t('search.sortRecent')}</button>
                          <button onClick={() => { setSortOrder('created'); setShowFilters(false); }} className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-all ${sortOrder === 'created' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>{t('search.sortCreated')}</button>
                          <button onClick={() => { setSortOrder('alpha'); setShowFilters(false); }} className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-all ${sortOrder === 'alpha' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>{t('search.sortAlpha')}</button>
                          <button onClick={() => { setSortOrder('popular'); setShowFilters(false); }} className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-all ${sortOrder === 'popular' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>{t('search.sortPopular')}</button>
                          <button onClick={() => { setSortOrder('custom'); setShowFilters(false); }} className={`w-full text-start px-3 py-2 rounded-xl text-xs font-semibold transition-all ${sortOrder === 'custom' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'}`}>{t('search.sortCustom')}</button>
                        </div>
                      )}
                    </div>
                  </div>
                  )}

                  {/* Active Filters & Counter Banner */}
                  {(searchQuery || effectiveSelectedTags.length > 0 || categoryFilter !== 'all' || selectedCategory || favoriteOnlyFilter) && (
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-white/5 text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-400 text-[11px]">{t('search.activeFilters')}:</span>
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="min-h-[38px] md:min-h-[28px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium active:scale-95 transition-transform"
                            aria-label={`הסר חיפוש ${searchQuery}`}
                          >
                            <span>&quot;{searchQuery}&quot;</span>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(selectedCategory || categoryFilter !== 'all') && (
                          <button
                            type="button"
                            onClick={() => { setSelectedCategory(null); setCategoryFilter('all'); }}
                            className="min-h-[38px] md:min-h-[28px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-medium active:scale-95 transition-transform"
                            aria-label="הסר סינון קטגוריה"
                          >
                            <span>{categories.find(c => c.id === (selectedCategory || categoryFilter))?.name || selectedCategory || categoryFilter}</span>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {effectiveSelectedTags.map(tName => (
                          <button
                            key={tName}
                            type="button"
                            onClick={() => handleToggleTagFilter(tName)}
                            className="min-h-[38px] md:min-h-[28px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-medium active:scale-95 transition-transform"
                            aria-label={`הסר תגית ${tName}`}
                          >
                            <span>#{tName}</span>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        ))}
                        {effectiveSelectedTags.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setTagMatchMode(prev => prev === 'AND' ? 'OR' : 'AND')}
                            className="min-h-[38px] md:min-h-[28px] px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold text-[11px] active:scale-95 transition-transform"
                            title="החלף מצב התאמת תגיות"
                          >
                            מצב: {tagMatchMode}
                          </button>
                        )}
                        {favoriteOnlyFilter && (
                          <button
                            type="button"
                            onClick={() => setFavoriteOnlyFilter(false)}
                            className="min-h-[38px] md:min-h-[28px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-medium active:scale-95 transition-transform"
                            aria-label="הסר סינון מועדפים"
                          >
                            <span>⭐ {t('search.favoritesOnly')}</span>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSelectedTags([]);
                            setTagFilter('all');
                            setSelectedCategory(null);
                            setCategoryFilter('all');
                            setFavoriteOnlyFilter(false);
                          }}
                          className="min-h-[38px] md:min-h-[28px] px-2.5 py-1 rounded-lg text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold active:scale-95 transition-colors"
                        >
                          {t('search.clearFilters')}
                        </button>
                      </div>

                      <span className="text-[11px] font-bold text-slate-400 shrink-0 tabular-nums">
                        {filteredPrompts.length} {t('search.matchingPrompts')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Prompt Library Cards List */}
              <div
                ref={promptListScrollRef}
                className="flex-1 overflow-y-auto p-3 sm:p-4 bg-slate-50 dark:bg-[#0a0a0a] pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-6"
              >
                {/* Category & Multi-Tag Toolbars — Desktop inline; on Mobile cleanly unified in quick strip + MobileFilterSheet */}
                {(!isCleanFocusMode || isDesktopFiltersOpen) && (
                  <div className="hidden md:block">
                    <CategoryAndTagBrowser
                      categories={categories}
                      prompts={prompts}
                      selectedCategory={selectedCategory || categoryFilter}
                      onSelectCategory={(cat) => { setSelectedCategory(null); setCategoryFilter(cat); }}
                      selectedTag={tagFilter}
                      selectedTags={effectiveSelectedTags}
                      tagMatchMode={tagMatchMode}
                      onChangeTagMatchMode={setTagMatchMode}
                      onToggleTag={handleToggleTagFilter}
                      onClearFilters={() => {
                        setSelectedCategory(null);
                        setCategoryFilter('all');
                        setSelectedTags([]);
                        setTagFilter('all');
                        setSearchQuery('');
                        setFavoriteOnlyFilter(false);
                      }}
                      onOpenBulkTagRename={(initialTag) => {
                        setBulkTagRenameInitialTag(initialTag || null);
                        setIsBulkTagRenameOpen(true);
                      }}
                      filteredCount={filteredPrompts.length}
                      hideTagsRow
                    />

                    {/* Dedicated Multi-Select Tag Filtering Toolbar Above the Prompt Grid */}
                    <MultiTagFilterToolbar
                      prompts={prompts}
                      categories={categories}
                      selectedCategory={selectedCategory || categoryFilter}
                      selectedTags={effectiveSelectedTags}
                      tagMatchMode={tagMatchMode}
                      onChangeTagMatchMode={setTagMatchMode}
                      onToggleTag={handleToggleTagFilter}
                      onClearTags={() => {
                        setSelectedTags([]);
                        setTagFilter('all');
                      }}
                      onOpenBulkTagRename={(initialTag) => {
                        setBulkTagRenameInitialTag(initialTag || null);
                        setIsBulkTagRenameOpen(true);
                      }}
                      filteredCount={filteredPrompts.length}
                    />
                  </div>
                )}

                {filteredPrompts.length === 0 ? (
                  <div className="bg-slate-50 dark:bg-white/5 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-3xl p-12 text-center flex flex-col items-center justify-center mt-8 max-w-xl mx-auto">
                    <div className="mb-4">
                      <BrandLogo size="lg" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">{t('library.empty')}</h3>
                    <p className="text-sm text-slate-500 font-medium mb-6">
                      {t('library.emptySubtitle')}
                    </p>
                    <button onClick={() => { setEditingPrompt({}); setIsEditing(true); setSelectedPromptId(null); }} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md flex items-center gap-2 transition-colors">
                      <Plus className="w-4 h-4" /> {t('library.createNew')}
                    </button>
                  </div>
                ) : viewMode === 'kanban' ? (
                  <KanbanBoardView
                    prompts={filteredPrompts}
                    folders={folders}
                    categories={categories}
                    userId={user?.uid || null}
                    selectedPromptId={selectedPromptId}
                    copiedCardId={copiedCardId}
                    onSelectPrompt={(id) => { setSelectedPromptId(id); setIsEditing(false); }}
                    onCopy={handleCopy}
                    onToggleFavorite={toggleFavorite}
                    onMovePromptStatus={(targetPrompt, nextStatus: PromptWorkflowStatus, targetLabel?: string) => {
                      const nextFolder =
                        nextStatus === 'archived'
                          ? 'archive'
                          : targetPrompt.folder === 'archive'
                            ? 'work'
                            : targetPrompt.folder;
                      handleSave({
                        ...targetPrompt,
                        status: nextStatus,
                        folder: nextFolder,
                      });
                      const defaultStatusLabels: Record<string, string> = {
                        draft: 'טיוטה',
                        in_review: 'בבדיקה ועריכה',
                        ready: 'מוכן לשימוש',
                        archived: 'ארכיון',
                      };
                      const displayLabel = targetLabel || defaultStatusLabels[nextStatus] || nextStatus;
                      showToast(`הפרומפט הועבר לעמודה "${displayLabel}"`, 'success');
                    }}
                    onMovePromptFolder={(targetPrompt, nextFolderId) => {
                      handleSave({
                        ...targetPrompt,
                        folder: nextFolderId,
                        ...(nextFolderId === 'archive' ? { status: 'archived' as PromptWorkflowStatus } : {}),
                      });
                      const targetFolderName =
                        folders.find((f) => f.id === nextFolderId)?.name || 'ללא תיקייה';
                      showToast(`הפרומפט הועבר לתיקייה "${targetFolderName}"`, 'success');
                    }}
                    onCreatePromptInColumn={(defaults) => {
                      setEditingPrompt({
                        ...(defaults.status ? { status: defaults.status } : {}),
                        ...(defaults.folder !== undefined ? { folder: defaults.folder } : {}),
                      });
                      setIsEditing(true);
                      setSelectedPromptId(null);
                    }}
                    onCreateFolderColumn={(name, color) => handleCreateFolder(name, color, true)}
                    onOpenVersionDiff={(targetPrompt) => {
                      setVersionDiffPrompt(targetPrompt);
                      setIsVersionDiffOpen(true);
                    }}
                    onShowToast={showToast}
                  />
                ) : (
                  <LazyPromptGrid
                    prompts={filteredPrompts}
                    scrollContainerRef={promptListScrollRef}
                    gridClassName={`grid gap-3.5 sm:gap-4 ${viewMode === 'grid' && !selectedPromptId && !isEditing ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1'}`}
                    selectedPromptId={selectedPromptId}
                    dragOverPromptId={dragOverPromptId}
                    draggingPromptId={draggingPromptId}
                    copiedCardId={copiedCardId}
                    categories={categories}
                    folders={folders}
                    onSelectPrompt={(id) => { setSelectedPromptId(id); setIsEditing(false); }}
                    onOpenFocusMode={(id) => {
                      setSelectedPromptId(id);
                      setIsEditing(false);
                      setReadingWidth('wide');
                      setReadingScrollProgress(0);
                      setIsReadingMode(true);
                    }}
                    onOpenShareModal={(targetPrompt) => {
                      setShareTargetPrompt(targetPrompt);
                      setIsShareModalOpen(true);
                    }}
                    onPublishToCommunity={handlePublishToCommunity}
                    onOpenVersionDiff={(targetPrompt) => {
                      setVersionDiffPrompt(targetPrompt);
                      setIsVersionDiffOpen(true);
                    }}
                    onDuplicate={handleDuplicate}
                    onSave={handleSave}
                    onCopy={handleCopy}
                    onQuickTest={handleQuickTest}
                    onSummarize={handleSummarizePrompt}
                    onToggleFavorite={toggleFavorite}
                    onSetReminder={setQuickReminderPrompt}
                    onCategoryFilter={(cat) => { setSelectedCategory(cat); setCategoryFilter(cat); }}
                    onTagFilter={handleToggleTagFilter}
                    onTagColorPicker={setTagForColorPicker}
                    onDragOverHandler={handlePromptDragOver}
                    onDropHandler={handlePromptDrop}
                    onSetDraggingId={setDraggingPromptId}
                    onShowToast={showToast}
                    allTags={allTags}
                    searchQuery={searchQuery}
                    searchScoreMap={searchScoreMap}
                    t={t}
                  />
                )}
              </div>
            </div>

            {/* Main Content Area */}
            <AnimatePresence mode="wait">

            {isEditing ? (
    <PromptEditor 
      editingPrompt={editingPrompt}
      setEditingPrompt={setEditingPrompt}
      isRefining={isRefining}
      handleRefinePrompt={handleRefinePrompt}
      showInlineDiff={showInlineDiff}
      setShowInlineDiff={setShowInlineDiff}
      handleSave={handleSave}
      
      
      folders={folders}
      setIsNewFolderModalOpen={setIsNewFolderModalOpen}
      categories={categories}
      onOpenManageCategories={() => setIsManageCategoriesOpen(true)}
      
      prompts={prompts}
      checkPromptValidation={checkPromptValidation}
      
      handleVarSelect={handleVarSelect}
      t={t}
      setIsRefining={setIsRefining}
      setIsEditing={setIsEditing}
      setSelectedPromptId={setSelectedPromptId}
      setCurrentView={setCurrentView}
      showToast={showToast}
      handleMagicSuggest={handleMagicSuggest}
      isMagicSuggesting={isMagicSuggesting}
      magicSuggestions={magicSuggestions}
      setMagicSuggestions={setMagicSuggestions}
      handleContentChange={handleContentChange}
      varSuggest={varSuggest}
      COMMON_VARS={COMMON_VARS}
      mlSuggestedFolder={mlSuggestedFolder}
      handleAutoTag={handleAutoTag}
      isAutoTagging={isAutoTagging}
      allTags={allTags}
      onOpenTemplateModal={() => { setTemplateTargetPrompt(editingPrompt); setIsTemplateModalOpen(true); }}
      appLanguage={appLanguage}
      autoTagOnSave={autoTagOnSave}
      onCreateCategory={handleCreateCategoryByName}
    />
  ) : selectedPrompt ? (
    isReadingMode ? (
      <div
        key="focus-reading"
        onScroll={handleReadingScroll}
        className="fixed inset-0 z-[70] flex flex-col bg-[#fafaf9] dark:bg-[#0b0b0d] text-slate-800 dark:text-slate-100 overflow-y-auto selection:bg-indigo-500/20"
      >
        {/* Subtle Reading Progress Bar */}
        <div className="sticky top-0 z-[80] h-[3px] bg-slate-200/60 dark:bg-white/10 w-full overflow-hidden shrink-0">
          <div
            className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-100 ease-out"
            style={{ width: `${readingScrollProgress}%` }}
          />
        </div>

        {/* Clean, Distraction-Free Focus Header */}
        <header className="sticky top-[3px] z-[75] bg-white/95 dark:bg-[#111114]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-3 sm:px-6 lg:px-10 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsReadingMode(false)}
              className="min-h-[44px] md:min-h-[38px] flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 font-bold text-xs active:scale-95 transition-colors shrink-0"
              title="יציאה ממצב קריאה (Esc)"
            >
              <X className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>יציאה</span>
              <kbd className="hidden md:inline px-1.5 py-0.5 text-[10px] bg-white dark:bg-black/40 rounded border border-slate-300 dark:border-white/10 font-mono">Esc</kbd>
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-white/10 hidden sm:block shrink-0" />

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {selectedPrompt.title}
              </h1>
              <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                <span>{PLATFORMS[selectedPrompt.platform]?.name || selectedPrompt.platform}</span>
                <span>·</span>
                <span>{Math.max(1, Math.ceil((selectedPrompt.content.match(/\S+/g) || []).length / 200))} {t('detail.readingTime')}</span>
                <span>·</span>
                <span>{(selectedPrompt.content.match(/\S+/g) || []).length} מילים</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Wide / Narrow Reading Layout Toggle */}
            <div className="hidden md:flex items-center bg-slate-100 dark:bg-white/5 rounded-xl p-0.5 border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setReadingWidth('wide')}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                  readingWidth === 'wide'
                    ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title="פריסה רחבה (Wide Focus)"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>פריסה רחבה</span>
              </button>
              <button
                type="button"
                onClick={() => setReadingWidth('narrow')}
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                  readingWidth === 'narrow'
                    ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title="רוחב קריאה קלאסי"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>ממוקד</span>
              </button>
            </div>

            {/* Font size adjustment */}
            <div className="flex items-center bg-slate-100 dark:bg-white/5 rounded-xl p-0.5 border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setReadingFontSize('normal')}
                className={`min-h-[40px] min-w-[36px] sm:min-h-[30px] sm:min-w-0 px-2 text-xs font-bold rounded-lg transition-colors ${readingFontSize === 'normal' ? 'bg-white dark:bg-[#222] shadow-2xs text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                title="גודל גופן רגיל"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setReadingFontSize('large')}
                className={`min-h-[40px] min-w-[36px] sm:min-h-[30px] sm:min-w-0 px-2 text-xs font-bold rounded-lg transition-colors ${readingFontSize === 'large' ? 'bg-white dark:bg-[#222] shadow-2xs text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                title="גודל גופן מוגדל"
              >
                A
              </button>
              <button
                type="button"
                onClick={() => setReadingFontSize('xlarge')}
                className={`min-h-[40px] min-w-[36px] sm:min-h-[30px] sm:min-w-0 px-2 text-xs font-bold rounded-lg transition-colors ${readingFontSize === 'xlarge' ? 'bg-white dark:bg-[#222] shadow-2xs text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
                title="גודל גופן גדול במיוחד"
              >
                A+
              </button>
            </div>

            {/* Read Aloud + Web Speech Voice/Language Controls */}
            <ReadAloudControls
              isReadingAloud={isReadingAloud}
              onToggleReadAloud={handleToggleReadAloud}
              settings={readAloudSettings}
              onChangeSettings={handleChangeReadAloudSettings}
              language={appLanguage}
              compact
            />

            {/* Fill Template */}
            <button
              type="button"
              onClick={() => { setTemplateTargetPrompt(selectedPrompt); setIsTemplateModalOpen(true); }}
              className="hidden sm:flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors"
              title="מילוי תבנית (Alt+T)"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden lg:inline">מילוי תבנית</span>
            </button>

            {/* Speed Read / Bookmarks / Share compact icons on desktop */}
            <button
              type="button"
              onClick={() => setIsSpeedReadingOpen(true)}
              className="hidden xl:flex min-h-[36px] items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors"
              title="קריאה מהירה (RSVP)"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-500" />
            </button>

            <button
              type="button"
              onClick={() => { setShareTargetPrompt(selectedPrompt); setIsShareModalOpen(true); }}
              className="hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 transition-colors"
              title="שתף פרומפט"
            >
              <Share2 className="w-3.5 h-3.5 text-purple-500" />
            </button>

            {/* Primary Copy Button */}
            <button
              type="button"
              onClick={() => handleCopy(selectedPrompt.content, selectedPrompt.id)}
              className={`min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-0 flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl font-bold text-xs active:scale-95 transition-colors ${
                copiedCardId === selectedPrompt.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
              title="העתק תוכן פרומפט"
              aria-label="העתק תוכן פרומפט"
            >
              {copiedCardId === selectedPrompt.id ? <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 stroke-[3]" /> : <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
              <span className="hidden sm:inline">{copiedCardId === selectedPrompt.id ? 'הועתק!' : 'העתק'}</span>
            </button>
          </div>
        </header>

        {/* Distraction-Free Wide / Narrow Prompt Canvas */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className={`flex-1 w-full mx-auto px-4 sm:px-8 md:px-12 py-6 sm:py-10 lg:py-12 transition-all duration-300 ${
            readingWidth === 'wide' ? 'max-w-6xl' : 'max-w-3xl'
          }`}
        >
          {/* Quiet Metadata Strip */}
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {PLATFORMS[selectedPrompt.platform]?.name || selectedPrompt.platform}
            </span>
            {selectedPrompt.folder && (
              <>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="inline-flex items-center gap-1">
                  <FolderIcon className="w-3.5 h-3.5" />
                  {folders.find(f => f.id === selectedPrompt.folder)?.name || t('nav.noFolder')}
                </span>
              </>
            )}
            {(selectedPrompt.categories || []).map(cId => {
              const cat = categories.find(c => c.id === cId || c.name === cId);
              const color = cat?.color || '#6366f1';
              return (
                <span
                  key={cId}
                  className="text-[11px] px-2 py-0.5 rounded-md font-semibold border"
                  style={{ backgroundColor: `${color}12`, color, borderColor: `${color}30` }}
                >
                  {(cat?.name || cId).replace(/\s*\([^)]*\)/, '')}
                </span>
              );
            })}
            {(selectedPrompt.tags || []).map(tagItem => {
              const tColor = getTagColor(tagItem);
              return (
                <span
                  key={tagItem}
                  className="text-[11px] px-2 py-0.5 rounded-md font-semibold border"
                  style={{ backgroundColor: `${tColor}14`, color: tColor, borderColor: `${tColor}30` }}
                >
                  #{tagItem}
                </span>
              );
            })}
          </div>

          <div className="bg-white dark:bg-[#141416] p-5 sm:p-8 lg:p-12 rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-xs">
            <FormattedPromptView
              content={selectedPrompt.content}
              isFullscreen={true}
              fontSize={readingFontSize}
              showToast={showToast}
            />
          </div>

          {selectedPrompt.exampleOutput && (
            <div className="mt-6 p-5 sm:p-7 bg-indigo-50/50 dark:bg-indigo-950/20 rounded-3xl border border-indigo-100 dark:border-indigo-900/30">
              <div className="flex items-center gap-2 mb-3 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span>תוצאה מופקת לדוגמה (Sample Output)</span>
              </div>
              <div className="text-base font-sans leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap" dir="auto">
                {selectedPrompt.exampleOutput}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    ) : (
      <motion.div
        ref={detailPaneRef}
        key={`prompt-detail-${selectedPrompt.id}`}
        initial={{ opacity: 0, y: 12, x: appLanguage === 'en' ? -18 : 18 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        exit={{ opacity: 0, y: -8, x: appLanguage === 'en' ? 14 : -14 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="flex-1 flex flex-col h-full bg-white dark:bg-[#111] overflow-hidden"
      >
        <div
          ref={detailScrollRef}
          className="flex-1 overflow-y-auto scroll-smooth flex flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8"
        >
        {/* Unified Mobile Top App Bar for Prompt Detail (kept to 3 core actions so title has real room on 375px screens) */}
        <div className="md:hidden flex items-center justify-between px-2.5 py-2 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-md border-b border-slate-100 dark:border-white/5 sticky top-0 z-20 shrink-0 min-h-[54px]">
          <button 
            type="button"
            onClick={() => setSelectedPromptId(null)} 
            className="flex items-center justify-center min-h-[44px] min-w-[44px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl transition-colors active:scale-95 shrink-0"
            title="חזרה לרשימה"
            aria-label="חזרה לרשימה"
          >
            <ChevronRight className="w-5 h-5 rtl:rotate-0 ltr:rotate-180" />
          </button>

          {/* Prompt Header Info */}
          <div className="flex-1 min-w-0 mx-1.5 text-start">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate leading-tight">
              {selectedPrompt.title}
            </h3>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
              <span>{PLATFORMS[selectedPrompt.platform]?.name || selectedPrompt.platform}</span>
              {selectedPrompt.folder && (
                <span>· {folders.find(f => f.id === selectedPrompt.folder)?.name || ''}</span>
              )}
            </div>
          </div>

          {/* Focused 3-Button Action Cluster (Favorite & Reading Mode live in More sheet) */}
          <div className="flex items-center gap-0.5 shrink-0">
            {/* Quick Copy */}
            <button 
              type="button"
              onClick={() => handleCopy(selectedPrompt.content, selectedPrompt.id)}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl transition-all active:scale-95 ${
                copiedCardId === selectedPrompt.id 
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600' 
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
              title="העתק תוכן פרומפט"
              aria-label="העתק תוכן פרומפט"
            >
              {copiedCardId === selectedPrompt.id ? (
                <Check className="w-4.5 h-4.5 text-emerald-500 animate-in zoom-in" />
              ) : (
                <Copy className="w-4.5 h-4.5" />
              )}
            </button>

            {/* Edit (Mobile) */}
            {!selectedPrompt.isReadOnly && (
              <button 
                type="button"
                onClick={() => { setEditingPrompt(selectedPrompt); setIsEditing(true); }} 
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-all active:scale-95"
                title="עריכת פרומפט"
                aria-label="עריכת פרומפט"
              >
                <Edit3 className="w-4.5 h-4.5" />
              </button>
            )}

            {/* Mobile Actions Sheet Trigger (includes Favorite, Reading Mode, Share, Export, Delete) */}
            <button
              type="button"
              onClick={() => setIsMobileDetailActionsOpen(true)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors active:scale-95"
              title="פעולות נוספות"
              aria-label="פעולות נוספות"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        <div className="p-4 sm:p-6 lg:p-8 border-b border-slate-100 dark:border-white/5 flex flex-col md:flex-row md:items-start justify-between gap-4 sm:gap-6 shrink-0">
          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ComplexityScoreBadge content={selectedPrompt.content} title={selectedPrompt.title} variables={selectedPrompt.variables} />
              <span className="text-[10px] px-2 py-0.5 rounded-md font-medium border border-slate-200 dark:border-white/10 text-slate-500">
                {Math.max(1, Math.ceil((selectedPrompt.content.match(/\S+/g) || []).length / 200))} {t('detail.readingTime')}
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider ${PLATFORMS[selectedPrompt.platform]?.bgColor} ${PLATFORMS[selectedPrompt.platform]?.textColor}`}>
                {PLATFORMS[selectedPrompt.platform]?.name || selectedPrompt.platform}
              </span>
              {selectedPrompt.folder && (() => {
                const matchedFolder = folders.find(f => f.id === selectedPrompt.folder);
                const fColor = matchedFolder?.color;
                return (
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center gap-1 border border-transparent"
                    style={fColor ? { backgroundColor: `${fColor}1a`, color: fColor, borderColor: `${fColor}38` } : undefined}
                  >
                    <FolderIcon className="w-3 h-3" />
                    {matchedFolder?.name || t('nav.noFolder')}
                  </span>
                );
              })()}
              {/* Category Badges + Quick Category Toggle in Detail */}
              {(selectedPrompt.categories || []).map(cId => {
                const cat = categories.find(c => c.id === cId || c.name === cId);
                const name = cat?.name || cId;
                const color = cat?.color || '#6366f1';
                return (
                  <span 
                    key={cId} 
                    className="text-[10px] px-2 py-0.5 rounded-md font-bold border inline-flex items-center gap-1"
                    style={{ backgroundColor: `${color}15`, color: color, borderColor: `${color}35` }}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                    <span>{name}</span>
                    {!selectedPrompt.isReadOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextCats = (selectedPrompt.categories || []).filter(c => c !== cId && c !== name);
                          handleSave({ ...selectedPrompt, categories: nextCats });
                          showToast(`הוסר מקטגוריית "${name}"`, 'info');
                        }}
                        className="opacity-60 hover:opacity-100 ms-0.5"
                        title={`הסר מקטגוריית ${name}`}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </span>
                );
              })}
              {!selectedPrompt.isReadOnly && categories.length > 0 && (
                <div className="relative inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => { setIsDetailCategoryMenuOpen(prev => !prev); setIsAddingDetailTag(false); }}
                    className="text-[10px] px-2 py-0.5 rounded-md font-bold border border-dashed border-slate-300 dark:border-white/15 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-400 inline-flex items-center gap-1 transition-colors"
                    title="שייך לקטגוריה"
                  >
                    <Layers className="w-2.5 h-2.5" />
                    <span>+ קטגוריה</span>
                  </button>
                  {isDetailCategoryMenuOpen && (
                    <div className="absolute top-full start-0 mt-1.5 p-2 rounded-xl bg-white dark:bg-[#1f1f1f] border border-slate-200 dark:border-white/15 shadow-xl flex flex-wrap gap-1 z-30 min-w-[210px]">
                      {categories.map(cat => {
                        const isAssigned = (selectedPrompt.categories || []).includes(cat.id) || (selectedPrompt.categories || []).includes(cat.name);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              const current = selectedPrompt.categories || [];
                              const next = isAssigned
                                ? current.filter(c => c !== cat.id && c !== cat.name)
                                : [...current, cat.id];
                              handleSave({ ...selectedPrompt, categories: next });
                              showToast(isAssigned ? `הוסר מקטגוריית "${cat.name}"` : `שויך לקטגוריית "${cat.name}"`, isAssigned ? 'info' : 'success');
                            }}
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg border transition-all ${
                              isAssigned ? 'ring-1 ring-indigo-500' : 'opacity-75 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: `${cat.color}18`, color: cat.color, borderColor: `${cat.color}40` }}
                          >
                            {isAssigned && <Check className="w-2.5 h-2.5" />}
                            <span>{cat.name}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setIsDetailCategoryMenuOpen(false)}
                        className="w-full text-end text-[10px] font-bold text-slate-400 hover:text-slate-600 pt-1"
                      >
                        סגור
                      </button>
                    </div>
                  )}
                </div>
              )}
              {/* Public/Private Status Badge */}
              {selectedPrompt.isPublic ? (
                <button
                  type="button"
                  onClick={() => { setShareTargetPrompt(selectedPrompt); setIsShareModalOpen(true); }}
                  className="text-[10px] px-2 py-0.5 rounded-md font-bold border bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300/40 inline-flex items-center gap-1 hover:bg-emerald-100 transition-colors" 
                  title="פורסם לקהילה (לחץ לניהול שיתוף)"
                >
                  <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>ציבורי בקהילה</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setShareTargetPrompt(selectedPrompt); setIsShareModalOpen(true); }}
                  className="text-[10px] px-2 py-0.5 rounded-md font-bold border bg-slate-100 dark:bg-white/5 text-slate-500 border-slate-200 dark:border-white/10 inline-flex items-center gap-1 hover:bg-slate-200 transition-colors" 
                  title="פרומפט פרטי (לחץ לשיתוף או פרסום)"
                >
                  <Lock className="w-3 h-3 text-slate-400" />
                  <span>פרטי (לחץ לשיתוף)</span>
                </button>
              )}
              {(selectedPrompt.tags || []).map(tagItem => {
                const tColor = getTagColor(tagItem);
                return (
                  <span key={tagItem} className="text-[10px] px-2 py-0.5 rounded-md font-bold border inline-flex items-center gap-1" style={{ backgroundColor: `${tColor}15`, color: tColor, borderColor: `${tColor}35` }}>
                    <span>#{tagItem}</span>
                    {!selectedPrompt.isReadOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextTags = (selectedPrompt.tags || []).filter(t => t !== tagItem);
                          handleSave({ ...selectedPrompt, tags: nextTags });
                          showToast(`התגית #${tagItem} הוסרה`, 'info');
                        }}
                        className="opacity-60 hover:opacity-100"
                        title={`הסר תגית #${tagItem}`}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </span>
                );
              })}
              {!selectedPrompt.isReadOnly && (
                isAddingDetailTag ? (
                  <span className="inline-flex items-center gap-1 bg-slate-50 dark:bg-white/5 border border-purple-300 dark:border-purple-700 rounded-md px-1.5 py-0.5">
                    <input
                      type="text"
                      value={detailTagInput}
                      onChange={(e) => setDetailTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = detailTagInput.replace(/^#/, '').trim();
                          if (clean && !(selectedPrompt.tags || []).some(t => t.toLowerCase() === clean.toLowerCase())) {
                            handleSave({ ...selectedPrompt, tags: [...(selectedPrompt.tags || []), clean] });
                            showToast(`התגית #${clean} נוספה לפרומפט`, 'success');
                          }
                          setDetailTagInput('');
                          setIsAddingDetailTag(false);
                        } else if (e.key === 'Escape') {
                          setDetailTagInput('');
                          setIsAddingDetailTag(false);
                        }
                      }}
                      placeholder="תגית חדשה..."
                      autoFocus
                      className="w-24 bg-transparent text-[10px] text-slate-800 dark:text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const clean = detailTagInput.replace(/^#/, '').trim();
                        if (clean && !(selectedPrompt.tags || []).some(t => t.toLowerCase() === clean.toLowerCase())) {
                          handleSave({ ...selectedPrompt, tags: [...(selectedPrompt.tags || []), clean] });
                          showToast(`התגית #${clean} נוספה לפרומפט`, 'success');
                        }
                        setDetailTagInput('');
                        setIsAddingDetailTag(false);
                      }}
                      className="text-[10px] font-bold text-purple-600 dark:text-purple-400"
                    >
                      הוסף
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDetailTagInput(''); setIsAddingDetailTag(false); }}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setIsAddingDetailTag(true); setIsDetailCategoryMenuOpen(false); }}
                    className="text-[10px] px-2 py-0.5 rounded-md font-bold border border-dashed border-slate-300 dark:border-white/15 text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 hover:border-purple-400 inline-flex items-center gap-1 transition-colors"
                    title="הוסף תגית לפרומפט"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>תגית</span>
                  </button>
                )
              )}
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight break-words">{selectedPrompt.title}</h1>
              {selectedPrompt.isReadOnly && (
                <span className="flex items-center gap-1 text-[11px] font-bold px-2 py-1 bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 rounded-lg whitespace-nowrap">
                  <Lock className="w-3 h-3" />
                  קריאה בלבד
                </span>
              )}
            </div>
            <div className="flex md:hidden items-center gap-2 pt-1 flex-wrap">
              <button
                type="button"
                onClick={() => setIsQuickFillDrawerOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/50 text-xs font-bold transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>מילוי משתנים</span>
                {selectedPromptVariables.length > 0 && (
                  <span className="tabular-nums font-mono text-[11px]">
                    ({selectedPromptVariables.length})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  setCoachTarget({
                    id: selectedPrompt.id,
                    title: selectedPrompt.title,
                    content: selectedPrompt.content,
                    platform: selectedPrompt.platform,
                  })
                }
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30 text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>מאמן AI</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const filename = exportPromptToJson(selectedPrompt, folders, categories);
                  showToast(`יוצא בהצלחה ל-JSON (${filename})`, 'success');
                }}
                className="min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 text-xs font-bold transition-colors whitespace-nowrap"
                title="ייצא פרומפט זה לקובץ JSON"
              >
                <FileCode className="w-3.5 h-3.5 text-amber-500" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const filename = exportPromptToMarkdown(selectedPrompt, folders, categories);
                  showToast(`יוצא בהצלחה ל-Markdown (${filename})`, 'success');
                }}
                className="min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 text-xs font-bold transition-colors whitespace-nowrap"
                title="ייצא פרומפט זה לקובץ Markdown"
              >
                <FileText className="w-3.5 h-3.5 text-sky-500" />
                <span>MD</span>
              </button>
              <ReadAloudControls
                isReadingAloud={isReadingAloud}
                onToggleReadAloud={handleToggleReadAloud}
                settings={readAloudSettings}
                onChangeSettings={handleChangeReadAloudSettings}
                language={appLanguage}
                compact
              />
            </div>
          </div>
          
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {/* 1. Primary Action: Copy Prompt */}
            <button 
              type="button"
              onClick={() => handleCopy(selectedPrompt.content, selectedPrompt.id)} 
              className={`min-h-[38px] flex items-center gap-1.5 px-4 py-2 active:scale-98 text-white rounded-xl font-bold text-xs sm:text-sm shadow-xs transition-all whitespace-nowrap ${
                copiedCardId === selectedPrompt.id
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
              title="העתק תוכן פרומפט ללוח"
            >
              {copiedCardId === selectedPrompt.id ? <Check className="w-4 h-4 stroke-[3]" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCardId === selectedPrompt.id ? 'הועתק!' : 'העתק ללוח'}</span>
            </button>

            {/* 2. Edit */}
            {!selectedPrompt.isReadOnly && (
              <button 
                type="button"
                onClick={() => { setEditingPrompt(selectedPrompt); setIsEditing(true); }} 
                className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap"
                title="ערוך פרומפט"
              >
                <Edit3 className="w-4 h-4 text-slate-500" />
                <span>עריכה</span>
              </button>
            )}

            {/* 3. Quick Run in Sandbox */}
            <button 
              type="button"
              onClick={() => handleQuickTest(selectedPrompt)} 
              className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap"
              title="בדוק והרץ את הפרומפט ב-Playground"
            >
              <Play className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>הרץ</span>
            </button>

            {/* 3b. AI Prompt Coach (Rubric + Word Diff) */}
            <button
              type="button"
              onClick={() =>
                setCoachTarget({
                  id: selectedPrompt.id,
                  title: selectedPrompt.title,
                  content: selectedPrompt.content,
                  platform: selectedPrompt.platform,
                })
              }
              className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-2 border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 hover:bg-amber-100 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap"
              title="אבחון רובריקה ושכתוב עם השוואת Diff"
            >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>מאמן AI</span>
            </button>

            {/* Contextual Quick-Fill Trigger — only surfaced inline when variables exist */}
            {selectedPromptVariables.length > 0 && (
              <button 
                type="button"
                onClick={() => setIsQuickFillDrawerOpen(true)} 
                className="min-h-[38px] flex items-center gap-1.5 px-3 py-2 border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/70 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap"
                title="מגירת מילוי מהיר של משתנים ותצוגה מקדימה לפני העתקה"
              >
                <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>משתנים</span>
                <span className="text-[11px] font-mono tabular-nums">({selectedPromptVariables.length})</span>
              </button>
            )}

            {/* 4. Clean Workspace Focus Mode Toggle */}
            <button
              type="button"
              onClick={toggleCleanFocusMode}
              aria-pressed={isCleanFocusMode}
              className={`min-h-[38px] flex items-center gap-1.5 px-3 py-2 rounded-xl border font-bold text-xs transition-all whitespace-nowrap ${
                isCleanFocusMode
                  ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                  : 'border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300'
              }`}
              title="מצב מיקוד נקי (Alt+F) — מסתיר פאנלים משניים"
            >
              <Focus className="w-4 h-4" />
              <span className="hidden xl:inline">{isCleanFocusMode ? 'יציאה ממיקוד' : 'מיקוד'}</span>
            </button>

            {/* 5. Consolidated Power Tools Overflow Menu */}
            <div className="relative" ref={detailMoreMenuRef}>
              <button 
                type="button"
                onClick={() => setIsDetailMoreMenuOpen(!isDetailMoreMenuOpen)}
                aria-expanded={isDetailMoreMenuOpen}
                aria-haspopup="menu"
                className={`min-h-[38px] min-w-[38px] flex items-center justify-center gap-1 px-2.5 rounded-xl border transition-all text-xs font-bold ${
                  isDetailMoreMenuOpen 
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white' 
                    : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300'
                }`}
                title="כלים נוספים, שיתוף, ייצוא והיסטוריה"
                aria-label="כלים נוספים לפרומפט"
              >
                <MoreHorizontal className="w-4 h-4" />
                <span className="hidden xl:inline">עוד</span>
              </button>

              {isDetailMoreMenuOpen && (
                <div 
                  role="menu"
                  className="absolute end-0 top-full mt-1.5 w-64 max-h-[75vh] overflow-y-auto bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl p-1.5 z-50 space-y-0.5 text-start text-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-3 py-1 text-[11px] font-bold text-slate-400">
                    עבודה ואיטרציה
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setIsQuickFillDrawerOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>מילוי משתנים מהיר</span>
                    <SlidersHorizontal className="w-4 h-4 text-indigo-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setIsReadingMode(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>מצב קריאה רחב (Focus)</span>
                    <BookOpen className="w-4 h-4 text-indigo-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { handleToggleReadAloud(); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>{isReadingAloud ? 'עצור הקראה קולית' : 'הקראה קולית'}</span>
                    {isReadingAloud ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-indigo-500" />}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setQuickReminderPrompt(selectedPrompt); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>{selectedPrompt.reminder ? 'ערוך תזכורת פעילה' : 'הגדר תזכורת למשימה'}</span>
                    <Bell className={`w-4 h-4 ${selectedPrompt.reminder ? 'text-amber-500 fill-amber-500' : 'text-slate-400'}`} />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setIsVersionDrawerOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <span>היסטוריית גרסאות ושחזור</span>
                      {selectedPrompt.history && selectedPrompt.history.length > 0 && (
                        <span className="text-[10px] font-mono tabular-nums text-amber-600 dark:text-amber-400 font-bold">
                          ({selectedPrompt.history.length})
                        </span>
                      )}
                    </span>
                    <History className="w-4 h-4 text-amber-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setVersionDiffPrompt(selectedPrompt); setIsVersionDiffOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>השוואת גרסאות חזותית (Diff)</span>
                    <GitFork className="w-4 h-4 text-indigo-500" />
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-white/10" />
                  <div className="px-3 py-1 text-[11px] font-bold text-slate-400">
                    שיתוף וייצוא
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      setIsDetailMoreMenuOpen(false);
                      try {
                        const { shortUrl } = await createQuickShortShareLink(selectedPrompt);
                        const ok = await copyTextToClipboard(shortUrl);
                        if (ok) {
                          showToast(`קישור ציבורי מקוצר הועתק ללוח (${shortUrl.replace(/^https?:\/\//, '')})`, 'success');
                        } else {
                          showToast(`קישור ציבורי מקוצר: ${shortUrl}`, 'info');
                        }
                      } catch {
                        showToast('לא ניתן היה ליצור קישור מקוצר כרגע', 'error');
                      }
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold transition-colors"
                  >
                    <span>שיתוף מהיר (קישור מקוצר)</span>
                    <Link2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setShareTargetPrompt(selectedPrompt); setIsShareModalOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>שיתוף והגדרות קהילה</span>
                    <Share2 className="w-4 h-4 text-purple-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const filename = exportPromptToJson(selectedPrompt, folders, categories);
                      setIsDetailMoreMenuOpen(false);
                      showToast(`הפרומפט יוצא ל-JSON (${filename})`, 'success');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>ייצוא ל-JSON</span>
                    <FileCode className="w-4 h-4 text-amber-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const filename = exportPromptToMarkdown(selectedPrompt, folders, categories);
                      setIsDetailMoreMenuOpen(false);
                      showToast(`הפרומפט יוצא ל-Markdown (${filename})`, 'success');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>ייצוא ל-Markdown</span>
                    <FileText className="w-4 h-4 text-sky-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { handleExportPDF(selectedPrompt); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>ייצוא מסמך PDF</span>
                    <FileDown className="w-4 h-4 text-red-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setExportingPrompt(selectedPrompt); setIsExportModalOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>ייצוא כרטיס תמונה (PNG)</span>
                    <Camera className="w-4 h-4 text-indigo-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setQrTargetPrompt(selectedPrompt); setIsQrModalOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>קוד QR לשיתוף במובייל</span>
                    <QrCode className="w-4 h-4 text-indigo-500" />
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-white/10" />
                  <div className="px-3 py-1 text-[11px] font-bold text-slate-400">
                    כלים מתקדמים וניהול
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { handleDuplicate(selectedPrompt); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>שכפל פרומפט</span>
                    <CopyPlus className="w-4 h-4 text-blue-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setMoveTargetId(selectedPrompt.id); setIsMoveModalOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>העבר לתיקייה</span>
                    <FolderOpen className="w-4 h-4 text-amber-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setRemixTargetPrompt(selectedPrompt); setIsRemixOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>רמיקס ושדרוג AI (Remix)</span>
                    <Wand2 className="w-4 h-4 text-purple-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setDeveloperCodePrompt(selectedPrompt); setIsDeveloperCodeOpen(true); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>קוד מפתחים ו-SDK (Python / TS)</span>
                    <Code2 className="w-4 h-4 text-emerald-500" />
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { handleSave({...selectedPrompt, isReadOnly: !selectedPrompt.isReadOnly}); setIsDetailMoreMenuOpen(false); }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <span>{selectedPrompt.isReadOnly ? 'בטל נעילה' : 'נעל לקריאה בלבד'}</span>
                    {selectedPrompt.isReadOnly ? <Unlock className="w-4 h-4 text-emerald-500" /> : <Lock className="w-4 h-4 text-slate-400" />}
                  </button>

                  <div className="pt-1 mt-1 border-t border-slate-100 dark:border-white/10">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setPromptToDelete(selectedPrompt.id); setIsDetailMoreMenuOpen(false); }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 font-bold transition-colors"
                    >
                      <span>מחק פרומפט</span>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Close Detail Panel */}
            <button 
              type="button"
              onClick={() => setSelectedPromptId(null)} 
              className="min-h-[38px] min-w-[38px] flex items-center justify-center border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors" 
              title="סגור תצוגה מקדימה"
              aria-label="סגור תצוגה מקדימה"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
                    </div>

                    <div className="px-6 lg:px-8 py-3 bg-slate-50/50 dark:bg-white/5 border-b border-slate-100 dark:border-white/5 shrink-0 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-4 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        <motion.div key={selectedPrompt.useCount} initial={{ scale: 1.5, color: "#3b82f6" }} animate={{ scale: 1, color: "inherit" }} transition={{ duration: 0.3 }} className="flex items-center gap-1.5"><Activity className="w-4 h-4 text-blue-500"/> שימושים: {selectedPrompt.useCount || 0}</motion.div>
                        {selectedPrompt.lastUsedAt && <div className="flex items-center gap-1.5"><History className="w-4 h-4 text-emerald-500"/> שימוש אחרון: {new Date(selectedPrompt.lastUsedAt).toLocaleDateString('he-IL')}</div>}
                      </div>

                      {/* Live Token & Character Count Indicator */}
                      <div
                        className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-medium tabular-nums"
                        title={`הערכת טוקנים רב-לשונית · ${selectedPromptMetrics.nonWhitespaceChars.toLocaleString()} תווים ללא רווחים · ${selectedPromptMetrics.lineCount} שורות`}
                        aria-live="polite"
                      >
                        <Calculator className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                          ~{selectedPromptMetrics.estimatedTokens.toLocaleString()}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">טוקנים</span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-100">
                          {selectedPromptMetrics.charCount.toLocaleString()}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">תווים</span>
                        <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                        <span className="hidden sm:inline font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {selectedPromptMetrics.wordCount.toLocaleString()}
                        </span>
                        <span className="hidden sm:inline text-slate-500 dark:text-slate-400">מילים</span>
                      </div>
                    </div>
                    {showHistory && selectedPrompt.history && selectedPrompt.history.length > 0 ? (
                      
                      <div className="flex-1 flex flex-col p-4 md:p-6 bg-slate-50 dark:bg-[#0a0a0a] overflow-hidden relative">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 shrink-0 bg-white dark:bg-[#111] p-4 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm">
                          <div className="flex items-center gap-2">
                            <History className="w-5 h-5 text-amber-500" />
                            <span className="font-bold text-slate-700 dark:text-slate-300">היסטוריית גרסאות</span>
                          </div>
                          
                          <div className="flex flex-col md:flex-row items-center gap-3">
                            <select 
                              value={historyIndex} 
                              onChange={e => setHistoryIndex(Number(e.target.value))}
                              className="text-xs bg-slate-50 dark:bg-white/5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 outline-none text-slate-700 dark:text-slate-300 font-mono"
                            >
                              {selectedPrompt.history.map((h, i) => (
                                <option key={i} value={i}>{h.versionName ? `[${h.versionName}] ` : ""}גרסה ישנה: {new Date(h.updatedAt).toLocaleString("he-IL")}</option>
                              ))}
                            </select>
                            <span className="text-slate-400 text-xs px-2 font-bold">מול</span>
                            <select 
                              value={historyCompareIndex} 
                              onChange={e => setHistoryCompareIndex(Number(e.target.value))}
                              className="text-xs bg-slate-50 dark:bg-white/5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 outline-none text-slate-700 dark:text-slate-300 font-mono"
                            >
                              <option value={-1}>{selectedPrompt.currentVersionName ? `[${selectedPrompt.currentVersionName}] ` : ""}גרסה נוכחית (היום)</option>
                              {selectedPrompt.history.map((h, i) => (
                                <option key={i} value={i}>{h.versionName ? `[${h.versionName}] ` : ""}גרסה ישנה: {new Date(h.updatedAt).toLocaleString("he-IL")}</option>
                              ))}
                            </select>
                            
                            <button 
                              onClick={() => {
                                if(selectedPrompt.history![historyIndex]) handleSave({...selectedPrompt, content: selectedPrompt.history![historyIndex].content});
                                setShowHistory(false);
                                showToast('הפרומפט שוחזר לגרסה הקודמת בהצלחה', 'success');
                              }}
                              className="ms-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-colors"
                            >
                              שחזר לצד ימין
                            </button>
                          </div>
                        </div>
                        
                        <div className="text-xs font-bold text-slate-500 mb-2 shrink-0 px-1">
                          השוואה בין {historyCompareIndex === -1 ? "הגרסה הנוכחית" : `${selectedPrompt.history[historyCompareIndex]?.versionName ? `[${selectedPrompt.history[historyCompareIndex]?.versionName}]` : ""} גרסה מתאריך ${new Date(selectedPrompt.history[historyCompareIndex]?.updatedAt || Date.now()).toLocaleDateString('he-IL')}`} (שמאל) ל{selectedPrompt.history[historyIndex]?.versionName ? `[${selectedPrompt.history[historyIndex]?.versionName}] ` : ""}גרסה מתאריך {new Date(selectedPrompt.history[historyIndex]?.updatedAt || Date.now()).toLocaleDateString('he-IL')} (ימין)
                        </div>
                        <DiffViewer 
                          oldText={selectedPrompt.history[historyIndex]?.content || ''} 
                          newText={historyCompareIndex === -1 ? selectedPrompt.content : (selectedPrompt.history[historyCompareIndex]?.content || '')} 
                        />
                      </div>
                    ) : (
                      <div className="flex-1 p-6 lg:p-8 bg-slate-50 dark:bg-[#0a0a0a] selection:bg-blue-200 dark:selection:bg-blue-900/50 flex flex-col 2xl:flex-row gap-8">
                        <div className={`flex-1 flex flex-col min-w-0 ${isCleanFocusMode ? 'max-w-4xl mx-auto w-full' : ''}`}>
                        {!isCleanFocusMode && selectedPrompt.lastUsedAt && differenceInDays(new Date(), new Date(selectedPrompt.lastUsedAt)) > 30 && (
                          <div className="mb-4 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 rounded-xl flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" />
                            <div className="text-sm text-amber-800 dark:text-amber-400">
                              <span className="font-bold">שים לב:</span> לא עשית שימוש בפרומפט זה מעל ל-30 ימים. 
                              שקול לארכב או למחוק פרומפטים שאינם רלוונטיים כדי לשמור על סביבת העבודה מסודרת.
                            </div>
                          </div>
                        )}

                          {/* Interactive Prompt Task Reminder Banner */}
                          {selectedPrompt.reminder && (
                            <div className={`mb-6 p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs transition-all ${
                              selectedPrompt.reminder.isCompleted
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
                                : new Date(selectedPrompt.reminder.dateTime) < new Date()
                                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
                                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60'
                            }`}>
                              <div className="flex items-start sm:items-center gap-3 min-w-0">
                                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                  selectedPrompt.reminder.isCompleted
                                    ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'
                                    : new Date(selectedPrompt.reminder.dateTime) < new Date()
                                      ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 animate-pulse'
                                      : 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400'
                                }`}>
                                  <Bell className="w-5 h-5" />
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-black text-slate-900 dark:text-white">
                                      {selectedPrompt.reminder.isCompleted
                                        ? 'משימת תזכורת הושלמה'
                                        : new Date(selectedPrompt.reminder.dateTime) < new Date()
                                          ? 'תזכורת באיחור!'
                                          : 'תזכורת עבודה מתוזמנת'}
                                    </span>
                                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                      selectedPrompt.reminder.priority === 'urgent'
                                        ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                                        : selectedPrompt.reminder.priority === 'high'
                                          ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
                                          : 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300'
                                    }`}>
                                      {selectedPrompt.reminder.priority === 'urgent' ? 'דחוף ⚡' : selectedPrompt.reminder.priority === 'high' ? 'עדיפות גבוהה' : 'עדיפות רגילה'}
                                    </span>
                                  </div>

                                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 flex items-center gap-2 flex-wrap">
                                    <span className="flex items-center gap-1 font-mono font-bold">
                                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                                      {new Date(selectedPrompt.reminder.dateTime).toLocaleDateString('he-IL', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
                                      {' בשעה '}
                                      {new Date(selectedPrompt.reminder.dateTime).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    {selectedPrompt.reminder.note && (
                                      <span className="text-slate-500 dark:text-slate-400 truncate italic">
                                        — &quot;{selectedPrompt.reminder.note}&quot;
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const current = selectedPrompt.reminder!;
                                    const updated = { ...current, isCompleted: !current.isCompleted };
                                    handleSaveReminder(selectedPrompt.id, updated);
                                    showToast(updated.isCompleted ? 'התזכורת סומנה כהושלמה!' : 'התזכורת הוחזרה למצב פעיל', 'success');
                                  }}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                                    selectedPrompt.reminder.isCompleted
                                      ? 'bg-white dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-50'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                                  }`}
                                >
                                  {selectedPrompt.reminder.isCompleted ? 'בטל השלמה' : 'סמן כהושלם ✓'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setQuickReminderPrompt(selectedPrompt)}
                                  className="px-3 py-1.5 bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors"
                                >
                                  ערוך
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSaveReminder(selectedPrompt.id, null);
                                    showToast('התזכורת הוסרה בהצלחה', 'info');
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                  title="מחק תזכורת"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Contextual Quick-Fill Variables Prompt Strip when placeholders exist */}
                          {selectedPromptVariables.length > 0 && (
                            <div className="mb-4 px-4 py-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/50 flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0 flex items-center gap-2.5 text-xs">
                                <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    זוהו {selectedPromptVariables.length} משתנים להחלפה
                                  </span>
                                  <span className="text-slate-500 dark:text-slate-400 ms-2 hidden sm:inline font-mono">
                                    {selectedPromptVariables.slice(0, 3).map(v => v.syntaxSample).join(' · ')}
                                    {selectedPromptVariables.length > 3 ? ` · +${selectedPromptVariables.length - 3}` : ''}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setIsQuickFillDrawerOpen(true)}
                                className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>מלא והעתק</span>
                              </button>
                            </div>
                          )}

                          {/* App-like Document Canvas Card for Prompt Content */}
                          <div className="bg-white dark:bg-[#151515] p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-white/5 shadow-xs mb-6">
                            <FormattedPromptView
                              content={selectedPrompt.content}
                              isFullscreen={isFullscreen}
                              showToast={showToast}
                            />
                          </div>

                          {/* AI Quality Insight Widget — hidden in Clean Focus Mode */}
                          {!isCleanFocusMode && (
                            <div className="mb-6">
                              <AiQualityInsight
                                prompt={selectedPrompt}
                                onApplyImprovement={(improved) => {
                                  handleSave({ ...selectedPrompt, content: improved });
                                  showToast('גרסת ה-AI המשופרת הוחלה על הפרומפט בהצלחה! ✨', 'success');
                                }}
                                onShowToast={showToast}
                              />
                            </div>
                          )}

                        {selectedPrompt.exampleOutput && (
                          <div className="mb-6 p-5 bg-gradient-to-br from-indigo-50/60 to-purple-50/30 dark:from-indigo-950/20 dark:to-purple-950/10 rounded-3xl border border-indigo-100 dark:border-indigo-900/30">
                            <div className="flex items-center gap-2 mb-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                              <Sparkles className="w-4 h-4 text-indigo-500" />
                              <span>תוצאה מופקת לדוגמה (Sample Output)</span>
                            </div>
                            <div className="text-sm font-sans leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap" dir="auto">
                              {selectedPrompt.exampleOutput}
                            </div>
                          </div>
                        )}
                        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-white/10">
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t('detail.quickNotes')}</label>
                          <textarea
                            value={selectedPrompt.notes || ''}
                            onChange={(e) => {
                              const newPrompts = prompts.map(p => p.id === selectedPrompt.id ? {...p, notes: e.target.value} : p);
                              setPrompts(newPrompts); // Optimistic UI update
                            }}
                            onBlur={(e) => handleSave({...selectedPrompt, notes: e.target.value})}
                            placeholder={t('detail.notesPlaceholder')}
                            className="w-full bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/50 text-sm text-slate-900 dark:text-white resize-y min-h-[80px]"
                            dir="auto"
                          />
                        </div>
                        {!isCleanFocusMode && (
                          <RecommendationsSection
                            prompts={prompts}
                            currentPromptId={selectedPrompt.id}
                            onSelectPrompt={(id) => {
                              setSelectedPromptId(id);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            onCopyPrompt={handleCopy}
                            copiedPromptId={copiedCardId}
                            onQuickTest={(p) => {
                              setSelectedPromptId(p.id);
                              setTimeout(() => {
                                const startBtn = document.getElementById('start-test-btn');
                                startBtn?.click();
                              }, 250);
                            }}
                          />
                        )}
                      </div>
                      
                      {/* Right Sidebar Sandbox — hidden in Clean Focus Mode */}
                      {!isCleanFocusMode && (
                        <div className="w-full 2xl:w-[400px] shrink-0 border border-slate-200 dark:border-white/10 rounded-2xl bg-white dark:bg-[#111] shadow-sm flex flex-col mt-8 2xl:mt-0 2xl:sticky 2xl:top-0 2xl:h-[calc(100vh-140px)]">
                           <div className="p-4 border-b border-slate-200 dark:border-white/10 font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                             <Bot className="w-4 h-4 text-indigo-500" /> Chat Sandbox
                           </div>
                           <div className="flex-1 overflow-y-auto p-4">
                             <PromptTester 
                                prompt={selectedPrompt} 
                                onUpdate={handleSave} 
                                onChain={(text) => setChainingText(text)}
                                nextPromptName={selectedPrompt.chainNextPromptId ? prompts.find(p => p.id === selectedPrompt.chainNextPromptId)?.title : undefined}
                                onAutoChain={(text) => {
                                   if (selectedPrompt.chainNextPromptId) {
                                      setChainingText(text);
                                      const nextP = prompts.find(p => p.id === selectedPrompt.chainNextPromptId);
                                      if (nextP) {
                                        // Directly move to the next prompt and append chaining text
                                        const newContent = nextP.content + "\n\n[קלט מהפרומפט הקודם]:\n" + text;
                                        setSelectedPromptId(nextP.id);
                                        setIsEditing(false);
                                        setSmartVarsText(newContent);
                                        setChainingText(null);
                                      }
                                   }
                                }}
                              />
                           </div>
                        </div>
                      )}
                      
                    </div>
                  )}

                  <QuickFillVariablesDrawer
                    isOpen={isQuickFillDrawerOpen}
                    onClose={() => setIsQuickFillDrawerOpen(false)}
                    prompt={selectedPrompt}
                    onCopyFilled={(filledText) => {
                      handleCopy(filledText, selectedPrompt.id);
                    }}
                    onRunFilled={(filledText) => {
                      handleQuickTest({ ...selectedPrompt, content: filledText });
                    }}
                  />
                  </div>
                </motion.div>
              )
            ) : (
              <motion.div key="empty" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="flex-1 hidden xl:flex items-center justify-center p-8 bg-slate-50/50 dark:bg-[#0a0a0a]">
                <div className="text-center space-y-4">
                  <div className="flex justify-center">
                    <BrandLogo size="lg" />
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">PandaPrompt</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm">בחר פרומפט מהרשימה כדי לצפות בו או לערוך אותו, או צור פרומפט חדש.</p>
                </div>
              </motion.div>
            )}
</AnimatePresence>
          </>
        )}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      {!isReadingMode && !isEditing && (
        <MobileBottomNav 
          currentView={currentView}
          language={appLanguage}
          setCurrentView={(v) => {
            setSelectedPromptId(null);
            setIsEditing(false);
            setCurrentView(v);
          }}
          onOpenNewEditor={handleOpenNewEditor}
          onOpenProfile={() => {
            setSelectedPromptId(null);
            setIsEditing(false);
            setCurrentView("profile");
          }}
        />
      )}

      <FloatingActionBar 
        selectedCount={selectedIds.length}
        onCopyList={handleCopyList}
        onClear={() => setSelectedIds([])}
        onDelete={handleBulkDelete}
        onMove={() => { setMoveTargetId(null); setIsMoveModalOpen(true); }}
        onExport={handleBulkExport}
        onExportPdf={() => handleOpenBatchExport(undefined, selectedIds)}
        onRename={() => setIsBulkRenameModalOpen(true)}
        onCompare={() => setShowCompare(true)}
        onTag={() => setIsBulkTagModalOpen(true)}
      />
      <CommandPalette 
        isOpen={isPaletteOpen || !!chainingText}
        setIsOpen={(open) => {
           if (!open) { setIsPaletteOpen(false); setChainingText(null); }
           else setIsPaletteOpen(true);
        }}
        prompts={prompts}
        folders={folders}
        selectedPrompt={selectedPrompt || null}
        allTags={allTags}
        isDark={isDarkCurrent}
        isFocusMode={isCleanFocusMode}
        onSelectPrompt={(id) => { 
          const p = prompts.find(pr => pr.id === id);
          if (chainingText && p) {
             const newContent = p.content + "\n\n[קלט מהפרומפט הקודם]:\n" + chainingText;
             setSmartVarsText(newContent);
             setChainingText(null);
          } else {
             setSelectedPromptId(id); 
             setIsEditing(false);
             setCurrentView("library");
          }
        }}
        onSelectFolder={(id) => { setSelectedFolder(id); setCurrentView("library"); }}
        onSelectTag={(tag) => {
          setSelectedTags([tag]);
          setTagFilter(tag);
          setSelectedFolder("all");
          setCurrentView("library");
          showToast(`סינון לפי תגית #${tag}`, "info");
        }}
        onCreatePrompt={() => { setEditingPrompt({}); setIsEditing(true); setSelectedPromptId(null); setCurrentView("library"); }}
        onNavigateView={(view, opts) => {
          if (view === 'community') {
            setCommunityInitialTab(opts?.communityTab || 'discover');
          }
          setCurrentView(view as any);
        }}
        onOpenCoach={() => {
          const target = selectedPrompt || prompts[0];
          if (target) {
            setCoachTarget({
              id: target.id,
              title: target.title,
              content: target.content,
              platform: target.platform,
            });
          } else {
            showToast("צור פרומפט ראשון כדי להפעיל את מאמן ה-AI", "info");
          }
        }}
        onToggleTheme={() => setThemeMode(isDarkCurrent ? 'light' : 'dark')}
        onToggleFocusMode={toggleCleanFocusMode}
        onCopyPrompt={handleCopy}
      />

      {/* AI Prompt Coach Modal (Rubric + Word-Level Diff) */}
      <PromptOptimizerModal
        isOpen={!!coachTarget}
        onClose={() => setCoachTarget(null)}
        originalPrompt={coachTarget?.content || ''}
        promptTitle={coachTarget?.title || ''}
        platform={coachTarget?.platform || 'general'}
        language={appLanguage}
        onApply={(optimizedContent, suggestedVariables) => {
          if (coachTarget?.id) {
            const existing = prompts.find(p => p.id === coachTarget.id);
            if (existing) {
              handleSave({
                ...existing,
                content: optimizedContent,
                variables: suggestedVariables && suggestedVariables.length > 0 ? suggestedVariables : existing.variables,
                isAIOptimized: true,
              });
              showToast(`הפרומפט "${existing.title}" שופר ונשמרה גרסה קודמת בהיסטוריה`, "success");
              return;
            }
          }
          setEditingPrompt({
            title: coachTarget?.title || 'פרומפט משופר',
            content: optimizedContent,
            platform: coachTarget?.platform || 'General',
            variables: suggestedVariables,
            isAIOptimized: true,
          });
          setIsEditing(true);
          setCurrentView("library");
          showToast("השכתוב הועבר לעורך הפרומפטים", "success");
        }}
        onSaveAsNew={(title, content, suggestedVariables) => {
          handleSave({
            title,
            content,
            platform: coachTarget?.platform || 'General',
            variables: suggestedVariables,
            tags: ['מאמן-AI', 'משופר'],
            isAIOptimized: true,
          });
          showToast(`נשמר כפרומפט חדש: "${title}"`, "success");
        }}
      />
      
      
      {/* Draft Modal */}
      <AnimatePresence>
        {showDraftModal && draftData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-[#111] rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-slate-200 dark:border-white/10"
              dir="rtl"
            >
              <h3 className="text-xl font-bold mb-2 flex items-center gap-2"><Save className="w-5 h-5 text-indigo-500" /> שחזור טיוטה</h3>
              <p className="text-sm text-slate-500 mb-6">מצאנו טיוטה שלא נשמרה. האם תרצה לשחזר אותה או למחוק?</p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    localStorage.removeItem('prompt_draft');
                    setShowDraftModal(false);
                    setDraftData(null);
                  }}
                  className="px-4 py-2 text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors font-bold text-sm"
                >
                  מחק טיוטה
                </button>
                <button
                  onClick={() => {
                    setEditingPrompt(draftData);
                    setIsEditing(true);
                    setSelectedPromptId(null);
                    setShowDraftModal(false);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors font-bold text-sm shadow-md"
                >
                  שחזר
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      
      {/* Shared Prompt View */}
      <AnimatePresence>
        {sharedPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-[#111] rounded-3xl flex flex-col w-full max-w-2xl h-[80vh] shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden"
              dir="rtl"
            >
              <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-white/10 bg-indigo-50/50 dark:bg-indigo-900/10">
                <h3 className="text-xl font-bold flex items-center gap-2"><Share2 className="w-5 h-5 text-indigo-500" /> פרומפט ששותף איתך</h3>
                <button onClick={() => { setSharedPrompt(null); window.history.replaceState(null, '', window.location.pathname); }} className="p-2 hover:bg-slate-200 dark:hover:bg-white/10 rounded-full transition-colors"><XCircle className="w-6 h-6" /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-6">
                <h1 className="text-2xl font-black mb-4">{sharedPrompt.title}</h1>
                <p className="text-slate-500 dark:text-slate-400 mb-6">{sharedPrompt.description}</p>
                <div className="bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 p-4 rounded-2xl whitespace-pre-wrap font-mono text-sm" dir="auto">
                  {sharedPrompt.content}
                </div>
              </div>
              <div className="p-6 border-t border-slate-200 dark:border-white/10 flex justify-end">
                <button onClick={() => { setEditingPrompt(sharedPrompt); setIsEditing(true); setSharedPrompt(null); window.history.replaceState(null, '', window.location.pathname); }} className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all">שמור אצלי</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <NewFolderModal 
        isOpen={isNewFolderModalOpen}
        onClose={() => setIsNewFolderModalOpen(false)}
        onConfirm={handleCreateFolder}
      />
      <MoveFolderModal 
        isOpen={isMoveModalOpen}
        onClose={() => setIsMoveModalOpen(false)}
        folders={folders}
        count={selectedIds.length}
        onConfirm={handleBulkMove}
      />

      <FilterRulesModal 
        isOpen={isFilterRulesModalOpen} 
        onClose={() => setIsFilterRulesModalOpen(false)} 
        rules={automationRules} 
        setRules={setAutomationRules} 
        folders={folders} 
      />
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        appLanguage={appLanguage}
        setAppLanguage={setAppLanguage}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        colorTheme={colorTheme}
        setColorTheme={setColorTheme}
        isCurrentlyDark={isCurrentlyDark}
        handleForceToggleTheme={handleForceToggleTheme}
        promptsCount={prompts.length}
        foldersCount={folders.length}
        handleExportAll={handleExportAll}
        handleExportCSV={handleExportCSV}
        handleExportEncryptedZip={handleExportEncryptedZip}
        handleRestoreEncryptedZip={handleRestoreEncryptedZip}
        handleImportAll={handleImportAll}
        pendingQueueCount={pendingQueueCount}
        onManualSync={handleManualSync}
        customShortcuts={customShortcuts}
        onUpdateShortcuts={(updated) => setCustomShortcuts(updated)}
        showToast={showToast}
        initialTab={settingsInitialTab}
        battery={battery}
        autoTagOnSave={autoTagOnSave}
        setAutoTagOnSave={setAutoTagOnSave}
        folders={folders}
        categories={categories}
        allTags={allTags}
        onSavePrompt={handleSave}
        onCreateCategoryByName={handleCreateCategoryByName}
        pendingIntakeCount={pendingIntakeCount}
        onOpenTelegramFullPage={() => setCurrentView("telegram")}
      />

      <EnterpriseSuiteModal
        isOpen={isEnterpriseSuiteOpen}
        onClose={() => setIsEnterpriseSuiteOpen(false)}
        prompts={prompts}
        showToast={showToast}
        onOpenDeepDiagnostic={() => {
          setIsEnterpriseSuiteOpen(false);
          setIsDeepDiagnosticOpen(true);
        }}
        onOpenPromptChain={() => {
          setIsEnterpriseSuiteOpen(false);
          setIsPromptChainOpen(true);
        }}
      />

      <DeepAiDiagnosticSuite
        isOpen={isDeepDiagnosticOpen}
        onClose={() => setIsDeepDiagnosticOpen(false)}
        prompts={prompts}
        showToast={showToast}
      />

      <PromptChainBuilderModal
        isOpen={isPromptChainOpen}
        onClose={() => setIsPromptChainOpen(false)}
        prompts={prompts}
        showToast={showToast}
      />

      <AutoTagModal
        isOpen={isAutoTagOpen}
        onClose={() => setIsAutoTagOpen(false)}
        prompt={autoTagTargetPrompt}
        categories={categories}
        allTags={allTags}
        appLanguage={appLanguage}
        onApplyTags={(tags, categoryIds, newCategoryName) => {
          if (autoTagTargetPrompt) {
            const nextCategories = [...categoryIds];
            if (newCategoryName) {
              const createdId = handleCreateCategoryByName(newCategoryName);
              if (createdId) nextCategories.push(createdId);
            }
            handleSave({
              ...autoTagTargetPrompt,
              tags: Array.from(new Set(tags)),
              categories: Array.from(new Set(nextCategories)),
            });
          }
        }}
        showToast={showToast}
      />

      <ShortcutsModal 
        isOpen={isShortcutsOpen} 
        onClose={() => setIsShortcutsOpen(false)} 
        onAction={handleShortcutAction} 
        customShortcuts={customShortcuts}
        onOpenSettings={() => {
          setSettingsInitialTab('shortcuts');
          setIsSettingsModalOpen(true);
        }}
      />
      <PromptQrCodeModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        prompt={qrTargetPrompt}
        onShowToast={showToast}
      />
      <SharePromptModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        prompt={shareTargetPrompt || selectedPrompt}
        onShowToast={showToast}
        onOpenQrModal={() => {
          setIsShareModalOpen(false);
          setQrTargetPrompt(shareTargetPrompt || selectedPrompt);
          setIsQrModalOpen(true);
        }}
        onPublishToCommunity={handlePublishToCommunity}
      />
      <PromptTemplateModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        prompt={templateTargetPrompt || selectedPrompt}
        onComplete={(rendered) => {
          navigator.clipboard.writeText(rendered);
          showToast("הפרומפט הממולא הועתק ללוח!", "success");
        }}
        onTestInSandbox={(rendered) => {
          if (selectedPrompt) {
            handleSave({...selectedPrompt, content: rendered});
          }
          setTimeout(() => {
            const startBtn = document.getElementById('start-test-btn');
            startBtn?.click();
          }, 250);
        }}
        onUpdatePrompt={(updated) => {
          handleSave(updated);
          setTemplateTargetPrompt(updated);
        }}
        onShowToast={showToast}
      />
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} onShowToast={showToast} language={appLanguage} />
      <DeleteConfirmModal 
        isOpen={!!promptToDelete}
        onClose={() => setPromptToDelete(null)}
        onConfirm={() => promptToDelete && handleDelete(promptToDelete)}
        title={prompts.find(p => p.id === promptToDelete)?.title}
      />
      <BulkRenameModal 
        isOpen={isBulkRenameModalOpen}
        onClose={() => setIsBulkRenameModalOpen(false)}
        count={selectedIds.length}
        onConfirm={handleBulkRename}
      />
      <BulkTagModal 
        isOpen={isBulkTagModalOpen}
        onClose={() => setIsBulkTagModalOpen(false)}
        allTags={allTags}
        count={selectedIds.length}
        selectedPrompts={prompts.filter(p => selectedIds.includes(p.id))}
        onConfirm={handleBulkTag}
      />
      <BulkTagRenameModal
        isOpen={isBulkTagRenameOpen}
        onClose={() => {
          setIsBulkTagRenameOpen(false);
          setBulkTagRenameInitialTag(null);
        }}
        prompts={prompts}
        initialTag={bulkTagRenameInitialTag}
        onConfirm={handleBulkTagRename}
      />
      <TagColorPickerModal
        isOpen={!!tagForColorPicker}
        onClose={() => setTagForColorPicker(null)}
        tag={tagForColorPicker}
        onShowToast={showToast}
        onColorChanged={() => setPrompts([...prompts])}
      />
      <PromptGeneratorModal 
        isOpen={isGeneratorOpen} 
        onClose={() => setIsGeneratorOpen(false)} 
        onComplete={(text) => {
          setEditingPrompt({ ...editingPrompt, content: text, language: detectLanguage(text), aiOptimized: true });
          setIsEditing(true);
          setSelectedPromptId(null);
          setCurrentView("library");
        }} 
      />
      <ComparePromptsView 
        isOpen={showCompare}
        onClose={() => setShowCompare(false)}
        prompts={prompts.filter(p => selectedIds.includes(p.id))}
        onShowToast={showToast}
      />
      <DueReminderModal
        prompt={duePrompt}
        onClose={() => { if (duePrompt) handleSave({...duePrompt, dueDate: undefined}); setDuePrompt(null); }}
        onSnooze={handleSnooze}
      />
      <SmartVariablesModal 
        isOpen={!!smartVarsText}
        onClose={() => setSmartVarsText(null)}
        originalText={smartVarsText || ""}
      />
      <BulkOrganizerModal
        isOpen={isBulkOrganizerOpen}
        onClose={() => setIsBulkOrganizerOpen(false)}
        prompts={prompts}
        folders={folders}
        onApplyChanges={async (updates) => {
          await usePromptStore.getState().bulkUpdatePrompts(updates);
          setPrompts(usePromptStore.getState().prompts);
        }}
        showToast={showToast}
      />
      <MetaPromptModal
        isOpen={isMetaPromptOpen}
        onClose={() => setIsMetaPromptOpen(false)}
        onSaveToVault={async (newPrompt) => {
          await usePromptStore.getState().savePrompt(newPrompt);
          setPrompts(usePromptStore.getState().prompts);
          setSelectedPromptId(newPrompt.id);
          setCurrentView("library");
        }}
        onOpenInEditor={(draft) => {
          setEditingPrompt(draft);
          setIsEditing(true);
          setSelectedPromptId(null);
          setCurrentView("library");
        }}
        showToast={showToast}
        folders={folders}
      />
      <PromptCardExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        prompt={exportingPrompt}
        platforms={PLATFORMS}
        onShowToast={showToast}
      />
      <ScoreAchievementsModal
        isOpen={isScoreModalOpen}
        onClose={() => setIsScoreModalOpen(false)}
        onShowToast={showToast}
      />

      {/* Category Management Modal */}
      <ManageCategoriesModal
        isOpen={isManageCategoriesOpen}
        onClose={() => setIsManageCategoriesOpen(false)}
        categories={categories}
        onSaveCategories={handleSaveCategories}
        prompts={prompts}
        onShowToast={showToast}
      />

      {/* Quick Prompt Reminder Setter Modal */}
      <QuickReminderModal
        isOpen={!!quickReminderPrompt}
        onClose={() => setQuickReminderPrompt(null)}
        prompt={quickReminderPrompt}
        onSaveReminder={(pId, rem) => {
          handleSaveReminder(pId, rem);
          if (selectedPrompt && selectedPrompt.id === pId) {
            setSelectedPromptId(pId);
          }
        }}
        onShowToast={showToast}
      />

      {/* Full Reminders Center Modal */}
      <RemindersModal
        isOpen={isRemindersModalOpen}
        onClose={() => setIsRemindersModalOpen(false)}
        prompts={prompts}
        onSelectPrompt={(pId) => {
          setSelectedPromptId(pId);
          setIsEditing(false);
          setIsRemindersModalOpen(false);
        }}
        onSaveReminder={(pId, rem) => {
          handleSaveReminder(pId, rem);
        }}
        onShowToast={showToast}
      />

      {/* Advanced Search Capabilities Modal */}
      <AdvancedSearchModal
        isOpen={isAdvancedSearchOpen}
        onClose={() => setIsAdvancedSearchOpen(false)}
        prompts={prompts}
        folders={folders}
        categories={categories}
        allTags={allTags}
        onSelectPrompt={(pId) => {
          setSelectedPromptId(pId);
          setIsEditing(false);
          setCurrentView("library");
        }}
        onApplyFiltersToLibrary={({ keyword, selectedTags: nextTags, tagMatchMode: nextMode, selectedCategory: nextCat, folderId, platform, sortBy }) => {
          setSearchQuery(keyword || '');
          setSelectedTags(nextTags || []);
          setTagFilter(nextTags && nextTags.length === 1 ? nextTags[0] : 'all');
          setTagMatchMode(nextMode || 'AND');
          setSelectedCategory(null);
          if (nextCat) setCategoryFilter(nextCat);
          else if (platform) setCategoryFilter(platform);
          else setCategoryFilter('all');
          if (folderId) setSelectedFolder(folderId);
          if (sortBy) setSortOrder(sortBy);
          setCurrentView("library");
          showToast('הוחלו סנני חיפוש מתקדם בספריה', 'info');
        }}
      />

      {/* Mobile Filter, View Mode & Sort Bottom Sheet */}
      <MobileFilterSheet
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        selectedType={selectedFolder.startsWith("type:") ? selectedFolder : "all_types"}
        onSelectType={(type) => {
          if (type === "all_types") {
            if (selectedFolder.startsWith("type:")) setSelectedFolder("all");
          } else {
            setSelectedFolder(type);
          }
        }}
        categoryFilter={selectedCategory || categoryFilter}
        onSelectCategory={(cat) => {
          setSelectedCategory(null);
          setCategoryFilter(cat);
        }}
        availableCategories={availableCategories}
        categories={categories}
        tagFilter={effectiveSelectedTags[0] || tagFilter}
        selectedTags={effectiveSelectedTags}
        onToggleTag={handleToggleTagFilter}
        tagMatchMode={tagMatchMode}
        onChangeTagMatchMode={setTagMatchMode}
        onOpenBulkTagRename={(initialTag) => {
          setBulkTagRenameInitialTag(initialTag || null);
          setIsBulkTagRenameOpen(true);
        }}
        onSelectTag={(nextTag) => {
          if (nextTag === 'all') {
            setSelectedTags([]);
            setTagFilter('all');
          } else {
            setSelectedTags([nextTag]);
            setTagFilter(nextTag);
          }
        }}
        availableTags={allTags}
        favoriteOnly={favoriteOnlyFilter}
        onToggleFavoriteOnly={() => setFavoriteOnlyFilter(!favoriteOnlyFilter)}
        sortOrder={sortOrder}
        onSelectSortOrder={setSortOrder}
        viewMode={viewMode}
        onSelectViewMode={setViewMode}
        onResetAll={() => {
          setSearchQuery('');
          setSelectedTags([]);
          setTagFilter('all');
          setSelectedCategory(null);
          setCategoryFilter('all');
          setFavoriteOnlyFilter(false);
          setSortOrder('recent');
          if (selectedFolder.startsWith('type:')) setSelectedFolder('all');
          showToast('הסננים אופסו בהצלחה', 'info');
        }}
        matchingCount={filteredPrompts.length}
      />

      {/* Mobile Detail Action Sheet */}
      {selectedPrompt && (
        <MobileDetailActionSheet
          isOpen={isMobileDetailActionsOpen}
          onClose={() => setIsMobileDetailActionsOpen(false)}
          prompt={selectedPrompt}
          onToggleFavorite={() => toggleFavorite(selectedPrompt.id)}
          onSetReminder={() => setQuickReminderPrompt(selectedPrompt)}
          onCopyMarkdown={() => {
            const md = `# ${selectedPrompt.title}\n\n**פלטפורמה:** ${PLATFORMS[selectedPrompt.platform]?.name || selectedPrompt.platform}\n**תגיות:** ${(selectedPrompt.tags||[]).join(', ')}\n\n\`\`\`\n${selectedPrompt.content}\n\`\`\`\n`;
            navigator.clipboard.writeText(md);
            showToast("הועתק כ-Markdown!", "success");
          }}
          onShareSocial={() => {
            setShareTargetPrompt(selectedPrompt);
            setIsShareModalOpen(true);
          }}
          onCopyPublicLink={() => {
            const url = window.location.origin + '?shared=' + selectedPrompt.id;
            navigator.clipboard.writeText(url);
            showToast("קישור ציבורי הועתק בהצלחה!", "success");
          }}
          onSendEmail={() => {
            const md = `# ${selectedPrompt.title}\n\n**פלטפורמה:** ${PLATFORMS[selectedPrompt.platform]?.name || selectedPrompt.platform}\n**תגיות:** ${(selectedPrompt.tags||[]).join(', ')}\n\n${selectedPrompt.content}`;
            const mailLink = document.createElement('a');
            mailLink.href = `mailto:?subject=${encodeURIComponent(selectedPrompt.title)}&body=${encodeURIComponent(md)}`;
            mailLink.click();
          }}
          onExportCardImage={() => {
            setExportingPrompt(selectedPrompt);
            setIsExportModalOpen(true);
          }}
          onExportPDF={() => handleExportPDF(selectedPrompt)}
          onShowQr={() => {
            setQrTargetPrompt(selectedPrompt);
            setIsQrModalOpen(true);
          }}
          onExportJSON={() => {
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(selectedPrompt, null, 2));
            const downloadAnchorNode = document.createElement('a');
            downloadAnchorNode.setAttribute("href", dataStr);
            downloadAnchorNode.setAttribute("download", `${selectedPrompt.title || 'prompt'}.json`);
            document.body.appendChild(downloadAnchorNode);
            downloadAnchorNode.click();
            downloadAnchorNode.remove();
          }}
          onOpenTemplate={() => {
            setTemplateTargetPrompt(selectedPrompt);
            setIsTemplateModalOpen(true);
          }}
          onMoveFolder={() => {
            setMoveTargetId(selectedPrompt.id);
            setIsMoveModalOpen(true);
          }}
          onToggleArchive={() => {
            const isArchived = selectedPrompt.folder === 'archive';
            handleSave({ ...selectedPrompt, folder: isArchived ? '' : 'archive' });
            showToast(isArchived ? 'הפרומפט שוחזר מהארכיון 📂' : 'הפרומפט הועבר לארכיון 📦', 'success');
          }}
          onDuplicate={() => handleDuplicate(selectedPrompt)}
          onToggleReadOnly={() => handleSave({...selectedPrompt, isReadOnly: !selectedPrompt.isReadOnly})}
          onPublishCommunity={() => handlePublishToCommunity(selectedPrompt)}
          onToggleHistory={() => setIsVersionDrawerOpen(true)}
          hasHistory={Boolean(selectedPrompt.history && selectedPrompt.history.length > 0)}
          onDelete={() => setPromptToDelete(selectedPrompt.id)}
          onReadingMode={() => setIsReadingMode(true)}
          onOpenDeveloperCode={() => {
            setDeveloperCodePrompt(selectedPrompt);
            setIsDeveloperCodeOpen(true);
          }}
          onOpenVersionDiff={() => {
            setVersionDiffPrompt(selectedPrompt);
            setIsVersionDiffOpen(true);
          }}
          onOpenRemix={() => {
            setRemixTargetPrompt(selectedPrompt);
            setIsRemixOpen(true);
          }}
          onOpenCoach={() => {
            setCoachTarget({
              id: selectedPrompt.id,
              title: selectedPrompt.title,
              content: selectedPrompt.content,
              platform: selectedPrompt.platform,
            });
          }}
          onOpenPlaybooks={() => {
            setIsPlaybooksOpen(true);
          }}
        />
      )}

      {/* Version History Drawer & Restore Panel */}
      {selectedPrompt && (
        <VersionHistoryDrawer
          prompt={selectedPrompt}
          isOpen={isVersionDrawerOpen}
          onClose={() => setIsVersionDrawerOpen(false)}
          onRestoreVersion={(content, versionName) => {
            handleSave({
              ...selectedPrompt,
              content: content,
              currentVersionName: versionName ? `שוחזר מ-${versionName}` : undefined
            });
          }}
          onCreateSnapshot={(note) => {
            const now = new Date().toISOString();
            const newSnapshot: PromptVersion = {
              versionId: crypto.randomUUID ? (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36)) : Math.random().toString(36).substring(2),
              content: selectedPrompt.content,
              updatedAt: now,
              versionName: note,
              changeNote: note
            };
            const updatedHistory = [newSnapshot, ...(selectedPrompt.history || [])];
            handleSave({
              ...selectedPrompt,
              currentVersionName: note,
              history: updatedHistory
            });
          }}
          showToast={showToast}
        />
      )}
      {selectedPrompt && (
        <SpeedReadingModal
          isOpen={isSpeedReadingOpen}
          onClose={() => setIsSpeedReadingOpen(false)}
          title={selectedPrompt.title}
          content={selectedPrompt.content}
        />
      )}
      <OnboardingTourModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onQuickAction={(action) => {
          if (action === 'workflows') {
            setCurrentView('workflows');
          } else if (action === 'community_packs') {
            setCommunityInitialTab('packs');
            setCurrentView('community');
          } else if (action === 'command_palette') {
            setIsPaletteOpen(true);
          } else if (action === 'new_prompt') {
            handleOpenNewEditor();
          } else if (action === 'coach') {
            const target = selectedPrompt || prompts[0];
            if (target) {
              setCoachTarget({
                id: target.id,
                title: target.title,
                content: target.content,
                platform: target.platform,
              });
            } else {
              handleOpenNewEditor();
              showToast('כתוב או הדבק פרומפט ראשון ולאחר מכן הפעל את מאמן ה-AI', 'info');
            }
          }
        }}
      />

      {/* Developer SDK Code Integration Modal */}
      <DeveloperCodeModal
        isOpen={isDeveloperCodeOpen}
        onClose={() => setIsDeveloperCodeOpen(false)}
        prompt={developerCodePrompt || selectedPrompt}
        onShowToast={showToast}
      />

      {/* Prompt Playbooks Library Modal */}
      <PromptPlaybooksModal
        isOpen={isPlaybooksOpen}
        onClose={() => setIsPlaybooksOpen(false)}
        prompts={prompts}
        activePrompt={selectedPrompt}
        onSelectPrompt={(pId) => {
          setSelectedPromptId(pId);
          setIsEditing(false);
          setCurrentView("library");
          setIsPlaybooksOpen(false);
        }}
        onShowToast={showToast}
      />

      {/* AI Prompt Remix Modal */}
      <PromptRemixModal
        isOpen={isRemixOpen}
        onClose={() => setIsRemixOpen(false)}
        sourcePrompt={remixTargetPrompt || selectedPrompt}
        onSaveRemix={(remixedPrompt) => {
          handleSave(remixedPrompt);
          if (remixedPrompt.id) setSelectedPromptId(remixedPrompt.id);
        }}
        onShowToast={showToast}
      />

      {/* Prompt Version Diff Visual Inspector Modal */}
      <PromptVersionDiffModal
        isOpen={isVersionDiffOpen}
        onClose={() => setIsVersionDiffOpen(false)}
        prompt={versionDiffPrompt || selectedPrompt}
        onRestoreVersion={(verContent) => {
          const target = versionDiffPrompt || selectedPrompt;
          if (target) {
            handleSave({
              ...target,
              content: verContent,
              history: [
                ...(target.history || []),
                {
                  version: (target.history?.length || 0) + 1,
                  content: target.content,
                  updatedAt: new Date().toISOString(),
                  changeNote: 'שחזור גרסה קודמת'
                }
              ]
            });
          }
        }}
        showToast={showToast}
      />

      {/* Batch and Folder Styled PDF Export Modal */}
      <BatchExportPdfModal
        isOpen={isBatchExportPdfOpen}
        onClose={() => setIsBatchExportPdfOpen(false)}
        prompts={prompts}
        folders={folders}
        platforms={PLATFORMS}
        initialFolderId={batchExportFolderId}
        initialSelectedPromptIds={batchExportPromptIds}
        onShowToast={showToast}
      />
      </div>
    </MotionConfig>
  );
}

export default App;
