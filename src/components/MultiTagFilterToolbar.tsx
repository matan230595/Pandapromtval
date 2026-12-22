import React, { useMemo, useState } from 'react';
import {
  Hash,
  Search,
  X,
  Check,
  ArrowDownWideNarrow,
  ArrowDownAZ,
  Pencil,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Prompt, Category } from '../types';
import { matchesCategoryFilter } from '../utils/searchEngine';

export type TagSortMode = 'popular' | 'alpha';

interface MultiTagFilterToolbarProps {
  prompts: Prompt[];
  categories: Category[];
  selectedCategory: string;
  selectedTags: string[];
  tagMatchMode: 'AND' | 'OR';
  onChangeTagMatchMode: (mode: 'AND' | 'OR') => void;
  onToggleTag: (tag: string) => void;
  onClearTags: () => void;
  onOpenBulkTagRename?: (initialTag?: string) => void;
  filteredCount: number;
}

const TAG_SORT_STORAGE_KEY = 'promptvault_tag_sort_order';

export const MultiTagFilterToolbar: React.FC<MultiTagFilterToolbarProps> = ({
  prompts,
  categories,
  selectedCategory,
  selectedTags,
  tagMatchMode,
  onChangeTagMatchMode,
  onToggleTag,
  onClearTags,
  onOpenBulkTagRename,
  filteredCount,
}) => {
  const [tagSearch, setTagSearch] = useState('');
  const [showAllTags, setShowAllTags] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [tagSortMode, setTagSortMode] = useState<TagSortMode>(() => {
    try {
      const saved = localStorage.getItem(TAG_SORT_STORAGE_KEY);
      if (saved === 'alpha' || saved === 'popular') return saved;
    } catch {
      // ignore
    }
    return 'popular';
  });

  const handleSortModeChange = (mode: TagSortMode) => {
    setTagSortMode(mode);
    try {
      localStorage.setItem(TAG_SORT_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  };

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    const scopedPrompts = prompts.filter((p) => {
      if (p.folder === 'archive' || p.folder === 'community') return false;
      return matchesCategoryFilter(p, selectedCategory, categories);
    });

    scopedPrompts.forEach((p) => {
      (p.tags || []).forEach((rawTag) => {
        const clean = rawTag.trim();
        if (clean) map.set(clean, (map.get(clean) || 0) + 1);
      });
    });

    // Always keep currently selected tags visible even if their count in scope is 0
    selectedTags.forEach((tag) => {
      if (!map.has(tag)) map.set(tag, 0);
    });

    const query = tagSearch.trim().toLowerCase().replace(/^#/, '');

    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count, isSelected: selectedTags.includes(name) }))
      .filter((item) => !query || item.name.toLowerCase().includes(query))
      .sort((a, b) => {
        // Keep selected tags easy to spot at the start when not searching
        if (!query && a.isSelected !== b.isSelected) return a.isSelected ? -1 : 1;
        if (tagSortMode === 'alpha') {
          return a.name.localeCompare(b.name, 'he', { sensitivity: 'base' });
        }
        if (b.count !== a.count) return b.count - a.count;
        return a.name.localeCompare(b.name, 'he', { sensitivity: 'base' });
      });
  }, [prompts, selectedCategory, categories, selectedTags, tagSearch, tagSortMode]);

  if (tagCounts.length === 0 && !tagSearch && selectedTags.length === 0) {
    return null;
  }

  const collapseLimit = 12;
  const displayedTags = showAllTags || tagSearch.trim() ? tagCounts : tagCounts.slice(0, collapseLimit);
  const hiddenCount = Math.max(0, tagCounts.length - displayedTags.length);

  return (
    <section
      aria-label="סרגל סינון מרובה תגיות"
      dir="rtl"
      className="mb-3.5 sm:mb-4 rounded-2xl bg-white dark:bg-[#141417] border border-slate-200/85 dark:border-white/10 p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5"
    >
      {/* Top Toolbar Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Hash className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            סינון לפי תגיות
          </span>
          {selectedTags.length > 0 && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              · {selectedTags.length} נבחרו · {filteredCount} תוצאות
            </span>
          )}
        </div>

        {/* Mobile compact toggle for tag search & AND/OR controls */}
        <div className="flex sm:hidden items-center gap-1.5 shrink-0">
          {selectedTags.length > 0 && (
            <button
              type="button"
              onClick={onClearTags}
              className="min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 active:scale-95 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>נקה</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileControlsOpen((prev) => !prev)}
            aria-expanded={mobileControlsOpen}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border transition-colors active:scale-95 whitespace-nowrap ${
              mobileControlsOpen || tagSearch
                ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60'
                : 'bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>{mobileControlsOpen ? 'הסתר' : 'חיפוש / AND'}</span>
            {mobileControlsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className={`${mobileControlsOpen ? 'flex' : 'hidden'} sm:flex flex-wrap items-center gap-1.5 w-full sm:w-auto pt-1 sm:pt-0`}>
          {/* Quick Tag Filter Search */}
          <div className="relative flex-1 sm:flex-initial min-w-[140px]">
            <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={tagSearch}
              onChange={(e) => setTagSearch(e.target.value)}
              placeholder="חפש תגית..."
              aria-label="חפש תגית לסינון"
              className="min-h-[44px] sm:min-h-[34px] w-full sm:w-44 ps-8 pe-10 sm:pe-7 py-1.5 sm:py-1 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 text-sm sm:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/35"
            />
            {tagSearch && (
              <button
                type="button"
                onClick={() => setTagSearch('')}
                className="absolute end-0 sm:end-1.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 sm:p-1 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-md"
                aria-label="נקה חיפוש תגית"
              >
                <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              </button>
            )}
          </div>

          {/* AND / OR Multi-Tag Match Mode Toggle */}
          <div
            role="group"
            aria-label="אופן שילוב תגיות מרובות"
            className="inline-flex items-center bg-slate-100 dark:bg-white/[0.05] rounded-xl p-0.5 border border-slate-200/80 dark:border-white/10"
          >
            <button
              type="button"
              onClick={() => onChangeTagMatchMode('AND')}
              aria-pressed={tagMatchMode === 'AND'}
              className={`min-h-[40px] sm:min-h-[30px] px-2.5 py-1 sm:py-0.5 rounded-lg text-xs sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
                tagMatchMode === 'AND'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="הצג פרומפטים שמכילים את כל התגיות שנבחרו (AND)"
            >
              כל התגיות (AND)
            </button>
            <button
              type="button"
              onClick={() => onChangeTagMatchMode('OR')}
              aria-pressed={tagMatchMode === 'OR'}
              className={`min-h-[40px] sm:min-h-[30px] px-2.5 py-1 sm:py-0.5 rounded-lg text-xs sm:text-[11px] font-bold transition-colors whitespace-nowrap ${
                tagMatchMode === 'OR'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="הצג פרומפטים שמכילים לפחות אחת מהתגיות שנבחרו (OR)"
            >
              כל אחת (OR)
            </button>
          </div>

          {/* Sort Mode Toggle */}
          <div
            role="group"
            aria-label="מיון תגיות"
            className="hidden sm:inline-flex items-center bg-slate-100 dark:bg-white/[0.05] rounded-xl p-0.5 border border-slate-200/80 dark:border-white/10"
          >
            <button
              type="button"
              onClick={() => handleSortModeChange('popular')}
              aria-pressed={tagSortMode === 'popular'}
              className={`min-h-[30px] inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                tagSortMode === 'popular'
                  ? 'bg-white dark:bg-[#232327] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="מיין לפי פופולריות"
            >
              <ArrowDownWideNarrow className="w-3 h-3" />
              <span>פופולריות</span>
            </button>
            <button
              type="button"
              onClick={() => handleSortModeChange('alpha')}
              aria-pressed={tagSortMode === 'alpha'}
              className={`min-h-[30px] inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                tagSortMode === 'alpha'
                  ? 'bg-white dark:bg-[#232327] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
              title="מיין בסדר אלפביתי"
            >
              <ArrowDownAZ className="w-3 h-3" />
              <span>א-ב</span>
            </button>
          </div>

          {/* Bulk Rename Tag Shortcut */}
          {onOpenBulkTagRename && (
            <button
              type="button"
              onClick={() => onOpenBulkTagRename(selectedTags[0])}
              className="hidden md:inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 transition-colors whitespace-nowrap"
              title="שינוי שם תגית בכל הפרומפטים בבת אחת"
            >
              <Pencil className="w-3 h-3" />
              <span>ערוך תגית</span>
            </button>
          )}

          {/* Clear Selected Tags (desktop) */}
          {selectedTags.length > 0 && (
            <button
              type="button"
              onClick={onClearTags}
              className="hidden sm:inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/65 transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>נקה תגיות</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Multi-Select Tag Strip */}
      {displayedTags.length === 0 ? (
        <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
          לא נמצאו תגיות התואמות ל-&quot;{tagSearch}&quot;.
        </p>
      ) : (
        <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-0.5 no-scrollbar scroll-strip-x touch-pan-x snap-x">
          {displayedTags.map(({ name, count, isSelected }) => (
            <button
              key={name}
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              onClick={() => onToggleTag(name)}
              className={`min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-1 rounded-xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 snap-start border ${
                isSelected
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs font-bold'
                  : 'bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-600/70 hover:text-indigo-700 dark:hover:text-indigo-300'
              }`}
              title={isSelected ? `הסר #${name} מהסינון` : `הוסף #${name} לסינון`}
            >
              <span
                className={`w-3.5 h-3.5 rounded flex items-center justify-center border transition-colors ${
                  isSelected
                    ? 'bg-white/20 border-white/40 text-white'
                    : 'border-slate-300 dark:border-white/20'
                }`}
                aria-hidden="true"
              >
                {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
              <span>#{name}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  isSelected ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          ))}

          {!tagSearch.trim() && tagCounts.length > collapseLimit && (
            <button
              type="button"
              onClick={() => setShowAllTags((prev) => !prev)}
              className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1 px-3 py-1.5 sm:py-1 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors whitespace-nowrap shrink-0 snap-start tabular-nums"
            >
              {showAllTags ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>הצג פחות</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>+{hiddenCount} תגיות נוספות</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
};
