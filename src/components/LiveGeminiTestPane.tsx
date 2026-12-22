import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Play, Loader2, Copy, Check, RotateCcw, SlidersHorizontal,
  ChevronDown, Sparkles, Send, BookmarkCheck, AlertCircle, X, Eye,
  Plus, Trash2, GitCompare, Columns2, AlignJustify, Flag, Bookmark
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { diffWords } from 'diff';
import { apiFetch } from '../utils/api';
import { copyTextToClipboard } from '../utils/clipboard';
import { extractPromptVariables } from './QuickFillVariablesDrawer';
import { estimatePromptTokenMetrics } from '../utils/promptSingleExport';
import type { Prompt, PromptTestScenario } from '../types';

const LIVE_VAR_TOKEN_REGEX =
  /\{\{\s*([^{}\n]{1,64}?)\s*\}\}|\[\[\s*([^\[\]\n]{1,64}?)\s*\]\]|\$\(\s*([^()\n]{1,64}?)\s*\)|\[([^\[\]\n]{1,42}?)\]|<([a-zA-Z0-9_\u0590-\u05FF -]{1,36})>/g;

function substitutePromptVariables(content: string, values: Record<string, string>): string {
  if (!content) return '';
  const lowerMap: Record<string, string> = {};
  for (const [k, val] of Object.entries(values)) {
    if (val && val.trim() !== '') {
      lowerMap[k.trim().toLowerCase()] = val;
    }
  }
  if (Object.keys(lowerMap).length === 0) return content;

  return content.replace(LIVE_VAR_TOKEN_REGEX, (fullMatch, g1, g2, g3, g4, g5) => {
    const rawName = (g1 || g2 || g3 || g4 || g5 || '').trim();
    if (!rawName) return fullMatch;
    const replacement = lowerMap[rawName.toLowerCase()];
    return replacement !== undefined ? replacement : fullMatch;
  });
}

function getPrimaryAssistantOutput(messages: TestMessage[]): string {
  const firstAssistant = messages.find((m) => m.role === 'assistant');
  return firstAssistant?.content || '';
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

interface TestMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface TestRunRecord {
  id: string;
  runNumber: number;
  resolvedPrompt: string;
  messages: TestMessage[];
  model: string;
  latencyMs: number;
  estimatedOutputTokens: number;
  timestamp: string;
  scenarioId?: string;
  scenarioName?: string;
}

interface LiveGeminiTestPaneProps {
  promptId?: string;
  promptTitle?: string;
  promptContent: string;
  customPlaceholders?: { name: string; defaultValue?: string; description?: string }[];
  testScenarios?: PromptTestScenario[];
  onTestScenariosChange?: (scenarios: PromptTestScenario[]) => void;
  onSaveExampleOutput?: (outputText: string) => void;
  onClose?: () => void;
  showToast?: (msg: string, type: 'success' | 'error' | 'info' | 'version') => void;
  isHe?: boolean;
}

const LIVE_TEST_MODELS = [
  { id: 'gemini-helium', labelHe: 'Gemini Flash (מאוזן ומהיר)', labelEn: 'Gemini Flash (Fast & Balanced)' },
  { id: 'gemini-4-hydrogen', labelHe: 'Gemini 4 Hydrogen (מעמיק)', labelEn: 'Gemini 4 Hydrogen (Deep)' },
  { id: 'gemini-3.5-flash-lite', labelHe: 'Gemini Flash Lite (אולטרה-מהיר)', labelEn: 'Gemini Flash Lite (Ultra-fast)' },
] as const;

type LiveTestModelId = (typeof LIVE_TEST_MODELS)[number]['id'];
type ThinkingLevelOption = 'auto' | 'minimal' | 'low' | 'medium' | 'high';

function isValidLiveModel(model?: string): model is LiveTestModelId {
  return LIVE_TEST_MODELS.some((m) => m.id === model);
}

export const LiveGeminiTestPane: React.FC<LiveGeminiTestPaneProps> = ({
  promptId,
  promptContent,
  customPlaceholders = [],
  testScenarios = [],
  onTestScenariosChange,
  onSaveExampleOutput,
  onClose,
  showToast,
  isHe = true,
}) => {
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showResolvedPreview, setShowResolvedPreview] = useState(false);
  const [selectedModel, setSelectedModel] = useState<LiveTestModelId>('gemini-helium');
  const [thinkingLevel, setThinkingLevel] = useState<ThinkingLevelOption>('auto');
  const [systemInstruction, setSystemInstruction] = useState('');

  // Saved Scenarios state
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [isSavingScenario, setIsSavingScenario] = useState(false);
  const [scenarioNameInput, setScenarioNameInput] = useState('');
  const [pendingBaselineForNewScenario, setPendingBaselineForNewScenario] = useState<string | null>(null);
  const scenarioInputRef = useRef<HTMLInputElement | null>(null);

  // Session runs & comparison diff state
  const [runs, setRuns] = useState<TestRunRecord[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [compareTarget, setCompareTarget] = useState<string>('auto'); // 'auto' | 'baseline' | runId
  const [diffLayout, setDiffLayout] = useState<'split' | 'unified'>('split');

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [followUpInput, setFollowUpInput] = useState('');
  const [copiedMsgKey, setCopiedMsgKey] = useState<string | null>(null);
  const [savedOutputKey, setSavedOutputKey] = useState<string | null>(null);
  const [pinnedBaselineKey, setPinnedBaselineKey] = useState<string | null>(null);

  const outputScrollRef = useRef<HTMLDivElement | null>(null);
  const prevPromptIdRef = useRef<string | undefined>(promptId);

  // Reset ephemeral session state when switching to a different prompt
  useEffect(() => {
    if (prevPromptIdRef.current !== promptId) {
      prevPromptIdRef.current = promptId;
      setRuns([]);
      setActiveRunId(null);
      setActiveScenarioId(null);
      setIsCompareOpen(false);
      setCompareTarget('auto');
      setIsSavingScenario(false);
      setPendingBaselineForNewScenario(null);
      setErrorMsg(null);
      setVariableValues({});
    }
  }, [promptId]);

  const detectedVariables = useMemo(
    () =>
      extractPromptVariables({
        content: promptContent || '',
        customPlaceholders: customPlaceholders as any,
      } as Prompt),
    [promptContent, customPlaceholders]
  );

  // Seed variable inputs with custom placeholder defaults when newly detected
  useEffect(() => {
    if (detectedVariables.length === 0) return;
    setVariableValues((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const v of detectedVariables) {
        if (!(v.key in next)) {
          const customDef = customPlaceholders.find(
            (cp) => cp.name.trim().toLowerCase() === v.key.toLowerCase()
          );
          next[v.key] = customDef?.defaultValue || v.meta?.defaultValue || '';
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [detectedVariables, customPlaceholders]);

  // Live elapsed timer while waiting for Gemini response
  useEffect(() => {
    if (!isRunning) return;
    const start = Date.now();
    setElapsedMs(0);
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const activeScenario = useMemo(
    () => testScenarios.find((s) => s.id === activeScenarioId) || null,
    [testScenarios, activeScenarioId]
  );

  // Check if current inputs differ from the active saved scenario (so user sees "עדכן תרחיש")
  const isActiveScenarioDirty = useMemo(() => {
    if (!activeScenario) return false;
    const sysDiff = (activeScenario.systemInstruction || '') !== systemInstruction;
    const modelDiff = (activeScenario.model || 'gemini-helium') !== selectedModel;
    if (sysDiff || modelDiff) return true;
    const allKeys = new Set([
      ...Object.keys(activeScenario.variables || {}),
      ...detectedVariables.map((v) => v.key),
    ]);
    for (const key of allKeys) {
      if ((activeScenario.variables?.[key] || '') !== (variableValues[key] || '')) {
        return true;
      }
    }
    return false;
  }, [activeScenario, systemInstruction, selectedModel, detectedVariables, variableValues]);

  const resolvedPrompt = useMemo(
    () => substitutePromptVariables(promptContent || '', variableValues),
    [promptContent, variableValues]
  );

  const inputMetrics = useMemo(
    () => estimatePromptTokenMetrics(resolvedPrompt),
    [resolvedPrompt]
  );

  const activeRun = useMemo(
    () => runs.find((r) => r.id === activeRunId) || runs[0] || null,
    [runs, activeRunId]
  );

  const otherRuns = useMemo(
    () => (activeRun ? runs.filter((r) => r.id !== activeRun.id) : []),
    [runs, activeRun]
  );

  // Resolve the comparison reference (either Saved Scenario Baseline or another Run)
  const resolvedComparison = useMemo(() => {
    if (!activeRun) return null;
    const activeOutput = getPrimaryAssistantOutput(activeRun.messages);
    const hasBaseline = Boolean(activeScenario?.baselineOutput?.trim());

    let useBaseline = false;
    let compareRun: TestRunRecord | null = null;

    if (compareTarget === 'baseline' && hasBaseline) {
      useBaseline = true;
    } else if (compareTarget !== 'auto' && compareTarget !== 'baseline') {
      compareRun = otherRuns.find((r) => r.id === compareTarget) || null;
    }

    if (!useBaseline && !compareRun) {
      if (hasBaseline) {
        useBaseline = true;
      } else if (otherRuns.length > 0) {
        compareRun = otherRuns[0];
      }
    }

    if (useBaseline && activeScenario?.baselineOutput) {
      const beforeText = activeScenario.baselineOutput;
      const parts = diffWords(beforeText, activeOutput);
      let addedWords = 0;
      let removedWords = 0;
      for (const p of parts) {
        if (p.added) addedWords += countWords(p.value);
        if (p.removed) removedWords += countWords(p.value);
      }
      return {
        mode: 'baseline' as const,
        beforeLabel: isHe
          ? `Baseline שמור (${activeScenario.name})`
          : `Saved Baseline (${activeScenario.name})`,
        afterLabel: isHe ? `ריצה #${activeRun.runNumber}` : `Run #${activeRun.runNumber}`,
        beforeText,
        afterText: activeOutput,
        parts,
        addedWords,
        removedWords,
        latencyDeltaMs: null as number | null,
        tokensDelta: null as number | null,
      };
    }

    if (compareRun) {
      const beforeText = getPrimaryAssistantOutput(compareRun.messages);
      const parts = diffWords(beforeText, activeOutput);
      let addedWords = 0;
      let removedWords = 0;
      for (const p of parts) {
        if (p.added) addedWords += countWords(p.value);
        if (p.removed) removedWords += countWords(p.value);
      }
      return {
        mode: 'run' as const,
        compareRunId: compareRun.id,
        beforeLabel: isHe
          ? `ריצה #${compareRun.runNumber} · ${compareRun.timestamp}`
          : `Run #${compareRun.runNumber} · ${compareRun.timestamp}`,
        afterLabel: isHe
          ? `ריצה #${activeRun.runNumber} · ${activeRun.timestamp}`
          : `Run #${activeRun.runNumber} · ${activeRun.timestamp}`,
        beforeText,
        afterText: activeOutput,
        parts,
        addedWords,
        removedWords,
        latencyDeltaMs:
          activeRun.latencyMs > 0 && compareRun.latencyMs > 0
            ? activeRun.latencyMs - compareRun.latencyMs
            : null,
        tokensDelta:
          activeRun.estimatedOutputTokens > 0 && compareRun.estimatedOutputTokens > 0
            ? activeRun.estimatedOutputTokens - compareRun.estimatedOutputTokens
            : null,
      };
    }

    return null;
  }, [activeRun, activeScenario, compareTarget, otherRuns, isHe]);

  const canCompare = Boolean(resolvedComparison);

  // Auto-close compare view if no comparison reference remains
  useEffect(() => {
    if (isCompareOpen && !canCompare) {
      setIsCompareOpen(false);
    }
  }, [isCompareOpen, canCompare]);

  const scrollToLatestOutput = () => {
    requestAnimationFrame(() => {
      if (outputScrollRef.current) {
        outputScrollRef.current.scrollTo({
          top: outputScrollRef.current.scrollHeight,
          behavior: 'smooth',
        });
      }
    });
  };

  // --- Scenario Management Handlers ---
  const handleSelectScenario = (scenario: PromptTestScenario) => {
    if (activeScenarioId === scenario.id) {
      setActiveScenarioId(null);
      return;
    }
    setActiveScenarioId(scenario.id);
    setVariableValues((prev) => {
      const next: Record<string, string> = {};
      for (const v of detectedVariables) {
        next[v.key] = scenario.variables?.[v.key] ?? '';
      }
      // Preserve any extra keys saved in scenario
      for (const [k, val] of Object.entries(scenario.variables || {})) {
        next[k] = val;
      }
      return { ...prev, ...next };
    });
    if (typeof scenario.systemInstruction === 'string') {
      setSystemInstruction(scenario.systemInstruction);
    }
    if (isValidLiveModel(scenario.model)) {
      setSelectedModel(scenario.model);
    }
    showToast?.(
      isHe ? `נטען תרחיש בדיקה: "${scenario.name}"` : `Loaded scenario: "${scenario.name}"`,
      'info'
    );
  };

  const openSaveScenarioForm = (baselineOutput?: string) => {
    setPendingBaselineForNewScenario(baselineOutput ?? null);
    setScenarioNameInput(
      isHe
        ? `תרחיש ${testScenarios.length + 1}`
        : `Scenario ${testScenarios.length + 1}`
    );
    setIsSavingScenario(true);
    requestAnimationFrame(() => {
      scenarioInputRef.current?.focus();
      scenarioInputRef.current?.select();
    });
  };

  const handleConfirmSaveScenario = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!onTestScenariosChange) return;
    const cleanName = scenarioNameInput.trim();
    if (!cleanName) return;

    const cleanVars: Record<string, string> = {};
    for (const v of detectedVariables) {
      cleanVars[v.key] = variableValues[v.key] || '';
    }
    // Also capture any non-empty variable values
    for (const [k, val] of Object.entries(variableValues)) {
      if (val.trim()) cleanVars[k] = val;
    }

    const newScenario: PromptTestScenario = {
      id: `scn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      variables: cleanVars,
      ...(systemInstruction.trim() ? { systemInstruction: systemInstruction.trim() } : {}),
      model: selectedModel,
      ...(pendingBaselineForNewScenario
        ? {
            baselineOutput: pendingBaselineForNewScenario,
            baselineUpdatedAt: new Date().toISOString(),
          }
        : {}),
      createdAt: new Date().toISOString(),
    };

    onTestScenariosChange([...testScenarios, newScenario]);
    setActiveScenarioId(newScenario.id);
    setIsSavingScenario(false);
    setScenarioNameInput('');
    setPendingBaselineForNewScenario(null);
    showToast?.(
      pendingBaselineForNewScenario
        ? (isHe ? `התרחיש "${cleanName}" נשמר יחד עם פלט Baseline` : `Saved "${cleanName}" with baseline output`)
        : (isHe ? `תרחיש הבדיקה "${cleanName}" נשמר` : `Saved test scenario "${cleanName}"`),
      'success'
    );
  };

  const handleUpdateActiveScenario = () => {
    if (!activeScenario || !onTestScenariosChange) return;
    const cleanVars: Record<string, string> = {};
    for (const v of detectedVariables) {
      cleanVars[v.key] = variableValues[v.key] || '';
    }
    for (const [k, val] of Object.entries(variableValues)) {
      if (val.trim()) cleanVars[k] = val;
    }

    const updated = testScenarios.map((s) =>
      s.id === activeScenario.id
        ? {
            ...s,
            variables: cleanVars,
            systemInstruction: systemInstruction.trim() || undefined,
            model: selectedModel,
          }
        : s
    );
    onTestScenariosChange(updated);
    showToast?.(
      isHe ? `התרחיש "${activeScenario.name}" עודכן` : `Updated scenario "${activeScenario.name}"`,
      'success'
    );
  };

  const handleDeleteScenario = (scenarioId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onTestScenariosChange) return;
    const target = testScenarios.find((s) => s.id === scenarioId);
    onTestScenariosChange(testScenarios.filter((s) => s.id !== scenarioId));
    if (activeScenarioId === scenarioId) {
      setActiveScenarioId(null);
    }
    if (target) {
      showToast?.(
        isHe ? `התרחיש "${target.name}" נמחק` : `Deleted scenario "${target.name}"`,
        'info'
      );
    }
  };

  const handlePinAsBaseline = (outputText: string, key: string) => {
    if (!onTestScenariosChange) return;
    if (!activeScenario) {
      openSaveScenarioForm(outputText);
      return;
    }
    const updated = testScenarios.map((s) =>
      s.id === activeScenario.id
        ? {
            ...s,
            baselineOutput: outputText,
            baselineUpdatedAt: new Date().toISOString(),
          }
        : s
    );
    onTestScenariosChange(updated);
    setPinnedBaselineKey(key);
    window.setTimeout(() => setPinnedBaselineKey(null), 2200);
    showToast?.(
      isHe
        ? `נקבע כ-Baseline עבור "${activeScenario.name}" — ניתן להשוות אליו לאחר כל עריכה`
        : `Pinned as Baseline for "${activeScenario.name}"`,
      'success'
    );
  };

  // --- Gemini Live Execution ---
  const executeLiveTest = async () => {
    const trimmed = resolvedPrompt.trim();
    if (!trimmed) {
      setErrorMsg(isHe ? 'כתוב תוכן לפרומפט לפני ההרצה.' : 'Write some prompt content before running.');
      return;
    }

    setErrorMsg(null);
    setIsRunning(true);

    try {
      const customKey = localStorage.getItem('promptvault_gemini_key') || '';
      const res = await apiFetch('/api/gemini/live-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(customKey ? { 'x-gemini-api-key': customKey } : {}),
        },
        body: JSON.stringify({
          prompt: trimmed,
          model: selectedModel,
          thinkingLevel,
          systemInstruction: systemInstruction.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || (isHe ? 'שגיאה בהרצת הבדיקה מול Gemini' : 'Failed to run Gemini test'));
      }

      const replyText = String(data.text || '').trim();
      const nextRunNumber = (runs[0]?.runNumber || 0) + 1;
      const newRun: TestRunRecord = {
        id: `run_${Date.now()}`,
        runNumber: nextRunNumber,
        resolvedPrompt: trimmed,
        messages: [
          { role: 'user', content: trimmed },
          { role: 'assistant', content: replyText || (isHe ? '(תגובה ריקה מהמודל)' : '(Empty model response)') },
        ],
        model: data.model || selectedModel,
        latencyMs: Number(data.latencyMs) || 0,
        estimatedOutputTokens: Number(data.estimatedOutputTokens) || 0,
        timestamp: new Date().toLocaleTimeString(isHe ? 'he-IL' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        ...(activeScenario ? { scenarioId: activeScenario.id, scenarioName: activeScenario.name } : {}),
      };

      setRuns((prev) => [newRun, ...prev].slice(0, 8));
      setActiveRunId(newRun.id);
      if (!isCompareOpen) {
        scrollToLatestOutput();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || (isHe ? 'אירעה שגיאה בתקשורת עם Gemini' : 'Failed to contact Gemini'));
    } finally {
      setIsRunning(false);
    }
  };

  const executeFollowUp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const followUp = followUpInput.trim();
    if (!followUp || !activeRun || isRunning) return;

    const updatedMessages: TestMessage[] = [
      ...activeRun.messages,
      { role: 'user', content: followUp },
    ];

    setFollowUpInput('');
    setErrorMsg(null);
    setIsRunning(true);

    setRuns((prev) =>
      prev.map((r) => (r.id === activeRun.id ? { ...r, messages: updatedMessages } : r))
    );
    scrollToLatestOutput();

    try {
      const customKey = localStorage.getItem('promptvault_gemini_key') || '';
      const res = await apiFetch('/api/gemini/live-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(customKey ? { 'x-gemini-api-key': customKey } : {}),
        },
        body: JSON.stringify({
          messages: updatedMessages,
          model: selectedModel,
          thinkingLevel,
          systemInstruction: systemInstruction.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || (isHe ? 'שגיאה בשליחת הודעת המשך' : 'Follow-up request failed'));
      }

      const replyText = String(data.text || '').trim();
      setRuns((prev) =>
        prev.map((r) =>
          r.id === activeRun.id
            ? {
                ...r,
                messages: [
                  ...updatedMessages,
                  { role: 'assistant', content: replyText || (isHe ? '(תגובה ריקה)' : '(Empty response)') },
                ],
                latencyMs: Number(data.latencyMs) || r.latencyMs,
                estimatedOutputTokens: Number(data.estimatedOutputTokens) || r.estimatedOutputTokens,
              }
            : r
        )
      );
      scrollToLatestOutput();
    } catch (err: any) {
      setErrorMsg(err?.message || (isHe ? 'שגיאה בשליחת הודעת המשך' : 'Follow-up error'));
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopyResponse = async (text: string, key: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedMsgKey(key);
      window.setTimeout(() => setCopiedMsgKey(null), 1800);
      showToast?.(isHe ? 'התשובה הועתקה ללוח' : 'Response copied to clipboard', 'success');
    }
  };

  const handleSaveAsExample = (text: string, key: string) => {
    if (!onSaveExampleOutput) return;
    onSaveExampleOutput(text);
    setSavedOutputKey(key);
    window.setTimeout(() => setSavedOutputKey(null), 2200);
    showToast?.(
      isHe ? 'הפלט נשמר בשדה "תוצאה לדוגמה" של הפרומפט' : 'Saved as Sample Output on this prompt',
      'success'
    );
  };

  const activeModelMeta = LIVE_TEST_MODELS.find((m) => m.id === selectedModel) || LIVE_TEST_MODELS[0];

  return (
    <section
      aria-label={isHe ? 'בדיקה חיה ב-Gemini' : 'Live Gemini Test Pane'}
      className="flex flex-col h-full bg-white dark:bg-[#111114] border border-slate-200/90 dark:border-white/10 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden"
    >
      {/* Clean Single-Row Header */}
      <div className="px-3.5 sm:px-4 py-3 sm:py-3.5 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {isHe ? 'בדיקה חיה ב-Gemini' : 'Live Gemini Test'}
            </h3>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex items-center gap-1.5 mt-0.5 truncate">
            <span className="truncate">{isHe ? activeModelMeta.labelHe : activeModelMeta.labelEn}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">~{inputMetrics.estimatedTokens.toLocaleString()} {isHe ? 'טוקנים' : 'tokens'}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Collapsible Advanced Settings Trigger */}
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            aria-expanded={showAdvanced}
            className={`min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-xl border transition-colors ${
              showAdvanced || systemInstruction.trim() || selectedModel !== 'gemini-helium' || thinkingLevel !== 'auto'
                ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
            title={isHe ? 'פרמטרים מתקדמים (מודל, עומק חשיבה והנחיית מערכת)' : 'Advanced model settings'}
            aria-label={isHe ? 'פרמטרים מתקדמים' : 'Advanced settings'}
          >
            <SlidersHorizontal className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>

          {runs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRuns([]);
                setActiveRunId(null);
                setIsCompareOpen(false);
                setErrorMsg(null);
              }}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              title={isHe ? 'נקה היסטוריית בדיקות' : 'Clear test runs'}
              aria-label={isHe ? 'נקה היסטוריית בדיקות' : 'Clear test runs'}
            >
              <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          )}

          {/* Primary Run Button */}
          <button
            type="button"
            onClick={executeLiveTest}
            disabled={isRunning || !promptContent.trim()}
            className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap active:scale-95"
          >
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
            )}
            <span>{isRunning ? (isHe ? 'מריץ...' : 'Running...') : (isHe ? 'הרץ בדיקה' : 'Run Test')}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="hidden xl:inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              title={isHe ? 'סגור חלונית בדיקה חיה' : 'Close test pane'}
              aria-label={isHe ? 'סגור חלונית בדיקה חיה' : 'Close test pane'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Advanced Controls Drawer (Tucked Cleanly Until Needed) */}
      <AnimatePresence initial={false}>
        {showAdvanced && (
          <motion.div
            key="live-test-advanced"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-b border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02] shrink-0"
          >
            <div className="p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {isHe ? 'מודל Gemini' : 'Gemini Model'}
                  </span>
                  <select
                    value={selectedModel}
                    onChange={(e) => {
                      const nextModel = e.target.value as LiveTestModelId;
                      setSelectedModel(nextModel);
                      if (nextModel === 'gemini-4-hydrogen' && thinkingLevel === 'minimal') {
                        setThinkingLevel('low');
                      }
                      if (nextModel === 'gemini-3.5-flash-lite' && thinkingLevel !== 'auto' && thinkingLevel !== 'minimal') {
                        setThinkingLevel('auto');
                      }
                    }}
                    className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-indigo-500/40"
                  >
                    {LIVE_TEST_MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="dark:bg-[#1a1a1f]">
                        {isHe ? m.labelHe : m.labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {isHe ? 'עומק חשיבה' : 'Reasoning Depth'}
                  </span>
                  <select
                    value={thinkingLevel}
                    onChange={(e) => setThinkingLevel(e.target.value as ThinkingLevelOption)}
                    className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-indigo-500/40"
                  >
                    <option value="auto" className="dark:bg-[#1a1a1f]">{isHe ? 'ברירת מחדל (אוטומטי)' : 'Auto (Default)'}</option>
                    {selectedModel !== 'gemini-4-hydrogen' && (
                      <option value="minimal" className="dark:bg-[#1a1a1f]">{isHe ? 'מינימלי (תגובה מיידית)' : 'Minimal (Fastest)'}</option>
                    )}
                    {selectedModel !== 'gemini-3.5-flash-lite' && (
                      <>
                        <option value="low" className="dark:bg-[#1a1a1f]">{isHe ? 'מהיר (Low)' : 'Low'}</option>
                        <option value="medium" className="dark:bg-[#1a1a1f]">{isHe ? 'מאוזן (Medium)' : 'Medium'}</option>
                        <option value="high" className="dark:bg-[#1a1a1f]">{isHe ? 'מעמיק (High)' : 'High'}</option>
                      </>
                    )}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {isHe ? 'הנחיית מערכת (אופציונלי)' : 'System Instruction (Optional)'}
                </span>
                <textarea
                  rows={2}
                  value={systemInstruction}
                  onChange={(e) => setSystemInstruction(e.target.value)}
                  placeholder={isHe ? 'לדוגמה: ענה בקצרה ובעברית מקצועית בלבד...' : 'e.g., Answer concisely in bullet points...'}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
                  dir="auto"
                />
              </label>

              {detectedVariables.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowResolvedPreview((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showResolvedPreview ? (isHe ? 'הסתר תצוגה מקדימה של הפרומפט הסופי' : 'Hide resolved preview') : (isHe ? 'הצג את הפרומפט הסופי לאחר החלפת משתנים' : 'Preview resolved prompt')}</span>
                </button>
              )}

              {showResolvedPreview && (
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#16161a] border border-slate-200 dark:border-white/10 text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap max-h-32 overflow-y-auto font-mono" dir="auto">
                  {resolvedPrompt}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Saved Test Scenarios & Auto-Detected Variables Strip */}
      {(detectedVariables.length > 0 || testScenarios.length > 0 || isSavingScenario || onTestScenariosChange) && (
        <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.015] shrink-0 space-y-2.5">
          {/* Compact Saved Scenarios Row */}
          {onTestScenariosChange && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 py-0.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                    <Bookmark className="w-3 h-3" />
                    <span>{isHe ? 'תרחישים:' : 'Scenarios:'}</span>
                  </span>

                  {testScenarios.length === 0 ? (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                      {isHe ? 'שמור ערכי בדיקה לשימוש חוזר' : 'Save variable presets for 1-click re-runs'}
                    </span>
                  ) : (
                    testScenarios.map((scn) => {
                      const isSelected = scn.id === activeScenarioId;
                      return (
                        <div
                          key={scn.id}
                          onClick={() => handleSelectScenario(scn)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectScenario(scn);
                            }
                          }}
                          className={`group min-h-[40px] sm:min-h-[30px] inline-flex items-center gap-1.5 ps-3 sm:ps-2.5 pe-1.5 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 select-none ${
                            isSelected
                              ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700'
                              : 'bg-white dark:bg-[#18181d] text-slate-600 dark:text-slate-300 border-slate-200/90 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                          title={
                            scn.baselineOutput
                              ? (isHe ? `${scn.name} (כולל פלט Baseline להשוואה)` : `${scn.name} (has saved Baseline)`)
                              : scn.name
                          }
                        >
                          <span className="max-w-[120px] truncate">{scn.name}</span>
                          {scn.baselineOutput && (
                            <Flag className="w-3 h-3 sm:w-2.5 sm:h-2.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleDeleteScenario(scn.id, e)}
                            className="min-w-[32px] min-h-[32px] sm:min-w-[20px] sm:min-h-[20px] flex items-center justify-center rounded-lg sm:rounded hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 opacity-80 sm:opacity-70 group-hover:opacity-100 transition-opacity"
                            aria-label={isHe ? `מחק תרחיש ${scn.name}` : `Delete scenario ${scn.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5 sm:w-2.5 sm:h-2.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {activeScenario && isActiveScenarioDirty && (
                    <button
                      type="button"
                      onClick={handleUpdateActiveScenario}
                      className="min-h-[40px] sm:min-h-[30px] inline-flex items-center gap-1 px-2.5 sm:px-2 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      <span>{isHe ? 'עדכן' : 'Update'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      isSavingScenario ? setIsSavingScenario(false) : openSaveScenarioForm()
                    }
                    className="min-h-[40px] sm:min-h-[30px] inline-flex items-center gap-1 px-2.5 sm:px-2 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                    <span>{isHe ? 'שמור תרחיש' : 'Save preset'}</span>
                  </button>
                </div>
              </div>

              {/* Compact Inline Save Scenario Input */}
              <AnimatePresence initial={false}>
                {isSavingScenario && (
                  <motion.form
                    key="save-scenario-form"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    onSubmit={handleConfirmSaveScenario}
                    className="overflow-hidden"
                  >
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <input
                        ref={scenarioInputRef}
                        type="text"
                        value={scenarioNameInput}
                        onChange={(e) => setScenarioNameInput(e.target.value)}
                        placeholder={
                          pendingBaselineForNewScenario
                            ? (isHe ? 'שם לתרחיש + Baseline (לדוגמה: לקוח B2B)...' : 'Scenario + Baseline name...')
                            : (isHe ? 'שם לתרחיש (לדוגמה: לקוח B2B, טון קצר)...' : 'Scenario name (e.g., B2B Lead)...')
                        }
                        className="flex-1 min-w-0 min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-xl bg-white dark:bg-[#1a1a1f] border border-indigo-300 dark:border-indigo-700 text-sm sm:text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                        dir="auto"
                      />
                      <button
                        type="submit"
                        disabled={!scenarioNameInput.trim()}
                        className="min-h-[44px] sm:min-h-[34px] px-3.5 sm:px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold transition-colors shrink-0"
                      >
                        {isHe ? 'שמור' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSavingScenario(false);
                          setPendingBaselineForNewScenario(null);
                        }}
                        className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors shrink-0"
                        aria-label={isHe ? 'ביטול' : 'Cancel'}
                      >
                        <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Auto-Detected Inline Variable Inputs */}
          {detectedVariables.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>
                  {isHe ? `משתני בדיקה (${detectedVariables.length})` : `Test Variables (${detectedVariables.length})`}
                </span>
                <span className="hidden sm:inline text-[10px] text-slate-400">
                  {isHe ? 'Ctrl/⌘ + Enter להרצה' : 'Ctrl/⌘ + Enter to run'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:max-h-36 sm:overflow-y-auto">
                {detectedVariables.map((v) => (
                  <input
                    key={v.key}
                    type="text"
                    value={variableValues[v.key] || ''}
                    onChange={(e) =>
                      setVariableValues((prev) => ({ ...prev, [v.key]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        executeLiveTest();
                      }
                    }}
                    placeholder={v.label || v.key}
                    aria-label={v.label || v.key}
                    className="w-full min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-2 sm:py-1.5 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200 dark:border-white/10 text-sm sm:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/40"
                    dir="auto"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Iteration Switcher & Before/After Compare Toggle Strip */}
      {(runs.length > 1 || canCompare) && (
        <div className="px-3.5 sm:px-4 py-2 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap shrink-0 bg-white dark:bg-[#111114]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-strip-x min-w-0 flex-1">
            {runs.map((r) => {
              const isActive = activeRun?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveRunId(r.id)}
                  className={`min-h-[42px] sm:min-h-[30px] px-3 sm:px-2.5 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                  }`}
                >
                  {isHe ? `ריצה #${r.runNumber}` : `Run #${r.runNumber}`}
                  {r.scenarioName ? ` · ${r.scenarioName}` : ` · ${r.timestamp}`}
                </button>
              );
            })}
          </div>

          {canCompare && (
            <button
              type="button"
              onClick={() => setIsCompareOpen((v) => !v)}
              className={`min-h-[42px] sm:min-h-[32px] inline-flex items-center gap-1.5 px-3 sm:px-2.5 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 active:scale-95 ${
                isCompareOpen
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-white dark:bg-[#18181d] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:bg-slate-50 dark:hover:bg-white/5'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>
                {isCompareOpen
                  ? (isHe ? 'סגור השוואה' : 'Exit Diff')
                  : activeScenario?.baselineOutput
                    ? (isHe ? 'השווה ל-Baseline' : 'Compare Baseline')
                    : (isHe ? 'השווה פלטים' : 'Compare Runs')}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Diff Comparison Controls Strip (Only visible when Compare mode is active) */}
      {isCompareOpen && resolvedComparison && (
        <div className="px-4 py-2 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/90 dark:bg-white/[0.025] flex items-center justify-between gap-2 flex-wrap text-[11px] shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              {isHe ? 'מול:' : 'Against:'}
            </span>
            <select
              value={
                resolvedComparison.mode === 'baseline'
                  ? 'baseline'
                  : resolvedComparison.compareRunId || 'auto'
              }
              onChange={(e) => setCompareTarget(e.target.value)}
              className="px-2 py-1 rounded-lg bg-white dark:bg-[#1a1a1f] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100 font-semibold text-[11px] outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              {activeScenario?.baselineOutput && (
                <option value="baseline" className="dark:bg-[#1a1a1f]">
                  {isHe ? `Baseline שמור (${activeScenario.name})` : `Saved Baseline (${activeScenario.name})`}
                </option>
              )}
              {otherRuns.map((r) => (
                <option key={r.id} value={r.id} className="dark:bg-[#1a1a1f]">
                  {isHe ? `ריצה #${r.runNumber} (${r.timestamp})` : `Run #${r.runNumber} (${r.timestamp})`}
                </option>
              ))}
            </select>

            {/* Word-Level Change Summary */}
            <div className="flex items-center gap-1.5 font-mono tabular-nums">
              {resolvedComparison.addedWords === 0 && resolvedComparison.removedWords === 0 ? (
                <span className="text-slate-500 dark:text-slate-400 font-sans font-semibold">
                  {isHe ? 'פלט זהה' : 'Identical'}
                </span>
              ) : (
                <>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    +{resolvedComparison.addedWords}
                  </span>
                  <span className="text-rose-600 dark:text-rose-400 font-bold">
                    -{resolvedComparison.removedWords}
                  </span>
                </>
              )}
              {resolvedComparison.latencyDeltaMs !== null && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-white/20">·</span>
                  <span
                    className={
                      resolvedComparison.latencyDeltaMs <= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    {resolvedComparison.latencyDeltaMs > 0 ? '+' : ''}
                    {(resolvedComparison.latencyDeltaMs / 1000).toFixed(2)}s
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Split vs Unified Diff Toggle */}
          <div className="inline-flex items-center p-0.5 rounded-xl sm:rounded-lg bg-slate-200/70 dark:bg-white/[0.07] border border-slate-200/80 dark:border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setDiffLayout('split')}
              className={`min-h-[40px] sm:min-h-[28px] inline-flex items-center gap-1 px-2.5 sm:px-2 py-1 rounded-lg sm:rounded-md text-xs sm:text-[11px] font-semibold transition-colors ${
                diffLayout === 'split'
                  ? 'bg-white dark:bg-[#1a1a1f] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
              title={isHe ? 'תצוגה צד לצד' : 'Side-by-side diff'}
            >
              <Columns2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              <span>{isHe ? 'צד לצד' : 'Split'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDiffLayout('unified')}
              className={`min-h-[40px] sm:min-h-[28px] inline-flex items-center gap-1 px-2.5 sm:px-2 py-1 rounded-lg sm:rounded-md text-xs sm:text-[11px] font-semibold transition-colors ${
                diffLayout === 'unified'
                  ? 'bg-white dark:bg-[#1a1a1f] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
              title={isHe ? 'תצוגת שינויים מאוחדת' : 'Unified inline diff'}
            >
              <AlignJustify className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              <span>{isHe ? 'מאוחד' : 'Unified'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Output Viewport */}
      <div
        ref={outputScrollRef}
        className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 bg-slate-50/40 dark:bg-[#0d0d10]"
      >
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Side-by-Side / Unified Before-After Output Diff View */}
        {isCompareOpen && resolvedComparison ? (
          diffLayout === 'split' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Before Column */}
              <div className="rounded-2xl bg-white dark:bg-[#16161a] border border-slate-200/90 dark:border-white/10 overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 border-b border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-slate-600 dark:text-slate-300 truncate">
                    {isHe ? 'לפני' : 'Before'} · {resolvedComparison.beforeLabel}
                  </span>
                </div>
                <div
                  className="p-3.5 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words select-text"
                  dir="auto"
                >
                  {resolvedComparison.parts.map((part, idx) => {
                    if (part.added) return null;
                    if (part.removed) {
                      return (
                        <mark
                          key={idx}
                          className="bg-rose-100/90 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 line-through decoration-rose-400/80 rounded px-0.5"
                        >
                          {part.value}
                        </mark>
                      );
                    }
                    return <span key={idx}>{part.value}</span>;
                  })}
                </div>
              </div>

              {/* After Column */}
              <div className="rounded-2xl bg-white dark:bg-[#16161a] border border-indigo-200/80 dark:border-indigo-900/60 overflow-hidden flex flex-col">
                <div className="px-3.5 py-2 border-b border-indigo-100/80 dark:border-indigo-900/40 bg-indigo-50/40 dark:bg-indigo-950/20 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-indigo-700 dark:text-indigo-300 truncate">
                    {isHe ? 'אחרי' : 'After'} · {resolvedComparison.afterLabel}
                  </span>
                </div>
                <div
                  className="p-3.5 text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words select-text"
                  dir="auto"
                >
                  {resolvedComparison.parts.map((part, idx) => {
                    if (part.removed) return null;
                    if (part.added) {
                      return (
                        <mark
                          key={idx}
                          className="bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 rounded px-0.5"
                        >
                          {part.value}
                        </mark>
                      );
                    }
                    return <span key={idx}>{part.value}</span>;
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Unified Inline Diff Card */
            <div className="rounded-2xl bg-white dark:bg-[#16161a] border border-slate-200/90 dark:border-white/10 overflow-hidden">
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                <span className="truncate">
                  {resolvedComparison.beforeLabel} → {resolvedComparison.afterLabel}
                </span>
              </div>
              <div
                className="p-4 text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words select-text"
                dir="auto"
              >
                {resolvedComparison.parts.map((part, idx) => {
                  if (part.added) {
                    return (
                      <ins
                        key={idx}
                        className="no-underline bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 rounded px-0.5"
                      >
                        {part.value}
                      </ins>
                    );
                  }
                  if (part.removed) {
                    return (
                      <del
                        key={idx}
                        className="bg-rose-100/90 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 line-through decoration-rose-400/80 rounded px-0.5"
                      >
                        {part.value}
                      </del>
                    );
                  }
                  return <span key={idx}>{part.value}</span>;
                })}
              </div>
            </div>
          )
        ) : !activeRun && !isRunning ? (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6 py-8">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-3">
              <Play className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              {activeScenario
                ? (isHe ? `מוכן להרצת "${activeScenario.name}"` : `Ready to run "${activeScenario.name}"`)
                : (isHe ? 'בדוק את הטיוטה בלי לצאת מהעורך' : 'Test your draft without leaving the editor')}
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed mb-4">
              {activeScenario?.baselineOutput
                ? (isHe
                    ? 'לתרחיש זה יש פלט Baseline שמור — הרץ בדיקה כדי להשוות מיד מה השתנה לאחר העריכה.'
                    : 'This scenario has a saved Baseline — run a test to immediately diff what changed.')
                : (isHe
                    ? 'שמור תרחישי בדיקה לשימוש חוזר, הרץ מול Gemini והשווה שינויים בין ריצות צד לצד.'
                    : 'Save reusable test scenarios, run live against Gemini, and diff outputs side by side.')}
            </p>
            <button
              type="button"
              disabled={!promptContent.trim()}
              onClick={executeLiveTest}
              className="min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isHe ? 'הרץ את הטיוטה עכשיו' : 'Run current draft'}</span>
            </button>
          </div>
        ) : (
          <>
            {activeRun && (
              <div className="space-y-3">
                {/* Run Telemetry Strip (Clean Unboxed Metadata) */}
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums px-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {isHe ? `ריצה #${activeRun.runNumber}` : `Run #${activeRun.runNumber}`}
                    </span>
                    {activeRun.scenarioName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                          {activeRun.scenarioName}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{activeRun.model}</span>
                    {activeRun.latencyMs > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{(activeRun.latencyMs / 1000).toFixed(2)}s</span>
                      </>
                    )}
                    {activeRun.estimatedOutputTokens > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">~{activeRun.estimatedOutputTokens} {isHe ? 'טוקנים' : 'tok'}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Conversation / Output Turns */}
                {activeRun.messages.map((msg, idx) => {
                  const key = `${activeRun.id}_${idx}`;
                  if (msg.role === 'user') {
                    if (idx === 0) {
                      return (
                        <details
                          key={key}
                          className="group rounded-2xl bg-white dark:bg-[#16161a] border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-xs"
                        >
                          <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400 font-semibold select-none">
                            <span className="truncate">
                              {isHe ? 'הפרומפט שנשלח:' : 'Prompt sent:'}{' '}
                              <span className="text-slate-700 dark:text-slate-200 font-normal">
                                {msg.content.slice(0, 72)}
                                {msg.content.length > 72 ? '…' : ''}
                              </span>
                            </span>
                            <ChevronDown className="w-3.5 h-3.5 shrink-0 transition-transform group-open:rotate-180" />
                          </summary>
                          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-white/10 text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed" dir="auto">
                            {msg.content}
                          </div>
                        </details>
                      );
                    }
                    return (
                      <div
                        key={key}
                        className="ms-6 rounded-2xl bg-indigo-600 text-white px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap"
                        dir="auto"
                      >
                        {msg.content}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={key}
                      className="rounded-2xl bg-white dark:bg-[#16161a] border border-slate-200/90 dark:border-white/10 p-4 space-y-3"
                    >
                      <div
                        className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words select-text"
                        dir="auto"
                      >
                        {msg.content}
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleCopyResponse(msg.content, key)}
                            className="min-h-[42px] sm:min-h-[30px] inline-flex items-center gap-1.5 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                          >
                            {copiedMsgKey === key ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  {isHe ? 'הועתק' : 'Copied'}
                                </span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>{isHe ? 'העתק' : 'Copy'}</span>
                              </>
                            )}
                          </button>

                          {onTestScenariosChange && idx === 1 && (
                            <button
                              type="button"
                              onClick={() => handlePinAsBaseline(msg.content, key)}
                              className="min-h-[42px] sm:min-h-[30px] inline-flex items-center gap-1.5 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                              title={
                                activeScenario
                                  ? (isHe ? `שמור תוצאה זו כ-Baseline עבור "${activeScenario.name}"` : `Pin as Baseline for "${activeScenario.name}"`)
                                  : (isHe ? 'שמור כתרחיש בדיקה חדש עם פלט זה כ-Baseline' : 'Save as new scenario with this output as Baseline')
                              }
                            >
                              {pinnedBaselineKey === key ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                  <span>{isHe ? 'נקבע כ-Baseline' : 'Pinned'}</span>
                                </>
                              ) : (
                                <>
                                  <Flag className="w-3.5 h-3.5" />
                                  <span>
                                    {activeScenario
                                      ? (isHe ? 'קבע כ-Baseline' : 'Set Baseline')
                                      : (isHe ? 'שמור כ-Baseline' : 'Save Baseline')}
                                  </span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {onSaveExampleOutput && (
                          <button
                            type="button"
                            onClick={() => handleSaveAsExample(msg.content, key)}
                            className="min-h-[42px] sm:min-h-[30px] inline-flex items-center gap-1.5 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                          >
                            {savedOutputKey === key ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  {isHe ? 'נשמר כדוגמה' : 'Saved'}
                                </span>
                              </>
                            ) : (
                              <>
                                <BookmarkCheck className="w-3.5 h-3.5" />
                                <span>{isHe ? 'שמור כפלט לדוגמה' : 'Save as sample'}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {isRunning && (
              <div className="rounded-2xl bg-white dark:bg-[#16161a] border border-indigo-200/80 dark:border-indigo-800/50 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{isHe ? 'Gemini מעבד את הפרומפט...' : 'Gemini is generating...'}</span>
                  </span>
                  <span className="font-mono text-[11px]">{(elapsedMs / 1000).toFixed(1)}s</span>
                </div>
                <div className="space-y-2 animate-pulse" aria-hidden="true">
                  <div className="h-3 rounded bg-slate-200/80 dark:bg-white/10 w-11/12" />
                  <div className="h-3 rounded bg-slate-200/80 dark:bg-white/10 w-4/5" />
                  <div className="h-3 rounded bg-slate-200/80 dark:bg-white/10 w-2/3" />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Follow-Up Test Input (Visible once a test run exists and not in diff mode) */}
      {activeRun && !isCompareOpen && (
        <form
          onSubmit={executeFollowUp}
          className="p-3 border-t border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111114] flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={followUpInput}
            onChange={(e) => setFollowUpInput(e.target.value)}
            disabled={isRunning}
            placeholder={isHe ? 'שלח הודעת המשך לבדיקת השיחה...' : 'Send a follow-up test message...'}
            className="flex-1 min-w-0 px-3 py-2.5 sm:py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/40"
            dir="auto"
          />
          <button
            type="submit"
            disabled={isRunning || !followUpInput.trim()}
            className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white transition-colors shrink-0"
            title={isHe ? 'שלח הודעת המשך' : 'Send follow-up'}
            aria-label={isHe ? 'שלח הודעת המשך' : 'Send follow-up'}
          >
            <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </form>
      )}
    </section>
  );
};
