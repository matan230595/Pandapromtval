export interface TagColorTheme {
  name: string;
  bg: string;
  text: string;
  border: string;
}

export const TAG_COLOR_PRESETS: Record<string, TagColorTheme> = {
  indigo: { name: 'אינדיגו', bg: 'bg-indigo-50 dark:bg-indigo-950/40', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-200 dark:border-indigo-800/40' },
  emerald: { name: 'אזמרגד', bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-800/40' },
  violet: { name: 'סגול', bg: 'bg-violet-50 dark:bg-violet-950/40', text: 'text-violet-700 dark:text-violet-300', border: 'border-violet-200 dark:border-violet-800/40' },
  rose: { name: 'ורוד', bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-200 dark:border-rose-800/40' },
  amber: { name: 'ענבר', bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-200 dark:border-amber-800/40' },
  blue: { name: 'כחול', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-200 dark:border-blue-800/40' },
  teal: { name: 'טורקיז', bg: 'bg-teal-50 dark:bg-teal-950/40', text: 'text-teal-700 dark:text-teal-300', border: 'border-teal-200 dark:border-teal-800/40' },
  pink: { name: "מג'נטה", bg: 'bg-pink-50 dark:bg-pink-950/40', text: 'text-pink-700 dark:text-pink-300', border: 'border-pink-200 dark:border-pink-800/40' },
  cyan: { name: 'תכלת', bg: 'bg-cyan-50 dark:bg-cyan-950/40', text: 'text-cyan-700 dark:text-cyan-300', border: 'border-cyan-200 dark:border-cyan-800/40' },
};

export function getTagColor(tag: string): { bg: string; text: string; border: string; category?: string } {
  if (!tag) return TAG_COLOR_PRESETS.indigo;
  const cleanTag = tag.trim();
  const lowerTag = cleanTag.toLowerCase();

  // Check custom override in localStorage
  try {
    const customColors = JSON.parse(localStorage.getItem('promptvault_tag_colors') || '{}');
    if (customColors[cleanTag] && TAG_COLOR_PRESETS[customColors[cleanTag]]) {
      return TAG_COLOR_PRESETS[customColors[cleanTag]];
    }
  } catch (e) {}

  // 1. Development & Code
  if (/^(קוד|פיתוח|תכנות|react|python|javascript|typescript|api|sql|backend|frontend|dev|html|css|bug|fix|git|docker)/i.test(lowerTag)) {
    return TAG_COLOR_PRESETS.emerald;
  }

  // 2. Marketing, SEO & Sales
  if (/^(שיווק|מכירות|פרסום|קופי|seo|ads|marketing|sales|copywriting|leads|funnel|email|social|facebook|linkedin)/i.test(lowerTag)) {
    return TAG_COLOR_PRESETS.teal;
  }

  // 3. Creative, Writing & Content
  if (/^(כתיבה|בלוג|תוכן|סיפור|מאמר|עריכה|תרגום|writing|content|blog|story|article|novel|poem)/i.test(lowerTag)) {
    return TAG_COLOR_PRESETS.violet;
  }

  // 4. AI Art & Visuals
  if (/^(תמונות|ציור|עיצוב|midjourney|dall-e|flux|art|image|design|photo|render|logo|ui|ux)/i.test(lowerTag)) {
    return TAG_COLOR_PRESETS.pink;
  }

  // 5. Productivity, Business & Operations
  if (/^(ניהול|עסקים|פרודוקטיביות|משימות|אסטרטגיה|business|productivity|ops|agile|scrum|meeting|strategy|finance)/i.test(lowerTag)) {
    return TAG_COLOR_PRESETS.amber;
  }

  // Fallback hash-based palette
  let hash = 0;
  for (let i = 0; i < cleanTag.length; i++) {
    hash = cleanTag.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  const keys = Object.keys(TAG_COLOR_PRESETS);
  const index = Math.abs(hash) % keys.length;
  return TAG_COLOR_PRESETS[keys[index]];
}

export function setCustomTagColor(tag: string, colorKey: string) {
  try {
    const customColors = JSON.parse(localStorage.getItem('promptvault_tag_colors') || '{}');
    customColors[tag.trim()] = colorKey;
    localStorage.setItem('promptvault_tag_colors', JSON.stringify(customColors));
    window.dispatchEvent(new CustomEvent('promptvault_tag_colors_updated', { detail: { tag, colorKey } }));
  } catch (e) {}
}

export function renameCustomTagColor(oldTag: string, newTag: string) {
  try {
    const oldClean = oldTag.trim();
    const newClean = newTag.trim();
    if (!oldClean || !newClean || oldClean === newClean) return;
    const customColors = JSON.parse(localStorage.getItem('promptvault_tag_colors') || '{}');
    if (customColors[oldClean]) {
      if (!customColors[newClean]) {
        customColors[newClean] = customColors[oldClean];
      }
      delete customColors[oldClean];
      localStorage.setItem('promptvault_tag_colors', JSON.stringify(customColors));
      window.dispatchEvent(
        new CustomEvent('promptvault_tag_colors_updated', { detail: { tag: newClean, colorKey: customColors[newClean] } })
      );
    }
  } catch (e) {}
}

