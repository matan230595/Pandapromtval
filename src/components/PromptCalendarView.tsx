import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar as CalendarIcon, ChevronRight, ChevronLeft, Bell, CheckCircle2, 
  Clock, AlertTriangle, Filter, Plus, ArrowRight, Folder as FolderIcon,
  Search, Eye, Sparkles, Check, X, CalendarDays, ListOrdered, CalendarCheck
} from 'lucide-react';
import { Prompt, Folder, PlatformConfig, PromptReminder } from '../types';

interface PromptCalendarViewProps {
  prompts: Prompt[];
  folders: Folder[];
  platforms: Record<string, PlatformConfig>;
  onSelectPrompt: (promptId: string) => void;
  onEditPrompt: (prompt: Prompt) => void;
  onSaveReminder: (promptId: string, reminder: PromptReminder | null) => void;
  onUpdateDueDate?: (promptId: string, dueDate: string | undefined) => void;
  onOpenQuickReminder?: (prompt: Prompt) => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onBackToLibrary?: () => void;
}

const HEBREW_MONTHS = [
  'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
  'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'
];

const HEBREW_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const HEBREW_DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

export const PromptCalendarView: React.FC<PromptCalendarViewProps> = ({
  prompts,
  folders,
  platforms,
  onSelectPrompt,
  onEditPrompt,
  onSaveReminder,
  onUpdateDueDate,
  onOpenQuickReminder,
  onShowToast,
  onBackToLibrary
}) => {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  const [filterFolder, setFilterFolder] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'completed' | 'overdue'>('all');
  const [calendarViewMode, setCalendarViewMode] = useState<'month' | 'agenda'>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [isReschedulingPromptId, setIsReschedulingPromptId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>('');

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Helper to extract clean YYYY-MM-DD from prompt
  const getPromptDates = (p: Prompt): { due?: string; reminder?: string } => {
    let due: string | undefined;
    let reminder: string | undefined;

    if (p.dueDate) {
      due = p.dueDate.slice(0, 10);
    }
    if (p.reminder?.dateTime) {
      reminder = p.reminder.dateTime.slice(0, 10);
    }

    return { due, reminder };
  };

  // Collect scheduled prompts
  const scheduledPrompts = useMemo(() => {
    return prompts.filter(p => {
      const { due, reminder } = getPromptDates(p);
      if (!due && !reminder) return false;

      // Filter by folder
      if (filterFolder !== 'all' && p.folder !== filterFolder) return false;

      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (p.title || '').toLowerCase().includes(q);
        const matchesContent = (p.content || '').toLowerCase().includes(q);
        const matchesTags = (p.tags || []).some(t => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesContent && !matchesTags) return false;
      }

      // Filter by status
      if (filterStatus !== 'all') {
        const isCompleted = !!p.reminder?.isCompleted;
        const nowStr = new Date().toISOString().slice(0, 10);
        const effectiveDate = reminder || due || '';
        const isOverdue = effectiveDate < nowStr && !isCompleted;

        if (filterStatus === 'completed' && !isCompleted) return false;
        if (filterStatus === 'pending' && isCompleted) return false;
        if (filterStatus === 'overdue' && !isOverdue) return false;
      }

      return true;
    });
  }, [prompts, filterFolder, filterStatus, searchQuery]);

  // Map prompts by date string YYYY-MM-DD
  const dateMap = useMemo(() => {
    const map = new Map<string, { prompt: Prompt; type: 'due' | 'reminder' | 'both' }[]>();

    scheduledPrompts.forEach(p => {
      const { due, reminder } = getPromptDates(p);
      const dates = new Set<string>();
      if (due) dates.add(due);
      if (reminder) dates.add(reminder);

      dates.forEach(d => {
        const existing = map.get(d) || [];
        const isDue = due === d;
        const isRem = reminder === d;
        const type = isDue && isRem ? 'both' : isDue ? 'due' : 'reminder';
        existing.push({ prompt: p, type });
        map.set(d, existing);
      });
    });

    return map;
  }, [scheduledPrompts]);

  // Overall Statistics
  const stats = useMemo(() => {
    const nowStr = new Date().toISOString().slice(0, 10);
    let total = scheduledPrompts.length;
    let today = 0;
    let overdue = 0;
    let completed = 0;

    scheduledPrompts.forEach(p => {
      const { due, reminder } = getPromptDates(p);
      const isCompleted = !!p.reminder?.isCompleted;
      const targetDate = reminder || due;

      if (isCompleted) {
        completed++;
      } else if (targetDate && targetDate < nowStr) {
        overdue++;
      }

      if (targetDate === nowStr) {
        today++;
      }
    });

    return { total, today, overdue, completed };
  }, [scheduledPrompts]);

  // Month navigation
  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
    const pad = (n: number) => String(n).padStart(2, '0');
    setSelectedDateStr(`${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`);
  };

  // Calendar month days calculation
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    // Previous month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const prevMonthIdx = month === 0 ? 11 : month - 1;
      const prevYear = month === 0 ? year - 1 : year;
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateStr = `${prevYear}-${pad(prevMonthIdx + 1)}-${pad(dayNum)}`;
      days.push({
        dayNum,
        dateStr,
        isCurrentMonth: false,
        isPrevMonth: true
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateStr = `${year}-${pad(month + 1)}-${pad(d)}`;
      days.push({
        dayNum: d,
        dateStr,
        isCurrentMonth: true,
        isPrevMonth: false
      });
    }

    // Next month padding to fill standard 35 or 42 grid cells
    const totalCells = days.length <= 35 ? 35 : 42;
    const remaining = totalCells - days.length;
    for (let n = 1; n <= remaining; n++) {
      const nextMonthIdx = month === 11 ? 0 : month + 1;
      const nextYear = month === 11 ? year + 1 : year;
      const pad = (n: number) => String(n).padStart(2, '0');
      const dateStr = `${nextYear}-${pad(nextMonthIdx + 1)}-${pad(n)}`;
      days.push({
        dayNum: n,
        dateStr,
        isCurrentMonth: false,
        isPrevMonth: false
      });
    }

    return days;
  }, [year, month]);

  const todayStr = useMemo(() => {
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  }, []);

  // Items for selected day
  const selectedDayItems = useMemo(() => {
    return dateMap.get(selectedDateStr) || [];
  }, [dateMap, selectedDateStr]);

  // Formatted selected date in Hebrew
  const formattedSelectedDate = useMemo(() => {
    try {
      const [y, m, d] = selectedDateStr.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      return date.toLocaleDateString('he-IL', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return selectedDateStr;
    }
  }, [selectedDateStr]);

  const handleToggleReminder = (prompt: Prompt, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!prompt.reminder) return;
    const updated = {
      ...prompt.reminder,
      isCompleted: !prompt.reminder.isCompleted
    };
    onSaveReminder(prompt.id, updated);
    onShowToast(updated.isCompleted ? 'המשימה סומנה כהושלמה! ✓' : 'המשימה הוחזרה לסטטוס פעיל', 'success');
  };

  const handleExecuteReschedule = (promptId: string) => {
    if (!rescheduleDate) return;
    const prompt = prompts.find(p => p.id === promptId);
    if (!prompt) return;

    if (prompt.reminder) {
      // Maintain time part if exists
      const timePart = prompt.reminder.dateTime.includes('T') ? prompt.reminder.dateTime.split('T')[1] : '09:00';
      onSaveReminder(promptId, {
        ...prompt.reminder,
        dateTime: `${rescheduleDate}T${timePart}`,
        notified: false
      });
    }

    if (prompt.dueDate && onUpdateDueDate) {
      onUpdateDueDate(promptId, rescheduleDate);
    }

    setIsReschedulingPromptId(null);
    setRescheduleDate('');
    onShowToast('המועד עודכן בהצלחה בלוח השנה!', 'success');
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#f8fafc] dark:bg-[#0c0d0e] overflow-hidden select-none" dir="rtl">
      
      {/* Header & Controls Bar */}
      <div className="p-4 sm:p-6 border-b border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#121316] shrink-0 space-y-4">
        
        {/* Top row: Title, Stats summary & Main view toggles */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 shrink-0">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  לוח שנה וניהול זמנים
                </h1>
                <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40">
                  פרומפטים ומשימות
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                תצוגה ויזואלית של מועדי ביצוע, תאריכי יעד (Due Dates) ותזכורות חכמות.
              </p>
            </div>
          </div>

          {/* Quick stats pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/5 text-xs font-bold text-slate-700 dark:text-slate-300">
              <CalendarCheck className="w-3.5 h-3.5 text-indigo-500" />
              <span>{stats.total} מתוזמנים</span>
            </div>

            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
              stats.today > 0 
                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/40' 
                : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-transparent'
            }`}>
              <Clock className="w-3.5 h-3.5 text-blue-500" />
              <span>{stats.today} להיום</span>
            </div>

            {stats.overdue > 0 && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/40 text-xs font-extrabold animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                <span>{stats.overdue} באיחור</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>{stats.completed} הושלמו</span>
            </div>

            {onBackToLibrary && (
              <button
                type="button"
                onClick={onBackToLibrary}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-xs"
              >
                <span>לספרייה</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Second row: Navigation, filters, and month controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2">
          
          {/* Month & Year switcher */}
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={prevMonth}
                className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors"
                title="חודש קודם"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="px-3 sm:px-4 py-1.5 bg-slate-100 dark:bg-white/5 rounded-xl text-center min-w-[120px] sm:min-w-[140px]">
                <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  {HEBREW_MONTHS[month]} {year}
                </span>
              </div>

              <button
                type="button"
                onClick={nextMonth}
                className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors"
                title="חודש הבא"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={goToToday}
              className="min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/70 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold transition-all shrink-0"
            >
              היום
            </button>
          </div>

          {/* Filters & View Modes */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:flex-wrap">
            {/* Search filter */}
            <div className="relative col-span-2 sm:col-span-1">
              <Search className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="סנן לפי שם/תוכן..."
                className="ps-8 pe-3 py-2 sm:py-1.5 bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500/50 text-slate-900 dark:text-white w-full sm:w-44"
              />
            </div>

            {/* Folder filter */}
            <select
              value={filterFolder}
              onChange={e => setFilterFolder(e.target.value)}
              className="px-3 py-2 sm:py-1.5 bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none w-full sm:w-auto"
            >
              <option value="all">כל התיקיות</option>
              {folders.map(f => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>

            {/* Status filter */}
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as any)}
              className="px-3 py-2 sm:py-1.5 bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 outline-none w-full sm:w-auto"
            >
              <option value="all">כל הסטטוסים</option>
              <option value="pending">פעילות / פתוחות</option>
              <option value="overdue">באיחור בלבד</option>
              <option value="completed">הושלמו</option>
            </select>

            {/* View Mode Switcher (Month / Agenda) */}
            <div className="col-span-2 sm:col-span-1 flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200/60 dark:border-white/10">
              <button
                type="button"
                onClick={() => setCalendarViewMode('month')}
                className={`flex-1 sm:flex-none min-h-[36px] sm:min-h-0 flex items-center justify-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  calendarViewMode === 'month'
                    ? 'bg-white dark:bg-[#1a1a1a] text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>חודש</span>
              </button>

              <button
                type="button"
                onClick={() => setCalendarViewMode('agenda')}
                className={`flex-1 sm:flex-none min-h-[36px] sm:min-h-0 flex items-center justify-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                  calendarViewMode === 'agenda'
                    ? 'bg-white dark:bg-[#1a1a1a] text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                <span>סדר יום</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Calendar Body & Side Inspection Panel */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden min-h-0">
        
        {/* Calendar Grid or Agenda View */}
        <div className="lg:flex-1 lg:overflow-y-auto p-3 sm:p-5 shrink-0 lg:shrink">
          {calendarViewMode === 'month' ? (
            <div className="bg-white dark:bg-[#141518] rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-xs overflow-hidden">
              
              {/* Day names header */}
              <div className="grid grid-cols-7 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/5 text-center">
                {HEBREW_DAYS.map((day, idx) => (
                  <div 
                    key={day} 
                    className={`py-2 sm:py-2.5 text-[11px] sm:text-xs font-black uppercase tracking-wider ${
                      idx === 5 || idx === 6 
                        ? 'text-indigo-600/80 dark:text-indigo-400/80' 
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span className="sm:hidden">{HEBREW_DAYS_SHORT[idx]}</span>
                    <span className="hidden sm:inline">{day}</span>
                  </div>
                ))}
              </div>

              {/* Month Days Grid */}
              <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100 dark:divide-white/5">
                {calendarDays.map((cell) => {
                  const dayItems = dateMap.get(cell.dateStr) || [];
                  const isSelected = selectedDateStr === cell.dateStr;
                  const isToday = todayStr === cell.dateStr;
                  const hasOverdue = dayItems.some(item => {
                    const isCompleted = item.prompt.reminder?.isCompleted;
                    return cell.dateStr < todayStr && !isCompleted;
                  });

                  return (
                    <div
                      key={cell.dateStr}
                      onClick={() => setSelectedDateStr(cell.dateStr)}
                      className={`min-h-[58px] sm:min-h-[100px] lg:min-h-[115px] p-1 sm:p-2 cursor-pointer transition-all flex flex-col justify-between group ${
                        !cell.isCurrentMonth
                          ? 'bg-slate-50/40 dark:bg-black/10 opacity-40'
                          : isSelected
                            ? 'bg-indigo-50/60 dark:bg-indigo-950/20 ring-2 ring-indigo-500/50 inset-ring'
                            : 'hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      {/* Day number & indicators */}
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-[11px] sm:text-xs font-black px-1 sm:px-1.5 py-0.5 rounded-lg tabular-nums ${
                          isToday
                            ? 'bg-indigo-600 text-white font-black shadow-xs'
                            : isSelected
                              ? 'text-indigo-600 dark:text-indigo-400 font-extrabold'
                              : 'text-slate-700 dark:text-slate-300'
                        }`}>
                          {cell.dayNum}
                        </span>

                        <div className="flex items-center gap-0.5 sm:gap-1">
                          {hasOverdue && (
                            <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-rose-500 animate-ping" title="משימות באיחור" />
                          )}
                          {dayItems.length > 0 && (
                            <span className="hidden sm:inline text-[10px] font-black px-1 rounded-md bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                              {dayItems.length}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Compact mobile dot indicators */}
                      {dayItems.length > 0 && (
                        <div className="sm:hidden flex items-center justify-center gap-1 flex-wrap mt-auto pt-0.5">
                          {dayItems.slice(0, 4).map((item, idx) => {
                            const isCompleted = !!item.prompt.reminder?.isCompleted;
                            const isOverdue = cell.dateStr < todayStr && !isCompleted;
                            const priority = item.prompt.reminder?.priority || 'normal';
                            return (
                              <span
                                key={`${item.prompt.id}-dot-${idx}`}
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isCompleted
                                    ? 'bg-slate-300 dark:bg-slate-600'
                                    : isOverdue
                                      ? 'bg-rose-500'
                                      : priority === 'urgent'
                                        ? 'bg-purple-500'
                                        : priority === 'high'
                                          ? 'bg-amber-500'
                                          : 'bg-indigo-500'
                                }`}
                              />
                            );
                          })}
                          {dayItems.length > 4 && (
                            <span className="text-[8px] font-black text-slate-400">+</span>
                          )}
                        </div>
                      )}

                      {/* Prompt badges preview in cell (sm+) */}
                      <div className="hidden sm:block space-y-1 flex-1 overflow-hidden">
                        {dayItems.slice(0, 3).map((item, idx) => {
                          const isCompleted = !!item.prompt.reminder?.isCompleted;
                          const priority = item.prompt.reminder?.priority || 'normal';
                          const isOverdue = cell.dateStr < todayStr && !isCompleted;

                          return (
                            <div
                              key={`${item.prompt.id}-${idx}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDateStr(cell.dateStr);
                                onSelectPrompt(item.prompt.id);
                              }}
                              className={`text-[10px] sm:text-[11px] font-bold px-1.5 py-0.5 rounded-md truncate flex items-center gap-1 border transition-all ${
                                isCompleted
                                  ? 'bg-slate-100 dark:bg-white/5 text-slate-400 line-through border-transparent'
                                  : isOverdue
                                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/40'
                                    : priority === 'urgent'
                                      ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200'
                                      : priority === 'high'
                                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200'
                                        : 'bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/30'
                              }`}
                              title={item.prompt.title}
                            >
                              {item.type === 'due' ? (
                                <CalendarIcon className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                              ) : (
                                <Bell className="w-2.5 h-2.5 shrink-0" />
                              )}
                              <span className="truncate">{item.prompt.title}</span>
                            </div>
                          );
                        })}

                        {dayItems.length > 3 && (
                          <div className="text-[9px] font-extrabold text-slate-400 ps-1">
                            +{dayItems.length - 3} נוספים...
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Agenda List View */
            <div className="space-y-4 max-w-4xl mx-auto">
              {Array.from(dateMap.entries())
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([dStr, items]) => {
                  const isToday = dStr === todayStr;
                  const isPast = dStr < todayStr;
                  const [y, m, d] = dStr.split('-').map(Number);
                  const dateObj = new Date(y, m - 1, d);
                  const dateLabel = dateObj.toLocaleDateString('he-IL', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  });

                  return (
                    <div 
                      key={dStr} 
                      className={`p-4 rounded-2xl border transition-all ${
                        isToday 
                          ? 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/40' 
                          : isPast 
                            ? 'bg-white dark:bg-[#141518] border-slate-200/80 dark:border-white/10 opacity-90' 
                            : 'bg-white dark:bg-[#141518] border-slate-200/80 dark:border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3 border-b border-slate-100 dark:border-white/5 pb-2">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="w-4 h-4 text-indigo-500" />
                          <span className="text-sm font-black text-slate-900 dark:text-white">
                            {dateLabel}
                          </span>
                          {isToday && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-600 text-white">
                              היום
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-400 font-bold">
                          {items.length} משימות
                        </span>
                      </div>

                      <div className="space-y-2">
                        {items.map((item, idx) => {
                          const p = item.prompt;
                          const isCompleted = !!p.reminder?.isCompleted;
                          const priority = p.reminder?.priority || 'normal';

                          return (
                            <div 
                              key={`${p.id}-${idx}`}
                              className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/60 dark:border-white/5 flex items-center justify-between gap-3 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20 transition-all cursor-pointer"
                              onClick={() => {
                                onSelectPrompt(p.id);
                              }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {p.reminder && (
                                  <button
                                    type="button"
                                    onClick={(e) => handleToggleReminder(p, e)}
                                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                                      isCompleted
                                        ? 'bg-emerald-600 text-white'
                                        : 'border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500 text-transparent'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`text-xs font-bold ${isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                                      {p.title}
                                    </span>
                                    {p.reminder && (
                                      <span className={`text-[9px] font-black px-1.5 py-0.2 rounded-md ${
                                        priority === 'urgent'
                                          ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300'
                                          : priority === 'high'
                                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300'
                                            : 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300'
                                      }`}>
                                        {priority === 'urgent' ? 'דחוף ⚡' : priority === 'high' ? 'גבוה' : 'רגיל'}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                                    {p.folder && (
                                      <span className="flex items-center gap-1">
                                        <FolderIcon className="w-3 h-3 text-slate-400" />
                                        {folders.find(f => f.id === p.folder)?.name || 'תיקייה'}
                                      </span>
                                    )}
                                    {p.reminder?.note && (
                                      <span>— {p.reminder.note}</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditPrompt(p);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold border border-slate-200 dark:border-white/10 hover:bg-slate-100"
                                >
                                  ערוך
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

              {scheduledPrompts.length === 0 && (
                <div className="p-12 text-center bg-white dark:bg-[#141518] rounded-2xl border border-slate-200/80 dark:border-white/10 space-y-3">
                  <CalendarIcon className="w-10 h-10 text-slate-400 mx-auto" />
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">אין פרומפטים מתוזמנים להצגה</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    הגדר תאריך יעד (Due Date) או תזכורת לפרומפטים שלך כדי לנהל אותם בלוח הזמנים.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Selected Day Details Panel (Inspector) */}
        <div className="w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-r border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#121316] flex flex-col shrink-0">
          <div className="p-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-indigo-500" />
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {formattedSelectedDate}
                </h3>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                  {selectedDayItems.length} משימות מתוזמנות ליום זה
                </span>
              </div>
            </div>

            {selectedDateStr === todayStr && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                היום
              </span>
            )}
          </div>

          {/* List of items on selected day */}
          <div className="lg:flex-1 lg:overflow-y-auto p-4 pb-28 lg:pb-4 space-y-3">
            {selectedDayItems.map(({ prompt, type }) => {
              const isCompleted = !!prompt.reminder?.isCompleted;
              const priority = prompt.reminder?.priority || 'normal';
              const isOverdue = selectedDateStr < todayStr && !isCompleted;
              const isRescheduling = isReschedulingPromptId === prompt.id;

              return (
                <div
                  key={prompt.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isCompleted
                      ? 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 opacity-70'
                      : isOverdue
                        ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40 shadow-xs'
                        : 'bg-white dark:bg-[#18191c] border-slate-200/80 dark:border-white/10 shadow-xs hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-xs font-black leading-tight ${isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                          {prompt.title}
                        </span>
                      </div>
                      
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                        {type === 'due' ? (
                          <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-bold">
                            <CalendarIcon className="w-3 h-3" /> תאריך יעד
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-bold">
                            <Bell className="w-3 h-3" />
                            {prompt.reminder?.dateTime.includes('T') ? prompt.reminder.dateTime.split('T')[1].slice(0, 5) : 'תזכורת'}
                          </span>
                        )}

                        {prompt.reminder && (
                          <span className={`px-1.5 py-0.2 rounded font-black ${
                            priority === 'urgent'
                              ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                              : priority === 'high'
                                ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}>
                            {priority === 'urgent' ? 'דחוף ⚡' : priority === 'high' ? 'גבוה' : 'רגיל'}
                          </span>
                        )}

                        {isOverdue && (
                          <span className="text-rose-600 dark:text-rose-400 font-extrabold flex items-center gap-0.5">
                            <AlertTriangle className="w-2.5 h-2.5" /> באיחור
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Completion button */}
                    {prompt.reminder && (
                      <button
                        type="button"
                        onClick={(e) => handleToggleReminder(prompt, e)}
                        className={`p-1.5 rounded-xl transition-colors ${
                          isCompleted
                            ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-100 dark:bg-white/10 hover:bg-emerald-50 text-slate-500 hover:text-emerald-600'
                        }`}
                        title={isCompleted ? 'בטל השלמה' : 'סמן כהושלם'}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {prompt.reminder?.note && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 italic mb-2 bg-slate-50 dark:bg-black/20 p-2 rounded-xl">
                      &quot;{prompt.reminder.note}&quot;
                    </p>
                  )}

                  {/* Reschedule inline editor */}
                  {isRescheduling ? (
                    <div className="pt-2 border-t border-slate-100 dark:border-white/5 space-y-2">
                      <label className="block text-[10px] font-bold text-slate-500">תאריך חדש:</label>
                      <input
                        type="date"
                        value={rescheduleDate}
                        onChange={e => setRescheduleDate(e.target.value)}
                        className="w-full px-2.5 py-1 text-xs bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg outline-none font-bold"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setIsReschedulingPromptId(null)}
                          className="px-2 py-1 text-[10px] font-bold text-slate-500 hover:text-slate-800"
                        >
                          ביטול
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExecuteReschedule(prompt.id)}
                          className="px-2.5 py-1 text-[10px] font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                        >
                          שמור תאריך
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5 text-[11px]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectPrompt(prompt.id)}
                          className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>צפה</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditPrompt(prompt)}
                          className="font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        >
                          עריכה
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsReschedulingPromptId(prompt.id);
                          setRescheduleDate(selectedDateStr);
                        }}
                        className="text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 font-bold"
                      >
                        דחה / שנה תאריך
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {selectedDayItems.length === 0 && (
              <div className="p-8 text-center text-slate-400 space-y-2">
                <CalendarIcon className="w-8 h-8 mx-auto opacity-50" />
                <p className="text-xs font-bold">אין משימות מתוזמנות ליום זה</p>
                <p className="text-[11px] text-slate-400">
                  בחר יום אחר מהלוח או לחץ על פרומפט כדי להגדיר לו תאריך יעד.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
