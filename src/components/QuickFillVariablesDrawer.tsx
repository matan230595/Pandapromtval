import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Copy,
  Check,
  RotateCcw,
  SlidersHorizontal,
  Play,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { Prompt, CustomPlaceholder } from '../types';
import { copyTextToClipboard } from '../utils/clipboard';

export interface DetectedVariable {
  key: string;
  label: string;
  syntaxSample: string;
  occurrences: number;
  isSystemAuto: boolean;
  meta?: CustomPlaceholder;
}

const VARIABLE_TOKEN_REGEX =
  /\{\{\s*([^{}\n]{1,64}?)\s*\}\}|\[\[\s*([^\[\]\n]{1,64}?)\s*\]\]|\$\(\s*([^()\n]{1,64}?)\s*\)|\[([^\[\]\n]{1,42}?)\]|<([a-zA-Z0-9_\u0590-\u05FF -]{1,36})>/g;

const SYSTEM_AUTO_NAMES = new Set([
  'DATE',
  'CURRENT_DATE',
  'תאריך',
  'TIME',
  'CURRENT_TIME',
  'שעה',
  'DAY',
  'DAY_OF_WEEK',
  'יום',
  'PLATFORM',
  'MODEL',
]);

function isLikelyHtmlTag(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  return /^(div|span|p|br|hr|ul|ol|li|a|b|i|u|strong|em|h[1-6]|code|pre|table|tr|td|th|img|input|button|section|header|footer|main|article|nav|script|style|html|head|body|blockquote)(\s|$)/i.test(
    lower
  );
}

/**
 * Extracts all unique placeholder variables from a prompt's content and customPlaceholders.
 */
export function extractPromptVariables(prompt: Prompt | null): DetectedVariable[] {
  if (!prompt) return [];
  const content = prompt.content || '';
  const map = new Map<string, DetectedVariable>();
  const customMap = new Map<string, CustomPlaceholder>();

  (prompt.customPlaceholders || []).forEach((cp) => {
    const clean = cp.name.trim();
    if (clean) customMap.set(clean.toLowerCase(), cp);
  });

  const regex = new RegExp(VARIABLE_TOKEN_REGEX.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const fullMatch = match[0];
    const angleCandidate = match[5];
    if (angleCandidate && isLikelyHtmlTag(angleCandidate)) {
      continue;
    }
    const rawName = (match[1] || match[2] || match[3] || match[4] || match[5] || '').trim();
    if (!rawName || /^\d+$/.test(rawName)) continue;

    const normKey = rawName.toLowerCase();
    const existing = map.get(normKey);
    if (existing) {
      existing.occurrences += 1;
    } else {
      const customMeta = customMap.get(normKey);
      map.set(normKey, {
        key: rawName,
        label: customMeta?.label || rawName,
        syntaxSample: fullMatch,
        occurrences: 1,
        isSystemAuto: SYSTEM_AUTO_NAMES.has(rawName.toUpperCase()),
        meta: customMeta,
      });
    }
  }

  // Include explicit customPlaceholders or prompt.variables not yet matched
  (prompt.customPlaceholders || []).forEach((cp) => {
    const clean = cp.name.trim();
    if (!clean) return;
    const normKey = clean.toLowerCase();
    if (!map.has(normKey)) {
      map.set(normKey, {
        key: clean,
        label: cp.label || clean,
        syntaxSample: `{{${clean}}}`,
        occurrences: 0,
        isSystemAuto: SYSTEM_AUTO_NAMES.has(clean.toUpperCase()),
        meta: cp,
      });
    }
  });

  (prompt.variables || []).forEach((rawVar) => {
    const clean = rawVar.replace(/^\{\{|\}\}$|^\[\[|\]\]$|^\$\(|\)$|^\[|\]$|^<|>$/g, '').trim();
    if (!clean) return;
    const normKey = clean.toLowerCase();
    if (!map.has(normKey)) {
      map.set(normKey, {
        key: clean,
        label: clean,
        syntaxSample: rawVar,
        occurrences: 0,
        isSystemAuto: SYSTEM_AUTO_NAMES.has(clean.toUpperCase()),
      });
    }
  });

  return Array.from(map.values());
}

function getSystemDefaultValue(varKey: string, platform?: string): string {
  const upper = varKey.trim().toUpperCase();
  const now = new Date();
  if (upper === 'DATE' || upper === 'CURRENT_DATE' || upper === 'תאריך') {
    return now.toLocaleDateString('he-IL');
  }
  if (upper === 'TIME' || upper === 'CURRENT_TIME' || upper === 'שעה') {
    return now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  }
  if (upper === 'DAY' || upper === 'DAY_OF_WEEK' || upper === 'יום') {
    const days = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
    return days[now.getDay()];
  }
  if (upper === 'PLATFORM' || upper === 'MODEL') {
    return platform || 'ChatGPT';
  }
  return '';
}

interface PreviewSegment {
  type: 'text' | 'filled' | 'unfilled';
  value: string;
  varKey?: string;
}

function buildPreviewSegments(
  content: string,
  valuesByLowerKey: Record<string, string>
): { segments: PreviewSegment[]; plainText: string } {
  const segments: PreviewSegment[] = [];
  let plainText = '';
  const regex = new RegExp(VARIABLE_TOKEN_REGEX.source, 'g');
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    const fullMatch = match[0];
    const angleCandidate = match[5];
    if (angleCandidate && isLikelyHtmlTag(angleCandidate)) {
      continue;
    }
    const rawName = (match[1] || match[2] || match[3] || match[4] || match[5] || '').trim();
    if (!rawName || /^\d+$/.test(rawName)) {
      continue;
    }

    if (match.index > lastIndex) {
      const before = content.slice(lastIndex, match.index);
      segments.push({ type: 'text', value: before });
      plainText += before;
    }

    const replacement = valuesByLowerKey[rawName.toLowerCase()];
    if (replacement && replacement.trim().length > 0) {
      segments.push({ type: 'filled', value: replacement, varKey: rawName });
      plainText += replacement;
    } else {
      segments.push({ type: 'unfilled', value: fullMatch, varKey: rawName });
      plainText += fullMatch;
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < content.length) {
    const tail = content.slice(lastIndex);
    segments.push({ type: 'text', value: tail });
    plainText += tail;
  }

  return { segments, plainText };
}

interface QuickFillVariablesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  prompt: Prompt;
  onCopyFilled: (filledText: string) => void;
  onRunFilled?: (filledText: string) => void;
}

export const QuickFillVariablesDrawer: React.FC<QuickFillVariablesDrawerProps> = ({
  isOpen,
  onClose,
  prompt,
  onCopyFilled,
  onRunFilled,
}) => {
  const variables = useMemo(() => extractPromptVariables(prompt), [prompt]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const storageKey = `promptvault_quickfill_${prompt.id}`;

  // Hydrate initial defaults + session values whenever prompt or open state changes
  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);

    let cached: Record<string, string> = {};
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) cached = JSON.parse(raw);
    } catch {
      cached = {};
    }

    const initial: Record<string, string> = {};
    variables.forEach((v) => {
      if (cached[v.key] !== undefined && cached[v.key] !== '') {
        initial[v.key] = cached[v.key];
      } else if (v.meta?.defaultValue) {
        initial[v.key] = v.meta.defaultValue;
      } else if (v.isSystemAuto) {
        initial[v.key] = getSystemDefaultValue(v.key, prompt.platform);
      } else {
        initial[v.key] = '';
      }
    });
    setValues(initial);
  }, [isOpen, prompt.id, prompt.platform, variables, storageKey]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const updateValue = (varKey: string, nextVal: string) => {
    setValues((prev) => {
      const updated = { ...prev, [varKey]: nextVal };
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {
        // ignore storage quota errors
      }
      return updated;
    });
  };

  const handleResetAll = () => {
    const resetMap: Record<string, string> = {};
    variables.forEach((v) => {
      resetMap[v.key] = v.isSystemAuto ? getSystemDefaultValue(v.key, prompt.platform) : '';
    });
    setValues(resetMap);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const valuesByLowerKey = useMemo(() => {
    const map: Record<string, string> = {};
    Object.entries(values).forEach(([k, v]) => {
      map[k.toLowerCase()] = v;
    });
    return map;
  }, [values]);

  const { segments, plainText } = useMemo(
    () => buildPreviewSegments(prompt.content || '', valuesByLowerKey),
    [prompt.content, valuesByLowerKey]
  );

  const filledCount = useMemo(
    () => variables.filter((v) => (values[v.key] || '').trim().length > 0).length,
    [variables, values]
  );
  const remainingCount = Math.max(0, variables.length - filledCount);

  const handleCopyAction = async () => {
    const ok = await copyTextToClipboard(plainText);
    if (ok) {
      setCopied(true);
      onCopyFilled(plainText);
      setTimeout(() => {
        setCopied(false);
      }, 1800);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[65] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="מגירת מילוי מהיר של משתנים"
          dir="rtl"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/45 dark:bg-black/65 backdrop-blur-[2px]"
          />

          {/* Slide-over Drawer Panel */}
          <motion.aside
            initial={{ x: '-100%', opacity: 0.85 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-100%', opacity: 0.85 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-2xl h-full bg-white dark:bg-[#121215] border-s border-slate-200 dark:border-white/10 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <header className="px-5 py-4 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                    מילוי מהיר של משתנים
                  </h2>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="truncate max-w-[260px]">{prompt.title}</span>
                  {variables.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={remainingCount === 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''}>
                        {filledCount} מתוך {variables.length} מולאו
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {variables.length > 0 && filledCount > 0 && (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
                    title="אפס את כל הערכים"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>איפוס</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                  aria-label="סגור מגירת משתנים"
                  title="סגור (Esc)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {variables.length === 0 ? (
                <div className="p-6 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/70 dark:bg-white/[0.02] text-center space-y-2.5">
                  <Sparkles className="w-6 h-6 text-indigo-500 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    לא זוהו משתנים דינמיים בפרומפט זה
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    הוסף מצייני מקום כמו <code className="font-mono text-indigo-600 dark:text-indigo-400">{'{{נושא}}'}</code>,{' '}
                    <code className="font-mono text-indigo-600 dark:text-indigo-400">[קהל יעד]</code> או{' '}
                    <code className="font-mono text-indigo-600 dark:text-indigo-400">$(שפה)</code> בעורך כדי למלא אותם במהירות לפני ההעתקה.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      ערכי משתנים ({variables.length})
                    </span>
                    <span className="text-slate-400 dark:text-slate-500">
                      התצוגה המקדימה מתעדכנת בזמן אמת
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {variables.map((v, index) => {
                      const val = values[v.key] || '';
                      const isFilled = val.trim().length > 0;
                      const inputId = `quick-fill-var-${index}`;

                      return (
                        <div
                          key={v.key}
                          className={v.meta?.type === 'textarea' ? 'sm:col-span-2' : ''}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <label
                              htmlFor={inputId}
                              className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate flex items-center gap-1.5"
                            >
                              <span>{v.label}</span>
                              {v.meta?.required && (
                                <span className="text-rose-500" aria-hidden="true">*</span>
                              )}
                            </label>
                            <span
                              dir="ltr"
                              className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0 truncate max-w-[130px]"
                              title={`מופיע ${v.occurrences} פעמים`}
                            >
                              {v.syntaxSample}
                            </span>
                          </div>

                          {v.meta?.type === 'select' && v.meta.options && v.meta.options.length > 0 ? (
                            <select
                              id={inputId}
                              value={val}
                              onChange={(e) => updateValue(v.key, e.target.value)}
                              className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-white/[0.04] border transition-colors outline-none focus:ring-2 focus:ring-indigo-500/40 text-slate-900 dark:text-white ${
                                isFilled
                                  ? 'border-emerald-300 dark:border-emerald-700/70'
                                  : 'border-slate-200 dark:border-white/10'
                              }`}
                            >
                              <option value="">בחר {v.label}...</option>
                              {v.meta.options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : v.meta?.type === 'textarea' ? (
                            <textarea
                              id={inputId}
                              rows={3}
                              value={val}
                              onChange={(e) => updateValue(v.key, e.target.value)}
                              placeholder={v.meta?.description || `הזן ערך עבור ${v.label}...`}
                              className={`w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-white/[0.04] border transition-colors outline-none focus:ring-2 focus:ring-indigo-500/40 text-slate-900 dark:text-white resize-y ${
                                isFilled
                                  ? 'border-emerald-300 dark:border-emerald-700/70'
                                  : 'border-slate-200 dark:border-white/10'
                              }`}
                              dir="auto"
                            />
                          ) : (
                            <div className="relative">
                              <input
                                id={inputId}
                                type={
                                  v.meta?.type === 'number'
                                    ? 'number'
                                    : v.meta?.type === 'date'
                                      ? 'date'
                                      : 'text'
                                }
                                autoFocus={index === 0}
                                value={val}
                                onChange={(e) => updateValue(v.key, e.target.value)}
                                placeholder={v.meta?.description || `הזן ${v.label}...`}
                                className={`w-full min-h-[42px] ps-3.5 pe-8 py-2 rounded-xl text-sm bg-slate-50 dark:bg-white/[0.04] border transition-colors outline-none focus:ring-2 focus:ring-indigo-500/40 text-slate-900 dark:text-white ${
                                  isFilled
                                    ? 'border-emerald-300 dark:border-emerald-700/70'
                                    : 'border-slate-200 dark:border-white/10'
                                }`}
                                dir="auto"
                              />
                              {isFilled && (
                                <button
                                  type="button"
                                  onClick={() => updateValue(v.key, '')}
                                  className="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-md"
                                  title="נקה שדה"
                                  aria-label={`נקה ${v.label}`}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}

                          {v.isSystemAuto && (
                            <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                              הושלם אוטומטית מהמערכת · ניתן לערוך חופשי
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Replacement Preview Section */}
              <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-white/10">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    תצוגה מקדימה לפני העתקה
                  </span>
                  <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                    {plainText.length} תווים
                  </span>
                </div>

                <div
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0b0b0d] border border-slate-200 dark:border-white/10 text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200 max-h-[300px] overflow-y-auto font-sans"
                  dir="auto"
                >
                  {segments.map((seg, idx) => {
                    if (seg.type === 'filled') {
                      return (
                        <mark
                          key={idx}
                          className="bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 font-semibold rounded px-1 py-0.5"
                        >
                          {seg.value}
                        </mark>
                      );
                    }
                    if (seg.type === 'unfilled') {
                      return (
                        <mark
                          key={idx}
                          className="bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-mono text-[13px] rounded px-1 py-0.5 border border-amber-300/70 dark:border-amber-700/50"
                        >
                          {seg.value}
                        </mark>
                      );
                    }
                    return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <footer className="px-5 py-4 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-[#0e0e10] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 min-w-0">
                {remainingCount > 0 ? (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="tabular-nums">
                      נותרו {remainingCount} משתנים ריקים (ניתן להעתיק גם כך)
                    </span>
                  </>
                ) : variables.length > 0 ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      כל המשתנים הוחלפו ומוכנים להעתקה
                    </span>
                  </>
                ) : null}
              </div>

              <div className="flex items-center gap-2 ms-auto">
                {onRunFilled && (
                  <button
                    type="button"
                    onClick={() => {
                      onRunFilled(plainText);
                      onClose();
                    }}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 text-indigo-500" />
                    <span>הרץ ב-Playground</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyAction}
                  className={`min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-bold shadow-xs transition-colors whitespace-nowrap ${
                    copied
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  {copied ? <Check className="w-4 h-4 stroke-[3]" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'הועתק ללוח!' : 'העתק פרומפט מוכן'}</span>
                </button>
              </div>
            </footer>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
