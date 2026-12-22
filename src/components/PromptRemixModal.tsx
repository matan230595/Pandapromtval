import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  GitFork, Sparkles, X, Check, ArrowRight, Wand2, 
  Briefcase, Globe, Zap, ShieldCheck, Palette, Copy, CornerDownLeft
} from 'lucide-react';
import { Prompt } from '../types';
import { apiFetch } from '../utils/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  sourcePrompt: Prompt | Partial<Prompt> | null;
  onSaveRemix: (remixedPrompt: Partial<Prompt>) => void;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

interface RemixPreset {
  id: string;
  title: string;
  description: string;
  icon: any;
  instruction: string;
}

const PRESETS: RemixPreset[] = [
  {
    id: 'b2b',
    title: 'התאמה עסקית (B2B)',
    description: 'התאמה לתקשורת תאגידית, מקצועית וממוקדת החזר השקעה (ROI)',
    icon: Briefcase,
    instruction: 'התאם את הפרומפט לשימוש ארגוני/עסקי B2B מקצועי, חד, אמין ומנומק היטב.'
  },
  {
    id: 'hebrew',
    title: 'לוקליזציה עברית',
    description: 'תרגום והתאמה טבעית לשפה העברית ולתרבות הישראלית',
    icon: Globe,
    instruction: 'תרגם והתאם את הפרומפט לעברית רהוטה, זורמת וטבעית עם מינוחים מתאימים לישראל.'
  },
  {
    id: 'concise',
    title: 'חדות ומינימליזם',
    description: 'קיצור הטקסט להוראות מדויקות וחסכוניות בטוקנים',
    icon: Zap,
    instruction: 'תמצת וקצר את הפרומפט למינימום ההכרחי ללא מריחות, כך שיניב תשובה מדויקת במינימום טוקנים.'
  },
  {
    id: 'accuracy',
    title: 'אבטחה ודיוק עובדתי',
    description: 'הוספת הנחיות לאימות עובדות ומניעת הזיות (Anti-Hallucination)',
    icon: ShieldCheck,
    instruction: 'הוסף לפרומפט הנחיות קפדניות למניעת הזיות (Anti-Hallucination), חובת ביסוס עובדות והודאה באי-ודאות.'
  },
  {
    id: 'creative',
    title: 'עושר יצירתי וקריאייטיב',
    description: 'העשרת שפה, מטפורות וסגנון כתיבה ייחודי',
    icon: Palette,
    instruction: 'העשר את הפרומפט בסגנון יצירתי, מקורי, מלא השראה ובעל עומק רעיוני.'
  }
];

export const PromptRemixModal: React.FC<Props> = ({
  isOpen,
  onClose,
  sourcePrompt,
  onSaveRemix,
  onShowToast
}) => {
  const [customInstruction, setCustomInstruction] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>('b2b');
  const [isGenerating, setIsGenerating] = useState(false);
  const [remixedResult, setRemixedResult] = useState<{
    title: string;
    content: string;
    tags: string[];
    explanation?: string;
  } | null>(null);

  if (!isOpen || !sourcePrompt) return null;

  const handleGenerateRemix = async () => {
    setIsGenerating(true);
    setRemixedResult(null);

    const activePreset = PRESETS.find(p => p.id === selectedPresetId);
    const instruction = [
      activePreset?.instruction,
      customInstruction.trim()
    ].filter(Boolean).join('. ');

    const systemInstruction = `אתה מומחה על להנדסת פרומפטים ו-Remix של תוכן ל-AI.
מטרתך לשדרג, לפצל (Fork) ולהתאים את הפרומפט המקורי לפי הוראות המשתמש.
החזר אך ורק אובייקט JSON תקין במבנה הבא:
{
  "title": "שם הפרומפט המשודרג (Remix)",
  "content": "תוכן הפרומפט המשודרג המלא והמוכן לשימוש",
  "tags": ["תגית1", "תגית2", "Remix"],
  "explanation": "הסבר קצר בעברית של השינויים שבוצעו"
}`;

    const userMessage = `פרומפט מקורי:
כותרת: ${sourcePrompt.title}
פלטפורמה: ${sourcePrompt.platform}
תוכן:
"""
${sourcePrompt.content}
"""

הוראות ה-Remix:
${instruction || 'שדרג את הפרומפט והפוך אותו לאפקטיבי יותר'}`;

    try {
      const res = await apiFetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          model: 'gemini-4-hydrogen',
          systemInstruction
        })
      });

      if (!res.ok) throw new Error('שגיאה בתקשורת עם ה-AI');
      const data = await res.json();
      const rawText = data.reply || data.content || data.text || '';
      const cleanJson = rawText.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleanJson);

      setRemixedResult({
        title: parsed.title || `Remix: ${sourcePrompt.title}`,
        content: parsed.content || sourcePrompt.content || '',
        tags: Array.isArray(parsed.tags) ? parsed.tags : ['Remix', ...(sourcePrompt.tags || [])],
        explanation: parsed.explanation || 'הפרומפט פוצל ושודרג בהצלחה'
      });
      onShowToast('ה-Remix נוצר בהצלחה! ✨', 'success');
    } catch (e: any) {
      console.error(e);
      onShowToast('שגיאה ביצירת ה-Remix', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToVault = () => {
    if (!remixedResult) return;
    onSaveRemix({
      title: remixedResult.title,
      content: remixedResult.content,
      tags: remixedResult.tags,
      platform: sourcePrompt.platform || 'General',
      forkedFromId: sourcePrompt.id,
      forkedFromTitle: sourcePrompt.title,
      categories: sourcePrompt.categories || []
    });
    onShowToast(`הפרומפט "${remixedResult.title}" נשמר לכספת שלך! 🔀`, 'success');
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-md overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 15 }}
          className="w-full max-w-4xl bg-white dark:bg-[#141414] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[90dvh]"
          dir="rtl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 text-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/15 rounded-2xl backdrop-blur-md">
                <GitFork className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>פיצול ו-Remix מבוסס AI (Prompt Fork & Remix)</span>
                  <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold">
                    AI Powered
                  </span>
                </h3>
                <p className="text-xs text-purple-100 mt-0.5">
                  התאם אישית כל פרומפט לצרכים הספציפיים שלך ושמור גרסה משודרגת
                </p>
              </div>
            </div>

            <button 
              onClick={onClose} 
              className="p-2 text-white/80 hover:text-white rounded-xl hover:bg-white/15 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* Source Prompt Reference Banner */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 block mb-0.5">
                  פרומפט המקור לפיצול (Source Prompt)
                </span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {sourcePrompt.title}
                </h4>
                <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                  {sourcePrompt.content}
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold shrink-0">
                {sourcePrompt.platform || 'כללי'}
              </span>
            </div>

            {/* Presets Grid */}
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-purple-500" />
                <span>בחר סגנון התאמה מהיר (Presets):</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PRESETS.map((preset) => {
                  const Icon = preset.icon;
                  const isSelected = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPresetId(isSelected ? null : preset.id)}
                      className={`p-3 rounded-2xl border text-right transition-all flex items-start gap-2.5 ${
                        isSelected
                          ? 'bg-purple-50/70 dark:bg-purple-950/30 border-purple-500 shadow-xs ring-2 ring-purple-500/20'
                          : 'bg-white dark:bg-white/[0.02] border-slate-200 dark:border-white/10 hover:border-slate-300'
                      }`}
                    >
                      <div className={`p-2 rounded-xl shrink-0 ${isSelected ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-slate-500'}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {preset.title}
                        </div>
                        <div className="text-[10px] text-slate-500 line-clamp-2 mt-0.5">
                          {preset.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Instructions Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span>הוראות מותאמות אישית נוספות (אופציונלי):</span>
                <span className="text-[10px] text-slate-400 font-normal">לדוגמה: "התאם עבור סוכנות נדל״ן בתל אביב"</span>
              </label>
              <textarea
                rows={2}
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                placeholder="כתוב כאן מה לשנות, להוסיף או לחדד בפרומפט..."
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/10 rounded-2xl outline-none focus:ring-2 focus:ring-purple-500 text-slate-800 dark:text-slate-200 resize-none"
              />
            </div>

            {/* Generate Remix Button */}
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleGenerateRemix}
              className="w-full py-3 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:opacity-50 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-purple-500/25 flex items-center justify-center gap-2 transition-all active:scale-98"
            >
              {isGenerating ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>מייצר Remix מותאם אישית ב-AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>הפק Remix עכשיו</span>
                </>
              )}
            </button>

            {/* Remixed Result Preview */}
            {remixedResult && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-5 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/40 space-y-3"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="p-1 rounded-lg bg-purple-600 text-white">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    <h5 className="font-extrabold text-sm text-slate-900 dark:text-white">
                      {remixedResult.title}
                    </h5>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {remixedResult.tags.map(t => (
                      <span key={t} className="text-[10px] px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-bold">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                {remixedResult.explanation && (
                  <p className="text-xs text-purple-900 dark:text-purple-200 bg-white/70 dark:bg-black/30 p-2.5 rounded-xl border border-purple-100 dark:border-white/5 leading-relaxed">
                    💡 <strong>הסבר ה-AI:</strong> {remixedResult.explanation}
                  </p>
                )}

                <div className="p-4 rounded-xl bg-white dark:bg-[#181818] border border-slate-200 dark:border-white/10 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap select-text max-h-56 overflow-y-auto">
                  {remixedResult.content}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleSaveToVault}
                    className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md transition-all active:scale-95 flex items-center gap-2"
                  >
                    <GitFork className="w-4 h-4" />
                    <span>שמור את ה-Remix לכספת שלי!</span>
                  </button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50 dark:bg-white/[0.02] border-t border-slate-200 dark:border-white/10 flex items-center justify-between shrink-0">
            <span className="text-[11px] text-slate-400">
              💡 ה-Remix ישמור ייחוס לפרומפט המקורי ("Forked from")
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-bold rounded-2xl text-xs sm:text-sm hover:opacity-90 transition-all"
            >
              סגור
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
