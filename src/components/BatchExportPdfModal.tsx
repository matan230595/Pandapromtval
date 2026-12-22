import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, FileText, Download, Printer, Check, Folder as FolderIcon,
  Search, Sliders, CheckSquare, Square, Sparkles, Loader2, BookOpen, List
} from 'lucide-react';
import { Prompt, Folder, PlatformConfig } from '../types';
import { downloadPromptsPdf, printPromptsDocument, PdfExportOptions } from '../utils/pdfExport';

interface BatchExportPdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  prompts: Prompt[];
  folders: Folder[];
  platforms: Record<string, PlatformConfig>;
  initialFolderId?: string;
  initialSelectedPromptIds?: string[];
  onShowToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const BatchExportPdfModal: React.FC<BatchExportPdfModalProps> = ({
  isOpen,
  onClose,
  prompts,
  folders,
  platforms,
  initialFolderId,
  initialSelectedPromptIds = [],
  onShowToast,
}) => {
  const [exportMode, setExportMode] = useState<'folder' | 'selected'>(
    initialFolderId ? 'folder' : initialSelectedPromptIds.length > 0 ? 'selected' : 'folder'
  );
  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    initialFolderId || (folders[0]?.id || 'all')
  );
  const [selectedPromptIds, setSelectedPromptIds] = useState<string[]>(
    initialSelectedPromptIds.length > 0 ? initialSelectedPromptIds : []
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [documentTitle, setDocumentTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [includeContent, setIncludeContent] = useState(true);
  const [includeTags, setIncludeTags] = useState(true);
  const [includePlatforms, setIncludePlatforms] = useState(true);
  const [includeOutputs, setIncludeOutputs] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  // Set default title based on mode/folder
  React.useEffect(() => {
    if (exportMode === 'folder') {
      if (selectedFolderId === 'all') {
        setDocumentTitle('קטלוג כל הפרומפטים');
      } else {
        const folder = folders.find(f => f.id === selectedFolderId);
        setDocumentTitle(`קטלוג פרומפטים - ${folder?.name || 'תיקייה'}`);
      }
    } else {
      setDocumentTitle('אוסף פרומפטים נבחרים');
    }
  }, [exportMode, selectedFolderId, folders]);

  // Update selectedPromptIds if initialSelectedPromptIds changes
  React.useEffect(() => {
    if (initialSelectedPromptIds.length > 0) {
      setSelectedPromptIds(initialSelectedPromptIds);
      setExportMode('selected');
    }
  }, [initialSelectedPromptIds]);

  // Filter prompts to be exported
  const targetPrompts = useMemo(() => {
    if (exportMode === 'folder') {
      if (selectedFolderId === 'all') {
        return prompts;
      }
      return prompts.filter(p => p.folder === selectedFolderId);
    } else {
      return prompts.filter(p => selectedPromptIds.includes(p.id));
    }
  }, [exportMode, selectedFolderId, selectedPromptIds, prompts]);

  // Search filtered prompts for multi-select list
  const listPrompts = useMemo(() => {
    if (!searchQuery.trim()) return prompts;
    const q = searchQuery.toLowerCase();
    return prompts.filter(p => 
      (p.title || '').toLowerCase().includes(q) ||
      (p.content || '').toLowerCase().includes(q) ||
      (p.tags || []).some(t => t.toLowerCase().includes(q))
    );
  }, [prompts, searchQuery]);

  const toggleSelectPrompt = (id: string) => {
    setSelectedPromptIds(prev => 
      prev.includes(id) ? prev.filter(pId => pId !== id) : [...prev, id]
    );
  };

  const handleSelectAllInList = () => {
    const allIds = listPrompts.map(p => p.id);
    setSelectedPromptIds(allIds);
  };

  const handleClearSelection = () => {
    setSelectedPromptIds([]);
  };

  const estimatedFootprint = useMemo(() => {
    const totalChars = targetPrompts.reduce((sum, p) => {
      let chars = (p.title || '').length + (p.description || '').length + 80;
      if (includeContent) chars += (p.content || '').length;
      if (includeContent && includeOutputs) chars += (p.exampleOutput || '').length;
      if (includeNotes) chars += (p.notes || '').length;
      if (includeTags) chars += (p.tags || []).join(' ').length;
      return sum + chars;
    }, 0);
    const approxPages = Math.max(
      1,
      includeContent
        ? Math.ceil(totalChars / 2200)
        : Math.ceil(targetPrompts.length / 8)
    );
    return {
      approxPages,
      approxKb: Math.max(12, Math.round((totalChars * 1.35) / 1024 + approxPages * 18)),
    };
  }, [targetPrompts, includeContent, includeOutputs, includeNotes, includeTags]);

  const getExportOptions = (): PdfExportOptions => ({
    documentTitle: documentTitle.trim() || 'קטלוג פרומפטים',
    subtitle: subtitle.trim() || undefined,
    includeContent,
    includeTags,
    includePlatforms,
    includeNotes,
    includeOutputs: includeContent ? includeOutputs : false,
    theme: 'clean'
  });

  const handleDownloadPdf = async () => {
    if (targetPrompts.length === 0) {
      onShowToast('אין פרומפטים שנבחרו לייצוא', 'error');
      return;
    }

    setIsExporting(true);
    try {
      await downloadPromptsPdf(targetPrompts, folders, platforms, getExportOptions());
      onShowToast(`הורדת קובץ ה-PDF החלה בהצלחה (${targetPrompts.length} פרומפטים)!`, 'success');
      onClose();
    } catch (err: any) {
      console.error('PDF download error:', err);
      // Fallback to print
      onShowToast('נכשל הורדת קובץ ישיר, פותח חלון הדפסה חלופי...', 'info');
      printPromptsDocument(targetPrompts, folders, platforms, getExportOptions());
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintDocument = () => {
    if (targetPrompts.length === 0) {
      onShowToast('אין פרומפטים שנבחרו לייצוא', 'error');
      return;
    }

    try {
      printPromptsDocument(targetPrompts, folders, platforms, getExportOptions());
      onShowToast('חלון הדפסה נפתח בהצלחה!', 'success');
      onClose();
    } catch (err: any) {
      onShowToast(err.message || 'שגיאה בפתיחת חלון הדפסה', 'error');
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        dir="rtl"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="bg-white dark:bg-[#121316] border border-slate-200/80 dark:border-white/10 rounded-3xl w-full max-w-2xl max-h-[90dvh] shadow-2xl flex flex-col overflow-hidden text-slate-800 dark:text-slate-100"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-5 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between bg-slate-50/50 dark:bg-white/5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  ייצוא לקובץ PDF מעוצב
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ייצא תיקייה שלמה או רשימת פרומפטים נבחרים למסמך PDF מקצועי ומעוצב
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            
            {/* Mode selection tabs */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                מה ברצונך לייצא?
              </label>
              <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-white/5 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setExportMode('folder')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                    exportMode === 'folder'
                      ? 'bg-white dark:bg-[#1e1f23] text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <FolderIcon className="w-4 h-4" />
                  <span>תיקייה שלמה ({folders.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setExportMode('selected')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                    exportMode === 'selected'
                      ? 'bg-white dark:bg-[#1e1f23] text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CheckSquare className="w-4 h-4" />
                  <span>פרומפטים נבחרים ({selectedPromptIds.length})</span>
                </button>
              </div>
            </div>

            {/* Folder selection mode */}
            {exportMode === 'folder' ? (
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  בחר תיקייה לייצוא
                </label>
                <select
                  value={selectedFolderId}
                  onChange={e => setSelectedFolderId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/50"
                >
                  <option value="all">כל הספרייה ({prompts.length} פרומפטים)</option>
                  {folders.map(f => {
                    const count = prompts.filter(p => p.folder === f.id).length;
                    return (
                      <option key={f.id} value={f.id}>
                        {f.name} ({count} פרומפטים)
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : (
              /* Multi-prompt selection mode */
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                    בחר פרומפטים ({selectedPromptIds.length} מסומנים)
                  </label>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={handleSelectAllInList}
                      className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                    >
                      בחר הכל ({listPrompts.length})
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="text-slate-500 hover:underline"
                    >
                      נקה בחירה
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="סנן פרומפטים לפי שם או תגית..."
                    className="w-full ps-9 pe-3 py-1.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5 border border-slate-200 dark:border-white/10 rounded-2xl">
                  {listPrompts.map(p => {
                    const isChecked = selectedPromptIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => toggleSelectPrompt(p.id)}
                        className={`p-2.5 flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors ${
                          isChecked 
                            ? 'bg-indigo-50/50 dark:bg-indigo-950/20' 
                            : 'hover:bg-slate-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300 shrink-0" />
                          )}
                          <span className={`truncate font-bold ${isChecked ? 'text-indigo-900 dark:text-indigo-200' : 'text-slate-800 dark:text-slate-200'}`}>
                            {p.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {(p.tags || []).slice(0, 2).map(t => (
                            <span key={t} className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-white/10 text-slate-500">
                              #{t}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {listPrompts.length === 0 && (
                    <div className="p-4 text-center text-xs text-slate-400">
                      לא נמצאו פרומפטים התואמים את החיפוש
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Document Details Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-white/5">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                  כותרת המסמך
                </label>
                <input
                  type="text"
                  value={documentTitle}
                  onChange={e => setDocumentTitle(e.target.value)}
                  placeholder="כותרת הקטלוג..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">
                  כותרת משנה (אופציונלי)
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={e => setSubtitle(e.target.value)}
                  placeholder="למשל: ספרית פרומפטים למחלקת שיווק"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>
            </div>

            {/* Export Format Detail Toggle: Full Content vs Titles & Metadata Only */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                רמת פירוט ועיצוב הקובץ
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIncludeContent(true)}
                  className={`text-start p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                    includeContent
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-400 dark:border-indigo-500/60 ring-1 ring-indigo-500/20'
                      : 'bg-white dark:bg-white/[0.02] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <span
                    className={`p-2 rounded-xl shrink-0 ${
                      includeContent
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      תוכן פרומפט מלא
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      כולל את גוף הפרומפט המלא, כותרות, תגיות ודוגמאות פלט.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setIncludeContent(false)}
                  className={`text-start p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                    !includeContent
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-400 dark:border-indigo-500/60 ring-1 ring-indigo-500/20'
                      : 'bg-white dark:bg-white/[0.02] border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                  }`}
                >
                  <span
                    className={`p-2 rounded-xl shrink-0 ${
                      !includeContent
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      כותרות ומטא-דאטה בלבד
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      אינדקס קומפקטי וקל משקל — חוסך עמודים ומקטין את נפח ה-PDF.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Customization checkboxes */}
            <div className="p-3.5 bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 rounded-2xl space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                שדות מטא-דאטה ותוספות:
              </span>

              <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeTags}
                    onChange={e => setIncludeTags(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>תגיות (#tags)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePlatforms}
                    onChange={e => setIncludePlatforms(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>תגיות פלטפורמה (AI Platform)</span>
                </label>

                <label
                  className={`flex items-center gap-2 ${
                    includeContent ? 'cursor-pointer' : 'cursor-not-allowed opacity-45'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={includeContent && includeOutputs}
                    disabled={!includeContent}
                    onChange={e => setIncludeOutputs(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
                  />
                  <span>פלט לדוגמה (Sample Output)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeNotes}
                    onChange={e => setIncludeNotes(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>הערות ותיאור הפרומפט</span>
                </label>
              </div>
            </div>

            {/* Summary preview strip */}
            <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-800/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-indigo-900 dark:text-indigo-200">
                  סה״כ פרומפטים שייוצאו:
                </span>
                <span className="font-extrabold px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white tabular-nums">
                  {targetPrompts.length} פרומפטים
                </span>
              </div>
              <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                {includeContent ? 'תוכן מלא' : 'אינדקס קומפקטי'} · ~{estimatedFootprint.approxPages}{' '}
                {estimatedFootprint.approxPages === 1 ? 'עמוד' : 'עמודים'} (~{estimatedFootprint.approxKb} KB)
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 sm:p-5 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/50 dark:bg-white/5 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
            >
              ביטול
            </button>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* Native Print / Save to PDF */}
              <button
                type="button"
                onClick={handlePrintDocument}
                disabled={isExporting || targetPrompts.length === 0}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/20 bg-white dark:bg-[#1a1a1a] hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                title="פותח תצוגה מקדימה להדפסה ישירה או שמירה כ-PDF וקטורי"
              >
                <Printer className="w-4 h-4 text-slate-500" />
                <span>הדפסה / שמירה (Print)</span>
              </button>

              {/* Direct PDF Download */}
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExporting || targetPrompts.length === 0}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-98 text-white text-xs font-bold transition-all shadow-sm disabled:opacity-50"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>מייצר קובץ PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>הורד קובץ PDF</span>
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
