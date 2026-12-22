import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, Tag, Check, RefreshCw, Layers, Loader2, FileText, Plus } from 'lucide-react';
import { Prompt, Category } from '../types';
import { suggestPromptTags, TagSuggestionResult } from '../utils/aiTagging';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  prompt: Prompt | null;
  categories: Category[];
  allTags: string[];
  appLanguage?: 'he' | 'en';
  onApplyTags: (tags: string[], categoryIds: string[], newCategoryName?: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AutoTagModal: React.FC<Props> = ({
  isOpen,
  onClose,
  prompt,
  categories,
  appLanguage = 'he',
  onApplyTags,
  showToast,
}) => {
  const isEn = appLanguage === 'en';
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<TagSuggestionResult | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [includeNewCategory, setIncludeNewCategory] = useState(false);

  const runAutoTag = useCallback(async () => {
    if (!prompt) return;
    setIsAnalyzing(true);
    try {
      const suggestion = await suggestPromptTags(
        prompt.content || '',
        prompt.title || '',
        prompt.platform || 'General',
        prompt.tags || [],
        categories,
        appLanguage
      );
      setResult(suggestion);
      setSelectedTags(suggestion.tags);
      setSelectedCategoryIds(suggestion.suggestedCategoryIds);
      setIncludeNewCategory(
        Boolean(suggestion.categorySuggestion && suggestion.suggestedCategoryIds.length === 0)
      );
    } catch (err) {
      console.error('AutoTagModal error:', err);
      showToast(
        isEn ? 'Could not analyze prompt right now' : 'לא ניתן לנתח את הפרומפט כרגע',
        'error'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }, [prompt, categories, appLanguage, isEn, showToast]);

  useEffect(() => {
    if (isOpen && prompt) {
      runAutoTag();
    } else if (!isOpen) {
      setResult(null);
      setSelectedTags([]);
      setSelectedCategoryIds([]);
      setIncludeNewCategory(false);
    }
  }, [isOpen, prompt, runAutoTag]);

  if (!isOpen || !prompt) return null;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleCategoryId = (catId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const unmatchedCategorySuggestion =
    result?.categorySuggestion && result.suggestedCategoryIds.length === 0
      ? result.categorySuggestion
      : undefined;

  const handleApply = () => {
    const mergedTags = Array.from(new Set([...(prompt.tags || []), ...selectedTags]));
    const mergedCategories = Array.from(
      new Set([...(prompt.categories || []), ...selectedCategoryIds])
    );
    onApplyTags(
      mergedTags,
      mergedCategories,
      unmatchedCategorySuggestion && includeNewCategory ? unmatchedCategorySuggestion : undefined
    );
    showToast(
      isEn
        ? 'AI tags and categories applied successfully'
        : 'התגיות והקטגוריות המומלצות הוחלו בהצלחה',
      'success'
    );
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[130] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.96, opacity: 0, y: 12 }}
          onClick={(e) => e.stopPropagation()}
          dir={isEn ? 'ltr' : 'rtl'}
          className="bg-white dark:bg-[#13151d] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden text-slate-900 dark:text-slate-100"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#181b26]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {isEn ? 'AI Smart Tagging & Categorization' : 'תיוג וקטלוג אוטומטי ב-AI'}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {prompt.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close' : 'סגור'}
              className="p-2 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            {isAnalyzing ? (
              <div className="py-10 flex flex-col items-center justify-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isEn ? 'Analyzing prompt with Gemini AI...' : 'מנתח את הפרומפט באמצעות Gemini AI...'}
                </p>
              </div>
            ) : result ? (
              <div className="space-y-4">
                {result.summary && (
                  <div className="p-3.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-2xl flex items-start gap-2.5 text-xs text-indigo-950 dark:text-indigo-100">
                    <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
                    <span>{result.summary}</span>
                  </div>
                )}

                {(result.suggestedCategoryIds.length > 0 || unmatchedCategorySuggestion) && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>{isEn ? 'Recommended Categories' : 'קטגוריות מומלצות'}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 p-3 bg-slate-50 dark:bg-[#191c26] border border-slate-200 dark:border-slate-800 rounded-2xl">
                      {result.suggestedCategoryIds.map((catId) => {
                        const cat = categories.find((c) => c.id === catId);
                        if (!cat) return null;
                        const active = selectedCategoryIds.includes(catId);
                        return (
                          <button
                            key={catId}
                            type="button"
                            onClick={() => toggleCategoryId(catId)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors flex items-center gap-2 ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white dark:bg-[#222634] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: active ? '#ffffff' : cat.color }}
                            />
                            <span>{cat.name}</span>
                            {active && <Check className="w-3.5 h-3.5" />}
                          </button>
                        );
                      })}

                      {unmatchedCategorySuggestion && (
                        <button
                          type="button"
                          onClick={() => setIncludeNewCategory((v) => !v)}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors flex items-center gap-1.5 ${
                            includeNewCategory
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white dark:bg-[#222634] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{unmatchedCategorySuggestion}</span>
                          {includeNewCategory && <Check className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>{isEn ? 'Suggested Tags' : 'תגיות מוצעות'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 p-3 bg-slate-50 dark:bg-[#191c26] border border-slate-200 dark:border-slate-800 rounded-2xl">
                    {result.tags.length > 0 ? (
                      result.tags.map((tag) => {
                        const active = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors flex items-center gap-1.5 ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white dark:bg-[#222634] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            <span>#{tag}</span>
                            {active ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3 h-3 opacity-70" />}
                          </button>
                        );
                      })
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {isEn ? 'No additional tags suggested.' : 'לא נמצאו תגיות נוספות להצעה.'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleApply}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isEn ? 'Apply Selected Suggestions' : 'החל הצעות נבחרות'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={runAutoTag}
                    title={isEn ? 'Re-analyze' : 'נתח מחדש'}
                    className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
