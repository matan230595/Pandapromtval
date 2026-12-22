import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Prompt, Folder } from '../types';
import {
  Search,
  Folder as FolderIcon,
  Plus,
  Copy,
  Check,
  Sparkles,
  GitBranch,
  Package,
  LayoutDashboard,
  BookOpen,
  Globe,
  BarChart3,
  Calendar,
  Hash,
  Moon,
  Sun,
  Focus,
  CornerDownLeft,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CommandActionItem {
  id: string;
  section: 'actions' | 'navigation' | 'prompts' | 'folders' | 'tags';
  label: string;
  subtitle?: string;
  keywords: string;
  icon: React.ReactNode;
  shortcut?: string;
  onExecute: () => void;
  quickCopyText?: string;
}

interface Props {
  isOpen: boolean;
  setIsOpen: (val: boolean) => void;
  prompts: Prompt[];
  folders: Folder[];
  selectedPrompt?: Prompt | null;
  allTags?: string[];
  isDark?: boolean;
  isFocusMode?: boolean;
  onSelectPrompt: (id: string) => void;
  onSelectFolder: (id: string) => void;
  onSelectTag?: (tag: string) => void;
  onCreatePrompt: () => void;
  onNavigateView?: (view: string, options?: { communityTab?: 'discover' | 'packs' }) => void;
  onOpenCoach?: () => void;
  onToggleTheme?: () => void;
  onToggleFocusMode?: () => void;
  onCopyPrompt?: (content: string, id?: string) => void;
}

export const CommandPalette: React.FC<Props> = ({
  isOpen,
  setIsOpen,
  prompts,
  folders,
  selectedPrompt,
  allTags = [],
  isDark = false,
  isFocusMode = false,
  onSelectPrompt,
  onSelectFolder,
  onSelectTag,
  onCreatePrompt,
  onNavigateView,
  onOpenCoach,
  onToggleTheme,
  onToggleFocusMode,
  onCopyPrompt,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen(!isOpen);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, setIsOpen]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const allItems = useMemo<CommandActionItem[]>(() => {
    const items: CommandActionItem[] = [];

    // 1. Primary Quick Actions
    items.push({
      id: 'act-new-prompt',
      section: 'actions',
      label: 'צור פרומפט חדש',
      subtitle: 'פתח עורך פרומפט חדש',
      keywords: 'new create prompt חדש צור פרומפט',
      icon: <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
      shortcut: 'N',
      onExecute: () => {
        onCreatePrompt();
        setIsOpen(false);
      },
    });

    if (onOpenCoach) {
      items.push({
        id: 'act-ai-coach',
        section: 'actions',
        label: selectedPrompt ? `מאמן AI: שפר את "${selectedPrompt.title}"` : 'פתח מאמן פרומפטים AI (רובריקה + Diff)',
        subtitle: 'אבחון 6 קריטריונים ושכתוב מילה-במילה מול Gemini',
        keywords: 'coach optimize improve rubric diff מאמן שפר שיפור רובריקה ai',
        icon: <Sparkles className="w-4 h-4 text-amber-500" />,
        onExecute: () => {
          onOpenCoach();
          setIsOpen(false);
        },
      });
    }

    if (onNavigateView) {
      items.push({
        id: 'act-open-chains',
        section: 'actions',
        label: 'הרץ שרשרת פרומפטים (Chain Studio)',
        subtitle: 'הרצה מקצה-לקצה של שלבים מרובים עם היסטוריה',
        keywords: 'workflow chain pipeline studio שרשרת זרימה הרצה',
        icon: <GitBranch className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        onExecute: () => {
          onNavigateView('workflows');
          setIsOpen(false);
        },
      });

      items.push({
        id: 'act-community-packs',
        section: 'actions',
        label: 'ייבא ערכות פרומפטים נבחרות (Prompt Packs)',
        subtitle: 'אוספי קהילה מוכנים לייבוא בלחיצה אחת',
        keywords: 'packs bundle community import ערכות חבילות קהילה ייבוא',
        icon: <Package className="w-4 h-4 text-indigo-500" />,
        onExecute: () => {
          onNavigateView('community', { communityTab: 'packs' });
          setIsOpen(false);
        },
      });
    }

    if (onToggleFocusMode) {
      items.push({
        id: 'act-focus-mode',
        section: 'actions',
        label: isFocusMode ? 'צא ממצב פוקוס נקי' : 'הפעל מצב פוקוס נקי',
        subtitle: 'צמצום הסחות דעת לעבודה ממוקדת',
        keywords: 'focus clean zen mode פוקוס נקי מיקוד',
        icon: <Focus className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
        onExecute: () => {
          onToggleFocusMode();
          setIsOpen(false);
        },
      });
    }

    if (onToggleTheme) {
      items.push({
        id: 'act-toggle-theme',
        section: 'actions',
        label: isDark ? 'עבור למצב בהיר (Light)' : 'עבור למצב כהה (Dark)',
        subtitle: 'החלפת ערכת צבעים',
        keywords: 'theme dark light mode צבע כהה בהיר',
        icon: isDark ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-indigo-500" />,
        onExecute: () => {
          onToggleTheme();
          setIsOpen(false);
        },
      });
    }

    // 2. Navigation Views
    if (onNavigateView) {
      const views: Array<{ id: string; label: string; keywords: string; icon: React.ReactNode }> = [
        { id: 'dashboard', label: 'עבור ללוח בקרה (Dashboard)', keywords: 'dashboard home ראשי לוח בקרה', icon: <LayoutDashboard className="w-4 h-4 text-slate-500" /> },
        { id: 'library', label: 'עבור לספריית הפרומפטים', keywords: 'library prompts vault ספרייה כספת', icon: <BookOpen className="w-4 h-4 text-slate-500" /> },
        { id: 'community', label: 'עבור לקהילה ויוצרים', keywords: 'community discover creators קהילה יוצרים', icon: <Globe className="w-4 h-4 text-slate-500" /> },
        { id: 'insights', label: 'עבור לתובנות ואנליטיקה', keywords: 'insights analytics stats תובנות נתונים', icon: <BarChart3 className="w-4 h-4 text-slate-500" /> },
        { id: 'calendar', label: 'עבור ללוח זמנים ותזכורות', keywords: 'calendar schedule reminders יומן תזכורות', icon: <Calendar className="w-4 h-4 text-slate-500" /> },
      ];
      views.forEach((v) => {
        items.push({
          id: `nav-${v.id}`,
          section: 'navigation',
          label: v.label,
          keywords: v.keywords,
          icon: v.icon,
          onExecute: () => {
            onNavigateView(v.id);
            setIsOpen(false);
          },
        });
      });
    }

    // 3. Prompts
    prompts.forEach((p) => {
      items.push({
        id: `prompt-${p.id}`,
        section: 'prompts',
        label: p.title,
        subtitle: `${p.platform || 'כללי'} · ${(p.tags || []).slice(0, 3).map((t) => `#${t}`).join(' ') || p.content.slice(0, 60)}`,
        keywords: `${p.title} ${p.description || ''} ${p.content.slice(0, 240)} ${(p.tags || []).join(' ')} ${p.platform || ''}`,
        icon: <BookOpen className="w-4 h-4 text-indigo-500" />,
        quickCopyText: p.content,
        onExecute: () => {
          onSelectPrompt(p.id);
          setIsOpen(false);
        },
      });
    });

    // 4. Folders
    folders.forEach((f) => {
      items.push({
        id: `folder-${f.id}`,
        section: 'folders',
        label: f.name,
        subtitle: 'תיקייה בספרייה',
        keywords: `folder תיקייה ${f.name}`,
        icon: <FolderIcon className="w-4 h-4 text-amber-500" />,
        onExecute: () => {
          onSelectFolder(f.id);
          setIsOpen(false);
        },
      });
    });

    // 5. Tags
    if (onSelectTag) {
      allTags.slice(0, 24).forEach((tag) => {
        items.push({
          id: `tag-${tag}`,
          section: 'tags',
          label: `#${tag}`,
          subtitle: 'סנן ספרייה לפי תגית',
          keywords: `tag תגית #${tag} ${tag}`,
          icon: <Hash className="w-4 h-4 text-emerald-500" />,
          onExecute: () => {
            onSelectTag(tag);
            setIsOpen(false);
          },
        });
      });
    }

    return items;
  }, [
    prompts,
    folders,
    allTags,
    selectedPrompt,
    isDark,
    isFocusMode,
    onCreatePrompt,
    onOpenCoach,
    onNavigateView,
    onToggleFocusMode,
    onToggleTheme,
    onSelectPrompt,
    onSelectFolder,
    onSelectTag,
    setIsOpen,
  ]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Show compact curated default set: actions + top 6 prompts + top 4 folders
      return [
        ...allItems.filter((i) => i.section === 'actions'),
        ...allItems.filter((i) => i.section === 'prompts').slice(0, 6),
        ...allItems.filter((i) => i.section === 'folders').slice(0, 4),
      ];
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    return allItems
      .filter((item) => {
        const haystack = `${item.label} ${item.subtitle || ''} ${item.keywords}`.toLowerCase();
        return tokens.every((t) => haystack.includes(t));
      })
      .slice(0, 30);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Keyboard arrow navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleNav = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0
        );
      } else if (e.key === 'Enter' && filteredItems[activeIndex]) {
        e.preventDefault();
        filteredItems[activeIndex].onExecute();
      }
    };
    window.addEventListener('keydown', handleNav);
    return () => window.removeEventListener('keydown', handleNav);
  }, [isOpen, filteredItems, activeIndex]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-cmd-idx="${activeIndex}"]`);
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const handleQuickCopy = async (e: React.MouseEvent, item: CommandActionItem) => {
    e.stopPropagation();
    if (!item.quickCopyText) return;
    if (onCopyPrompt) {
      onCopyPrompt(item.quickCopyText, item.id.replace('prompt-', ''));
    } else {
      await navigator.clipboard.writeText(item.quickCopyText).catch(() => {});
    }
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1400);
  };

  const sectionLabels: Record<CommandActionItem['section'], string> = {
    actions: 'פעולות מהירות',
    navigation: 'ניווט מהיר',
    prompts: 'פרומפטים בספרייה',
    folders: 'תיקיות',
    tags: 'תגיות',
  };

  let lastSection: CommandActionItem['section'] | null = null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[220] flex items-start justify-center pt-[8vh] sm:pt-[12vh] px-3 sm:px-4"
          dir="rtl"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -12 }}
            transition={{ duration: 0.14 }}
            className="relative w-full max-w-2xl bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[78dvh]"
          >
            {/* Search Input */}
            <div className="flex items-center px-4 py-3 border-b border-slate-200 dark:border-white/10 gap-3">
              <Search className="w-5 h-5 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="חפש פרומפטים, תיקיות, #תגיות, שרשראות AI או פעולות..."
                className="flex-1 bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 text-sm sm:text-base outline-none min-h-[36px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  aria-label="נקה חיפוש"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="hidden sm:inline-flex items-center px-2 py-1 text-[11px] font-bold text-slate-400 bg-slate-100 dark:bg-white/5 rounded-md border border-slate-200 dark:border-white/10"
              >
                ESC
              </button>
            </div>

            {/* Results List */}
            <div ref={listRef} className="overflow-y-auto p-2 space-y-1 flex-1">
              {filteredItems.length === 0 ? (
                <div className="py-12 text-center space-y-1">
                  <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    לא נמצאו תוצאות עבור &ldquo;{query}&rdquo;
                  </div>
                  <div className="text-xs text-slate-500">
                    נסה מילת חיפוש אחרת, #תגית, או שם פעולה כמו &ldquo;מאמן&rdquo; או &ldquo;שרשרת&rdquo;.
                  </div>
                </div>
              ) : (
                filteredItems.map((item, idx) => {
                  const showHeader = item.section !== lastSection;
                  lastSection = item.section;
                  const isActive = idx === activeIndex;

                  return (
                    <React.Fragment key={item.id}>
                      {showHeader && (
                        <div className="px-3 pt-2.5 pb-1 text-[11px] font-bold text-slate-400 dark:text-slate-500">
                          {sectionLabels[item.section]}
                        </div>
                      )}
                      <div
                        data-cmd-idx={idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.onExecute}
                        role="button"
                        tabIndex={0}
                        className={`w-full min-h-[46px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-indigo-50 dark:bg-indigo-500/15 text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center shrink-0">
                            {item.icon}
                          </div>
                          <div className="min-w-0 flex-1 text-right">
                            <div className="text-sm font-bold truncate">{item.label}</div>
                            {item.subtitle && (
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.quickCopyText && (
                            <button
                              type="button"
                              onClick={(e) => handleQuickCopy(e, item)}
                              className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
                              title="העתק פרומפט מיידית"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span className="hidden sm:inline">העתק</span>
                            </button>
                          )}
                          {isActive && (
                            <CornerDownLeft className="w-3.5 h-3.5 text-indigo-500 shrink-0 hidden sm:block" />
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })
              )}
            </div>

            {/* Footer Keyboard Hints */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-black/30 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-3">
                <span>↑↓ לניווט</span>
                <span>↵ להפעלה</span>
                <span>ESC לסגירה</span>
              </div>
              <span className="font-mono">⌘K / Ctrl+K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
