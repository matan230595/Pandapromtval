export interface ReadabilityMetrics {
  score: number;
  clarityScore: number;
  complexityLevel: string;
  roleDefined: boolean;
  hasOutputConstraints: boolean;
  hasVariables: boolean;
  wordCount: number;
  tokenEstimate: number;
  avgSentenceLength: number;
  suggestions: string[];
}

export function calculatePromptReadability(content: string): ReadabilityMetrics {
  if (!content || !content.trim()) {
    return {
      score: 0,
      clarityScore: 0,
      complexityLevel: 'ריק',
      roleDefined: false,
      hasOutputConstraints: false,
      hasVariables: false,
      wordCount: 0,
      tokenEstimate: 0,
      avgSentenceLength: 0,
      suggestions: ['הזן טקסט כדי לנתח את קריאות הפרומפט עבור מודל ה-AI']
    };
  }

  const trimmed = content.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const tokenEstimate = Math.ceil(trimmed.length / 3.8);

  // Sentences based on periods, question marks, exclamation marks, or newlines
  const sentences = trimmed.split(/[.?!;\n]+/).filter(s => s.trim().length > 0);
  const avgSentenceLength = sentences.length > 0 ? Math.round(wordCount / sentences.length) : wordCount;

  // Heuristics
  const roleDefined = /(אתה|תפקידך|פעל כ|הינך|act as|you are|role:|your role|expert in)/i.test(trimmed);
  const hasOutputConstraints = /(פורמט|במבנה|markdown|json|רשימה|סעיפים|טבלה|פלט|format|output|constraints|tone:|סגנון)/i.test(trimmed);
  const hasVariables = /(\$\([a-zA-Z0-9_\u0590-\u05fe]+\)|\{[a-zA-Z0-9_\u0590-\u05fe]+\}|\[[a-zA-Z0-9_\u0590-\u05fe]+\])/.test(trimmed);

  let baseScore = 40;
  // Sentence length penalty/bonus: ideal average sentence length is 10-25 words
  if (avgSentenceLength >= 8 && avgSentenceLength <= 25) {
    baseScore += 15;
  } else if (avgSentenceLength > 35) {
    baseScore -= 10;
  }

  if (wordCount >= 10 && wordCount <= 300) baseScore += 15;
  else if (wordCount > 300) baseScore += 5;
  else baseScore -= 10;

  if (roleDefined) baseScore += 15;
  if (hasOutputConstraints) baseScore += 15;
  if (hasVariables) baseScore += 10;

  // Check structure: line breaks / bullets
  const hasLineBreaks = trimmed.includes('\n');
  if (hasLineBreaks) baseScore += 5;

  const score = Math.max(10, Math.min(98, baseScore));
  const clarityScore = Math.max(15, Math.min(96, roleDefined && hasOutputConstraints ? score + 4 : score - 6));

  let complexityLevel = 'קריא ומדויק';
  if (wordCount < 12) complexityLevel = 'פשוט וקצר';
  else if (avgSentenceLength > 35 || wordCount > 400) complexityLevel = 'מורכב / ארוך';
  else if (!roleDefined && !hasOutputConstraints) complexityLevel = 'בינוני / כללי';

  const suggestions: string[] = [];
  if (!roleDefined) suggestions.push('הגדר תפקיד מפורש למודל (לדוגמה: "אתה מומחה תוכן...")');
  if (!hasOutputConstraints) suggestions.push('הגדר פורמט פלט מבוקש (Markdown, JSON או רשימה מסודרת)');
  if (avgSentenceLength > 30) suggestions.push('קצר את המשפטים הארוכים לפסקאות או נקודות תבליט');
  if (!hasVariables) suggestions.push('שקול לשלב משתנים דינמיים כמו $(נושא) לשימוש חוזר');

  return {
    score,
    clarityScore,
    complexityLevel,
    roleDefined,
    hasOutputConstraints,
    hasVariables,
    wordCount,
    tokenEstimate,
    avgSentenceLength,
    suggestions
  };
}

export function getReadabilityBadgeStyle(score: number): {
  bg: string;
  text: string;
  border: string;
  dot: string;
  label: string;
} {
  if (score >= 80) {
    return {
      bg: 'bg-emerald-50 dark:bg-emerald-950/40',
      text: 'text-emerald-700 dark:text-emerald-300',
      border: 'border-emerald-200 dark:border-emerald-800/40',
      dot: 'bg-emerald-500',
      label: 'קריאות גבוהה'
    };
  }
  if (score >= 55) {
    return {
      bg: 'bg-amber-50 dark:bg-amber-950/40',
      text: 'text-amber-700 dark:text-amber-300',
      border: 'border-amber-200 dark:border-amber-800/40',
      dot: 'bg-amber-500',
      label: 'קריאות בינונית'
    };
  }
  return {
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800/40',
    dot: 'bg-rose-500',
    label: 'דורש ליטוש'
  };
}
