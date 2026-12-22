import { apiFetch } from './api';
import { Category } from '../types';

export interface TagSuggestionResult {
  tags: string[];
  suggestedCategoryIds: string[];
  suggestedCategoryNames: string[];
  categorySuggestion?: string;
  summary?: string;
  source: 'gemini' | 'fallback';
}

/**
 * Analyzes prompt content using Gemini (via /api/gemini/suggest-tags) to suggest
 * relevant tags and categories matched against the user's real category catalog.
 */
export async function suggestPromptTags(
  content: string,
  title: string = '',
  platform: string = 'General',
  existingTags: string[] = [],
  categories: Category[] = [],
  language: 'he' | 'en' = 'he'
): Promise<TagSuggestionResult> {
  if (!content?.trim() && !title?.trim()) {
    return {
      tags: [],
      suggestedCategoryIds: [],
      suggestedCategoryNames: [],
      source: 'fallback',
    };
  }

  try {
    const res = await apiFetch('/api/gemini/suggest-tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content,
        title,
        platform,
        existingTags,
        categories: categories.map((c) => ({ id: c.id, name: c.name })),
        language,
      }),
    });

    if (!res.ok) {
      throw new Error(`Tag suggestion failed with status ${res.status}`);
    }

    const data = await res.json();
    const rawTags: string[] = Array.isArray(data.tags) ? data.tags : [];
    const normalizedExisting = new Set(existingTags.map((t) => t.toLowerCase().trim()));

    const cleanTags = Array.from(
      new Set(
        rawTags
          .map((t) => String(t || '').replace(/^#+/, '').trim())
          .filter((t) => t.length > 0 && !normalizedExisting.has(t.toLowerCase()))
      )
    ).slice(0, 7);

    // Resolve category IDs strictly against known user categories (by ID or name match)
    const rawCatIds: string[] = Array.isArray(data.suggestedCategoryIds)
      ? data.suggestedCategoryIds.map(String)
      : [];
    const rawCatNames: string[] = Array.isArray(data.suggestedCategoryNames)
      ? data.suggestedCategoryNames.map(String)
      : [];

    const matchedIds = new Set<string>();
    for (const id of rawCatIds) {
      if (categories.some((c) => c.id === id)) {
        matchedIds.add(id);
      }
    }
    for (const name of [...rawCatNames, data.categorySuggestion].filter(Boolean)) {
      const lower = String(name).toLowerCase().trim();
      const hit = categories.find(
        (c) => c.name.toLowerCase().trim() === lower || c.id.toLowerCase() === lower
      );
      if (hit) matchedIds.add(hit.id);
    }

    const suggestedCategoryIds = Array.from(matchedIds);
    const suggestedCategoryNames = suggestedCategoryIds
      .map((id) => categories.find((c) => c.id === id)?.name)
      .filter((n): n is string => Boolean(n));

    return {
      tags: cleanTags,
      suggestedCategoryIds,
      suggestedCategoryNames,
      categorySuggestion: data.categorySuggestion || suggestedCategoryNames[0],
      summary: data.summary,
      source: 'gemini',
    };
  } catch (error) {
    console.error('Failed to suggest tags with Gemini:', error);
    return buildLocalFallbackSuggestions(content, title, existingTags, categories, language);
  }
}

/**
 * Fast keyword & category matching fallback for offline / disconnected states.
 */
function buildLocalFallbackSuggestions(
  content: string,
  title: string,
  existing: string[],
  categories: Category[],
  language: 'he' | 'en'
): TagSuggestionResult {
  const combined = `${title} ${content}`.toLowerCase();
  const normalizedExisting = new Set(existing.map((t) => t.toLowerCase().trim()));
  const candidates: string[] = [];

  const KEYWORD_MAP: Array<{ he: string; en: string; keywords: string[] }> = [
    { he: 'פיתוח וקוד', en: 'Coding', keywords: ['function', 'const', 'import', 'class', 'python', 'javascript', 'typescript', 'sql', 'react', 'css', 'html', 'api', 'קוד', 'תכנות', 'באג'] },
    { he: 'שיווק', en: 'Marketing', keywords: ['שיווק', 'קמפיין', 'לידים', 'מכירות', 'conversion', 'marketing', 'cta', 'מודעה', 'פרסום', 'copy', 'seo'] },
    { he: 'כתיבה ותוכן', en: 'Writing', keywords: ['מאמר', 'בלוג', 'כתיבה', 'תוכן', 'סיפור', 'פסקה', 'עריכה', 'ניסוח', 'post', 'blog', 'article', 'headline'] },
    { he: 'מחקר וניתוח', en: 'Research', keywords: ['מחקר', 'אנליזה', 'נתונים', 'השוואה', 'סקירה', 'research', 'analysis', 'data', 'report', 'summary'] },
    { he: 'עיצוב ותמונות', en: 'Design', keywords: ['midjourney', 'realistic', '4k', 'render', 'illustration', 'ציור', 'תמונה', 'איור', 'cinematic', 'ui', 'ux', 'design'] },
    { he: 'אוטומציה', en: 'Automation', keywords: ['automation', 'webhook', 'zapier', 'make', 'אוטומציה', 'זרימת עבודה', 'workflow', 'agent'] },
    { he: 'אימייל ותקשורת', en: 'Email', keywords: ['email', 'אימייל', 'מכתב', 'פנייה', 'subject line', 'הודעה', 'outreach', 'reply'] },
    { he: 'פרודוקטיביות', en: 'Productivity', keywords: ['plan', 'checklist', 'schedule', 'task', 'meeting', 'תכנון', 'משימות', 'פגישה', 'סיכום'] },
  ];

  let topCategoryLabel: string | undefined;

  for (const entry of KEYWORD_MAP) {
    if (entry.keywords.some((k) => combined.includes(k))) {
      const label = language === 'en' ? entry.en : entry.he;
      if (!topCategoryLabel) topCategoryLabel = label;
      if (!normalizedExisting.has(label.toLowerCase())) {
        candidates.push(label);
      }
    }
  }

  // Match against existing user categories
  const matchedCatIds: string[] = [];
  for (const cat of categories) {
    const catLower = cat.name.toLowerCase();
    if (
      combined.includes(catLower) ||
      (topCategoryLabel && catLower.includes(topCategoryLabel.toLowerCase().split(' ')[0]))
    ) {
      matchedCatIds.push(cat.id);
    }
  }

  return {
    tags: candidates.slice(0, 5),
    suggestedCategoryIds: matchedCatIds.slice(0, 2),
    suggestedCategoryNames: matchedCatIds
      .slice(0, 2)
      .map((id) => categories.find((c) => c.id === id)?.name || '')
      .filter(Boolean),
    categorySuggestion: topCategoryLabel,
    source: 'fallback',
  };
}
