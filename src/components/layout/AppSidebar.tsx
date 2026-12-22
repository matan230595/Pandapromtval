import * as React from 'react';
import {
  Bot, X, Download, Wand2, Check, Sun, Moon, Monitor,
  Activity, Plus, Users, FileText, FileCode, Sparkles,
  ArrowDownAZ, Clock, Folder as FolderIcon, LayoutTemplate,
  FolderOpen, Command, Settings, GitMerge, BarChart2,
  AlignLeft, Heart, Hash, LogOut, LogIn, Trophy, Bell,
  Layers, Compass, Archive, BookOpen, CalendarDays,
  FileSpreadsheet, Tag, Search, ArrowUpDown, RotateCcw,
  Box, Server, ChevronDown, RefreshCw, Palette, Send, Package
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BrandLogo } from '../BrandLogo';
import { BatteryStatus } from '../../hooks/useBatteryStatus';
import { Folder, Prompt, Category } from '../../types';
import { PWAInstallPrompt } from '../PWAInstallPrompt';
import { FOLDER_COLOR_PRESETS } from '../NewFolderModal';
import { Language } from '../../i18n';
import { matchesCategoryFilter } from '../../utils/searchEngine';
import { getTagColor } from '../../utils/colors';

export interface AppSidebarProps {
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (b: boolean) => void;
  isFullscreen: boolean;
  t: (key: string) => string;
  appLanguage?: Language;
  setAppLanguage?: (lang: Language) => void;
  setShowImportModal: (b: boolean) => void;
  handleBulkAutoTagUntagged: () => void;
  setIsGeneratorOpen: (b: boolean) => void;
  setIsBulkOrganizerOpen?: (b: boolean) => void;
  setIsMetaPromptOpen?: (b: boolean) => void;
  setIsRtlTestsOpen: (b: boolean) => void;
  setIsShortcutsOpen: (b: boolean) => void;
  cycleTheme: () => void;
  themeMode: string;
  setEditingPrompt: (p: any) => void;
  setIsEditing: (b: boolean) => void;
  setSelectedPromptId: (id: string | null) => void;
  currentView: string;
  setCurrentView: (view: any) => void;
  selectedFolder: string;
  setSelectedFolder: (f: string) => void;
  setIsFilterRulesModalOpen: (b: boolean) => void;
  folderSortOrder: string;
  setFolderSortOrder: (o: any) => void;
  setIsNewFolderModalOpen: (b: boolean) => void;
  sortedFolders: Folder[];
  prompts?: Prompt[];
  isSmartGrouping?: boolean;
  setIsSmartGrouping?: (b: boolean) => void;
  handleDragOver: (e: any, id: string) => void;
  handleDragLeave: (e: any) => void;
  handleDropToFolder: (e: any, id: string) => void;
  dragOverFolderId: string | null;
  handleExportCSV: () => void;
  handleExportMarkdown: () => void;
  handleExportAll: () => void;
  handleExportZip?: () => void;
  isExportingZip?: boolean;
  lastSyncTime: any;
  syncStatus?: 'idle' | 'syncing' | 'saved' | 'error' | 'offline';
  pendingQueueCount?: number;
  onManualSync?: () => void | Promise<void>;
  setIsSettingsModalOpen: (b: boolean) => void;
  user: any;
  logout: () => void;
  setIsAuthModalOpen: (b: boolean) => void;
  showToast?: (message: string, type: string) => void;
  onOpenScoreModal?: () => void;
  scorePoints?: number;
  levelTitle?: string;
  battery?: BatteryStatus;
  categories?: Category[];
  selectedCategory?: string | null;
  onSelectCategory?: (catId: string | null) => void;
  onOpenManageCategories?: () => void;
  selectedTags?: string[];
  onToggleTag?: (tag: string) => void;
  tagMatchMode?: 'AND' | 'OR';
  onChangeTagMatchMode?: (mode: 'AND' | 'OR') => void;
  onClearCategoryAndTagFilters?: () => void;
  sortOrder?: string;
  onChangeSortOrder?: (order: any) => void;
  onOpenRemindersModal?: () => void;
  remindersCount?: number;
  overdueRemindersCount?: number;
  onOpenEnterpriseSuite?: () => void;
  onOpenOnboarding?: () => void;
  onOpenPlaybooks?: () => void;
  onOpenCoach?: () => void;
  onOpenCommunityPacks?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenBatchExportPdf?: (folderId?: string) => void;
  onUpdateFolderColor?: (folderId: string, color: string) => void;
  pendingIntakeCount?: number;
}

export function AppSidebar({
  isMobileMenuOpen, setIsMobileMenuOpen, isFullscreen, t, appLanguage = 'he', setAppLanguage,
  setShowImportModal, handleBulkAutoTagUntagged, setIsGeneratorOpen, setIsBulkOrganizerOpen,
  setIsMetaPromptOpen, setIsRtlTestsOpen, setIsShortcutsOpen, cycleTheme, themeMode,
  setEditingPrompt, setIsEditing, setSelectedPromptId, currentView, setCurrentView,
  selectedFolder, setSelectedFolder, folderSortOrder, setFolderSortOrder,
  setIsNewFolderModalOpen, sortedFolders, prompts, isSmartGrouping = false, setIsSmartGrouping,
  handleDragOver, handleDragLeave, handleDropToFolder, dragOverFolderId,
  handleExportCSV, handleExportAll, handleExportZip, isExportingZip = false,
  syncStatus, pendingQueueCount = 0, onManualSync, setIsSettingsModalOpen, user, logout, setIsAuthModalOpen,
  onOpenScoreModal, scorePoints = 0, categories = [], selectedCategory = null,
  onSelectCategory, onOpenManageCategories, selectedTags = [], onToggleTag,
  tagMatchMode = 'OR', onChangeTagMatchMode, onClearCategoryAndTagFilters,
  sortOrder = 'recent', onChangeSortOrder, onOpenRemindersModal,
  remindersCount = 0, overdueRemindersCount = 0, onOpenEnterpriseSuite,
  onOpenOnboarding, onOpenPlaybooks, onOpenCoach, onOpenCommunityPacks, onOpenCommandPalette,
  onOpenBatchExportPdf, onUpdateFolderColor,
  pendingIntakeCount = 0
}: AppSidebarProps) {
  const isHe = appLanguage !== 'en';
  const [colorPickerFolderId, setColorPickerFolderId] = React.useState<string | null>(null);
  const [openSections, setOpenSections] = React.useState<{
    folders: boolean;
    studio: boolean;
    filters: boolean;
    tools: boolean;
  }>({
    folders: true,
    studio: false,
    filters: false,
    tools: false,
  });

  const [categorySortMode, setCategorySortMode] = React.useState<'count' | 'alpha'>('count');
  const [tagSortMode, setTagSortMode] = React.useState<'count' | 'alpha'>('count');
  const [sidebarTagSearch, setSidebarTagSearch] = React.useState('');

  const prevPendingIntakeRef = React.useRef(pendingIntakeCount);
  const [intakeBadgeBump, setIntakeBadgeBump] = React.useState(0);

  React.useEffect(() => {
    if (pendingIntakeCount > prevPendingIntakeRef.current) {
      setIntakeBadgeBump((prev) => prev + 1);
    }
    prevPendingIntakeRef.current = pendingIntakeCount;
  }, [pendingIntakeCount]);

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const closeMobile = () => setIsMobileMenuOpen(false);

  const navigateTo = (view: string) => {
    setCurrentView(view);
    closeMobile();
  };

  const smartTagGroups = React.useMemo(() => {
    if (!prompts) return [];
    const map: Record<string, { count: number; tag: string }> = {};
    prompts.forEach((p) => {
      const primaryTag = p.tags && p.tags.length > 0 && p.tags[0].trim()
        ? p.tags[0].trim()
        : isHe ? 'ללא תגית' : 'Untagged';
      if (!map[primaryTag]) {
        map[primaryTag] = { count: 0, tag: primaryTag };
      }
      map[primaryTag].count++;
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [prompts, isHe]);

  const sortedCategoriesWithCounts = React.useMemo(() => {
    const list = (categories || []).map((cat) => ({
      cat,
      count: (prompts || []).filter((p) => matchesCategoryFilter(p, cat.id, categories)).length,
    }));
    return list.sort((a, b) => {
      if (categorySortMode === 'alpha') {
        return a.cat.name.localeCompare(b.cat.name, isHe ? 'he' : 'en');
      }
      return b.count - a.count || a.cat.name.localeCompare(b.cat.name, isHe ? 'he' : 'en');
    });
  }, [categories, prompts, categorySortMode, isHe]);

  const sortedTagsWithCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    (prompts || []).forEach((p) => {
      (p.tags || []).forEach((raw) => {
        const clean = raw.trim();
        if (clean) counts[clean] = (counts[clean] || 0) + 1;
      });
    });
    const q = sidebarTagSearch.trim().toLowerCase();
    return Object.entries(counts)
      .filter(([tag]) => !q || tag.toLowerCase().includes(q))
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => {
        if (tagSortMode === 'alpha') {
          return a.tag.localeCompare(b.tag, isHe ? 'he' : 'en');
        }
        return b.count - a.count || a.tag.localeCompare(b.tag, isHe ? 'he' : 'en');
      });
  }, [prompts, tagSortMode, sidebarTagSearch, isHe]);

  const hasActiveSidebarFilters =
    Boolean(selectedCategory && selectedCategory !== 'all') || selectedTags.length > 0;

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2.5 px-3 min-h-[44px] md:min-h-[36px] rounded-xl text-sm md:text-[13px] transition-colors ${
      active
        ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] font-medium'
    }`;

  const subItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2 px-3 min-h-[44px] md:min-h-[32px] rounded-lg text-[13px] md:text-xs transition-colors ${
      active
        ? 'bg-slate-100 dark:bg-white/10 text-indigo-600 dark:text-indigo-300 font-semibold'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-white/[0.05] font-medium'
    }`;

  return (
    <>
      {/* Mobile Drawer Backdrop — higher z-index than MobileBottomNav so bottom bar never bleeds over */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-[2px] z-50 md:hidden transition-opacity"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label={isHe ? 'תפריט ניווט ראשי' : 'Main navigation'}
        className={`${
          isMobileMenuOpen
            ? 'flex fixed inset-y-0 start-0 z-[60] w-[85vw] max-w-[320px] h-[100dvh] shadow-2xl rounded-e-3xl pb-[env(safe-area-inset-bottom)]'
            : 'hidden md:flex md:w-64'
        } ${
          isFullscreen ? '!hidden' : ''
        } flex-col border-e border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#101012] shrink-0 select-none overflow-hidden`}
      >
        {/* Clean, Single-Row Header (zero duplicate close buttons) */}
        <div
          className="px-4 min-h-[56px] border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" />
            <span className="font-extrabold tracking-tight text-[15px] text-slate-900 dark:text-white truncate">
              {t('app.title')}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {setAppLanguage && (
              <button
                type="button"
                onClick={() => setAppLanguage(isHe ? 'en' : 'he')}
                className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] px-2 text-xs font-semibold rounded-xl md:rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors flex items-center justify-center"
                title={isHe ? 'Switch to English (LTR)' : 'החלף לעברית (RTL)'}
              >
                {isHe ? 'EN' : 'עב'}
              </button>
            )}

            <button
              type="button"
              onClick={cycleTheme}
              className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl md:rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              title={isHe ? `ערכת נושא: ${themeMode}` : `Theme: ${themeMode}`}
            >
              {themeMode === 'light' ? (
                <Sun className="w-4 h-4 text-amber-500" />
              ) : themeMode === 'dark' ? (
                <Moon className="w-4 h-4 text-blue-400" />
              ) : (
                <Monitor className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={closeMobile}
              className="md:hidden min-h-[44px] min-w-[44px] -me-1 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              aria-label={isHe ? 'סגור תפריט' : 'Close menu'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Single Focal Primary CTA */}
        <div className="px-3.5 pt-3.5 pb-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingPrompt({});
              setIsEditing(true);
              setSelectedPromptId(null);
              closeMobile();
            }}
            className="w-full h-11 md:h-10 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white rounded-xl font-semibold text-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isHe ? 'פרומפט חדש' : 'New Prompt'}</span>
          </button>
        </div>

        {/* Optional PWA install banner (renders null if already installed / dismissed) */}
        <PWAInstallPrompt />

        {/* Airy Scrollable Navigation Area */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
          {/* Core Destinations (Clean, 5 items, zero candy pills) */}
          <nav className="space-y-0.5">
            <button
              type="button"
              onClick={() => navigateTo('dashboard')}
              className={navItemClass(currentView === 'dashboard')}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Activity className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="truncate">{isHe ? 'דאשבורד' : 'Dashboard'}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('library')}
              className={navItemClass(currentView === 'library')}
            >
              <span className="flex items-center gap-3 min-w-0">
                <FolderOpen className="w-4 h-4 text-blue-500 shrink-0" />
                <span className="truncate">{isHe ? 'הספרייה' : 'Library'}</span>
              </span>
              {prompts && (
                <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                  {prompts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateTo('calendar')}
              className={navItemClass(currentView === 'calendar')}
            >
              <span className="flex items-center gap-3 min-w-0">
                <CalendarDays className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="truncate">{isHe ? 'לוח שנה ומשימות' : 'Calendar & Tasks'}</span>
              </span>
              {overdueRemindersCount > 0 ? (
                <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  {overdueRemindersCount}
                </span>
              ) : remindersCount > 0 ? (
                <span className="text-xs text-slate-400 tabular-nums">{remindersCount}</span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => navigateTo('community')}
              className={navItemClass(currentView === 'community')}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Users className="w-4 h-4 text-purple-500 shrink-0" />
                <span className="truncate">{isHe ? 'קהילת הפרומפטים' : 'Community'}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('insights')}
              className={navItemClass(currentView === 'insights')}
            >
              <span className="flex items-center gap-3 min-w-0">
                <BarChart2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="truncate">{isHe ? 'תובנות וסטטיסטיקות' : 'Insights'}</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('telegram')}
              className={navItemClass(currentView === 'telegram')}
              aria-label={
                pendingIntakeCount > 0
                  ? isHe
                    ? `בוט טלגרם וקליטה (${pendingIntakeCount} פרומפטים ממתינים)`
                    : `Telegram Bot (${pendingIntakeCount} pending prompts)`
                  : isHe
                    ? 'בוט טלגרם וקליטה'
                    : 'Telegram Bot'
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="relative flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4 text-sky-500" />
                  {pendingIntakeCount > 0 && (
                    <span className="absolute -top-1 -end-1 inline-flex rounded-full h-2.5 w-2.5 bg-sky-500 ring-2 ring-white dark:ring-[#101012]" />
                  )}
                </span>
                <span className="truncate">{isHe ? 'בוט טלגרם וקליטה' : 'Telegram Bot'}</span>
              </span>
              <AnimatePresence mode="popLayout">
                {pendingIntakeCount > 0 && (
                  <motion.span
                    key={`sidebar-intake-${intakeBadgeBump}`}
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="inline-flex items-center justify-center min-w-[22px] px-1.5 py-0.5 rounded-md text-[11px] font-extrabold bg-sky-500 text-white shadow-xs tabular-nums shrink-0"
                  >
                    {pendingIntakeCount > 99 ? '99+' : pendingIntakeCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </nav>

          {/* Collapsible Section: Folders & Quick Views */}
          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.07]">
            <div className="flex items-center justify-between px-2 mb-1">
              <button
                type="button"
                onClick={() => toggleSection('folders')}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-1"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openSections.folders ? '' : '-rotate-90 rtl:rotate-90'
                  }`}
                />
                <span>{isHe ? 'תיקיות וסינון מהיר' : 'Folders & Quick Views'}</span>
              </button>

              {openSections.folders && (
                <div className="flex items-center gap-0.5">
                  {setIsSmartGrouping && (
                    <button
                      type="button"
                      onClick={() => setIsSmartGrouping(!isSmartGrouping)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        isSmartGrouping
                          ? 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/15'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                      title={isHe ? 'קיבוץ חכם לפי תגית' : 'Smart tag grouping'}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!isSmartGrouping && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setFolderSortOrder((prev: string) =>
                            prev === 'alphabetical' ? 'recent' : 'alphabetical'
                          )
                        }
                        className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors rounded-lg"
                        title={
                          folderSortOrder === 'alphabetical'
                            ? isHe ? 'מיין לפי אחרונים' : 'Sort by recent'
                            : isHe ? 'מיין לפי א-ב' : 'Sort A-Z'
                        }
                      >
                        {folderSortOrder === 'alphabetical' ? (
                          <ArrowDownAZ className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewFolderModalOpen(true);
                          closeMobile();
                        }}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors rounded-lg"
                        title={isHe ? 'תיקייה חדשה' : 'New folder'}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {openSections.folders && (
              <div className="space-y-0.5 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolder('all');
                    navigateTo('library');
                  }}
                  className={subItemClass(selectedFolder === 'all' && currentView === 'library')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <AlignLeft className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isHe ? 'כל הפרומפטים' : 'All Prompts'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolder('favorites');
                    navigateTo('library');
                  }}
                  className={subItemClass(selectedFolder === 'favorites' && currentView === 'library')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span className="truncate">{isHe ? 'מועדפים' : 'Favorites'}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {prompts?.filter((p) => p.favorite).length || 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolder('recent');
                    navigateTo('library');
                  }}
                  className={subItemClass(selectedFolder === 'recent' && currentView === 'library')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isHe ? 'בשימוש לאחרונה' : 'Recently Used'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFolder('archive');
                    navigateTo('library');
                  }}
                  className={subItemClass(selectedFolder === 'archive' && currentView === 'library')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Archive className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isHe ? 'ארכיון' : 'Archive'}</span>
                  </span>
                </button>

                <div className="my-1.5 border-t border-slate-100 dark:border-white/[0.06]" />

                {isSmartGrouping ? (
                  smartTagGroups.length === 0 ? (
                    <p className="text-xs text-slate-400 px-3 py-1.5">
                      {isHe ? 'אין תגיות עדיין' : 'No tags yet'}
                    </p>
                  ) : (
                    smartTagGroups.map((group) => {
                      const active =
                        selectedFolder === `smart-tag:${group.tag}` && currentView === 'library';
                      return (
                        <button
                          key={group.tag}
                          type="button"
                          onClick={() => {
                            setSelectedFolder(`smart-tag:${group.tag}`);
                            navigateTo('library');
                          }}
                          className={subItemClass(active)}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Hash className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                            <span className="truncate">{group.tag}</span>
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {group.count}
                          </span>
                        </button>
                      );
                    })
                  )
                ) : (
                  sortedFolders.map((f) => {
                    const folderColor = f.color || '#6366f1';
                    const isColorMenuOpen = colorPickerFolderId === f.id;
                    const folderCount = prompts?.filter((p) => p.folder === f.id).length || 0;
                    return (
                      <div key={f.id} className="relative group/folder">
                        <div
                          onDragOver={(e) => handleDragOver(e, f.id)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDropToFolder(e, f.id)}
                          className={`flex items-center gap-1 rounded-xl transition-colors ${
                            dragOverFolderId === f.id ? 'ring-1 ring-indigo-500 bg-indigo-50 dark:bg-indigo-900/30' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFolder(f.id);
                              navigateTo('library');
                            }}
                            className={`${subItemClass(
                              selectedFolder === f.id && currentView === 'library'
                            )} flex-1 min-w-0`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                                style={{
                                  backgroundColor: `${folderColor}1f`,
                                  color: folderColor,
                                }}
                              >
                                <FolderIcon className="w-3.5 h-3.5 shrink-0" />
                              </span>
                              <span className="truncate">{f.name}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              {f.sharedWith && f.sharedWith.length > 0 && (
                                <Users className="w-3 h-3 opacity-50 shrink-0" />
                              )}
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                {folderCount}
                              </span>
                            </span>
                          </button>

                          {onUpdateFolderColor && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setColorPickerFolderId(isColorMenuOpen ? null : f.id);
                              }}
                              className={`min-w-[40px] min-h-[40px] md:min-w-[28px] md:min-h-[28px] flex items-center justify-center rounded-lg transition-all shrink-0 ${
                                isColorMenuOpen
                                  ? 'opacity-100 bg-slate-100 dark:bg-white/10 text-indigo-600 dark:text-indigo-400'
                                  : 'opacity-100 md:opacity-0 md:group-hover/folder:opacity-100 focus:opacity-100 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-white/10'
                              }`}
                              title={isHe ? 'שנה צבע תיקייה' : 'Change folder color'}
                              aria-label={isHe ? `שנה צבע תיקייה ${f.name}` : `Change color for ${f.name}`}
                            >
                              <Palette className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {isColorMenuOpen && onUpdateFolderColor && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-1 mb-1.5 mx-1 p-2.5 rounded-xl bg-white dark:bg-[#1a1a1d] border border-slate-200 dark:border-white/10 shadow-lg space-y-2"
                          >
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              <span>{isHe ? 'צבע תיקייה' : 'Folder Color'}</span>
                              <label className="inline-flex items-center gap-1.5 min-h-[36px] md:min-h-0 cursor-pointer hover:text-indigo-500">
                                <span>{isHe ? 'מותאם' : 'Custom'}</span>
                                <input
                                  type="color"
                                  value={folderColor}
                                  onChange={(e) => onUpdateFolderColor(f.id, e.target.value)}
                                  className="w-5 h-5 md:w-4 md:h-4 rounded cursor-pointer border-0 bg-transparent p-0"
                                />
                              </label>
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                              {FOLDER_COLOR_PRESETS.map((preset) => {
                                const isActiveColor = folderColor.toLowerCase() === preset.hex.toLowerCase();
                                return (
                                  <button
                                    key={preset.hex}
                                    type="button"
                                    onClick={() => {
                                      onUpdateFolderColor(f.id, preset.hex);
                                      setColorPickerFolderId(null);
                                    }}
                                    className={`h-8 md:h-6 rounded-lg flex items-center justify-center transition-transform hover:scale-110 active:scale-95 ${
                                      isActiveColor ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-[#1a1a1d]' : ''
                                    }`}
                                    style={{ backgroundColor: preset.hex }}
                                    title={isHe ? preset.labelHe : preset.labelEn}
                                  >
                                    {isActiveColor && <Check className="w-3.5 h-3.5 md:w-3 md:h-3 text-white stroke-[3]" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Collapsible Section: Studio, Workflows & AI */}
          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => toggleSection('studio')}
              className="w-full flex items-center justify-between px-2 py-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <span className="flex items-center gap-1.5">
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openSections.studio ? '' : '-rotate-90 rtl:rotate-90'
                  }`}
                />
                <span>{isHe ? 'סטודיו, תהליכים ו-AI' : 'Studio, Workflows & AI'}</span>
              </span>
            </button>

            {openSections.studio && (
              <div className="space-y-0.5 mt-1">
                <button
                  type="button"
                  onClick={() => navigateTo('vault3d')}
                  className={subItemClass(currentView === 'vault3d')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Box className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                    <span className="truncate">{t('nav.vault3d')}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('workflows')}
                  className={subItemClass(currentView === 'workflows')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <GitMerge className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="truncate">{isHe ? 'סטודיו שרשראות AI' : 'Prompt Chain Studio'}</span>
                  </span>
                </button>

                {onOpenCoach && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCoach();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">{isHe ? 'מאמן פרומפטים AI' : 'AI Prompt Coach'}</span>
                    </span>
                  </button>
                )}

                {onOpenCommunityPacks && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCommunityPacks();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Package className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">{isHe ? 'ערכות פרומפטים נבחרות' : 'Curated Prompt Packs'}</span>
                    </span>
                  </button>
                )}

                {onOpenCommandPalette && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCommandPalette();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Command className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{isHe ? 'סרגל פקודות (⌘K)' : 'Command Hub (⌘K)'}</span>
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => navigateTo('templates')}
                  className={subItemClass(currentView === 'templates')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <LayoutTemplate className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate">{isHe ? 'תבניות מוכנות' : 'Templates'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('architecture')}
                  className={subItemClass(currentView === 'architecture')}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Server className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{t('nav.architecture')}</span>
                  </span>
                </button>

                {setIsMetaPromptOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMetaPromptOpen(true);
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Sparkles className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                      <span className="truncate">{isHe ? 'ארכיטקט פרומפטים AI' : 'AI Prompt Architect'}</span>
                    </span>
                  </button>
                )}

                {setIsBulkOrganizerOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsBulkOrganizerOpen(true);
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Wand2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">{isHe ? 'ארגון ספרייה ב-AI' : 'AI Library Organizer'}</span>
                    </span>
                  </button>
                )}

                {onOpenPlaybooks && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenPlaybooks();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <BookOpen className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="truncate">{isHe ? 'חבילות Playbooks' : 'Prompt Playbooks'}</span>
                    </span>
                  </button>
                )}

                {onOpenEnterpriseSuite && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenEnterpriseSuite();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span className="truncate">{isHe ? 'מרכז שדרוגים' : 'Enterprise Suite'}</span>
                    </span>
                  </button>
                )}

                {onOpenScoreModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenScoreModal();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">{isHe ? 'הישגים וניקוד' : 'Achievements'}</span>
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {scorePoints.toLocaleString()}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Collapsible Section: Categories, Types & Tags */}
          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => toggleSection('filters')}
              className="w-full flex items-center justify-between px-2 py-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <span className="flex items-center gap-1.5">
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openSections.filters ? '' : '-rotate-90 rtl:rotate-90'
                  }`}
                />
                <span>{isHe ? 'קטגוריות, תגיות ומיון' : 'Categories, Tags & Sort'}</span>
              </span>
              {hasActiveSidebarFilters && (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {isHe ? 'פעיל' : 'Active'}
                </span>
              )}
            </button>

            {openSections.filters && (
              <div className="space-y-3 mt-2">
                {onChangeSortOrder && (
                  <div className="px-1">
                    <div className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 rounded-xl px-3 h-9">
                      <span className="text-xs text-slate-500 flex items-center gap-1.5 shrink-0">
                        <ArrowUpDown className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{isHe ? 'מיון:' : 'Sort:'}</span>
                      </span>
                      <select
                        value={sortOrder}
                        onChange={(e) => {
                          onChangeSortOrder(e.target.value);
                          setCurrentView('library');
                        }}
                        className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none cursor-pointer flex-1 min-w-0 text-end"
                      >
                        <option value="recent" className="dark:bg-[#1a1a1a]">
                          {isHe ? 'אחרונים' : 'Recent'}
                        </option>
                        <option value="usage" className="dark:bg-[#1a1a1a]">
                          {isHe ? 'הכי בשימוש' : 'Most used'}
                        </option>
                        <option value="alphabetical" className="dark:bg-[#1a1a1a]">
                          {isHe ? 'א-ב' : 'A-Z'}
                        </option>
                        <option value="favorite" className="dark:bg-[#1a1a1a]">
                          {isHe ? 'מועדפים' : 'Favorites'}
                        </option>
                      </select>
                    </div>
                  </div>
                )}

                {hasActiveSidebarFilters && onClearCategoryAndTagFilters && (
                  <button
                    type="button"
                    onClick={onClearCategoryAndTagFilters}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300 text-xs font-semibold transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isHe ? 'נקה מסננים' : 'Clear filters'}</span>
                  </button>
                )}

                {/* Prompt Types */}
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFolder('type:text');
                      navigateTo('library');
                    }}
                    className={subItemClass(selectedFolder === 'type:text' && currentView === 'library')}
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-blue-500" />
                      <span>{isHe ? 'טקסט (LLM)' : 'Text (LLM)'}</span>
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {prompts?.filter((p) => !p.type || p.type === 'text').length || 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFolder('type:image');
                      navigateTo('library');
                    }}
                    className={subItemClass(selectedFolder === 'type:image' && currentView === 'library')}
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                      <span>{isHe ? 'תמונות AI' : 'AI Images'}</span>
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {prompts?.filter((p) => p.type === 'image').length || 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFolder('type:code');
                      navigateTo('library');
                    }}
                    className={subItemClass(selectedFolder === 'type:code' && currentView === 'library')}
                  >
                    <span className="flex items-center gap-2">
                      <FileCode className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{isHe ? 'קוד ותכנות' : 'Code & Dev'}</span>
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {prompts?.filter((p) => p.type === 'code').length || 0}
                    </span>
                  </button>
                </div>

                {/* Categories */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                      <Layers className="w-3 h-3" />
                      <span>{isHe ? 'קטגוריות' : 'Categories'}</span>
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setCategorySortMode((prev) => (prev === 'count' ? 'alpha' : 'count'))}
                        className="p-1 text-slate-400 hover:text-indigo-600"
                        title={isHe ? 'שנה מיון קטגוריות' : 'Toggle category sort'}
                      >
                        <ArrowDownAZ className="w-3.5 h-3.5" />
                      </button>
                      {onOpenManageCategories && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenManageCategories();
                            closeMobile();
                          }}
                          className="p-1 text-slate-400 hover:text-indigo-600"
                          title={isHe ? 'ניהול קטגוריות' : 'Manage categories'}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    {sortedCategoriesWithCounts.map(({ cat, count }) => {
                      const isSelected = selectedCategory === cat.id || selectedCategory === cat.name;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            onSelectCategory?.(isSelected ? null : cat.id);
                            navigateTo('library');
                          }}
                          className={subItemClass(isSelected)}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="truncate">{cat.name}</span>
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tags */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                      <Tag className="w-3 h-3" />
                      <span>
                        {isHe ? `תגיות (${sortedTagsWithCounts.length})` : `Tags (${sortedTagsWithCounts.length})`}
                      </span>
                    </span>
                    <div className="flex items-center gap-1">
                      {selectedTags.length > 1 && onChangeTagMatchMode && (
                        <button
                          type="button"
                          onClick={() => onChangeTagMatchMode(tagMatchMode === 'AND' ? 'OR' : 'AND')}
                          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                        >
                          {tagMatchMode}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setTagSortMode((prev) => (prev === 'count' ? 'alpha' : 'count'))}
                        className="p-1 text-slate-400 hover:text-indigo-600"
                        title={isHe ? 'שנה מיון תגיות' : 'Toggle tag sort'}
                      >
                        <ArrowDownAZ className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {(sortedTagsWithCounts.length > 6 || sidebarTagSearch) && (
                    <div className="relative px-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={sidebarTagSearch}
                        onChange={(e) => setSidebarTagSearch(e.target.value)}
                        placeholder={isHe ? 'חפש תגית...' : 'Search tags...'}
                        className="w-full ps-8 pe-7 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                  )}

                  <div className="px-1 flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                    {sortedTagsWithCounts.map(({ tag, count }) => {
                      const isSelected = selectedTags.includes(tag);
                      const tagTheme = getTagColor(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            onToggleTag?.(tag);
                            navigateTo('library');
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors border ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : `${tagTheme.bg} ${tagTheme.text} ${tagTheme.border} hover:opacity-85`
                          }`}
                        >
                          <span>#{tag}</span>
                          <span className="text-[10px] opacity-75 tabular-nums">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Collapsible Section: Backup, Import & Utilities */}
          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => toggleSection('tools')}
              className="w-full flex items-center justify-between px-2 py-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <span className="flex items-center gap-1.5">
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openSections.tools ? '' : '-rotate-90 rtl:rotate-90'
                  }`}
                />
                <span>{isHe ? 'גיבוי, ייצוא וכלים' : 'Backup, Export & Tools'}</span>
              </span>
            </button>

            {openSections.tools && (
              <div className="space-y-0.5 mt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowImportModal(true);
                    closeMobile();
                  }}
                  className={subItemClass(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Download className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{t('nav.smartImport')}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsGeneratorOpen(true);
                    closeMobile();
                  }}
                  className={subItemClass(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Wand2 className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{t('nav.promptGenerator')}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleBulkAutoTagUntagged();
                    closeMobile();
                  }}
                  className={subItemClass(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                    <span>{t('nav.bulkAutoTag')}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleExportCSV();
                    closeMobile();
                  }}
                  className={subItemClass(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{isHe ? 'ייצוא ל-CSV' : 'Export CSV'}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleExportAll();
                    closeMobile();
                  }}
                  className={subItemClass(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Download className="w-3.5 h-3.5 text-blue-500" />
                    <span>{isHe ? 'גיבוי JSON' : 'Export JSON'}</span>
                  </span>
                </button>
                {handleExportZip && (
                  <button
                    type="button"
                    onClick={() => {
                      handleExportZip();
                      closeMobile();
                    }}
                    disabled={isExportingZip}
                    className={`${subItemClass(false)} disabled:opacity-50`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Archive className="w-3.5 h-3.5 text-emerald-500" />
                      <span>
                        {isExportingZip
                          ? isHe ? 'מייצר ZIP...' : 'Creating ZIP...'
                          : isHe ? 'גיבוי מלא (ZIP)' : 'Full Backup (ZIP)'}
                      </span>
                    </span>
                  </button>
                )}
                {onOpenBatchExportPdf && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenBatchExportPdf();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{isHe ? 'ייצוא PDF' : 'Export PDF'}</span>
                    </span>
                  </button>
                )}
                {onOpenRemindersModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenRemindersModal();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5">
                      <Bell className="w-3.5 h-3.5 text-amber-500" />
                      <span>{isHe ? 'תזכורות משימה' : 'Reminders'}</span>
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsRtlTestsOpen(true);
                    closeMobile();
                  }}
                  className={subItemClass(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{t('nav.rtlReport')}</span>
                  </span>
                </button>
                {onOpenOnboarding && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenOnboarding();
                      closeMobile();
                    }}
                    className={subItemClass(false)}
                  >
                    <span className="flex items-center gap-2.5">
                      <Compass className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{isHe ? 'סיור ומדריך למשתמש' : 'Guided Tour'}</span>
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sleek, Compact Single-Row Footer (no battery clutter, no pulsing telemetry cards) */}
        <div
          className="px-3 py-2.5 border-t border-slate-200/80 dark:border-white/10 shrink-0 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]"
          style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
        >
          {user ? (
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-start rounded-xl px-1.5 py-1 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                {user.displayName
                  ? user.displayName[0].toUpperCase()
                  : user.email
                  ? user.email[0].toUpperCase()
                  : 'U'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {user.displayName || user.email?.split('@')[0] || (isHe ? 'משתמש' : 'User')}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                  {syncStatus === 'syncing'
                    ? isHe ? 'מסנכרן...' : 'Syncing...'
                    : pendingQueueCount > 0
                    ? isHe ? `${pendingQueueCount} ממתינים לסנכרון` : `${pendingQueueCount} pending sync`
                    : syncStatus === 'offline'
                    ? isHe ? 'אופליין · שמור מקומית' : 'Offline · saved locally'
                    : isHe ? 'מסונכרן בענן' : 'Cloud synced'}
                </div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsAuthModalOpen(true);
                closeMobile();
              }}
              className="flex items-center gap-2 min-h-[40px] px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity flex-1 justify-center"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isHe ? 'התחברות' : 'Sign in'}</span>
            </button>
          )}

          <div className="flex items-center gap-1 shrink-0">
            {user && onManualSync && (
              <button
                type="button"
                onClick={() => onManualSync()}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
                title={isHe ? 'סנכרן עכשיו' : 'Sync now'}
              >
                <RefreshCw className={`w-4 h-4 ${syncStatus === 'syncing' ? 'animate-spin text-indigo-500' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsSettingsModalOpen(true);
                closeMobile();
              }}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
              title={t('nav.settings')}
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              className="hidden md:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
              title={isHe ? 'קיצורי מקלדת' : 'Keyboard shortcuts'}
            >
              <Command className="w-4 h-4" />
            </button>

            {user && (
              <button
                type="button"
                onClick={() => logout()}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                title={isHe ? 'התנתק' : 'Sign out'}
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
