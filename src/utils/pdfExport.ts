import { Prompt, Folder, PlatformConfig } from '../types';

export interface PdfExportOptions {
  documentTitle: string;
  subtitle?: string;
  includeContent?: boolean;
  includeTags: boolean;
  includePlatforms: boolean;
  includeNotes: boolean;
  includeOutputs: boolean;
  theme: 'clean' | 'modern';
}

/**
 * Generates an HTML string representing the beautifully styled printable prompts document
 */
export function generatePromptsHtml(
  prompts: Prompt[],
  folders: Folder[],
  platforms: Record<string, PlatformConfig>,
  options: PdfExportOptions
): string {
  const now = new Date().toLocaleDateString('he-IL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const getFolderName = (fId?: string) => {
    if (!fId) return 'כללי';
    return folders.find(f => f.id === fId)?.name || 'כללי';
  };

  const getPlatformName = (pId: string) => {
    return platforms[pId]?.name || pId || 'General';
  };

  const escapeHtml = (str: string) => {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  };

  const includeContent = options.includeContent !== false;

  const itemsHtml = prompts.map((p, index) => {
    const platform = getPlatformName(p.platform);
    const folder = getFolderName(p.folder);
    const wordCount = (p.content || '').trim().split(/\s+/).filter(Boolean).length;
    const charCount = (p.content || '').length;
    const useCount = p.useCount || 0;

    const tagsHtml = options.includeTags && p.tags && p.tags.length > 0
      ? `<div class="tags-container">
          ${p.tags.map(t => `<span class="tag-badge">#${escapeHtml(t)}</span>`).join('')}
        </div>`
      : '';

    const contentHtml = includeContent
      ? `<div class="prompt-body-label">תוכן הפרומפט:</div>
        <div class="prompt-content">${escapeHtml(p.content || '')}</div>`
      : '';

    const outputHtml = includeContent && options.includeOutputs && p.exampleOutput
      ? `<div class="output-box">
          <div class="output-title">פלט לדוגמה (Sample Output):</div>
          <div class="output-content">${escapeHtml(p.exampleOutput)}</div>
        </div>`
      : '';

    const notesHtml = options.includeNotes && p.notes
      ? `<div class="notes-box">
          <strong>הערות:</strong> ${escapeHtml(p.notes)}
        </div>`
      : '';

    return `
      <div class="prompt-card${includeContent ? '' : ' compact-card'}">
        <div class="prompt-header">
          <div class="prompt-title-group">
            <span class="prompt-index">${index + 1}</span>
            <h2 class="prompt-title">${escapeHtml(p.title || 'פרומפט ללא כותרת')}</h2>
          </div>
          ${options.includePlatforms ? `<span class="platform-badge">${escapeHtml(platform)}</span>` : ''}
        </div>

        <div class="prompt-meta">
          <span><strong>תיקייה:</strong> ${escapeHtml(folder)}</span>
          <span>•</span>
          <span><strong>מילים:</strong> ${wordCount}</span>
          <span>•</span>
          <span><strong>תווים:</strong> ${charCount}</span>
          ${!includeContent ? `<span>•</span><span><strong>שימושים:</strong> ${useCount}</span>` : ''}
          ${p.dueDate ? `<span>•</span><span><strong>תאריך יעד:</strong> ${escapeHtml(p.dueDate)}</span>` : ''}
        </div>

        ${p.description ? `<p class="prompt-description">${escapeHtml(p.description)}</p>` : ''}
        ${tagsHtml}

        ${contentHtml}
        ${outputHtml}
        ${notesHtml}
      </div>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html lang="he" dir="rtl">
    <head>
      <meta charset="utf-8">
      <title>${escapeHtml(options.documentTitle)}</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap');
        
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }

        body {
          font-family: 'Assistant', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          margin: 0;
          padding: 24px;
          color: #1e293b;
          background: #ffffff;
          line-height: 1.5;
          font-size: 13px;
        }

        @media print {
          body {
            padding: 0;
            background: #ffffff;
          }
          .prompt-card {
            page-break-inside: avoid;
            break-inside: avoid;
          }
        }

        .doc-header {
          border-bottom: 2px solid #6366f1;
          padding-bottom: 16px;
          margin-bottom: 24px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }

        .doc-brand {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .doc-title {
          font-size: 24px;
          font-weight: 800;
          color: #0f172a;
          margin: 0 0 4px 0;
        }

        .doc-subtitle {
          font-size: 13px;
          color: #64748b;
          margin: 0;
        }

        .doc-info {
          text-align: left;
          font-size: 11px;
          color: #64748b;
        }

        .prompt-card {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 18px;
          margin-bottom: 20px;
          background: #ffffff;
          page-break-inside: avoid;
          break-inside: avoid;
        }

        .prompt-card.compact-card {
          padding: 12px 16px;
          margin-bottom: 10px;
        }

        .prompt-card.compact-card .tags-container {
          margin-bottom: 0;
        }

        .prompt-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 8px;
        }

        .prompt-title-group {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .prompt-index {
          background: #e0e7ff;
          color: #4338ca;
          font-weight: 800;
          font-size: 11px;
          width: 22px;
          height: 22px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 6px;
        }

        .prompt-title {
          font-size: 16px;
          font-weight: 800;
          color: #0f172a;
          margin: 0;
        }

        .platform-badge {
          background: #f1f5f9;
          color: #334155;
          border: 1px solid #cbd5e1;
          font-size: 10px;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 6px;
          text-transform: uppercase;
        }

        .prompt-meta {
          font-size: 11px;
          color: #64748b;
          display: flex;
          gap: 6px;
          margin-bottom: 8px;
          align-items: center;
        }

        .prompt-description {
          font-size: 12px;
          color: #475569;
          margin: 0 0 10px 0;
          font-style: italic;
        }

        .tags-container {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-bottom: 12px;
        }

        .tag-badge {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #475569;
          font-size: 10px;
          font-weight: 600;
          padding: 2px 7px;
          border-radius: 4px;
        }

        .prompt-body-label {
          font-size: 11px;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          margin-bottom: 4px;
        }

        .prompt-content {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 12px 14px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          line-height: 1.6;
          white-space: pre-wrap;
          word-break: break-word;
          color: #1e293b;
        }

        .output-box {
          margin-top: 10px;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 8px;
          padding: 10px 12px;
        }

        .output-title {
          font-size: 11px;
          font-weight: 700;
          color: #166534;
          margin-bottom: 4px;
        }

        .output-content {
          font-size: 11.5px;
          color: #14532d;
          white-space: pre-wrap;
          font-family: 'JetBrains Mono', monospace;
        }

        .notes-box {
          margin-top: 8px;
          font-size: 11px;
          color: #64748b;
          background: #fefce8;
          border: 1px solid #fef08a;
          padding: 6px 10px;
          border-radius: 6px;
        }

        .doc-footer {
          margin-top: 30px;
          border-top: 1px solid #e2e8f0;
          padding-top: 12px;
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          color: #94a3b8;
        }
      </style>
    </head>
    <body>
      <div class="doc-header">
        <div>
          <div class="doc-brand">
            <h1 class="doc-title">${escapeHtml(options.documentTitle)}</h1>
          </div>
          ${options.subtitle ? `<p class="doc-subtitle">${escapeHtml(options.subtitle)}</p>` : ''}
        </div>
        <div class="doc-info">
          <div>נוצר ב: ${now}</div>
          <div>סה״כ פרומפטים: <strong>${prompts.length}</strong></div>
          <div>פורמט: <strong>${includeContent ? 'תוכן מלא' : 'כותרות ומטא-דאטה בלבד'}</strong></div>
        </div>
      </div>

      <div class="prompts-list">
        ${itemsHtml}
      </div>

      <div class="doc-footer">
        <span>הופק באמצעות PermitFlow / PandaPrompt Vault</span>
        <span>מסמך דיגיטלי מעוצב</span>
      </div>
    </body>
    </html>
  `;
}

/**
 * Direct print using native browser window.print()
 */
export function printPromptsDocument(
  prompts: Prompt[],
  folders: Folder[],
  platforms: Record<string, PlatformConfig>,
  options: PdfExportOptions
) {
  const htmlContent = generatePromptsHtml(prompts, folders, platforms, options);
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('לא ניתן היה לפתוח חלון הדפסה. אנא ודא שחוסם החלונות הקופצים אינו פעיל.');
  }

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();

  // Wait for fonts and styling to load, then trigger print
  printWindow.onload = () => {
    setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 400);
  };
}

/**
 * Direct PDF file generation using html2pdf.js
 */
export async function downloadPromptsPdf(
  prompts: Prompt[],
  folders: Folder[],
  platforms: Record<string, PlatformConfig>,
  options: PdfExportOptions
): Promise<void> {
  const htmlContent = generatePromptsHtml(prompts, folders, platforms, options);

  // Dynamic import of html2pdf.js
  const html2pdfModule = await import('html2pdf.js');
  const html2pdf = (html2pdfModule.default || html2pdfModule) as any;

  // Create temporary offscreen container
  const container = document.createElement('div');
  container.id = 'pdf-export-container';
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '800px';
  container.innerHTML = htmlContent;
  document.body.appendChild(container);

  const cleanFilename = options.documentTitle
    .replace(/[^\w\u0590-\u05FF\- ]/gi, '')
    .trim()
    .replace(/\s+/g, '_') || 'prompts_export';

  const opt = {
    margin: [10, 10, 10, 10],
    filename: `${cleanFilename}.pdf`,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, logging: false },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  try {
    await html2pdf().set(opt).from(container).save();
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}
