import { apiFetch } from '../utils/api';
import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, Loader2 } from 'lucide-react';
import { Prompt, Folder } from '../types';

interface Props {
  prompts: Prompt[];
  folders: Folder[];
  onSelectPrompt: (id: string) => void;
}

export const CollectionAssistant: React.FC<Props> = ({ prompts, folders, onSelectPrompt }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{role: 'user'|'assistant', text: string}[]>([{
    role: 'assistant', text: 'היי! אני העוזר האישי של המאגר שלך. תשאל אותי משהו כמו "איפה יש לי פרומפטים לשיווק?" או "תסכם לי את התיקייה הכללית".'
  }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const newMessages = [...messages, { role: 'user' as const, text: input }];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const key = localStorage.getItem("promptvault_gemini_key") || "";
      const collectionData = {
        folders: folders.map(f => ({ id: f.id, name: f.name })),
        prompts: prompts.map(p => ({ id: p.id, title: p.title, folder: p.folder, tags: p.tags }))
      };

      const res = await apiFetch('/api/gemini/collection-chat', {
        method: 'POST',
        headers: { "Content-Type": "application/json", ...(key ? { "x-gemini-api-key": key } : {}) },
        body: JSON.stringify({ 
          messages: newMessages.map(m => ({ role: m.role, content: m.text })),
          collectionData
        })
      });
      const data = await res.json();
      setMessages([...newMessages, { role: 'assistant', text: data.text }]);
    } catch (e) {
      setMessages([...newMessages, { role: 'assistant', text: 'שגיאה בתקשורת עם השרת.' }]);
    }
    setLoading(false);
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="פתח עוזר מאגר"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 left-4 sm:left-6 w-14 h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95 z-50"
        >
          <Bot className="w-6 h-6" />
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 inset-x-3 sm:inset-x-auto sm:left-6 w-auto sm:w-96 h-[min(70dvh,500px)] bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl flex flex-col z-50 overflow-hidden">
          <div className="bg-indigo-600 text-white px-4 py-2.5 flex justify-between items-center shrink-0">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Bot className="w-5 h-5" />
              <span>עוזר המאגר</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="סגור עוזר"
              className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] flex items-center justify-center hover:bg-white/20 rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-[#111]">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-bl-sm'
                      : 'bg-white dark:bg-[#1a1a1a] text-slate-800 dark:text-slate-200 rounded-br-sm border border-slate-200 dark:border-white/10 shadow-sm'
                  }`}
                  dir="auto"
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 shadow-sm rounded-2xl rounded-br-sm px-4 py-3 flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="p-2.5 sm:p-3 bg-white dark:bg-[#1a1a1a] border-t border-slate-200 dark:border-white/10 shrink-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                placeholder="שאל אותי משהו..."
                className="flex-1 min-w-0 min-h-[44px] bg-slate-100 dark:bg-white/5 border border-transparent focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm outline-none text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={loading || !input.trim()}
                aria-label="שלח הודעה"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
