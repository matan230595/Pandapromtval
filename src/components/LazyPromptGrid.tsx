import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { LayoutGroup } from 'motion/react';
import { Prompt, Category, Folder } from '../types';
import { PromptCard } from './PromptCard';
import { ChevronDown } from 'lucide-react';
import { SearchMatchField } from '../utils/searchEngine';

interface LazyPromptGridProps {
  prompts: Prompt[];
  gridClassName: string;
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>;
  selectedPromptId: string | null;
  dragOverPromptId: string | null;
  draggingPromptId: string | null;
  copiedCardId: string | null;
  categories: Category[];
  folders: Folder[];
  allTags: string[];
  onSelectPrompt: (id: string) => void;
  onOpenFocusMode: (id: string) => void;
  onOpenShareModal?: (prompt: Prompt) => void;
  onPublishToCommunity?: (prompt: Prompt) => void;
  onOpenVersionDiff?: (prompt: Prompt) => void;
  onDuplicate?: (prompt: Prompt) => void;
  onSave: (prompt: Prompt) => void;
  onCopy: (text: string, id: string) => void;
  onQuickTest: (prompt: Prompt) => void;
  onSummarize: (id: string, content: string, title: string, e: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onSetReminder: (prompt: Prompt) => void;
  onCategoryFilter: (catId: string) => void;
  onTagFilter: (tag: string) => void;
  onTagColorPicker: (tag: string) => void;
  onDragOverHandler?: (e: React.DragEvent, id: string) => void;
  onDropHandler?: (e: React.DragEvent, id: string) => void;
  onSetDraggingId?: (id: string | null) => void;
  onShowToast?: (msg: string, type: 'success' | 'info' | 'error') => void;
  searchQuery?: string;
  searchScoreMap?: Map<string, { score: number; matchedIn: SearchMatchField[] }>;
  t: (key: string) => string;
}

const MemoPromptCard = React.memo(PromptCard);

const ROW_GAP_PX = 16;
const OVERSCAN_ROWS = 2;

const getInitialBatchSize = () =>
  typeof window !== 'undefined' && window.innerWidth < 768 ? 16 : 28;

const getBatchIncrement = () =>
  typeof window !== 'undefined' && window.innerWidth < 768 ? 16 : 24;

function resolveColumnCount(gridClassName: string, containerWidth: number): number {
  const isMultiColumn =
    gridClassName.includes('sm:grid-cols-2') ||
    gridClassName.includes('lg:grid-cols-3') ||
    gridClassName.includes('xl:grid-cols-4');

  if (!isMultiColumn) return 1;

  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : containerWidth;
  if (gridClassName.includes('xl:grid-cols-4') && viewportWidth >= 1280 && containerWidth >= 960) {
    return 4;
  }
  if (gridClassName.includes('lg:grid-cols-3') && viewportWidth >= 1024 && containerWidth >= 700) {
    return 3;
  }
  if (gridClassName.includes('sm:grid-cols-2') && viewportWidth >= 640 && containerWidth >= 460) {
    return 2;
  }
  return 1;
}

function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  let parent = el?.parentElement || null;
  while (parent) {
    const style = window.getComputedStyle(parent);
    if (/(auto|scroll|overlay)/.test(style.overflowY)) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

interface MeasuredRowProps {
  rowIndex: number;
  className: string;
  onHeightChange: (rowIndex: number, height: number) => void;
  children: React.ReactNode;
}

const MeasuredVirtualRow: React.FC<MeasuredRowProps> = React.memo(
  ({ rowIndex, className, onHeightChange, children }) => {
    const rowRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      const node = rowRef.current;
      if (!node) return;

      const report = () => {
        const nextHeight = Math.ceil(node.getBoundingClientRect().height);
        if (nextHeight > 0) {
          onHeightChange(rowIndex, nextHeight);
        }
      };

      report();

      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(report);
      observer.observe(node);
      return () => observer.disconnect();
    }, [rowIndex, onHeightChange]);

    return (
      <div
        ref={rowRef}
        className={`relative hover:z-20 focus-within:z-20 ${className}`}
        data-virtual-row={rowIndex}
      >
        {children}
      </div>
    );
  }
);

export const LazyPromptGrid: React.FC<LazyPromptGridProps> = ({
  prompts,
  gridClassName,
  scrollContainerRef,
  selectedPromptId,
  dragOverPromptId,
  draggingPromptId,
  copiedCardId,
  categories,
  folders,
  allTags,
  onSelectPrompt,
  onOpenFocusMode,
  onOpenShareModal,
  onPublishToCommunity,
  onOpenVersionDiff,
  onDuplicate,
  onSave,
  onCopy,
  onQuickTest,
  onSummarize,
  onToggleFavorite,
  onSetReminder,
  onCategoryFilter,
  onTagFilter,
  onTagColorPicker,
  onDragOverHandler,
  onDropHandler,
  onSetDraggingId,
  onShowToast,
  searchQuery = '',
  searchScoreMap,
  t,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Progressive Lazy Loading state
  const [loadedCount, setLoadedCount] = useState<number>(getInitialBatchSize);

  // Layout & Scroll viewport state for Virtual Scrolling
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1024
  );
  const [viewportMetrics, setViewportMetrics] = useState<{ scrollTop: number; viewportHeight: number }>({
    scrollTop: 0,
    viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  // Dynamic row height cache to support variable card heights cleanly without overlap
  const rowHeightsRef = useRef<Map<number, number>>(new Map());
  const [heightMeasureVersion, setHeightMeasureVersion] = useState(0);

  const columns = useMemo(
    () => resolveColumnCount(gridClassName, containerWidth),
    [gridClassName, containerWidth]
  );

  // Reset lazy window & cached row heights when dataset or column layout changes
  const filterSignature = `${prompts.length}:${prompts[0]?.id || ''}:${prompts[prompts.length - 1]?.id || ''}`;
  useEffect(() => {
    rowHeightsRef.current.clear();
    setHeightMeasureVersion((v) => v + 1);
    setLoadedCount((prev) => {
      const base = getInitialBatchSize();
      if (prompts.length <= base) return prompts.length;
      return Math.max(base, Math.min(prev, prompts.length));
    });
  }, [filterSignature, prompts.length, columns]);

  // Measure container width via ResizeObserver
  useEffect(() => {
    const node = wrapperRef.current;
    if (!node) return;
    const updateWidth = () => {
      const next = Math.round(node.getBoundingClientRect().width);
      if (next > 0) {
        setContainerWidth((prev) => (Math.abs(prev - next) > 8 ? next : prev));
      }
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateWidth);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const hasMoreToLazyLoad = loadedCount < prompts.length;

  const loadNextBatch = useCallback(() => {
    setLoadedCount((prev) => {
      if (prev >= prompts.length) return prev;
      return Math.min(prompts.length, prev + getBatchIncrement());
    });
  }, [prompts.length]);

  // Track scroll container position with requestAnimationFrame throttling
  useEffect(() => {
    const wrapperNode = wrapperRef.current;
    if (!wrapperNode) return;

    const scrollEl = scrollContainerRef?.current || findScrollParent(wrapperNode);
    let rafId = 0;

    const computeScrollMetrics = () => {
      rafId = 0;
      const wrapperRect = wrapperNode.getBoundingClientRect();

      if (scrollEl) {
        const scrollRect = scrollEl.getBoundingClientRect();
        const relativeScrollTop = Math.max(0, scrollRect.top - wrapperRect.top);
        const viewportHeight = Math.max(320, scrollEl.clientHeight || window.innerHeight);

        setViewportMetrics((prev) =>
          Math.abs(prev.scrollTop - relativeScrollTop) > 12 ||
          Math.abs(prev.viewportHeight - viewportHeight) > 20
            ? { scrollTop: relativeScrollTop, viewportHeight }
            : prev
        );

        // Proactive lazy load when scrolling near the bottom of the scroll container
        const remainingScrollPx = scrollEl.scrollHeight - (scrollEl.scrollTop + scrollEl.clientHeight);
        if (remainingScrollPx < 420) {
          loadNextBatch();
        }
      } else {
        const relativeScrollTop = Math.max(0, -wrapperRect.top);
        const viewportHeight = Math.max(320, window.innerHeight);
        setViewportMetrics((prev) =>
          Math.abs(prev.scrollTop - relativeScrollTop) > 12 ||
          Math.abs(prev.viewportHeight - viewportHeight) > 20
            ? { scrollTop: relativeScrollTop, viewportHeight }
            : prev
        );
      }
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(computeScrollMetrics);
      }
    };

    computeScrollMetrics();
    const target: EventTarget = scrollEl || window;
    target.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      target.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [scrollContainerRef, loadNextBatch, prompts.length]);

  // IntersectionObserver sentinel for lazy loading next batch
  useEffect(() => {
    if (!hasMoreToLazyLoad) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const scrollEl = scrollContainerRef?.current || findScrollParent(wrapperRef.current);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadNextBatch();
        }
      },
      {
        root: scrollEl || null,
        rootMargin: '320px 0px',
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMoreToLazyLoad, loadNextBatch, scrollContainerRef]);

  const loadedPrompts = useMemo(
    () => prompts.slice(0, loadedCount),
    [prompts, loadedCount]
  );

  // Group loaded prompts into responsive grid rows
  const rows = useMemo(() => {
    const result: { rowIndex: number; startIdx: number; items: Prompt[] }[] = [];
    for (let i = 0; i < loadedPrompts.length; i += columns) {
      result.push({
        rowIndex: Math.floor(i / columns),
        startIdx: i,
        items: loadedPrompts.slice(i, i + columns),
      });
    }
    return result;
  }, [loadedPrompts, columns]);

  const handleRowHeightChange = useCallback((rowIndex: number, height: number) => {
    const prev = rowHeightsRef.current.get(rowIndex);
    if (prev === undefined || Math.abs(prev - height) > 2) {
      rowHeightsRef.current.set(rowIndex, height);
      setHeightMeasureVersion((v) => v + 1);
    }
  }, []);

  const estimatedRowHeight = columns === 1 ? 248 : 236;
  const shouldVirtualize = rows.length > 6;

  // Compute virtual window range and top/bottom spacers
  const virtualWindow = useMemo(() => {
    if (!shouldVirtualize) {
      return {
        startRow: 0,
        endRow: Math.max(0, rows.length - 1),
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
      };
    }

    const totalRows = rows.length;
    const offsets = new Array<number>(totalRows + 1);
    offsets[0] = 0;
    for (let r = 0; r < totalRows; r++) {
      const h = rowHeightsRef.current.get(r) ?? estimatedRowHeight;
      offsets[r + 1] = offsets[r] + h + (r < totalRows - 1 ? ROW_GAP_PX : 0);
    }

    const totalHeight = offsets[totalRows];
    const viewTop = viewportMetrics.scrollTop;
    const viewBottom = viewTop + viewportMetrics.viewportHeight;

    // Binary search for first visible row
    let lo = 0;
    let hi = totalRows - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (offsets[mid + 1] < viewTop) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    const startRow = Math.max(0, lo - OVERSCAN_ROWS);

    // Advance to last visible row
    let endRow = startRow;
    while (endRow < totalRows - 1 && offsets[endRow] < viewBottom) {
      endRow++;
    }
    endRow = Math.min(totalRows - 1, endRow + OVERSCAN_ROWS);

    const topSpacerHeight = offsets[startRow];
    const bottomSpacerHeight = Math.max(0, totalHeight - offsets[endRow + 1]);

    return { startRow, endRow, topSpacerHeight, bottomSpacerHeight };
  }, [shouldVirtualize, rows.length, estimatedRowHeight, viewportMetrics, heightMeasureVersion]);

  const visibleRows = useMemo(
    () => rows.slice(virtualWindow.startRow, virtualWindow.endRow + 1),
    [rows, virtualWindow.startRow, virtualWindow.endRow]
  );

  const rowGridClassName = useMemo(() => {
    if (columns === 4) return 'grid gap-3.5 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
    if (columns === 3) return 'grid gap-3.5 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    if (columns === 2) return 'grid gap-3.5 sm:gap-4 grid-cols-1 sm:grid-cols-2';
    return 'grid gap-3.5 sm:gap-4 grid-cols-1';
  }, [columns]);

  const remainingCount = Math.max(0, prompts.length - loadedCount);
  const mountedCardsCount = visibleRows.reduce((acc, row) => acc + row.items.length, 0);

  return (
    <div ref={wrapperRef} className="space-y-4">
      <LayoutGroup id="prompt-library-cards">
        <div className="flex flex-col" role="list" aria-label="רשימת פרומפטים">
          {/* Top Virtual Spacer */}
          {virtualWindow.topSpacerHeight > 0 && (
            <div
              style={{ height: `${virtualWindow.topSpacerHeight}px` }}
              aria-hidden="true"
              className="w-full shrink-0 pointer-events-none"
            />
          )}

          {/* Rendered Virtual Rows */}
          <div className="flex flex-col gap-3.5 sm:gap-4">
            {visibleRows.map((row) => (
              <MeasuredVirtualRow
                key={row.rowIndex}
                rowIndex={row.rowIndex}
                className={rowGridClassName}
                onHeightChange={handleRowHeightChange}
              >
                {row.items.map((p, colOffset) => (
                  <div
                    key={p.id}
                    role="listitem"
                    className="min-w-0 relative hover:z-20 focus-within:z-20"
                  >
                    <MemoPromptCard
                      prompt={p}
                      idx={row.startIdx + colOffset}
                      isSelected={selectedPromptId === p.id}
                      isDragOver={dragOverPromptId === p.id}
                      isDragging={draggingPromptId === p.id}
                      isCopied={copiedCardId === p.id}
                      categories={categories}
                      folders={folders}
                      onSelect={() => onSelectPrompt(p.id)}
                      onOpenFocusMode={() => onOpenFocusMode(p.id)}
                      onOpenShareModal={onOpenShareModal}
                      onPublishToCommunity={onPublishToCommunity}
                      onOpenVersionDiff={onOpenVersionDiff}
                      onDuplicate={onDuplicate}
                      onSave={onSave}
                      onCopy={onCopy}
                      onQuickTest={onQuickTest}
                      onSummarize={onSummarize}
                      onToggleFavorite={onToggleFavorite}
                      onSetReminder={onSetReminder}
                      onCategoryFilter={onCategoryFilter}
                      onTagFilter={onTagFilter}
                      onTagColorPicker={onTagColorPicker}
                      onDragOverHandler={onDragOverHandler}
                      onDropHandler={onDropHandler}
                      onSetDraggingId={onSetDraggingId}
                      onShowToast={onShowToast}
                      allTags={allTags}
                      searchQuery={searchQuery}
                      matchedIn={searchScoreMap?.get(p.id)?.matchedIn}
                      t={t}
                    />
                  </div>
                ))}
              </MeasuredVirtualRow>
            ))}
          </div>

          {/* Bottom Virtual Spacer */}
          {virtualWindow.bottomSpacerHeight > 0 && (
            <div
              style={{ height: `${virtualWindow.bottomSpacerHeight}px` }}
              aria-hidden="true"
              className="w-full shrink-0 pointer-events-none"
            />
          )}
        </div>
      </LayoutGroup>

      {/* IntersectionObserver Lazy Loading Sentinel & Manual Load More */}
      {hasMoreToLazyLoad && (
        <div
          ref={sentinelRef}
          className="pt-2 pb-4 flex flex-col items-center justify-center gap-2.5"
        >
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 opacity-60 pointer-events-none" aria-hidden="true">
            <div className="h-24 rounded-2xl bg-slate-200/70 dark:bg-white/[0.04] animate-pulse" />
            <div className="hidden sm:block h-24 rounded-2xl bg-slate-200/70 dark:bg-white/[0.04] animate-pulse" />
            <div className="hidden lg:block h-24 rounded-2xl bg-slate-200/70 dark:bg-white/[0.04] animate-pulse" />
          </div>
          <button
            type="button"
            onClick={loadNextBatch}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] sm:min-h-[40px] rounded-xl bg-white dark:bg-[#161618] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors tabular-nums whitespace-nowrap"
          >
            <ChevronDown className="w-4 h-4 text-indigo-500" />
            <span>טען עוד ({remainingCount} נותרו)</span>
          </button>
        </div>
      )}

      {/* Clean unboxed summary footer */}
      {prompts.length > getInitialBatchSize() && (
        <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 tabular-nums pb-2">
          מציג {loadedPrompts.length} מתוך {prompts.length} פרומפטים
          {shouldVirtualize && (
            <>
              <span aria-hidden="true"> · </span>
              <span>גלילה וירטואלית ({mountedCardsCount} פעילים במסך)</span>
            </>
          )}
        </p>
      )}
    </div>
  );
};
