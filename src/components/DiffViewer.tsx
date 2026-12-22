import React, { useState, useMemo } from 'react';
import { diffWordsWithSpace, diffLines, Change } from 'diff';
import { Columns, AlignJustify, Plus, Minus, Code2, Type } from 'lucide-react';

interface Props {
  oldText: string;
  newText: string;
  oldLabel?: string;
  newLabel?: string;
  isCode?: boolean;
  compact?: boolean;
  defaultGranularity?: 'words' | 'lines';
  defaultViewMode?: 'inline' | 'split';
}

interface LineDiffRow {
  type: 'equal' | 'added' | 'removed';
  text: string;
  oldLineNumber: number | null;
  newLineNumber: number | null;
}

function buildLineDiffRows(changes: Change[]): LineDiffRow[] {
  const rows: LineDiffRow[] = [];
  let oldNum = 1;
  let newNum = 1;

  changes.forEach((part) => {
    const rawLines = part.value.split('\n');
    if (rawLines.length > 1 && rawLines[rawLines.length - 1] === '') {
      rawLines.pop();
    }

    rawLines.forEach((line) => {
      if (part.added) {
        rows.push({
          type: 'added',
          text: line,
          oldLineNumber: null,
          newLineNumber: newNum++,
        });
      } else if (part.removed) {
        rows.push({
          type: 'removed',
          text: line,
          oldLineNumber: oldNum++,
          newLineNumber: null,
        });
      } else {
        rows.push({
          type: 'equal',
          text: line,
          oldLineNumber: oldNum++,
          newLineNumber: newNum++,
        });
      }
    });
  });

  return rows;
}

export const DiffViewer: React.FC<Props> = ({
  oldText,
  newText,
  oldLabel = 'גרסה קודמת',
  newLabel = 'גרסה נוכחית',
  isCode = false,
  compact = false,
  defaultGranularity,
  defaultViewMode = 'inline',
}) => {
  const [viewMode, setViewMode] = useState<'inline' | 'split'>(defaultViewMode);
  const [granularity, setGranularity] = useState<'words' | 'lines'>(
    defaultGranularity || (isCode ? 'lines' : 'words')
  );

  const wordDiffs = useMemo(() => {
    return diffWordsWithSpace(oldText || '', newText || '');
  }, [oldText, newText]);

  const lineDiffs = useMemo(() => {
    return diffLines(oldText || '', newText || '');
  }, [oldText, newText]);

  const lineRows = useMemo(() => buildLineDiffRows(lineDiffs), [lineDiffs]);

  const stats = useMemo(() => {
    let addedWords = 0;
    let removedWords = 0;
    wordDiffs.forEach((part) => {
      const wordsCount = part.value.trim().split(/\s+/).filter(Boolean).length;
      if (part.added) addedWords += wordsCount;
      if (part.removed) removedWords += wordsCount;
    });

    let addedLines = 0;
    let removedLines = 0;
    lineRows.forEach((row) => {
      if (row.type === 'added') addedLines += 1;
      if (row.type === 'removed') removedLines += 1;
    });

    const charDelta = (newText?.length || 0) - (oldText?.length || 0);
    const hasChanges = addedWords > 0 || removedWords > 0 || addedLines > 0 || removedLines > 0 || oldText !== newText;
    return { addedWords, removedWords, addedLines, removedLines, charDelta, hasChanges };
  }, [wordDiffs, lineRows, oldText, newText]);

  const bodyMaxHeight = compact ? 'max-h-[260px]' : 'max-h-[500px]';

  return (
    <div className={`flex flex-col ${compact ? 'space-y-2' : 'space-y-3'}`}>
      {/* Diff Controls & Metrics Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#111] rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-2 shadow-sm'
        }`}
      >
        {/* Clean tabular diff counts */}
        <div className="flex items-center gap-2.5 flex-wrap tabular-nums">
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
            <Plus className="w-3 h-3 shrink-0" />
            <span>
              {granularity === 'lines'
                ? `${stats.addedLines} שורות`
                : `${stats.addedWords} מילים`}
            </span>
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
            <Minus className="w-3 h-3 shrink-0" />
            <span>
              {granularity === 'lines'
                ? `${stats.removedLines} שורות`
                : `${stats.removedWords} מילים`}
            </span>
          </span>
          {!compact && (
            <>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                הפרש תווים: {stats.charDelta > 0 ? `+${stats.charDelta}` : stats.charDelta}
              </span>
            </>
          )}
        </div>

        {/* Granularity & View Mode Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center bg-slate-100 dark:bg-white/5 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setGranularity('lines')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                granularity === 'lines'
                  ? 'bg-white dark:bg-white/10 text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="השוואה לפי שורות (אידיאלי לקוד ומבנה)"
            >
              <Code2 className="w-3 h-3" />
              <span>שורות</span>
            </button>
            <button
              type="button"
              onClick={() => setGranularity('words')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                granularity === 'words'
                  ? 'bg-white dark:bg-white/10 text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="השוואה לפי מילים (אידיאלי לטקסט)"
            >
              <Type className="w-3 h-3" />
              <span>מילים</span>
            </button>
          </div>

          <div className="flex items-center bg-slate-100 dark:bg-white/5 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('inline')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'inline'
                  ? 'bg-white dark:bg-white/10 text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <AlignJustify className="w-3 h-3" />
              <span>{compact ? 'משולב' : 'משולב (Inline)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-white/10 text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Columns className="w-3 h-3" />
              <span>{compact ? 'צד לצד' : 'זה לצד זה (Split)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* No Changes Notice */}
      {!stats.hasChanges ? (
        <div className="px-4 py-5 text-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0c0c0c] text-xs text-slate-500 dark:text-slate-400">
          אין הבדלים בתוכן בין {oldLabel} לבין {newLabel}.
        </div>
      ) : viewMode === 'inline' ? (
        granularity === 'lines' ? (
          /* Line-by-line Code/Structured Diff */
          <div
            className={`rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0c0c0c] overflow-auto font-mono ${
              compact ? 'text-[11px]' : 'text-xs'
            } ${bodyMaxHeight}`}
            dir="ltr"
          >
            <div className="min-w-full divide-y divide-slate-200/40 dark:divide-white/[0.04]">
              {lineRows.map((row, idx) => (
                <div
                  key={idx}
                  className={`flex items-start leading-relaxed ${
                    row.type === 'added'
                      ? 'bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200'
                      : row.type === 'removed'
                        ? 'bg-rose-500/12 dark:bg-rose-500/15 text-rose-900 dark:text-rose-200'
                        : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="w-8 shrink-0 select-none text-right pe-2 py-0.5 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums border-e border-slate-200/70 dark:border-white/10">
                    {row.oldLineNumber ?? ''}
                  </span>
                  <span className="w-8 shrink-0 select-none text-right pe-2 py-0.5 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums border-e border-slate-200/70 dark:border-white/10">
                    {row.newLineNumber ?? ''}
                  </span>
                  <span
                    className={`w-5 shrink-0 select-none text-center py-0.5 font-bold ${
                      row.type === 'added'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : row.type === 'removed'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' '}
                  </span>
                  <span
                    className={`flex-1 px-2 py-0.5 whitespace-pre-wrap break-words ${
                      row.type === 'removed' ? 'line-through opacity-85' : ''
                    }`}
                    dir="auto"
                  >
                    {row.text || ' '}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Inline Word Diff */
          <div
            className={`${compact ? 'p-3 text-xs' : 'p-4 text-sm'} bg-slate-50 dark:bg-[#0c0c0c] border border-slate-200 dark:border-white/10 rounded-xl font-mono leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-300 break-words overflow-auto ${bodyMaxHeight}`}
            dir="auto"
          >
            {wordDiffs.map((part, index) => {
              if (part.added) {
                return (
                  <span
                    key={index}
                    className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold rounded px-0.5 border border-emerald-300/70 dark:border-emerald-800/40"
                  >
                    {part.value}
                  </span>
                );
              }
              if (part.removed) {
                return (
                  <span
                    key={index}
                    className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 line-through rounded px-0.5 border border-rose-300/70 dark:border-rose-800/40 opacity-80"
                  >
                    {part.value}
                  </span>
                );
              }
              return <span key={index}>{part.value}</span>;
            })}
          </div>
        )
      ) : (
        /* Split Side-by-Side Diff with Highlighted Deletions & Additions */
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-2.5 overflow-y-auto ${bodyMaxHeight}`}>
          {/* Old Text Pane */}
          <div className="flex flex-col rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-50 dark:bg-[#0c0c0c]">
            <div className="px-3 py-1.5 bg-rose-50/90 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 text-[11px] font-bold border-b border-rose-200/80 dark:border-rose-900/30 truncate">
              {oldLabel}
            </div>
            <div
              className={`${compact ? 'p-2.5 text-[11px]' : 'p-3.5 text-xs'} font-mono leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-slate-300 overflow-x-auto flex-1`}
              dir="auto"
            >
              {granularity === 'lines'
                ? lineRows
                    .filter((r) => r.type !== 'added')
                    .map((row, i) => (
                      <div
                        key={i}
                        className={`flex items-start gap-2 px-1.5 py-0.5 rounded ${
                          row.type === 'removed'
                            ? 'bg-rose-500/15 text-rose-900 dark:text-rose-200 line-through'
                            : ''
                        }`}
                      >
                        <span className="w-6 shrink-0 text-[10px] text-slate-400 tabular-nums select-none text-end">
                          {row.oldLineNumber}
                        </span>
                        <span className="flex-1 break-words">{row.text || ' '}</span>
                      </div>
                    ))
                : wordDiffs
                    .filter((p) => !p.added)
                    .map((part, i) =>
                      part.removed ? (
                        <span
                          key={i}
                          className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 line-through rounded px-0.5"
                        >
                          {part.value}
                        </span>
                      ) : (
                        <span key={i}>{part.value}</span>
                      )
                    )}
            </div>
          </div>

          {/* New Text Pane */}
          <div className="flex flex-col rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-50 dark:bg-[#0c0c0c]">
            <div className="px-3 py-1.5 bg-emerald-50/90 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold border-b border-emerald-200/80 dark:border-emerald-900/30 truncate">
              {newLabel}
            </div>
            <div
              className={`${compact ? 'p-2.5 text-[11px]' : 'p-3.5 text-xs'} font-mono leading-relaxed whitespace-pre-wrap text-slate-700 dark:text-slate-300 overflow-x-auto flex-1`}
              dir="auto"
            >
              {granularity === 'lines'
                ? lineRows
                    .filter((r) => r.type !== 'removed')
                    .map((row, i) => (
                      <div
                        key={i}
                        className={`flex items-start gap-2 px-1.5 py-0.5 rounded ${
                          row.type === 'added'
                            ? 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 font-semibold'
                            : ''
                        }`}
                      >
                        <span className="w-6 shrink-0 text-[10px] text-slate-400 tabular-nums select-none text-end">
                          {row.newLineNumber}
                        </span>
                        <span className="flex-1 break-words">{row.text || ' '}</span>
                      </div>
                    ))
                : wordDiffs
                    .filter((p) => !p.removed)
                    .map((part, i) =>
                      part.added ? (
                        <span
                          key={i}
                          className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold rounded px-0.5"
                        >
                          {part.value}
                        </span>
                      ) : (
                        <span key={i}>{part.value}</span>
                      )
                    )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
