import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Share2,
  Mail,
  FileCode,
  Link,
  FileDown,
  QrCode,
  Camera,
  Download,
  SlidersHorizontal,
  FolderOpen,
  CopyPlus,
  Lock,
  Unlock,
  Globe,
  History,
  Trash2,
  BookOpen,
  Bell,
  Calculator,
  ExternalLink,
  Bot,
  Code2,
  GitFork,
  Archive,
  Star,
  Sparkles
} from 'lucide-react';
import { Prompt } from '../../types';
import { AI_LAUNCHER_TARGETS, launchInAiPlatform } from '../../utils/aiLauncher';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  prompt: Prompt;
  onToggleFavorite?: () => void;
  onSetReminder?: () => void;
  onOpenCostEstimator?: () => void;
  onOpenDeveloperCode?: () => void;
  onOpenVersionDiff?: () => void;
  onOpenRemix?: () => void;
  onOpenCoach?: () => void;
  onOpenPlaybooks?: () => void;
  onCopyMarkdown: () => void;
  onShareSocial: () => void;
  onCopyPublicLink: () => void;
  onSendEmail: () => void;
  onExportCardImage: () => void;
  onExportPDF: () => void;
  onShowQr: () => void;
  onExportJSON: () => void;
  onOpenTemplate: () => void;
  onMoveFolder: () => void;
  onDuplicate: () => void;
  onToggleReadOnly: () => void;
  onPublishCommunity: () => void;
  onToggleHistory: () => void;
  hasHistory: boolean;
  onDelete: () => void;
  onReadingMode: () => void;
  onToggleArchive?: () => void;
}

export const MobileDetailActionSheet: React.FC<Props> = ({
  isOpen,
  onClose,
  prompt,
  onToggleFavorite,
  onSetReminder,
  onOpenCostEstimator,
  onOpenDeveloperCode,
  onOpenVersionDiff,
  onOpenRemix,
  onOpenCoach,
  onOpenPlaybooks,
  onCopyMarkdown,
  onShareSocial,
  onCopyPublicLink,
  onSendEmail,
  onExportCardImage,
  onExportPDF,
  onShowQr,
  onExportJSON,
  onOpenTemplate,
  onMoveFolder,
  onDuplicate,
  onToggleReadOnly,
  onPublishCommunity,
  onToggleHistory,
  hasHistory,
  onDelete,
  onReadingMode,
  onToggleArchive,
}) => {
  const handleAction = (fn: () => void) => {
    onClose();
    setTimeout(() => {
      fn();
    }, 120);
  };

  return (
    <AnimatePresence>
      {isOpen && (
      <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs"
        />

        {/* Drawer Content */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative z-10 bg-white dark:bg-[#151515] rounded-t-3xl max-h-[88dvh] flex flex-col shadow-2xl border-t border-slate-200 dark:border-white/10"
        >
          {/* Drag Handle */}
          <div className="pt-3 pb-1 flex justify-center shrink-0">
            <div className="w-12 h-1.5 bg-slate-300 dark:bg-white/20 rounded-full" />
          </div>

          {/* Header */}
          <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-white/5 flex items-center justify-between shrink-0">
            <div className="min-w-0 pe-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                פעולות ואפשרויות
              </h3>
              <p className="text-xs text-slate-500 truncate">{prompt.title}</p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="סגור"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-white/5 shrink-0 active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Actions List */}
          <div className="overflow-y-auto overscroll-contain px-4 py-3 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-4 flex-1">
            {/* Quick Primary Toggles (Favorite & Reading Mode) */}
            <div className="grid grid-cols-2 gap-2">
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => handleAction(onToggleFavorite)}
                  className={`min-h-[46px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] ${
                    prompt.favorite
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/60 text-amber-700 dark:text-amber-300'
                      : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Star className={`w-4 h-4 shrink-0 ${prompt.favorite ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
                  <span className="truncate">{prompt.favorite ? 'הסר ממועדפים' : 'הוסף למועדפים'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleAction(onReadingMode)}
                className={`${onToggleFavorite ? '' : 'col-span-2'} min-h-[46px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all active:scale-[0.98]`}
              >
                <BookOpen className="w-4 h-4 shrink-0 text-blue-500" />
                <span className="truncate">מצב קריאה ממוקד</span>
              </button>
            </div>

            {/* Task & Reminder */}
            {onSetReminder && (
              <div>
                <div className="text-[11px] font-bold text-slate-400 px-2 mb-1.5 flex items-center justify-between">
                  <span>תזכורת משימה</span>
                  {prompt.reminder && (
                    <span className="text-[11px] text-amber-600 dark:text-amber-400 font-extrabold">
                      {prompt.reminder.isCompleted ? 'הושלם ✓' : 'תזכורת פעילה'}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleAction(onSetReminder)}
                  className={`w-full min-h-[48px] flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-bold text-start transition-all active:scale-[0.99] ${
                    prompt.reminder
                      ? prompt.reminder.isCompleted
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Bell className={`w-4 h-4 shrink-0 ${prompt.reminder ? 'text-amber-500 fill-current' : 'text-slate-500'}`} />
                    <span className="truncate">{prompt.reminder ? 'ערוך או נהל תזכורת' : 'הגדר תזכורת והתראה'}</span>
                  </div>
                  {prompt.reminder?.dateTime && (
                    <span className="text-[11px] opacity-80 font-mono shrink-0 ms-2">
                      {new Date(prompt.reminder.dateTime).toLocaleDateString('he-IL')}
                    </span>
                  )}
                </button>
              </div>
            )}

            {/* AI Launchers */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 px-2 mb-1.5 flex items-center justify-between">
                <span>שיגור מהיר לצ&apos;אט AI</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {AI_LAUNCHER_TARGETS.map(target => (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => {
                      launchInAiPlatform(target.id, prompt.content);
                      onClose();
                    }}
                    className="min-h-[48px] flex items-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 transition-all text-xs font-bold text-start active:scale-[0.98]"
                  >
                    <span className="text-base shrink-0">{target.badge}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-slate-800 dark:text-slate-200">{target.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{target.description}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* 1. Sharing & Exporting */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 px-2 mb-1.5 flex items-center justify-between">
                <span>שיתוף, ייצוא ועלויות</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {onOpenCostEstimator && (
                  <button
                    type="button"
                    onClick={() => handleAction(onOpenCostEstimator)}
                    className="col-span-2 min-h-[48px] flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold text-start active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Calculator className="w-4 h-4 shrink-0 text-emerald-500" />
                      <span className="truncate">מחשבון טוקנים ועלויות מודלים</span>
                    </div>
                    <span className="text-[10px] bg-emerald-500/20 px-2 py-0.5 rounded-md font-mono shrink-0">$ / ₪</span>
                  </button>
                )}
                {onOpenDeveloperCode && (
                  <button
                    type="button"
                    onClick={() => handleAction(onOpenDeveloperCode)}
                    className="col-span-2 min-h-[48px] flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white text-xs font-bold text-start shadow-xs active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Code2 className="w-4 h-4 shrink-0 text-indigo-400" />
                      <span className="truncate">ייצוא קוד מפתחים (Python / TS / cURL)</span>
                    </div>
                    <span className="text-[10px] bg-indigo-500/30 text-indigo-300 px-2 py-0.5 rounded-md font-mono shrink-0">SDK</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleAction(onShareSocial)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <Share2 className="w-4 h-4 shrink-0 text-purple-500" />
                  <span className="truncate">שיתוף ברשתות</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onCopyPublicLink)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <Link className="w-4 h-4 shrink-0 text-blue-500" />
                  <span className="truncate">העתק קישור</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onExportCardImage)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <Camera className="w-4 h-4 shrink-0 text-indigo-500" />
                  <span className="truncate">כרטיס מעוצב (PNG)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onShowQr)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <QrCode className="w-4 h-4 shrink-0 text-indigo-500" />
                  <span className="truncate">סריקת QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onExportPDF)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <FileDown className="w-4 h-4 shrink-0 text-rose-500" />
                  <span className="truncate">ייצוא PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onCopyMarkdown)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <FileCode className="w-4 h-4 shrink-0 text-slate-500" />
                  <span className="truncate">העתק Markdown</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onSendEmail)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <Mail className="w-4 h-4 shrink-0 text-emerald-500" />
                  <span className="truncate">שלח במייל</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onExportJSON)}
                  className="min-h-[46px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-bold text-start active:scale-[0.98]"
                >
                  <Download className="w-4 h-4 shrink-0 text-cyan-500" />
                  <span className="truncate">ייצוא JSON</span>
                </button>
              </div>
            </div>

            {/* 2. Organization & Workflow */}
            <div>
              <div className="text-[11px] font-bold text-slate-400 px-2 mb-1.5">
                כלים וארגון
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => handleAction(onOpenTemplate)}
                  className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <SlidersHorizontal className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>מנוע תבניות - מילוי משתנים</span>
                  </div>
                </button>

                {onOpenCoach && (
                  <button
                    type="button"
                    onClick={() => handleAction(onOpenCoach)}
                    className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors border border-amber-200/70 dark:border-amber-500/30 active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="truncate">מאמן פרומפטים AI (רובריקה + Diff)</span>
                    </div>
                  </button>
                )}

                {onOpenRemix && (
                  <button
                    type="button"
                    onClick={() => handleAction(onOpenRemix)}
                    className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-purple-50 dark:bg-purple-950/20 hover:bg-purple-100 dark:hover:bg-purple-900/30 text-xs font-semibold text-purple-900 dark:text-purple-200 transition-colors border border-purple-200/60 dark:border-purple-800/40 active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <GitFork className="w-4 h-4 text-purple-600 shrink-0" />
                      <span className="truncate">פיצול ו-Remix מבוסס AI</span>
                    </div>
                    <span className="text-[10px] bg-purple-200/80 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 px-2 py-0.5 rounded font-black shrink-0">
                      AI
                    </span>
                  </button>
                )}

                {onOpenVersionDiff && (
                  <button
                    type="button"
                    onClick={() => handleAction(onOpenVersionDiff)}
                    className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3">
                      <History className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>ציר זמן גרסאות והשוואת שינויים (Diff)</span>
                    </div>
                  </button>
                )}

                {onOpenPlaybooks && (
                  <button
                    type="button"
                    onClick={() => handleAction(onOpenPlaybooks)}
                    className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3">
                      <BookOpen className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>חבילות פרומפטים ואוספים (Playbooks)</span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleAction(onMoveFolder)}
                  className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>העבר לתיקייה אחרת</span>
                  </div>
                </button>

                {onToggleArchive && (
                  <button
                    type="button"
                    onClick={() => handleAction(onToggleArchive)}
                    className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3">
                      <Archive className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>{prompt.folder === 'archive' ? 'החזר מתיקיית ארכיון' : 'העבר לתיקיית ארכיון'}</span>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleAction(onPublishCommunity)}
                  className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>פרסם לקהילה הציבורית</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onDuplicate)}
                  className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <CopyPlus className="w-4 h-4 text-blue-500 shrink-0" />
                    <span>שכפל פרומפט זה</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onToggleHistory)}
                  className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    <History className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>היסטוריית גרסאות ושחזור</span>
                  </div>
                  {prompt.history && prompt.history.length > 0 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold tabular-nums">
                      {prompt.history.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleAction(onToggleReadOnly)}
                  className="w-full min-h-[46px] flex items-center justify-between px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3">
                    {prompt.isReadOnly ? (
                      <Unlock className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-red-500 shrink-0" />
                    )}
                    <span>{prompt.isReadOnly ? 'בטל נעילה לעריכה' : 'נעל לקריאה בלבד'}</span>
                  </div>
                </button>
              </div>
            </div>

            {/* 3. Danger Zone */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleAction(onDelete)}
                className="w-full min-h-[48px] flex items-center justify-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-100 transition-colors active:scale-[0.99]"
              >
                <Trash2 className="w-4 h-4" />
                <span>מחק פרומפט זה</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
      )}
    </AnimatePresence>
  );
};
