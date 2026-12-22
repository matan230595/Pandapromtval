import { he } from './i18n/locales/he';
import { en } from './i18n/locales/en';

export type Language = 'he' | 'en';
export type Direction = 'rtl' | 'ltr';

export const translations = {
  he,
  en,
} as const;

export type TranslationKey = keyof typeof he;

export const getDirection = (lang: Language): Direction => (lang === 'he' ? 'rtl' : 'ltr');

export const applyDocumentLocale = (lang: Language): void => {
  if (typeof document === 'undefined') return;
  const dir = getDirection(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
  document.documentElement.dataset.locale = lang;
};

/**
 * Retrieves a localized string with optional {{param}} interpolation.
 */
export const getTranslation = (
  lang: Language,
  key: TranslationKey | string,
  params?: Record<string, string | number>
): string => {
  const selectedDict = translations[lang] as Record<string, string>;
  const fallbackDict = translations.he as Record<string, string>;
  let template = selectedDict[key] ?? fallbackDict[key] ?? key;

  if (params) {
    Object.entries(params).forEach(([paramKey, value]) => {
      template = template.replace(new RegExp(`\\{\\{\\s*${paramKey}\\s*\\}\\}`, 'g'), String(value));
    });
  }

  return template;
};

/**
 * Formats Hebrew singular/dual/plural phrases cleanly.
 */
export const formatHebrewPlural = (
  count: number,
  singular: string,
  plural: string,
  dual?: string
): string => {
  if (count === 1) return `${singular} אחד`;
  if (count === 2 && dual) return dual;
  return `${new Intl.NumberFormat('he-IL').format(count)} ${plural}`;
};

export const formatLocalizedDate = (
  dateInput: string | Date | number,
  lang: Language,
  options?: Intl.DateTimeFormatOptions
): string => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(
    lang === 'he' ? 'he-IL' : 'en-US',
    options ?? { year: 'numeric', month: 'short', day: 'numeric' }
  ).format(date);
};

export const formatLocalizedNumber = (value: number, lang: Language): string =>
  new Intl.NumberFormat(lang === 'he' ? 'he-IL' : 'en-US').format(value);

/**
 * Audits translation parity between Hebrew and English dictionaries.
 */
export const getLocalizationCoverage = () => {
  const heKeys = Object.keys(he);
  const enKeys = Object.keys(en);
  const missingInEn = heKeys.filter((k) => !(k in en));
  const missingInHe = enKeys.filter((k) => !(k in he));
  return {
    totalKeys: heKeys.length,
    heCount: heKeys.length,
    enCount: enKeys.length,
    missingInEn,
    missingInHe,
    coveragePct: Math.round(((heKeys.length - missingInEn.length) / Math.max(1, heKeys.length)) * 100),
  };
};
