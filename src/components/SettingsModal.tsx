import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  X, Settings, Keyboard, Moon, Sun, Monitor, Database, Download, FolderUp, 
  RotateCcw, Sparkles, Check, AlertCircle, Search, Command, CheckCircle2, Sliders, Laptop, Leaf, Battery,
  Bell, Volume2, Play, FileSpreadsheet, Copy, Lock, ShieldCheck, Eye, EyeOff, FileArchive, Loader2, RefreshCw, CloudUpload, Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BatteryStatus } from '../hooks/useBatteryStatus';
import { Category, Folder, Prompt } from '../types';
import { TelegramBotSettingsView } from './TelegramBotSettingsView';
import { 
  DEFAULT_SHORTCUTS, 
  ShortcutBinding, 
  ShortcutDefinition, 
  formatShortcutKeys, 
  saveCustomShortcuts, 
  resetCustomShortcuts 
} from '../utils/customShortcuts';
import { 
  SOUND_PRESETS, 
  getReminderSoundPreference, 
  setReminderSoundPreference, 
  playReminderChime, 
  ReminderSoundType 
} from '../utils/notificationSound';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  appLanguage: 'he' | 'en';
  setAppLanguage: (lang: 'he' | 'en') => void;
  themeMode: 'light' | 'dark' | 'system' | 'scheduled';
  setThemeMode: (mode: any) => void;
  colorTheme: string;
  setColorTheme: (theme: string) => void;
  isCurrentlyDark: boolean;
  handleForceToggleTheme: () => void;
  promptsCount: number;
  foldersCount: number;
  handleExportAll: () => void;
  handleExportCSV?: () => void;
  handleExportEncryptedZip?: (passphrase: string) => Promise<void>;
  handleRestoreEncryptedZip?: (file: File, passphrase: string) => Promise<void>;
  handleImportAll: (e: React.ChangeEvent<HTMLInputElement>) => void;
  pendingQueueCount?: number;
  onManualSync?: () => void | Promise<void>;
  customShortcuts: Record<string, ShortcutBinding>;
  onUpdateShortcuts: (shortcuts: Record<string, ShortcutBinding>) => void;
  showToast: (msg: string, type: 'success' | 'info' | 'error') => void;
  initialTab?: 'general' | 'shortcuts' | 'backup' | 'telegram';
  battery?: BatteryStatus;
  autoTagOnSave?: boolean;
  setAutoTagOnSave?: (enabled: boolean) => void;
  folders?: Folder[];
  categories?: Category[];
  allTags?: string[];
  onSavePrompt?: (promptData: Partial<Prompt>) => Promise<void> | void;
  onCreateCategoryByName?: (name: string) => string;
  pendingIntakeCount?: number;
  onOpenTelegramFullPage?: () => void;
}

export const SettingsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  appLanguage,
  setAppLanguage,
  themeMode,
  setThemeMode,
  colorTheme,
  setColorTheme,
  isCurrentlyDark,
  handleForceToggleTheme,
  promptsCount,
  foldersCount,
  handleExportAll,
  handleExportCSV,
  handleExportEncryptedZip,
  handleRestoreEncryptedZip,
  handleImportAll,
  pendingQueueCount = 0,
  onManualSync,
  customShortcuts,
  onUpdateShortcuts,
  showToast,
  initialTab = 'general',
  battery,
  autoTagOnSave = true,
  setAutoTagOnSave,
  folders = [],
  categories = [],
  allTags = [],
  onSavePrompt,
  onCreateCategoryByName,
  pendingIntakeCount = 0,
  onOpenTelegramFullPage
}) => {
  const [activeTab, setActiveTab] = useState<'general' | 'shortcuts' | 'backup' | 'telegram'>('general');
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [recordingModifiers, setRecordingModifiers] = useState<{ ctrl: boolean; alt: boolean; shift: boolean }>({
    ctrl: false,
    alt: false,
    shift: false
  });
  const [searchQuery, setSearchQuery] = useState('');
  const isMac = useMemo(() => typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform), []);
  const [selectedSound, setSelectedSound] = useState<ReminderSoundType>(() => getReminderSoundPreference());
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
    return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default';
  });

  // Encrypted ZIP Export & Restore state
  const [zipPassphrase, setZipPassphrase] = useState('');
  const [zipPassphraseConfirm, setZipPassphraseConfirm] = useState('');
  const [showZipPassphrase, setShowZipPassphrase] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [restoreZipFile, setRestoreZipFile] = useState<File | null>(null);
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [isRestoringZip, setIsRestoringZip] = useState(false);
  const [isFlushingQueue, setIsFlushingQueue] = useState(false);

  const passphraseStrength = useMemo(() => {
    const val = zipPassphrase;
    if (!val) return { score: 0, label: '', color: 'bg-slate-200 dark:bg-slate-700' };
    let score = 0;
    if (val.length >= 8) score++;
    if (val.length >= 12) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/[0-9]/.test(val) && /[^A-Za-z0-9]/.test(val)) score++;
    if (score <= 1) return { score: 1, label: appLanguage === 'en' ? 'Weak' : 'חלשה', color: 'bg-rose-500' };
    if (score === 2) return { score: 2, label: appLanguage === 'en' ? 'Fair' : 'סבירה', color: 'bg-amber-500' };
    if (score === 3) return { score: 3, label: appLanguage === 'en' ? 'Strong' : 'חזקה', color: 'bg-emerald-500' };
    return { score: 4, label: appLanguage === 'en' ? 'Very strong' : 'חזקה מאוד', color: 'bg-emerald-600' };
  }, [zipPassphrase, appLanguage]);

  const onSubmitEncryptedZipExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleExportEncryptedZip) return;
    if (zipPassphrase.trim().length < 8) {
      showToast(
        appLanguage === 'en'
          ? 'Please enter a passphrase of at least 8 characters'
          : 'יש להזין סיסמת הצפנה באורך 8 תווים לפחות',
        'error'
      );
      return;
    }
    if (zipPassphrase !== zipPassphraseConfirm) {
      showToast(
        appLanguage === 'en'
          ? 'Passphrases do not match'
          : 'סיסמאות ההצפנה אינן תואמות',
        'error'
      );
      return;
    }
    setIsExportingZip(true);
    try {
      await handleExportEncryptedZip(zipPassphrase);
      setZipPassphrase('');
      setZipPassphraseConfirm('');
    } finally {
      setIsExportingZip(false);
    }
  };

  const onSubmitEncryptedZipRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleRestoreEncryptedZip || !restoreZipFile) return;
    if (!restorePassphrase.trim()) {
      showToast(
        appLanguage === 'en' ? 'Enter the archive passphrase' : 'יש להזין את סיסמת הפענוח של קובץ ה-ZIP',
        'error'
      );
      return;
    }
    setIsRestoringZip(true);
    try {
      await handleRestoreEncryptedZip(restoreZipFile, restorePassphrase);
      setRestoreZipFile(null);
      setRestorePassphrase('');
    } finally {
      setIsRestoringZip(false);
    }
  };

  // Sync notification permission when modal opens
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    }
  }, [isOpen]);

  const handleRequestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast(appLanguage === 'en' ? 'Desktop notifications are not supported in your browser' : 'הדפדפן שלך אינו תומך בהתראות שולחן עבודה', 'error');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted') {
        showToast(appLanguage === 'en' ? 'Push notifications enabled! 🔔' : 'הרשאת התראות שולחן עבודה אושרה בהצלחה! 🔔', 'success');
        try {
          new Notification('PandaPrompt 🔔', {
            body: appLanguage === 'en' ? 'Desktop notifications are now active for prompt task reminders!' : 'התראות שולחן עבודה הופעלו בהצלחה! תקבל תזכורות בזמן אמת לפרומפטים.',
            icon: '/favicon.ico'
          });
        } catch {}
      } else if (permission === 'denied') {
        showToast(appLanguage === 'en' ? 'Notification permission was denied in browser settings' : 'הרשאת התראות נדחתה בהגדרות הדפדפן', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast(appLanguage === 'en' ? 'Error requesting notification permission' : 'שגיאה בבקשת הרשאת התראות', 'error');
    }
  };

  const handleSendTestNotification = () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast(appLanguage === 'en' ? 'Browser does not support notifications' : 'הדפדפן אינו תומך בהתראות', 'error');
      return;
    }

    if (Notification.permission !== 'granted') {
      showToast(appLanguage === 'en' ? 'Please grant notification permission first' : 'אנא אשר הרשאת התראות תחילה', 'info');
      handleRequestNotificationPermission();
      return;
    }

    try {
      const notif = new Notification('⏰ בדיקת התראת PandaPrompt', {
        body: appLanguage === 'en' ? 'Test reminder: It is time to execute your scheduled prompt task!' : 'התראת בדיקה: הגיע הזמן לעבוד על הפרומפט המתוזמן שלך! לחץ לפתיחה.',
        icon: '/favicon.ico'
      });
      notif.onclick = () => {
        window.focus();
        showToast(appLanguage === 'en' ? 'Test notification clicked!' : 'לחצת על התראת הבדיקה!', 'info');
      };
      playReminderChime(selectedSound);
      showToast(appLanguage === 'en' ? 'Test desktop notification sent!' : 'התראת בדיקה נשלחה לשולחן העבודה!', 'success');
    } catch (e) {
      console.error(e);
      showToast(appLanguage === 'en' ? 'Error sending test notification' : 'שגיאה בשליחת התראת בדיקה', 'error');
    }
  };

  const handleSelectSound = (soundId: ReminderSoundType) => {
    setSelectedSound(soundId);
    setReminderSoundPreference(soundId);
    playReminderChime(soundId);
    showToast(
      appLanguage === 'en'
        ? `Reminder chime set to "${SOUND_PRESETS.find(s => s.id === soundId)?.nameEn}"`
        : `צליל התזכורות הוגדר ל-"${SOUND_PRESETS.find(s => s.id === soundId)?.name}"`,
      'success'
    );
  };

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // Key recording listener
  useEffect(() => {
    if (!recordingId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Escape cancels recording
      if (e.key === 'Escape') {
        setRecordingId(null);
        showToast(appLanguage === 'en' ? 'Recording cancelled' : 'הקלטת קיצור בוטלה', 'info');
        return;
      }

      const ctrl = e.ctrlKey || e.metaKey;
      const alt = e.altKey;
      const shift = e.shiftKey;

      setRecordingModifiers({ ctrl, alt, shift });

      // If only modifier key is pressed, wait for the actual character key
      const isModifierOnly = ['Control', 'Shift', 'Alt', 'Meta'].includes(e.key);
      if (isModifierOnly) {
        return;
      }

      // We have a valid key!
      let key = e.key.toLowerCase();
      let displayKey = e.key.toUpperCase();
      let code = e.code;

      if (e.key === 'Enter') {
        key = 'enter';
        displayKey = 'Enter';
      } else if (e.key === ' ' || e.code === 'Space') {
        key = 'space';
        displayKey = 'Space';
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        key = e.key.toLowerCase();
        displayKey = e.key;
      } else if (e.code && e.code.startsWith('Key')) {
        // Fallback for keyboard layouts (e.g. Hebrew)
        const letter = e.code.replace('Key', '');
        displayKey = letter;
      }

      const newBinding: ShortcutBinding = {
        ctrl,
        alt,
        shift,
        key,
        code,
        displayKey
      };

      // Check if this combination already belongs to another shortcut
      const conflictingId = Object.keys(customShortcuts).find(id => {
        if (id === recordingId) return false;
        const b = customShortcuts[id];
        return b && !!b.ctrl === ctrl && !!b.alt === alt && !!b.shift === shift && b.key.toLowerCase() === key;
      });

      const updated = {
        ...customShortcuts,
        [recordingId]: newBinding
      };

      onUpdateShortcuts(updated);
      saveCustomShortcuts(updated);
      setRecordingId(null);

      if (conflictingId) {
        const conflictName = DEFAULT_SHORTCUTS[conflictingId]?.name || conflictingId;
        showToast(
          appLanguage === 'en' 
            ? `Shortcut saved, but also overlaps with "${conflictName}"` 
            : `הקיצור הוגדר! שים לב שהוא זהה לפעולה "${conflictName}"`,
          'info'
        );
      } else {
        const actionName = DEFAULT_SHORTCUTS[recordingId]?.name || recordingId;
        showToast(
          appLanguage === 'en'
            ? `New shortcut assigned to "${actionName}"`
            : `קיצור המקלדת החדש ל-"${actionName}" נשמר בהצלחה!`,
          'success'
        );
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setRecordingModifiers({
        ctrl: e.ctrlKey || e.metaKey,
        alt: e.altKey,
        shift: e.shiftKey
      });
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
    };
  }, [recordingId, customShortcuts, onUpdateShortcuts, showToast, appLanguage]);

  const handleResetSingle = (id: string) => {
    const def = DEFAULT_SHORTCUTS[id];
    if (!def) return;
    const updated = {
      ...customShortcuts,
      [id]: { ...def.defaultBinding }
    };
    onUpdateShortcuts(updated);
    saveCustomShortcuts(updated);
    showToast(appLanguage === 'en' ? 'Shortcut reset to default' : 'הקיצור אופס לברירת המחדל', 'info');
  };

  const handleResetAll = () => {
    const reset = resetCustomShortcuts();
    onUpdateShortcuts(reset);
    showToast(appLanguage === 'en' ? 'All shortcuts reset to defaults' : 'כל קיצורי המקלדת אופסו לברירת המחדל', 'success');
  };

  const filteredShortcuts = useMemo(() => {
    const list = Object.values(DEFAULT_SHORTCUTS);
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(item => 
      item.name.toLowerCase().includes(q) || 
      item.description.toLowerCase().includes(q) ||
      (customShortcuts[item.id] && formatShortcutKeys(customShortcuts[item.id], isMac).join(' ').toLowerCase().includes(q))
    );
  }, [searchQuery, customShortcuts, isMac]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-slate-950/70 backdrop-blur-md" 
      onClick={() => {
        if (!recordingId) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 20 }}
        transition={{ type: "spring", damping: 28, stiffness: 360 }}
        onClick={e => e.stopPropagation()}
        className="bg-white dark:bg-[#121212] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 w-full max-w-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[88dvh]"
        dir={appLanguage === 'en' ? 'ltr' : 'rtl'}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/10 dark:bg-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2 truncate">
                {appLanguage === 'en' ? 'App Settings' : 'הגדרות מערכת ואפליקציה'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {appLanguage === 'en' 
                  ? 'Custom shortcuts, theme, interface and backup' 
                  : 'התאמת קיצורי מקלדת אישיים, שפה, ערכת נושא וגיבוי נתונים'}
              </p>
            </div>
          </div>

          <button 
            onClick={onClose} 
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors shrink-0"
            title="סגור (Esc)"
            aria-label={appLanguage === 'en' ? 'Close' : 'סגור'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-3 sm:px-5 pt-2.5 sm:pt-3 border-b border-slate-100 dark:border-white/5 flex gap-1.5 sm:gap-2 bg-slate-50/40 dark:bg-[#161616] overflow-x-auto scrollbar-none scroll-strip-x">
          <button
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 min-h-[44px] sm:min-h-0 py-2.5 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'general'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-[#121212]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{appLanguage === 'en' ? 'General' : 'כללי ושפה'}</span>
          </button>

          <button
            onClick={() => setActiveTab('telegram')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 min-h-[44px] sm:min-h-0 py-2.5 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'telegram'
                ? 'border-sky-500 text-sky-600 dark:text-sky-400 bg-white dark:bg-[#121212]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>{appLanguage === 'en' ? 'Telegram Bot' : 'בוט טלגרם וקליטה'}</span>
            {pendingIntakeCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-rose-500 text-white tabular-nums">
                {pendingIntakeCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('shortcuts')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 min-h-[44px] sm:min-h-0 py-2.5 text-xs font-bold rounded-t-xl transition-all border-b-2 relative whitespace-nowrap shrink-0 ${
              activeTab === 'shortcuts'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-[#121212]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>{appLanguage === 'en' ? 'Shortcuts' : 'קיצורי מקלדת'}</span>
          </button>

          <button
            onClick={() => setActiveTab('backup')}
            className={`flex items-center gap-2 px-3.5 sm:px-4 min-h-[44px] sm:min-h-0 py-2.5 text-xs font-bold rounded-t-xl transition-all border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === 'backup'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-[#121212]'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>{appLanguage === 'en' ? 'Backup & Data' : 'גיבוי נתונים'}</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto flex-1 space-y-6">
          {/* TAB 1: GENERAL */}
          {activeTab === 'general' && (
            <div className="space-y-6">
              {/* Prominent Dark Mode Toggle Card */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#181b26] border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isCurrentlyDark
                        ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                        : 'bg-amber-100 text-amber-600 border border-amber-200'
                    }`}>
                      {isCurrentlyDark ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="settings-dark-mode-toggle"
                          className="block text-sm font-bold text-slate-900 dark:text-white cursor-pointer"
                        >
                          {appLanguage === 'en' ? 'Dark Mode' : 'מצב כהה (Dark Mode)'}
                        </label>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          isCurrentlyDark
                            ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                            : 'bg-slate-200 text-slate-700'
                        }`}>
                          {isCurrentlyDark
                            ? (appLanguage === 'en' ? 'ON' : 'פעיל')
                            : (appLanguage === 'en' ? 'OFF' : 'כבוי')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {appLanguage === 'en'
                          ? 'High-contrast dark interface for low-light comfort and readability'
                          : 'ממשק כהה בעל ניגודיות גבוהה לעבודה נוחה וקריאות מירבית'}
                      </p>
                    </div>
                  </div>

                  <button
                    id="settings-dark-mode-toggle"
                    type="button"
                    role="switch"
                    aria-checked={isCurrentlyDark}
                    aria-label={appLanguage === 'en' ? 'Toggle Dark Mode' : 'הפעל או כבה מצב כהה'}
                    onClick={handleForceToggleTheme}
                    className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#181b26] ${
                      isCurrentlyDark ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                    title={
                      isCurrentlyDark
                        ? (appLanguage === 'en' ? 'Switch to Light Mode' : 'עבור למצב בהיר')
                        : (appLanguage === 'en' ? 'Switch to Dark Mode' : 'עבור למצב כהה')
                    }
                  >
                    <span
                      className={`pointer-events-none flex h-7 w-7 transform items-center justify-center rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        isCurrentlyDark ? (appLanguage === 'en' ? 'translate-x-6' : '-translate-x-6') : 'translate-x-0'
                      }`}
                    >
                      {isCurrentlyDark ? (
                        <Moon className="h-3.5 w-3.5 text-indigo-600" />
                      ) : (
                        <Sun className="h-3.5 w-3.5 text-amber-500" />
                      )}
                    </span>
                  </button>
                </div>

                {/* Theme Mode Preset Selector */}
                <div className="grid grid-cols-3 gap-2 bg-slate-200/70 dark:bg-[#10121a] p-1 rounded-xl">
                  <button 
                    type="button"
                    onClick={() => {
                      setThemeMode('light');
                      document.documentElement.classList.remove('dark');
                      document.documentElement.style.colorScheme = 'light';
                      localStorage.setItem("promptvault_theme", 'light');
                      showToast(appLanguage === 'en' ? "Light mode enabled" : "הופעל מצב בהיר", "info");
                    }} 
                    className={`py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                      themeMode === 'light' 
                        ? 'bg-white dark:bg-[#222634] shadow-xs text-amber-600 dark:text-amber-400' 
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>{appLanguage === 'en' ? 'Light' : 'בהיר'}</span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      setThemeMode('dark');
                      document.documentElement.classList.add('dark');
                      document.documentElement.style.colorScheme = 'dark';
                      localStorage.setItem("promptvault_theme", 'dark');
                      showToast(appLanguage === 'en' ? "Dark mode enabled" : "הופעל מצב כהה", "info");
                    }} 
                    className={`py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                      themeMode === 'dark' 
                        ? 'bg-white dark:bg-[#222634] shadow-xs text-indigo-600 dark:text-indigo-300' 
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>{appLanguage === 'en' ? 'Dark' : 'כהה'}</span>
                  </button>

                  <button 
                    type="button"
                    onClick={() => {
                      setThemeMode('system');
                      localStorage.setItem("promptvault_theme", 'system');
                      showToast(appLanguage === 'en' ? "Following system theme" : "מצב מערכת הופעל", "info");
                    }} 
                    className={`py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                      themeMode === 'system' 
                        ? 'bg-white dark:bg-[#222634] shadow-xs text-blue-600 dark:text-blue-400' 
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    <span>{appLanguage === 'en' ? 'System' : 'מערכת'}</span>
                  </button>
                </div>
              </div>

              {/* AI Auto-Tagging on Save Toggle */}
              {setAutoTagOnSave && (
                <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-[#181b26] border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <label
                        htmlFor="settings-auto-tag-toggle"
                        className="block text-sm font-bold text-slate-900 dark:text-white cursor-pointer"
                      >
                        {appLanguage === 'en' ? 'AI Auto-Tagging on Save' : 'הצעות קטגוריות ותגיות אוטומטיות ב-AI בשמירה'}
                      </label>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {appLanguage === 'en'
                          ? 'Automatically suggest relevant categories and tags when saving a new prompt'
                          : 'מנתח אוטומטית כל פרומפט חדש בשמירה ומציע קטגוריות ותגיות רלוונטיות'}
                      </p>
                    </div>
                  </div>

                  <button
                    id="settings-auto-tag-toggle"
                    type="button"
                    role="switch"
                    aria-checked={autoTagOnSave}
                    onClick={() => {
                      const next = !autoTagOnSave;
                      setAutoTagOnSave(next);
                      showToast(
                        next
                          ? (appLanguage === 'en' ? 'AI auto-tagging on save enabled' : 'הצעות תגיות אוטומטיות ב-AI הופעלו')
                          : (appLanguage === 'en' ? 'AI auto-tagging on save disabled' : 'הצעות תגיות אוטומטיות ב-AI כובו'),
                        'info'
                      );
                    }}
                    className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      autoTagOnSave ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none flex h-7 w-7 transform items-center justify-center rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        autoTagOnSave ? (appLanguage === 'en' ? 'translate-x-6' : '-translate-x-6') : 'translate-x-0'
                      }`}
                    >
                      <Sparkles className={`h-3.5 w-3.5 ${autoTagOnSave ? 'text-indigo-600' : 'text-slate-400'}`} />
                    </span>
                  </button>
                </div>
              )}

              {/* Language Selection */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <label className="block text-sm font-bold text-slate-800 dark:text-slate-100 mb-2">
                  {appLanguage === 'en' ? 'Interface Language' : 'שפת ממשק'}
                </label>
                <div className="grid grid-cols-2 gap-2 bg-slate-100 dark:bg-[#181b26] p-1 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                  <button 
                    type="button"
                    onClick={() => setAppLanguage('he')} 
                    className={`py-2 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
                      appLanguage === 'he' 
                        ? 'bg-white dark:bg-[#222634] shadow-xs text-indigo-600 dark:text-indigo-300' 
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>עברית (RTL)</span>
                    {appLanguage === 'he' && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <button 
                    type="button"
                    onClick={() => setAppLanguage('en')} 
                    className={`py-2 px-4 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
                      appLanguage === 'en' 
                        ? 'bg-white dark:bg-[#222634] shadow-xs text-indigo-600 dark:text-indigo-300' 
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>English (LTR)</span>
                    {appLanguage === 'en' && <Check className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Accent Color Theme Selection */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-white/5">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
                    {appLanguage === 'en' ? 'Accent Color Theme' : 'ערכת צבעים ראשית'}
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {appLanguage === 'en' ? 'Choose your preferred accent color theme for buttons and highlights' : 'בחר את ערכת הצבעים המועדפת עליך לממשק ולכפתורים'}
                  </p>
                </div>
                <div className="grid grid-cols-6 gap-2 pt-1">
                  {[
                    { id: 'indigo', name: 'אינדיגו', bg: 'bg-indigo-600' },
                    { id: 'violet', name: 'סגול', bg: 'bg-violet-600' },
                    { id: 'emerald', name: 'אזמרגד', bg: 'bg-emerald-600' },
                    { id: 'rose', name: 'ורוד', bg: 'bg-rose-600' },
                    { id: 'amber', name: 'ענבר', bg: 'bg-amber-600' },
                    { id: 'blue', name: 'כחול', bg: 'bg-blue-600' },
                  ].map(color => (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => {
                        setColorTheme(color.id);
                        localStorage.setItem("promptvault_color_theme", color.id);
                        document.documentElement.setAttribute('data-color-theme', color.id);
                        showToast(appLanguage === 'en' ? `Theme color changed to ${color.name}` : `ערכת הצבעים עודכנה ל-${color.name}`, 'success');
                      }}
                      className={`h-10 rounded-2xl ${color.bg} flex items-center justify-center text-white transition-all transform hover:scale-105 shadow-md ${
                        colorTheme === color.id ? 'ring-4 ring-slate-400/50 dark:ring-white/50 scale-105' : 'opacity-80 hover:opacity-100'
                      }`}
                      title={color.name}
                    >
                      {colorTheme === color.id && <Check className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Energy Saving & Performance Management Section (Always Available) */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-white/5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Leaf className="w-4 h-4 text-emerald-500" />
                      <span>{appLanguage === 'en' ? 'Energy Saving Mode' : 'מצב חיסכון באנרגיה (Energy Saving Mode)'}</span>
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {appLanguage === 'en'
                        ? 'Disables non-essential animations, throttles background reminder polling, and pauses dashboard auto-refresh'
                        : 'מנטרל אנימציות עתירות מעבד, מאט סריקת תזכורות ברקע ומשהה רענון גרפים אוטומטי לשמירה על סוללה וביצועים'}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={battery ? battery.powerSaveMode : false}
                    onClick={() => {
                      if (battery) {
                        battery.togglePowerSaveMode();
                      } else {
                        const current = localStorage.getItem('promptvault_power_saver') === 'true';
                        const next = !current;
                        localStorage.setItem('promptvault_power_saver', next ? 'true' : 'false');
                        if (next) document.documentElement.classList.add('power-saving-mode');
                        else document.documentElement.classList.remove('power-saving-mode');
                        showToast(next ? 'מצב חיסכון באנרגיה הופעל 🌿' : 'מצב חיסכון באנרגיה כבוי', 'info');
                      }
                    }}
                    className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      (battery ? battery.powerSaveMode : false) ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none flex h-6 w-6 transform items-center justify-center rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        (battery ? battery.powerSaveMode : false) ? (appLanguage === 'en' ? 'translate-x-7' : '-translate-x-7') : 'translate-x-0'
                      }`}
                    >
                      <Leaf className={`h-3.5 w-3.5 ${(battery ? battery.powerSaveMode : false) ? 'text-emerald-600' : 'text-slate-400'}`} />
                    </span>
                  </button>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200/60 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Battery className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      {battery && battery.isSupported ? (
                        <>
                          {appLanguage === 'en' ? 'Hardware Battery:' : 'רמת סוללה במכשיר:'}{' '}
                          <strong className="text-slate-900 dark:text-white font-mono">{battery.level}%</strong>
                          {battery.charging && (appLanguage === 'en' ? ' (Charging ⚡)' : ' (בטעינה ⚡)')}
                        </>
                      ) : (
                        <span>{appLanguage === 'en' ? 'User-controlled battery & power optimization' : 'אופטימיזציית ביצועים וחיי סוללה ידנית לכל מכשיר'}</span>
                      )}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {battery?.powerSaveMode 
                      ? (appLanguage === 'en' ? 'Active: Reduced motion & polling' : 'פעיל: מופחת אנימציות וסריקה מואטת') 
                      : (appLanguage === 'en' ? 'Toggle anytime to extend battery' : 'הפעל לחיסכון בסוללה')}
                  </span>
                </div>
              </div>

              {/* Desktop Push Notifications Section */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-white/5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-indigo-500" />
                      <span>{appLanguage === 'en' ? 'Desktop Push Notifications' : 'התראות שולחן עבודה ודפדפן (Web Notifications)'}</span>
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {appLanguage === 'en'
                        ? 'Receive system banner alerts for prompt task reminders even when working in other tabs'
                        : 'קבל התראות קופצות בשולחן העבודה עבור משימות ותאריכי יעד, גם כשהדפדפן ברקע'}
                    </p>
                  </div>

                  {/* Status Badge */}
                  <span className={`px-2.5 py-1 rounded-xl text-xs font-bold shrink-0 self-start sm:self-auto flex items-center gap-1.5 ${
                    notificationPermission === 'granted'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                      : notificationPermission === 'denied'
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${
                      notificationPermission === 'granted' ? 'bg-emerald-500' : notificationPermission === 'denied' ? 'bg-rose-500' : 'bg-amber-500'
                    }`} />
                    <span>
                      {notificationPermission === 'granted'
                        ? (appLanguage === 'en' ? 'Enabled ✓' : 'מורשה ופעיל ✓')
                        : notificationPermission === 'denied'
                          ? (appLanguage === 'en' ? 'Blocked in Browser ✕' : 'חסום בדפדפן ✕')
                          : (appLanguage === 'en' ? 'Permission Required' : 'ממתין להרשאה ?')}
                    </span>
                  </span>
                </div>

                {/* Actions Row */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {notificationPermission !== 'granted' && (
                    <button
                      type="button"
                      onClick={handleRequestNotificationPermission}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>{appLanguage === 'en' ? 'Grant Notification Permission' : 'בקש הרשאת התראות שולחן עבודה'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleSendTestNotification}
                    className="px-4 py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
                  >
                    <Play className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{appLanguage === 'en' ? 'Send Test Push Alert' : 'שלח התראת בדיקה (Test Push)'}</span>
                  </button>
                </div>
              </div>

              {/* Reminder Sounds & Chimes Selection Section */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-white/5">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-indigo-500" />
                    <span>{appLanguage === 'en' ? 'Reminder Chime Sound' : 'צליל תזכורות והתראות'}</span>
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {appLanguage === 'en'
                      ? 'Choose your preferred synthesized chime sound for task reminders and alerts'
                      : 'בחר מבין 3 צלילי פעמון מסונתזים ונעימים עבור תזכורות המשימה וההתראות'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {SOUND_PRESETS.map((preset) => {
                    const isSelected = selectedSound === preset.id;
                    return (
                      <div
                        key={preset.id}
                        onClick={() => handleSelectSound(preset.id)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 text-start ${
                          isSelected
                            ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 ring-2 ring-indigo-500/30 shadow-xs'
                            : 'bg-white dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1.5 mb-1.5">
                            <span className="font-extrabold text-xs text-slate-900 dark:text-white line-clamp-1">
                              {appLanguage === 'en' ? preset.nameEn : preset.name}
                            </span>
                            <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400'
                            }`}>
                              {preset.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {appLanguage === 'en' ? preset.descriptionEn : preset.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
                          <span className={`text-[11px] font-bold flex items-center gap-1 ${
                            isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
                          }`}>
                            <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-slate-300 dark:bg-slate-600'}`} />
                            <span>{isSelected ? (appLanguage === 'en' ? 'Active' : 'נבחר') : (appLanguage === 'en' ? 'Select' : 'בחר')}</span>
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              playReminderChime(preset.id);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 text-[11px] font-bold transition-all shadow-2xs"
                            title={appLanguage === 'en' ? 'Test play sound' : 'השמע צליל לדוגמה'}
                          >
                            <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                            <span>{appLanguage === 'en' ? 'Preview' : 'השמע'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Requirement 3: Global Copy Shortcut Configuration in Settings */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-white/5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Copy className="w-4 h-4 text-indigo-500" />
                      <span>{appLanguage === 'en' ? 'Global Quick Copy Shortcut (No Reading Mode)' : 'קיצור מקשים גלובלי להעתקת הפרומפט הנבחר'}</span>
                    </label>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {appLanguage === 'en'
                        ? 'Copy the content of the selected prompt card in the grid directly to the clipboard without needing to enter reading mode.'
                        : 'העתק ישירות את תוכן כרטיס הפרומפט שנבחר בגריד ללוח (Clipboard) בלחיצת מקשים מכל מקום, ללא צורך במעבר למצב קריאה.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/10 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-white/10">
                      <span className="text-[10px] text-slate-400 font-bold me-1">{appLanguage === 'en' ? 'Current:' : 'קיצור נוכחי:'}</span>
                      {formatShortcutKeys(customShortcuts.copy || DEFAULT_SHORTCUTS.copy.defaultBinding, isMac).map((k, idx, arr) => (
                        <React.Fragment key={idx}>
                          <kbd className="px-1.5 py-0.5 bg-white dark:bg-[#222] border border-slate-300 dark:border-white/10 rounded-md font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 shadow-2xs">
                            {k}
                          </kbd>
                          {idx < arr.length - 1 && <span className="text-slate-400 text-xs">+</span>}
                        </React.Fragment>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('shortcuts');
                        setRecordingId('copy');
                        setRecordingModifiers({ ctrl: false, alt: false, shift: false });
                        showToast(appLanguage === 'en' ? 'Recording keys for Copy shortcut. Press your desired combination!' : 'מצב הקלטה פעיל לקיצור ההעתקה. הקש על הצירוף הרצוי!', 'info');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <Keyboard className="w-3.5 h-3.5" />
                      <span>{appLanguage === 'en' ? 'Change Shortcut' : 'הגדר / שנה מקש'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: KEYBOARD SHORTCUTS CUSTOMIZATION */}
          {activeTab === 'shortcuts' && (
            <div className="space-y-4">
              {/* Header and Reset all */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-indigo-50/70 to-purple-50/70 dark:from-indigo-950/20 dark:to-purple-950/20 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/30">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                    <Keyboard className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {appLanguage === 'en' ? 'Custom Keyboard Shortcuts' : 'הגדרת קיצורי מקלדת אישיים'}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {appLanguage === 'en' 
                        ? 'Click any action to record a custom key combination.' 
                        : 'לחץ על "הקלט מקשים" לפעולה כלשהי, והקש על צירוף המקשים המועדף עליך.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetAll}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl transition-all hover:border-red-300 shadow-2xs self-start sm:self-auto"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{appLanguage === 'en' ? 'Reset All to Defaults' : 'אפס הכל לברירת מחדל'}</span>
                </button>
              </div>

              {/* Active Recording HUD Indicator */}
              {recordingId && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="p-4 bg-indigo-600 text-white rounded-2xl shadow-xl flex items-center justify-between gap-3 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                        {appLanguage === 'en' ? 'Recording Mode Active' : 'מצב הקלטת מקשים פעיל'}
                      </div>
                      <div className="text-sm font-black">
                        {appLanguage === 'en' ? 'Press desired key combination for: ' : 'הקש על צירוף המקשים עבור: '}
                        "{DEFAULT_SHORTCUTS[recordingId]?.name || recordingId}"
                      </div>
                      <div className="text-xs text-indigo-100 mt-0.5">
                        {recordingModifiers.ctrl || recordingModifiers.alt || recordingModifiers.shift ? (
                          <span>
                            מקשים שזוהו: {[
                              recordingModifiers.ctrl ? (isMac ? '⌘' : 'Ctrl') : null,
                              recordingModifiers.alt ? 'Alt' : null,
                              recordingModifiers.shift ? 'Shift' : null
                            ].filter(Boolean).join(' + ')} + [הקש על תו...]
                          </span>
                        ) : (
                          <span>(למשל: Ctrl + C, Alt + S, או אות בודדת) • הקש Esc לביטול</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setRecordingId(null)}
                    className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs transition-colors shrink-0"
                  >
                    ביטול (Esc)
                  </button>
                </motion.div>
              )}

              {/* Filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={appLanguage === 'en' ? 'Search shortcuts by action or key...' : 'חיפוש פעולה או מקש... (העתקה, שמירה, חדש...)'}
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl ps-9 pe-4 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
              </div>

              {/* Shortcuts List */}
              <div className="space-y-2">
                {filteredShortcuts.map(item => {
                  const binding = customShortcuts[item.id] || item.defaultBinding;
                  const keys = formatShortcutKeys(binding, isMac);
                  const isRecordingThis = recordingId === item.id;
                  const isModified = JSON.stringify(binding) !== JSON.stringify(item.defaultBinding);

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isRecordingThis 
                          ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 ring-2 ring-indigo-500/30'
                          : 'border-slate-200/80 dark:border-white/5 bg-slate-50/40 dark:bg-white/[0.02] hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {item.name}
                          </span>
                          {isModified && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 font-bold">
                              {appLanguage === 'en' ? 'Customized' : 'מותאם אישית'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {item.description}
                        </p>
                      </div>

                      {/* Right controls: Keys display & Edit / Reset */}
                      <div className="flex items-center gap-2 shrink-0">
                        {/* Keycap Badge */}
                        <div className="flex items-center gap-1">
                          {keys.map((k, idx) => (
                            <React.Fragment key={idx}>
                              <kbd className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 text-xs font-black text-slate-800 dark:text-slate-100 bg-white dark:bg-[#252525] rounded-lg border border-slate-300 dark:border-white/10 shadow-xs font-mono">
                                {k}
                              </kbd>
                              {idx < keys.length - 1 && <span className="text-slate-400 text-xs">+</span>}
                            </React.Fragment>
                          ))}
                        </div>

                        {/* Rebind Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setRecordingId(isRecordingThis ? null : item.id);
                            setRecordingModifiers({ ctrl: false, alt: false, shift: false });
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs ${
                            isRecordingThis 
                              ? 'bg-indigo-600 text-white' 
                              : 'bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40'
                          }`}
                        >
                          {isRecordingThis ? 'מאזין...' : (appLanguage === 'en' ? 'Record Key' : 'הקלט מקשים')}
                        </button>

                        {/* Reset single to default */}
                        {isModified && (
                          <button
                            type="button"
                            onClick={() => handleResetSingle(item.id)}
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors"
                            title="אפס קיצור זה לברירת המחדל"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: BACKUP & DATA */}
          {activeTab === 'backup' && (
            <div className="space-y-5">
              {/* Encrypted Full Vault ZIP Export Section */}
              {handleExportEncryptedZip && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>
                          {appLanguage === 'en'
                            ? 'Encrypted Full Data Export (AES-256 ZIP)'
                            : 'ייצוא מלא ומוצפן לקובץ ZIP (AES-256-GCM)'}
                        </span>
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                        {appLanguage === 'en'
                          ? `Packages all ${promptsCount} prompts, ${foldersCount} folders, categories, shortcuts & settings into a password-protected local ZIP archive.`
                          : `אורז את כל ${promptsCount} הפרומפטים, ${foldersCount} התיקיות, הקטגוריות, קיצורי המקלדת וכל הגדרות האפליקציה לקובץ ZIP מוצפן להורדה מקומית.`}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={onSubmitEncryptedZipExport} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="relative">
                        <input
                          type={showZipPassphrase ? 'text' : 'password'}
                          value={zipPassphrase}
                          onChange={(e) => setZipPassphrase(e.target.value)}
                          placeholder={appLanguage === 'en' ? 'Encryption passphrase (min 8 chars)' : 'סיסמת הצפנה (לפחות 8 תווים)'}
                          autoComplete="new-password"
                          className="w-full pe-10 ps-3 py-2.5 text-xs rounded-xl bg-white dark:bg-[#141416] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowZipPassphrase((prev) => !prev)}
                          className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          title={showZipPassphrase ? 'הסתר סיסמה' : 'הצג סיסמה'}
                        >
                          {showZipPassphrase ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      <input
                        type={showZipPassphrase ? 'text' : 'password'}
                        value={zipPassphraseConfirm}
                        onChange={(e) => setZipPassphraseConfirm(e.target.value)}
                        placeholder={appLanguage === 'en' ? 'Confirm passphrase' : 'אימות סיסמת הצפנה'}
                        autoComplete="new-password"
                        className="w-full px-3 py-2.5 text-xs rounded-xl bg-white dark:bg-[#141416] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    {zipPassphrase.length > 0 && (
                      <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-200 ${passphraseStrength.color}`}
                            style={{ width: `${(passphraseStrength.score / 4) * 100}%` }}
                          />
                        </div>
                        <span className="font-semibold whitespace-nowrap">
                          {appLanguage === 'en' ? 'Strength:' : 'חוזק סיסמה:'} {passphraseStrength.label}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {appLanguage === 'en'
                          ? 'PBKDF2-SHA256 · AES-256-GCM · Encrypted locally in your browser'
                          : 'PBKDF2-SHA256 · AES-256-GCM · ההצפנה מתבצעת מקומית בדפדפן'}
                      </span>

                      <button
                        type="submit"
                        disabled={isExportingZip || zipPassphrase.trim().length < 8}
                        className="inline-flex items-center justify-center gap-2 px-4 min-h-[40px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        {isExportingZip ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isExportingZip
                            ? appLanguage === 'en' ? 'Encrypting ZIP...' : 'מצפין ואורז ZIP...'
                            : appLanguage === 'en' ? 'Encrypt & Download ZIP' : 'הצפן והורד קובץ ZIP'}
                        </span>
                      </button>
                    </div>
                  </form>

                  {/* Encrypted ZIP Restore Flow */}
                  {handleRestoreEncryptedZip && (
                    <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <FileArchive className="w-3.5 h-3.5 text-indigo-500" />
                          <span>
                            {appLanguage === 'en'
                              ? 'Restore from Encrypted ZIP Archive'
                              : 'שחזור מלא מקובץ ZIP מוצפן'}
                          </span>
                        </span>

                        <label className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors whitespace-nowrap">
                          <FolderUp className="w-3.5 h-3.5 text-indigo-500" />
                          <span>
                            {restoreZipFile
                              ? restoreZipFile.name
                              : appLanguage === 'en' ? 'Choose .zip file' : 'בחר קובץ ZIP מוצפן'}
                          </span>
                          <input
                            type="file"
                            accept=".zip,application/zip"
                            onChange={(e) => {
                              const selected = e.target.files?.[0] || null;
                              setRestoreZipFile(selected);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {restoreZipFile && (
                        <form onSubmit={onSubmitEncryptedZipRestore} className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="password"
                            value={restorePassphrase}
                            onChange={(e) => setRestorePassphrase(e.target.value)}
                            placeholder={appLanguage === 'en' ? 'Enter archive passphrase to decrypt' : 'הזן סיסמת פענוח לשחזור הקובץ'}
                            className="flex-1 px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#141416] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              disabled={isRestoringZip || !restorePassphrase.trim()}
                              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
                            >
                              {isRestoringZip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              <span>{appLanguage === 'en' ? 'Decrypt & Restore' : 'פענח ושחזר'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRestoreZipFile(null);
                                setRestorePassphrase('');
                              }}
                              className="px-3 min-h-[38px] rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
                            >
                              {appLanguage === 'en' ? 'Cancel' : 'ביטול'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Standard JSON / CSV Backup & Restore */}
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-indigo-500" />
                    <span>{appLanguage === 'en' ? 'Standard Export & Restore (JSON / CSV)' : 'ייצוא ושחזור מהיר (JSON / CSV)'}</span>
                  </label>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {appLanguage === 'en'
                      ? `Export all ${promptsCount} prompts and ${foldersCount} folders as plain JSON or Excel-ready CSV.`
                      : `ייצוא מהיר של ${promptsCount} פרומפטים ו-${foldersCount} תיקיות בפורמט JSON פתוח או טבלת CSV ל-Excel.`}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportAll}
                    className="flex items-center justify-center gap-2 min-h-[42px] px-3 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded-xl border border-indigo-200/60 dark:border-indigo-800/40 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>{appLanguage === 'en' ? 'JSON Backup' : 'גיבוי מלא (JSON)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (handleExportCSV) handleExportCSV();
                    }}
                    className="flex items-center justify-center gap-2 min-h-[42px] px-3 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-xl border border-emerald-200/60 dark:border-emerald-800/40 transition-colors whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{appLanguage === 'en' ? 'Export CSV' : 'ייצוא ל-CSV (Excel)'}</span>
                  </button>

                  <label className="flex items-center justify-center gap-2 min-h-[42px] px-3 bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl border border-slate-200 dark:border-white/10 transition-colors cursor-pointer whitespace-nowrap">
                    <FolderUp className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>{appLanguage === 'en' ? 'Restore JSON' : 'שחזר מקובץ JSON'}</span>
                    <input type="file" accept=".json" onChange={handleImportAll} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Offline Sync Queue & Cloud Sync Status */}
              <div className="p-4 bg-slate-50 dark:bg-white/[0.03] rounded-2xl border border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    {pendingQueueCount > 0 ? (
                      <CloudUpload className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    )}
                    <span>
                      {appLanguage === 'en'
                        ? 'Offline Sync Queue & Cloud Sync'
                        : 'תור סנכרון אופליין וענן (Firebase Firestore)'}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {pendingQueueCount > 0
                      ? appLanguage === 'en'
                        ? `${pendingQueueCount} local changes are queued and will sync automatically when online.`
                        : `יש ${pendingQueueCount} שינויים מקומיים הממתינים בתור ויסונכרנו אוטומטית ברגע שהחיבור זמין.`
                      : appLanguage === 'en'
                        ? 'Queue is clear. Offline edits are queued locally and automatically synced upon reconnect.'
                        : 'התור ריק ומסונכרן. שינויים במצב לא מקוון נשמרים אוטומטית בתור מקומי ומסונכרנים עם חזרת הרשת.'}
                  </p>
                </div>

                {onManualSync && (
                  <button
                    type="button"
                    disabled={isFlushingQueue}
                    onClick={async () => {
                      setIsFlushingQueue(true);
                      try {
                        await onManualSync();
                      } finally {
                        setIsFlushingQueue(false);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/15 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isFlushingQueue ? 'animate-spin text-indigo-500' : ''}`} />
                    <span>{appLanguage === 'en' ? 'Sync Now' : 'סנכרן עכשיו'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: TELEGRAM BOT & AI SMART INTAKE */}
          {activeTab === 'telegram' && (
            <TelegramBotSettingsView
              compact
              appLanguage={appLanguage}
              folders={folders}
              categories={categories}
              allTags={allTags}
              onSavePrompt={onSavePrompt || (() => {})}
              onCreateCategoryByName={onCreateCategoryByName}
              showToast={showToast}
              onOpenFullPage={
                onOpenTelegramFullPage
                  ? () => {
                      onClose();
                      onOpenTelegramFullPage();
                    }
                  : undefined
              }
            />
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-white/5 bg-slate-50/70 dark:bg-[#0f0f0f] flex justify-between items-center text-xs">
          <div className="text-slate-500 text-[11px]">
            {activeTab === 'shortcuts' && (
              <span>טיפ: לחץ על 'הקלט מקשים' בכל שורה להגדרה מיידית.</span>
            )}
          </div>
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl font-bold bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-slate-200 dark:text-black text-white transition-all shadow-xs"
          >
            {appLanguage === 'en' ? 'Close' : 'סגור'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
