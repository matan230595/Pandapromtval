import React, { useEffect, useState, useCallback } from 'react';
import { Prompt, SharedPromptLink } from '../types';
import { db, auth, loginWithGoogle } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  AlertTriangle, Loader2, Sparkles, Copy, Check, 
  Download, GitFork, Lock, Link2, Globe, MessageCircle, LogIn
} from 'lucide-react';
import { motion } from 'motion/react';
import { loadCategories } from '../utils/categories';
import { PromptRemixModal } from './PromptRemixModal';
import { BrandLogo } from './BrandLogo';
import { fetchSharedLinkById } from '../utils/shareService';
import { FormattedPromptView } from './FormattedPromptView';

interface Props {
  promptId?: string | null;
  shareId?: string | null;
}

export const SharedPromptView: React.FC<Props> = ({ promptId, shareId }) => {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [sharedMeta, setSharedMeta] = useState<SharedPromptLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [copied, setCopied] = useState(false);
  const [imported, setImported] = useState(false);
  const [isRemixOpen, setIsRemixOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  const showInlineToast = (msg: string, type: string) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setCurrentUser(u));
    return () => unsub();
  }, []);

  const loadSharedPrompt = useCallback(async () => {
    setLoading(true);
    setAccessDenied(false);

    // 1. Check base64 self-contained payload
    const urlParams = new URLSearchParams(window.location.search);
    const b64 = urlParams.get('shared_prompt_b64');
    if (b64) {
      try {
        const decoded = JSON.parse(decodeURIComponent(escape(atob(b64))));
        if (decoded && decoded.title) {
          setPrompt(decoded as Prompt);
          setLoading(false);
          return;
        }
      } catch (e) {
        console.error('Failed to decode base64 prompt:', e);
      }
    }

    // 2. Check ?s={shortId} or ?share={shareId} private / unlisted link in Firestore shared_links
    const effectiveShareId = shareId || urlParams.get('s') || urlParams.get('share');
    if (effectiveShareId) {
      try {
        const linkDoc = await fetchSharedLinkById(effectiveShareId);
        if (linkDoc) {
          setSharedMeta(linkDoc);
          setPrompt({
            id: linkDoc.promptId,
            title: linkDoc.title,
            description: linkDoc.description,
            content: linkDoc.content,
            platform: linkDoc.platform || 'General',
            tags: linkDoc.tags || [],
            categories: linkDoc.categories || [],
            type: linkDoc.type || 'text',
            variables: linkDoc.variables || [],
            folder: 'work',
            favorite: false,
            createdAt: linkDoc.createdAt,
            updatedAt: linkDoc.updatedAt || linkDoc.createdAt,
            useCount: 0,
            projectId: null,
            language: 'he',
          });
          setLoading(false);
          return;
        }
      } catch (err: any) {
        if (err?.code === 'permission-denied') {
          setAccessDenied(true);
          setLoading(false);
          return;
        }
        console.error('Error fetching private shared link:', err);
      }
    }

    // 3. Check local prompts if promptId matches
    const effectivePromptId = promptId || urlParams.get('shared');
    if (effectivePromptId && effectivePromptId !== 'b64') {
      try {
        const local = localStorage.getItem('promptvault_prompts');
        if (local) {
          const parsed: Prompt[] = JSON.parse(local);
          const found = parsed.find(p => p.id === effectivePromptId);
          if (found) {
            setPrompt(found);
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        console.error('Local prompt lookup error:', e);
      }

      // 4. Query Firestore public_prompts collection
      try {
        const docRef = doc(db, 'public_prompts', effectivePromptId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setPrompt({ id: docSnap.id, ...(docSnap.data() as any) } as Prompt);
        }
      } catch (err) {
        console.error('Error fetching public prompt:', err);
      }
    }

    setLoading(false);
  }, [promptId, shareId, currentUser?.uid]);

  useEffect(() => {
    loadSharedPrompt();
  }, [loadSharedPrompt]);

  const handleCopy = () => {
    if (!prompt) return;
    navigator.clipboard.writeText(prompt.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleImportToMyVault = async () => {
    if (!prompt) return;
    try {
      const saved = localStorage.getItem('promptvault_prompts');
      const current: Prompt[] = saved ? JSON.parse(saved) : [];
      const newId = 'p_imported_' + Date.now();
      const newPrompt: Prompt = {
        ...prompt,
        id: newId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        useCount: 0,
        isPublic: false,
      };
      localStorage.setItem('promptvault_prompts', JSON.stringify([newPrompt, ...current]));

      if (auth.currentUser) {
        try {
          await setDoc(doc(db, 'users', auth.currentUser.uid, 'prompts', newId), newPrompt);
        } catch {
          // stored locally regardless
        }
      }

      setImported(true);
      setTimeout(() => {
        window.location.href = '/';
      }, 1000);
    } catch (e) {
      console.error('Failed to import prompt to vault', e);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#0a0a0a] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <span className="text-xs text-slate-500 font-semibold">טוען פרומפט משותף...</span>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#0a0a0a] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-[#111] rounded-2xl sm:rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl border border-slate-200 dark:border-white/10 text-center space-y-4" dir="rtl">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">פרומפט פרטי לחברים בלבד</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {currentUser
              ? `הפרומפט הזה שותף באופן פרטי עבור כתובות אימייל מורשות בלבד (מחובר כעת: ${currentUser.email}).`
              : 'הפרומפט שותף באופן פרטי לחברים לפי כתובת אימייל. התחבר עם חשבון Google שלך כדי לאמת גישה.'}
          </p>
          {!currentUser && (
            <button
              onClick={async () => {
                await loginWithGoogle();
              }}
              className="w-full min-h-[44px] py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition-colors shadow-xs flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>התחבר עם Google כדי לצפות בפרומפט</span>
            </button>
          )}
          <button 
            onClick={() => window.location.href = '/'} 
            className="w-full min-h-[44px] py-2.5 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 rounded-xl font-bold text-xs transition-colors"
          >
            חזרה לכספת הפרומפטים
          </button>
        </div>
      </div>
    );
  }

  if (!prompt) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#0a0a0a] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-[#111] rounded-2xl sm:rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl border border-slate-200 dark:border-white/10 text-center space-y-4" dir="rtl">
          <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
          <h1 className="text-xl font-black text-slate-900 dark:text-white">הפרומפט לא נמצא</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            ייתכן שהקישור שגוי, שהגישה אליו בוטלה ע&quot;י היוצר, או שהוסר.
          </p>
          <button 
            onClick={() => window.location.href = '/'} 
            className="w-full min-h-[44px] py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition-colors shadow-xs"
          >
            חזרה לכספת הפרומפטים
          </button>
        </div>
      </div>
    );
  }

  const canRemix = sharedMeta ? sharedMeta.allowRemix !== false : true;

  return (
    <div className="min-h-[100dvh] bg-slate-50 dark:bg-[#0a0a0a] font-sans selection:bg-indigo-500/20 pb-[env(safe-area-inset-bottom)]" dir="rtl">
      {/* Header */}
      <header className="bg-white/90 dark:bg-[#111]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:py-4 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="md" />
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold text-base text-slate-900 dark:text-white tracking-tight">PandaPrompt</span>
              {sharedMeta ? (
                <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {sharedMeta.visibility === 'private_friends' ? <Lock className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
                  {sharedMeta.visibility === 'private_friends' ? 'שיתוף פרטי לחברים' : 'קישור פרטי סודי'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
                  <Globe className="w-3 h-3" />
                  פרומפט משותף
                </span>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            {canRemix && (
              <button 
                onClick={() => setIsRemixOpen(true)}
                className="min-h-[40px] sm:min-h-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-xs transition-all active:scale-95"
                title="שכפל והתאם אישית פרומפט זה ב-AI"
              >
                <GitFork className="w-3.5 h-3.5" />
                <span>Remix עם AI 🔀</span>
              </button>
            )}

            <button 
              onClick={handleImportToMyVault}
              className={`min-h-[40px] sm:min-h-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all shadow-xs ${
                imported 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              {imported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              <span>{imported ? 'נשמר לכספת שלך! ✓' : 'שמור לכספת שלי'}</span>
            </button>

            <button 
              onClick={() => window.location.href = '/'}
              className="min-h-[40px] sm:min-h-0 text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 transition-colors"
            >
              פתח אפליקציה
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto p-3 sm:p-8 space-y-5 sm:space-y-6">
        {sharedMeta?.message && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-l from-indigo-50 via-purple-50/60 to-white dark:from-indigo-950/40 dark:via-purple-950/20 dark:to-[#121212] border border-indigo-200/70 dark:border-indigo-800/40 flex items-start gap-3 shadow-xs"
          >
            <div className="w-9 h-9 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-4.5 h-4.5" />
            </div>
            <div className="space-y-1 text-xs">
              <div className="font-extrabold text-indigo-900 dark:text-indigo-200">
                הודעה אישית מאת {sharedMeta.ownerName}:
              </div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {sharedMeta.message}
              </p>
            </div>
          </motion.div>
        )}

        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-[#121212] rounded-2xl sm:rounded-3xl p-4 sm:p-10 shadow-sm border border-slate-200 dark:border-white/10"
        >
          {/* Prompt Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 mb-8 border-b border-slate-100 dark:border-white/5 pb-6">
            <div className="space-y-3 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 px-2.5 py-0.5 rounded-lg text-xs font-bold uppercase tracking-wider">
                  {prompt.platform}
                </span>

                {sharedMeta?.ownerName && (
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    שותף ע&quot;י {sharedMeta.ownerName}
                  </span>
                )}

                {(prompt.categories || []).map(catId => {
                  const catList = loadCategories();
                  const found = catList.find(c => c.id === catId || c.name === catId);
                  const name = found ? found.name : catId;
                  const color = found ? found.color : '#6366f1';
                  return (
                    <span 
                      key={catId} 
                      className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-lg border shadow-2xs"
                      style={{
                        backgroundColor: `${color}15`,
                        color: color,
                        borderColor: `${color}35`
                      }}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                      <span>{name}</span>
                    </span>
                  );
                })}

                {(prompt.tags || []).map(t => (
                  <span key={t} className="text-xs px-2.5 py-0.5 bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 rounded-lg font-semibold border border-slate-200/60 dark:border-white/10">
                    #{t}
                  </span>
                ))}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
                {prompt.title}
              </h1>

              {prompt.description && (
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm">
                  {prompt.description}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button 
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition-colors shadow-xs"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'הועתק ללוח!' : 'העתק פרומפט'}</span>
              </button>
            </div>
          </div>

          {/* Prompt Body with rich syntax-highlighted code blocks */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">
              תוכן הפרומפט:
            </label>
            <div className="p-5 bg-slate-50 dark:bg-[#181818] rounded-2xl border border-slate-200/80 dark:border-white/5">
              <FormattedPromptView content={prompt.content} />
            </div>
          </div>
        </motion.div>
      </main>

      <PromptRemixModal
        isOpen={isRemixOpen}
        onClose={() => setIsRemixOpen(false)}
        sourcePrompt={prompt}
        onSaveRemix={(remixed) => {
          try {
            const saved = localStorage.getItem('promptvault_prompts');
            const current: Prompt[] = saved ? JSON.parse(saved) : [];
            const newPrompt: Prompt = {
              ...prompt,
              ...remixed,
              id: 'p_remix_' + Date.now(),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              useCount: 0
            } as Prompt;
            localStorage.setItem('promptvault_prompts', JSON.stringify([newPrompt, ...current]));
            window.location.href = '/';
          } catch (e) {
            console.error('Failed to save remixed prompt', e);
          }
        }}
        onShowToast={(msg, type) => {
          showInlineToast(msg, type);
        }}
      />
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 start-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xl"
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
};
