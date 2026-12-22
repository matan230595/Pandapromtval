import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, GitCommit, ArrowLeftRight, Check, X, RotateCcw, 
  Copy, Plus, Clock, FileText, CheckCircle2, Split, AlignJustify
} from 'lucide-react';
import { Prompt, PromptVersion } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  prompt: Prompt | null;
  showToast: (msg: string, type: 'success' | 'error' | 'info' | 'version') => void;
  onRestoreVersion?: (content: string, versionName?: string) => void;
  onSaveNewVersion?: (promptId: string, note: string) => void;
}

interface DiffLine {
  type: 'added' | 'removed' | 'unchanged';
  text: string;
}

function computeLineDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const result: DiffLine[] = [];

  const maxLen = Math.max(oldLines.length, newLines.length);
  for (let i = 0; i < maxLen; i++) {
    const o = oldLines[i];
    const n = newLines[i];

    if (o === undefined && n !== undefined) {
      result.push({ type: 'added', text: n });
    } else if (n === undefined && o !== undefined) {
      result.push({ type: 'removed', text: o });
    } else if (o === n) {
      result.push({ type: 'unchanged', text: o });
    } else {
      // Changed line: mark removed then added
      result.push({ type: 'removed', text: o });
      result.push({ type: 'added', text: n });
    }
  }

  return result;
}

export const PromptVersionDiffModal: React.FC<Props> = ({ 
  isOpen, 
  onClose, 
  prompt, 
  showToast, 
  onRestoreVersion,
  onSaveNewVersion
}) => {
  const [selectedVersionIndex, setSelectedVersionIndex] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'split' | 'unified'>('split');
  const [isAddingCheckpoint, setIsAddingCheckpoint] = useState(false);
  const [newCheckpointNote, setNewCheckpointNote] = useState('');
  const [copied, setCopied] = useState(false);

  // Synthesize timeline items: current version + prompt.history
  const allVersions = useMemo(() => {
    if (!prompt) return [];
    
    const list: Array<{
      id: string;
      title: string;
      date: string;
      content: string;
      note?: string;
      isCurrent: boolean;
    }> = [];

    // Current Head
    list.push({
      id: 'current',
      title: prompt.currentVersionName || 'גרסה נוכחית (פעילה)',
      date: prompt.updatedAt ? new Date(prompt.updatedAt).toLocaleString('he-IL') : 'עכשיו',
      content: prompt.content,
      note: 'גרסת העבודה הנוכחית',
      isCurrent: true
    });

    if (prompt.history && prompt.history.length > 0) {
      prompt.history.forEach((h, idx) => {
        list.push({
          id: h.versionId || `v_${idx}`,
          title: h.versionName || `גרסה היסטורית #${prompt.history!.length - idx}`,
          date: h.updatedAt ? new Date(h.updatedAt).toLocaleString('he-IL') : `לפני זמן מה`,
          content: h.content,
          note: h.changeNote || (idx === prompt.history!.length - 1 ? 'יצירה ראשונית' : 'עדכון אוטומטי'),
          isCurrent: false
        });
      });
    } else {
      // If no history exists yet, provide an initial baseline checkpoint
      list.push({
        id: 'initial_base',
        title: 'גרסת בסיס מקורית',
        date: prompt.createdAt ? new Date(prompt.createdAt).toLocaleString('he-IL') : 'בסיס',
        content: prompt.content,
        note: 'נקודת פתיחה',
        isCurrent: false
      });
    }

    return list;
  }, [prompt]);

  // Selected comparison version (default to the first historical version)
  const comparedVersion = useMemo(() => {
    // If selected index is valid and not current head, use it; otherwise fallback to first historical
    if (selectedVersionIndex > 0 && selectedVersionIndex < allVersions.length) {
      return allVersions[selectedVersionIndex];
    }
    return allVersions[1] || allVersions[0];
  }, [allVersions, selectedVersionIndex]);

  const currentVersion = allVersions[0] || { content: prompt?.content || '', title: 'נוכחי' };

  // Calculate Diff between compared historical version (old) and current head (new)
  const diffLines = useMemo(() => {
    if (!comparedVersion || !currentVersion) return [];
    return computeLineDiff(comparedVersion.content, currentVersion.content);
  }, [comparedVersion, currentVersion]);

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    diffLines.forEach(l => {
      if (l.type === 'added') added++;
      if (l.type === 'removed') removed++;
    });
    return { added, removed };
  }, [diffLines]);

  if (!isOpen || !prompt) return null;

  const handleRestore = () => {
    if (onRestoreVersion && comparedVersion) {
      onRestoreVersion(comparedVersion.content, comparedVersion.title);
      showToast(`הגרסה "${comparedVersion.title}" שוחזרה בהצלחה לכספת!`, 'version');
      onClose();
    }
  };

  const handleCopyVersion = () => {
    if (!comparedVersion) return;
    navigator.clipboard.writeText(comparedVersion.content);
    setCopied(true);
    showToast('תוכן הגרסה הועתק ללוח!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateCheckpoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckpointNote.trim()) return;
    if (onSaveNewVersion) {
      onSaveNewVersion(prompt.id, newCheckpointNote.trim());
      showToast('נקודת ציון חדשה נשמרה בציר הזמן!', 'success');
    }
    setNewCheckpointNote('');
    setIsAddingCheckpoint(false);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-md overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 15 }}
          className="w-full max-w-5xl bg-white dark:bg-[#141414] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[92dvh]"
          dir="rtl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 bg-white/15 rounded-2xl backdrop-blur-md shadow-xs shrink-0">
                <History className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black tracking-tight text-white">
                    ציר זמן גרסאות והשוואת היסטוריה (Visual Diff)
                  </h3>
                  <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full font-bold text-white/95 truncate max-w-xs">
                    {prompt.title}
                  </span>
                </div>
                <p className="text-xs text-blue-100 mt-0.5">
                  השוואה חזותית בין שינויים קודמים, בדיקת הבדלים ושחזור ב-1-Click
                </p>
              </div>
            </div>

            <button 
              onClick={onClose} 
              className="p-2 text-white/80 hover:text-white hover:bg-white/15 rounded-xl transition-colors shrink-0"
              title="סגור"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Subheader / Toolbar */}
          <div className="px-6 py-3 bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-3 shrink-0">
            {/* View Mode Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">תצוגת השוואה:</span>
              <div className="flex bg-slate-200 dark:bg-white/10 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                    viewMode === 'split' 
                      ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs' 
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <Split className="w-3.5 h-3.5" />
                  <span>צד-אל-צד (Split)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('unified')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                    viewMode === 'unified' 
                      ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs' 
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                  <span>משולב (Unified Diff)</span>
                </button>
              </div>
            </div>

            {/* Diff Stats Badges */}
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-bold">
                +{stats.added} שורות נוספו
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-bold">
                -{stats.removed} שורות נמחקו
              </span>
              <button
                type="button"
                onClick={() => setIsAddingCheckpoint(!isAddingCheckpoint)}
                className="ms-2 px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 font-bold text-xs flex items-center gap-1 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>שמור נקודת ציון חדשה</span>
              </button>
            </div>
          </div>

          {/* New Checkpoint Input Box */}
          {isAddingCheckpoint && (
            <motion.form 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleCreateCheckpoint}
              className="px-6 py-3 bg-indigo-50/70 dark:bg-indigo-950/30 border-b border-indigo-200 dark:border-indigo-800/40 flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="הזן הערה לגרסה (למשל: גרסה עם פורמט JSON בלבד, לפני שינוי טון)..."
                value={newCheckpointNote}
                onChange={(e) => setNewCheckpointNote(e.target.value)}
                className="flex-1 px-3.5 py-2 text-xs bg-white dark:bg-[#1a1a1a] border border-indigo-300 dark:border-indigo-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                autoFocus
              />
              <button
                type="submit"
                disabled={!newCheckpointNote.trim()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs"
              >
                שמור גרסה
              </button>
              <button
                type="button"
                onClick={() => setIsAddingCheckpoint(false)}
                className="px-3 py-2 text-slate-500 text-xs font-bold"
              >
                ביטול
              </button>
            </motion.form>
          )}

          {/* Main Content Area */}
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
            {/* Version Timeline Sidebar */}
            <div className="w-full md:w-80 border-b md:border-b-0 md:border-s border-slate-200 dark:border-white/10 p-4 overflow-y-auto space-y-2 bg-slate-50/50 dark:bg-[#181818]">
              <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center justify-between">
                <span>ציר הזמן ({allVersions.length})</span>
                <span className="text-[10px] text-indigo-500">בחר גרסה להשוואה</span>
              </div>

              {allVersions.map((v, idx) => {
                const isSelected = (idx === selectedVersionIndex) || (selectedVersionIndex === 0 && idx === 1 && allVersions.length > 1);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVersionIndex(idx)}
                    className={`w-full text-right p-3 rounded-2xl border transition-all relative ${
                      isSelected
                        ? 'bg-white dark:bg-[#202020] border-indigo-500 shadow-md ring-2 ring-indigo-500/20'
                        : 'bg-white/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {v.title}
                      </span>
                      {v.isCurrent ? (
                        <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-black shrink-0">
                          עכשיו
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          #{allVersions.length - idx}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1 font-mono">
                      <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{v.date}</span>
                    </div>

                    {v.note && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 bg-slate-100/70 dark:bg-white/5 px-2 py-1 rounded-lg">
                        {v.note}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Diff View Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/50 dark:bg-[#0f0f0f]">
              {viewMode === 'split' ? (
                /* Split View: Compared vs Current */
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-full">
                  {/* Compared Historical Version */}
                  <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#181818] overflow-hidden shadow-xs">
                    <div className="px-4 py-3 bg-amber-50/80 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/40 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                          {comparedVersion.title} (היסטורית)
                        </span>
                      </div>
                      <span className="text-[10px] text-amber-700 dark:text-amber-300 font-mono">
                        {comparedVersion.date}
                      </span>
                    </div>
                    <div 
                      className="p-4 flex-1 overflow-y-auto font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap select-text"
                      dir="auto"
                    >
                      {comparedVersion.content}
                    </div>
                  </div>

                  {/* Current Active Version */}
                  <div className="flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#181818] overflow-hidden shadow-xs">
                    <div className="px-4 py-3 bg-emerald-50/80 dark:bg-emerald-950/30 border-b border-emerald-200 dark:border-emerald-900/40 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                          הגרסה הנוכחית הפעילה (עכשיו)
                        </span>
                      </div>
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-mono">
                        {currentVersion.title}
                      </span>
                    </div>
                    <div 
                      className="p-4 flex-1 overflow-y-auto font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap select-text"
                      dir="auto"
                    >
                      {currentVersion.content}
                    </div>
                  </div>
                </div>
              ) : (
                /* Unified Diff View */
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#181818] overflow-hidden shadow-xs font-mono text-xs">
                  <div className="px-4 py-3 bg-slate-100 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>השוואת שינויים שורה-אחר-שורה (Unified Diff)</span>
                    <span className="text-[11px] text-slate-400">
                      אדום: נמחק | ירוק: התווסף
                    </span>
                  </div>

                  <div className="p-3 overflow-x-auto divide-y divide-slate-100 dark:divide-white/5">
                    {diffLines.map((line, lIdx) => (
                      <div
                        key={lIdx}
                        className={`px-3 py-1 flex items-start gap-2.5 rounded transition-colors ${
                          line.type === 'added'
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold'
                            : line.type === 'removed'
                              ? 'bg-rose-500/15 text-rose-800 dark:text-rose-300 line-through opacity-80'
                              : 'text-slate-700 dark:text-slate-300'
                        }`}
                        dir="auto"
                      >
                        <span className="w-4 select-none opacity-50 shrink-0 font-bold">
                          {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                        </span>
                        <span className="flex-1 whitespace-pre-wrap">{line.text || ' '}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-slate-50 dark:bg-white/[0.02] border-t border-slate-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestore}
                disabled={comparedVersion.isCurrent}
                className="px-5 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 disabled:opacity-40 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-md shadow-amber-600/20 flex items-center gap-2 active:scale-98"
                title="שחזר גרסה זו והחלף את תוכן הפרומפט הנוכחי"
              >
                <RotateCcw className="w-4 h-4" />
                <span>שחזר לגרסה זו (Rollback)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyVersion}
                className="px-4 py-2.5 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'הועתק!' : 'העתק תוכן גרסה זו'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-bold rounded-2xl text-xs sm:text-sm hover:opacity-90 transition-all"
            >
              סגור
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
