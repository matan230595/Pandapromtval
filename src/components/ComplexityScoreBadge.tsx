import React, { useMemo, useState } from 'react';
import { Gauge, Info, CheckCircle2, X, Sparkles, Sliders, Loader2 } from 'lucide-react';
import { calculatePromptComplexity, ComplexityBreakdown } from '../utils/complexityScore';
import { apiFetch } from '../utils/api';

interface Props {
  content: string;
  title?: string;
  variables?: string[];
  variant?: 'compact' | 'badge' | 'full';
  className?: string;
}

const ComplexityGaugeRing: React.FC<{ score: number; stroke: string; size?: number }> = ({
  score,
  stroke,
  size = 18,
}) => {
  const strokeWidth = 2.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0.08, Math.min(1, score / 10));
  const dashOffset = circumference * (1 - pct);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="shrink-0 -rotate-90"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="opacity-20"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
      />
    </svg>
  );
};

export const ComplexityScoreBadge: React.FC<Props> = ({
  content,
  title,
  variables,
  variant = 'badge',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [aiAudit, setAiAudit] = useState<string | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);

  const data: ComplexityBreakdown = useMemo(() => {
    const base = calculatePromptComplexity(content, title);
    const explicitCount = Array.isArray(variables) ? variables.length : 0;
    const effectiveVarCount = Math.max(base.metrics.variablesCount, explicitCount);
    if (effectiveVarCount === base.metrics.variablesCount) return base;
    const boostedVarScore = Math.min(10, Math.max(base.metrics.variablesScore, effectiveVarCount * 3));
    const boostedTotal = Math.min(
      10,
      Math.max(
        1,
        Math.round(
          (boostedVarScore * 0.3 + base.metrics.contextScore * 0.35 + base.metrics.structureScore * 0.35) * 10
        ) / 10
      )
    );
    return {
      ...base,
      score: boostedTotal,
      metrics: {
        ...base.metrics,
        variablesCount: effectiveVarCount,
        variablesScore: boostedVarScore,
      },
      features: {
        ...base.features,
        hasVariables: effectiveVarCount > 0,
      },
    };
  }, [content, title, variables]);

  const handleRunAiAudit = async () => {
    if (!content || content.trim().length < 10) return;
    setIsAuditing(true);
    try {
      const apiKey = localStorage.getItem('promptvault_gemini_key') || '';
      const res = await apiFetch('/api/gemini/analyze-prompt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
        },
        body: JSON.stringify({ content }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'שגיאה בניתוח AI');
      const highlights = [
        result.clarity?.suggestion,
        result.specificity?.suggestion,
        result.tone?.suggestion,
      ].filter(Boolean);
      setAiAudit(
        highlights.length > 0
          ? highlights.join(' · ')
          : 'הפרומפט מובנה היטב ומאוזן מבחינת משתנים, מילות הקשר ומבנה.'
      );
    } catch {
      setAiAudit('הניתוח המהיר זמין למעלה; חבר מפתח Gemini API לניתוח AI מורחב.');
    } finally {
      setIsAuditing(false);
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(true);
          }}
          className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold cursor-pointer hover:opacity-85 transition-opacity tabular-nums ${data.color.text} ${className}`}
          title={`ציון מורכבות: ${data.score}/10 (${data.label}) · ${data.metrics.variablesCount} משתנים · ${data.metrics.contextWordsCount} מילות הקשר · ${data.metrics.sectionsCount} מקטעים`}
          aria-label={`ציון מורכבות ${data.score} מתוך 10`}
        >
          <ComplexityGaugeRing score={data.score} stroke={data.color.stroke} size={16} />
          <span>{data.score}/10</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(true);
          }}
          className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-xl text-xs font-bold border transition-all hover:scale-[1.02] shadow-2xs cursor-pointer tabular-nums ${data.color.bg} ${data.color.text} ${data.color.border} ${className}`}
          title="ציון מורכבות הפרומפט (1-10) - לחץ לפירוט משתנים, מילות הקשר ומבנה"
        >
          <ComplexityGaugeRing score={data.score} stroke={data.color.stroke} size={18} />
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold">{data.score}</span>
            <span className="text-[10px] opacity-75 font-normal">/ 10</span>
            <span className="hidden sm:inline opacity-40">·</span>
            <span className="hidden sm:inline font-semibold text-[11px]">{data.label}</span>
          </div>
          <Info className="w-3 h-3 opacity-60 hover:opacity-100" />
        </button>
      )}

      {/* Modal Breakdown */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-900/50 dark:bg-black/70 backdrop-blur-xs"
          onClick={() => setIsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#141414] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-md overflow-hidden text-start animate-in fade-in zoom-in-95 duration-200"
            dir="rtl"
          >
            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                  <Gauge className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    מדד מורכבות הפרומפט
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    ניתוח כמות משתנים, מילות הקשר ומבנה הנחיות
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="סגור"
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Big Score Card with Visual Ring */}
              <div className={`p-4 rounded-2xl border ${data.color.bg} ${data.color.border} flex items-center justify-between gap-3`}>
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                    רמת מורכבות כוללת
                  </div>
                  <div className="text-xl font-black text-slate-900 dark:text-white">
                    {data.label}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                    {data.metrics.variablesCount} משתנים · {data.metrics.contextWordsCount} מילות הקשר · {data.metrics.wordCount} מילים
                  </div>
                </div>
                <div className="relative flex items-center justify-center w-16 h-16 shrink-0 bg-white dark:bg-black/30 rounded-2xl border border-slate-200/60 dark:border-white/10">
                  <ComplexityGaugeRing score={data.score} stroke={data.color.stroke} size={48} />
                  <span className="absolute text-sm font-black text-slate-900 dark:text-white tabular-nums">
                    {data.score}
                  </span>
                </div>
              </div>

              {/* 3 Core Breakdown Bars */}
              <div className="space-y-3 bg-slate-50 dark:bg-white/[0.02] p-4 rounded-2xl border border-slate-100 dark:border-white/5">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
                  <Sliders className="w-3.5 h-3.5 text-indigo-500" />
                  <span>פירוט 3 מדדי הציון:</span>
                </div>

                {/* 1. Dynamic Variables */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      כמות משתנים ({data.metrics.variablesCount} משתנים)
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {data.metrics.variablesScore}/10
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${(data.metrics.variablesScore / 10) * 100}%` }}
                    />
                  </div>
                </div>

                {/* 2. Context Keywords & Depth */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      מילות הקשר ועומק ({data.metrics.contextWordsCount} מונחי הקשר)
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {data.metrics.contextScore}/10
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-500"
                      style={{ width: `${(data.metrics.contextScore / 10) * 100}%` }}
                    />
                  </div>
                  {data.metrics.detectedContextWords.length > 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5 leading-relaxed">
                      זוהו: {data.metrics.detectedContextWords.join(' · ')}
                    </p>
                  )}
                </div>

                {/* 3. Structure & Constraints */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      מבנה והנחיות ({data.metrics.sectionsCount} מקטעים)
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {data.metrics.structureScore}/10
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                      style={{ width: `${(data.metrics.structureScore / 10) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Detected Structural Features */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  מאפיינים שזוהו בפרומפט:
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className={`p-2 rounded-xl border flex items-center gap-2 ${data.features.hasRole ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${data.features.hasRole ? 'text-emerald-500' : 'opacity-40'}`} />
                    <span>הגדרת פרסונה / תפקיד</span>
                  </div>
                  <div className={`p-2 rounded-xl border flex items-center gap-2 ${data.features.hasVariables ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${data.features.hasVariables ? 'text-emerald-500' : 'opacity-40'}`} />
                    <span>משתנים דינמיים</span>
                  </div>
                  <div className={`p-2 rounded-xl border flex items-center gap-2 ${data.features.hasContextWords ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${data.features.hasContextWords ? 'text-emerald-500' : 'opacity-40'}`} />
                    <span>מילות הקשר והכוונה</span>
                  </div>
                  <div className={`p-2 rounded-xl border flex items-center gap-2 ${data.features.hasOutputFormat ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300' : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-400'}`}>
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${data.features.hasOutputFormat ? 'text-emerald-500' : 'opacity-40'}`} />
                    <span>אילוצי פורמט / פלט</span>
                  </div>
                </div>
              </div>

              {/* Optimization suggestions */}
              <div className="space-y-2.5 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/30">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                    <span>המלצות לשיפור והגעה ל-10/10:</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunAiAudit}
                    disabled={isAuditing}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[11px] font-bold transition-colors"
                  >
                    {isAuditing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                    <span>ניתוח AI</span>
                  </button>
                </div>
                <ul className="space-y-1.5 text-xs text-indigo-800 dark:text-indigo-300/90 list-disc list-inside">
                  {data.suggestions.map((s, idx) => (
                    <li key={idx} className="leading-relaxed">{s}</li>
                  ))}
                </ul>
                {aiAudit && (
                  <div className="pt-2 mt-2 border-t border-indigo-200/70 dark:border-indigo-800/50 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">תובנת AI: </span>
                    {aiAudit}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-[#111] flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs"
              >
                הבנתי, תודה!
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
