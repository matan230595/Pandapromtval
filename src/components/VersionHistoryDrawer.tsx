import React, { useState, useMemo } from 'react';
import { 
  History, Clock, RotateCcw, X, Plus, Check, ChevronLeft, 
  GitCommit, ArrowRight, Eye, FileText, Sparkles, Layers,
  Calendar, AlertCircle, Copy
} from 'lucide-react';
import { Prompt, PromptVersion } from '../types';
import { DiffViewer } from './DiffViewer';
import { EnhancedCodeBlock } from './EnhancedCodeBlock';

interface VersionHistoryDrawerProps {
  prompt: Prompt;
  isOpen: boolean;
  onClose: () => void;
  onRestoreVersion: (content: string, versionName?: string) => void;
  onCreateSnapshot: (note: string) => void;
  showToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const VersionHistoryDrawer: React.FC<VersionHistoryDrawerProps> = ({
  prompt,
  isOpen,
  onClose,
  onRestoreVersion,
  onCreateSnapshot,
  showToast
}) => {
  const [selectedVersionIndex, setSelectedVersionIndex] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'diff' | 'preview'>('diff');
  const [newSnapshotNote, setNewSnapshotNote] = useState('');
  const [isCreatingSnapshot, setIsCreatingSnapshot] = useState(false);
  const [confirmRestoreIndex, setConfirmRestoreIndex] = useState<number | null>(null);

  // All historical versions + current version represented as an item
  const allRevisions = useMemo(() => {
    const list: Array<{
      id: string;
      isCurrent: boolean;
      versionName?: string;
      updatedAt: string;
      content: string;
      wordsCount: number;
      charCount: number;
    }> = [];

    // Current version is index 0
    list.push({
      id: 'current',
      isCurrent: true,
      versionName: prompt.currentVersionName || 'גרסה נוכחית (פעילה)',
      updatedAt: prompt.updatedAt || new Date().toISOString(),
      content: prompt.content || '',
      wordsCount: (prompt.content || '').trim().split(/\s+/).filter(Boolean).length,
      charCount: (prompt.content || '').length
    });

    // Previous history versions
    if (prompt.history && prompt.history.length > 0) {
      prompt.history.forEach((h, idx) => {
        list.push({
          id: h.versionId || `history-${idx}`,
          isCurrent: false,
          versionName: h.versionName || `גרסה ${prompt.history!.length - idx}`,
          updatedAt: h.updatedAt,
          content: h.content,
          wordsCount: (h.content || '').trim().split(/\s+/).filter(Boolean).length,
          charCount: (h.content || '').length
        });
      });
    }

    return list;
  }, [prompt]);

  if (!isOpen) return null;

  // Selected revision for comparison against current
  const targetRevision = allRevisions[selectedVersionIndex] || allRevisions[0];
  const currentRevision = allRevisions[0];

  const handleCreateSnapshotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSnapshotNote.trim()) {
      showToast('אנא הזן תיאור או שם לגרסה', 'info');
      return;
    }
    onCreateSnapshot(newSnapshotNote.trim());
    setNewSnapshotNote('');
    setIsCreatingSnapshot(false);
    showToast('נקודת ביקורת (Snapshot) נשמרה בהצלחה!', 'success');
  };

  const handlePerformRestore = (rev: typeof allRevisions[0]) => {
    onRestoreVersion(rev.content, rev.versionName);
    setConfirmRestoreIndex(null);
    showToast(`הפרומפט שוחזר בהצלחה ל-${rev.versionName}`, 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-end bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      <div 
        className="w-full max-w-4xl h-full bg-white dark:bg-[#121214] border-l border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300"
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  היסטוריית גרסאות ושינויים
                </h3>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800/60">
                  {allRevisions.length} גרסאות
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
                פרומפט: <span className="font-semibold text-slate-700 dark:text-slate-300">{prompt.title}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Create manual snapshot button */}
            <button
              type="button"
              onClick={() => setIsCreatingSnapshot(!isCreatingSnapshot)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-colors border border-slate-200/60 dark:border-white/5"
              title="שמור גרסה/נקודת שמירה חדשה ידנית"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>צור נקודת שמירה</span>
            </button>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              title="סגור חלונית"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Snapshot creation banner (expandable) */}
        {isCreatingSnapshot && (
          <form 
            onSubmit={handleCreateSnapshotSubmit}
            className="p-4 bg-amber-50/50 dark:bg-amber-950/20 border-b border-amber-200/60 dark:border-amber-800/40 flex flex-col sm:flex-row items-center gap-2"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300 shrink-0">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>שם לגרסה הנוכחית:</span>
            </div>
            <input
              type="text"
              value={newSnapshotNote}
              onChange={(e) => setNewSnapshotNote(e.target.value)}
              placeholder="למשל: לפני הוספת דוגמאות Few-Shot, ניסוח טון רשמי..."
              className="flex-1 px-3 py-1.5 bg-white dark:bg-[#1a1a1a] border border-amber-300/70 dark:border-amber-700/50 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500/50 text-slate-900 dark:text-white"
              autoFocus
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
              >
                שמור גרסה
              </button>
              <button
                type="button"
                onClick={() => setIsCreatingSnapshot(false)}
                className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                ביטול
              </button>
            </div>
          </form>
        )}

        {/* Main Body: 2 Columns */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
          {/* Column 1: Versions Timeline / List */}
          <div className="w-full md:w-80 shrink-0 border-b md:border-b-0 md:border-l border-slate-100 dark:border-white/10 flex flex-col bg-slate-50/40 dark:bg-white/[0.01]">
            <div className="px-4 py-2.5 text-xs font-bold text-slate-400 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <span>רשימת גרסאות שנשמרו</span>
              <span className="font-mono text-[11px]">{allRevisions.length} רשומות</span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {allRevisions.map((rev, idx) => {
                const isSelected = selectedVersionIndex === idx;
                const formattedDate = new Date(rev.updatedAt).toLocaleDateString('he-IL', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={rev.id}
                    onClick={() => {
                      setSelectedVersionIndex(idx);
                      setConfirmRestoreIndex(null);
                    }}
                    className={`w-full text-right p-3 rounded-2xl border transition-all cursor-pointer relative ${
                      isSelected
                        ? 'bg-amber-500/10 border-amber-500/40 dark:bg-amber-500/15 shadow-xs'
                        : 'bg-white dark:bg-[#18181b] border-slate-200/80 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/20'
                    }`}
                  >
                    {/* Badge & Version Number */}
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${rev.isCurrent ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                          {rev.isCurrent ? 'גרסה פעילה (הנוכחית)' : rev.versionName}
                        </span>
                      </div>
                      {rev.isCurrent ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
                          עכשיו
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-slate-400">
                          #{allRevisions.length - idx}
                        </span>
                      )}
                    </div>

                    {/* Timestamp */}
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mb-2 font-sans">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{formattedDate}</span>
                    </div>

                    {/* Stats & Quick actions */}
                    <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t border-slate-100 dark:border-white/5">
                      <span>{rev.wordsCount} מילים • {rev.charCount} תווים</span>
                      
                      {!rev.isCurrent && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedVersionIndex(idx);
                            setConfirmRestoreIndex(idx);
                          }}
                          className="text-amber-600 dark:text-amber-400 hover:text-amber-700 font-bold flex items-center gap-0.5 text-[11px] hover:underline"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>שחזר</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 2: Diff / Preview Content Area */}
          <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-[#121214]">
            {/* View Controls & Action Bar */}
            <div className="flex items-center justify-between px-6 py-3 border-b border-slate-100 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.01]">
              {/* Tab Selector: Diff vs Preview */}
              <div className="flex items-center bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200/60 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setActiveTab('diff')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeTab === 'diff'
                      ? 'bg-white dark:bg-[#1f1f23] text-amber-600 dark:text-amber-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  <GitCommit className="w-3.5 h-3.5" />
                  <span>השוואת שינויים (Diff)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeTab === 'preview'
                      ? 'bg-white dark:bg-[#1f1f23] text-amber-600 dark:text-amber-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>תצוגת גרסה מלאה</span>
                </button>
              </div>

              {/* Restore Button */}
              {!targetRevision.isCurrent && (
                <div>
                  {confirmRestoreIndex === selectedVersionIndex ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-rose-600 dark:text-rose-400 font-bold">
                        בטוח לשחזר?
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePerformRestore(targetRevision)}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold shadow-xs transition-colors flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>כן, שחזר עכשיו</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreIndex(null)}
                        className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      >
                        ביטול
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRestoreIndex(selectedVersionIndex)}
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white rounded-xl text-xs font-black shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 active:scale-95"
                    >
                      <RotateCcw className="w-4 h-4 stroke-[2.5]" />
                      <span>שחזר לגרסה זו</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Comparison Details Banner */}
            <div className="px-6 py-2.5 bg-amber-50/40 dark:bg-amber-950/20 border-b border-amber-200/50 dark:border-amber-800/30 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  {targetRevision.isCurrent ? 'מציג גרסה נוכחית' : `גרסה היסטורית: ${targetRevision.versionName}`}
                </span>
                <span className="text-slate-400">•</span>
                <span className="text-[11px] text-slate-500">
                  {new Date(targetRevision.updatedAt).toLocaleString('he-IL')}
                </span>
              </div>
              
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(targetRevision.content);
                  showToast('תוכן הגרסה הועתק ללוח', 'success');
                }}
                className="flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
                title="העתק את תוכן הגרסה ללוח"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>העתק טקסט</span>
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 p-6 overflow-y-auto">
              {activeTab === 'diff' ? (
                targetRevision.isCurrent ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
                    <Check className="w-12 h-12 text-emerald-500 mb-3 bg-emerald-50 dark:bg-emerald-950/40 p-2 rounded-2xl" />
                    <h4 className="text-base font-bold text-slate-700 dark:text-slate-200">
                      זוהי הגרסה הנוכחית של הפרומפט
                    </h4>
                    <p className="text-xs text-slate-500 max-w-sm mt-1">
                      בחר גרסה ישנה מהרשימה בצד ימין כדי לראות את ההבדלים והשינויים (Diff) מול הגרסה הנוכחית.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <DiffViewer
                      oldText={targetRevision.content}
                      newText={currentRevision.content}
                      oldLabel={`גרסה ישנה (${targetRevision.versionName})`}
                      newLabel="גרסה נוכחית (פעילה)"
                    />
                  </div>
                )
              ) : (
                /* Full Content Preview */
                <div className="space-y-4">
                  <EnhancedCodeBlock
                    code={targetRevision.content}
                    language="markdown"
                    fileName={`${prompt.title || 'prompt'}_v${selectedVersionIndex}.md`}
                    showLineNumbers={true}
                    onCopy={() => showToast('תוכן הגרסה הועתק ללוח', 'success')}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
