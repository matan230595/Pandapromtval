import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, Plus, X, Layers, Sparkles, Download, Play, 
  Check, ArrowRight, Share2, FolderPlus, Trash2, ExternalLink,
  Code2, Rocket, Search, UserCheck
} from 'lucide-react';
import { Prompt, PromptBundle } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  prompts: Prompt[];
  activePrompt?: Prompt | null;
  onSelectPrompt: (promptId: string) => void;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

const PRESET_PLAYBOOKS: PromptBundle[] = [
  {
    id: 'bundle_launch',
    title: '🚀 ערכת השקת מוצר (Product Launch Suite)',
    description: 'חבילת פרומפטים מקיפה לתכנון, כתיבת קופי שיווקי, הודעות לעיתונות ודפי נחיתה למוצר חדש',
    category: 'Marketing',
    icon: 'Rocket',
    tags: ['השקה', 'שיווק', 'מוצר', 'Copywriting'],
    promptIds: ['p1', 'p2'],
    createdAt: new Date().toISOString(),
    isPreset: true
  },
  {
    id: 'bundle_code_audit',
    title: '🛡️ חבילת ביקורת קוד ואבטחה (Code & Security)',
    description: 'סדרת פרומפטים לבדיקת חולשות אבטחה (OWASP), אופטימיזציית ביצועים וכתיבת בדיקות יחידה מקיפות',
    category: 'Coding',
    icon: 'Code2',
    tags: ['קוד', 'אבטחה', 'Refactoring', 'Testing'],
    promptIds: ['p3'],
    createdAt: new Date().toISOString(),
    isPreset: true
  },
  {
    id: 'bundle_creative_art',
    title: '🎨 סדנת עיצוב ואמנות AI (Creative & Visual Art)',
    description: 'תבניות פרומפטים עשירות ליצירת ויזואליה עוצרת נשימה, ארכיטקטורה ופורטרטים היפר-ריאליסטיים',
    category: 'Art',
    icon: 'Sparkles',
    tags: ['עיצוב', 'Midjourney', 'אמנות', 'תמונות'],
    promptIds: ['p4'],
    createdAt: new Date().toISOString(),
    isPreset: true
  }
];

export const PromptPlaybooksModal: React.FC<Props> = ({
  isOpen,
  onClose,
  prompts,
  activePrompt,
  onSelectPrompt,
  onShowToast
}) => {
  const [bundles, setBundles] = useState<PromptBundle[]>(() => {
    try {
      const saved = localStorage.getItem('promptvault_playbooks');
      return saved ? JSON.parse(saved) : PRESET_PLAYBOOKS;
    } catch {
      return PRESET_PLAYBOOKS;
    }
  });

  const [selectedBundleId, setSelectedBundleId] = useState<string>(PRESET_PLAYBOOKS[0].id);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newCategory, setNewCategory] = useState('Productivity');

  useEffect(() => {
    try {
      localStorage.setItem('promptvault_playbooks', JSON.stringify(bundles));
    } catch (e) {
      console.error(e);
    }
  }, [bundles]);

  const activeBundle = useMemo(() => {
    return bundles.find(b => b.id === selectedBundleId) || bundles[0];
  }, [bundles, selectedBundleId]);

  // Prompts belonging to active bundle
  const bundlePrompts = useMemo(() => {
    if (!activeBundle) return [];
    return activeBundle.promptIds
      .map(id => prompts.find(p => p.id === id))
      .filter((p): p is Prompt => Boolean(p));
  }, [activeBundle, prompts]);

  if (!isOpen) return null;

  const handleCreateBundle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newBundle: PromptBundle = {
      id: `bundle_${Date.now()}`,
      title: newTitle.trim(),
      description: newDescription.trim() || 'חבילת פרומפטים מותאמת אישית',
      category: newCategory,
      promptIds: activePrompt ? [activePrompt.id] : [],
      tags: ['אישי', newCategory],
      createdAt: new Date().toISOString(),
      isPreset: false
    };

    setBundles([newBundle, ...bundles]);
    setSelectedBundleId(newBundle.id);
    setIsCreatingNew(false);
    setNewTitle('');
    setNewDescription('');
    onShowToast(`החבילה "${newBundle.title}" נוצרה בהצלחה! 📚`, 'success');
  };

  const handleAddActivePromptToBundle = () => {
    if (!activePrompt || !activeBundle) return;
    if (activeBundle.promptIds.includes(activePrompt.id)) {
      onShowToast('הפרומפט כבר קיים בחבילה זו', 'info');
      return;
    }

    const updated = bundles.map(b => {
      if (b.id === activeBundle.id) {
        return {
          ...b,
          promptIds: [...b.promptIds, activePrompt.id],
          updatedAt: new Date().toISOString()
        };
      }
      return b;
    });

    setBundles(updated);
    onShowToast(`הפרומפט נוסף לחבילה "${activeBundle.title}"!`, 'success');
  };

  const handleRemovePromptFromBundle = (promptId: string) => {
    if (!activeBundle) return;
    const updated = bundles.map(b => {
      if (b.id === activeBundle.id) {
        return {
          ...b,
          promptIds: b.promptIds.filter(id => id !== promptId),
          updatedAt: new Date().toISOString()
        };
      }
      return b;
    });
    setBundles(updated);
    onShowToast('הפרומפט הוסר מהחבילה', 'info');
  };

  const handleExportBundleMarkdown = () => {
    if (!activeBundle) return;
    let md = `# ${activeBundle.title}\n\n`;
    md += `> ${activeBundle.description}\n\n`;
    md += `**קטגוריה:** ${activeBundle.category} | **תגיות:** ${activeBundle.tags.join(', ')}\n\n`;
    md += `---\n\n`;

    bundlePrompts.forEach((p, idx) => {
      md += `### ${idx + 1}. ${p.title} (${p.platform})\n\n`;
      if (p.description) md += `${p.description}\n\n`;
      md += `\`\`\`\n${p.content}\n\`\`\`\n\n`;
    });

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBundle.title.replace(/[^\w\u0590-\u05FF]/g, '_')}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('החבילה יוצאה כקובץ Markdown בהצלחה! 📄', 'success');
  };

  const handleExportBundleJSON = () => {
    if (!activeBundle) return;
    const exportData = {
      bundle: activeBundle,
      prompts: bundlePrompts,
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBundle.title.replace(/[^\w\u0590-\u05FF]/g, '_')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('החבילה יוצאה כקובץ JSON! 📦', 'success');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-md overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 15 }}
          className="w-full max-w-5xl bg-white dark:bg-[#141414] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[90dvh]"
          dir="rtl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 text-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/15 rounded-2xl backdrop-blur-md">
                <BookOpen className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>חבילות פרומפטים ואוספים (Playbooks & Bundles)</span>
                  <span className="text-[10px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold">
                    Workflow Packs
                  </span>
                </h3>
                <p className="text-xs text-blue-100 mt-0.5">
                  איגוד פרומפטים קשורים לפי נושא, הרצה רציפה ושיתוף חבילות שלמות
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

          {/* Subheader */}
          <div className="px-6 py-3 bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500">החבילות שלי:</span>
              <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {bundles.length} חבילות זמינות
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsCreatingNew(!isCreatingNew)}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>צור חבילת Playbook חדשה</span>
            </button>
          </div>

          {/* Create New Playbook Form */}
          {isCreatingNew && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={handleCreateBundle}
              className="p-4 bg-indigo-50/70 dark:bg-indigo-950/30 border-b border-indigo-200 dark:border-indigo-800/40 grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                placeholder="שם החבילה (למשל: סדרת שיווק בלינקדאין)..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="px-3 py-2 text-xs bg-white dark:bg-[#1a1a1a] border border-indigo-300 dark:border-indigo-700 rounded-xl outline-none"
              />
              <input
                type="text"
                placeholder="תיאור קצר של מטרת החבילה..."
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className="px-3 py-2 text-xs bg-white dark:bg-[#1a1a1a] border border-indigo-300 dark:border-indigo-700 rounded-xl outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-white dark:bg-[#1a1a1a] border border-indigo-300 dark:border-indigo-700 rounded-xl outline-none font-bold"
                >
                  <option value="Marketing">שיווק ופרסום</option>
                  <option value="Coding">קוד ופיתוח</option>
                  <option value="Writing">כתיבה ותוכן</option>
                  <option value="Art">אמנות ועיצוב</option>
                  <option value="Productivity">פרודוקטיביות</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs shrink-0"
                >
                  שמור
                </button>
              </div>
            </motion.form>
          )}

          {/* Main Body */}
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
            {/* Bundles List Sidebar */}
            <div className="w-full md:w-80 border-b md:border-b-0 md:border-s border-slate-200 dark:border-white/10 p-4 overflow-y-auto space-y-2 bg-slate-50/50 dark:bg-[#181818]">
              {bundles.map((b) => {
                const isSelected = b.id === selectedBundleId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBundleId(b.id)}
                    className={`w-full text-right p-3.5 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-white dark:bg-[#202020] border-indigo-500 shadow-md ring-2 ring-indigo-500/20'
                        : 'bg-white/60 dark:bg-white/[0.03] border-slate-200 dark:border-white/5 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {b.title}
                      </span>
                      {b.isPreset && (
                        <span className="text-[10px] bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.2 rounded font-black shrink-0">
                          ערכה מומלצת
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mb-2">
                      {b.description}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold">
                      <span className="flex items-center gap-1">
                        <Layers className="w-3 h-3 text-indigo-500" />
                        <span>{b.promptIds.length} פרומפטים</span>
                      </span>
                      <span className="text-[10px] bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md">
                        {b.category}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Bundle Details */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100/50 dark:bg-[#0f0f0f] flex flex-col">
              {activeBundle && (
                <div className="space-y-4 flex-1">
                  {/* Bundle Header Card */}
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#181818] border border-slate-200 dark:border-white/10 shadow-xs space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {activeBundle.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {activeBundle.description}
                        </p>
                      </div>

                      {/* Add current prompt to bundle button */}
                      {activePrompt && (
                        <button
                          type="button"
                          onClick={handleAddActivePromptToBundle}
                          className="px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <FolderPlus className="w-3.5 h-3.5" />
                          <span>צרף את "{activePrompt.title.slice(0, 16)}..."</span>
                        </button>
                      )}
                    </div>

                    {/* Tags & Meta */}
                    <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-100 dark:border-white/5">
                      {activeBundle.tags.map(t => (
                        <span key={t} className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 font-bold">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Prompts in Bundle */}
                  <div className="space-y-2">
                    <div className="text-xs font-black uppercase tracking-wider text-slate-500 px-1">
                      הפרומפטים בחבילה זו ({bundlePrompts.length})
                    </div>

                    {bundlePrompts.length === 0 ? (
                      <div className="p-8 text-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-white/10 bg-white dark:bg-[#181818] text-slate-400 space-y-2">
                        <Layers className="w-8 h-8 mx-auto text-slate-300 opacity-60" />
                        <p className="text-xs font-bold">עדיין אין פרומפטים בחבילה זו</p>
                        <p className="text-[11px]">בחר פרומפט בכספת ולחץ "צרף לחבילה" להוספתו</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {bundlePrompts.map((p, idx) => (
                          <div
                            key={p.id}
                            className="p-4 rounded-2xl bg-white dark:bg-[#181818] border border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-800 transition-all flex items-start justify-between gap-3 shadow-2xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="w-5 h-5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] flex items-center justify-center shrink-0">
                                  {idx + 1}
                                </span>
                                <h5 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                                  {p.title}
                                </h5>
                                <span className="text-[10px] px-2 py-0.2 rounded-md font-bold uppercase bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 shrink-0">
                                  {p.platform}
                                </span>
                              </div>

                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed font-sans ps-7">
                                {p.content}
                              </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectPrompt(p.id);
                                  onClose();
                                }}
                                className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 font-bold text-xs flex items-center gap-1 transition-colors"
                                title="פתח פרומפט זה בכספת"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>פתח</span>
                              </button>

                              {!activeBundle.isPreset && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePromptFromBundle(p.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                  title="הסר מחבילה"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 bg-slate-50 dark:bg-white/[0.02] border-t border-slate-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportBundleMarkdown}
                disabled={bundlePrompts.length === 0}
                className="px-4 py-2 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center gap-1.5 disabled:opacity-40"
              >
                <Download className="w-4 h-4" />
                <span>ייצא חבילה (Markdown)</span>
              </button>

              <button
                type="button"
                onClick={handleExportBundleJSON}
                disabled={bundlePrompts.length === 0}
                className="px-4 py-2 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center gap-1.5 disabled:opacity-40"
              >
                <Download className="w-4 h-4" />
                <span>ייצא חבילה (JSON)</span>
              </button>
            </div>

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
