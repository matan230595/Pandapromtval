import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  Position,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  Prompt,
  SavedWorkflowChain,
  WorkflowStep,
  WorkflowStepRunResult,
  WorkflowRunRecord,
  ChainModelId,
  ChainThinkingLevel,
} from '../types';
import {
  downloadWorkflowChainPdf,
  downloadWorkflowRunPdf,
} from '../utils/workflowPdfExport';
import {
  Play,
  Square,
  Plus,
  Trash2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  Sliders,
  History,
  GitBranch,
  ListOrdered,
  BookOpen,
  Sparkles,
  Save,
  RotateCcw,
  Clock,
  AlertCircle,
  CheckCircle2,
  Loader2,
  FolderPlus,
  Layers,
  FileDown,
  CopyPlus,
  Activity,
  Gauge,
  Timer,
  X,
  MoreHorizontal,
  Edit3,
} from 'lucide-react';

const ANALYSIS_PANEL_VARIANTS = {
  hidden: {
    opacity: 0,
    height: 0,
    y: -10,
    scale: 0.985,
    transition: {
      height: { duration: 0.24, ease: [0.4, 0, 0.2, 1] as const },
      opacity: { duration: 0.16 },
      scale: { duration: 0.18 },
    },
  },
  visible: {
    opacity: 1,
    height: 'auto',
    y: 0,
    scale: 1,
    transition: {
      height: { type: 'spring' as const, stiffness: 340, damping: 32 },
      opacity: { duration: 0.22 },
      y: { type: 'spring' as const, stiffness: 380, damping: 30 },
      scale: { type: 'spring' as const, stiffness: 380, damping: 30 },
      staggerChildren: 0.045,
      delayChildren: 0.04,
    },
  },
};

const SETTINGS_PANEL_VARIANTS = {
  hidden: {
    opacity: 0,
    height: 0,
    y: -6,
    transition: {
      height: { duration: 0.2, ease: [0.4, 0, 0.2, 1] as const },
      opacity: { duration: 0.14 },
    },
  },
  visible: {
    opacity: 1,
    height: 'auto',
    y: 0,
    transition: {
      height: { type: 'spring' as const, stiffness: 380, damping: 34 },
      opacity: { duration: 0.2 },
      staggerChildren: 0.04,
      delayChildren: 0.03,
    },
  },
};

const PANEL_CHILD_VARIANTS = {
  hidden: { opacity: 0, y: 8, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 420, damping: 30 },
  },
};

const CHAINS_STORAGE_KEY = 'promptvault_chains_v2';
const RUNS_STORAGE_KEY = 'promptvault_chain_runs_v2';

const MODEL_OPTIONS: Array<{ id: ChainModelId; label: string; hint: string }> = [
  { id: 'gemini-helium', label: 'Gemini Flash (מהיר ומאוזן)', hint: 'מומלץ לרוב השלבים' },
  { id: 'gemini-4-hydrogen', label: 'Gemini Pro (עומק וחשיבה)', hint: 'לשלבי ניתוח, קוד ואסטרטגיה' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini Flash Lite (חסכוני)', hint: 'לסיכום, תיוג ועיצוב מהיר' },
];

const THINKING_OPTIONS: Array<{ id: ChainThinkingLevel; label: string }> = [
  { id: 'auto', label: 'אוטומטי' },
  { id: 'minimal', label: 'מינימלי (הכי מהיר)' },
  { id: 'low', label: 'נמוך' },
  { id: 'medium', label: 'בינוני' },
  { id: 'high', label: 'גבוה (עמוק)' },
];

const STARTER_CHAINS: SavedWorkflowChain[] = [
  {
    id: 'preset-research-linkedin',
    name: 'מחקר נושא -> תקציר -> פוסט לינקדאין',
    description: 'לוקח רעיון או נושא גולמי, מזקק תובנות מפתח ומפיק פוסט לינקדאין מוכן לפרסום.',
    defaultInput: 'כיצד צוותי פיתוח קטנים יכולים להטמיע תהליכי Prompt Engineering בלי להאט את קצב השחרור',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    steps: [
      {
        id: 'step-rl-1',
        title: 'מיפוי 5 תובנות עומק וזוויות לא צפויות',
        promptTemplate:
          'פעל כאנליסט טכנולוגיה ואסטרטג תוכן בכיר.\nנתח את הנושא הבא:\n{{input}}\n\nהפק 5 תובנות עומק מעשיות (לא קלישאות), כולל דוגמה קונקרטית וטעות נפוצה אחת שצוותים עושים. הצג כרשימה ממוספרת ותמציתית בעברית.',
        model: 'gemini-helium',
        thinkingLevel: 'low',
      },
      {
        id: 'step-rl-2',
        title: 'זיקוק למסר חד ו-3 פתיחות (Hooks)',
        promptTemplate:
          'על בסיס התובנות מהשלב הקודם:\n{{prev_output}}\n\nבחר את התובנה החזקה ביותר, נסח מסר מרכזי אחד במשפט אחד חד, וכתוב 3 אפשרויות לפתיחה (Hook) שעוצרת גלילה בלינקדאין.',
        model: 'gemini-helium',
        thinkingLevel: 'minimal',
      },
      {
        id: 'step-rl-3',
        title: 'כתיבת פוסט לינקדאין מלא ומוכן לפרסום',
        promptTemplate:
          'בהתבסס על החומרים הבאים:\n\nתובנות מקור:\n{{step_1}}\n\nמסר ופתיחות:\n{{prev_output}}\n\nכתוב פוסט לינקדאין אותנטי, חד וקריא (עד 220 מילים) עם פסקאות קצרות, רשימת 3 צעדים פרקטיים ושאלת דיון בסיום. ללא אימוג׳ים מוגזמים וללא קלישאות AI.',
        model: 'gemini-helium',
        thinkingLevel: 'auto',
      },
    ],
  },
  {
    id: 'preset-spec-code-qa',
    name: 'אפיון פיצ׳ר -> קוד TypeScript -> בדיקות QA',
    description: 'ממיר דרישה עסקית לארכיטקטורה נקייה, מימוש TypeScript וסט בדיקות קצה.',
    defaultInput: 'רכיב ניהול הרשאות Rate Limiter ל-API עם חלון זמן מתגלגל והחזרת Retry-After מדויק',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    steps: [
      {
        id: 'step-scq-1',
        title: 'אפיון טכני ומקרי קצה',
        promptTemplate:
          'פעל כארכיטקט תוכנה בכיר. קבל את דרישת הפיצ׳ר הבאה:\n{{input}}\n\nהחזר אפיון תמציתי הכולל: 1) חוזי API/טיפוסים, 2) 4 מקרי קצה קריטיים, 3) דרישות אבטחה וביצועים.',
        model: 'gemini-4-hydrogen',
        thinkingLevel: 'low',
      },
      {
        id: 'step-scq-2',
        title: 'מימוש TypeScript נקי ומוכן לפרודקשן',
        promptTemplate:
          'בהתבסס על האפיון הטכני הבא:\n{{prev_output}}\n\nכתוב מימוש TypeScript מלא, Type-Safe, קריא ונטול תלויות מיותרות, כולל טיפול מלא בשגיאות וטיפוסי החזרה ברורים.',
        model: 'gemini-4-hydrogen',
        thinkingLevel: 'medium',
      },
      {
        id: 'step-scq-3',
        title: 'מטריצת בדיקות QA ו-Unit Tests',
        promptTemplate:
          'בדוק את הקוד שנכתב בשלב הקודם:\n{{prev_output}}\n\nכתוב סט בדיקות Vitest/Jest ממוקד המכסה: Happy path, מקרי קצה, עומס/גבולות, וטיפול בקלט לא תקין. ציין בקצרה אם זיהית באג פוטנציאלי.',
        model: 'gemini-helium',
        thinkingLevel: 'low',
      },
    ],
  },
  {
    id: 'preset-copy-funnel',
    name: 'תובנת לקוח -> דף נחיתה -> רצף אימיילים',
    description: 'יוצר מסרים ממירים למוצר חדש ומייצר מיד דף נחיתה ו-3 אימיילים להמרה.',
    defaultInput: 'אפליקציית SaaS לניהול וסנכרון פרומפטים עבור צוותי מוצר ושיווק עם בדיקות חיות וגרסאות',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    steps: [
      {
        id: 'step-cf-1',
        title: 'מיפוי כאבי לקוח והצעת ערך',
        promptTemplate:
          'נתח את המוצר הבא:\n{{input}}\n\nהפק: קהל יעד ראשי, 3 כאבים דחופים, הצעת ערך מרכזית (Value Proposition) ו-3 התנגדויות נפוצות + מענה חד לכל אחת.',
        model: 'gemini-helium',
        thinkingLevel: 'minimal',
      },
      {
        id: 'step-cf-2',
        title: 'קופי מלא לחלק העליון של דף נחיתה',
        promptTemplate:
          'על סמך המיפוי מהשלב הקודם:\n{{prev_output}}\n\nכתוב קופי חד וממיר לדף נחיתה: כותרת ראשית (H1), תת-כותרת, טקסט CTA, ו-3 בלוקים של תועלת (כותרת + 2 שורות לכל אחד).',
        model: 'gemini-helium',
        thinkingLevel: 'auto',
      },
      {
        id: 'step-cf-3',
        title: 'רצף 3 אימיילים להצטרפות (Onboarding)',
        promptTemplate:
          'בהתבסס על הצעת הערך:\n{{step_1}}\n\nוהקופי של דף הנחיתה:\n{{prev_output}}\n\nכתוב 3 אימיילים קצרים (יום 0 ברוכים הבאים, יום 2 ערך מהיר, יום 5 הנעה לשדרוג) עם שורת נושא ו-CTA ברור לכל אימייל.',
        model: 'gemini-helium',
        thinkingLevel: 'auto',
      },
    ],
  },
];

interface Props {
  prompts: Prompt[];
  onShowToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
  onSavePromptAsNew?: (data: {
    title: string;
    content: string;
    description?: string;
    tags?: string[];
    platform?: string;
  }) => void;
  onSelectPrompt?: (id: string) => void;
  onOpenCoach?: (promptLike: { id?: string; title?: string; content: string; platform?: string }) => void;
}

const BUILTIN_VARS = new Set(['input', 'prev_output']);

function extractCustomVariables(steps: WorkflowStep[]): string[] {
  const found = new Set<string>();
  const regex = /\{\{\s*([a-zA-Z0-9_\u0590-\u05FF]+)\s*\}\}/g;
  for (const step of steps) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(step.promptTemplate)) !== null) {
      const token = match[1];
      if (!BUILTIN_VARS.has(token) && !/^step_\d+$/.test(token)) {
        found.add(token);
      }
    }
  }
  return Array.from(found);
}

function resolveTemplate(
  template: string,
  initialInput: string,
  previousOutputs: string[],
  customVars: Record<string, string>
): string {
  const prevOutput = previousOutputs.length > 0 ? previousOutputs[previousOutputs.length - 1] : initialInput;
  let resolved = template.replace(/\{\{\s*input\s*\}\}/g, initialInput);
  resolved = resolved.replace(/\{\{\s*prev_output\s*\}\}/g, prevOutput);
  resolved = resolved.replace(/\{\{\s*step_(\d+)\s*\}\}/g, (_, numStr) => {
    const idx = Number(numStr) - 1;
    return previousOutputs[idx] ?? '';
  });
  for (const [key, val] of Object.entries(customVars)) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    resolved = resolved.replace(new RegExp(`\\{\\{\\s*${escaped}\\s*\\}\\}`, 'g'), val);
  }
  // If user didn't include any placeholder and this is step 2+, pass prevOutput cleanly
  if (
    previousOutputs.length > 0 &&
    !template.includes('{{prev_output}}') &&
    !template.includes('{{input}}') &&
    !/\{\{\s*step_\d+\s*\}\}/.test(template)
  ) {
    resolved = `${resolved.trim()}\n\n---\nקלט מהשלב הקודם:\n${prevOutput}`;
  } else if (
    previousOutputs.length === 0 &&
    initialInput.trim() &&
    !template.includes('{{input}}') &&
    !template.includes('{{prev_output}}')
  ) {
    resolved = `${resolved.trim()}\n\n---\nקלט ראשוני:\n${initialInput}`;
  }
  return resolved.trim();
}

function loadSavedChains(): SavedWorkflowChain[] {
  try {
    const raw = localStorage.getItem(CHAINS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return STARTER_CHAINS;
}

function loadRunHistory(): WorkflowRunRecord[] {
  try {
    const raw = localStorage.getItem(RUNS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.slice(0, 25);
    }
  } catch {
    // ignore
  }
  return [];
}

export const VisualWorkflow: React.FC<Props> = ({
  prompts,
  onShowToast,
  onSavePromptAsNew,
  onSelectPrompt,
  onOpenCoach,
}) => {
  const [chains, setChains] = useState<SavedWorkflowChain[]>(loadSavedChains);
  const [activeChainId, setActiveChainId] = useState<string>(() => loadSavedChains()[0]?.id || STARTER_CHAINS[0].id);
  const [runHistory, setRunHistory] = useState<WorkflowRunRecord[]>(loadRunHistory);

  const [viewMode, setViewMode] = useState<'pipeline' | 'canvas' | 'history'>('pipeline');
  const [initialInput, setInitialInput] = useState<string>(() => loadSavedChains()[0]?.defaultInput || '');
  const [customVarValues, setCustomVarValues] = useState<Record<string, string>>({});
  const [expandedPowerStepIds, setExpandedPowerStepIds] = useState<Record<string, boolean>>({});
  const [expandedOutputStepIds, setExpandedOutputStepIds] = useState<Record<string, boolean>>({});
  const [stepResults, setStepResults] = useState<Record<string, WorkflowStepRunResult>>({});
  const [isRunning, setIsRunning] = useState(false);
  const [activeRunningStepId, setActiveRunningStepId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [libraryPickerStepId, setLibraryPickerStepId] = useState<string | null>(null);
  const [librarySearch, setLibrarySearch] = useState('');
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [isRenamingChain, setIsRenamingChain] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isAnalysisPanelOpen, setIsAnalysisPanelOpen] = useState(false);
  const [liveTickNow, setLiveTickNow] = useState<number>(() => Date.now());
  const [isMobileChainMenuOpen, setIsMobileChainMenuOpen] = useState(false);
  const [openMobileStepMenuId, setOpenMobileStepMenuId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const cancelledRef = useRef(false);
  const runStartTimeRef = useRef<number | null>(null);
  const stepStartTimesRef = useRef<Record<string, number>>({});

  // Live 100ms ticker for real-time elapsed timers only while a chain run is active
  useEffect(() => {
    if (!isRunning) return;
    setLiveTickNow(Date.now());
    const interval = window.setInterval(() => {
      setLiveTickNow(Date.now());
    }, 100);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  const activeChain = useMemo(
    () => chains.find((c) => c.id === activeChainId) || chains[0],
    [chains, activeChainId]
  );

  // Persist chains & run history
  useEffect(() => {
    try {
      localStorage.setItem(CHAINS_STORAGE_KEY, JSON.stringify(chains));
    } catch {
      // ignore quota errors
    }
  }, [chains]);

  useEffect(() => {
    try {
      localStorage.setItem(RUNS_STORAGE_KEY, JSON.stringify(runHistory.slice(0, 25)));
    } catch {
      // ignore
    }
  }, [runHistory]);

  // Sync default input when switching chains
  const handleSwitchChain = (chainId: string) => {
    if (isRunning) return;
    const found = chains.find((c) => c.id === chainId);
    if (!found) return;
    setActiveChainId(chainId);
    setInitialInput(found.defaultInput || '');
    setStepResults({});
    setIsRenamingChain(false);
  };

  const updateActiveChain = useCallback(
    (updater: (chain: SavedWorkflowChain) => SavedWorkflowChain) => {
      setChains((prev) =>
        prev.map((c) =>
          c.id === activeChain.id ? { ...updater(c), updatedAt: new Date().toISOString() } : c
        )
      );
    },
    [activeChain?.id]
  );

  const customVars = useMemo(
    () => (activeChain ? extractCustomVariables(activeChain.steps) : []),
    [activeChain]
  );

  const handleCreateNewChain = () => {
    if (isRunning) return;
    const now = new Date().toISOString();
    const newChain: SavedWorkflowChain = {
      id: `chain-${Date.now()}`,
      name: `שרשרת חדשה #${chains.length + 1}`,
      description: 'שרשרת פרומפטים מותאמת אישית',
      defaultInput: '',
      createdAt: now,
      updatedAt: now,
      steps: [
        {
          id: `step-${Date.now()}-1`,
          title: 'שלב 1 — ניתוח ומיפוי',
          promptTemplate: 'נתח לעומק את הקלט הבא והחזר תובנות מסודרות:\n{{input}}',
          model: 'gemini-helium',
          thinkingLevel: 'auto',
        },
        {
          id: `step-${Date.now()}-2`,
          title: 'שלב 2 — יצירת תוצר סופי',
          promptTemplate: 'בהתבסס על השלב הקודם:\n{{prev_output}}\n\nנסח תוצר סופי חד, ברור ומוכן לשימוש.',
          model: 'gemini-helium',
          thinkingLevel: 'auto',
        },
      ],
    };
    setChains((prev) => [newChain, ...prev]);
    setActiveChainId(newChain.id);
    setInitialInput('');
    setStepResults({});
    setViewMode('pipeline');
    onShowToast?.('נוצרה שרשרת חדשה', 'success');
  };

  const handleDuplicateChain = () => {
    if (!activeChain || isRunning) return;
    const now = new Date().toISOString();
    const copy: SavedWorkflowChain = {
      ...activeChain,
      id: `chain-${Date.now()}`,
      name: `${activeChain.name} (עותק)`,
      steps: activeChain.steps.map((s, idx) => ({ ...s, id: `step-${Date.now()}-${idx}` })),
      createdAt: now,
      updatedAt: now,
    };
    setChains((prev) => [copy, ...prev]);
    setActiveChainId(copy.id);
    onShowToast?.('השרשרת שוכפלה', 'success');
  };

  const handleDeleteChain = () => {
    if (!activeChain || isRunning || chains.length <= 1) {
      onShowToast?.('חייבת להישאר לפחות שרשרת אחת במערכת', 'info');
      return;
    }
    const remaining = chains.filter((c) => c.id !== activeChain.id);
    setChains(remaining);
    setActiveChainId(remaining[0].id);
    setInitialInput(remaining[0].defaultInput || '');
    setStepResults({});
    onShowToast?.('השרשרת נמחקה', 'info');
  };

  const handleAddStep = (fromPrompt?: Prompt) => {
    if (!activeChain) return;
    const stepNum = activeChain.steps.length + 1;
    const newStep: WorkflowStep = {
      id: `step-${Date.now()}`,
      title: fromPrompt ? fromPrompt.title : `שלב ${stepNum}`,
      promptId: fromPrompt?.id,
      promptTemplate: fromPrompt
        ? fromPrompt.content
        : stepNum === 1
          ? 'עבד את הקלט הבא:\n{{input}}'
          : 'בהתבסס על פלט השלב הקודם:\n{{prev_output}}\n\nבצע את הפעולה הבאה:',
      model: 'gemini-helium',
      thinkingLevel: 'auto',
    };
    updateActiveChain((c) => ({ ...c, steps: [...c.steps, newStep] }));
    setLibraryPickerStepId(null);
    setLibrarySearch('');
  };

  const handleAttachLibraryPromptToStep = (stepId: string, prompt: Prompt) => {
    updateActiveChain((c) => ({
      ...c,
      steps: c.steps.map((s) =>
        s.id === stepId
          ? { ...s, title: prompt.title, promptId: prompt.id, promptTemplate: prompt.content }
          : s
      ),
    }));
    setLibraryPickerStepId(null);
    setLibrarySearch('');
    onShowToast?.(`חובר פרומפט "${prompt.title}"`, 'success');
  };

  const handleUpdateStep = (stepId: string, patch: Partial<WorkflowStep>) => {
    updateActiveChain((c) => ({
      ...c,
      steps: c.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
    }));
  };

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    if (!activeChain) return;
    const target = index + direction;
    if (target < 0 || target >= activeChain.steps.length) return;
    updateActiveChain((c) => {
      const next = [...c.steps];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...c, steps: next };
    });
  };

  const handleDuplicateStep = (index: number) => {
    if (!activeChain || isRunning) return;
    const original = activeChain.steps[index];
    if (!original) return;
    const newId = `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const clonedStep: WorkflowStep = {
      ...original,
      id: newId,
      title: `${original.title} (עותק)`,
    };
    updateActiveChain((c) => {
      const next = [...c.steps];
      next.splice(index + 1, 0, clonedStep);
      return { ...c, steps: next };
    });
    if (expandedPowerStepIds[original.id]) {
      setExpandedPowerStepIds((prev) => ({ ...prev, [newId]: true }));
    }
    onShowToast?.(`השלב "${original.title}" שוכפל עם כל ההגדרות`, 'success');
  };

  const handleRemoveStep = (stepId: string) => {
    if (!activeChain || activeChain.steps.length <= 1) {
      onShowToast?.('שרשרת חייבת לכלול לפחות שלב אחד', 'info');
      return;
    }
    updateActiveChain((c) => ({
      ...c,
      steps: c.steps.filter((s) => s.id !== stepId),
    }));
    setStepResults((prev) => {
      const next = { ...prev };
      delete next[stepId];
      return next;
    });
  };

  const handleInsertToken = (stepId: string, token: string) => {
    const step = activeChain?.steps.find((s) => s.id === stepId);
    if (!step) return;
    const spacer = step.promptTemplate.endsWith(' ') || step.promptTemplate.endsWith('\n') || !step.promptTemplate ? '' : '\n';
    handleUpdateStep(stepId, { promptTemplate: `${step.promptTemplate}${spacer}${token}` });
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
      onShowToast?.('הועתק ללוח', 'success');
    } catch {
      onShowToast?.('לא ניתן להעתיק ללוח', 'error');
    }
  };

  const handleStopRun = () => {
    cancelledRef.current = true;
    abortControllerRef.current?.abort();
    setIsRunning(false);
    setActiveRunningStepId(null);
    onShowToast?.('הרצת השרשרת נעצרה', 'info');
  };

  const handleExportActiveChainPdf = async () => {
    if (!activeChain || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadWorkflowChainPdf({
        chain: activeChain,
        initialInput,
        customVarValues,
        stepResults,
      });
      onShowToast?.('שרשרת הפרומפטים יוצאה בהצלחה לקובץ PDF מעוצב', 'success');
    } catch (err) {
      console.error('Workflow PDF export failed:', err);
      onShowToast?.('שגיאה בייצוא קובץ ה-PDF, נסה שוב', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportHistoryRunPdf = async (run: WorkflowRunRecord) => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadWorkflowRunPdf(run);
      onShowToast?.('דוח ההרצה יוצא בהצלחה לקובץ PDF', 'success');
    } catch (err) {
      console.error('Run history PDF export failed:', err);
      onShowToast?.('שגיאה בייצוא דוח ה-PDF', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const runChain = async (startIndex = 0) => {
    if (!activeChain || activeChain.steps.length === 0 || isRunning) return;
    if (!initialInput.trim() && startIndex === 0) {
      onShowToast?.('הזן קלט ראשוני כדי להריץ את השרשרת', 'info');
      return;
    }

    // Save current input as defaultInput for convenience
    updateActiveChain((c) => ({ ...c, defaultInput: initialInput }));

    cancelledRef.current = false;
    setIsRunning(true);

    const startedAtIso = new Date().toISOString();
    const runStartMs = Date.now();
    runStartTimeRef.current = runStartMs;
    stepStartTimesRef.current = {};
    setLiveTickNow(runStartMs);
    const outputsSoFar: string[] = [];
    const resultsList: WorkflowStepRunResult[] = [];

    // Preserve prior step outputs if running from a middle step
    for (let i = 0; i < startIndex; i++) {
      const prevStep = activeChain.steps[i];
      const existing = stepResults[prevStep.id];
      const out = existing?.output || '';
      outputsSoFar.push(out);
      if (existing) resultsList.push(existing);
    }

    // Clear statuses for steps we're about to run
    setStepResults((prev) => {
      const next = { ...prev };
      for (let i = startIndex; i < activeChain.steps.length; i++) {
        const st = activeChain.steps[i];
        next[st.id] = {
          stepId: st.id,
          stepTitle: st.title,
          resolvedPrompt: '',
          output: '',
          model: st.model,
          latencyMs: 0,
          estimatedTokens: 0,
          status: 'idle',
        };
      }
      return next;
    });

    let runStatus: 'completed' | 'failed' | 'stopped' = 'completed';

    for (let i = startIndex; i < activeChain.steps.length; i++) {
      if (cancelledRef.current) {
        runStatus = 'stopped';
        break;
      }

      const step = activeChain.steps[i];
      const stepStartedAt = Date.now();
      stepStartTimesRef.current[step.id] = stepStartedAt;
      setLiveTickNow(stepStartedAt);
      setActiveRunningStepId(step.id);

      const resolvedPrompt = resolveTemplate(
        step.promptTemplate,
        initialInput,
        outputsSoFar,
        customVarValues
      );

      setStepResults((prev) => ({
        ...prev,
        [step.id]: {
          stepId: step.id,
          stepTitle: step.title,
          resolvedPrompt,
          output: '',
          model: step.model,
          latencyMs: 0,
          estimatedTokens: 0,
          status: 'running',
        },
      }));

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const res = await fetch('/api/gemini/run-chain-step', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            prompt: resolvedPrompt,
            systemInstruction: step.systemInstruction || '',
            model: step.model,
            thinkingLevel: step.thinkingLevel || 'auto',
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `שגיאת שרת (${res.status})`);
        }

        const measuredLatencyMs = Math.max(1, Date.now() - stepStartedAt);
        const stepRes: WorkflowStepRunResult = {
          stepId: step.id,
          stepTitle: step.title,
          resolvedPrompt,
          output: String(data.text || ''),
          model: String(data.model || step.model),
          latencyMs: Number(data.latencyMs) > 0 ? Number(data.latencyMs) : measuredLatencyMs,
          estimatedTokens: Number(data.estimatedTokens || 0),
          status: 'completed',
        };

        outputsSoFar.push(stepRes.output);
        resultsList.push(stepRes);

        setStepResults((prev) => ({ ...prev, [step.id]: stepRes }));
        setExpandedOutputStepIds((prev) => ({ ...prev, [step.id]: true }));
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelledRef.current) {
          runStatus = 'stopped';
          setStepResults((prev) => ({
            ...prev,
            [step.id]: {
              ...(prev[step.id] || {
                stepId: step.id,
                stepTitle: step.title,
                resolvedPrompt,
                output: '',
                model: step.model,
                latencyMs: 0,
                estimatedTokens: 0,
              }),
              status: 'idle',
            },
          }));
          break;
        }

        runStatus = 'failed';
        const errorRes: WorkflowStepRunResult = {
          stepId: step.id,
          stepTitle: step.title,
          resolvedPrompt,
          output: '',
          model: step.model,
          latencyMs: Math.max(1, Date.now() - stepStartedAt),
          estimatedTokens: 0,
          status: 'error',
          error: err?.message || 'שגיאה בהרצת השלב',
        };
        resultsList.push(errorRes);
        setStepResults((prev) => ({ ...prev, [step.id]: errorRes }));
        onShowToast?.(`שגיאה בשלב "${step.title}": ${errorRes.error}`, 'error');
        break;
      }
    }

    setIsRunning(false);
    setActiveRunningStepId(null);
    runStartTimeRef.current = null;
    abortControllerRef.current = null;

    if (resultsList.length > 0) {
      const record: WorkflowRunRecord = {
        id: `run-${Date.now()}`,
        chainId: activeChain.id,
        chainName: activeChain.name,
        initialInput,
        startedAt: startedAtIso,
        totalLatencyMs: Date.now() - runStartMs,
        status: runStatus,
        stepResults: resultsList,
      };
      setRunHistory((prev) => [record, ...prev].slice(0, 25));
      if (runStatus === 'completed') {
        onShowToast?.(`השרשרת הושלמה בהצלחה (${resultsList.length} שלבים)`, 'success');
      }
    }
  };

  // Build synchronized ReactFlow graph nodes & edges from activeChain
  const { flowNodes, flowEdges } = useMemo(() => {
    if (!activeChain) return { flowNodes: [] as Node[], flowEdges: [] as Edge[] };

    const nodes: Node[] = [
      {
        id: 'node-input',
        type: 'default',
        position: { x: 260, y: 20 },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
        data: {
          label: (
            <div className="text-right px-2 py-1">
              <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">קלט ראשוני {'{{input}}'}</div>
              <div className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 mt-0.5">
                {initialInput.trim() || 'הזן קלט ראשוני בסרגל הצינור'}
              </div>
            </div>
          ),
        },
        style: {
          width: 280,
          borderRadius: 14,
          border: '1px solid #6366f1',
          background: '#eef2ff',
          color: '#1e1b4b',
          padding: 6,
        },
      },
    ];

    const edges: Edge[] = [];

    activeChain.steps.forEach((step, idx) => {
      const res = stepResults[step.id];
      const borderColor =
        res?.status === 'completed'
          ? '#10b981'
          : res?.status === 'running'
            ? '#6366f1'
            : res?.status === 'error'
              ? '#ef4444'
              : '#cbd5e1';

      nodes.push({
        id: step.id,
        position: { x: 260, y: 150 + idx * 165 },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
        data: {
          label: (
            <div className="text-right px-2 py-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500">
                <span>שלב {String(idx + 1).padStart(2, '0')}</span>
                <span className="tabular-nums">
                  {res?.status === 'completed'
                    ? `${(res.latencyMs / 1000).toFixed(1)}s`
                    : res?.status === 'running'
                      ? 'מריץ...'
                      : step.model.replace('gemini-', '')}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 mt-1 truncate">{step.title}</div>
              <div className="text-[11px] text-slate-500 line-clamp-2 mt-1">
                {res?.output ? res.output : step.promptTemplate}
              </div>
            </div>
          ),
        },
        style: {
          width: 280,
          borderRadius: 14,
          border: `2px solid ${borderColor}`,
          background: '#ffffff',
          color: '#0f172a',
          padding: 6,
          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
        },
      });

      edges.push({
        id: `e-${idx === 0 ? 'node-input' : activeChain.steps[idx - 1].id}-${step.id}`,
        source: idx === 0 ? 'node-input' : activeChain.steps[idx - 1].id,
        target: step.id,
        animated: res?.status === 'running',
        markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' },
        style: { stroke: res?.status === 'completed' ? '#10b981' : '#6366f1', strokeWidth: 2 },
      });
    });

    return { flowNodes: nodes, flowEdges: edges };
  }, [activeChain, initialInput, stepResults]);

  const finalCompletedOutput = useMemo(() => {
    if (!activeChain) return null;
    for (let i = activeChain.steps.length - 1; i >= 0; i--) {
      const res = stepResults[activeChain.steps[i].id];
      if (res?.status === 'completed' && res.output) return res;
    }
    return null;
  }, [activeChain, stepResults]);

  const totalRunLatency = useMemo(() => {
    if (!activeChain) return 0;
    return activeChain.steps.reduce((acc, s) => {
      const res = stepResults[s.id];
      if (res?.status === 'running') {
        const started = stepStartTimesRef.current[s.id];
        return acc + (started ? Math.max(0, liveTickNow - started) : 0);
      }
      return acc + (res?.latencyMs || 0);
    }, 0);
  }, [activeChain, stepResults, liveTickNow]);

  const liveChainMetrics = useMemo(() => {
    if (!activeChain) {
      return {
        totalElapsedMs: 0,
        completedCount: 0,
        totalTokens: 0,
        avgTokensPerSec: 0,
        slowestStep: null as { title: string; elapsedMs: number } | null,
        perStep: [] as Array<{
          stepId: string;
          index: number;
          title: string;
          model: string;
          status: 'idle' | 'running' | 'completed' | 'error';
          elapsedMs: number;
          sharePct: number;
          estimatedTokens: number;
          tokensPerSec: number;
        }>,
      };
    }

    const rawSteps = activeChain.steps.map((step, index) => {
      const res = stepResults[step.id];
      const status = res?.status || 'idle';
      const elapsedMs =
        status === 'running'
          ? Math.max(0, liveTickNow - (stepStartTimesRef.current[step.id] || liveTickNow))
          : res?.latencyMs || 0;
      const estimatedTokens = res?.estimatedTokens || 0;
      const tokensPerSec =
        status === 'completed' && elapsedMs > 0 && estimatedTokens > 0
          ? Math.round((estimatedTokens / elapsedMs) * 1000)
          : 0;
      return {
        stepId: step.id,
        index,
        title: step.title,
        model: step.model,
        status,
        elapsedMs,
        estimatedTokens,
        tokensPerSec,
      };
    });

    const totalElapsedMs = rawSteps.reduce((sum, s) => sum + s.elapsedMs, 0);
    const completedSteps = rawSteps.filter((s) => s.status === 'completed');
    const totalTokens = completedSteps.reduce((sum, s) => sum + s.estimatedTokens, 0);
    const completedLatencyMs = completedSteps.reduce((sum, s) => sum + s.elapsedMs, 0);
    const avgTokensPerSec =
      completedLatencyMs > 0 && totalTokens > 0
        ? Math.round((totalTokens / completedLatencyMs) * 1000)
        : 0;

    let slowestStep: { title: string; elapsedMs: number } | null = null;
    for (const s of rawSteps) {
      if (s.elapsedMs > 0 && (!slowestStep || s.elapsedMs > slowestStep.elapsedMs)) {
        slowestStep = { title: s.title, elapsedMs: s.elapsedMs };
      }
    }

    const perStep = rawSteps.map((s) => ({
      ...s,
      sharePct: totalElapsedMs > 0 ? Math.min(100, Math.round((s.elapsedMs / totalElapsedMs) * 100)) : 0,
    }));

    return {
      totalElapsedMs,
      completedCount: completedSteps.length,
      totalTokens,
      avgTokensPerSec,
      slowestStep,
      perStep,
    };
  }, [activeChain, stepResults, liveTickNow]);

  const filteredLibraryPrompts = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    if (!q) return prompts.slice(0, 24);
    return prompts
      .filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 24);
  }, [prompts, librarySearch]);

  if (!activeChain) return null;

  const selectedHistoryRecord =
    runHistory.find((r) => r.id === selectedHistoryId) || runHistory[0] || null;

  return (
    <div
      className="h-full flex flex-col bg-slate-50 dark:bg-[#09090b] text-slate-900 dark:text-slate-100 overflow-hidden"
      dir="rtl"
    >
      {/* Top Studio Header — Compact 2-row layout on mobile, full action bar on sm+ */}
      <header className="shrink-0 bg-white dark:bg-[#111114] border-b border-slate-200 dark:border-white/10 px-3 sm:px-4 md:px-6 py-2.5 sm:py-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          {/* Row 1: Chain Selector + Primary Mobile Run & Overflow Actions */}
          <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="hidden sm:flex w-9 h-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 items-center justify-center shrink-0">
                <GitBranch className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                {isRenamingChain ? (
                  <div className="flex items-center gap-2">
                    <input
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && renameDraft.trim()) {
                          updateActiveChain((c) => ({ ...c, name: renameDraft.trim() }));
                          setIsRenamingChain(false);
                        } else if (e.key === 'Escape') {
                          setIsRenamingChain(false);
                        }
                      }}
                      autoFocus
                      className="w-full max-w-xs px-2.5 py-1.5 text-sm font-bold bg-slate-100 dark:bg-white/10 border border-indigo-400 rounded-lg focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (renameDraft.trim()) {
                          updateActiveChain((c) => ({ ...c, name: renameDraft.trim() }));
                        }
                        setIsRenamingChain(false);
                      }}
                      className="min-h-[38px] px-3 rounded-lg bg-indigo-600 text-white text-xs font-bold whitespace-nowrap shrink-0"
                    >
                      שמור
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 min-w-0">
                    <select
                      value={activeChain.id}
                      onChange={(e) => handleSwitchChain(e.target.value)}
                      disabled={isRunning}
                      aria-label="בחירת שרשרת פרומפטים"
                      className="w-full sm:w-auto max-w-full sm:max-w-[320px] truncate bg-transparent text-sm sm:text-base font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                    >
                      {chains.map((c) => (
                        <option key={c.id} value={c.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setRenameDraft(activeChain.name);
                        setIsRenamingChain(true);
                      }}
                      className="hidden sm:inline-flex text-xs text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0"
                      title="שנה שם שרשרת"
                    >
                      שינוי שם
                    </button>
                  </div>
                )}
                <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 sm:gap-2 mt-0.5 tabular-nums truncate">
                  <span>{activeChain.steps.length} שלבים</span>
                  <span aria-hidden="true">·</span>
                  <span>{runHistory.filter((r) => r.chainId === activeChain.id).length} הרצות</span>
                  {totalRunLatency > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{(totalRunLatency / 1000).toFixed(1)}s</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Mobile Primary Run + More Actions Trigger */}
            <div className="flex sm:hidden items-center gap-1.5 shrink-0">
              {isRunning ? (
                <button
                  type="button"
                  onClick={handleStopRun}
                  className="min-h-[44px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>עצור</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => runChain(0)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>הרץ</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsMobileChainMenuOpen(true)}
                aria-label="פעולות שרשרת נוספות"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-95 transition-all shrink-0"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Row 2 on Mobile / Right Side on Desktop: View Switcher + Desktop Chain Actions */}
          <div className="flex items-center gap-2 sm:flex-wrap">
            <div className="grid grid-cols-3 sm:flex items-center w-full sm:w-auto bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('pipeline')}
                className={`min-h-[40px] sm:min-h-[38px] px-2 sm:px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'pipeline'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5 shrink-0" />
                <span>שלבים</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('canvas')}
                className={`min-h-[40px] sm:min-h-[38px] px-2 sm:px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'canvas'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5 shrink-0" />
                <span>תרשים</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('history')}
                className={`min-h-[40px] sm:min-h-[38px] px-2 sm:px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  viewMode === 'history'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5 shrink-0" />
                <span>היסטוריה ({runHistory.length})</span>
              </button>
            </div>

            {/* Desktop Inline Action Buttons (Mobile accesses all of these in the bottom sheet) */}
            <div className="hidden sm:flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleCreateNewChain}
                disabled={isRunning}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
                title="צור שרשרת חדשה"
              >
                <Plus className="w-4 h-4" />
                <span>שרשרת חדשה</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsAnalysisPanelOpen((prev) => {
                    const next = !prev;
                    if (next && viewMode !== 'pipeline') setViewMode('pipeline');
                    return next;
                  });
                }}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isAnalysisPanelOpen
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}
                title="פתח או סגור חלונית ניתוח ומדדי ביצועים בזמן אמת"
                aria-expanded={isAnalysisPanelOpen}
              >
                <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>ניתוח ביצועים</span>
                {liveChainMetrics.totalElapsedMs > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-indigo-600 dark:text-indigo-300">
                    {(liveChainMetrics.totalElapsedMs / 1000).toFixed(1)}s
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleExportActiveChainPdf}
                disabled={isExportingPdf}
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:border-indigo-300 dark:hover:border-indigo-500/40 text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                title="ייצא את כל השרשרת והפלטים לקובץ PDF מעוצב"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" />
                ) : (
                  <FileDown className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                )}
                <span>{isExportingPdf ? 'מייצא PDF...' : 'ייצוא PDF'}</span>
              </button>

              <button
                type="button"
                onClick={handleDuplicateChain}
                disabled={isRunning}
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 disabled:opacity-50"
                title="שכפל שרשרת"
              >
                <Copy className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleDeleteChain}
                disabled={isRunning || chains.length <= 1}
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0 disabled:opacity-40"
                title="מחק שרשרת"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              {isRunning ? (
                <button
                  type="button"
                  onClick={handleStopRun}
                  className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
                >
                  <Square className="w-4 h-4 fill-current" />
                  עצור הרצה
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => runChain(0)}
                  className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  הרץ שרשרת מלאה
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area with Smooth View Transitions */}
      <AnimatePresence mode="wait">
      {viewMode === 'pipeline' && (
        <motion.div
          key="view-pipeline"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 overflow-y-auto px-3 sm:px-4 md:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5"
        >
          <div className="max-w-4xl mx-auto space-y-4 sm:space-y-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-12">
            {/* Collapsible Real-Time Performance & Analysis Panel (Advanced Framer Motion) */}
            <AnimatePresence initial={false}>
              {isAnalysisPanelOpen && (
                <motion.section
                  key="chain-analysis-panel"
                  variants={ANALYSIS_PANEL_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  className="overflow-hidden"
                >
                  <div className="bg-white dark:bg-[#111114] border border-indigo-200/80 dark:border-indigo-500/30 rounded-2xl p-4 md:p-5 space-y-4 shadow-xs">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <Gauge className="w-4 h-4" />
                        </span>
                        <div>
                          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                            ניתוח ומדדי ביצועים בזמן אמת
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            מעקב חי אחרי זמני ריצה, קצב טוקנים וצווארי בקבוק בכל שלב בשרשרת
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsAnalysisPanelOpen(false)}
                        className="min-h-[36px] min-w-[36px] rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors"
                        aria-label="סגור חלונית ניתוח ביצועים"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* KPI Metrics Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <motion.div
                        variants={PANEL_CHILD_VARIANTS}
                        className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 p-3"
                      >
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          זמן ריצה כולל
                        </div>
                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {(liveChainMetrics.totalElapsedMs / 1000).toFixed(2)}s
                        </div>
                      </motion.div>

                      <motion.div
                        variants={PANEL_CHILD_VARIANTS}
                        className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 p-3"
                      >
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          שלבים שהושלמו
                        </div>
                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {liveChainMetrics.completedCount} / {activeChain.steps.length}
                        </div>
                      </motion.div>

                      <motion.div
                        variants={PANEL_CHILD_VARIANTS}
                        className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 p-3"
                      >
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          טוקנים מוערכים
                        </div>
                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {liveChainMetrics.totalTokens > 0 ? `~${liveChainMetrics.totalTokens}` : '—'}
                        </div>
                      </motion.div>

                      <motion.div
                        variants={PANEL_CHILD_VARIANTS}
                        className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 p-3"
                      >
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          מהירות ממוצעת
                        </div>
                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                          {liveChainMetrics.avgTokensPerSec > 0
                            ? `${liveChainMetrics.avgTokensPerSec} t/s`
                            : '—'}
                        </div>
                      </motion.div>
                    </div>

                    {/* Per-Step Real-Time Breakdown Bars */}
                    <motion.div variants={PANEL_CHILD_VARIANTS} className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          התפלגות זמני ריצה לפי שלב
                        </span>
                        {liveChainMetrics.slowestStep && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate max-w-[60%]">
                            השלב האיטי ביותר: {liveChainMetrics.slowestStep.title} (
                            {(liveChainMetrics.slowestStep.elapsedMs / 1000).toFixed(2)}s)
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        {liveChainMetrics.perStep.map((item) => (
                          <div key={`metric-${item.stepId}`} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] font-bold text-slate-400 tabular-nums">
                                  {String(item.index + 1).padStart(2, '0')}
                                </span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                  {item.title}
                                </span>
                                <span className="text-[10px] text-slate-400 hidden sm:inline shrink-0">
                                  {item.model.replace('gemini-', '')}
                                </span>
                              </div>
                              <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums shrink-0">
                                {item.tokensPerSec > 0 && (
                                  <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                                    {item.tokensPerSec} t/s
                                  </span>
                                )}
                                <span
                                  className={`font-bold ${
                                    item.status === 'running'
                                      ? 'text-indigo-600 dark:text-indigo-400'
                                      : item.status === 'completed'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : item.status === 'error'
                                          ? 'text-rose-600 dark:text-rose-400'
                                          : 'text-slate-400'
                                  }`}
                                >
                                  {item.elapsedMs > 0 ? `${(item.elapsedMs / 1000).toFixed(2)}s` : 'ממתין'}
                                </span>
                              </div>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                              <motion.div
                                className={`h-full rounded-full ${
                                  item.status === 'running'
                                    ? 'bg-indigo-500'
                                    : item.status === 'completed'
                                      ? 'bg-emerald-500'
                                      : item.status === 'error'
                                        ? 'bg-rose-500'
                                        : 'bg-slate-300 dark:bg-white/15'
                                }`}
                                initial={{ width: 0 }}
                                animate={{
                                  width:
                                    item.elapsedMs > 0
                                      ? `${Math.max(4, item.sharePct)}%`
                                      : '0%',
                                }}
                                transition={{ duration: 0.25, ease: 'easeOut' }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>

            {/* Initial Input Card */}
            <section className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-2xl p-4 md:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    קלט ראשוני לשרשרת
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    מוזרק אוטומטית לשלב הראשון ולכל מקום שבו מופיע <code className="font-mono text-indigo-600 dark:text-indigo-400">{'{{input}}'}</code>
                  </p>
                </div>
                {finalCompletedOutput && onSavePromptAsNew && (
                  <button
                    onClick={() => {
                      onSavePromptAsNew({
                        title: `תוצר שרשרת: ${activeChain.name}`,
                        content: finalCompletedOutput.output,
                        description: `הופק משרשרת "${activeChain.name}" (${activeChain.steps.length} שלבים)`,
                        tags: ['שרשרת-AI', 'workflow'],
                        platform: 'gemini',
                      });
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    שמור תוצר סופי לספרייה
                  </button>
                )}
              </div>

              <textarea
                value={initialInput}
                onChange={(e) => setInitialInput(e.target.value)}
                rows={3}
                placeholder="הדבק כאן נושא, דרישת לקוח, קטע קוד או קלט גולמי להתחלת השרשרת..."
                className="w-full rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y"
              />

              {/* Auto-detected custom variables across steps */}
              {customVars.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-white/5">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                    משתנים נוספים שזוהו בשלבים
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {customVars.map((varName) => (
                      <label key={varName} className="block">
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mb-1">
                          {`{{${varName}}}`}
                        </span>
                        <input
                          type="text"
                          value={customVarValues[varName] || ''}
                          onChange={(e) =>
                            setCustomVarValues((prev) => ({ ...prev, [varName]: e.target.value }))
                          }
                          placeholder={`ערך עבור ${varName}...`}
                          className="w-full min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Pipeline Steps with Smooth Framer Motion Layout & Step Transitions */}
            <div className="space-y-4">
              <AnimatePresence initial={false}>
              {activeChain.steps.map((step, idx) => {
                const res = stepResults[step.id];
                const prevRes = idx > 0 ? stepResults[activeChain.steps[idx - 1].id] : undefined;
                const isPowerOpen = !!expandedPowerStepIds[step.id];
                const isOutputOpen = expandedOutputStepIds[step.id] ?? true;
                const isThisRunning = activeRunningStepId === step.id;

                return (
                  <motion.div
                    key={step.id}
                    layout="position"
                    initial={{ opacity: 0, y: 18, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96, y: -8, transition: { duration: 0.18 } }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="relative"
                  >
                    {/* Animated Connector line between steps */}
                    {idx > 0 && (
                      <div className="flex justify-center -mt-2 mb-2">
                        <div className="relative h-6 w-0.5 rounded-full bg-slate-200 dark:bg-white/15 overflow-hidden">
                          <motion.div
                            className={`w-full rounded-full ${
                              isThisRunning
                                ? 'bg-indigo-500'
                                : prevRes?.status === 'completed'
                                  ? 'bg-emerald-500'
                                  : 'bg-transparent'
                            }`}
                            initial={{ height: '0%' }}
                            animate={{
                              height:
                                isThisRunning || prevRes?.status === 'completed' ? '100%' : '0%',
                            }}
                            transition={{ duration: 0.35, ease: 'easeOut' }}
                          />
                        </div>
                      </div>
                    )}

                    <article
                      className={`relative overflow-hidden bg-white dark:bg-[#111114] border rounded-2xl transition-colors ${
                        isThisRunning
                          ? 'border-indigo-500 ring-2 ring-indigo-500/15 shadow-sm'
                          : res?.status === 'completed'
                            ? 'border-emerald-500/40'
                            : res?.status === 'error'
                              ? 'border-rose-500/50'
                              : 'border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {/* Animated Progress Sweep Bar while this step is executing */}
                      <AnimatePresence>
                        {isThisRunning && (
                          <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute top-0 inset-x-0 h-0.5 bg-indigo-500/20 overflow-hidden"
                          >
                            <motion.div
                              className="h-full w-1/3 bg-indigo-500 rounded-full"
                              animate={{ x: ['250%', '-150%'] }}
                              transition={{
                                duration: 1.35,
                                repeat: Infinity,
                                ease: 'easeInOut',
                              }}
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Step Header */}
                      <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-white/5">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center justify-center tabular-nums shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <input
                              type="text"
                              value={step.title}
                              onChange={(e) => handleUpdateStep(step.id, { title: e.target.value })}
                              placeholder={`שם שלב ${idx + 1}`}
                              className="w-full min-w-[160px] bg-transparent text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:underline"
                            />
                            {/* Per-step live runtime & performance telemetry line */}
                            {(() => {
                              const stepMetric = liveChainMetrics.perStep[idx];
                              if (!stepMetric || (stepMetric.status === 'idle' && stepMetric.elapsedMs === 0)) {
                                return null;
                              }
                              return (
                                <div className="flex items-center gap-2 mt-0.5 text-[11px] font-mono tabular-nums">
                                  <span
                                    className={`inline-flex items-center gap-1 font-bold ${
                                      stepMetric.status === 'running'
                                        ? 'text-indigo-600 dark:text-indigo-400'
                                        : stepMetric.status === 'completed'
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    <Timer className="w-3 h-3" />
                                    {(stepMetric.elapsedMs / 1000).toFixed(
                                      stepMetric.status === 'running' ? 1 : 2
                                    )}s
                                  </span>
                                  {stepMetric.status === 'completed' && stepMetric.estimatedTokens > 0 && (
                                    <>
                                      <span className="text-slate-300 dark:text-white/20">·</span>
                                      <span className="text-slate-500 dark:text-slate-400">
                                        ~{stepMetric.estimatedTokens} טוקנים
                                      </span>
                                    </>
                                  )}
                                  {stepMetric.tokensPerSec > 0 && (
                                    <>
                                      <span className="text-slate-300 dark:text-white/20">·</span>
                                      <span className="text-slate-500 dark:text-slate-400">
                                        {stepMetric.tokensPerSec} t/s
                                      </span>
                                    </>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>

                        {/* Mobile Compact Step Controls (Run from here + Overflow Menu) */}
                        <div className="flex sm:hidden items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => runChain(idx)}
                            disabled={isRunning}
                            className="min-h-[40px] px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1 hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 active:scale-95 transition-transform"
                            title="הרץ מנקודה זו והלאה"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>הרץ</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setOpenMobileStepMenuId((prev) => (prev === step.id ? null : step.id))
                            }
                            aria-expanded={openMobileStepMenuId === step.id}
                            aria-label={`פעולות נוספות לשלב ${idx + 1}`}
                            className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                              openMobileStepMenuId === step.id
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/5'
                            }`}
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Desktop Full Inline Step Controls */}
                        <div className="hidden sm:flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              setLibraryPickerStepId(step.id);
                              setLibrarySearch('');
                            }}
                            className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            title="טען פרומפט מהספרייה שלך"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            טען מהספרייה
                          </button>

                          {onOpenCoach && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenCoach({
                                  id: step.promptId,
                                  title: step.title,
                                  content: step.promptTemplate,
                                  platform: 'gemini',
                                })
                              }
                              className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                              title="שפר שלב זה עם מאמן ה-AI"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              מאמן AI
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPowerStepIds((prev) => ({
                                ...prev,
                                [step.id]: !prev[step.id],
                              }))
                            }
                            aria-expanded={isPowerOpen}
                            className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                              isPowerOpen
                                ? 'border-indigo-500/40 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                            }`}
                            title="הגדרות מתקדמות לשלב (מודל, חשיבה, הוראת מערכת)"
                          >
                            <motion.span
                              animate={{ rotate: isPowerOpen ? 90 : 0 }}
                              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                              className="inline-flex"
                            >
                              <Sliders className="w-3.5 h-3.5" />
                            </motion.span>
                            מתקדם
                          </button>

                          <button
                            type="button"
                            onClick={() => runChain(idx)}
                            disabled={isRunning}
                            className="min-h-[38px] px-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1 hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0"
                            title="הרץ מנקודה זו והלאה"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            הרץ מכאן
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDuplicateStep(idx)}
                            disabled={isRunning}
                            aria-label={`שכפל שלב ${step.title}`}
                            title="שכפל שלב זה עם כל ההגדרות שלו"
                            className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10 disabled:opacity-30 shrink-0 transition-colors"
                          >
                            <CopyPlus className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleMoveStep(idx, -1)}
                            disabled={idx === 0 || isRunning}
                            aria-label="הזז שלב למעלה"
                            className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 shrink-0"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveStep(idx, 1)}
                            disabled={idx === activeChain.steps.length - 1 || isRunning}
                            aria-label="הזז שלב למטה"
                            className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 shrink-0"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveStep(step.id)}
                            disabled={isRunning || activeChain.steps.length <= 1}
                            aria-label="הסר שלב"
                            className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Mobile Collapsible Step Actions Drawer (Zero Lost Capabilities) */}
                      <AnimatePresence initial={false}>
                        {openMobileStepMenuId === step.id && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18 }}
                            className="sm:hidden overflow-hidden border-b border-slate-100 dark:border-white/5 bg-slate-50/80 dark:bg-white/[0.02]"
                          >
                            <div className="p-2.5 grid grid-cols-2 gap-1.5 text-xs font-semibold">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMobileStepMenuId(null);
                                  setLibraryPickerStepId(step.id);
                                  setLibrarySearch('');
                                }}
                                className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 flex items-center gap-2 active:scale-[0.98]"
                              >
                                <BookOpen className="w-4 h-4 text-blue-500 shrink-0" />
                                <span className="truncate">טען מהספרייה</span>
                              </button>

                              {onOpenCoach && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMobileStepMenuId(null);
                                    onOpenCoach({
                                      id: step.promptId,
                                      title: step.title,
                                      content: step.promptTemplate,
                                      platform: 'gemini',
                                    });
                                  }}
                                  className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200/80 dark:border-white/10 text-indigo-600 dark:text-indigo-400 flex items-center gap-2 active:scale-[0.98]"
                                >
                                  <Sparkles className="w-4 h-4 shrink-0" />
                                  <span className="truncate">מאמן AI</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMobileStepMenuId(null);
                                  setExpandedPowerStepIds((prev) => ({
                                    ...prev,
                                    [step.id]: !prev[step.id],
                                  }));
                                }}
                                className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 flex items-center gap-2 active:scale-[0.98]"
                              >
                                <Sliders className="w-4 h-4 text-indigo-500 shrink-0" />
                                <span className="truncate">{isPowerOpen ? 'הסתר הגדרות' : 'מודל והגדרות'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={isRunning}
                                onClick={() => {
                                  setOpenMobileStepMenuId(null);
                                  handleDuplicateStep(idx);
                                }}
                                className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 flex items-center gap-2 disabled:opacity-40 active:scale-[0.98]"
                              >
                                <CopyPlus className="w-4 h-4 text-emerald-500 shrink-0" />
                                <span className="truncate">שכפל שלב</span>
                              </button>

                              <button
                                type="button"
                                disabled={idx === 0 || isRunning}
                                onClick={() => {
                                  setOpenMobileStepMenuId(null);
                                  handleMoveStep(idx, -1);
                                }}
                                className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 flex items-center gap-2 disabled:opacity-35 active:scale-[0.98]"
                              >
                                <ArrowUp className="w-4 h-4 shrink-0" />
                                <span>הזז למעלה</span>
                              </button>

                              <button
                                type="button"
                                disabled={idx === activeChain.steps.length - 1 || isRunning}
                                onClick={() => {
                                  setOpenMobileStepMenuId(null);
                                  handleMoveStep(idx, 1);
                                }}
                                className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1a1a1f] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 flex items-center gap-2 disabled:opacity-35 active:scale-[0.98]"
                              >
                                <ArrowDown className="w-4 h-4 shrink-0" />
                                <span>הזז למטה</span>
                              </button>

                              <button
                                type="button"
                                disabled={isRunning || activeChain.steps.length <= 1}
                                onClick={() => {
                                  setOpenMobileStepMenuId(null);
                                  handleRemoveStep(step.id);
                                }}
                                className="col-span-2 min-h-[44px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/40 text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2 disabled:opacity-35 active:scale-[0.98]"
                              >
                                <Trash2 className="w-4 h-4 shrink-0" />
                                <span>הסר שלב זה</span>
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Step Prompt Editor + Quick Variable Insertion */}
                      <div className="p-3.5 sm:p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap text-[11px] max-w-full">
                            <span className="text-slate-500 dark:text-slate-400 font-semibold shrink-0">הזרקת משתנים:</span>
                            <button
                              type="button"
                              onClick={() => handleInsertToken(step.id, '{{input}}')}
                              className="min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-lg sm:rounded-md bg-slate-100 dark:bg-white/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 font-mono text-indigo-700 dark:text-indigo-300 transition-colors shrink-0"
                            >
                              {'{{input}}'}
                            </button>
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => handleInsertToken(step.id, '{{prev_output}}')}
                                className="min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-lg sm:rounded-md bg-slate-100 dark:bg-white/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 font-mono text-indigo-700 dark:text-indigo-300 transition-colors shrink-0"
                              >
                                {'{{prev_output}}'}
                              </button>
                            )}
                            {idx > 1 &&
                              activeChain.steps.slice(0, idx).map((_, prevIdx) => (
                                <button
                                  key={prevIdx}
                                  type="button"
                                  onClick={() => handleInsertToken(step.id, `{{step_${prevIdx + 1}}}`)}
                                  className="min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-1 rounded-lg sm:rounded-md bg-slate-100 dark:bg-white/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 font-mono text-slate-700 dark:text-slate-300 transition-colors shrink-0"
                                >
                                  {`{{step_${prevIdx + 1}}}`}
                                </button>
                              ))}
                          </div>
                          {step.promptId && onSelectPrompt && (
                            <button
                              type="button"
                              onClick={() => onSelectPrompt(step.promptId!)}
                              className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
                            >
                              פתח פרומפט מקושר בספרייה
                            </button>
                          )}
                        </div>

                        <textarea
                          value={step.promptTemplate}
                          onChange={(e) => handleUpdateStep(step.id, { promptTemplate: e.target.value })}
                          rows={4}
                          placeholder="כתוב את הנחיית השלב. השתמש ב-{{input}} או {{prev_output}} להעברת מידע..."
                          className="w-full rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y"
                        />

                        {/* Expandable Power-User Settings Panel (Advanced Staggered Spring Motion) */}
                        <AnimatePresence initial={false}>
                        {isPowerOpen && (
                          <motion.div
                            key={`power-${step.id}`}
                            variants={SETTINGS_PANEL_VARIANTS}
                            initial="hidden"
                            animate="visible"
                            exit="hidden"
                            className="overflow-hidden"
                          >
                          <div className="pt-3 border-t border-slate-100 dark:border-white/5 grid grid-cols-1 md:grid-cols-2 gap-3">
                            <motion.label variants={PANEL_CHILD_VARIANTS} className="block">
                              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                                מודל Gemini לשלב זה
                              </span>
                              <select
                                value={step.model}
                                onChange={(e) =>
                                  handleUpdateStep(step.id, { model: e.target.value as ChainModelId })
                                }
                                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs font-semibold focus:outline-none"
                              >
                                {MODEL_OPTIONS.map((m) => (
                                  <option key={m.id} value={m.id} className="bg-white dark:bg-slate-900">
                                    {m.label}
                                  </option>
                                ))}
                              </select>
                            </motion.label>

                            <motion.label variants={PANEL_CHILD_VARIANTS} className="block">
                              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                                רמת חשיבה (Thinking)
                              </span>
                              <select
                                value={step.thinkingLevel || 'auto'}
                                onChange={(e) =>
                                  handleUpdateStep(step.id, {
                                    thinkingLevel: e.target.value as ChainThinkingLevel,
                                  })
                                }
                                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs font-semibold focus:outline-none"
                              >
                                {THINKING_OPTIONS.map((opt) => (
                                  <option key={opt.id} value={opt.id} className="bg-white dark:bg-slate-900">
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </motion.label>

                            <motion.label variants={PANEL_CHILD_VARIANTS} className="block md:col-span-2">
                              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                                הוראת מערכת ייעודית (System Instruction — אופציונלי)
                              </span>
                              <input
                                type="text"
                                value={step.systemInstruction || ''}
                                onChange={(e) =>
                                  handleUpdateStep(step.id, { systemInstruction: e.target.value })
                                }
                                placeholder="למשל: החזר תמיד עברית תקנית ללא הקדמות מיותרות..."
                                className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs focus:outline-none"
                              />
                            </motion.label>
                          </div>
                          </motion.div>
                        )}
                        </AnimatePresence>

                        {/* Live Step Execution Output */}
                        <AnimatePresence initial={false}>
                        {res && res.status !== 'idle' && (
                          <motion.div
                            key={`output-wrap-${step.id}`}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.2 }}
                            className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOutputStepIds((prev) => ({
                                    ...prev,
                                    [step.id]: !isOutputOpen,
                                  }))
                                }
                                className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200"
                              >
                                {res.status === 'running' && (
                                  <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                                )}
                                {res.status === 'completed' && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                )}
                                {res.status === 'error' && (
                                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                                )}
                                <span>
                                  {res.status === 'running'
                                    ? 'מריץ שלב מול Gemini...'
                                    : res.status === 'completed'
                                      ? 'פלט שלב הושלם'
                                      : 'שגיאה בהרצת השלב'}
                                </span>
                                {res.status === 'running' && (
                                  <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                                    · {((liveChainMetrics.perStep[idx]?.elapsedMs || 0) / 1000).toFixed(1)}s
                                  </span>
                                )}
                                {res.status === 'completed' && (
                                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                                    · {(res.latencyMs / 1000).toFixed(2)}s · ~{res.estimatedTokens} טוקנים
                                    {liveChainMetrics.perStep[idx]?.tokensPerSec
                                      ? ` · ${liveChainMetrics.perStep[idx].tokensPerSec} t/s`
                                      : ''}
                                  </span>
                                )}
                                {isOutputOpen ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                                )}
                              </button>

                              {res.status === 'completed' && res.output && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(`step-${step.id}`, res.output)}
                                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-1 whitespace-nowrap shrink-0"
                                  >
                                    {copiedKey === `step-${step.id}` ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                    העתק פלט
                                  </button>
                                  {onSavePromptAsNew && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onSavePromptAsNew({
                                          title: `${step.title} — תוצר`,
                                          content: res.output,
                                          description: `תוצר משלב ${idx + 1} בשרשרת "${activeChain.name}"`,
                                          tags: ['שרשרת-AI'],
                                          platform: 'gemini',
                                        })
                                      }
                                      className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 flex items-center gap-1 whitespace-nowrap shrink-0"
                                    >
                                      <FolderPlus className="w-3.5 h-3.5" />
                                      שמור לספרייה
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            <AnimatePresence initial={false}>
                              {isOutputOpen && res.status === 'error' && (
                                <motion.div
                                  key={`err-${step.id}`}
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={{ duration: 0.2 }}
                                  className="overflow-hidden"
                                >
                                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                                    {res.error}
                                  </div>
                                </motion.div>
                              )}

                              {isOutputOpen && res.status === 'completed' && (
                                <motion.div
                                  key={`done-${step.id}`}
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: 'auto' }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                                  className="overflow-hidden"
                                >
                                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200/80 dark:border-white/10 text-sm leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto text-slate-800 dark:text-slate-200">
                                    {res.output}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.div>
                        )}
                        </AnimatePresence>
                      </div>
                    </article>
                  </motion.div>
                );
              })}
              </AnimatePresence>
            </div>

            {/* Add Step Action Bar */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleAddStep()}
                disabled={isRunning}
                className="min-h-[44px] px-4 rounded-xl border border-dashed border-slate-300 dark:border-white/20 hover:border-indigo-500 text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                הוסף שלב חדש
              </button>
              <button
                type="button"
                onClick={() => {
                  setLibraryPickerStepId('__NEW_STEP__');
                  setLibrarySearch('');
                }}
                disabled={isRunning}
                className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-indigo-500 text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-4 h-4 text-indigo-500" />
                הוסף שלב מפרומפט בספרייה
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Visual Node Graph Canvas View */}
      {viewMode === 'canvas' && (
        <motion.div
          key="view-canvas"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 relative bg-slate-50 dark:bg-[#09090b]"
          dir="ltr"
        >
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            fitView
            nodesDraggable
            onNodeClick={(_, node) => {
              if (node.id !== 'node-input') {
                setViewMode('pipeline');
              }
            }}
          >
            <Background gap={18} size={1} />
            <Controls />
            <MiniMap className="hidden sm:block" />
          </ReactFlow>
          <div
            dir="rtl"
            className="absolute top-3 right-3 z-10 bg-white/95 dark:bg-[#111114]/95 backdrop-blur border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 shadow-sm"
          >
            תרשים מסונכרן בזמן אמת · לחץ על שלב כדי לערוך בצינור
          </div>
        </motion.div>
      )}

      {/* Run History View */}
      {viewMode === 'history' && (
        <motion.div
          key="view-history"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 overflow-y-auto px-4 md:px-6 py-5"
        >
          <div className="max-w-5xl mx-auto">
            {runHistory.length === 0 ? (
              <div className="bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-2xl p-10 text-center space-y-3">
                <Clock className="w-8 h-8 text-slate-400 mx-auto" />
                <h3 className="text-base font-bold">עדיין אין הרצות שמורות</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  הרץ שרשרת פעם אחת וכל פלטי הביניים, התוצר הסופי וזמני הריצה יישמרו כאן אוטומטית להשוואה ולשימוש חוזר.
                </p>
                <button
                  onClick={() => setViewMode('pipeline')}
                  className="min-h-[44px] px-4 rounded-xl bg-indigo-600 text-white text-sm font-bold"
                >
                  חזור לצינור והרץ
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Run List */}
                <div className="lg:col-span-4 space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      הרצות אחרונות ({runHistory.length})
                    </h3>
                    <button
                      onClick={() => {
                        setRunHistory([]);
                        setSelectedHistoryId(null);
                      }}
                      className="text-xs text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      נקה היסטוריה
                    </button>
                  </div>
                  {runHistory.map((run) => {
                    const isSelected = selectedHistoryRecord?.id === run.id;
                    return (
                      <button
                        key={run.id}
                        onClick={() => setSelectedHistoryId(run.id)}
                        className={`w-full text-right p-3.5 rounded-xl border transition-colors ${
                          isSelected
                            ? 'bg-indigo-50/70 dark:bg-indigo-500/10 border-indigo-400 dark:border-indigo-500/50'
                            : 'bg-white dark:bg-[#111114] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">{run.chainName}</span>
                          <span
                            className={`text-[11px] font-bold shrink-0 ${
                              run.status === 'completed'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : run.status === 'failed'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {run.status === 'completed'
                              ? 'הושלם'
                              : run.status === 'failed'
                                ? 'נכשל'
                                : 'נעצר'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                          {run.initialInput}
                        </p>
                        <div className="text-[11px] text-slate-400 mt-2 flex items-center gap-2 tabular-nums">
                          <span>{new Date(run.startedAt).toLocaleString('he-IL')}</span>
                          <span>·</span>
                          <span>{(run.totalLatencyMs / 1000).toFixed(1)}s</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Run Detail */}
                {selectedHistoryRecord && (
                  <div className="lg:col-span-8 bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-2xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3 flex-wrap border-b border-slate-100 dark:border-white/5 pb-4">
                      <div>
                        <h3 className="text-base font-bold">{selectedHistoryRecord.chainName}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          {new Date(selectedHistoryRecord.startedAt).toLocaleString('he-IL')} ·{' '}
                          {selectedHistoryRecord.stepResults.length} שלבים ·{' '}
                          {(selectedHistoryRecord.totalLatencyMs / 1000).toFixed(1)}s
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => handleExportHistoryRunPdf(selectedHistoryRecord)}
                          disabled={isExportingPdf}
                          className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {isExportingPdf ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileDown className="w-3.5 h-3.5" />
                          )}
                          ייצוא דוח PDF
                        </button>
                        <button
                          onClick={() => {
                            setInitialInput(selectedHistoryRecord.initialInput);
                            setViewMode('pipeline');
                            onShowToast?.('הקלט נטען מחדש לצינור', 'info');
                          }}
                          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          טען קלט זה להרצה חוזרת
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs font-bold text-slate-500">קלט ראשוני</div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-black/30 text-sm whitespace-pre-wrap">
                        {selectedHistoryRecord.initialInput}
                      </div>
                    </div>

                    <div className="space-y-3">
                      {selectedHistoryRecord.stepResults.map((sr, i) => (
                        <div
                          key={`${selectedHistoryRecord.id}-${sr.stepId}-${i}`}
                          className="border border-slate-200 dark:border-white/10 rounded-xl p-3.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="text-xs font-bold">
                              שלב {i + 1}: {sr.stepTitle}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                              <span>{(sr.latencyMs / 1000).toFixed(2)}s</span>
                              {sr.output && (
                                <button
                                  onClick={() => handleCopyText(`hist-${i}`, sr.output)}
                                  className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                                >
                                  {copiedKey === `hist-${i}` ? 'הועתק' : 'העתק'}
                                </button>
                              )}
                            </div>
                          </div>
                          {sr.error ? (
                            <p className="text-xs text-rose-600 dark:text-rose-400">{sr.error}</p>
                          ) : (
                            <div className="text-sm whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-200 max-h-64 overflow-y-auto">
                              {sr.output}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Library Prompt Picker Modal with Smooth Backdrop & Sheet Animation */}
      <AnimatePresence>
      {libraryPickerStepId && (
        <motion.div
          key="library-picker-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[160] bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setLibraryPickerStepId(null)}
        >
          <motion.div
            key="library-picker-dialog"
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[85dvh] bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl pb-[env(safe-area-inset-bottom)]"
          >
            <div className="p-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold">בחר פרומפט מהספרייה שלך</h3>
              <button
                onClick={() => setLibraryPickerStepId(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-100 dark:border-white/5">
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                autoFocus
                placeholder="חפש לפי כותרת, תוכן או תגית..."
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {filteredLibraryPrompts.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">לא נמצאו פרומפטים תואמים</div>
              ) : (
                filteredLibraryPrompts.map((p) => (
                  <button
                    key={p.id}
                    onClick={() =>
                      libraryPickerStepId === '__NEW_STEP__'
                        ? handleAddStep(p)
                        : handleAttachLibraryPromptToStep(libraryPickerStepId, p)
                    }
                    className="w-full text-right p-3 rounded-xl border border-slate-200/80 dark:border-white/10 hover:border-indigo-500 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10 transition-colors"
                  >
                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{p.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                      {p.content}
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Mobile Chain Actions Bottom Sheet (Zero Lost Capabilities) */}
      <AnimatePresence>
        {isMobileChainMenuOpen && (
          <div className="fixed inset-0 z-[155] sm:hidden flex flex-col justify-end" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileChainMenuOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 340 }}
              className="relative z-10 bg-white dark:bg-[#141417] rounded-t-3xl border-t border-slate-200 dark:border-white/10 shadow-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <div className="pt-3 pb-1 flex justify-center">
                <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-white/20" />
              </div>

              <div className="px-4 py-3 border-b border-slate-100 dark:border-white/5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    פעולות שרשרת
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {activeChain.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileChainMenuOpen(false)}
                  aria-label="סגור"
                  className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-2 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileChainMenuOpen(false);
                    setIsAnalysisPanelOpen((prev) => {
                      const next = !prev;
                      if (next && viewMode !== 'pipeline') setViewMode('pipeline');
                      return next;
                    });
                  }}
                  className={`w-full min-h-[48px] px-3.5 rounded-xl border flex items-center justify-between gap-2 active:scale-[0.99] transition-all ${
                    isAnalysisPanelOpen
                      ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-400 text-indigo-700 dark:text-indigo-300'
                      : 'bg-slate-50 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>{isAnalysisPanelOpen ? 'הסתר ניתוח ביצועים' : 'ניתוח ומדדי ביצועים בזמן אמת'}</span>
                  </span>
                  {liveChainMetrics.totalElapsedMs > 0 && (
                    <span className="font-mono tabular-nums text-indigo-600 dark:text-indigo-300">
                      {(liveChainMetrics.totalElapsedMs / 1000).toFixed(1)}s
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => {
                    setIsMobileChainMenuOpen(false);
                    handleExportActiveChainPdf();
                  }}
                  className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 flex items-center gap-2.5 disabled:opacity-50 active:scale-[0.99]"
                >
                  {isExportingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-500 shrink-0" />
                  ) : (
                    <FileDown className="w-4 h-4 text-indigo-500 shrink-0" />
                  )}
                  <span>{isExportingPdf ? 'מייצא PDF...' : 'ייצוא שרשרת ל-PDF מעוצב'}</span>
                </button>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => {
                      setIsMobileChainMenuOpen(false);
                      handleCreateNewChain();
                    }}
                    className="min-h-[48px] px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98]"
                  >
                    <Plus className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>שרשרת חדשה</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileChainMenuOpen(false);
                      setRenameDraft(activeChain.name);
                      setIsRenamingChain(true);
                    }}
                    className="min-h-[48px] px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    <Edit3 className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>שינוי שם</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => {
                      setIsMobileChainMenuOpen(false);
                      handleDuplicateChain();
                    }}
                    className="min-h-[48px] px-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98]"
                  >
                    <Copy className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>שכפל שרשרת</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRunning || chains.length <= 1}
                    onClick={() => {
                      setIsMobileChainMenuOpen(false);
                      handleDeleteChain();
                    }}
                    className="min-h-[48px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/40 text-rose-600 dark:text-rose-400 flex items-center justify-center gap-2 disabled:opacity-40 active:scale-[0.98]"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>מחק שרשרת</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
