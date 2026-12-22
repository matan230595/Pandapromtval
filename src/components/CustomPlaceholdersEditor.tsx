import React, { useState } from 'react';
import { 
  Plus, Trash2, Edit2, Check, X, Sparkles, SlidersHorizontal, 
  HelpCircle, Eye, CornerDownLeft, AlignLeft, Hash, Calendar, 
  ListOrdered, Layers, CheckCircle2, AlertCircle 
} from 'lucide-react';
import { CustomPlaceholder } from '../types';
import { PLACEHOLDER_REGEX } from '../utils/templatingEngine';

interface Props {
  variables?: string[];
  onVariablesChange?: (updated: string[]) => void;
  customPlaceholders: CustomPlaceholder[];
  onChange: (updated: CustomPlaceholder[]) => void;
  promptContent: string;
  onInsertPlaceholder: (placeholderSyntax: string) => void;
  onShowToast?: (msg: string, type: 'success' | 'info' | 'error') => void;
}

export const CustomPlaceholdersEditor: React.FC<Props> = ({
  variables = [],
  onVariablesChange,
  customPlaceholders = [],
  onChange,
  promptContent,
  onInsertPlaceholder,
  onShowToast
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [quickVarInput, setQuickVarInput] = useState('');

  // Form State
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [type, setType] = useState<CustomPlaceholder['type']>('text');
  const [defaultValue, setDefaultValue] = useState('');
  const [optionsStr, setOptionsStr] = useState('');
  const [description, setDescription] = useState('');
  const [required, setRequired] = useState(true);

  const resetForm = () => {
    setName('');
    setLabel('');
    setType('text');
    setDefaultValue('');
    setOptionsStr('');
    setDescription('');
    setRequired(true);
    setIsAdding(false);
    setEditingId(null);
  };

  const startEdit = (ph: CustomPlaceholder) => {
    setEditingId(ph.id);
    setName(ph.name);
    setLabel(ph.label);
    setType(ph.type || 'text');
    setDefaultValue(ph.defaultValue || '');
    setOptionsStr((ph.options || []).join(', '));
    setDescription(ph.description || '');
    setRequired(ph.required ?? true);
    setIsAdding(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name
      .replace(/[\{\}\$\(\)\[\]<>]/g, '')
      .trim()
      .toUpperCase();

    if (!cleanName) {
      onShowToast?.('יש להזין שם משתנה תקין באנגלית או עברית (לדוגמה: ROLE או NAME)', 'error');
      return;
    }

    const cleanLabel = label.trim() || cleanName;
    const options = type === 'select'
      ? optionsStr.split(',').map(s => s.trim()).filter(Boolean)
      : undefined;

    const newPh: CustomPlaceholder = {
      id: editingId || `ph_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: cleanName,
      label: cleanLabel,
      type,
      defaultValue: defaultValue.trim() || undefined,
      options,
      description: description.trim() || undefined,
      required
    };

    const syncVariables = (phs: CustomPlaceholder[], extraVars: string[] = []) => {
      if (!onVariablesChange) return;
      const varSet = new Set<string>();
      extraVars.forEach(v => {
        const clean = v.replace(/[\{\}\$\(\)\[\]<>]/g, '').trim().toUpperCase();
        if (clean) varSet.add(`{{${clean}}}`);
      });
      phs.forEach(p => {
        const clean = p.name.replace(/[\{\}\$\(\)\[\]<>]/g, '').trim().toUpperCase();
        if (clean) varSet.add(`{{${clean}}}`);
      });
      onVariablesChange(Array.from(varSet));
    };

    let updated: CustomPlaceholder[];
    if (editingId) {
      updated = customPlaceholders.map(p => p.id === editingId ? newPh : p);
      onShowToast?.(`המשתנה {{${cleanName}}} עודכן בהצלחה!`, 'success');
    } else {
      // Check if already exists
      const exists = customPlaceholders.some(p => p.name.toUpperCase() === cleanName);
      if (exists) {
        onShowToast?.(`משתנה בשם {{${cleanName}}} כבר קיים. עדכן אותו במקום.`, 'info');
        return;
      }
      updated = [...customPlaceholders, newPh];
      onShowToast?.(`משתנה חדש {{${cleanName}}} נוסף בהצלחה!`, 'success');
    }

    onChange(updated);
    syncVariables(updated, variables);
    resetForm();
  };

  const handleDelete = (id: string, phName: string) => {
    const updated = customPlaceholders.filter(p => p.id !== id);
    onChange(updated);
    if (onVariablesChange) {
      const cleanTarget = phName.replace(/[\{\}\$\(\)\[\]<>]/g, '').trim().toUpperCase();
      const updatedVars = (variables || []).filter(v => {
        const clean = v.replace(/[\{\}\$\(\)\[\]<>]/g, '').trim().toUpperCase();
        return clean !== cleanTarget;
      });
      onVariablesChange(updatedVars);
    }
    onShowToast?.(`המשתנה {{${phName}}} הוסר`, 'info');
  };

  // Scan prompt content and auto-detect variables
  const handleAutoScanContent = () => {
    if (!promptContent.trim()) {
      onShowToast?.('תוכן הפרומפט ריק, לא נמצאו משתנים לסריקה', 'info');
      return;
    }

    const regex = new RegExp(PLACEHOLDER_REGEX.source, 'g');
    let match: RegExpExecArray | null;
    const detected = new Map<string, string>();

    while ((match = regex.exec(promptContent)) !== null) {
      let rawKey = match[1] || match[2] || match[3] || match[4] || '';
      if (rawKey) {
        const key = rawKey.split(':')[0].trim().toUpperCase();
        if (key && key.length > 1) {
          detected.set(key, rawKey);
        }
      }
    }

    if (detected.size === 0) {
      onShowToast?.('לא זוהו משתנים מיוחדים בטקסט (כגון {{VAR}} או $(VAR))', 'info');
      return;
    }

    const existingNames = new Set(customPlaceholders.map(p => p.name.toUpperCase()));
    const newItems: CustomPlaceholder[] = [];

    detected.forEach((_, key) => {
      if (!existingNames.has(key)) {
        newItems.push({
          id: `ph_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name: key,
          label: formatHumanLabel(key),
          type: guessPlaceholderType(key),
          required: true
        });
      }
    });

    if (newItems.length === 0) {
      onShowToast?.('כל המשתנים שנמצאו בטקסט כבר מוגדרים ברשימה!', 'info');
      return;
    }

    const updated = [...customPlaceholders, ...newItems];
    onChange(updated);
    if (onVariablesChange) {
      const varSet = new Set(variables || []);
      updated.forEach(p => varSet.add(`{{${p.name.toUpperCase()}}}`));
      onVariablesChange(Array.from(varSet));
    }
    onShowToast?.(`נוספו ${newItems.length} משתנים שזוהו בתוכן הפרומפט! ✨`, 'success');
  };

  // Quick preset helper
  const handleAddPreset = (presetName: string, presetLabel: string, presetType: CustomPlaceholder['type'] = 'text') => {
    const cleanName = presetName.replace(/[\{\}\$\(\)\[\]<>]/g, '').trim().toUpperCase();
    const exists = customPlaceholders.some(p => p.name.toUpperCase() === cleanName);
    if (exists) {
      onInsertPlaceholder(`{{${cleanName}}}`);
      onShowToast?.(`{{${cleanName}}} הוכנס לתוכן הפרומפט`, 'info');
      return;
    }

    const newPh: CustomPlaceholder = {
      id: `ph_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      label: presetLabel || cleanName,
      type: presetType,
      required: true
    };

    const updated = [...customPlaceholders, newPh];
    onChange(updated);
    if (onVariablesChange) {
      const varSet = new Set(variables || []);
      varSet.add(`{{${cleanName}}}`);
      onVariablesChange(Array.from(varSet));
    }
    onInsertPlaceholder(`{{${cleanName}}}`);
    onShowToast?.(`המשתנה {{${cleanName}}} נוצר והוכנס לתוכן הפרומפט!`, 'success');
  };

  const handleQuickAddCustomVariable = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickVarInput.replace(/[\{\}\$\(\)\[\]<>]/g, '').trim().toUpperCase();
    if (!clean) {
      onShowToast?.('הזן שם משתנה תקין (לדוגמה NAME או ROLE)', 'error');
      return;
    }
    handleAddPreset(clean, formatHumanLabel(clean));
    setQuickVarInput('');
  };

  const getTypeLabel = (t: CustomPlaceholder['type']) => {
    switch (t) {
      case 'textarea': return 'טקסט ארוך';
      case 'select': return 'רשימת בחירה';
      case 'number': return 'מספר';
      case 'date': return 'תאריך';
      default: return 'טקסט קצר';
    }
  };

  return (
    <div className="bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 rounded-3xl p-6 shadow-sm space-y-5" dir="rtl">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
                משתנים מותאמים אישית (Variables: {'{{NAME}}'}, {'{{ROLE}}'})
              </h4>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold">
                {customPlaceholders.length} מוגדרים
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              הגדר משתנים דינמיים כגון {'{{NAME}}'} או {'{{ROLE}}'}. המערכת תאמת אותם ותציג טופס דינמי למילוי בעת השימוש.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleAutoScanContent}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/30 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs font-bold transition-colors"
            title="סרוק וזהה משתנים מהטקסט באופן אוטומטי"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>סרוק מהתוכן</span>
          </button>

          {!isAdding && (
            <button
              type="button"
              onClick={() => { resetForm(); setIsAdding(true); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>הגדרת שדה מתקדם</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Define Variables Bar */}
      <div className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 space-y-3">
        <form onSubmit={handleQuickAddCustomVariable} className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute start-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-indigo-500 select-none">
              {"{{"}
            </span>
            <input
              type="text"
              value={quickVarInput}
              onChange={(e) => setQuickVarInput(e.target.value)}
              placeholder="הזן משתנה כגון NAME או ROLE..."
              className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-7 py-2 text-xs font-mono text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/50 uppercase"
            />
            <span className="absolute end-3 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-indigo-500 select-none">
              {"}}"}
            </span>
          </div>

          <button
            type="submit"
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>הוסף משתנה</span>
          </button>
        </form>

        {/* Quick Preset Variable Chips with {{NAME}} & {{ROLE}} Prominently */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[11px] font-bold text-slate-400">תבניות נפוצות:</span>
          {[
            { name: 'NAME', label: 'שם משתמש / יעד' },
            { name: 'ROLE', label: 'תפקיד ה-AI (Persona)' },
            { name: 'TOPIC', label: 'נושא מרכזי' },
            { name: 'TARGET_AUDIENCE', label: 'קהל יעד' },
            { name: 'TONE', label: 'טון דיבור' },
            { name: 'OUTPUT_FORMAT', label: 'פורמט פלט' },
            { name: 'COMPANY_NAME', label: 'שם החברה' }
          ].map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => handleAddPreset(p.name, p.label)}
              className="text-[10px] font-bold px-2 py-1 rounded-lg border border-slate-200 dark:border-white/10 hover:border-indigo-400 dark:hover:border-indigo-600 bg-white dark:bg-white/5 hover:bg-indigo-50/50 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-1 active:scale-95"
            >
              <span className="text-indigo-600 dark:text-indigo-400 font-mono">+ {'{{' + p.name + '}}'}</span>
              <span className="text-slate-400 font-normal">({p.label})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Add / Edit Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-800/40 space-y-4">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-black text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{editingId ? 'ערוך משתנה מותאם אישית' : 'הגדר משתנה מותאם אישית חדש'}</span>
            </h5>
            <button
              type="button"
              onClick={resetForm}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Variable Name */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                מזהה משתנה (Placeholder Key) *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="למשל: ROLE או CUSTOMER_NAME"
                  className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 uppercase outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">יוצג בפרומפט כ-{'{{' + (name || 'NAME') + '}}'}</span>
            </div>

            {/* Human Label */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                תווית בעברית למשתמש (Label) *
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="למשל: תפקיד המודל, שם הלקוח"
                className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">התווית שתופיע בטופס מילוי התבנית</span>
            </div>

            {/* Field Type */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                סוג שדה קלט (Input Type)
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="text">טקסט קצר (Single Line)</option>
                <option value="textarea">אזור טקסט (Multi-line)</option>
                <option value="select">רשימת בחירה (Dropdown)</option>
                <option value="number">מספר (Number)</option>
                <option value="date">תאריך (Date)</option>
              </select>
            </div>
          </div>

          {/* Conditional Options for select */}
          {type === 'select' && (
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                אפשרויות בחירה (מופרדות בפסיקים) *
              </label>
              <input
                type="text"
                value={optionsStr}
                onChange={(e) => setOptionsStr(e.target.value)}
                placeholder="לדוגמה: מקצועי, ידידותי, הומוריסטי, רשמי"
                className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Default Value */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                ערך ברירת מחדל (אופציונלי)
              </label>
              <input
                type="text"
                value={defaultValue}
                onChange={(e) => setDefaultValue(e.target.value)}
                placeholder="למשל: מומחה שיווק בכיר"
                className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                הסבר / רמז למשתמש (Helper Hint)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="למשל: תאר בקצרה את תפקיד המודל..."
                className="w-full bg-white dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Required Checkbox & Submit */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-indigo-200/50 dark:border-indigo-900/40">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={required}
                onChange={(e) => setRequired(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                שדה חובה (חובה למלא טרם הפקת הפרומפט בתבנית)
              </span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100"
              >
                ביטול
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs active:scale-95"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{editingId ? 'עדכן משתנה' : 'שמור משתנה'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Placeholders List */}
      <div className="space-y-2">
        {customPlaceholders.map((ph) => {
          const isUsedInText = promptContent.includes(`{{${ph.name}}}`) || 
                               promptContent.includes(`$(${ph.name})`) || 
                               promptContent.includes(`[${ph.name}]`);

          return (
            <div
              key={ph.id}
              className="p-3 rounded-2xl border border-slate-200/70 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-indigo-300 transition-colors"
            >
              <div className="flex items-start sm:items-center gap-3">
                <div className="font-mono text-xs font-bold px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40 shrink-0">
                  {'{{' + ph.name + '}}'}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-800 dark:text-white">
                      {ph.label}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 font-medium">
                      {getTypeLabel(ph.type)}
                    </span>
                    {ph.required ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold border border-rose-200 dark:border-rose-800">
                        * חובה
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">אופציונלי</span>
                    )}
                    {isUsedInText ? (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 font-bold">
                        <CheckCircle2 className="w-3 h-3" /> משובץ בטקסט
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-0.5">
                        <AlertCircle className="w-3 h-3" /> טרם שובץ בטקסט
                      </span>
                    )}
                  </div>

                  {ph.description && (
                    <p className="text-[11px] text-slate-500 mt-0.5">{ph.description}</p>
                  )}
                  {ph.defaultValue && (
                    <p className="text-[10px] text-slate-400 mt-0.5">ברירת מחדל: &quot;{ph.defaultValue}&quot;</p>
                  )}
                  {ph.options && ph.options.length > 0 && (
                    <p className="text-[10px] text-slate-400 mt-0.5">אפשרויות: {ph.options.join(', ')}</p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                {/* Insert into content */}
                <button
                  type="button"
                  onClick={() => {
                    onInsertPlaceholder(`{{${ph.name}}}`);
                    onShowToast?.(`{{${ph.name}}} הוכנס לתוכן הפרומפט`, 'success');
                  }}
                  className="px-2.5 py-1 rounded-xl bg-white dark:bg-[#1a1a1a] hover:bg-indigo-50 dark:hover:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-white/10 text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs"
                  title="שבץ משתנה זה בתוך הפרומפט"
                >
                  <CornerDownLeft className="w-3 h-3" />
                  <span>שבץ בטקסט</span>
                </button>

                <button
                  type="button"
                  onClick={() => startEdit(ph)}
                  className="p-1.5 rounded-xl hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 transition-colors"
                  title="ערוך הגדרות משתנה"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(ph.id, ph.name)}
                  className="p-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500 transition-colors"
                  title="מחק משתנה זה"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        {customPlaceholders.length === 0 && !isAdding && (
          <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.01] space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              טרם הוגדרו משתנים מותאמים אישית לפרומפט זה.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => { resetForm(); setIsAdding(true); }}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                + הגדר משתנה ראשון
              </button>
              <span className="text-slate-300">•</span>
              <button
                type="button"
                onClick={handleAutoScanContent}
                className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline"
              >
                סרוק משתנים מהטקסט
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Helpers
function formatHumanLabel(key: string): string {
  const dict: Record<string, string> = {
    ROLE: 'תפקיד ה-AI',
    NAME: 'שם מלא',
    TOPIC: 'נושא הפרומפט',
    TONE: 'טון דיבור וסגנון',
    FORMAT: 'פורמט הפלט',
    LANGUAGE: 'שפת הפלט',
    AUDIENCE: 'קהל יעד',
    TARGET_AUDIENCE: 'קהל יעד',
    COMPANY: 'שם החברה',
    COMPANY_NAME: 'שם החברה',
    PRODUCT: 'שם המוצר',
    GOAL: 'מטרת הפלט',
    SUBJECT: 'נושא התמונה / הטקסט',
    KEYWORDS: 'מילות מפתח'
  };
  return dict[key.toUpperCase()] || key.replace(/_/g, ' ');
}

function guessPlaceholderType(key: string): CustomPlaceholder['type'] {
  const upper = key.toUpperCase();
  if (upper.includes('DATE') || upper.includes('TIME')) return 'date';
  if (upper.includes('COUNT') || upper.includes('NUMBER') || upper.includes('AGE')) return 'number';
  if (upper.includes('CONTENT') || upper.includes('DESCRIPTION') || upper.includes('TEXT')) return 'textarea';
  if (upper.includes('TONE') || upper.includes('FORMAT') || upper.includes('LANGUAGE')) return 'select';
  return 'text';
}
