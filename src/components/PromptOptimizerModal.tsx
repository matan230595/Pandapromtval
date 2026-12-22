import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { diffWords } from 'diff';
import { CoachEvaluationResult, CoachGoal } from '../types';
import {
  Sparkles,
  X,
  Check,
  Copy,
  RefreshCw,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Columns2,
  FileDiff,
  PencilLine,
  FolderPlus,
} from 'lucide-react';

interface PromptOptimizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  originalPrompt: string;
  promptTitle?: string;
  platform?: string;
  language?: 'he' | 'en';
  onApply: (optimizedPrompt: string, suggestedVariables?: string[]) => void;
  onSaveAsNew?: (title: string, content: string, suggestedVariables?: string[]) => void;
}

const GOAL_OPTIONS: Array<{ id: CoachGoal; label: string; description: string }> = [
  { id: 'production', label: 'פרודקשן מלא', description: 'תפקיד, מבנה, גבולות ומשתנים' },
  { id: 'clarity', label: 'חדות ודיוק', description: 'הסרת עמימות והנחיות מדידות' },
  { id: 'structured', label: 'פלט מובנה', description: 'JSON, טבלאות או כותרות קשיחות' },
  { id: 'concise', label: 'קיצור וחיסכון', description: 'צמצום טוקנים ללא אובדן איכות' },
  { id: 'creative', label: 'יצירתיות וטון', description: 'קול ייחודי, סגנון והעמקה' },
];

export const PromptOptimizerModal: React.FC<PromptOptimizerModalProps> = ({
  isOpen,
  onClose,
  originalPrompt,
  promptTitle = '',
  platform = 'general',
  language = 'he',
  onApply,
  onSaveAsNew,
}) => {
  const [goal, setGoal] = useState<CoachGoal>('production');
  const [viewTab, setViewTab] = useState<'diff' | 'side' | 'edit'>('diff');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CoachEvaluationResult | null>(null);
  const [editableRewrite, setEditableRewrite] = useState('');
  const [copied, setCopied] = useState(false);

  const runCoachAnalysis = useCallback(
    async (selectedGoal: CoachGoal) => {
      if (!originalPrompt.trim()) {
        setError('אין תוכן פרומפט לניתוח.');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const res = await fetch('/api/gemini/coach', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: promptTitle,
            content: originalPrompt,
            platform,
            goal: selectedGoal,
            language,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `שגיאת שרת (${res.status})`);
        }

        setResult(data as CoachEvaluationResult);
        setEditableRewrite(data.rewrittenPrompt || '');
      } catch (err: any) {
        setError(err?.message || 'שגיאה בהפעלת מאמן הפרומפטים מול Gemini');
      } finally {
        setIsLoading(false);
      }
    },
    [originalPrompt, promptTitle, platform, language]
  );

  useEffect(() => {
    if (isOpen && originalPrompt.trim()) {
      setResult(null);
      setEditableRewrite('');
      setViewTab('diff');
      runCoachAnalysis(goal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, originalPrompt]);

  const handleSelectGoal = (nextGoal: CoachGoal) => {
    setGoal(nextGoal);
    if (!isLoading) {
      runCoachAnalysis(nextGoal);
    }
  };

  const wordDiffParts = useMemo(() => {
    if (!editableRewrite) return [];
    return diffWords(originalPrompt, editableRewrite);
  }, [originalPrompt, editableRewrite]);

  const handleCopy = async () => {
    if (!editableRewrite) return;
    try {
      await navigator.clipboard.writeText(editableRewrite);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (!isOpen) return null;

  const scoreDelta = result
    ? Math.max(0, result.estimatedImprovedScore - result.overallScore)
    : 0;

  return (
    <div
      className="fixed inset-0 z-[180] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      dir="rtl"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-5xl max-h-[92dvh] bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <header className="shrink-0 px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                מאמן פרומפטים AI — אבחון רובריקה ושכתוב
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {promptTitle ? `עבור: ${promptTitle}` : 'ניתוח איכות בזמן אמת והשוואת הבדלים מילה-במילה'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="סגור מאמן פרומפטים"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Focus Goal Selector Strip */}
        <div className="shrink-0 px-4 sm:px-6 py-3 bg-slate-50 dark:bg-black/25 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 ml-1">
            מיקוד שיפור:
          </span>
          {GOAL_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={isLoading}
              onClick={() => handleSelectGoal(opt.id)}
              title={opt.description}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 border ${
                goal === opt.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:border-indigo-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            disabled={isLoading}
            onClick={() => runCoachAnalysis(goal)}
            className="mr-auto min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            נתח מחדש
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {isLoading && (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <RefreshCw className="w-6 h-6 animate-spin" />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Gemini מעריך את הפרומפט מול 6 קריטריוני רובריקה וכותב גרסה משופרת...
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                בדיקת תפקיד, בהירות, ספציפיות, פורמט פלט, מגבלות והיגיינת משתנים
              </p>
            </div>
          )}

          {!isLoading && error && (
            <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-rose-800 dark:text-rose-200">
                    לא הצלחנו להשלים את הניתוח
                  </h3>
                  <p className="text-xs text-rose-700 dark:text-rose-300 mt-1">{error}</p>
                </div>
              </div>
              <button
                onClick={() => runCoachAnalysis(goal)}
                className="min-h-[42px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap shrink-0"
              >
                נסה שוב
              </button>
            </div>
          )}

          {!isLoading && !error && result && (
            <>
              {/* Score Overview & Executive Summary */}
              <section className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                <div className="md:col-span-4 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      ציון איכות נוכחי
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                      {result.overallScore}
                      <span className="text-xs font-semibold text-slate-400">/100</span>
                    </div>
                  </div>
                  <ArrowLeft className="w-5 h-5 text-slate-400 shrink-0" />
                  <div className="text-left">
                    <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      אחרי שכתוב
                    </div>
                    <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
                      {result.estimatedImprovedScore}
                      <span className="text-xs font-semibold opacity-70">/100</span>
                    </div>
                    {scoreDelta > 0 && (
                      <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        +{scoreDelta} נקודות
                      </div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-8 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 rounded-2xl p-4 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      סיכום אבחון
                    </div>
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed mt-1">
                      {result.summary}
                    </p>
                  </div>
                  {result.changesSummary.length > 0 && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/70 dark:border-white/10">
                      {result.changesSummary.map((change, idx) => (
                        <span key={idx} className="flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{change}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* 6-Criterion Quality Rubric */}
              {result.rubric.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    פירוט רובריקת איכות (6 מדדים)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {result.rubric.map((item, idx) => {
                      const statusMeta =
                        item.status === 'strong'
                          ? {
                              label: 'חזק',
                              textCls: 'text-emerald-700 dark:text-emerald-400',
                              barCls: 'bg-emerald-500',
                              Icon: CheckCircle2,
                            }
                          : item.status === 'needs_work'
                            ? {
                                label: 'לשיפור',
                                textCls: 'text-amber-700 dark:text-amber-400',
                                barCls: 'bg-amber-500',
                                Icon: AlertTriangle,
                              }
                            : {
                                label: 'חסר',
                                textCls: 'text-rose-700 dark:text-rose-400',
                                barCls: 'bg-rose-500',
                                Icon: AlertCircle,
                              };
                      const StatusIcon = statusMeta.Icon;

                      return (
                        <div
                          key={`${item.criterion}-${idx}`}
                          className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {item.label}
                            </span>
                            <span
                              className={`text-[11px] font-bold flex items-center gap-1 tabular-nums ${statusMeta.textCls}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                              {statusMeta.label} · {item.score}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${statusMeta.barCls}`}
                              style={{ width: `${Math.min(100, Math.max(4, item.score))}%` }}
                            />
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {item.finding}
                          </p>
                          <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                            תיקון: {item.fix}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Diff & Rewrite Studio */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setViewTab('diff')}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        viewTab === 'diff'
                          ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <FileDiff className="w-3.5 h-3.5" />
                      הבדלים מסומנים (Diff)
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewTab('side')}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        viewTab === 'side'
                          ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" />
                      לפני / אחרי
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewTab('edit')}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        viewTab === 'edit'
                          ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <PencilLine className="w-3.5 h-3.5" />
                      עריכת השכתוב
                    </button>
                  </div>

                  {result.suggestedVariables.length > 0 && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold">משתנים מוצעים:</span>
                      {result.suggestedVariables.map((v) => (
                        <code
                          key={v}
                          className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400"
                        >
                          {`{{${v.replace(/^\{\{|\}\}$/g, '')}}}`}
                        </code>
                      ))}
                    </div>
                  )}
                </div>

                {viewTab === 'diff' && (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 text-sm leading-relaxed whitespace-pre-wrap font-sans max-h-80 overflow-y-auto">
                    {wordDiffParts.map((part, idx) => {
                      if (part.added) {
                        return (
                          <ins
                            key={idx}
                            className="no-underline bg-emerald-100 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-200 px-0.5 rounded"
                          >
                            {part.value}
                          </ins>
                        );
                      }
                      if (part.removed) {
                        return (
                          <del
                            key={idx}
                            className="bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 line-through px-0.5 rounded opacity-80"
                          >
                            {part.value}
                          </del>
                        );
                      }
                      return <span key={idx}>{part.value}</span>;
                    })}
                  </div>
                )}

                {viewTab === 'side' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-slate-200 dark:border-white/10 rounded-2xl p-4 bg-slate-50/70 dark:bg-black/25 space-y-2">
                      <div className="text-xs font-bold text-slate-500">מקור (לפני)</div>
                      <div className="text-sm leading-relaxed whitespace-pre-wrap text-slate-600 dark:text-slate-300 max-h-72 overflow-y-auto">
                        {originalPrompt}
                      </div>
                    </div>
                    <div className="border border-emerald-500/40 rounded-2xl p-4 bg-emerald-50/30 dark:bg-emerald-500/[0.06] space-y-2">
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        משופר (אחרי)
                      </div>
                      <div className="text-sm leading-relaxed whitespace-pre-wrap text-slate-900 dark:text-slate-100 max-h-72 overflow-y-auto">
                        {editableRewrite}
                      </div>
                    </div>
                  </div>
                )}

                {viewTab === 'edit' && (
                  <textarea
                    value={editableRewrite}
                    onChange={(e) => setEditableRewrite(e.target.value)}
                    rows={10}
                    className="w-full rounded-2xl bg-slate-50 dark:bg-black/35 border border-slate-200 dark:border-white/10 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y"
                  />
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <footer className="shrink-0 px-4 sm:px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-black/30 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!editableRewrite || isLoading}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            {copied ? 'הועתק ללוח' : 'העתק גרסה משופרת'}
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {onSaveAsNew && (
              <button
                type="button"
                disabled={!editableRewrite || isLoading}
                onClick={() => {
                  onSaveAsNew(
                    promptTitle ? `${promptTitle} (משופר)` : 'פרומפט משופר ממאמן AI',
                    editableRewrite,
                    result?.suggestedVariables
                  );
                  onClose();
                }}
                className="min-h-[44px] px-4 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-4 h-4" />
                שמור כפרומפט חדש
              </button>
            )}

            <button
              type="button"
              disabled={!editableRewrite || isLoading}
              onClick={() => {
                onApply(editableRewrite, result?.suggestedVariables);
                onClose();
              }}
              className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2 shadow-sm disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Check className="w-4 h-4" />
              החל שיפור על הפרומפט
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
