import React, { useState } from 'react';
import {
  PenTool, Code2, Palette, Megaphone, CheckSquare, Search,
  Layers, X, Sparkles, Hash, ChevronDown, ChevronUp,
  ArrowDownAZ, ArrowDownWideNarrow, Pencil
} from 'lucide-react';
import { Category, Prompt } from '../types';
import { matchesCategoryFilter } from '../utils/searchEngine';

export type TagSortMode = 'popular' | 'alpha';

interface CategoryAndTagBrowserProps {
  categories: Category[];
  prompts: Prompt[];
  selectedCategory: string;
  onSelectCategory: (categoryId: string) => void;
  selectedTag: string;
  selectedTags?: string[];
  tagMatchMode?: 'AND' | 'OR';
  onChangeTagMatchMode?: (mode: 'AND' | 'OR') => void;
  onToggleTag: (tag: string) => void;
  onClearFilters: () => void;
  onOpenBulkTagRename?: (initialTag?: string) => void;
  filteredCount: number;
  hideTagsRow?: boolean;
}

const TAG_SORT_STORAGE_KEY = 'promptvault_tag_sort_order';

const CATEGORY_ICON_MAP: Record<string, React.ReactNode> = {
  'cat-writing': <PenTool className="w-3.5 h-3.5" />,
  'cat-coding': <Code2 className="w-3.5 h-3.5" />,
  'cat-art': <Palette className="w-3.5 h-3.5" />,
  'cat-marketing': <Megaphone className="w-3.5 h-3.5" />,
  'cat-productivity': <CheckSquare className="w-3.5 h-3.5" />,
  'cat-research': <Search className="w-3.5 h-3.5" />,
};

export const CategoryAndTagBrowser: React.FC<CategoryAndTagBrowserProps> = ({
  categories,
  prompts,
  selectedCategory,
  onSelectCategory,
  selectedTag,
  selectedTags = [],
  tagMatchMode = 'AND',
  onChangeTagMatchMode,
  onToggleTag,
  onClearFilters,
  onOpenBulkTagRename,
  filteredCount,
  hideTagsRow = false
}) => {
  const [showAllTags, setShowAllTags] = useState(false);
  const [tagSortMode, setTagSortMode] = useState<TagSortMode>(() => {
    try {
      const saved = localStorage.getItem(TAG_SORT_STORAGE_KEY);
      if (saved === 'alpha' || saved === 'popular') return saved;
    } catch {}
    return 'popular';
  });

  const handleSortModeChange = (mode: TagSortMode) => {
    setTagSortMode(mode);
    try {
      localStorage.setItem(TAG_SORT_STORAGE_KEY, mode);
    } catch {}
  };

  const activeTags = React.useMemo(() => {
    const set = new Set<string>(selectedTags);
    if (selectedTag && selectedTag !== 'all') set.add(selectedTag);
    return Array.from(set);
  }, [selectedTags, selectedTag]);

  const categoryCounts = React.useMemo(() => {
    const activePrompts = prompts.filter(p => p.folder !== 'archive' && p.folder !== 'community');
    const counts: Record<string, number> = { all: activePrompts.length };
    categories.forEach(cat => {
      counts[cat.id] = activePrompts.filter(p => matchesCategoryFilter(p, cat.id, categories)).length;
    });
    return counts;
  }, [categories, prompts]);

  const tagCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    const scopedPrompts = prompts.filter(p => {
      if (p.folder === 'archive' || p.folder === 'community') return false;
      return matchesCategoryFilter(p, selectedCategory, categories);
    });

    scopedPrompts.forEach(p => {
      (p.tags || []).forEach(t => {
        const clean = t.trim();
        if (clean) map.set(clean, (map.get(clean) || 0) + 1);
      });
    });

    activeTags.forEach(tag => {
      if (!map.has(tag)) map.set(tag, 0);
    });

    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => {
        if (tagSortMode === 'alpha') {
          return a.name.localeCompare(b.name, 'he', { sensitivity: 'base' });
        }
        if (b.count !== a.count) return b.count - a.count;
        return a.name.localeCompare(b.name, 'he', { sensitivity: 'base' });
      });
  }, [prompts, selectedCategory, categories, activeTags, tagSortMode]);

  const hasActiveFilters = selectedCategory !== 'all' || activeTags.length > 0;
  const visibleTagLimit = showAllTags ? 24 : 8;
  const displayedTags = tagCounts.slice(0, visibleTagLimit);
  const hiddenTagCount = Math.max(0, Math.min(tagCounts.length, 24) - visibleTagLimit);

  return (
    <div className="space-y-2.5 mb-3 sm:mb-5" dir="rtl">
      {/* Category Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 no-scrollbar scroll-strip-x touch-pan-x snap-x -mx-4 px-4 sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`min-h-[44px] md:min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 snap-start flex items-center gap-2 transition-colors active:scale-[0.98] whitespace-nowrap ${
            selectedCategory === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
              : 'bg-white dark:bg-[#161618] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200/80 dark:border-white/10'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>הכל</span>
          <span className="text-[11px] tabular-nums opacity-65">
            {categoryCounts.all || 0}
          </span>
        </button>

        {categories.map(cat => {
          const isSelected = selectedCategory === cat.id || selectedCategory === cat.name;
          const count = categoryCounts[cat.id] || 0;
          const icon = CATEGORY_ICON_MAP[cat.id] || <Sparkles className="w-3.5 h-3.5" />;
          const displayName = cat.name.replace(/\s*\([^)]*\)/, '');

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(isSelected ? 'all' : cat.id)}
              className={`min-h-[44px] md:min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 snap-start flex items-center gap-2 transition-colors active:scale-[0.98] border whitespace-nowrap ${
                isSelected
                  ? 'shadow-xs'
                  : 'bg-white dark:bg-[#161618] hover:border-slate-300 dark:hover:border-white/20 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
              }`}
              style={{
                backgroundColor: isSelected ? `${cat.color}18` : undefined,
                borderColor: isSelected ? cat.color : undefined,
                color: isSelected ? cat.color : undefined,
              }}
            >
              <span style={{ color: cat.color }}>{icon}</span>
              <span>{displayName}</span>
              <span className="text-[11px] tabular-nums opacity-65">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Multi-Tag Filter Row with Sorting Toggle & Bulk Tag Rename */}
      {!hideTagsRow && tagCounts.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap text-xs">
          <div className="flex items-center gap-1 text-slate-400 font-semibold shrink-0 text-[11px] me-1">
            <Hash className="w-3.5 h-3.5 text-indigo-500" />
            <span>תגיות{activeTags.length > 1 ? ` (${activeTags.length})` : ''}:</span>
          </div>

          {/* Tag Sort Order Toggle (Popularity vs Alphabetical) */}
          <div
            role="group"
            aria-label="מיון תגיות"
            className="inline-flex items-center bg-slate-100 dark:bg-white/5 rounded-lg p-0.5 border border-slate-200/80 dark:border-white/10 shrink-0"
          >
            <button
              type="button"
              onClick={() => handleSortModeChange('popular')}
              aria-pressed={tagSortMode === 'popular'}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                tagSortMode === 'popular'
                  ? 'bg-white dark:bg-[#232327] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="מיין תגיות לפי פופולריות ומספר שימושים"
            >
              <ArrowDownWideNarrow className="w-3 h-3" />
              <span>פופולריות</span>
            </button>
            <button
              type="button"
              onClick={() => handleSortModeChange('alpha')}
              aria-pressed={tagSortMode === 'alpha'}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                tagSortMode === 'alpha'
                  ? 'bg-white dark:bg-[#232327] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="מיין תגיות בסדר אלפביתי (א-ב)"
            >
              <ArrowDownAZ className="w-3 h-3" />
              <span>א-ב</span>
            </button>
          </div>

          {/* Bulk Rename Tag Action */}
          {onOpenBulkTagRename && (
            <button
              type="button"
              onClick={() => onOpenBulkTagRename(activeTags[0])}
              className="min-h-[28px] inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-white dark:bg-[#161618] border border-slate-200/80 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors whitespace-nowrap shrink-0"
              title="שנה שם תגית בכל הפרומפטים בבת אחת"
            >
              <Pencil className="w-3 h-3" />
              <span>שינוי שם תגית</span>
            </button>
          )}

          {activeTags.length > 1 && onChangeTagMatchMode && (
            <div className="inline-flex items-center bg-slate-100 dark:bg-white/5 rounded-lg p-0.5 border border-slate-200/80 dark:border-white/10">
              <button
                type="button"
                onClick={() => onChangeTagMatchMode('AND')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                  tagMatchMode === 'AND'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title="הצג פרומפטים שמכילים את כל התגיות שנבחרו"
              >
                גם וגם
              </button>
              <button
                type="button"
                onClick={() => onChangeTagMatchMode('OR')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors whitespace-nowrap ${
                  tagMatchMode === 'OR'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
                title="הצג פרומפטים שמכילים לפחות אחת מהתגיות"
              >
                או
              </button>
            </div>
          )}

          {displayedTags.map(({ name, count }) => {
            const isSelected = activeTags.includes(name);
            return (
              <div key={name} className="inline-flex items-center group/browser-tag">
                <button
                  type="button"
                  onClick={() => onToggleTag(name)}
                  className={`min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold transition-colors active:scale-95 whitespace-nowrap ${
                    onOpenBulkTagRename ? 'rounded-s-lg' : 'rounded-lg'
                  } ${
                    isSelected
                      ? 'bg-indigo-600 text-white font-bold'
                      : 'bg-slate-100/90 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-white/10'
                  }`}
                  title={isSelected ? `הסר סינון #${name}` : `סנן לפי #${name}`}
                >
                  <span>#{name}</span>
                  <span className={`text-[10px] tabular-nums ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>
                    {count}
                  </span>
                  {isSelected && <X className="w-3 h-3 ms-0.5" />}
                </button>
                {onOpenBulkTagRename && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenBulkTagRename(name);
                    }}
                    className={`min-h-[30px] px-1.5 rounded-e-lg border-y border-e transition-colors flex items-center justify-center ${
                      isSelected
                        ? 'bg-indigo-700 hover:bg-indigo-800 text-white/90 border-indigo-700'
                        : 'bg-slate-100/90 hover:bg-indigo-50 dark:bg-white/5 dark:hover:bg-indigo-950/50 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 border-slate-200/60 dark:border-white/10'
                    }`}
                    title={`שנה שם תגית #${name} בכל הפרומפטים`}
                    aria-label={`שנה שם תגית ${name}`}
                  >
                    <Pencil className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}

          {tagCounts.length > 8 && (
            <button
              type="button"
              onClick={() => setShowAllTags(prev => !prev)}
              className="min-h-[30px] inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors whitespace-nowrap"
            >
              {showAllTags ? (
                <>
                  <ChevronUp className="w-3 h-3" />
                  <span>פחות</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3 h-3" />
                  <span className="tabular-nums">+{hiddenTagCount} עוד</span>
                </>
              )}
            </button>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors tabular-nums whitespace-nowrap"
              title="אפס את כל סינוני הקטגוריות והתגיות"
            >
              <X className="w-3 h-3" />
              <span>נקה ({filteredCount})</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
