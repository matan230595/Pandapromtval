import React, { useState } from 'react';
import { 
  Sparkles, Loader2, CheckCircle2, AlertCircle, ArrowUpRight, 
  Layers, MessageSquare, Target, Check, Copy, Wand2, ShieldCheck, 
  ChevronDown, ChevronUp, RefreshCw 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Prompt } from '../types';
import { apiFetch } from '../utils/api';

export interface ActionableImprovement {
  id: string;
  title: string;
  description: string;
  appliedContent: string;
}

export interface QualityInsightData {
  overallScore: number;
  grade: string;
  summary: string;
  clarity: {
    score: number;
    feedback: string;
    suggestions: string[];
    actionableImprovements?: ActionableImprovement[];
  };
  specificity: {
    score: number;
    feedback: string;
    suggestions: string[];
    actionableImprovements?: ActionableImprovement[];
  };
  tone: {
    score: number;
    feedback: string;
    platformTips: string[];
    actionableImprovements?: ActionableImprovement[];
  };
  platformOptimization: {
    platform: string;
    isWellFormatted: boolean;
    advice: string[];
  };
  improvedVersion?: string;
}

interface Props {
  prompt: Prompt;
  onApplyImprovement?: (improvedContent: string) => void;
  onShowToast?: (msg: string, type: 'success' | 'info' | 'error') => void;
}

export const AiQualityInsight: React.FC<Props> = ({
  prompt,
  onApplyImprovement,
  onShowToast
}) => {
  const [insight, setInsight] = useState<QualityInsightData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [lastAnalyzedId, setLastAnalyzedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'clarity' | 'specificity' | 'tone' | 'improved'>('clarity');
  const [isCopied, setIsCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [appliedImprovementId, setAppliedImprovementId] = useState<string | null>(null);

  // Check if current insight matches current prompt
  const hasStaleInsight = insight && (lastAnalyzedId !== prompt.id);

  const runAnalysis = async () => {
    if (!prompt.content?.trim()) {
      onShowToast?.('תוכן הפרומפט ריק, לא ניתן לנתח איכות', 'info');
      return;
    }
    setIsLoading(true);
    try {
      const res = await apiFetch('/api/gemini/quality-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: prompt.content,
          title: prompt.title,
          platform: prompt.platform || 'General',
          language: prompt.language || 'he'
        })
      });

      if (!res.ok) {
        throw new Error('שגיאה בתקשורת מול שרת הניתוח');
      }

      const data: QualityInsightData = await res.json();
      setInsight(data);
      setLastAnalyzedId(prompt.id);
      onShowToast?.(`ניתוח האיכות הושלם! ציון: ${data.overallScore}/100 ⭐`, 'success');
    } catch (err: any) {
      console.error('Quality Insight error:', err);
      onShowToast?.(err.message || 'שגיאה בניתוח איכות הפרומפט', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60';
    if (score >= 70) return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/60';
    if (score >= 55) return 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60';
    return 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60';
  };

  const getBarColor = (score: number) => {
    if (score >= 85) return 'bg-emerald-500';
    if (score >= 70) return 'bg-blue-500';
    if (score >= 55) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  return (
    <div className="bg-white dark:bg-[#141414] border border-slate-200/80 dark:border-white/10 rounded-2xl shadow-xs overflow-hidden transition-all my-4" dir="rtl">
      {/* Header bar */}
      <div className="p-4 sm:px-5 flex items-center justify-between bg-slate-50/70 dark:bg-white/5 border-b border-slate-100 dark:border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                תובנות איכות AI (Gemini)
              </h3>
              {insight && (
                <span className={`text-[11px] font-black px-2 py-0.5 rounded-md border ${getScoreColor(insight.overallScore)}`}>
                  ציון {insight.overallScore}/100 · {insight.grade}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ניתוח מותאם ל-{prompt.platform || 'General'} לבחינת בהירות, ספציפיות, וטון
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={runAnalysis}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-all active:scale-95"
            title="נתח את הפרומפט הנוכחי"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>מנתח...</span>
              </>
            ) : insight ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>נתח מחדש</span>
              </>
            ) : (
              <>
                <Wand2 className="w-3.5 h-3.5" />
                <span>נתח איכות</span>
              </>
            )}
          </button>

          {insight && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              title={isExpanded ? 'כווץ' : 'הרחב'}
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {!insight && !isLoading && (
        <div className="p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6 opacity-70" />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
            לחץ על <strong>"נתח איכות"</strong> כדי לקבל ציון מפורט, המלצות לחידוד הניסוח, התאמת הטון לפלטפורמה, וגרסה משופרת לשימוש מיידי.
          </p>
        </div>
      )}

      {isLoading && (
        <div className="p-8 flex flex-col items-center justify-center space-y-3 text-slate-500">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
          <p className="text-xs font-bold animate-pulse">Gemini מנתח את הפרומפט, הבהירות, והתאמת הפלטפורמה...</p>
        </div>
      )}

      {insight && isExpanded && (
        <div className="p-5 space-y-4">
          {/* Stale Alert */}
          {hasStaleInsight && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>תוכן הפרומפט שונה או נבחר פרומפט אחר. לחץ על "נתח מחדש" לעדכון התובנות.</span>
            </div>
          )}

          {/* Executive Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
            <span className="font-bold text-slate-900 dark:text-white ms-1">סיכום ארכיטקטוני:</span>
            {insight.summary}
          </div>

          {/* 3 Metric Dimension Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Clarity */}
            <div className="p-3 rounded-xl border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-[#1a1a1a] space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <Target className="w-3.5 h-3.5 text-blue-500" />
                  <span>בהירות (Clarity)</span>
                </span>
                <span className="text-blue-600 dark:text-blue-400">{insight.clarity.score}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${getBarColor(insight.clarity.score)} rounded-full transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.max(0, insight.clarity.score))}%` }}
                />
              </div>
            </div>

            {/* Specificity */}
            <div className="p-3 rounded-xl border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-[#1a1a1a] space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <Layers className="w-3.5 h-3.5 text-purple-500" />
                  <span>ספציפיות והקשר</span>
                </span>
                <span className="text-purple-600 dark:text-purple-400">{insight.specificity.score}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${getBarColor(insight.specificity.score)} rounded-full transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.max(0, insight.specificity.score))}%` }}
                />
              </div>
            </div>

            {/* Tone & Platform Fit */}
            <div className="p-3 rounded-xl border border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-[#1a1a1a] space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />
                  <span>טון והתאמה</span>
                </span>
                <span className="text-emerald-600 dark:text-emerald-400">{insight.tone.score}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${getBarColor(insight.tone.score)} rounded-full transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.max(0, insight.tone.score))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Navigation Tabs for In-depth Details */}
          <div className="flex items-center gap-1.5 border-b border-slate-200/80 dark:border-white/10 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('clarity')}
              className={`px-3 py-2 text-xs font-bold border-b-2 transition-all ${
                activeTab === 'clarity'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              המלצות בהירות ({insight.clarity.suggestions.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('specificity')}
              className={`px-3 py-2 text-xs font-bold border-b-2 transition-all ${
                activeTab === 'specificity'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              הקשר ואילוצים ({insight.specificity.suggestions.length})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('tone')}
              className={`px-3 py-2 text-xs font-bold border-b-2 transition-all ${
                activeTab === 'tone'
                  ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              התאמה ל-{prompt.platform || 'פלטפורמה'}
            </button>

            {insight.improvedVersion && (
              <button
                type="button"
                onClick={() => setActiveTab('improved')}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition-all flex items-center gap-1 ms-auto ${
                  activeTab === 'improved'
                    ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                    : 'border-transparent text-emerald-600/80 hover:text-emerald-700 dark:hover:text-emerald-300'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>גרסה משופרת</span>
              </button>
            )}
          </div>

          {/* Tab Content */}
          <div className="pt-2">
            {activeTab === 'clarity' && (
              <div className="space-y-3.5">
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                  {insight.clarity.feedback}
                </p>

                {/* Suggestions List */}
                <div className="p-3 rounded-xl bg-blue-50/40 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/30 space-y-1.5">
                  <div className="text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-wider">
                    המלצות לבהירות וחדות הניסוח:
                  </div>
                  <ul className="space-y-1.5">
                    {insight.clarity.suggestions.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actionable Improvements to Apply */}
                {(insight.clarity.actionableImprovements || [
                  {
                    id: 'clarity_steps_default',
                    title: 'הוספת מבנה שלבים ממוספר',
                    description: 'מארגן את ההוראות בסדר פעולות עקבי המונע טעויות מה-AI',
                    appliedContent: `${prompt.content}\n\nהנחיות לביצוע לפי שלבים:\n1. קרא ונתח את הקלט במלואו\n2. בצע בדיקה של כל האילוצים וההגדרות\n3. הצג את התוצאה המבוקשת באופן קריא ומסודר`
                  }
                ]).map((imp) => {
                  const isApplied = appliedImprovementId === imp.id;
                  return (
                    <div 
                      key={imp.id}
                      className="p-3.5 rounded-2xl border border-blue-200 dark:border-blue-900/40 bg-white dark:bg-[#181818] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Target className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                            {imp.title}
                          </h5>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {imp.description}
                        </p>
                      </div>

                      {onApplyImprovement && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyImprovement(imp.appliedContent);
                            setAppliedImprovementId(imp.id);
                            onShowToast?.(`שיפור "${imp.title}" הוחל על הפרומפט! ✨`, 'success');
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 shrink-0 shadow-xs ${
                            isApplied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-blue-600 hover:bg-blue-700 text-white'
                          }`}
                        >
                          {isApplied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>הוחל בהצלחה ✓</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>החל שיפור זה</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'specificity' && (
              <div className="space-y-3.5">
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                  {insight.specificity.feedback}
                </p>

                {/* Suggestions List */}
                <div className="p-3 rounded-xl bg-purple-50/40 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-900/30 space-y-1.5">
                  <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                    המלצות לספציפיות, אילוצים והקשר:
                  </div>
                  <ul className="space-y-1.5">
                    {insight.specificity.suggestions.map((s, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 shrink-0" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actionable Improvements to Apply */}
                {(insight.specificity.actionableImprovements || [
                  {
                    id: 'spec_constraints_default',
                    title: 'הוספת אילוצים מפורשים והגבלות תוכן',
                    description: 'מגדיר בדיוק מה לכלול וממה להימנע כדי למנוע תשובות גנריות',
                    appliedContent: `${prompt.content}\n\nאילוצים ספציפיים:\n- הימנע מתשובות גנריות או חזרות מיותרות\n- התמקד בתוכן תכליתי ומדויק בלבד\n- ספק דוגמה קונקרטית ליישום במידת הצורך`
                  }
                ]).map((imp) => {
                  const isApplied = appliedImprovementId === imp.id;
                  return (
                    <div 
                      key={imp.id}
                      className="p-3.5 rounded-2xl border border-purple-200 dark:border-purple-900/40 bg-white dark:bg-[#181818] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Layers className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                            {imp.title}
                          </h5>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {imp.description}
                        </p>
                      </div>

                      {onApplyImprovement && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyImprovement(imp.appliedContent);
                            setAppliedImprovementId(imp.id);
                            onShowToast?.(`שיפור "${imp.title}" הוחל על הפרומפט! ✨`, 'success');
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 shrink-0 shadow-xs ${
                            isApplied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-purple-600 hover:bg-purple-700 text-white'
                          }`}
                        >
                          {isApplied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>הוחל בהצלחה ✓</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>החל שיפור זה</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'tone' && (
              <div className="space-y-3.5">
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                  {insight.tone.feedback}
                </p>

                {/* Suggestions / Platform Tips */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    הנחיות מיטביות לטון והתאמה ל-{prompt.platform || 'General'}:
                  </div>
                  <ul className="space-y-1">
                    {(insight.platformOptimization?.advice || insight.tone.platformTips || []).map((tip, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actionable Improvements to Apply */}
                {(insight.tone.actionableImprovements || [
                  {
                    id: 'tone_persona_default',
                    title: `הגדרת פרסונה וטון מקצועי ל-${prompt.platform || 'AI'}`,
                    description: 'מגדיר תפקיד סמכותי וטון דיבור מדויק המתאים למשימה',
                    appliedContent: `פעל כמומחה בכיר בתחום זה. ענה בטון מקצועי, חד, ברור ומבוסס עובדות.\n${prompt.content}`
                  }
                ]).map((imp) => {
                  const isApplied = appliedImprovementId === imp.id;
                  return (
                    <div 
                      key={imp.id}
                      className="p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-900/40 bg-white dark:bg-[#181818] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white">
                            {imp.title}
                          </h5>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {imp.description}
                        </p>
                      </div>

                      {onApplyImprovement && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyImprovement(imp.appliedContent);
                            setAppliedImprovementId(imp.id);
                            onShowToast?.(`שיפור "${imp.title}" הוחל על הפרומפט! ✨`, 'success');
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 shrink-0 shadow-xs ${
                            isApplied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {isApplied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>הוחל בהצלחה ✓</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>החל שיפור זה</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'improved' && insight.improvedVersion && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/40 text-xs text-slate-800 dark:text-slate-200 font-mono whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                  {insight.improvedVersion}
                </div>
                <div className="flex items-center gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (!insight.improvedVersion) return;
                      navigator.clipboard.writeText(insight.improvedVersion);
                      setIsCopied(true);
                      onShowToast?.('הגרסה המשופרת הועתקה ללוח!', 'success');
                      setTimeout(() => setIsCopied(false), 2000);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopied ? 'הועתק!' : 'העתק גרסה'}</span>
                  </button>

                  {onApplyImprovement && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!insight.improvedVersion) return;
                        onApplyImprovement(insight.improvedVersion);
                        onShowToast?.('הפרומפט עודכן בהצלחה עם השיפורים המוצעים!', 'success');
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all active:scale-95"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>החל גרסה משופרת על הפרומפט</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
