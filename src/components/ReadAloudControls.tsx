import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, SlidersHorizontal, Globe, Check, Play, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export interface ReadAloudSettings {
  language: string; // 'auto' | 'he-IL' | 'en-US' | 'en-GB' | ...
  voiceURI: string; // '' for automatic best match
  rate: number; // 0.5..2.0
  pitch: number; // 0.8..1.2
}

export const DEFAULT_READ_ALOUD_SETTINGS: ReadAloudSettings = {
  language: 'auto',
  voiceURI: '',
  rate: 1.0,
  pitch: 1.0,
};

const STORAGE_KEY = 'promptvault_tts_settings';

export function loadReadAloudSettings(): ReadAloudSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_READ_ALOUD_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      language: typeof parsed.language === 'string' ? parsed.language : 'auto',
      voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '',
      rate: typeof parsed.rate === 'number' && parsed.rate >= 0.5 && parsed.rate <= 2 ? parsed.rate : 1.0,
      pitch: typeof parsed.pitch === 'number' && parsed.pitch >= 0.5 && parsed.pitch <= 2 ? parsed.pitch : 1.0,
    };
  } catch {
    return DEFAULT_READ_ALOUD_SETTINGS;
  }
}

export function saveReadAloudSettings(settings: ReadAloudSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

const LANGUAGE_PRESETS: { code: string; labelHe: string; labelEn: string }[] = [
  { code: 'auto', labelHe: 'זיהוי אוטומטי (עברית / אנגלית)', labelEn: 'Auto-detect (Hebrew / English)' },
  { code: 'he-IL', labelHe: 'עברית (ישראל)', labelEn: 'Hebrew (he-IL)' },
  { code: 'en-US', labelHe: 'אנגלית (ארה״ב)', labelEn: 'English (US)' },
  { code: 'en-GB', labelHe: 'אנגלית (בריטניה)', labelEn: 'English (UK)' },
  { code: 'ar-SA', labelHe: 'ערבית', labelEn: 'Arabic (ar)' },
  { code: 'es-ES', labelHe: 'ספרדית', labelEn: 'Spanish (es-ES)' },
  { code: 'fr-FR', labelHe: 'צרפתית', labelEn: 'French (fr-FR)' },
  { code: 'de-DE', labelHe: 'גרמנית', labelEn: 'German (de-DE)' },
];

const RATE_PRESETS = [0.5, 1.0, 1.5, 2.0];

interface ReadAloudControlsProps {
  isReadingAloud: boolean;
  onToggleReadAloud: () => void;
  settings: ReadAloudSettings;
  onChangeSettings: (next: ReadAloudSettings) => void;
  language?: 'he' | 'en';
  compact?: boolean;
}

export const ReadAloudControls: React.FC<ReadAloudControlsProps> = ({
  isReadingAloud,
  onToggleReadAloud,
  settings,
  onChangeSettings,
  language = 'he',
  compact = false,
}) => {
  const isHe = language !== 'en';
  const [isOpen, setIsOpen] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [isOpen]);

  const filteredVoices = useMemo(() => {
    if (settings.language === 'auto') return voices;
    const langPrefix = settings.language.split('-')[0].toLowerCase();
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
    return matching.length > 0 ? matching : voices;
  }, [voices, settings.language]);

  const availableLanguageOptions = useMemo(() => {
    const presetCodes = new Set(LANGUAGE_PRESETS.map((p) => p.code.toLowerCase()));
    const dynamicLangs = Array.from(new Set(voices.map((v) => v.lang).filter(Boolean)))
      .filter((code) => !presetCodes.has(code.toLowerCase()))
      .slice(0, 12)
      .map((code) => ({ code, labelHe: code, labelEn: code }));
    return [...LANGUAGE_PRESETS, ...dynamicLangs];
  }, [voices]);

  const activeVoice = useMemo(
    () => voices.find((v) => v.voiceURI === settings.voiceURI) || null,
    [voices, settings.voiceURI]
  );

  const handlePreviewVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const isHebrewTarget =
      settings.language.startsWith('he') ||
      (settings.language === 'auto' && isHe) ||
      activeVoice?.lang.toLowerCase().startsWith('he');
    const sampleText = isHebrewTarget
      ? 'שלום, זוהי תצוגה מקדימה של מנוע ההקראה הקולית ב-Prompt Vault.'
      : 'Hello, this is a preview of your selected Prompt Vault voice engine.';
    const utterance = new SpeechSynthesisUtterance(sampleText);
    if (activeVoice) {
      utterance.voice = activeVoice;
      utterance.lang = activeVoice.lang;
    } else {
      utterance.lang = settings.language === 'auto' ? (isHe ? 'he-IL' : 'en-US') : settings.language;
    }
    utterance.rate = settings.rate;
    utterance.pitch = settings.pitch;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-white/[0.04]">
        <button
          type="button"
          onClick={onToggleReadAloud}
          className={`inline-flex items-center gap-1.5 font-bold text-xs transition-colors ${
            compact ? 'min-h-[36px] px-2.5 py-1.5' : 'min-h-[38px] px-3 py-2'
          } ${
            isReadingAloud
              ? 'bg-amber-500 text-white hover:bg-amber-600'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
          }`}
          title={
            isReadingAloud
              ? isHe
                ? 'עצור הקראה קולית'
                : 'Stop Read Aloud'
              : isHe
                ? 'הקרא פרומפט בקול רם'
                : 'Read prompt aloud'
          }
        >
          {isReadingAloud ? (
            <VolumeX className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 shrink-0 text-amber-500" />
          )}
          <span className={compact ? 'hidden lg:inline' : 'hidden xl:inline'}>
            {isReadingAloud ? (isHe ? 'עצור' : 'Stop') : isHe ? 'הקרא' : 'Read'}
          </span>
          {Math.abs(settings.rate - 1.0) >= 0.05 && (
            <span
              className={`text-[10px] font-mono font-bold tabular-nums px-1 py-0.5 rounded ${
                isReadingAloud
                  ? 'bg-white/20 text-white'
                  : 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
              }`}
              dir="ltr"
            >
              {Number(settings.rate.toFixed(2))}x
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={`inline-flex items-center justify-center border-s border-slate-200 dark:border-white/10 transition-colors ${
            compact ? 'min-h-[36px] w-8' : 'min-h-[38px] w-8'
          } ${
            isOpen
              ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white'
          }`}
          title={isHe ? 'הגדרות קול ושפה להקראה' : 'Read Aloud voice & language settings'}
          aria-label={isHe ? 'הגדרות קול ושפה להקראה' : 'Read Aloud voice & language settings'}
          aria-expanded={isOpen}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute end-0 top-full mt-2 w-80 max-w-[90vw] rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200 dark:border-white/10 shadow-2xl p-4 z-[90] space-y-3.5 text-start"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-amber-500" />
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {isHe ? 'הגדרות הקראה קולית (Web Speech)' : 'Read Aloud Voice Settings'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {isHe
                      ? `${voices.length} מנועי קול זמינים בדפדפן`
                      : `${voices.length} browser voice engines available`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChangeSettings(DEFAULT_READ_ALOUD_SETTINGS)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                title={isHe ? 'אפס לברירת מחדל' : 'Reset defaults'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Language Selector */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <Globe className="w-3.5 h-3.5 text-indigo-500" />
                <span>{isHe ? 'שפת הקראה' : 'Speech Language'}</span>
              </label>
              <select
                value={settings.language}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    language: e.target.value,
                    voiceURI: '',
                  })
                }
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                {availableLanguageOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {isHe ? opt.labelHe : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {/* Voice Engine Selector */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {isHe ? 'מנוע קול / קריין' : 'Voice Engine'}
              </label>
              <select
                value={settings.voiceURI}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    voiceURI: e.target.value,
                  })
                }
                className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="">
                  {isHe ? 'בחירה אוטומטית (הקול הטוב ביותר לשפה)' : 'Automatic (Best match for language)'}
                </option>
                {filteredVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang}){voice.localService ? '' : ' · Cloud'}
                  </option>
                ))}
              </select>
            </div>

            {/* Speaking Speed Slider (0.5x to 2.0x) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <label
                  htmlFor="read-aloud-speed-slider"
                  className="font-bold text-slate-600 dark:text-slate-300"
                >
                  {isHe ? 'מהירות הקראה (Speed)' : 'Narration Speed'}
                </label>
                <span
                  className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/15"
                  dir="ltr"
                >
                  {settings.rate.toFixed(2).replace(/\.?0+$/, '')}x
                </span>
              </div>

              <div className="space-y-1">
                <input
                  id="read-aloud-speed-slider"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={settings.rate}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      rate: Math.min(2, Math.max(0.5, parseFloat(e.target.value))),
                    })
                  }
                  aria-label={isHe ? 'מהירות הקראה' : 'Narration speed'}
                  className="w-full accent-indigo-600 cursor-pointer"
                  dir="ltr"
                />
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums px-0.5" dir="ltr">
                  <span>0.5x</span>
                  <span>1.0x</span>
                  <span>1.5x</span>
                  <span>2.0x</span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5">
                {RATE_PRESETS.map((r) => {
                  const active = Math.abs(settings.rate - r) < 0.02;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeSettings({ ...settings, rate: r })}
                      className={`py-1 rounded-lg text-[11px] font-mono font-bold transition-colors tabular-nums ${
                        active
                          ? 'bg-white dark:bg-[#242428] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                      dir="ltr"
                    >
                      {r}x
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pitch Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-600 dark:text-slate-300">
                  {isHe ? 'גובה צליל (Pitch)' : 'Voice Pitch'}
                </span>
                <span className="font-mono font-semibold text-slate-500 tabular-nums" dir="ltr">
                  {settings.pitch.toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.2}
                step={0.1}
                value={settings.pitch}
                onChange={(e) => onChangeSettings({ ...settings, pitch: parseFloat(e.target.value) })}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>

            {/* Preview & Done */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
              <button
                type="button"
                onClick={handlePreviewVoice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-amber-500" />
                <span>{isHe ? 'בדוק קול' : 'Test Voice'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isHe ? 'שמור וסגור' : 'Done'}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
