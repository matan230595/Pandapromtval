export interface AiLauncherTarget {
  id: string;
  name: string;
  badge: string;
  iconName: string;
  color: string;
  getUrl: (promptText: string) => string;
  description: string;
}

export const AI_LAUNCHER_TARGETS: AiLauncherTarget[] = [
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    badge: '🤖',
    iconName: 'Bot',
    color: '#10a37f',
    getUrl: (prompt: string) => `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`,
    description: 'פתח שיחה חדשה ישירות ב-ChatGPT Web'
  },
  {
    id: 'claude',
    name: 'Claude',
    badge: '✨',
    iconName: 'Sparkles',
    color: '#d9775f',
    getUrl: (prompt: string) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}`,
    description: 'פתח שיחה חדשה ב-Claude (Anthropic)'
  },
  {
    id: 'perplexity',
    name: 'Perplexity AI',
    badge: '🔍',
    iconName: 'Search',
    color: '#20b2aa',
    getUrl: (prompt: string) => `https://www.perplexity.ai/search?q=${encodeURIComponent(prompt)}`,
    description: 'חיפוש ומחקר חי ב-Perplexity'
  },
  {
    id: 'google-aistudio',
    name: 'Google AI Studio',
    badge: '⚡',
    iconName: 'Zap',
    color: '#1a73e8',
    getUrl: () => 'https://aistudio.google.com/',
    description: 'פתח את סביבת הפיתוח Google AI Studio'
  }
];

export function launchInAiPlatform(targetId: string, promptText: string): void {
  const target = AI_LAUNCHER_TARGETS.find(t => t.id === targetId);
  if (!target) return;

  // Always copy prompt content to clipboard as convenience fallback
  if (navigator.clipboard) {
    navigator.clipboard.writeText(promptText).catch(() => {});
  }

  const url = target.getUrl(promptText);
  // Using target="_blank"
  window.open(url, '_blank', 'noopener,noreferrer');
}
