import { apiFetch } from '../utils/api';
import React from 'react';
import { X, Copy, ArrowRightLeft, Play, Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Prompt } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import Prism from 'prismjs';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  prompts: Prompt[];
  onShowToast: (msg: string, type: 'success' | 'error') => void;
}

export const ComparePromptsView: React.FC<Props> = ({ isOpen, onClose, prompts, onShowToast }) => {
  if (!isOpen || prompts.length !== 2) return null;

  const [p1, p2] = prompts;
  const [testInput, setTestInput] = useState("");
  const [isTesting, setIsTesting] = useState(false);
  const [results, setResults] = useState(["", ""]);

  const handleRunABTest = async () => {
    setIsTesting(true);
    try {
      const [res1, res2] = await Promise.all([
        apiFetch("/api/gemini/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: p1.content + "\n\n" + testInput })
        }),
        apiFetch("/api/gemini/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: p2.content + "\n\n" + testInput })
        })
      ]);
      const data1 = await res1.json();
      const data2 = await res2.json();
      setResults([data1.text || "שגיאה", data2.text || "שגיאה"]);
    } catch (e) {
      onShowToast("שגיאה בהרצת הבדיקה", "error");
    }
    setIsTesting(false);
  };


  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[130] bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm flex flex-col p-0 sm:p-4 md:p-8"
        >
          <div className="bg-slate-50 dark:bg-[#0a0a0a] rounded-none sm:rounded-3xl w-full h-[100dvh] sm:h-full flex flex-col overflow-hidden shadow-2xl sm:border border-slate-200 dark:border-white/10" dir="rtl">
            
            <div className="flex items-center justify-between px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-3.5 sm:py-5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#111] shrink-0">
              <h2 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2.5 sm:gap-3">
                <ArrowRightLeft className="w-5 h-5 sm:w-6 sm:h-6 text-blue-500 shrink-0" />
                <span>השוואת פרומפטים</span>
              </h2>
              <button onClick={onClose} className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl">
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>

            <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden min-h-0">
              {[p1, p2].map((p, idx) => (
                <div key={p.id} className={`md:flex-1 flex flex-col ${idx === 0 ? 'border-b md:border-b-0 md:border-l' : ''} border-slate-200 dark:border-white/10 md:overflow-hidden shrink-0 md:shrink`}>
                  <div className="p-4 sm:p-6 bg-white dark:bg-[#111] shrink-0">
                    <div className="flex items-start justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
                      <h3 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">{p.title}</h3>
                      <button onClick={() => { navigator.clipboard.writeText(p.content); onShowToast("הועתק!", "success"); }} className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-400 hover:text-blue-500 transition-colors shrink-0">
                        <Copy className="w-5 h-5" />
                      </button>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 mb-3 sm:mb-4">
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                        {p.platform}
                      </span>
                      {p.tags?.map(t => (
                        <span key={t} className="text-[10px] px-2 py-0.5 rounded-md font-medium border border-slate-200 dark:border-white/10 text-slate-500">
                          {t}
                        </span>
                      ))}
                    </div>
                    {p.description && <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 line-clamp-3">{p.description}</p>}
                  </div>
                  
                  <div className="md:flex-1 md:overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-[#0a0a0a] min-h-0">
                    <div className="font-sans text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200" dir="auto">
                      {p.content}
                    </div>
                  </div>

                  {results[idx] && (
                    <div className="p-4 sm:p-6 bg-indigo-50/50 dark:bg-indigo-950/20 border-t border-indigo-100 dark:border-indigo-900/30 md:flex-1 md:overflow-y-auto min-h-0">
                      <h4 className="text-sm font-bold text-indigo-600 dark:text-indigo-400 mb-3 flex items-center gap-2">
                        <Sparkles className="w-4 h-4" /> תוצאת מודל
                      </h4>
                      <div className="font-sans text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 dark:text-slate-200" dir="auto">
                        {results[idx]}
                      </div>
                    </div>
                  )}

                </div>
              ))}
            </div>

            <div className="p-4 sm:p-6 pb-[max(1rem,env(safe-area-inset-bottom))] bg-slate-100 dark:bg-[#151515] border-t border-slate-200 dark:border-white/10 shrink-0">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">A/B Testing Sandbox (קלט למבחן)</label>
              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4">
                <input 
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder="הזן משתנים או טקסט לבדיקה משותפת..."
                  className="flex-1 min-w-0 bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500/50 text-sm text-slate-900 dark:text-white"
                />
                <button 
                  onClick={handleRunABTest}
                  disabled={isTesting || !testInput.trim()}
                  className="w-full sm:w-auto min-h-[48px] px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shrink-0"
                >
                  {isTesting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                  הרץ בדיקה
                </button>
              </div>
            </div>

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
