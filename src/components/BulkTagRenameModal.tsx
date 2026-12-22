import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Hash, Pencil, Search, X, ArrowLeft, AlertCircle, Check, Loader2 } from 'lucide-react';
import { Prompt } from '../types';

interface BulkTagRenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  prompts: Prompt[];
  initialTag?: string | null;
  onConfirm: (oldTag: string, newTag: string) => Promise<void> | void;
}

export const BulkTagRenameModal: React.FC<BulkTagRenameModalProps> = ({
  isOpen,
  onClose,
  prompts,
  initialTag = null,
  onConfirm,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [newTagName, setNewTagName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Aggregate every tag across all prompts in the system (including archived)
  const tagStats = useMemo(() => {
    const map = new Map<string, { name: string; count: number; sampleTitles: string[] }>();
    for (const p of prompts) {
      const seenInPrompt = new Set<string>();
      for (const raw of p.tags || []) {
        const clean = String(raw || '').trim().replace(/^#+/, '');
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (seenInPrompt.has(key)) continue;
        seenInPrompt.add(key);

        const existing = map.get(key);
        if (existing) {
          existing.count += 1;
          if (existing.sampleTitles.length < 3) {
            existing.sampleTitles.push(p.title || 'ללא כותרת');
          }
        } else {
          map.set(key, {
            name: clean,
            count: 1,
            sampleTitles: [p.title || 'ללא כותרת'],
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, 'he', { sensitivity: 'base' });
    });
  }, [prompts]);

  useEffect(() => {
    if (!isOpen) return;
    setSearchTerm('');
    setIsSubmitting(false);
    if (initialTag) {
      const cleanInit = initialTag.trim().replace(/^#+/, '');
      setSelectedTag(cleanInit);
      setNewTagName(cleanInit);
    } else if (tagStats.length > 0) {
      setSelectedTag(tagStats[0].name);
      setNewTagName(tagStats[0].name);
    } else {
      setSelectedTag('');
      setNewTagName('');
    }
  }, [isOpen, initialTag]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isSubmitting, onClose]);

  const filteredTags = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return tagStats;
    return tagStats.filter((item) => item.name.toLowerCase().includes(q));
  }, [tagStats, searchTerm]);

  const activeStat = useMemo(
    () => tagStats.find((t) => t.name.toLowerCase() === selectedTag.trim().toLowerCase()) || null,
    [tagStats, selectedTag]
  );

  const cleanedNewName = newTagName.trim().replace(/^#+/, '').slice(0, 60);
  const isSameName =
    Boolean(selectedTag) && cleanedNewName.toLowerCase() === selectedTag.trim().toLowerCase() && cleanedNewName === selectedTag.trim();
  const existingTargetTag = useMemo(() => {
    if (!cleanedNewName || !selectedTag) return null;
    if (cleanedNewName.toLowerCase() === selectedTag.trim().toLowerCase()) return null;
    return tagStats.find((t) => t.name.toLowerCase() === cleanedNewName.toLowerCase()) || null;
  }, [cleanedNewName, selectedTag, tagStats]);

  const canSubmit = Boolean(selectedTag && cleanedNewName && !isSameName && !isSubmitting);

  const handleSelectTag = (name: string) => {
    setSelectedTag(name);
    setNewTagName(name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      await onConfirm(selectedTag, cleanedNewName);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/50 dark:bg-black/70 backdrop-blur-xs"
        onClick={() => !isSubmitting && onClose()}
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 8 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 8 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => e.stopPropagation()}
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-tag-rename-title"
          className="w-full max-w-lg bg-white dark:bg-[#141416] rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden text-start"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Pencil className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3
                  id="bulk-tag-rename-title"
                  className="text-sm font-bold text-slate-900 dark:text-white truncate"
                >
                  שינוי שם תגית בכל הפרומפטים
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  בחר תגית ועדכן את שמה במערכת כולה באופן מיידי
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="סגור"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-5">
            {tagStats.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Hash className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  אין עדיין תגיות בפרומפטים שלך
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  הוסף תגית לפרומפט אחד לפחות כדי שתוכל לשנות את שמה באופן גורף.
                </p>
              </div>
            ) : (
              <>
                {/* Step 1: Select Tag */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="bulk-tag-search"
                      className="text-xs font-bold text-slate-700 dark:text-slate-300"
                    >
                      1. בחר תגית קיימת לשינוי שם
                    </label>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {tagStats.length} תגיות במערכת
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="bulk-tag-search"
                      type="text"
                      dir="auto"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="חפש תגית..."
                      className="w-full ps-9 pe-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#1c1c1f] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200/80 dark:border-white/10 divide-y divide-slate-100 dark:divide-white/5 bg-slate-50/40 dark:bg-white/[0.02]">
                    {filteredTags.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-slate-400">
                        לא נמצאו תגיות תואמות לחיפוש
                      </div>
                    ) : (
                      filteredTags.map((tag) => {
                        const isPicked = selectedTag.toLowerCase() === tag.name.toLowerCase();
                        return (
                          <button
                            key={tag.name}
                            type="button"
                            onClick={() => handleSelectTag(tag.name)}
                            className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs transition-colors text-start ${
                              isPicked
                                ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-white/5 font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Hash className="w-3.5 h-3.5 shrink-0 opacity-60" />
                              <span className="truncate">{tag.name}</span>
                            </span>
                            <span className="flex items-center gap-2 shrink-0 tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                              <span>{tag.count} פרומפטים</span>
                              {isPicked && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Step 2: Enter New Name */}
                <div className="space-y-2">
                  <label
                    htmlFor="bulk-tag-new-name"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    2. שם חדש לתגית
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-indigo-500 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="bulk-tag-new-name"
                      type="text"
                      dir="auto"
                      maxLength={60}
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      placeholder="הזן את שם התגית החדש..."
                      className="w-full ps-9 pe-3 py-2.5 text-sm font-medium rounded-xl bg-white dark:bg-[#1c1c1f] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/50"
                      autoFocus
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>עד 60 תווים, ללא צורך בתו #</span>
                    <span>{cleanedNewName.length}/60</span>
                  </div>
                </div>

                {/* Live Impact Summary */}
                {activeStat && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-slate-500 dark:text-slate-400">#{activeStat.name}</span>
                        <ArrowLeft className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="truncate font-bold text-indigo-600 dark:text-indigo-400">
                          #{cleanedNewName || '...'}
                        </span>
                      </span>
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                        {activeStat.count} פרומפטים יעודכנו
                      </span>
                    </div>

                    {activeStat.sampleTitles.length > 0 && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        כולל: {activeStat.sampleTitles.join(' · ')}
                        {activeStat.count > activeStat.sampleTitles.length
                          ? ` ועוד ${activeStat.count - activeStat.sampleTitles.length}`
                          : ''}
                      </p>
                    )}

                    {existingTargetTag && (
                      <div className="flex items-start gap-2 pt-1.5 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          התגית #{existingTargetTag.name} כבר קיימת ב-{existingTargetTag.count} פרומפטים. האישור יאחד את שתי התגיות ללא כפילויות.
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              >
                ביטול
              </button>
              <button
                type="submit"
                disabled={!canSubmit}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 transition-colors inline-flex items-center gap-2 shadow-xs"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>מעדכן...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>
                      {existingTargetTag ? 'אחד ועדכן תגית' : 'שנה שם בכל הפרומפטים'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
