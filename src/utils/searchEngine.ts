import { Prompt, Category } from '../types';

export type SearchMatchField = 'title' | 'tags' | 'category' | 'description' | 'content' | 'platform';

export interface SearchFilterOptions {
  query?: string;
  selectedCategory?: string | null; // 'all' | null | categoryId | categoryName
  selectedTags?: string[];
  tagMatchMode?: 'AND' | 'OR';
  folderId?: string | null; // 'all' | 'favorites' | 'recent' | 'archive' | 'type:...' | 'smart-tag:...' | folderId
  platform?: string | null; // 'all' | null | platform name
  favoriteOnly?: boolean;
  searchScope?: 'all' | 'title' | 'content';
  dateRange?: 'all' | '7days' | '30days' | '90days';
  popularOnly?: boolean;
  sortOrder?: 'relevance' | 'recent' | 'created' | 'alpha' | 'popular' | 'most_used' | 'custom';
  language?: 'he' | 'en';
}

export interface SearchScoredResult {
  prompt: Prompt;
  score: number;
  matchedIn: SearchMatchField[];
}

interface ParsedQuery {
  phrases: string[];
  tagTokens: string[];
  categoryTokens: string[];
  platformTokens: string[];
  terms: string[];
  rawLower: string;
}

export function parseSearchQuery(rawQuery: string): ParsedQuery {
  const rawLower = (rawQuery || '').trim().toLowerCase();
  const phrases: string[] = [];
  const tagTokens: string[] = [];
  const categoryTokens: string[] = [];
  const platformTokens: string[] = [];
  const terms: string[] = [];

  if (!rawLower) {
    return { phrases, tagTokens, categoryTokens, platformTokens, terms, rawLower };
  }

  // Extract quoted phrases first
  let remainder = rawLower.replace(/"([^"]+)"/g, (_m, p1) => {
    const clean = p1.trim();
    if (clean) phrases.push(clean);
    return ' ';
  });

  const rawTokens = remainder.split(/\s+/).filter(Boolean);
  for (const token of rawTokens) {
    if (token.startsWith('#') && token.length > 1) {
      tagTokens.push(token.slice(1));
    } else if ((token.startsWith('cat:') || token.startsWith('קטגוריה:')) && token.includes(':')) {
      const val = token.split(':').slice(1).join(':').trim();
      if (val) categoryTokens.push(val);
    } else if ((token.startsWith('platform:') || token.startsWith('פלטפורמה:')) && token.includes(':')) {
      const val = token.split(':').slice(1).join(':').trim();
      if (val) platformTokens.push(val);
    } else {
      terms.push(token);
    }
  }

  return { phrases, tagTokens, categoryTokens, platformTokens, terms, rawLower };
}

function getCategorySearchText(p: Prompt, categories: Category[]): string {
  return (p.categories || [])
    .map((cId) => {
      const found = categories.find((c) => c.id === cId || c.name === cId);
      return found ? `${found.id} ${found.name}` : cId;
    })
    .join(' ')
    .toLowerCase();
}

export function matchesCategoryFilter(
  p: Prompt,
  categoryFilter: string | null | undefined,
  categories: Category[]
): boolean {
  if (!categoryFilter || categoryFilter === 'all') return true;
  const catLower = categoryFilter.toLowerCase();
  const targetCat = categories.find(
    (c) => c.id === categoryFilter || c.name.toLowerCase() === catLower
  );

  if (
    p.categories &&
    p.categories.some((c) => {
      if (c === categoryFilter || c.toLowerCase() === catLower) return true;
      if (
        targetCat &&
        (c === targetCat.id || c.toLowerCase() === targetCat.name.toLowerCase())
      ) {
        return true;
      }
      const found = categories.find((cat) => cat.id === c);
      return found
        ? found.id === categoryFilter || found.name.toLowerCase() === catLower
        : false;
    })
  ) {
    return true;
  }

  // Fallback smart inference for legacy prompts without explicit categories array
  if (
    categoryFilter === 'cat-coding' &&
    (p.type === 'code' || (p.platform || '').toLowerCase().includes('code'))
  ) {
    return true;
  }
  if (
    categoryFilter === 'cat-art' &&
    (p.type === 'image' ||
      (p.platform || '').toLowerCase().includes('midjourney') ||
      (p.platform || '').toLowerCase().includes('dall-e') ||
      (p.platform || '').toLowerCase().includes('flux'))
  ) {
    return true;
  }
  if (
    categoryFilter === 'cat-writing' &&
    p.type === 'text' &&
    (p.platform || '').toLowerCase().includes('claude')
  ) {
    return true;
  }

  return (
    (p.platform && p.platform.toLowerCase() === catLower) ||
    (p.topic && p.topic.toLowerCase() === catLower) ||
    false
  );
}

export function searchAndFilterPrompts(
  prompts: Prompt[],
  categories: Category[],
  options: SearchFilterOptions
): SearchScoredResult[] {
  const {
    query = '',
    selectedCategory = 'all',
    selectedTags = [],
    tagMatchMode = 'AND',
    folderId = 'all',
    platform = 'all',
    favoriteOnly = false,
    searchScope = 'all',
    dateRange = 'all',
    popularOnly = false,
    sortOrder = 'recent',
    language = 'he',
  } = options;

  const parsed = parseSearchQuery(query);
  const hasTextCriteria =
    parsed.phrases.length > 0 ||
    parsed.tagTokens.length > 0 ||
    parsed.categoryTokens.length > 0 ||
    parsed.platformTokens.length > 0 ||
    parsed.terms.length > 0;

  const nowMs = Date.now();
  const results: SearchScoredResult[] = [];

  for (const p of prompts) {
    // 1. Folder / virtual view filter
    if (folderId && folderId !== 'all') {
      if (folderId === 'favorites' || folderId === 'smart_favorites') {
        if (!p.favorite || p.folder === 'archive' || p.folder === 'community') continue;
      } else if (folderId === 'recent') {
        if (!p.lastUsedAt) continue;
      } else if (folderId === 'archive') {
        if (p.folder !== 'archive') continue;
      } else if (folderId === 'community') {
        if (p.folder !== 'community') continue;
      } else if (folderId.startsWith('type:')) {
        if (p.folder === 'archive') continue;
        const targetType = folderId.replace('type:', '').trim();
        if ((p.type || 'text') !== targetType) continue;
      } else if (folderId.startsWith('smart-tag:')) {
        if (p.folder === 'archive') continue;
        const targetTag = folderId.replace('smart-tag:', '').trim();
        const primaryTag =
          p.tags && p.tags.length > 0 && p.tags[0].trim()
            ? p.tags[0].trim()
            : 'ללא תגית';
        if (primaryTag !== targetTag) continue;
      } else {
        if (p.folder !== folderId) continue;
      }
    } else {
      if (p.folder === 'archive' || p.folder === 'community') continue;
    }

    // 2. Favorite filter
    if (favoriteOnly && !p.favorite) continue;

    // 3. Popularity filter
    if (popularOnly && (p.useCount || 0) <= 0 && !p.favorite) continue;

    // 4. Date range filter
    if (dateRange !== 'all') {
      const pMs = new Date(p.updatedAt || p.createdAt).getTime();
      const diffDays = (nowMs - pMs) / (1000 * 60 * 60 * 24);
      if (dateRange === '7days' && diffDays > 7) continue;
      if (dateRange === '30days' && diffDays > 30) continue;
      if (dateRange === '90days' && diffDays > 90) continue;
    }

    // 5. Category filter
    if (!matchesCategoryFilter(p, selectedCategory, categories)) continue;

    // 6. Platform filter
    if (platform && platform !== 'all') {
      if ((p.platform || '').toLowerCase() !== platform.toLowerCase()) continue;
    }

    // 7. Multi-Tag filter
    const pTags = p.tags || [];
    const pTagsLower = pTags.map((t) => (t || '').toLowerCase());
    if (selectedTags.length > 0) {
      if (tagMatchMode === 'AND') {
        const allMatch = selectedTags.every((t) =>
          pTagsLower.includes(t.toLowerCase())
        );
        if (!allMatch) continue;
      } else {
        const anyMatch = selectedTags.some((t) =>
          pTagsLower.includes(t.toLowerCase())
        );
        if (!anyMatch) continue;
      }
    }

    // 8. Query operator & keyword matching + relevance scoring
    const titleLower = (p.title || '').toLowerCase();
    const contentLower = (p.content || '').toLowerCase();
    const descLower = (p.description || '').toLowerCase();
    const notesLower = (p.notes || '').toLowerCase();
    const exampleLower = (p.exampleOutput || '').toLowerCase();
    const platformLower = (p.platform || '').toLowerCase();
    const topicLower = (p.topic || '').toLowerCase();
    const varsLower = (p.variables || []).join(' ').toLowerCase();
    const catSearchText = getCategorySearchText(p, categories);

    // Check inline #tags
    if (parsed.tagTokens.length > 0) {
      const inlineTagsOk = parsed.tagTokens.every((tt) =>
        pTagsLower.some((pt) => pt.includes(tt))
      );
      if (!inlineTagsOk) continue;
    }

    // Check inline cat: filters
    if (parsed.categoryTokens.length > 0) {
      const inlineCatsOk = parsed.categoryTokens.every((ct) =>
        catSearchText.includes(ct) || platformLower.includes(ct) || topicLower.includes(ct)
      );
      if (!inlineCatsOk) continue;
    }

    // Check inline platform: filters
    if (parsed.platformTokens.length > 0) {
      const inlinePlatformOk = parsed.platformTokens.every((pt) =>
        platformLower.includes(pt)
      );
      if (!inlinePlatformOk) continue;
    }

    // Check exact phrases and terms
    const allTermsToCheck = [...parsed.phrases, ...parsed.terms];
    const matchedFieldsSet = new Set<SearchMatchField>();
    let score = 0;

    if (parsed.tagTokens.length > 0) {
      matchedFieldsSet.add('tags');
      score += parsed.tagTokens.length * 45;
    }
    if (parsed.categoryTokens.length > 0) {
      matchedFieldsSet.add('category');
      score += parsed.categoryTokens.length * 40;
    }
    if (parsed.platformTokens.length > 0) {
      matchedFieldsSet.add('platform');
      score += parsed.platformTokens.length * 30;
    }

    let failedKeyword = false;
    for (const term of allTermsToCheck) {
      let termMatched = false;

      if (searchScope === 'title') {
        if (titleLower.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('title');
          score += titleLower === term ? 120 : titleLower.startsWith(term) ? 85 : 50;
        }
      } else if (searchScope === 'content') {
        if (contentLower.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('content');
          score += 25;
        } else if (descLower.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('description');
          score += 20;
        }
      } else {
        // 'all' scope: evaluate across all fields with weighted relevance
        if (titleLower.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('title');
          if (titleLower === term) score += 120;
          else if (titleLower.startsWith(term)) score += 85;
          else if (new RegExp(`(^|\\s)${escapeRegex(term)}`).test(titleLower)) score += 65;
          else score += 45;
        }
        if (pTagsLower.some((t) => t === term || t.includes(term))) {
          termMatched = true;
          matchedFieldsSet.add('tags');
          score += pTagsLower.some((t) => t === term) ? 60 : 30;
        }
        if (catSearchText.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('category');
          score += 40;
        }
        if (descLower.includes(term) || notesLower.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('description');
          score += 22;
        }
        if (platformLower.includes(term) || topicLower.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('platform');
          score += 20;
        }
        if (contentLower.includes(term) || exampleLower.includes(term) || varsLower.includes(term)) {
          termMatched = true;
          matchedFieldsSet.add('content');
          score += 15;
        }
      }

      if (!termMatched) {
        failedKeyword = true;
        break;
      }
    }

    if (failedKeyword) continue;

    // Bonus for full raw query match and prompt utility signals
    if (hasTextCriteria && parsed.rawLower) {
      if (titleLower === parsed.rawLower) score += 100;
      else if (titleLower.includes(parsed.rawLower)) score += 40;
    }

    score += Math.min(25, (p.useCount || 0) * 2);
    if (p.favorite) score += 12;

    results.push({
      prompt: p,
      score,
      matchedIn: Array.from(matchedFieldsSet),
    });
  }

  // Sort results
  const effectiveSort = hasTextCriteria && sortOrder === 'recent' ? 'relevance' : sortOrder;

  results.sort((a, b) => {
    if (effectiveSort === 'relevance') {
      if (b.score !== a.score) return b.score - a.score;
      return (
        new Date(b.prompt.updatedAt || b.prompt.createdAt || 0).getTime() -
        new Date(a.prompt.updatedAt || a.prompt.createdAt || 0).getTime()
      );
    }
    if (effectiveSort === 'recent') {
      return (
        new Date(b.prompt.updatedAt || b.prompt.createdAt || 0).getTime() -
        new Date(a.prompt.updatedAt || a.prompt.createdAt || 0).getTime()
      );
    }
    if (effectiveSort === 'created') {
      return (
        new Date(b.prompt.createdAt || 0).getTime() -
        new Date(a.prompt.createdAt || 0).getTime()
      );
    }
    if (effectiveSort === 'alpha') {
      return (a.prompt.title || '').localeCompare(
        b.prompt.title || '',
        language === 'he' ? 'he' : 'en'
      );
    }
    if (effectiveSort === 'popular' || effectiveSort === 'most_used') {
      return (b.prompt.useCount || 0) - (a.prompt.useCount || 0);
    }
    if (effectiveSort === 'custom') {
      return (a.prompt.sortIndex || 0) - (b.prompt.sortIndex || 0);
    }
    return 0;
  });

  return results;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
