// Pleasant synthetic audio notification chimes using Web Audio API

export type ReminderSoundType = 'crystal' | 'modern' | 'alert';

export interface SoundPresetInfo {
  id: ReminderSoundType;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  badge: string;
}

export const SOUND_PRESETS: SoundPresetInfo[] = [
  {
    id: 'crystal',
    name: 'פעמון קריסטל מלודי',
    nameEn: 'Crystal Bell Melody',
    description: 'אקורד ארפג\'יו עדין וצלול בסגנון קריסטל הרמוני',
    descriptionEn: 'Delicate crystal arpeggio chord with sparkling decay',
    badge: 'ברירת מחדל'
  },
  {
    id: 'modern',
    name: 'ביפ מודרני אלגנטי',
    nameEn: 'Modern Soft Chime',
    description: 'צמד צלילים חם ואלקטרוני בסגנון מרימבה מודרנית',
    descriptionEn: 'Warm electronic double-tone marimba chime',
    badge: 'אלגנטי'
  },
  {
    id: 'alert',
    name: 'התראת עדיפות נמרצת',
    nameEn: 'Urgent Priority Alert',
    description: 'התראה קצבית בעלת נוכחות גבוהה למשימות קריטיות',
    descriptionEn: 'Crisp two-tone alert pulse for high priority reminders',
    badge: 'בולט'
  }
];

const STORAGE_KEY = 'promptvault_reminder_sound';

export function getReminderSoundPreference(): ReminderSoundType {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'crystal' || val === 'modern' || val === 'alert') {
      return val;
    }
  } catch {}
  return 'crystal';
}

export function setReminderSoundPreference(sound: ReminderSoundType): void {
  try {
    localStorage.setItem(STORAGE_KEY, sound);
  } catch {}
}

export function playReminderChime(soundType?: ReminderSoundType): void {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;
    const typeToPlay = soundType || getReminderSoundPreference();

    if (typeToPlay === 'crystal') {
      // 4-note ascending harp arpeggio: C6, E6, G6, C7
      const notes = [1046.5, 1318.5, 1567.98, 2093.0];
      notes.forEach((freq, index) => {
        const start = now + index * 0.08;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.18 / (index + 1), start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + 0.6);
      });
    } else if (typeToPlay === 'modern') {
      // Soft double-tap warm chime (523.25Hz -> 659.25Hz) with harmonic richness
      const tones = [
        { freq: 523.25, time: 0, dur: 0.35, gainVal: 0.22 },
        { freq: 659.25, time: 0.12, dur: 0.45, gainVal: 0.26 }
      ];

      tones.forEach(t => {
        const start = now + t.time;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(t.freq, start);

        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(t.gainVal, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + t.dur + 0.05);
      });
    } else if (typeToPlay === 'alert') {
      // High-priority crisp double-pulse (440Hz -> 880Hz)
      const pulses = [
        { freq: 440, time: 0, dur: 0.16, gainVal: 0.25 },
        { freq: 880, time: 0.15, dur: 0.35, gainVal: 0.28 }
      ];

      pulses.forEach(p => {
        const start = now + p.time;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, start);

        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(p.gainVal, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + p.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + p.dur + 0.05);
      });
    }
  } catch (err) {
    console.warn('AudioContext playback error (e.g. user gesture needed):', err);
  }
}
