import { Category } from '../types';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-writing',
    name: 'כתיבה ותוכן',
    color: '#3b82f6', // blue
    icon: 'PenTool',
    description: 'פרומפטים לכתיבה יוצרת, מאמרים, עריכה לשונית, קופי ותוכן',
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-coding',
    name: 'קוד ותכנות',
    color: '#10b981', // emerald
    icon: 'Code2',
    description: 'פרומפטים לפיתוח תוכנה, ארכיטקטורה, ניפוי שגיאות, SQL וסקריפטים',
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-art',
    name: 'אמנות ועיצוב',
    color: '#ec4899', // pink
    icon: 'Palette',
    description: 'יצירת תמונות AI, עיצוב חזותי, אמנות וקונספטים יצירתיים',
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-marketing',
    name: 'שיווק וצמיחה',
    color: '#f59e0b', // amber
    icon: 'Megaphone',
    description: 'קמפיינים, פוסטים לרשתות חברתיות, קידום אתרים (SEO) ומשפכי מכירה',
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-productivity',
    name: 'פרודוקטיביות וניהול',
    color: '#8b5cf6', // purple
    icon: 'CheckSquare',
    description: 'סיכומי פגישות, ניהול פרויקטים, תעדוף משימות ואוטומציות',
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-research',
    name: 'מחקר ונתונים',
    color: '#06b6d4', // cyan
    icon: 'Search',
    description: 'ניתוח נתונים, סקירות שוק, מחקר אקדמי והשוואת מידע',
    createdAt: new Date().toISOString()
  }
];

const LEGACY_MIXED_NAMES: Record<string, string> = {
  'Writing (כתיבה ותוכן)': 'כתיבה ותוכן',
  'Coding (קוד ותכנות)': 'קוד ותכנות',
  'Art (אמנות ועיצוב)': 'אמנות ועיצוב',
  'Marketing (שיווק וצמיחה)': 'שיווק וצמיחה',
  'Productivity (פרודוקטיביות וניהול)': 'פרודוקטיביות וניהול',
  'Research (מחקר ודאטה)': 'מחקר ונתונים',
};

const STORAGE_KEY = 'promptvault_categories';

export function normalizeCategoryLabels(cats: Category[]): Category[] {
  return cats.map((cat) => {
    const cleanName = LEGACY_MIXED_NAMES[cat.name];
    return cleanName ? { ...cat, name: cleanName } : cat;
  });
}

export function loadCategories(): Category[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      saveCategories(DEFAULT_CATEGORIES);
      return DEFAULT_CATEGORIES;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const normalized = normalizeCategoryLabels(parsed);
      const existingIds = new Set(normalized.map((c: Category) => c.id));
      const missing = DEFAULT_CATEGORIES.filter(c => !existingIds.has(c.id));
      const merged = missing.length > 0 ? [...normalized, ...missing] : normalized;
      saveCategories(merged);
      return merged;
    }
  } catch (err) {
    console.error('Failed to load categories from localStorage:', err);
  }
  return DEFAULT_CATEGORIES;
}

export function saveCategories(categories: Category[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
  } catch (err) {
    console.error('Failed to save categories to localStorage:', err);
  }
}

export function getCategoryColor(categoryNameOrId: string, categories: Category[]): string {
  const found = categories.find(c => c.id === categoryNameOrId || c.name.toLowerCase() === categoryNameOrId.toLowerCase());
  return found?.color || '#6366f1';
}
