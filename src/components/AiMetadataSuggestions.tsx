import React, { useState, useEffect, useRef, useCallback } from 'react';
import { apiFetch } from '../utils/api';
import { Folder, Category } from '../types';
import {
  Sparkles,
  Loader2,
  Check,
  Folder as FolderIcon,
  Tag,
  CheckCheck,
  RefreshCw,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Props {
  content: string;
  title?: string;
  currentFolderId: string;
  currentCategories?: string[];
  currentTags: string[];
  folders: Folder[];
  categories?: Category[];
  allTags: string[];
  onApplyFolder: (folderId: string) => void;
  onApplyCategories?: (categoryIds: string[]) => void;
  onApplyTags: (tags: string[]) => void;
  onApplyAll: (
    folderId: string,
    tags: string[],
    suggestedTitle?: string,
    categoryIds?: string[]
  ) => void;
  className?: string;
}

interface SuggestionResult {
  suggestedCategoryIds?: string[];
  suggestedCategoryNames?: string[];
  suggestedFolderId: string | null;
  suggestedFolderName: string | null;
  folderReason: string;
  suggestedTags: string[];
  suggestedTitle?: string;
}

export const AiMetadataSuggestions: React.FC<Props> = ({
  content,
  title = '',
  currentFolderId,
  currentCategories = [],
  currentTags,
  folders,
  categories = [],
  allTags,
  onApplyFolder,
  onApplyCategories,
  onApplyTags,
  onApplyAll,
  className = '',
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<SuggestionResult | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [applied, setApplied] = useState(false);
  const [autoSuggestEnabled, setAutoSuggestEnabled] = useState(true);
  const lastAnalyzedRef = useRef<string>('');

  const handleFetchSuggestions = useCallback(
    async (explicit = true) => {
      const trimmed = (content || '').trim();
      if (trimmed.length < 15) return;
      if (!explicit && trimmed === lastAnalyzedRef.current) return;

      lastAnalyzedRef.current = trimmed;
      setIsLoading(true);
      setErrorMsg(null);
      setApplied(false);

      try {
        const res = await apiFetch('/api/gemini/suggest-metadata', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            content: trimmed,
            folders: folders.filter(
              (f) => f.id !== 'all' && f.id !== 'archive' && f.id !== 'community'
            ),
            categories: categories.map((c) => ({ id: c.id, name: c.name })),
            existingTags: allTags,
          }),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(errBody.error || `Request failed (${res.status})`);
        }

        const data: SuggestionResult = await res.json();
        const validCatIds = (data.suggestedCategoryIds || []).filter((id) =>
          categories.some((c) => c.id === id)
        );
        const cleanTags = Array.from(
          new Set(
            (data.suggestedTags || [])
              .map((t) => String(t).replace(/^#+/, '').trim())
              .filter(Boolean)
          )
        );

        setResult({
          ...data,
          suggestedCategoryIds: validCatIds,
          suggestedTags: cleanTags,
        });
        setSelectedTags(cleanTags);
        setSelectedCategoryIds(validCatIds);
      } catch (err: any) {
        if (explicit) {
          setErrorMsg(err?.message || 'לא ניתן לנתח את הפרומפט כרגע');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [content, title, folders, categories, allTags]
  );

  // Live debounced AI Smart Grouping while the user edits prompt content
  useEffect(() => {
    if (!autoSuggestEnabled) return;
    const trimmed = (content || '').trim();
    if (trimmed.length < 40) return;
    if (Math.abs(trimmed.length - lastAnalyzedRef.current.length) < 25 && lastAnalyzedRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      handleFetchSuggestions(false);
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [content, autoSuggestEnabled, handleFetchSuggestions]);

  const handleToggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleToggleCategory = (catId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleApplyAll = () => {
    if (!result) return;
    const targetFolderId = result.suggestedFolderId || currentFolderId;
    const mergedTags = Array.from(new Set([...currentTags, ...selectedTags]));
    const mergedCats = Array.from(new Set([...currentCategories, ...selectedCategoryIds]));
    onApplyAll(targetFolderId, mergedTags, result.suggestedTitle, mergedCats);
    setApplied(true);
    window.setTimeout(() => setApplied(false), 2600);
  };

  const hasContent = Boolean(content && content.trim().length >= 15);

  return (
    <div
      className={`rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121214] p-4 transition-all ${className}`}
      dir="rtl"
    >
      {/* Header & Trigger */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
              קיבוץ חכם ב-AI (קטגוריות ותגיות)
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              הצעת סיווג חיה לפי תוכן הפרומפט בזמן עריכה
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleFetchSuggestions(true)}
          disabled={isLoading || !hasContent}
          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>מנתח...</span>
            </>
          ) : result ? (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>רענן</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>נתח עכשיו</span>
            </>
          )}
        </button>
      </div>

      {/* Live Auto-Suggest Toggle */}
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoSuggestEnabled}
            onChange={(e) => setAutoSuggestEnabled(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-indigo-600 focus:ring-indigo-500"
          />
          <span>הצע אוטומטית בזמן הקלדה</span>
        </label>
        {!hasContent && <span>הזן לפחות 15 תווים</span>}
      </div>

      {errorMsg && (
        <div className="mt-3 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 rounded-xl px-3 py-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-3.5 pt-3 border-t border-slate-100 dark:border-white/10 space-y-3 overflow-hidden"
          >
            {/* Suggested Categories */}
            {result.suggestedCategoryIds && result.suggestedCategoryIds.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-500" />
                    <span>קטגוריות מומלצות</span>
                  </span>
                  {onApplyCategories && (
                    <button
                      type="button"
                      onClick={() => {
                        const merged = Array.from(
                          new Set([...currentCategories, ...selectedCategoryIds])
                        );
                        onApplyCategories(merged);
                      }}
                      className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      החל קטגוריות
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {result.suggestedCategoryIds.map((catId) => {
                    const cat = categories.find((c) => c.id === catId);
                    if (!cat) return null;
                    const isSelected = selectedCategoryIds.includes(catId);
                    const isAssigned = currentCategories.includes(catId);
                    return (
                      <button
                        key={catId}
                        type="button"
                        onClick={() => handleToggleCategory(catId)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          isAssigned
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/40'
                            : isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: isSelected && !isAssigned ? '#ffffff' : cat.color }}
                        />
                        <span>{cat.name}</span>
                        {(isSelected || isAssigned) && <Check className="w-3 h-3" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Suggested Folder */}
            {result.suggestedFolderId && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderIcon className="w-4 h-4 text-indigo-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      <span>תיקייה: </span>
                      <span className="text-indigo-600 dark:text-indigo-400">
                        {result.suggestedFolderName ||
                          folders.find((f) => f.id === result.suggestedFolderId)?.name ||
                          result.suggestedFolderId}
                      </span>
                    </div>
                    {result.folderReason && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {result.folderReason}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onApplyFolder(result.suggestedFolderId!)}
                  disabled={currentFolderId === result.suggestedFolderId}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-50 shrink-0"
                >
                  {currentFolderId === result.suggestedFolderId ? 'מוגדר ✓' : 'החל'}
                </button>
              </div>
            )}

            {/* Suggested Tags */}
            {result.suggestedTags && result.suggestedTags.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-indigo-500" />
                    <span>תגיות מומלצות</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      const merged = Array.from(new Set([...currentTags, ...selectedTags]));
                      onApplyTags(merged);
                    }}
                    className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    החל תגיות
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {result.suggestedTags.map((tag) => {
                    const isSelected = selectedTags.includes(tag);
                    const isAlreadyInPrompt = currentTags.includes(tag);

                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleTag(tag)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border ${
                          isAlreadyInPrompt
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/40'
                            : isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                      >
                        {isAlreadyInPrompt || isSelected ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <span>+</span>
                        )}
                        <span>#{tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 1-Click Apply All */}
            <button
              type="button"
              onClick={handleApplyAll}
              className="w-full flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 dark:text-slate-900 text-white text-xs font-semibold transition-colors"
            >
              {applied ? (
                <>
                  <CheckCheck className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                  <span>הקטגוריות והתגיות הוחלו בהצלחה</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>החל קיבוץ חכם (קטגוריות, תיקייה ותגיות)</span>
                </>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
