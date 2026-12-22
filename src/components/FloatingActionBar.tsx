import React from 'react';
import { Trash2, FolderPlus, Download, X, Tags, Copy, ArrowRightLeft, Edit3, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Props {
  selectedCount: number;
  onClear: () => void;
  onDelete: () => void;
  onMove: () => void;
  onRename?: () => void;
  onExport: () => void;
  onExportPdf?: () => void;
  onTag: () => void;
  onCopyList?: () => void;
  onCompare?: () => void;
}

export const FloatingActionBar: React.FC<Props> = ({
  selectedCount,
  onClear,
  onDelete,
  onMove,
  onExport,
  onExportPdf,
  onRename,
  onTag,
  onCopyList,
  onCompare
}) => {
  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 50, scale: 0.95 }}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 sm:gap-2 p-1.5 sm:p-2 bg-white/95 dark:bg-[#1a1a1a]/95 backdrop-blur-md shadow-2xl rounded-2xl border border-slate-200/80 dark:border-white/10 max-w-[calc(100vw-1.25rem)] overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x"
        >
          {/* Persistent Selected Count Indicator */}
          <div className="min-h-[44px] md:min-h-[36px] flex items-center gap-2 px-3 sm:px-3.5 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-extrabold rounded-xl text-xs sm:text-sm border border-indigo-200/60 dark:border-indigo-800/40 shadow-xs shrink-0 tabular-nums">
            <span>{selectedCount} נבחרו</span>
          </div>
          
          <div className="w-px h-6 bg-slate-200 dark:bg-white/10 mx-0.5 shrink-0" />
          
          {onCopyList && (
            <button
              type="button"
              onClick={onCopyList}
              className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap active:scale-95"
              title="העתק את כל הפרומפטים הנבחרים כרשימה אחת"
            >
              <Copy className="w-4 h-4 text-indigo-500" />
              <span>העתק</span>
            </button>
          )}

          {selectedCount === 2 && onCompare && (
            <button
              type="button"
              onClick={onCompare}
              className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-semibold bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 rounded-xl transition-colors shrink-0 whitespace-nowrap active:scale-95"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>השווה 2</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExport}
            className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap active:scale-95"
            title="ייצא פריטים נבחרים כ-JSON"
          >
            <Download className="w-4 h-4 text-cyan-500" />
            <span>ייצא JSON</span>
          </button>

          {onExportPdf && (
            <button
              type="button"
              onClick={onExportPdf}
              className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-semibold hover:bg-purple-50 dark:hover:bg-purple-950/30 rounded-xl transition-colors text-purple-700 dark:text-purple-300 shrink-0 whitespace-nowrap active:scale-95"
              title="ייצא פריטים נבחרים לקובץ PDF מעוצב"
            >
              <FileText className="w-4 h-4 text-purple-500" />
              <span>ייצא PDF</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTag}
            className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap active:scale-95"
            title="הוסף או הסר תגיות מכל הפריטים הנבחרים"
          >
            <Tags className="w-4 h-4 text-emerald-500" />
            <span>תגיות</span>
          </button>

          {onRename && (
            <button
              type="button"
              onClick={onRename}
              className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap active:scale-95"
            >
              <Edit3 className="w-4 h-4 text-amber-500" />
              <span>שנה שם</span>
            </button>
          )}
          <button
            type="button"
            onClick={onMove}
            className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-semibold hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors text-slate-700 dark:text-slate-300 shrink-0 whitespace-nowrap active:scale-95"
            title="העבר לתיקייה"
          >
            <FolderPlus className="w-4 h-4 text-blue-500" />
            <span>העבר</span>
          </button>

          {/* Delete Button with Shortcut Indicator */}
          <button
            type="button"
            onClick={onDelete}
            className="min-h-[44px] md:min-h-[36px] flex items-center gap-1.5 px-3 py-2 md:py-1.5 text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors shrink-0 whitespace-nowrap group active:scale-95"
            title="מחק את כל הפריטים הנבחרים (Ctrl+Delete)"
          >
            <Trash2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
            <span>מחק</span>
            <kbd className="hidden sm:inline px-1.5 py-0.5 text-[10px] bg-red-100 dark:bg-red-950/60 border border-red-200 dark:border-red-900/40 rounded text-red-700 dark:text-red-300 font-mono">
              Ctrl+Del
            </kbd>
          </button>

          <div className="w-px h-6 bg-slate-200 dark:bg-white/10 mx-0.5 shrink-0" />

          {/* Clear selection with Esc badge */}
          <button
            type="button"
            onClick={onClear}
            aria-label="בטל בחירה"
            className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] flex items-center justify-center gap-1 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors rounded-xl shrink-0 active:scale-95"
            title="בטל בחירה (Esc)"
          >
            <X className="w-4 h-4" />
            <kbd className="hidden lg:inline px-1 py-0.5 text-[9px] bg-slate-100 dark:bg-white/10 rounded font-mono">Esc</kbd>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
