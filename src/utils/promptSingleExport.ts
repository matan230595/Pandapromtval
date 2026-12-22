import { Prompt, Folder, Category } from '../types';

export interface LiveTokenMetrics {
  charCount: number;
  nonWhitespaceChars: number;
  wordCount: number;
  lineCount: number;
  estimatedTokens: number;
}

/**
 * Estimates token, character, word, and line counts with a multilingual heuristic
 * (non-ASCII / Hebrew characters tokenize more densely than ASCII Latin characters).
 */
export function estimatePromptTokenMetrics(content: string): LiveTokenMetrics {
  const text = content || '';
  const charCount = text.length;
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      charCount,
      nonWhitespaceChars: 0,
      wordCount: 0,
      lineCount: text ? text.split('\n').length : 0,
      estimatedTokens: 0,
    };
  }

  const nonWhitespaceChars = text.replace(/\s/g, '').length;
  const wordCount = (trimmed.match(/\S+/g) || []).length;
  const lineCount = text.split('\n').length;

  let nonAsciiCount = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 127) nonAsciiCount++;
  }
  const asciiCount = charCount - nonAsciiCount;
  const estimatedTokens = Math.max(1, Math.ceil(asciiCount / 4 + nonAsciiCount * 0.55));

  return {
    charCount,
    nonWhitespaceChars,
    wordCount,
    lineCount,
    estimatedTokens,
  };
}

function buildSafeFilename(title: string, ext: 'json' | 'md'): string {
  const base = (title || 'prompt')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 64) || 'prompt';
  return `${base}.${ext}`;
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resolveCategoryNames(prompt: Prompt, categories: Category[]): string[] {
  return (prompt.categories || []).map((cId) => {
    const found = categories.find((c) => c.id === cId || c.name === cId);
    return found ? found.name : cId;
  });
}

function resolveFolderName(prompt: Prompt, folders: Folder[]): string {
  if (!prompt.folder) return 'כללי';
  return folders.find((f) => f.id === prompt.folder)?.name || prompt.folder;
}

export function exportPromptToJson(
  prompt: Prompt,
  folders: Folder[] = [],
  categories: Category[] = []
): string {
  const metrics = estimatePromptTokenMetrics(prompt.content);
  const payload = {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    id: prompt.id,
    title: prompt.title,
    description: prompt.description || '',
    content: prompt.content,
    platform: prompt.platform || 'General',
    type: prompt.type || 'text',
    language: prompt.language || 'he',
    status: prompt.status || 'draft',
    folder: resolveFolderName(prompt, folders),
    folderId: prompt.folder || '',
    categories: resolveCategoryNames(prompt, categories),
    tags: prompt.tags || [],
    variables: prompt.variables || [],
    favorite: Boolean(prompt.favorite),
    useCount: prompt.useCount || 0,
    notes: prompt.notes || '',
    exampleOutput: prompt.exampleOutput || '',
    metrics,
    createdAt: prompt.createdAt,
    updatedAt: prompt.updatedAt,
    history: prompt.history || [],
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const filename = buildSafeFilename(prompt.title, 'json');
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  triggerFileDownload(blob, filename);
  return filename;
}

function escapeYamlString(val: string): string {
  return `"${(val || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`;
}

export function exportPromptToMarkdown(
  prompt: Prompt,
  folders: Folder[] = [],
  categories: Category[] = []
): string {
  const folderName = resolveFolderName(prompt, folders);
  const categoryNames = resolveCategoryNames(prompt, categories);
  const metrics = estimatePromptTokenMetrics(prompt.content);

  const lines: string[] = [
    '---',
    `title: ${escapeYamlString(prompt.title)}`,
    `platform: ${escapeYamlString(prompt.platform || 'General')}`,
    `type: ${escapeYamlString(prompt.type || 'text')}`,
    `folder: ${escapeYamlString(folderName)}`,
    `status: ${escapeYamlString(prompt.status || 'draft')}`,
    ...(categoryNames.length > 0
      ? [`categories: [${categoryNames.map(escapeYamlString).join(', ')}]`]
      : []),
    ...(prompt.tags && prompt.tags.length > 0
      ? [`tags: [${prompt.tags.map(escapeYamlString).join(', ')}]`]
      : []),
    `estimated_tokens: ${metrics.estimatedTokens}`,
    `characters: ${metrics.charCount}`,
    `created_at: ${escapeYamlString(prompt.createdAt || '')}`,
    `updated_at: ${escapeYamlString(prompt.updatedAt || '')}`,
    '---',
    '',
    `# ${prompt.title}`,
    '',
  ];

  if (prompt.description?.trim()) {
    lines.push(`> ${prompt.description.trim()}`, '');
  }

  lines.push('## Prompt', '');
  if (prompt.type === 'code') {
    const lang = (prompt.codeLanguage || '').toLowerCase();
    lines.push(`\`\`\`${lang}`, prompt.content || '', '```', '');
  } else {
    lines.push(prompt.content || '', '');
  }

  if (prompt.variables && prompt.variables.length > 0) {
    lines.push('## Variables', '');
    prompt.variables.forEach((v) => lines.push(`- \`${v}\``));
    lines.push('');
  }

  if (prompt.exampleOutput?.trim()) {
    lines.push('## Sample Output', '', prompt.exampleOutput.trim(), '');
  }

  if (prompt.notes?.trim()) {
    lines.push('## Notes', '', prompt.notes.trim(), '');
  }

  const mdContent = lines.join('\n');
  const filename = buildSafeFilename(prompt.title, 'md');
  const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
  triggerFileDownload(blob, filename);
  return filename;
}
