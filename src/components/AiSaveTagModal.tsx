import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Check, X, Tag, Loader2, Layers, FileText, RefreshCw, Plus } from 'lucide-react';
import { suggestPromptTags, TagSuggestionResult } from '../utils/aiTagging';
import { Category } from '../types';

interface AiSaveTagModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (selectedTags: string[], selectedCategoryIds: string[], newCategoryName?: string) => void;
  onSkipAndSave: () => void;
  promptTitle: string;
  promptContent: string;
  platform?: string;
  currentTags?: string[];
  currentCategories?: string[];
  categories?: Category[];
  appLanguage?: 'he' | 'en';
}

export const AiSaveTagModal: React.FC<AiSaveTagModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  onSkipAndSave,
  promptTitle,
  promptContent,
  platform = 'General',
  currentTags = [],
  currentCategories = [],
  categories = [],
  appLanguage = 'he',
}) => {
  const isEn = appLanguage === 'en';
  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<TagSuggestionResult>({
    tags: [],
    suggestedCategoryIds: [],
    suggestedCategoryNames: [],
    source: 'gemini',
  });
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [includeNewCategory, setIncludeNewCategory] = useState(false);
  const [customTagInput, setCustomTagInput] = useState('');

  const runAnalysis = useCallback(async () => {
    setLoading(true);
    try {
      const result = await suggestPromptTags(
        promptContent,
        promptTitle,
        platform,
        currentTags,
        categories,
        appLanguage
      );
      setSuggestion(result);
      setSelectedTags(result.tags);
      setSelectedCategoryIds(result.suggestedCategoryIds);
      const hasMatchedExisting = result.suggestedCategoryIds.length > 0;
      const hasNewSuggestion = Boolean(result.categorySuggestion && !hasMatchedExisting);
      setIncludeNewCategory(hasNewSuggestion);
    } catch (e) {
      console.error('Failed to get AI tags on save:', e);
    } finally {
      setLoading(false);
    }
  }, [promptContent, promptTitle, platform, currentTags, categories, appLanguage]);

  useEffect(() => {
    if (!isOpen) return;
    runAnalysis();
  }, [isOpen, runAnalysis]);

  if (!isOpen) return null;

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

  const handleAddCustomTag = () => {
    const clean = customTagInput.replace(/^#+/, '').trim();
    if (!clean) return;
    if (!suggestion.tags.includes(clean)) {
      setSuggestion((prev) => ({ ...prev, tags: [...prev.tags, clean] }));
    }
    if (!selectedTags.includes(clean)) {
      setSelectedTags((prev) => [...prev, clean]);
    }
    setCustomTagInput('');
  };

  const hasMatchedCategories = suggestion.suggestedCategoryIds.length > 0;
  const unmatchedCategorySuggestion =
    suggestion.categorySuggestion && !hasMatchedCategories
      ? suggestion.categorySuggestion
      : undefined;

  const totalSelectedCount =
    selectedTags.length +
    selectedCategoryIds.length +
    (unmatchedCategorySuggestion && includeNewCategory ? 1 : 0);

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
        dir={isEn ? 'ltr' : 'rtl'}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="bg-white dark:bg-[#13151d] border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col text-slate-900 dark:text-slate-100"
        >
          {/* Header */}
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#181b26] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="truncate">
                    {isEn ? 'AI Smart Tag & Category Suggestions' : 'הצעות קטגוריות ותגיות חכמות ב-AI'}
                  </span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {isEn
                    ? 'Automatically analyzed from your new prompt before saving'
                    : 'ניתוח אוטומטי של הפרומפט החדש שלך לפני השמירה'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={runAnalysis}
                disabled={loading}
                title={isEn ? 'Re-analyze prompt' : 'נתח מחדש'}
                className="p-2 text-slate-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors disabled:opacity-40"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close' : 'סגור'}
                className="p-2 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Content Body */}
          <div className="p-5 space-y-4 max-h-[68vh] overflow-y-auto">
            {loading ? (
              <div className="py-10 flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isEn ? 'Analyzing your prompt content...' : 'מנתח את תוכן הפרומפט שלך...'}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {isEn
                      ? 'Detecting best matching categories and search tags'
                      : 'מזהה קטגוריות מתאימות ותגיות חיפוש מדויקות'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                {/* AI Summary */}
                {suggestion.summary && (
                  <div className="p-3.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-2xl flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" />
                    <div className="text-xs text-indigo-950 dark:text-indigo-100 leading-relaxed">
                      <span className="font-bold">{isEn ? 'Summary: ' : 'סיכום קצר: '}</span>
                      {suggestion.summary}
                    </div>
                  </div>
                )}

                {/* Suggested Categories */}
                {(hasMatchedCategories || unmatchedCategorySuggestion) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>{isEn ? 'Suggested Categories' : 'קטגוריות מומלצות'}</span>
                      </label>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isEn ? 'Click to toggle' : 'לחץ לבחירה / הסרה'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 p-3 bg-slate-50 dark:bg-[#191c26] border border-slate-200 dark:border-slate-800 rounded-2xl">
                      {suggestion.suggestedCategoryIds.map((catId) => {
                        const cat = categories.find((c) => c.id === catId);
                        if (!cat) return null;
                        const isSelected = selectedCategoryIds.includes(catId);
                        const alreadyAssigned = currentCategories.includes(catId);
                        return (
                          <button
                            key={catId}
                            type="button"
                            onClick={() => toggleCategoryId(catId)}
                            className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all flex items-center gap-2 ${
                              isSelected
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                : 'bg-white dark:bg-[#222634] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: isSelected ? '#ffffff' : cat.color }}
                            />
                            <span>{cat.name}</span>
                            {alreadyAssigned && (
                              <span className="text-[10px] opacity-80">
                                ({isEn ? 'assigned' : 'משויך'})
                              </span>
                            )}
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                          </button>
                        );
                      })}

                      {unmatchedCategorySuggestion && (
                        <button
                          type="button"
                          onClick={() => setIncludeNewCategory((prev) => !prev)}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5 ${
                            includeNewCategory
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-white dark:bg-[#222634] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-indigo-400'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{unmatchedCategorySuggestion}</span>
                          <span className="text-[10px] opacity-85">
                            ({isEn ? 'New category' : 'קטגוריה חדשה'})
                          </span>
                          {includeNewCategory && <Check className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Suggested Tags */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>{isEn ? 'Suggested Tags' : 'תגיות מומלצות'}</span>
                    </label>
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {isEn ? `${selectedTags.length} selected` : `${selectedTags.length} נבחרו`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 p-3 bg-slate-50 dark:bg-[#191c26] border border-slate-200 dark:border-slate-800 rounded-2xl min-h-[54px] items-center">
                    {suggestion.tags.map((tag) => {
                      const isSelected = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                              : 'bg-white dark:bg-[#222634] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'
                          }`}
                        >
                          <span>#{tag}</span>
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3 h-3 opacity-70" />
                          )}
                        </button>
                      );
                    })}

                    {suggestion.tags.length === 0 && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 py-1">
                        {isEn
                          ? 'No new tags suggested for this prompt yet. You can add one below.'
                          : 'לא נמצאו תגיות חדשות להצעה עבור פרומפט זה. ניתן להוסיף ידנית למטה.'}
                      </div>
                    )}
                  </div>

                  {/* Quick custom tag add */}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customTagInput}
                      onChange={(e) => setCustomTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomTag();
                        }
                      }}
                      placeholder={isEn ? 'Add a custom tag...' : 'הוסף תגית מותאמת אישית...'}
                      className="flex-1 px-3.5 py-2 rounded-xl text-xs bg-white dark:bg-[#191c26] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      disabled={!customTagInput.trim()}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-40"
                    >
                      {isEn ? 'Add' : 'הוסף'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#181b26] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onSkipAndSave}
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white px-3 py-2 rounded-xl hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            >
              {isEn ? 'Save without suggestions' : 'שמור ללא הצעות AI'}
            </button>

            <button
              type="button"
              onClick={() =>
                onConfirm(
                  selectedTags,
                  selectedCategoryIds,
                  unmatchedCategorySuggestion && includeNewCategory
                    ? unmatchedCategorySuggestion
                    : undefined
                )
              }
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-sm transition-colors disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>
                {isEn
                  ? `Apply & Save (${totalSelectedCount})`
                  : `אשר ושמור (${totalSelectedCount})`}
              </span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
