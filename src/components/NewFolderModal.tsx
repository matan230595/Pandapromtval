import React, { useState } from 'react';
import { FolderPlus, Folder as FolderIcon, X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const FOLDER_COLOR_PRESETS = [
  { hex: '#4f46e5', labelHe: 'אינדיגו', labelEn: 'Indigo' },
  { hex: '#2563eb', labelHe: 'כחול', labelEn: 'Blue' },
  { hex: '#0891b2', labelHe: 'תכלת', labelEn: 'Cyan' },
  { hex: '#059669', labelHe: 'אזמרגד', labelEn: 'Emerald' },
  { hex: '#0d9488', labelHe: 'טורקיז', labelEn: 'Teal' },
  { hex: '#d97706', labelHe: 'ענבר', labelEn: 'Amber' },
  { hex: '#ea580c', labelHe: 'כתום', labelEn: 'Orange' },
  { hex: '#e11d48', labelHe: 'ארגמן', labelEn: 'Rose' },
  { hex: '#9333ea', labelHe: 'סגול', labelEn: 'Purple' },
  { hex: '#475569', labelHe: 'אפור כהה', labelEn: 'Slate' },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (folderName: string, color?: string) => void;
}

export const NewFolderModal: React.FC<Props> = ({ isOpen, onClose, onConfirm }) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#4f46e5');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!name.trim()) return;
    onConfirm(name.trim(), color);
    setName('');
    setColor('#4f46e5');
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 10 }}
          className="bg-white dark:bg-[#141416] rounded-2xl shadow-xl border border-slate-200 dark:border-white/10 w-full max-w-sm overflow-hidden"
          onClick={(e) => e.stopPropagation()}
          dir="rtl"
        >
          <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-white/5">
            <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                style={{ backgroundColor: `${color}1f`, color }}
              >
                <FolderPlus className="w-4 h-4" />
              </span>
              <span>תיקייה חדשה</span>
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
              aria-label="סגור"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          <div className="p-4 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                שם התיקייה
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="לדוגמה: שיווק, פיתוח, כתיבה..."
                className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm text-slate-900 dark:text-white"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmit();
                }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  צבע תיקייה לסרגל הצד
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 cursor-pointer">
                  <span>מותאם</span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                    aria-label="בחר צבע מותאם לתיקייה"
                  />
                </label>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {FOLDER_COLOR_PRESETS.map((preset) => {
                  const selected = color.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setColor(preset.hex)}
                      className={`h-9 rounded-xl flex items-center justify-center border transition-all ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-[#141416] scale-105 border-transparent'
                          : 'border-black/5 dark:border-white/10 hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                      title={preset.labelHe}
                      aria-label={`צבע ${preset.labelHe}`}
                    >
                      {selected && <Check className="w-4 h-4 text-white stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Sidebar Preview */}
            <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 p-2.5 flex items-center gap-2.5">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${color}1f`, color }}
              >
                <FolderIcon className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                {name.trim() || 'תצוגה מקדימה בסרגל הצד'}
              </span>
            </div>
          </div>

          <div className="p-4 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-[#0a0a0a]/50 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              ביטול
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!name.trim()}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs disabled:opacity-50 transition-colors"
            >
              צור תיקייה
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
