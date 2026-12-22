export interface DetectedSecret {
  id: string;
  type: 'apiKey' | 'password' | 'email' | 'phone' | 'privateKey';
  label: string;
  matchedText: string;
  start: number;
  end: number;
  suggestedVariable: string;
}

export function scanForSecrets(content: string): DetectedSecret[] {
  if (!content) return [];
  const findings: DetectedSecret[] = [];

  // 1. OpenAI API Keys (sk-...)
  const openaiRegex = /\b(sk-[a-zA-Z0-9_-]{20,})\b/g;
  let match: RegExpExecArray | null;
  while ((match = openaiRegex.exec(content)) !== null) {
    findings.push({
      id: `sec_openai_${match.index}`,
      type: 'apiKey',
      label: 'מפתח API של OpenAI (sk-...)',
      matchedText: match[1],
      start: match.index,
      end: match.index + match[1].length,
      suggestedVariable: '$(OPENAI_API_KEY)'
    });
  }

  // 2. Google Gemini / Cloud API Key (AIza...)
  const googleRegex = /\b(AIza[0-9A-Za-z-_]{35})\b/g;
  while ((match = googleRegex.exec(content)) !== null) {
    findings.push({
      id: `sec_google_${match.index}`,
      type: 'apiKey',
      label: 'מפתח Google API (AIza...)',
      matchedText: match[1],
      start: match.index,
      end: match.index + match[1].length,
      suggestedVariable: '$(GEMINI_API_KEY)'
    });
  }

  // 3. GitHub Personal Access Tokens (ghp_... or gho_...)
  const githubRegex = /\b(gh[pousr]_[a-zA-Z0-9]{36,})\b/g;
  while ((match = githubRegex.exec(content)) !== null) {
    findings.push({
      id: `sec_github_${match.index}`,
      type: 'apiKey',
      label: 'טוקן GitHub (ghp_...)',
      matchedText: match[1],
      start: match.index,
      end: match.index + match[1].length,
      suggestedVariable: '$(GITHUB_TOKEN)'
    });
  }

  // 4. Generic Bearer Tokens
  const bearerRegex = /\bBearer\s+([a-zA-Z0-9_.\-]{25,})\b/gi;
  while ((match = bearerRegex.exec(content)) !== null) {
    findings.push({
      id: `sec_bearer_${match.index}`,
      type: 'apiKey',
      label: 'טוקן Bearer חשאי',
      matchedText: match[1],
      start: match.index + (match[0].length - match[1].length),
      end: match.index + match[0].length,
      suggestedVariable: '$(AUTH_TOKEN)'
    });
  }

  // 5. Hardcoded Passwords
  const pwdRegex = /(?:password|secret|pwd|pass)\s*[:=]\s*['"]?([^\s'"]{6,})['"]?/gi;
  while ((match = pwdRegex.exec(content)) !== null) {
    // Avoid false positives on common placeholders
    const val = match[1];
    if (!val.startsWith('$') && !val.startsWith('{') && !val.startsWith('<')) {
      findings.push({
        id: `sec_pwd_${match.index}`,
        type: 'password',
        label: 'סיסמה מוגדרת בקוד',
        matchedText: val,
        start: match.index,
        end: match.index + match[0].length,
        suggestedVariable: '$(PASSWORD)'
      });
    }
  }

  // 6. Israeli & International Phone Numbers
  const phoneRegex = /(?:\+?972|0)(?:[23489]|5[0-9]|7[2-9])-?\d{3}-?\d{4}\b/g;
  while ((match = phoneRegex.exec(content)) !== null) {
    findings.push({
      id: `sec_phone_${match.index}`,
      type: 'phone',
      label: 'מספר טלפון מזוהה',
      matchedText: match[0],
      start: match.index,
      end: match.index + match[0].length,
      suggestedVariable: '$(PHONE_NUMBER)'
    });
  }

  // 7. Email addresses
  const emailRegex = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;
  while ((match = emailRegex.exec(content)) !== null) {
    findings.push({
      id: `sec_email_${match.index}`,
      type: 'email',
      label: 'כתובת אימייל פרטית',
      matchedText: match[0],
      start: match.index,
      end: match.index + match[0].length,
      suggestedVariable: '$(EMAIL_ADDRESS)'
    });
  }

  return findings;
}

export function redactSecrets(content: string, secrets: DetectedSecret[]): string {
  if (!content || secrets.length === 0) return content;
  let result = content;
  // Replace from end to start to avoid shifting indices
  const sorted = [...secrets].sort((a, b) => b.start - a.start);
  for (const s of sorted) {
    result = result.substring(0, s.start) + s.suggestedVariable + result.substring(s.end);
  }
  return result;
}
