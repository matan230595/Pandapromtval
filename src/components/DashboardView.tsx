import React, { useMemo, useState, useEffect } from 'react';
import { Prompt, Folder, PlatformConfig, PromptReminder, Category } from '../types';
import { 
  Plus, Clock, Heart, ArrowLeft, Terminal, TrendingUp, Star, Zap, Search, 
  Activity, Calendar, Bot, BarChart2, Target, CheckCircle2, Edit2, Sparkles, 
  Tag, Hash, Leaf, RefreshCw, AlertTriangle, ArrowUpRight, Check, ListChecks, 
  Bell, Sun, CheckSquare, Square, CalendarDays, Flame, Award, SlidersHorizontal, ArrowDownRight, Layers, Copy,
  GitBranch, Package, Command
} from 'lucide-react';
import { motion } from 'motion/react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, YAxis, CartesianGrid, ScatterChart, Scatter, ZAxis, Cell, Legend } from 'recharts';
import { RecommendationsSection } from './RecommendationsSection';
import { InsightsDashboardWidget } from './InsightsDashboardWidget';
import { WeeklyUsageComparisonChart } from './WeeklyUsageComparisonChart';
import { ComplexityScoreBadge } from './ComplexityScoreBadge';
import { Language } from '../i18n';

interface Props {
  prompts: Prompt[];
  folders: Folder[];
  platforms: Record<string, PlatformConfig>;
  categories?: Category[];
  language?: Language;
  onSelectPrompt: (id: string) => void;
  onCreatePrompt: () => void;
  onNavigateToLibrary: (folderId?: string) => void;
  onNavigateToInsights?: () => void;
  onSelectTag?: (tag: string) => void;
  onCopyPrompt?: (content: string, id: string) => void;
  copiedPromptId?: string | null;
  powerSaveMode?: boolean;
  togglePowerSaveMode?: () => void;
  onSaveReminder?: (promptId: string, reminder: PromptReminder | null) => void;
  onOpenRemindersModal?: () => void;
  onNavigateToCalendar?: () => void;
  onNavigateToWorkflows?: () => void;
  onOpenCoach?: () => void;
  onNavigateToCommunityPacks?: () => void;
  onOpenCommandPalette?: () => void;
}

export const DashboardView: React.FC<Props> = ({ 
  prompts, 
  folders, 
  platforms,
  categories = [],
  language = 'he',
  onSelectPrompt, 
  onCreatePrompt, 
  onNavigateToLibrary,
  onNavigateToInsights,
  onSelectTag,
  onCopyPrompt,
  copiedPromptId,
  powerSaveMode = false,
  togglePowerSaveMode,
  onSaveReminder,
  onOpenRemindersModal,
  onNavigateToCalendar,
  onNavigateToWorkflows,
  onOpenCoach,
  onNavigateToCommunityPacks,
  onOpenCommandPalette
}) => {
  const [lastRefreshed, setLastRefreshed] = useState<Date>(() => new Date());
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const [localCopiedId, setLocalCopiedId] = useState<string | null>(null);

  const handleCopyItem = (e: React.MouseEvent, prompt: Prompt) => {
    e.stopPropagation();
    if (onCopyPrompt) {
      onCopyPrompt(prompt.content, prompt.id);
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(prompt.content).catch(() => {});
    }
    setLocalCopiedId(prompt.id);
    setTimeout(() => setLocalCopiedId(prev => (prev === prompt.id ? null : prev)), 1800);
  };

  const isPromptCopied = (id: string) => copiedPromptId === id || localCopiedId === id;

  // Auto-refresh periodically (pauses when powerSaveMode is true)
  useEffect(() => {
    if (powerSaveMode) return; // Paused in Energy Saver mode

    const interval = setInterval(() => {
      setLastRefreshed(new Date());
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [powerSaveMode]);

  const handleManualRefresh = () => {
    setIsManualRefreshing(true);
    setLastRefreshed(new Date());
    setTimeout(() => setIsManualRefreshing(false), 500);
  };
  
  const recentPrompts = useMemo(() => {
    return [...prompts]
      .sort((a, b) => new Date(b.lastUsedAt || b.updatedAt).getTime() - new Date(a.lastUsedAt || a.updatedAt).getTime())
      .slice(0, 5);
  }, [prompts]);

  const favoritePrompts = useMemo(() => {
    return prompts.filter(p => p.favorite).slice(0, 5);
  }, [prompts]);


  const platformUsageData = useMemo(() => {
    const usage: Record<string, number> = {};
    prompts.forEach(p => {
      const pName = p.platform || 'General';
      usage[pName] = (usage[pName] || 0) + (p.useCount || 0);
    });
    return Object.entries(usage)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5); // top 5
  }, [prompts]);

  const [usageViewTab, setUsageViewTab] = useState<'all' | 'top' | 'bottom'>('all');

  const usageComparisonData = useMemo(() => {
    if (!prompts || prompts.length === 0) {
      return { top5: [], bottom5: [], topItems: [], bottomItems: [], displayItems: [] };
    }

    const sortedDesc = [...prompts].sort((a, b) => (b.useCount || 0) - (a.useCount || 0));
    const top5 = sortedDesc.slice(0, 5);

    const sortedAsc = [...prompts].sort((a, b) => (a.useCount || 0) - (b.useCount || 0));
    const bottom5 = sortedAsc.slice(0, 5);

    const topItems = top5.map((p) => ({
      id: p.id,
      name: p.title.length > 20 ? p.title.substring(0, 20) + '...' : p.title,
      fullName: p.title,
      uses: p.useCount || 0,
      group: 'הכי בשימוש (Most Used)',
      type: 'top' as const,
      color: '#10b981', // emerald
      status: (p.useCount || 0) >= 10 ? 'ROI גבוה מאוד 🚀' : 'שימוש תדיר ⭐',
      platform: p.platform || 'General'
    }));

    const bottomItems = bottom5.map((p) => ({
      id: p.id,
      name: p.title.length > 20 ? p.title.substring(0, 20) + '...' : p.title,
      fullName: p.title,
      uses: p.useCount || 0,
      group: 'הכי פחות בשימוש (Least Used)',
      type: 'bottom' as const,
      color: '#f59e0b', // amber
      status: (p.useCount || 0) === 0 ? 'ללא שימוש / רדום 💤' : 'שימוש מועט / לבחינה ⚠️',
      platform: p.platform || 'General'
    }));

    let displayItems = [...topItems, ...bottomItems];
    if (usageViewTab === 'top') displayItems = topItems;
    if (usageViewTab === 'bottom') displayItems = bottomItems;

    return { top5, bottom5, topItems, bottomItems, displayItems };
  }, [prompts, usageViewTab]);

  const totalUses = useMemo(() => {
    return prompts.reduce((sum, p) => sum + (p.useCount || 0), 0);
  }, [prompts]);

  
  const heatmapData = useMemo(() => {
    const dataMap: Record<string, number> = {};
    prompts.forEach(p => {
      (p.usageHistory || []).forEach(iso => {
        const d = new Date(iso);
        const day = d.getDay();
        const hour = d.getHours();
        const key = `${day}-${hour}`;
        dataMap[key] = (dataMap[key] || 0) + 1;
      });
    });
    const result = [];
    for(let day=0; day<7; day++) {
      for(let hour=0; hour<24; hour++) {
        const val = dataMap[`${day}-${hour}`];
        if (val) {
          result.push({ day, hour, value: val });
        }
      }
    }
    return result;
  }, [prompts]);

  const timeSaved = useMemo(() => {
    // Assuming each prompt saves about 10 minutes of work on average
    const minutes = totalUses * 10;
    if (minutes > 60) {
      return `${Math.floor(minutes / 60)} שעות`;
    }
    return `${minutes} דקות`;
  }, [totalUses]);

  // Visual Tag Cloud Data Calculation
  const tagStats = useMemo(() => {
    const counts: Record<string, number> = {};
    prompts.forEach(p => {
      (p.tags || []).forEach(t => {
        const trimmed = t.trim();
        if (trimmed) {
          counts[trimmed] = (counts[trimmed] || 0) + 1;
        }
      });
    });

    const entries = Object.entries(counts).map(([name, count]) => ({ name, count }));
    if (entries.length === 0) return { tags: [], min: 0, max: 0, totalCount: 0 };

    entries.sort((a, b) => b.count - a.count);
    const max = Math.max(...entries.map(e => e.count), 1);
    const min = Math.min(...entries.map(e => e.count), 1);
    const totalCount = entries.reduce((sum, e) => sum + e.count, 0);
    return { tags: entries, min, max, totalCount };
  }, [prompts]);

  // Daily Prompt Usage Goal State & Calculation
  const [dailyGoal, setDailyGoal] = useState<number>(() => {
    try {
      const saved = localStorage.getItem("promptvault_daily_goal");
      return saved ? Math.max(1, parseInt(saved, 10)) : 5;
    } catch {
      return 5;
    }
  });
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [customGoalInput, setCustomGoalInput] = useState(dailyGoal.toString());

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const promptsUsedToday = useMemo(() => {
    let count = 0;
    prompts.forEach(p => {
      if (p.usageHistory && Array.isArray(p.usageHistory)) {
        count += p.usageHistory.filter(ts => ts.startsWith(todayStr)).length;
      } else if (p.lastUsedAt && p.lastUsedAt.startsWith(todayStr)) {
        count += 1;
      }
    });
    return count;
  }, [prompts, todayStr]);

  const goalProgressPct = Math.min(100, Math.round((promptsUsedToday / dailyGoal) * 100));
  const isGoalCompleted = promptsUsedToday >= dailyGoal;

  const handleUpdateGoal = (num: number) => {
    const val = Math.max(1, Math.min(100, num));
    setDailyGoal(val);
    setCustomGoalInput(val.toString());
    try {
      localStorage.setItem("promptvault_daily_goal", val.toString());
    } catch (e) {
      console.error(e);
    }
    setIsEditingGoal(false);
  };

  // Today's Due Tasks & Daily Agenda State
  const [todayTasksFilter, setTodayTasksFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const isDateToday = (dateStr?: string) => {
    if (!dateStr) return false;
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return false;
      const today = new Date();
      return (
        d.getFullYear() === today.getFullYear() &&
        d.getMonth() === today.getMonth() &&
        d.getDate() === today.getDate()
      );
    } catch {
      return false;
    }
  };

  const todayPrompts = useMemo(() => {
    return prompts
      .filter(p => p.reminder && isDateToday(p.reminder.dateTime))
      .sort((a, b) => {
        if (a.reminder?.isCompleted !== b.reminder?.isCompleted) {
          return a.reminder?.isCompleted ? 1 : -1;
        }
        return new Date(a.reminder!.dateTime).getTime() - new Date(b.reminder!.dateTime).getTime();
      });
  }, [prompts]);

  const todayPendingCount = useMemo(() => {
    return todayPrompts.filter(p => !p.reminder?.isCompleted).length;
  }, [todayPrompts]);

  const todayCompletedCount = useMemo(() => {
    return todayPrompts.filter(p => p.reminder?.isCompleted).length;
  }, [todayPrompts]);

  const displayedTodayPrompts = useMemo(() => {
    if (todayTasksFilter === 'pending') {
      return todayPrompts.filter(p => !p.reminder?.isCompleted);
    }
    if (todayTasksFilter === 'completed') {
      return todayPrompts.filter(p => p.reminder?.isCompleted);
    }
    return todayPrompts;
  }, [todayPrompts, todayTasksFilter]);

  const handleToggleTaskCompleted = (p: Prompt, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!p.reminder || !onSaveReminder) return;
    const updatedReminder: PromptReminder = {
      ...p.reminder,
      isCompleted: !p.reminder.isCompleted
    };
    onSaveReminder(p.id, updatedReminder);
  };

  const PromptCard: React.FC<{ prompt: Prompt }> = ({ prompt }) => {
    const copied = isPromptCopied(prompt.id);
    return (
      <motion.div
        whileHover={{ y: -4, scale: 1.02 }}
        onClick={() => onSelectPrompt(prompt.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectPrompt(prompt.id); } }}
        className="bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/5 p-5 rounded-2xl shadow-sm text-start flex flex-col h-full transition-all hover:shadow-lg hover:border-blue-500/30 group cursor-pointer"
      >
        <div className="flex justify-between items-start gap-2 mb-3">
          <span className={`text-[10px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wider ${platforms[prompt.platform]?.bgColor || 'bg-slate-100'} ${platforms[prompt.platform]?.textColor || 'text-slate-600'}`}>
            {platforms[prompt.platform]?.name || prompt.platform}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => handleCopyItem(e, prompt)}
              className={`min-h-[40px] sm:min-h-[30px] inline-flex items-center gap-1 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-bold transition-all active:scale-95 ${
                copied
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white border border-indigo-200/70 dark:border-indigo-800/50'
              }`}
              title="העתק פרומפט ללוח"
              aria-label="העתק פרומפט ללוח"
            >
              {copied ? <Check className="w-3 h-3 stroke-[3]" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'הועתק!' : 'העתק'}</span>
            </button>
            {prompt.favorite && <Heart className="w-4 h-4 text-red-500 fill-current" />}
          </div>
        </div>
        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-2 line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{prompt.title}</h4>
        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed flex-1">{prompt.content}</p>
        
        <div className="mt-4 flex items-center justify-between gap-2 text-xs text-slate-400 dark:text-slate-500 border-t border-slate-100 dark:border-white/5 pt-3 w-full">
          <div className="flex items-center gap-2 min-w-0">
            <ComplexityScoreBadge
              content={prompt.content}
              title={prompt.title}
              variables={prompt.variables}
              variant="compact"
            />
            <span className="flex items-center gap-1 truncate tabular-nums">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              {new Date(prompt.updatedAt).toLocaleDateString('he-IL')}
            </span>
          </div>
          <span className="flex items-center gap-1.5 bg-slate-50 dark:bg-white/5 px-2 py-1 rounded-md tabular-nums shrink-0">
            <Terminal className="w-3 h-3" /> {prompt.useCount || 0} שימושים
          </span>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 sm:space-y-8 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-12" dir="rtl">
      
      {/* Energy Saving Mode Notice / Refresh Bar */}
      {powerSaveMode ? (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-800 dark:text-emerald-200 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 shrink-0">
              <Leaf className="w-4 h-4" />
            </span>
            <div>
              <span className="font-extrabold text-sm block">מצב חיסכון באנרגיה פעיל</span>
              <span className="text-emerald-700 dark:text-emerald-300 text-[11px]">
                רענון אוטומטי של תצוגות הדשבורד מושהה ואנימציות הופחתו לשמירה על חיי הסוללה.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleManualRefresh}
              disabled={isManualRefreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold bg-white dark:bg-white/10 hover:bg-emerald-100 dark:hover:bg-white/15 text-emerald-700 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 transition-colors shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isManualRefreshing ? 'animate-spin' : ''}`} />
              <span>רענן כעת</span>
            </button>
            {togglePowerSaveMode && (
              <button
                onClick={togglePowerSaveMode}
                className="px-3 py-1.5 rounded-xl font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-emerald-100/50 dark:hover:bg-white/5 transition-colors"
              >
                בטל חיסכון
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between flex-wrap gap-2 px-1 sm:px-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>רענון אוטומטי של נתונים פעיל</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="tabular-nums">עודכן לאחרונה: {lastRefreshed.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            <button
              type="button"
              onClick={handleManualRefresh}
              className="min-w-[44px] min-h-[44px] sm:min-w-[28px] sm:min-h-[28px] -me-2 sm:me-0 flex items-center justify-center rounded-xl hover:text-indigo-600 dark:hover:text-indigo-400 active:scale-95 transition-colors"
              title="רענן נתונים כעת"
              aria-label="רענן נתונים כעת"
            >
              <RefreshCw className={`w-3.5 h-3.5 sm:w-3 sm:h-3 ${isManualRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* Header / Hero */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-slate-900 dark:bg-black border border-slate-800 rounded-2xl sm:rounded-[2rem] p-5 sm:p-8 md:p-12 text-white shadow-xl relative overflow-hidden"
      >
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 mix-blend-overlay"></div>
        <div className="absolute -top-24 -end-24 w-64 h-64 bg-white opacity-10 rounded-full blur-3xl"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 sm:gap-8">
          <div className="space-y-4 sm:space-y-6 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-[11px] sm:text-xs font-bold uppercase tracking-widest text-blue-50 border border-white/20">
              <SparkleIcon /> המרחב האישי שלך ב-PandaPrompt
            </div>
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
              הפרומפטים שלך, <br />
              <span className="text-blue-100">מסודרים וחכמים.</span>
            </h1>
            <p className="text-blue-50 text-sm sm:text-lg leading-relaxed opacity-90">
              נהל, שפר עם מאמן AI, הרץ שרשראות פרומפטים מקצה לקצה וייבא ערכות קהילה בלחיצת כפתור.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 pt-1 sm:pt-2">
              <button onClick={onCreatePrompt} className="w-full sm:w-auto min-h-[48px] bg-white text-blue-600 hover:bg-blue-50 px-5 sm:px-8 py-3.5 sm:py-4 rounded-2xl font-bold flex items-center justify-center gap-2.5 sm:gap-3 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 text-sm sm:text-base">
                <Plus className="w-5 h-5" /> צור פרומפט חדש
              </button>
              <button onClick={() => onNavigateToLibrary()} className="w-full sm:w-auto min-h-[48px] bg-blue-700/50 hover:bg-blue-700/70 backdrop-blur-md border border-white/20 text-white px-5 sm:px-8 py-3.5 sm:py-4 rounded-2xl font-bold flex items-center justify-center gap-2.5 sm:gap-3 transition-all text-sm sm:text-base">
                <Search className="w-5 h-5" /> חיפוש בספריה
              </button>
            </div>
          </div>
          <div className="hidden md:flex shrink-0 relative">
             <div className="absolute inset-0 bg-blue-500/20 blur-3xl rounded-full"></div>
             <Bot className="relative z-10 w-48 h-48 lg:w-64 lg:h-64 text-blue-400 opacity-20 drop-shadow-2xl" />
          </div>
        </div>
      </motion.div>

      {/* Upgraded Capabilities Quick Launch Strip */}
      {(onNavigateToWorkflows || onOpenCoach || onNavigateToCommunityPacks || onOpenCommandPalette) && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {onNavigateToWorkflows && (
            <button
              type="button"
              onClick={onNavigateToWorkflows}
              className="text-right min-h-[84px] p-4 rounded-2xl bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 hover:border-emerald-400 dark:hover:border-emerald-500/50 transition-colors flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <GitBranch className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white">סטודיו שרשראות AI</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  הרצת שלבים מרובים מול Gemini עם תבניות והיסטוריית ריצות
                </div>
              </div>
            </button>
          )}

          {onOpenCoach && (
            <button
              type="button"
              onClick={onOpenCoach}
              className="text-right min-h-[84px] p-4 rounded-2xl bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 hover:border-amber-400 dark:hover:border-amber-500/50 transition-colors flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white">מאמן פרומפטים AI</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  אבחון ב-6 מדדי רובריקה ושכתוב עם השוואת Diff מילה-במילה
                </div>
              </div>
            </button>
          )}

          {onNavigateToCommunityPacks && (
            <button
              type="button"
              onClick={onNavigateToCommunityPacks}
              className="text-right min-h-[84px] p-4 rounded-2xl bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white">ערכות פרומפטים נבחרות</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  ייבוא ערכות שלמות בלחיצה ומעקב אחר יוצרים מובילים
                </div>
              </div>
            </button>
          )}

          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="text-right min-h-[84px] p-4 rounded-2xl bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 hover:border-slate-400 dark:hover:border-white/30 transition-colors flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <Command className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>סרגל פקודות מאוחד</span>
                  <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300">⌘K</kbd>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  חיפוש מהיר של פרומפטים, תגיות, תיקיות ופעולות מערכת
                </div>
              </div>
            </button>
          )}
        </section>
      )}

      
      {/* Quick Access Bar */}
      {recentPrompts.length > 0 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 no-scrollbar scroll-strip-x touch-pan-x snap-x -mx-4 px-4 sm:mx-0 sm:px-0">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 whitespace-nowrap">גישה מהירה:</span>
          {recentPrompts.map(p => {
            const copied = isPromptCopied(p.id);
            return (
              <div
                key={p.id}
                className="shrink-0 snap-start min-h-[44px] sm:min-h-[36px] flex items-center gap-1.5 bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 ps-3.5 pe-1.5 py-1 rounded-full text-sm font-medium hover:border-blue-500/50 transition-colors shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => onSelectPrompt(p.id)}
                  className="min-h-[38px] sm:min-h-[28px] flex items-center gap-2 hover:text-blue-600 transition-colors"
                >
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span className="max-w-[130px] truncate text-slate-700 dark:text-slate-300">{p.title}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => handleCopyItem(e, p)}
                  className={`min-w-[38px] min-h-[38px] sm:min-w-[28px] sm:min-h-[28px] flex items-center justify-center rounded-full transition-colors active:scale-95 ${
                    copied
                      ? 'bg-emerald-500 text-white'
                      : 'text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-400'
                  }`}
                  title={copied ? 'הועתק!' : 'העתק ללוח'}
                  aria-label={copied ? 'הועתק!' : 'העתק ללוח'}
                >
                  {copied ? <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3 stroke-[3]" /> : <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                </button>
              </div>
            );
          })}
        </div>
      )}

      
      
      {/* Daily Prompt Usage Goal Card */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-[#151515] border border-slate-200/80 dark:border-white/10 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3.5">
            <div className={`p-3 rounded-2xl shrink-0 ${isGoalCompleted ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'}`}>
              <Target className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">יעד שימוש יומי בפרומפטים</h3>
                {isGoalCompleted && (
                  <span className="flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" /> היעד הושלם!
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isGoalCompleted 
                  ? '🎉 מעולה! השגת את יעד הפרומפטים היומי שהצבת לעצמך היום.' 
                  : `השתמשת ב-${promptsUsedToday} מתוך ${dailyGoal} פרומפטים היום (נותרו עוד ${Math.max(0, dailyGoal - promptsUsedToday)})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end md:self-auto">
            <div className="text-start md:text-end">
              <span className="text-2xl font-black text-slate-900 dark:text-white">{promptsUsedToday}</span>
              <span className="text-sm font-bold text-slate-400 mx-1">/</span>
              <span className="text-sm font-bold text-slate-500">{dailyGoal} פרומפטים</span>
            </div>
            <button
              type="button"
              onClick={() => setIsEditingGoal(!isEditingGoal)}
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors border border-slate-200 dark:border-white/10 active:scale-95"
              title="ערוך יעד יומי"
              aria-label="ערוך יעד יומי"
            >
              <Edit2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Goal Editing Inline Form */}
        {isEditingGoal && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-4 p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">בחר יעד מהיר:</span>
              {[3, 5, 8, 10, 15, 20].map(val => (
                <button
                  key={val}
                  onClick={() => handleUpdateGoal(val)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                    dailyGoal === val
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:border-blue-400'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">או הזן מספר:</span>
              <input
                type="number"
                min="1"
                max="100"
                value={customGoalInput}
                onChange={(e) => setCustomGoalInput(e.target.value)}
                className="w-16 px-2.5 py-1 text-xs rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1a1a1a] text-center font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={() => handleUpdateGoal(parseInt(customGoalInput, 10) || 5)}
                className="px-3 py-1 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors"
              >
                שמור
              </button>
              <button
                onClick={() => setIsEditingGoal(false)}
                className="px-2.5 py-1 text-xs font-medium rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
              >
                ביטול
              </button>
            </div>
          </motion.div>
        )}

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="w-full h-3.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden p-0.5 relative">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${goalProgressPct}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className={`h-full rounded-full relative transition-colors ${
                isGoalCompleted
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-sm shadow-emerald-500/30'
                  : 'bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 shadow-sm shadow-indigo-500/20'
              }`}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>0 פרומפטים</span>
            <span className="font-bold text-slate-600 dark:text-slate-300">{goalProgressPct}% הושלם להיום</span>
            <span>יעד: {dailyGoal}</span>
          </div>
        </div>
      </motion.div>

      {/* Today's Due Tasks & Daily Agenda Section */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-[#151515] border border-slate-200/80 dark:border-white/10 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">סדר יום ומשימות להיום</h3>
                {todayPrompts.length > 0 && (
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                    todayPendingCount === 0
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                  }`}>
                    {todayPendingCount === 0
                      ? 'כל המשימות הושלמו! ✓'
                      : `${todayPendingCount} משימות להשלמה`}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                תכנון וניהול תזכורות המשימה שנקבעו להיום ({new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {todayPrompts.length > 0 && (
              <div className="flex items-center bg-slate-100 dark:bg-white/5 p-1 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setTodayTasksFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    todayTasksFilter === 'all'
                      ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  הכל ({todayPrompts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTodayTasksFilter('pending')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    todayTasksFilter === 'pending'
                      ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  ממתינות ({todayPendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTodayTasksFilter('completed')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    todayTasksFilter === 'completed'
                      ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  הושלמו ({todayCompletedCount})
                </button>
              </div>
            )}

            {onNavigateToCalendar && (
              <button
                type="button"
                onClick={onNavigateToCalendar}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40 transition-colors"
                title="צפה בלוח השנה והמשימות המלא"
              >
                <CalendarDays className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>לוח שנה ומשימות</span>
              </button>
            )}

            {onOpenRemindersModal && (
              <button
                type="button"
                onClick={onOpenRemindersModal}
                className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                title="פתח את מרכז כל התזכורות"
              >
                <Bell className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Content: List or Motivating Empty State */}
        {todayPrompts.length === 0 ? (
          <div className="py-8 px-4 text-center rounded-2xl bg-slate-50/50 dark:bg-white/[0.02] border border-dashed border-slate-200 dark:border-white/10 flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3 shadow-2xs">
              <Sun className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-black text-slate-800 dark:text-slate-200 mb-1">
              אין משימות או תזכורות שתוזמנו להיום! 🎉
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mb-4">
              סדר היום שלך נקי ופנוי ליצירה ולכתיבת פרומפטים חדשים. לחץ על פעמון התזכורת בכל פרומפט כדי לתזמן משימות לימים הקרובים.
            </p>
            <button
              type="button"
              onClick={() => onNavigateToLibrary()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-600 transition-colors shadow-2xs"
            >
              <span>עבור לספריית הפרומפטים</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : displayedTodayPrompts.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            אין משימות להצגה בסינון הנוכחי
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedTodayPrompts.map(p => {
              const rem = p.reminder!;
              const isPastTime = !rem.isCompleted && new Date(rem.dateTime) < new Date();
              const timeDisplay = new Date(rem.dateTime).toLocaleTimeString('he-IL', {
                hour: '2-digit',
                minute: '2-digit'
              });

              // Priority formatting (נמוכה, בינונית, גבוהה)
              const rawPriority = rem.priority;
              const isHigh = rawPriority === 'high' || rawPriority === 'urgent';
              const isLow = rawPriority === 'low';

              return (
                <div
                  key={p.id}
                  onClick={() => onSelectPrompt(p.id)}
                  className={`group p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                    rem.isCompleted
                      ? 'bg-slate-50/70 dark:bg-white/[0.02] border-slate-200/60 dark:border-white/5 opacity-75'
                      : isPastTime
                        ? 'bg-rose-50/40 dark:bg-rose-950/10 border-rose-200/80 dark:border-rose-900/40 hover:border-rose-300'
                        : 'bg-white dark:bg-[#191919] border-slate-200/80 dark:border-white/5 hover:border-indigo-300 dark:hover:border-indigo-700/50 shadow-2xs'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    {/* Toggle Completion Button */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleTaskCompleted(p, e)}
                      className={`p-1.5 rounded-xl transition-all shrink-0 mt-0.5 sm:mt-0 ${
                        rem.isCompleted
                          ? 'text-emerald-600 bg-emerald-100/60 dark:bg-emerald-950/60'
                          : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                      }`}
                      title={rem.isCompleted ? 'סמן כמשימה פתוחה' : 'סמן כמשימה שהושלמה'}
                    >
                      {rem.isCompleted ? (
                        <CheckSquare className="w-5 h-5" />
                      ) : (
                        <Square className="w-5 h-5" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`font-black text-sm transition-colors ${
                          rem.isCompleted
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                        }`}>
                          {p.title}
                        </span>

                        {/* Priority Badge */}
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                          isHigh
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                            : isLow
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                        }`}>
                          {isHigh ? (
                            <>
                              <AlertTriangle className="w-3 h-3 text-rose-500" />
                              <span>עדיפות גבוהה ⚡</span>
                            </>
                          ) : isLow ? (
                            <>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>עדיפות נמוכה</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 text-amber-500" />
                              <span>עדיפות בינונית</span>
                            </>
                          )}
                        </span>

                        {/* Platform / Folder Badge */}
                        {p.platform && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400">
                            {platforms[p.platform]?.name || p.platform}
                          </span>
                        )}
                      </div>

                      {/* Reminder Note */}
                      {rem.note && (
                        <p className={`text-xs mt-1 leading-relaxed ${
                          rem.isCompleted ? 'line-through text-slate-400' : 'text-slate-600 dark:text-slate-300'
                        }`}>
                          💬 {rem.note}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Scheduled Time & Open Action */}
                  <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0 ps-9 sm:ps-0">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-xl flex items-center gap-1.5 ${
                      rem.isCompleted
                        ? 'bg-slate-100 dark:bg-white/5 text-slate-400'
                        : isPastTime
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 font-black animate-pulse'
                          : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    }`}>
                      <Clock className="w-3.5 h-3.5" />
                      <span>{timeDisplay}</span>
                      {isPastTime && <span className="text-[10px]">(באיחור)</span>}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => handleCopyItem(e, p)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                        isPromptCopied(p.id)
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white'
                      }`}
                      title="העתק פרומפט ללוח"
                    >
                      {isPromptCopied(p.id) ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{isPromptCopied(p.id) ? 'הועתק!' : 'העתק'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectPrompt(p.id)}
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                      title="פתח פרומפט זה"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* Weekly Prompt Usage Comparison Bar Chart (This Week vs Last Week) */}
      <WeeklyUsageComparisonChart
        prompts={prompts}
        language={language}
        powerSaveMode={powerSaveMode}
        onNavigateToLibrary={() => onNavigateToLibrary()}
      />

      {/* InsightsDashboard Widget: Frequently Used Categories & Platforms */}
      <InsightsDashboardWidget
        prompts={prompts}
        platforms={platforms}
        folders={folders}
        categories={categories}
        language={language}
        powerSaveMode={powerSaveMode}
        onSelectPrompt={onSelectPrompt}
        onOpenFullInsights={onNavigateToInsights}
        compact
      />

      {/* Productivity Dashboard */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/10 dark:to-indigo-900/10 border border-blue-100 dark:border-blue-900/30 p-4 sm:p-6 rounded-2xl sm:rounded-3xl mb-6 sm:mb-8 mt-4 shadow-sm">
        <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-blue-500" /> דשבורד פרודוקטיביות ו-ROI
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">שימושים השבוע</div>
            <div className="text-3xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
              {prompts.filter(p => p.lastUsedAt && (new Date().getTime() - new Date(p.lastUsedAt).getTime()) / (1000 * 3600 * 24) <= 7).length}
            </div>
            <div className="text-xs text-slate-400 mt-1">פרומפטים פעילים</div>
          </div>
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">הכי פופולרי</div>
            <div className="space-y-2">
              {prompts.filter(p => (p.useCount || 0) > 0).sort((a,b) => (b.useCount || 0) - (a.useCount || 0)).slice(0, 2).map(p => (
                <button key={p.id} onClick={() => onSelectPrompt(p.id)} className="w-full text-start text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 truncate transition-colors">
                  • {p.title} <span className="text-xs text-slate-400 tabular-nums">({p.useCount})</span>
                </button>
              ))}
              {prompts.filter(p => (p.useCount || 0) > 0).length === 0 && <div className="text-sm text-slate-400">אין נתונים עדיין</div>}
            </div>
          </div>
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">חיסכון משוער (ROI)</div>
            <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ₪{Math.round(totalUses * 10 / 60 * 150)}
            </div>
            <div className="text-xs text-slate-400 mt-1 tabular-nums">
              עלות Tokens: ~₪{(totalUses * 1500 / 1000000 * 0.3).toFixed(2)}
            </div>
          </div>
          <div className="bg-white dark:bg-[#1a1a1a] rounded-2xl p-4 shadow-sm">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">משימות קרובות (תאריך יעד)</div>
            <div className="space-y-2">
              {prompts.filter(p => p.dueDate && new Date(p.dueDate).getTime() >= new Date().getTime()).sort((a,b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()).slice(0, 2).map(p => (
                <button key={p.id} onClick={() => onSelectPrompt(p.id)} className="w-full text-start text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-rose-600 truncate transition-colors flex justify-between items-center">
                  <span className="truncate me-2">• {p.title}</span>
                  <span className="text-xs text-rose-500 bg-rose-50 dark:bg-rose-900/20 px-1.5 py-0.5 rounded tabular-nums">{new Date(p.dueDate).toLocaleDateString('he-IL')}</span>
                </button>
              ))}
              {prompts.filter(p => p.dueDate && new Date(p.dueDate).getTime() >= new Date().getTime()).length === 0 && <div className="text-sm text-slate-400">אין משימות קרובות</div>}
            </div>
          </div>
        </div>
      </div>



      {/* Platform Usage Bar Chart */}
      <div className="bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-3xl p-6 mb-8 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-6 flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-indigo-500" /> שימוש לפי פלטפורמות AI (Top 5)
        </h3>
        <div className="h-64 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={platformUsageData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} layout="horizontal">
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#333" opacity={0.1} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#888' }} />
              <Tooltip 
                cursor={{ fill: 'rgba(99, 102, 241, 0.05)' }}
                contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                itemStyle={{ color: '#fff' }}
              />
              <Bar dataKey="count" name="שימושים" fill="#6366f1" radius={[4, 4, 0, 0]} isAnimationActive={!powerSaveMode} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Requirement 3: Most Used vs Least Used Prompts Value Analysis (Recharts) */}
      <div className="bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-3xl p-6 mb-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                <Flame className="w-5 h-5" />
              </span>
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
                ניתוח ערך ותפוקה: פרומפטים מובילים מול רדומים
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              השוואה ויזואלית בין הפרומפטים שמייצרים את עיקר הערך בעבודתך לבין פרומפטים שטרם מומשו וכדאי לשפר או לארכב
            </p>
          </div>

          {/* View Filter Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-2xl self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setUsageViewTab('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                usageViewTab === 'all'
                  ? 'bg-white dark:bg-[#252525] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              השוואה משולבת
            </button>
            <button
              type="button"
              onClick={() => setUsageViewTab('top')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                usageViewTab === 'top'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>המובילים (Top 5)</span>
            </button>
            <button
              type="button"
              onClick={() => setUsageViewTab('bottom')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                usageViewTab === 'bottom'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>הפחות בשימוש</span>
            </button>
          </div>
        </div>

        {/* Comparative Recharts Bar Chart */}
        <div className="h-72 w-full pt-2" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={usageComparisonData.displayItems}
              margin={{ top: 15, right: 15, left: -10, bottom: 25 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#888" opacity={0.12} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#888' }}
                interval={0}
                angle={-15}
                textAnchor="end"
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#888' }}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(99, 102, 241, 0.04)' }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-slate-900 dark:bg-black text-white p-3.5 rounded-2xl shadow-xl border border-slate-700 text-xs space-y-1.5 max-w-xs text-start" dir="rtl">
                        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-1.5">
                          <span className="font-extrabold text-sm line-clamp-1">{data.fullName}</span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                            data.type === 'top' ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                          }`}>
                            {data.group}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-slate-300">
                          <span>סך שימושים:</span>
                          <strong className="text-white font-mono text-sm">{data.uses} פעמים</strong>
                        </div>
                        <div className="flex items-center justify-between text-slate-300">
                          <span>סטטוס ערך:</span>
                          <span className="text-emerald-400 font-semibold">{data.status}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 pt-1 border-t border-white/10 flex items-center justify-between">
                          <span>פלטפורמה: {data.platform}</span>
                          <span className="text-indigo-400 font-bold">לחץ לפתיחה ↗</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar
                dataKey="uses"
                name="כמות שימושים"
                radius={[6, 6, 0, 0]}
                isAnimationActive={!powerSaveMode}
                onClick={(entry: any) => {
                  if (entry && entry.id) onSelectPrompt(entry.id);
                }}
                className="cursor-pointer"
              >
                {usageComparisonData.displayItems.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Legend / Key indicator */}
        <div className="flex items-center justify-center gap-6 pt-3 pb-5 border-b border-slate-100 dark:border-white/5 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-md bg-emerald-500 shadow-2xs" />
            <span className="font-bold text-slate-700 dark:text-slate-300">פרומפטים מובילים (ROI & ערך עבודה גבוה)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-md bg-amber-500 shadow-2xs" />
            <span className="font-bold text-slate-700 dark:text-slate-300">פרומפטים רדומים / מעוטי שימוש</span>
          </div>
        </div>

        {/* Side-by-Side Actionable Value Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5">
          {/* Top 5 Performers Card */}
          <div className="p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-950/60 bg-emerald-50/30 dark:bg-emerald-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-emerald-600" />
                <span>הנכסים המובילים שלך (Top 5 Value Prompts)</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                {usageComparisonData.top5.reduce((sum, p) => sum + (p.useCount || 0), 0)} שימושים במצטבר
              </span>
            </div>

            <div className="space-y-2">
              {usageComparisonData.top5.map((p, idx) => (
                <div
                  key={p.id}
                  onClick={() => onSelectPrompt(p.id)}
                  className="p-2.5 rounded-xl bg-white dark:bg-[#1f1f1f] border border-emerald-100 dark:border-emerald-900/40 hover:border-emerald-400 dark:hover:border-emerald-600 flex items-center justify-between gap-3 cursor-pointer transition-all hover:shadow-xs group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-black text-[11px] flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {p.title}
                      </h5>
                      <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                        <span>{platforms[p.platform]?.name || p.platform}</span>
                        <span>•</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {(p.useCount || 0) >= 10 ? 'מאיץ תפוקה מרכזי' : 'פעיל באופן עקבי'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-black font-mono text-xs">
                      {p.useCount || 0} שימושים
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopyItem(e, p)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                        isPromptCopied(p.id)
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white'
                      }`}
                      title="העתק פרומפט ללוח"
                    >
                      {isPromptCopied(p.id) ? <Check className="w-3 h-3 stroke-[3]" /> : <Copy className="w-3 h-3" />}
                      <span>{isPromptCopied(p.id) ? 'הועתק!' : 'העתק'}</span>
                    </button>
                    <button
                      type="button"
                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 group-hover:bg-emerald-600 group-hover:text-white text-slate-500 transition-colors"
                      title="פתח פרומפט"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom 5 Underutilized Prompts Card */}
          <div className="p-4 rounded-2xl border border-amber-200/80 dark:border-amber-950/60 bg-amber-50/30 dark:bg-amber-950/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-600" />
                <span>פרומפטים שדורשים תשומת לב (Underutilized & Dormant)</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                הזדמנויות לשדרוג
              </span>
            </div>

            <div className="space-y-2">
              {usageComparisonData.bottom5.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelectPrompt(p.id)}
                  className="p-2.5 rounded-xl bg-white dark:bg-[#1f1f1f] border border-amber-100 dark:border-amber-900/40 hover:border-amber-400 dark:hover:border-amber-600 flex items-center justify-between gap-3 cursor-pointer transition-all hover:shadow-xs group"
                >
                  <div className="min-w-0">
                    <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                      {p.title}
                    </h5>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                      <span>{platforms[p.platform]?.name || p.platform}</span>
                      <span>•</span>
                      <span className="text-amber-600 dark:text-amber-400 font-semibold">
                        {(p.useCount || 0) === 0 ? 'טרם שומש - מומלץ לבדוק' : 'שימוש מועט'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-black font-mono text-xs">
                      {p.useCount || 0} שימושים
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopyItem(e, p)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                        isPromptCopied(p.id)
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white'
                      }`}
                      title="העתק פרומפט ללוח"
                    >
                      {isPromptCopied(p.id) ? <Check className="w-3 h-3 stroke-[3]" /> : <Copy className="w-3 h-3" />}
                      <span>{isPromptCopied(p.id) ? 'הועתק!' : 'העתק'}</span>
                    </button>
                    <button
                      type="button"
                      className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/40 dark:hover:bg-amber-900/70 text-amber-800 dark:text-amber-200 text-[10px] font-bold transition-colors"
                      title="פתח פרומפט לבחינה ושדרוג"
                    >
                      שדרג
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      
      {/* Usage Heatmap */}
      <div className="bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-3xl p-6 mb-8 shadow-sm">
        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-6 flex items-center gap-2">
          <Activity className="w-5 h-5 text-rose-500" /> מפת חום - פעילות לאורך השבוע
        </h3>
        <div className="h-64 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
              <XAxis type="number" dataKey="hour" name="שעה" unit=":00" domain={[0, 23]} tickCount={24} tick={{ fontSize: 10, fill: '#888' }} axisLine={false} tickLine={false} />
              <YAxis type="number" dataKey="day" name="יום" domain={[0, 6]} tickCount={7} tickFormatter={(val) => ['א','ב','ג','ד','ה','ו','ש'][val]} tick={{ fontSize: 12, fill: '#888' }} axisLine={false} tickLine={false} />
              <ZAxis type="number" dataKey="value" range={[20, 400]} />
              <Tooltip 
                cursor={{ strokeDasharray: '3 3' }} 
                contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff', fontSize: '12px' }}
                formatter={(value: number, name: string, props: any) => {
                  return [`${value} שימושים`, `יום ${['א','ב','ג','ד','ה','ו','ש'][props.payload.day]} שעה ${props.payload.hour}:00`];
                }}
              />
              <Scatter data={heatmapData} fill="#f43f5e" shape="circle" isAnimationActive={!powerSaveMode} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Mini Stats */}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
        {[
          
          { label: 'סה״כ פרומפטים', value: prompts.length, icon: Terminal, colorClass: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20' },
          { label: 'סך שימושים', value: totalUses, icon: Activity, colorClass: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20' },
          { label: 'מועדפים', value: favoritePrompts.length, icon: Heart, colorClass: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20' },
          { label: 'זמן שנחסך', value: timeSaved, icon: Zap, colorClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20' },
        ].map((stat, idx) => (
          <motion.div 
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/5 p-6 rounded-3xl flex items-center gap-5 shadow-sm hover:shadow-md transition-shadow"
          >
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${stat.colorClass} shadow-inner`}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-1">{stat.label}</p>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{stat.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-12">
        
        {/* Recent Prompts */}
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400">
                <Clock className="w-5 h-5" />
              </div>
              בשימוש לאחרונה
            </h2>
            <button onClick={() => onNavigateToLibrary()} className="text-sm font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center gap-1 transition-colors px-3 py-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20">
              הצג הכל <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
          
          {recentPrompts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recentPrompts.map(p => <PromptCard key={p.id} prompt={p} />)}
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-white/5 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-3xl p-10 text-center flex flex-col items-center justify-center min-h-[200px]">
              <div className="w-20 h-20 mb-4 relative drop-shadow-md">
                <Bot className="w-full h-full text-blue-500 opacity-20" />
              </div>
              <p className="text-slate-500 font-medium">אין עדיין פרומפטים.<br/> צור את הפרומפט הראשון שלך!</p>
            </div>
          )}
        </div>

        {/* Favorite Prompts */}
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-3">
              <div className="p-2 bg-rose-100 dark:bg-rose-900/30 rounded-lg text-rose-600 dark:text-rose-400">
                <Heart className="w-5 h-5 fill-current" />
              </div>
              מועדפים
            </h2>
          </div>
          
          {favoritePrompts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {favoritePrompts.map(p => <PromptCard key={p.id} prompt={p} />)}
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-white/5 border-2 border-dashed border-slate-200 dark:border-white/10 rounded-3xl p-10 text-center flex flex-col items-center justify-center min-h-[200px]">
              <div className="w-20 h-20 mb-4 relative drop-shadow-md">
                <Bot className="w-full h-full text-blue-500 opacity-20" />
              </div>
              <p className="text-slate-500 font-medium">עדיין לא סימנת פרומפטים כמועדפים.</p>
            </div>
          )}
        </div>

      </div>

      {/* Personalized AI Recommendations based on favorites & usage */}
      <RecommendationsSection
        prompts={prompts}
        onSelectPrompt={onSelectPrompt}
        onCopyPrompt={onCopyPrompt}
        copiedPromptId={copiedPromptId || localCopiedId}
        title="פרומפטים מומלצים במיוחד עבורך"
        variant="dashboard"
      />

      {/* Visual Tag Cloud Widget */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/5 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-white/5 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-indigo-500 to-purple-600 rounded-xl text-white shadow-md shadow-indigo-500/20">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>ענן תגיות ונושאים (Tag Cloud)</span>
                {tagStats.tags.length > 0 && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-200/50">
                    {tagStats.tags.length} תגיות ייחודיות
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                גודל הגופן מייצג את פופולריות התגית — לחץ על כל תגית לסינון מיידי בספרייה
              </p>
            </div>
          </div>

          <button 
            onClick={() => onNavigateToLibrary()} 
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1 self-start sm:self-auto transition-colors px-3 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
          >
            כל התגיות בספרייה <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {tagStats.tags.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5 py-4 px-2 min-h-[140px] bg-slate-50/60 dark:bg-white/[0.02] rounded-2xl border border-slate-100 dark:border-white/5">
            {tagStats.tags.map((t) => {
              // Calculate dynamic font size and intensity based on frequency
              const ratio = tagStats.max === tagStats.min 
                ? 0.5 
                : (t.count - tagStats.min) / (tagStats.max - tagStats.min);
              
              // Scale from 12px to 25px
              const fontSize = Math.round(12 + ratio * 13);
              const isTop = ratio >= 0.75;
              const isMid = ratio >= 0.4 && ratio < 0.75;

              return (
                <motion.button
                  key={t.name}
                  whileHover={{ scale: 1.08, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    if (onSelectTag) {
                      onSelectTag(t.name);
                    } else {
                      onNavigateToLibrary();
                    }
                  }}
                  style={{ fontSize: `${fontSize}px` }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-all shadow-2xs cursor-pointer ${
                    isTop
                      ? 'bg-gradient-to-r from-indigo-500/15 via-purple-500/15 to-pink-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-300/60 dark:border-indigo-700/60 shadow-sm'
                      : isMid
                      ? 'bg-blue-50/80 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40'
                      : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-400 border border-slate-200/70 dark:border-white/10 hover:border-indigo-300'
                  }`}
                  title={`${t.count} פרומפטים (${Math.round((t.count / (tagStats.totalCount || 1)) * 100)}% מסך התגיות) - לחץ לסינון`}
                >
                  <Hash className="w-3 h-3 opacity-60 shrink-0" />
                  <span>{t.name}</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-black/5 dark:bg-white/10 opacity-80 shrink-0">
                    {t.count}
                  </span>
                </motion.button>
              );
            })}
          </div>
        ) : (
          <div className="py-8 text-center bg-slate-50 dark:bg-white/[0.02] rounded-2xl border border-dashed border-slate-200 dark:border-white/10">
            <Tag className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-50" />
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              עדיין לא הוגדרו תגיות לפרומפטים
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              הוסף תגיות כמו #פיתוח, #שיווק, #תמונות לעריכת הפרומפטים כדי לצפות בהן כאן
            </p>
          </div>
        )}
      </motion.div>

    </div>
  );
};

const SparkleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v18" />
    <path d="M3 12h18" />
    <path d="M18.364 5.636l-12.728 12.728" />
    <path d="M5.636 5.636l12.728 12.728" />
  </svg>
);
