import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BrandLogo } from './BrandLogo';
import {
  Sparkles,
  X,
  ArrowLeft,
  ArrowRight,
  Check,
  GitBranch,
  FileDiff,
  Package,
  Command,
  Play,
  ExternalLink,
} from 'lucide-react';

export type OnboardingActionId =
  | 'workflows'
  | 'coach'
  | 'community_packs'
  | 'command_palette'
  | 'new_prompt';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onFinish?: () => void;
  onQuickAction?: (action: OnboardingActionId) => void;
}

interface OnboardingStep {
  title: string;
  subtitle: string;
  desc: string;
  highlights: string[];
  icon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  badge: string;
  ctaLabel?: string;
  ctaAction?: OnboardingActionId;
}

const onboardingSteps: OnboardingStep[] = [
  {
    title: 'ברוכים הבאים ל-PandaPrompt',
    subtitle: 'כספת הפרומפטים החכמה לניהול, בדיקה, שיפור והרצת שרשראות AI.',
    desc: 'כל הפרומפטים, התגיות, הגרסאות והתהליכים שלך מרוכזים במרחב עבודה אחד מהיר — מותאם בצורה מושלמת למחשב ולנייד, עם סנכרון ענן ועבודה מלאה בעברית ובאנגלית.',
    highlights: [
      'ארגון חכם לפי תיקיות, קטגוריות, תגיות מרובות ומועדפים',
      'היסטוריית גרסאות אוטומטית ומצב פוקוס נקי לעבודה ממוקדת',
      'זמינות מלאה בנייד עם מגירות מהירות ופעולות בנגיעה אחת',
    ],
    icon: Sparkles,
    accentBg: 'bg-indigo-600',
    badge: 'סקירה מהירה',
    ctaLabel: 'צור פרומפט ראשון',
    ctaAction: 'new_prompt',
  },
  {
    title: 'סטודיו שרשראות פרומפטים (Chain Studio)',
    subtitle: 'הרצת תהליכי AI רב-שלביים מקצה לקצה מול Gemini.',
    desc: 'בנה שרשרת שבה פלט של כל שלב מוזרק אוטומטית לשלב הבא באמצעות {{input}}, {{prev_output}} ו-{{step_1}}. בחר מ-3 תבניות פתיחה מוכנות או חבר פרומפטים מהספרייה שלך.',
    highlights: [
      'תצוגת צינור שלבים נוחה לנייד ולמחשב + תרשים זרימה מסונכרן',
      'שליטה מתקדמת בכל שלב: מודל Gemini, רמת חשיבה והוראת מערכת',
      'היסטוריית הרצות שמורה ושמירת תוצר סופי ישירות לספרייה',
    ],
    icon: GitBranch,
    accentBg: 'bg-emerald-600',
    badge: 'חדש · שרשראות AI',
    ctaLabel: 'פתח את סטודיו השרשראות',
    ctaAction: 'workflows',
  },
  {
    title: 'מאמן פרומפטים AI — רובריקה ו-Diff',
    subtitle: 'אבחון אמיתי ב-6 מדדים ושכתוב מילה-במילה בלחיצה.',
    desc: 'מאמן ה-AI מעריך כל פרומפט מול 6 קריטריוני איכות (תפקיד, בהירות, ספציפיות, פורמט פלט, מגבלות ומשתנים) ומייצר שכתוב משופר לפי מיקוד שתבחר.',
    highlights: [
      '5 מצבי מיקוד: פרודקשן מלא, חדות ודיוק, פלט מובנה, קיצור ויצירתיות',
      'השוואת הבדלים מילה-במילה (Diff), תצוגת לפני/אחרי ועריכה חופשית',
      'החלה עם שמירת גרסה קודמת בהיסטוריה או שמירה כפרומפט חדש',
    ],
    icon: FileDiff,
    accentBg: 'bg-amber-600',
    badge: 'חדש · מאמן AI',
    ctaLabel: 'נסה את מאמן ה-AI עכשיו',
    ctaAction: 'coach',
  },
  {
    title: 'בדיקה חיה עם תרחישים שמורים והשוואות',
    subtitle: 'הרץ ובדוק שינויים בלי להקליד משתנים מחדש.',
    desc: 'ב-Live Test המובנה בעורך ניתן לשמור תרחישי בדיקה (Presets) עם ערכי משתנים קבועים, להריץ מול Gemini ולראות השוואת פלטים צד-מול-צד לפני ואחרי כל עריכה.',
    highlights: [
      'זיהוי אוטומטי של משתני {{variable}} ומילוי מהיר',
      'שמירת תרחישי בדיקה חוזרים לכל פרומפט',
      'השוואת איכות, זמן תגובה וטוקנים בין גרסאות',
    ],
    icon: Play,
    accentBg: 'bg-sky-600',
    badge: 'בדיקות חיות',
  },
  {
    title: 'קהילה, ערכות נבחרות ויוצרים',
    subtitle: 'ייבוא ערכות שלמות בלחיצה אחת ומעקב אחר יוצרים.',
    desc: 'גלה פרומפטים מובילים מהקהילה, דרג ותן לייקים, פתח פרופילי יוצרים כדי לעקוב אחריהם ולסנן לפי "נעקבים", וייבא ערכות פרומפטים שלמות לתיקייה מסודרת.',
    highlights: [
      'ערכות פרומפטים נבחרות לפיתוח, שיווק, תמונות AI וניהול מוצר',
      'פרופילי יוצרים עם מדדי לייקים, דירוג ממוצע וכפתור מעקב',
      'שיתוף ציבורי או שיתוף פרטי בקישור ייחודי',
    ],
    icon: Package,
    accentBg: 'bg-violet-600',
    badge: 'חדש · קהילה וערכות',
    ctaLabel: 'גלה ערכות נבחרות',
    ctaAction: 'community_packs',
  },
  {
    title: 'סרגל הפקודות המאוחד (⌘K / Ctrl+K)',
    subtitle: 'שליטה מלאה בכל המערכת ממקום אחד.',
    desc: 'לחץ על Cmd+K או Ctrl+K מכל מסך כדי לחפש פרומפטים, תיקיות ותגיות, להעתיק מיידית, להפעיל את מאמן ה-AI, לעבור לשרשראות או להחליף מצב פוקוס ותמה.',
    highlights: [
      'ניווט מלא במקלדת (חצים + Enter) והעתקה מהירה מתוך תוצאות החיפוש',
      'הפעלת מאמן AI, שרשראות, ערכות נבחרות ומצב פוקוס נקי',
      'סינון מיידי לפי #תגית או תיקייה',
    ],
    icon: Command,
    accentBg: 'bg-slate-800',
    badge: 'חדש · שליטה מהירה',
    ctaLabel: 'פתח את סרגל הפקודות',
    ctaAction: 'command_palette',
  },
];

export const OnboardingTourModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onFinish,
  onQuickAction,
}) => {
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOpen) return null;

  const step = onboardingSteps[currentStep];
  const IconComponent = step.icon;
  const isLastStep = currentStep === onboardingSteps.length - 1;

  const markCompleteAndClose = () => {
    localStorage.setItem('promptvault_onboarded_v1', 'true');
    onClose();
  };

  const handleNext = () => {
    if (isLastStep) {
      if (onFinish) onFinish();
      markCompleteAndClose();
    } else {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleTriggerCta = () => {
    if (!step.ctaAction || !onQuickAction) return;
    markCompleteAndClose();
    onQuickAction(step.ctaAction);
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[190] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
        onClick={markCompleteAndClose}
        dir="rtl"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 18 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-xl max-h-[90dvh] bg-white dark:bg-[#111114] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="shrink-0 px-5 sm:px-6 py-4 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]">
            <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
              <span className="text-indigo-600 dark:text-indigo-400">
                שלב {currentStep + 1} מתוך {onboardingSteps.length}
              </span>
              <span className="text-slate-300 dark:text-white/20">·</span>
              <span className="text-slate-500 dark:text-slate-400">{step.badge}</span>
            </div>
            <button
              type="button"
              onClick={markCompleteAndClose}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl transition-colors"
              aria-label="סגור מדריך"
              title="סגור מדריך"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-5">
            {currentStep === 0 ? (
              <BrandLogo size="lg" />
            ) : (
              <div className={`w-13 h-13 rounded-2xl ${step.accentBg} text-white flex items-center justify-center shadow-md`}>
                <IconComponent className="w-6 h-6" />
              </div>
            )}

            <div className="space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {step.title}
              </h2>
              <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                {step.subtitle}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                {step.desc}
              </p>
            </div>

            <ul className="space-y-2 pt-1">
              {step.highlights.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200"
                >
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {step.ctaLabel && step.ctaAction && onQuickAction && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleTriggerCta}
                  className="min-h-[42px] px-4 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>{step.ctaLabel}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Step Dots */}
            <div className="flex items-center justify-center gap-2 pt-2">
              {onboardingSteps.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentStep(idx)}
                  aria-label={`עבור לשלב ${idx + 1}: ${s.title}`}
                  className={`h-2 rounded-full transition-all ${
                    currentStep === idx
                      ? 'w-8 bg-indigo-600 dark:bg-indigo-400'
                      : 'w-2 bg-slate-200 dark:bg-white/15 hover:bg-slate-300'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Footer Controls */}
          <div className="shrink-0 px-5 sm:px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-slate-50/80 dark:bg-white/[0.02] border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={markCompleteAndClose}
              className="min-h-[44px] text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white px-3 transition-colors whitespace-nowrap"
            >
              דלג על המדריך
            </button>

            <div className="flex items-center gap-2">
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="min-h-[44px] px-4 bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs transition-colors border border-slate-200 dark:border-white/10 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowRight className="w-4 h-4" />
                  הקודם
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[44px] px-5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors shadow-sm flex items-center gap-1.5 whitespace-nowrap"
              >
                {isLastStep ? (
                  <>
                    <Check className="w-4 h-4" />
                    בוא נתחיל לעבוד
                  </>
                ) : (
                  <>
                    הבא
                    <ArrowLeft className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
