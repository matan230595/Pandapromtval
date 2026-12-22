import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Check,
  RotateCcw,
  Filter,
  Star,
  Sparkles,
  Code2,
  FileText,
  ArrowUpDown,
  LayoutGrid,
  List,
  Kanban,
  Layers,
  Hash,
  Pencil,
} from 'lucide-react';
import { Category } from '../../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  selectedType: string;
  onSelectType: (type: string) => void;
  categoryFilter: string;
  onSelectCategory: (cat: string) => void;
  availableCategories: string[];
  categories?: Category[];
  tagFilter: string;
  onSelectTag: (tag: string) => void;
  selectedTags?: string[];
  onToggleTag?: (tag: string) => void;
  tagMatchMode?: 'AND' | 'OR';
  onChangeTagMatchMode?: (mode: 'AND' | 'OR') => void;
  onOpenBulkTagRename?: (initialTag?: string) => void;
  availableTags: string[];
  favoriteOnly: boolean;
  onToggleFavoriteOnly: () => void;
  sortOrder: string;
  onSelectSortOrder: (order: any) => void;
  viewMode?: 'grid' | 'list' | 'kanban';
  onSelectViewMode?: (mode: 'grid' | 'list' | 'kanban') => void;
  onResetAll: () => void;
  matchingCount: number;
}

export const MobileFilterSheet: React.FC<Props> = ({
  isOpen,
  onClose,
  selectedType,
  onSelectType,
  categoryFilter,
  onSelectCategory,
  availableCategories,
  categories = [],
  tagFilter,
  onSelectTag,
  selectedTags = [],
  onToggleTag,
  tagMatchMode = 'AND',
  onChangeTagMatchMode,
  onOpenBulkTagRename,
  availableTags,
  favoriteOnly,
  onToggleFavoriteOnly,
  sortOrder,
  onSelectSortOrder,
  viewMode,
  onSelectViewMode,
  onResetAll,
  matchingCount,
}) => {
  const activeTags = React.useMemo(() => {
    const set = new Set<string>(selectedTags);
    if (tagFilter && tagFilter !== 'all') set.add(tagFilter);
    return Array.from(set);
  }, [selectedTags, tagFilter]);

  const handleTagClick = (tag: string) => {
    if (onToggleTag) {
      onToggleTag(tag);
    } else {
      onSelectTag(tagFilter === tag ? 'all' : tag);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end" dir="rtl">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
          />

          {/* Bottom Sheet Content */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 340 }}
            className="relative z-10 bg-white dark:bg-[#141417] rounded-t-3xl max-h-[88dvh] flex flex-col shadow-2xl border-t border-slate-200 dark:border-white/10"
          >
            {/* Drag Handle */}
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-white/20 rounded-full" />
            </div>

            {/* Header */}
            <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-white/5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
                  <Filter className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                    תצוגה, סינון ומיון
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {matchingCount} פרומפטים תואמים
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onResetAll}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-500 flex items-center gap-1 px-3 min-h-[44px] rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-colors active:scale-95"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>איפוס</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="סגור"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-white/5 active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Options */}
            <div className="overflow-y-auto overscroll-contain px-4 sm:px-5 py-4 space-y-5 flex-1">
              {/* 0. View Mode Selector */}
              {viewMode && onSelectViewMode && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2">
                    אופן תצוגה
                  </label>
                  <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                    {([
                      { id: 'grid', label: 'כרטיסים', icon: LayoutGrid },
                      { id: 'list', label: 'רשימה', icon: List },
                      { id: 'kanban', label: 'קנבן', icon: Kanban },
                    ] as const).map((item) => {
                      const Icon = item.icon;
                      const active = viewMode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectViewMode(item.id)}
                          className={`min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-[0.98] ${
                            active
                              ? 'bg-white dark:bg-[#242429] text-indigo-600 dark:text-indigo-400 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 1. Favorites Toggle */}
              <button
                type="button"
                onClick={onToggleFavoriteOnly}
                className={`w-full min-h-[48px] flex items-center justify-between px-3.5 py-3 rounded-xl border text-xs font-bold transition-all active:scale-[0.99] ${
                  favoriteOnly
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Star className={`w-4 h-4 ${favoriteOnly ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />
                  <span>הצג רק פרומפטים מועדפים</span>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                    favoriteOnly
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'border-slate-300 dark:border-white/25'
                  }`}
                >
                  {favoriteOnly && <Check className="w-3.5 h-3.5" />}
                </div>
              </button>

              {/* 2. Prompt Type */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2">
                  סוג פרומפט
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'all_types', label: 'הכל', icon: Filter },
                    { id: 'type:text', label: 'טקסט / LLM', icon: FileText },
                    { id: 'type:image', label: 'תמונות AI', icon: Sparkles },
                    { id: 'type:code', label: 'קוד ותכנות', icon: Code2 },
                  ].map((type) => {
                    const Icon = type.icon;
                    const isSelected = selectedType === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() => onSelectType(type.id)}
                        className={`min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold'
                            : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{type.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 ms-auto shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Sort Order */}
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>סדר מיון</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'relevance', label: 'הכי רלוונטי' },
                    { id: 'most_used', label: 'הכי הרבה בשימוש' },
                    { id: 'recent', label: 'עודכן לאחרונה' },
                    { id: 'created', label: 'תאריך הוספה' },
                    { id: 'popular', label: 'הכי פופולרי' },
                    { id: 'alpha', label: 'לפי א-ב' },
                  ].map((sort) => {
                    const isSelected = sortOrder === sort.id;
                    return (
                      <button
                        key={sort.id}
                        type="button"
                        onClick={() => onSelectSortOrder(sort.id)}
                        className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-semibold text-start flex items-center justify-between gap-1.5 transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-bold'
                            : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="truncate">{sort.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Categories (Rich user categories with colors) */}
              {categories.length > 0 && (
                <div>
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    <span>קטגוריות</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCategory('all')}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                        categoryFilter === 'all'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      הכל
                    </button>
                    {categories.map((cat) => {
                      const isSelected = categoryFilter === cat.id || categoryFilter === cat.name;
                      const label = cat.name.replace(/\s*\([^)]*\)/, '');
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => onSelectCategory(isSelected ? 'all' : cat.id)}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 transition-all active:scale-95 ${
                            isSelected
                              ? 'font-bold shadow-xs'
                              : 'bg-slate-50 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300'
                          }`}
                          style={
                            isSelected
                              ? {
                                  backgroundColor: `${cat.color}18`,
                                  borderColor: cat.color,
                                  color: cat.color,
                                }
                              : undefined
                          }
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4b. Platform / Extra Categories fallback if different */}
              {availableCategories.length > 0 && categories.length === 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-2">
                    פלטפורמה / קטגוריה
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCategory('all')}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
                        categoryFilter === 'all'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      הכל
                    </button>
                    {availableCategories.map((cat) => {
                      const isSelected = categoryFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => onSelectCategory(isSelected ? 'all' : cat)}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
                            isSelected
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5. Multi-Tag Filter with AND/OR Mode */}
              {availableTags.length > 0 && (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5 text-indigo-500" />
                      <span>
                        תגיות {activeTags.length > 0 ? `(${activeTags.length} נבחרו)` : ''}
                      </span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      {activeTags.length > 1 && onChangeTagMatchMode && (
                        <div className="inline-flex items-center bg-slate-100 dark:bg-white/5 rounded-lg p-0.5 border border-slate-200/80 dark:border-white/10">
                          <button
                            type="button"
                            onClick={() => onChangeTagMatchMode('AND')}
                            className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-bold transition-colors ${
                              tagMatchMode === 'AND'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            גם וגם
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeTagMatchMode('OR')}
                            className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-bold transition-colors ${
                              tagMatchMode === 'OR'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            או
                          </button>
                        </div>
                      )}

                      {onOpenBulkTagRename && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            setTimeout(() => onOpenBulkTagRename(activeTags[0]), 120);
                          }}
                          className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>שינוי שם</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectTag('all')}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
                        activeTags.length === 0
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      כל התגיות
                    </button>
                    {availableTags.slice(0, 24).map((tag) => {
                      const isSelected = activeTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleTagClick(tag)}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-95 ${
                            isSelected
                              ? 'bg-indigo-600 text-white shadow-xs font-bold'
                              : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span>#{tag}</span>
                          {isSelected && <X className="w-3.5 h-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Action Button */}
            <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-100 dark:border-white/5 shrink-0 bg-white dark:bg-[#141417]">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                <span className="tabular-nums">הצג {matchingCount} תוצאות</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
