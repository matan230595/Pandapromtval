import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Tag, Check, Palette } from 'lucide-react';
import { TAG_COLOR_PRESETS, setCustomTagColor, getTagColor } from '../utils/colors';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  tag: string | null;
  onShowToast: (msg: string, type: 'success' | 'info') => void;
  onColorChanged?: () => void;
}

export const TagColorPickerModal: React.FC<Props> = ({ isOpen, onClose, tag, onShowToast, onColorChanged }) => {
  if (!isOpen || !tag) return null;

  const currentColor = getTagColor(tag);

  const handleSelectColor = (colorKey: string) => {
    setCustomTagColor(tag, colorKey);
    onShowToast(`צבע התגית "${tag}" עודכן בהצלחה!`, 'success');
    if (onColorChanged) onColorChanged();
    onClose();
  };

  return (
    <div 
      className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', damping: 25, stiffness: 350 }}
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-[#151515] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-sm overflow-hidden p-6"
        dir="rtl"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">התאמת צבע לתגית</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">בחר צבע ייחודי לזיהוי ויזואלי מהיר</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tag Preview */}
        <div className="flex items-center justify-center py-4 bg-slate-50 dark:bg-white/5 rounded-2xl mb-5 border border-slate-100 dark:border-white/5">
          <span className={`px-3 py-1.5 rounded-xl border font-bold text-sm inline-flex items-center gap-1.5 ${currentColor.bg} ${currentColor.text} ${currentColor.border}`}>
            <Tag className="w-3.5 h-3.5" />
            {tag}
          </span>
        </div>

        {/* Color Palette Swatches */}
        <div className="grid grid-cols-3 gap-2.5">
          {Object.entries(TAG_COLOR_PRESETS).map(([key, theme]) => {
            return (
              <button
                key={key}
                onClick={() => handleSelectColor(key)}
                className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 transition-all hover:scale-105 ${theme.bg} ${theme.border} text-slate-800 dark:text-white font-bold text-xs shadow-xs`}
              >
                <div className={`w-5 h-5 rounded-full ${theme.bg} border ${theme.border} flex items-center justify-center`}>
                  <span className={`w-2.5 h-2.5 rounded-full ${theme.text.replace('text-', 'bg-')}`} />
                </div>
                <span>{theme.name}</span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};
