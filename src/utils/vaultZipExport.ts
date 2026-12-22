import JSZip from 'jszip';
import { Prompt, Folder, Category, AutomationRule } from '../types';
import { ShortcutBinding } from './customShortcuts';
import { ReminderSoundType } from './notificationSound';

export interface VaultUserSettingsBackup {
  appLanguage: 'he' | 'en';
  themeMode: 'light' | 'dark' | 'system' | 'scheduled';
  colorTheme: string;
  dailyGoal?: number;
  isSmartGrouping?: boolean;
  powerSaveMode?: boolean;
  reminderSound?: ReminderSoundType;
  customShortcuts?: Record<string, ShortcutBinding>;
  automationRules?: AutomationRule[];
  tagColors?: Record<string, string>;
}

export interface FullVaultBackupPayload {
  version: 3;
  app: 'PandaPrompt';
  exportedAt: string;
  user: {
    name: string;
    email?: string | null;
    uid?: string | null;
  };
  stats: {
    totalPrompts: number;
    totalFolders: number;
    totalCategories: number;
    totalTags: number;
  };
  prompts: Prompt[];
  folders: Folder[];
  categories: Category[];
  tags: string[];
  settings: VaultUserSettingsBackup;
}

export interface EncryptedArchiveManifest {
  format: 'pandaprompt-encrypted-zip-v1';
  cipher: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  createdAt: string;
  counts: {
    prompts: number;
    folders: number;
    categories: number;
    settingsKeys: number;
  };
}

const PBKDF2_ITERATIONS = 210_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
  usages: KeyUsage[]
): Promise<CryptoKey> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('הדפדפן אינו תומך בהצפנת Web Crypto API (נדרש חיבור HTTPS מאובטח).');
  }
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

function sanitizeArchiveName(value: string, fallback: string): string {
  const cleaned = String(value || fallback)
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, 90);
}

function buildInnerVaultZip(payload: FullVaultBackupPayload): JSZip {
  const zip = new JSZip();

  const folderMap = new Map<string, string>();
  payload.folders.forEach((f) => folderMap.set(f.id, f.name));
  folderMap.set('all', 'כללי');
  folderMap.set('work', 'עבודה מקצועית');
  folderMap.set('writing', 'כתיבה ותוכן');
  folderMap.set('personal', 'אישי ופנאי');
  folderMap.set('archive', 'ארכיון');

  // 1. Canonical full JSON backup (used for lossless 1-click restore)
  zip.file('vault-backup.json', JSON.stringify(payload, null, 2));

  // 2. Standalone folders & settings files for portability
  zip.folder('settings')?.file('preferences.json', JSON.stringify(payload.settings, null, 2));
  zip.folder('settings')?.file('categories.json', JSON.stringify(payload.categories, null, 2));
  zip.folder('folders')?.file('folders.json', JSON.stringify(payload.folders, null, 2));

  // 3. Human-readable Markdown export organized by folder
  const usedPaths = new Map<string, number>();
  payload.prompts.forEach((p) => {
    const rawFolderName = folderMap.get(p.folder) || (p.folder ? p.folder : 'כללי');
    const safeFolderName = sanitizeArchiveName(rawFolderName, 'כללי');
    const baseTitle = sanitizeArchiveName(p.title || 'untitled_prompt', 'untitled_prompt');
    const key = `${safeFolderName}/${baseTitle}`;
    const dupCount = usedPaths.get(key) || 0;
    usedPaths.set(key, dupCount + 1);
    const fileName = dupCount === 0 ? `${baseTitle}.md` : `${baseTitle}_${dupCount + 1}.md`;

    const frontmatter = `---
id: "${p.id}"
title: "${(p.title || '').replace(/"/g, '\\"')}"
platform: "${p.platform || 'General'}"
folder: "${rawFolderName}"
tags: [${(p.tags || []).map((t) => `"${String(t).replace(/"/g, '\\"')}"`).join(', ')}]
useCount: ${p.useCount || 0}
favorite: ${Boolean(p.favorite)}
createdAt: "${p.createdAt || new Date().toISOString()}"
updatedAt: "${p.updatedAt || new Date().toISOString()}"
${p.categories && p.categories.length > 0 ? `categories: [${p.categories.map((c) => `"${String(c).replace(/"/g, '\\"')}"`).join(', ')}]\n` : ''}---

# ${p.title}

${p.content}
${p.exampleOutput ? `\n## תוצאה לדוגמה (Example Output)\n\n\`\`\`\n${p.exampleOutput}\n\`\`\`\n` : ''}${p.notes ? `\n## הערות אישיות (Notes)\n\n${p.notes}\n` : ''}`;

    zip.folder('prompts')?.folder(safeFolderName)?.file(fileName, frontmatter);
  });

  // 4. Inner README
  const readmeContent = `# PandaPrompt Full Vault Backup
תאריך ייצוא: ${new Date(payload.exportedAt).toLocaleString('he-IL')}
משתמש: ${payload.user.name}
פרומפטים: ${payload.prompts.length}
תיקיות: ${payload.folders.length}
קטגוריות: ${payload.categories.length}
תגיות: ${payload.tags.length}

## תכולת הגיבוי
- vault-backup.json: גיבוי מלא לשחזור מדויק של כל הפרומפטים, התיקיות, הקטגוריות וההגדרות.
- prompts/: כל הפרומפטים כקבצי Markdown (.md) מסודרים לפי תיקיות.
- folders/folders.json: מבנה התיקיות כולל צבעים מותאמים.
- settings/preferences.json: העדפות ממשק, קיצורי מקלדת, כללי אוטומציה וצבעי תגיות.
`;
  zip.file('README.md', readmeContent);

  return zip;
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Legacy plain Markdown ZIP export (kept for compatibility).
 */
export async function exportVaultAsZip(
  prompts: Prompt[],
  folders: Folder[],
  userName: string = 'User'
): Promise<void> {
  const zip = new JSZip();

  const folderMap = new Map<string, string>();
  folders.forEach((f) => folderMap.set(f.id, f.name));
  folderMap.set('all', 'כללי');
  folderMap.set('work', 'עבודה מקצועית');
  folderMap.set('writing', 'כתיבה ותוכן');
  folderMap.set('personal', 'אישי ופנאי');
  folderMap.set('archive', 'ארכיון');

  const readmeContent = `# PandaPrompt Vault Backup
ייצוא מלא של ספרית הפרומפטים
נוצר בתאריך: ${new Date().toLocaleDateString('he-IL')} בשעה ${new Date().toLocaleTimeString('he-IL')}
משתמש: ${userName}
סה"כ פרומפטים: ${prompts.length}
`;
  zip.file('README.md', readmeContent);

  prompts.forEach((p) => {
    const rawFolderName = folderMap.get(p.folder) || (p.folder ? p.folder : 'כללי');
    const safeFolderName = sanitizeArchiveName(rawFolderName, 'כללי');
    const safeTitle = sanitizeArchiveName(p.title || 'untitled_prompt', 'untitled_prompt');

    const frontmatter = `---
id: "${p.id}"
title: "${(p.title || '').replace(/"/g, '\\"')}"
platform: "${p.platform || 'General'}"
folder: "${rawFolderName}"
tags: [${(p.tags || []).map((t) => `"${t}"`).join(', ')}]
useCount: ${p.useCount || 0}
favorite: ${Boolean(p.favorite)}
createdAt: "${p.createdAt || new Date().toISOString()}"
updatedAt: "${p.updatedAt || new Date().toISOString()}"
${p.categories && p.categories.length > 0 ? `categories: [${p.categories.map((c) => `"${c}"`).join(', ')}]\n` : ''}---

# ${p.title}

${p.content}

${p.exampleOutput ? `\n## תוצאה לדוגמה (Example Output)\n\n\`\`\`\n${p.exampleOutput}\n\`\`\`\n` : ''}
${p.notes ? `\n## הערות אישיות (Notes)\n\n${p.notes}\n` : ''}
`;

    zip.folder(safeFolderName)?.file(`${safeTitle}.md`, frontmatter);
  });

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const dateStr = new Date().toISOString().split('T')[0];
  triggerBlobDownload(blob, `PandaPrompt_Vault_Backup_${dateStr}.zip`);
}

/**
 * Exports ALL user data (prompts, folders, categories, tags, and settings)
 * into an AES-256-GCM encrypted ZIP archive protected by a user passphrase.
 */
export async function exportEncryptedVaultZip(
  payload: FullVaultBackupPayload,
  passphrase: string
): Promise<{ fileName: string; sizeBytes: number; blob: Blob }> {
  const trimmedPass = passphrase.trim();
  if (trimmedPass.length < 8) {
    throw new Error('יש להזין סיסמת הצפנה באורך 8 תווים לפחות.');
  }

  // 1. Build compressed inner ZIP with all prompts, folders, and settings
  const innerZip = buildInnerVaultZip(payload);
  const innerZipBytes = await innerZip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  // 2. Derive AES-256-GCM key via PBKDF2-SHA256 with random salt & IV
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKey(trimmedPass, salt, PBKDF2_ITERATIONS, ['encrypt']);

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    aesKey,
    innerZipBytes as BufferSource
  );
  const encryptedBytes = new Uint8Array(encryptedBuffer);

  // 3. Build outer downloadable ZIP containing encrypted payload + public manifest
  const manifest: EncryptedArchiveManifest = {
    format: 'pandaprompt-encrypted-zip-v1',
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    createdAt: payload.exportedAt,
    counts: {
      prompts: payload.prompts.length,
      folders: payload.folders.length,
      categories: payload.categories.length,
      settingsKeys: Object.keys(payload.settings || {}).length,
    },
  };

  const outerReadme = `PandaPrompt Encrypted Full Backup (AES-256-GCM)
=================================================
נוצר בתאריך: ${new Date(payload.exportedAt).toLocaleString('he-IL')}
פרומפטים: ${payload.prompts.length} | תיקיות: ${payload.folders.length} | קטגוריות: ${payload.categories.length}

קובץ זה מכיל גיבוי מלא ומוצפן של כל נתוני המשתמש שלך (פרומפטים, תיקיות, קטגוריות והגדרות)
בתוך vault.enc באמצעות הצפנת AES-256-GCM ונגזרת מפתח PBKDF2-SHA256 (${PBKDF2_ITERATIONS.toLocaleString()} איטרציות).

כיצד לשחזר:
1. פתח את האפליקציה -> הגדרות -> גיבוי נתונים.
2. לחץ על "שחזור מקובץ ZIP מוצפן" ובחר קובץ זה.
3. הזן את סיסמת ההצפנה שבחרת בעת הייצוא.

שים לב: הסיסמה אינה נשמרת בשרת או בקובץ זה. שמור אותה במקום בטוח.
`;

  const outerZip = new JSZip();
  outerZip.file('manifest.json', JSON.stringify(manifest, null, 2));
  outerZip.file('vault.enc', encryptedBytes);
  outerZip.file('README.txt', outerReadme);

  const blob = await outerZip.generateAsync({
    type: 'blob',
    compression: 'STORE',
  });

  const dateStr = new Date().toISOString().split('T')[0];
  const fileName = `PandaPrompt_Encrypted_Backup_${dateStr}.zip`;
  triggerBlobDownload(blob, fileName);

  return { fileName, sizeBytes: blob.size, blob };
}

/**
 * Decrypts and parses a PandaPrompt Encrypted Backup ZIP archive using the user's passphrase.
 */
export async function decryptEncryptedVaultZip(
  file: File,
  passphrase: string
): Promise<FullVaultBackupPayload> {
  const trimmedPass = passphrase.trim();
  if (!trimmedPass) {
    throw new Error('יש להזין את סיסמת הפענוח.');
  }

  let outerZip: JSZip;
  try {
    outerZip = await JSZip.loadAsync(file);
  } catch {
    throw new Error('הקובץ שנבחר אינו ארכיון ZIP תקין.');
  }

  const manifestFile = outerZip.file('manifest.json');
  const encryptedFile = outerZip.file('vault.enc');

  if (!manifestFile || !encryptedFile) {
    throw new Error('ארכיון ה-ZIP אינו גיבוי מוצפן תקין של PandaPrompt.');
  }

  const manifestText = await manifestFile.async('string');
  const manifest = JSON.parse(manifestText) as EncryptedArchiveManifest;

  if (manifest.format !== 'pandaprompt-encrypted-zip-v1' || !manifest.saltBase64 || !manifest.ivBase64) {
    throw new Error('פורמט הגיבוי המוצפן אינו נתמך.');
  }

  const salt = base64ToBytes(manifest.saltBase64);
  const iv = base64ToBytes(manifest.ivBase64);
  const iterations = Number(manifest.iterations) || PBKDF2_ITERATIONS;
  const encryptedBytes = await encryptedFile.async('uint8array');

  const aesKey = await deriveAesKey(trimmedPass, salt, iterations, ['decrypt']);

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      encryptedBytes as BufferSource
    );
  } catch {
    throw new Error('סיסמת הפענוח שגויה או שהקובץ פגום.');
  }

  const innerZip = await JSZip.loadAsync(decryptedBuffer);
  const backupJsonFile = innerZip.file('vault-backup.json');
  if (!backupJsonFile) {
    throw new Error('קובץ הגיבוי הפנימי (vault-backup.json) חסר בארכיון.');
  }

  const backupJson = await backupJsonFile.async('string');
  const parsed = JSON.parse(backupJson) as FullVaultBackupPayload;

  if (!parsed || !Array.isArray(parsed.prompts)) {
    throw new Error('מבנה הנתונים בקובץ הגיבוי אינו תקין.');
  }

  return parsed;
}
