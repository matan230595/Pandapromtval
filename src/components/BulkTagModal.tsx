import React, { useMemo, useState } from 'react';
import { Tags, X, Plus, Trash2, Download, Search, Check, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Prompt } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  allTags: string[];
  count: number;
  onConfirm: (tagsToAdd: string[], tagsToRemove: string[]) => void;
  selectedPrompts?: Prompt[];
}

export const BulkTagModal: React.FC<Props> = ({
  isOpen,
  onClose,
  allTags,
  count,
  onConfirm,
  selectedPrompts = [],
}) => {
  const [activeTab, setActiveTab] = useState<'add' | 'remove'>('add');
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);
  const [selectedToRemove, setSelectedToRemove] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [tagSearch, setTagSearch] = useState('');
  const [showOtherWorkspaceTags, setShowOtherWorkspaceTags] = useState(false);

  // Compute frequency of every tag present across the currently selected prompts
  const selectedTagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    selectedPrompts.forEach((p) => {
      const uniquePromptTags = new Set(p.tags || []);
      uniquePromptTags.forEach((tag) => {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      });
    });
    return counts;
  }, [selectedPrompts]);

  const tagsOnSelectedPrompts = useMemo(() => {
    return Array.from(selectedTagCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag, freq]) => ({ tag, freq }));
  }, [selectedTagCounts]);

  const otherWorkspaceTags = useMemo(() => {
    return (allTags || [])
      .filter((t) => !selectedTagCounts.has(t))
      .sort((a, b) => a.localeCompare(b));
  }, [allTags, selectedTagCounts]);

  const normalizedQuery = tagSearch.trim().toLowerCase();

  const filteredAddTags = useMemo(() => {
    const merged = Array.from(new Set([...(allTags || []), ...selectedToAdd]));
    if (!normalizedQuery) return merged;
    return merged.filter((t) => t.toLowerCase().includes(normalizedQuery));
  }, [allTags, selectedToAdd, normalizedQuery]);

  const filteredSelectedRemoveTags = useMemo(() => {
    if (!normalizedQuery) return tagsOnSelectedPrompts;
    return tagsOnSelectedPrompts.filter((item) =>
      item.tag.toLowerCase().includes(normalizedQuery)
    );
  }, [tagsOnSelectedPrompts, normalizedQuery]);

  const filteredOtherRemoveTags = useMemo(() => {
    if (!normalizedQuery) return otherWorkspaceTags;
    return otherWorkspaceTags.filter((t) =>
      t.toLowerCase().includes(normalizedQuery)
    );
  }, [otherWorkspaceTags, normalizedQuery]);

  if (!isOpen) return null;

  const handleToggleAdd = (tag: string) => {
    if (selectedToAdd.includes(tag)) {
      setSelectedToAdd((prev) => prev.filter((t) => t !== tag));
    } else {
      setSelectedToAdd((prev) => [...prev, tag]);
      // Prevent conflicting add + remove on the exact same tag
      setSelectedToRemove((prev) => prev.filter((t) => t !== tag));
    }
  };

  const handleToggleRemove = (tag: string) => {
    if (selectedToRemove.includes(tag)) {
      setSelectedToRemove((prev) => prev.filter((t) => t !== tag));
    } else {
      setSelectedToRemove((prev) => [...prev, tag]);
      setSelectedToAdd((prev) => prev.filter((t) => t !== tag));
    }
  };

  const handleAddNewTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && newTag.trim()) {
      e.preventDefault();
      const tag = newTag.trim().replace(/^#/, '');
      if (tag && !selectedToAdd.includes(tag)) {
        setSelectedToAdd((prev) => [...prev, tag]);
        setSelectedToRemove((prev) => prev.filter((t) => t !== tag));
      }
      setNewTag('');
    }
  };

  const handleSelectAllPresentForRemoval = () => {
    const present = tagsOnSelectedPrompts.map((item) => item.tag);
    setSelectedToRemove(present);
    setSelectedToAdd((prev) => prev.filter((t) => !present.includes(t)));
  };

  const handleExportJson = () => {
    const dataToExport = selectedPrompts.length > 0 ? selectedPrompts : [];
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(dataToExport, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `prompts_backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleResetAndClose = () => {
    setSelectedToAdd([]);
    setSelectedToRemove([]);
    setTagSearch('');
    setNewTag('');
    onClose();
  };

  const totalPendingChanges = selectedToAdd.length + selectedToRemove.length;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/65 backdrop-blur-sm"
        onClick={handleResetAndClose}
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 10 }}
          transition={{ duration: 0.18 }}
          className="bg-white dark:bg-[#121215] rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-lg overflow-hidden flex flex-col max-h-[88dvh]"
          onClick={(e) => e.stopPropagation()}
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-white/5">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                <Tags className="w-4 h-4" />
              </span>
              <div>
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                  ניהול וניקוי תגיות מרוכז
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {count} פרומפטים נבחרו לעדכון
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetAndClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              aria-label="סגור"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="flex border-b border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className={`flex-1 py-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
                activeTab === 'add'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-[#16161a]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>הוספת תגיות</span>
              {selectedToAdd.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 tabular-nums">
                  +{selectedToAdd.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('remove')}
              className={`flex-1 py-3 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border-b-2 ${
                activeTab === 'remove'
                  ? 'border-rose-600 text-rose-600 dark:text-rose-400 bg-white dark:bg-[#16161a]'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>הסרת תגיות</span>
              {selectedToRemove.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 tabular-nums">
                  -{selectedToRemove.length}
                </span>
              )}
            </button>
          </div>

          {/* Search Filter Bar */}
          <div className="px-4 pt-3.5 pb-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={tagSearch}
                onChange={(e) => setTagSearch(e.target.value)}
                placeholder="סנן תגיות לפי שם..."
                className="w-full ps-9 pe-8 py-2 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-xl text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              {tagSearch && (
                <button
                  type="button"
                  onClick={() => setTagSearch('')}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="p-4 space-y-4 flex-1 overflow-y-auto">
            {activeTab === 'add' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    צור או הוסף תגית חדשה
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTag}
                      onChange={(e) => setNewTag(e.target.value)}
                      onKeyDown={handleAddNewTag}
                      placeholder="הקלד שם תגית ולחץ Enter..."
                      className="flex-1 bg-slate-50 dark:bg-[#1a1a1d] border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2 outline-none focus:ring-2 focus:ring-indigo-500/40 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={!newTag.trim()}
                      onClick={() => {
                        const tag = newTag.trim().replace(/^#/, '');
                        if (tag && !selectedToAdd.includes(tag)) {
                          setSelectedToAdd((prev) => [...prev, tag]);
                          setSelectedToRemove((prev) => prev.filter((t) => t !== tag));
                        }
                        setNewTag('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-40 transition-colors shrink-0"
                    >
                      הוסף
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                    בחר תגיות קיימות להוספה ({filteredAddTags.length})
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {filteredAddTags.map((tag) => {
                      const isSelected = selectedToAdd.includes(tag);
                      const existingFreq = selectedTagCounts.get(tag) || 0;
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleToggleAdd(tag)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-indigo-400'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          <span>#{tag}</span>
                          {existingFreq > 0 && (
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                isSelected ? 'text-indigo-200' : 'text-slate-400'
                              }`}
                            >
                              ({existingFreq}/{count})
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {filteredAddTags.length === 0 && (
                      <div className="text-xs text-slate-400 py-2">
                        לא נמצאו תגיות תואמות לחיפוש.
                      </div>
                    )}
                  </div>
                </div>

                {/* JSON Export Backup Option */}
                {selectedPrompts.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-white/5">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="w-full py-2.5 px-4 bg-emerald-50 dark:bg-emerald-950/35 hover:bg-emerald-100 dark:hover:bg-emerald-950/55 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold border border-emerald-200 dark:border-emerald-800/50 flex items-center justify-center gap-2 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>ייצא {selectedPrompts.length} פרומפטים נבחרים לגיבוי JSON</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* Tags currently present on the selected prompts */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      תגיות שמופיעות בפרומפטים שנבחרו ({tagsOnSelectedPrompts.length})
                    </span>
                    {tagsOnSelectedPrompts.length > 0 && (
                      <div className="flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={handleSelectAllPresentForRemoval}
                          className="font-bold text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          סמן הכל להסרה
                        </button>
                        {selectedToRemove.length > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <button
                              type="button"
                              onClick={() => setSelectedToRemove([])}
                              className="text-slate-500 hover:underline"
                            >
                              נקה
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {filteredSelectedRemoveTags.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {filteredSelectedRemoveTags.map(({ tag, freq }) => {
                        const isMarked = selectedToRemove.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleRemove(tag)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-1.5 ${
                              isMarked
                                ? 'bg-rose-600 text-white border-rose-600 shadow-xs line-through decoration-rose-200/80'
                                : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300'
                            }`}
                          >
                            {isMarked ? (
                              <X className="w-3 h-3 stroke-[3]" />
                            ) : (
                              <Trash2 className="w-3 h-3 opacity-55" />
                            )}
                            <span>#{tag}</span>
                            <span
                              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded ${
                                isMarked
                                  ? 'bg-white/20 text-white no-underline'
                                  : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {freq}/{count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl border border-dashed border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400 text-center">
                      {tagsOnSelectedPrompts.length === 0
                        ? 'לפרומפטים שנבחרו אין כרגע תגיות משויכות.'
                        : 'לא נמצאו תגיות תואמות לחיפוש מתוך הפרומפטים שנבחרו.'}
                    </div>
                  )}
                </div>

                {/* Optional: other workspace tags */}
                {otherWorkspaceTags.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowOtherWorkspaceTags((v) => !v)}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>
                        {showOtherWorkspaceTags ? 'הסתר' : 'הצג'} תגיות נוספות מהספרייה ({otherWorkspaceTags.length})
                      </span>
                    </button>

                    {showOtherWorkspaceTags && (
                      <div className="flex flex-wrap gap-1.5">
                        {filteredOtherRemoveTags.map((tag) => {
                          const isMarked = selectedToRemove.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => handleToggleRemove(tag)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all inline-flex items-center gap-1 ${
                                isMarked
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-slate-50 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:border-rose-400'
                              }`}
                            >
                              {isMarked && <X className="w-3 h-3" />}
                              <span>#{tag}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Pending Changes Preview Bar */}
          {totalPendingChanges > 0 && (
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-white/[0.03] border-t border-slate-100 dark:border-white/5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold text-slate-600 dark:text-slate-300">סיכום שינויים:</span>
              {selectedToAdd.length > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold tabular-nums">
                  +{selectedToAdd.length} להוספה
                </span>
              )}
              {selectedToRemove.length > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold tabular-nums">
                  -{selectedToRemove.length} להסרה
                </span>
              )}
              <span className="text-slate-400 ms-auto tabular-nums">
                יחול על {count} פרומפטים
              </span>
            </div>
          )}

          {/* Footer */}
          <div className="px-4 py-3.5 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-[#0c0c0e] flex justify-end gap-2">
            <button
              type="button"
              onClick={handleResetAndClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              ביטול
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm(selectedToAdd, selectedToRemove);
                handleResetAndClose();
              }}
              disabled={totalPendingChanges === 0}
              className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs disabled:opacity-45 transition-colors ${
                selectedToRemove.length > 0 && selectedToAdd.length === 0
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {selectedToRemove.length > 0 && selectedToAdd.length === 0
                ? `הסר ${selectedToRemove.length} תגיות מ-${count} פרומפטים`
                : `החל שינויים (${totalPendingChanges})`}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
