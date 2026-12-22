import React, { useState, useRef, useEffect } from 'react';
import { ExternalLink, ChevronDown, Bot, Sparkles, Search, Zap, Check } from 'lucide-react';
import { AI_LAUNCHER_TARGETS, launchInAiPlatform } from '../utils/aiLauncher';

interface Props {
  content: string;
  onLaunch?: (targetName: string) => void;
  className?: string;
  variant?: 'button' | 'compact';
}

export const AiLauncherMenu: React.FC<Props> = ({
  content,
  onLaunch,
  className = '',
  variant = 'button'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [justLaunched, setJustLaunched] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
      return () => document.removeEventListener('mousedown', handleOutside);
    }
  }, [isOpen]);

  const handleSelect = (targetId: string, targetName: string) => {
    launchInAiPlatform(targetId, content);
    setJustLaunched(targetId);
    onLaunch?.(targetName);
    setTimeout(() => {
      setJustLaunched(null);
      setIsOpen(false);
    }, 1200);
  };

  const getIcon = (targetId: string) => {
    switch (targetId) {
      case 'chatgpt': return <Bot className="w-3.5 h-3.5 text-emerald-500" />;
      case 'claude': return <Sparkles className="w-3.5 h-3.5 text-amber-500" />;
      case 'perplexity': return <Search className="w-3.5 h-3.5 text-teal-500" />;
      case 'google-aistudio': return <Zap className="w-3.5 h-3.5 text-blue-500" />;
      default: return <ExternalLink className="w-3.5 h-3.5 text-indigo-500" />;
    }
  };

  return (
    <div className={`relative inline-block ${className}`} ref={menuRef} dir="rtl">
      {variant === 'button' ? (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 hover:from-emerald-500/20 hover:to-teal-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-xs font-bold transition-all shadow-xs"
          title="פתח ישירות במודלי צ'אט (ChatGPT / Claude / Perplexity)"
        >
          <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>שגר לצ'אט AI</span>
          <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
          title="שגר ישירות לצ'אט חיצוני"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      )}

      {isOpen && (
        <div className="absolute top-full start-0 mt-1.5 w-64 bg-white dark:bg-[#181818] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl p-2 z-50 text-start">
          <div className="px-2.5 py-1 text-[10px] font-black text-slate-400">
            בחר פלטפורמה לשיגור ישיר
          </div>
          <div className="space-y-1">
            {AI_LAUNCHER_TARGETS.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelect(t.id, t.name)}
                className="w-full text-start px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between group transition-colors"
              >
                <div className="flex items-center gap-2">
                  {getIcon(t.id)}
                  <div>
                    <span className="font-bold block">{t.name}</span>
                    <span className="text-[10px] text-slate-400 font-normal">{t.description}</span>
                  </div>
                </div>
                {justLaunched === t.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                ) : (
                  <ExternalLink className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                )}
              </button>
            ))}
          </div>
          <div className="p-2 border-t border-slate-100 dark:border-white/5 mt-1 text-[10px] text-slate-400">
            💡 הטקסט מועתק אוטומטית ללוח כגיבוי לפני הפתיחה
          </div>
        </div>
      )}
    </div>
  );
};
