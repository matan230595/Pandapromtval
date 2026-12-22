import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  XCircle,
  Info,
  Cloud,
  Users,
  GitMerge,
  Bell,
  X,
  ArrowUpLeft,
} from 'lucide-react';

export type ToastType =
  | 'success'
  | 'error'
  | 'info'
  | 'sync'
  | 'community'
  | 'version'
  | 'reminder';

interface Props {
  message: string;
  type: ToastType;
  action?: {
    label: string;
    onClick: () => void;
  };
  onClose: () => void;
}

export const Toast: React.FC<Props> = ({ message, type, action, onClose }) => {
  useEffect(() => {
    const duration = type === 'reminder' ? 12000 : action ? 6000 : 3200;
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [onClose, action, type]);

  const icons: Record<ToastType, React.ReactNode> = {
    success: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />,
    error: <XCircle className="w-5 h-5 text-red-500 shrink-0" />,
    info: <Info className="w-5 h-5 text-blue-500 shrink-0" />,
    sync: <Cloud className="w-5 h-5 text-indigo-500 shrink-0" />,
    community: <Users className="w-5 h-5 text-purple-500 shrink-0" />,
    version: <GitMerge className="w-5 h-5 text-amber-500 shrink-0" />,
    reminder: <Bell className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />,
  };

  const bgs: Record<ToastType, string> = {
    success:
      'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800/60',
    error: 'bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-800/60',
    info: 'bg-blue-50 dark:bg-blue-950/90 border-blue-200 dark:border-blue-800/60',
    sync: 'bg-indigo-50 dark:bg-indigo-950/90 border-indigo-200 dark:border-indigo-800/60',
    community:
      'bg-purple-50 dark:bg-purple-950/90 border-purple-200 dark:border-purple-800/60',
    version:
      'bg-amber-50 dark:bg-amber-950/90 border-amber-200 dark:border-amber-800/60',
    reminder:
      'bg-white dark:bg-[#18181b] border-amber-300 dark:border-amber-600/60 ring-2 ring-amber-400/20',
  };

  const isReminder = type === 'reminder';

  return (
    <motion.div
      role={isReminder ? 'alert' : 'status'}
      aria-live={isReminder ? 'assertive' : 'polite'}
      initial={{ opacity: 0, y: 40, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.96 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[160] flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl ${
        isReminder ? 'max-w-lg w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-2rem)]' : 'w-[calc(100vw-1.5rem)] sm:w-auto max-w-md'
      } border shadow-2xl backdrop-blur-md ${bgs[type]}`}
      dir="rtl"
    >
      {isReminder ? (
        <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center shrink-0">
          {icons[type]}
        </span>
      ) : (
        icons[type]
      )}

      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 flex-1 leading-snug break-words min-w-0">
        {message}
      </span>

      {action && (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onClose();
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[44px] md:min-h-[36px] ${
            isReminder
              ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
              : 'bg-white/70 dark:bg-black/30 hover:bg-white dark:hover:bg-black/50 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-white/15'
          }`}
        >
          <span>{action.label}</span>
          {isReminder && <ArrowUpLeft className="w-3.5 h-3.5" />}
        </button>
      )}

      {isReminder && (
        <button
          type="button"
          onClick={onClose}
          aria-label="סגור התראה"
          className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </motion.div>
  );
};
