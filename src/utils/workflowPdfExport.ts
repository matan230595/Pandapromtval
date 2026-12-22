import {
  SavedWorkflowChain,
  WorkflowRunRecord,
  WorkflowStepRunResult,
  ChainModelId,
  ChainThinkingLevel,
} from '../types';

const MODEL_LABELS: Record<ChainModelId, string> = {
  'gemini-helium': 'Gemini Flash',
  'gemini-4-hydrogen': 'Gemini Pro',
  'gemini-3.5-flash-lite': 'Gemini Flash Lite',
};

const THINKING_LABELS: Record<ChainThinkingLevel, string> = {
  auto: 'אוטומטי',
  minimal: 'מינימלי',
  low: 'נמוך',
  medium: 'בינוני',
  high: 'גבוה',
};

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function highlightVariablesEscaped(rawText: string): string {
  const escaped = escapeHtml(rawText);
  return escaped.replace(
    /\{\{\s*([a-zA-Z0-9_\u0590-\u05FF]+)\s*\}\}/g,
    '<span style="display:inline-block;background:#e0e7ff;color:#3730a3;padding:1px 6px;border-radius:5px;font-family:monospace;font-size:11px;font-weight:700;direction:ltr;">{{$1}}</span>'
  );
}

function buildSafeFilename(rawName: string, fallback: string): string {
  const cleaned = String(rawName || '')
    .replace(/[^\w\u0590-\u05FF\- ]/gi, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 72);
  return `${cleaned || fallback}.pdf`;
}

async function renderHtmlToPdf(html: string, filename: string): Promise<void> {
  const html2pdfModule = await import('html2pdf.js');
  const html2pdf = (html2pdfModule.default || html2pdfModule) as any;

  const container = document.createElement('div');
  container.id = 'workflow-pdf-export-container';
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.background = '#ffffff';
  container.innerHTML = html;
  document.body.appendChild(container);

  const opt = {
    margin: [10, 10, 12, 10],
    filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
  };

  try {
    await html2pdf().set(opt).from(container).save();
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}

export interface ExportActiveChainPdfParams {
  chain: SavedWorkflowChain;
  initialInput: string;
  customVarValues: Record<string, string>;
  stepResults: Record<string, WorkflowStepRunResult>;
}

export async function downloadWorkflowChainPdf({
  chain,
  initialInput,
  customVarValues,
  stepResults,
}: ExportActiveChainPdfParams): Promise<void> {
  const nowStr = new Date().toLocaleString('he-IL', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const completedCount = chain.steps.filter(
    (s) => stepResults[s.id]?.status === 'completed'
  ).length;
  const totalLatencyMs = chain.steps.reduce(
    (sum, s) => sum + (stepResults[s.id]?.latencyMs || 0),
    0
  );
  const totalTokens = chain.steps.reduce(
    (sum, s) => sum + (stepResults[s.id]?.estimatedTokens || 0),
    0
  );

  const customVarEntries = Object.entries(customVarValues).filter(
    ([, val]) => String(val || '').trim().length > 0
  );

  const pipelineSummaryHtml = chain.steps
    .map(
      (step, idx) => `
        <span style="display:inline-flex;align-items:center;gap:6px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:4px 10px;font-size:11px;font-weight:700;color:#1e293b;">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:5px;background:#4f46e5;color:#ffffff;font-size:10px;font-weight:800;">${String(idx + 1).padStart(2, '0')}</span>
          <span>${escapeHtml(step.title)}</span>
        </span>
        ${
          idx < chain.steps.length - 1
            ? '<span style="color:#94a3b8;font-weight:700;font-size:12px;">←</span>'
            : ''
        }
      `
    )
    .join('');

  const customVarsHtml =
    customVarEntries.length > 0
      ? `
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;">
          <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:6px;">משתנים מותאמים שהוזנו</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${customVarEntries
              .map(
                ([key, val]) => `
                  <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:6px 10px;font-size:11px;">
                    <span style="font-family:monospace;font-weight:700;color:#4338ca;direction:ltr;">{{${escapeHtml(key)}}}</span>
                    <span style="color:#64748b;margin:0 4px;">:</span>
                    <span style="color:#0f172a;font-weight:600;">${escapeHtml(val)}</span>
                  </div>
                `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

  const stepsHtml = chain.steps
    .map((step, idx) => {
      const res = stepResults[step.id];
      const modelLabel = MODEL_LABELS[step.model] || escapeHtml(step.model);
      const thinkingLabel =
        THINKING_LABELS[step.thinkingLevel || 'auto'] || 'אוטומטי';

      let statusBadge =
        '<span style="background:#f1f5f9;color:#475569;padding:3px 9px;border-radius:6px;font-size:10px;font-weight:700;">תבנית מוכנה</span>';
      if (res?.status === 'completed') {
        statusBadge = `<span style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;padding:3px 9px;border-radius:6px;font-size:10px;font-weight:700;">הושלם · ${(res.latencyMs / 1000).toFixed(2)}s · ~${res.estimatedTokens} טוקנים</span>`;
      } else if (res?.status === 'error') {
        statusBadge =
          '<span style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;padding:3px 9px;border-radius:6px;font-size:10px;font-weight:700;">שגיאת הרצה</span>';
      }

      const systemInstructionHtml = step.systemInstruction?.trim()
        ? `
          <div style="margin-top:10px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;padding:8px 11px;">
            <div style="font-size:10px;font-weight:800;color:#4338ca;margin-bottom:3px;">הוראת מערכת (System Instruction)</div>
            <div style="font-size:12px;color:#1e1b4b;line-height:1.55;white-space:pre-wrap;">${escapeHtml(step.systemInstruction)}</div>
          </div>
        `
        : '';

      const outputHtml =
        res && (res.output || res.error)
          ? `
            <div style="margin-top:12px;">
              <div style="font-size:11px;font-weight:800;color:${res.error ? '#b91c1c' : '#047857'};margin-bottom:5px;">
                ${res.error ? 'שגיאה בפלט השלב' : 'פלט השלב (AI Output)'}
              </div>
              <div style="background:${res.error ? '#fef2f2' : '#f0fdf4'};border:1px solid ${res.error ? '#fecaca' : '#bbf7d0'};border-radius:10px;padding:11px 13px;font-size:12px;line-height:1.65;color:${res.error ? '#991b1b' : '#0f172a'};white-space:pre-wrap;word-break:break-word;">
                ${escapeHtml(res.error || res.output)}
              </div>
            </div>
          `
          : '';

      return `
        <section style="page-break-inside:avoid;break-inside:avoid;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;padding:16px 18px;margin-bottom:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid #f1f5f9;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:#4f46e5;color:#ffffff;font-size:12px;font-weight:800;">${String(idx + 1).padStart(2, '0')}</span>
              <div>
                <div style="font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(step.title)}</div>
                <div style="font-size:11px;color:#64748b;margin-top:2px;">מודל: ${escapeHtml(modelLabel)} · רמת חשיבה: ${escapeHtml(thinkingLabel)}</div>
              </div>
            </div>
            <div>${statusBadge}</div>
          </div>

          ${systemInstructionHtml}

          <div style="margin-top:12px;">
            <div style="font-size:11px;font-weight:800;color:#475569;margin-bottom:5px;">תבנית הפרומפט (Prompt Template)</div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:11px 13px;font-size:12px;line-height:1.65;color:#1e293b;white-space:pre-wrap;word-break:break-word;">${highlightVariablesEscaped(step.promptTemplate)}</div>
          </div>

          ${outputHtml}
        </section>
      `;
    })
    .join('');

  const html = `
    <div dir="rtl" style="font-family:'Heebo','Rubik','Assistant','Segoe UI',Arial,sans-serif;color:#0f172a;background:#ffffff;padding:8px 6px;box-sizing:border-box;">
      <!-- Header Banner -->
      <div style="background:linear-gradient(135deg,#1e1b4b 0%,#312e81 55%,#4f46e5 100%);color:#ffffff;border-radius:16px;padding:22px 24px;margin-bottom:18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
          <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;background:rgba(255,255,255,0.16);padding:4px 10px;border-radius:7px;">PROMPTVAULT · CHAIN STUDIO</span>
          <span style="font-size:11px;color:#e0e7ff;">הופק בתאריך ${escapeHtml(nowStr)}</span>
        </div>
        <h1 style="margin:0 0 6px 0;font-size:21px;font-weight:900;line-height:1.3;">${escapeHtml(chain.name)}</h1>
        ${
          chain.description
            ? `<p style="margin:0 0 14px 0;font-size:12.5px;color:#e0e7ff;line-height:1.5;">${escapeHtml(chain.description)}</p>`
            : ''
        }
        <div style="display:flex;flex-wrap:wrap;gap:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.18);font-size:11.5px;font-weight:700;">
          <span>שלבים בשרשרת: ${chain.steps.length}</span>
          <span>·</span>
          <span>שלבים עם פלט: ${completedCount}/${chain.steps.length}</span>
          ${
            totalLatencyMs > 0
              ? `<span>·</span><span>זמן ריצה כולל: ${(totalLatencyMs / 1000).toFixed(2)}s</span>`
              : ''
          }
          ${
            totalTokens > 0
              ? `<span>·</span><span>הערכת טוקנים: ~${totalTokens}</span>`
              : ''
          }
        </div>
      </div>

      <!-- Flow Map Summary -->
      <div style="page-break-inside:avoid;break-inside:avoid;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin-bottom:16px;">
        <div style="font-size:11px;font-weight:800;color:#475569;margin-bottom:8px;">מפת זרימת השרשרת</div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
          ${pipelineSummaryHtml}
        </div>
      </div>

      <!-- Initial Input -->
      <div style="page-break-inside:avoid;break-inside:avoid;background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;padding:14px 16px;margin-bottom:18px;">
        <div style="font-size:11.5px;font-weight:800;color:#3730a3;margin-bottom:6px;">קלט ראשוני לשרשרת ({{input}})</div>
        <div style="font-size:12.5px;line-height:1.6;color:#0f172a;white-space:pre-wrap;word-break:break-word;">
          ${
            initialInput.trim()
              ? escapeHtml(initialInput)
              : '<span style="color:#64748b;font-style:italic;">לא הוזן קלט ראשוני בעת הייצוא</span>'
          }
        </div>
        ${customVarsHtml}
      </div>

      <!-- Steps -->
      ${stepsHtml}

      <!-- Footer -->
      <div style="margin-top:18px;padding-top:10px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:#64748b;">
        <span>יוצא מתוך PromptVault AI Chain Studio</span>
        <span>${escapeHtml(chain.name)} · ${escapeHtml(nowStr)}</span>
      </div>
    </div>
  `;

  await renderHtmlToPdf(html, buildSafeFilename(`chain_${chain.name}`, 'prompt_chain'));
}

export async function downloadWorkflowRunPdf(run: WorkflowRunRecord): Promise<void> {
  const runDateStr = new Date(run.startedAt).toLocaleString('he-IL', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const statusText =
    run.status === 'completed'
      ? 'הושלם בהצלחה'
      : run.status === 'failed'
        ? 'נכשל'
        : 'נעצר';

  const totalTokens = run.stepResults.reduce(
    (sum, r) => sum + (r.estimatedTokens || 0),
    0
  );

  const stepsHtml = run.stepResults
    .map(
      (sr, idx) => `
      <section style="page-break-inside:avoid;break-inside:avoid;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;padding:15px 17px;margin-bottom:14px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:9px;border-bottom:1px solid #f1f5f9;">
          <div style="display:flex;align-items:center;gap:9px;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:7px;background:#4f46e5;color:#ffffff;font-size:11px;font-weight:800;">${String(idx + 1).padStart(2, '0')}</span>
            <div style="font-size:13.5px;font-weight:800;color:#0f172a;">${escapeHtml(sr.stepTitle)}</div>
          </div>
          <div style="font-size:11px;color:#475569;font-weight:700;">
            ${escapeHtml(sr.model)} · ${(sr.latencyMs / 1000).toFixed(2)}s · ~${sr.estimatedTokens} טוקנים
          </div>
        </div>

        ${
          sr.resolvedPrompt
            ? `
          <div style="margin-top:10px;">
            <div style="font-size:10.5px;font-weight:800;color:#64748b;margin-bottom:4px;">פרומפט שנשלח למודל</div>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:9px;padding:10px 12px;font-size:11.5px;line-height:1.55;color:#334155;white-space:pre-wrap;word-break:break-word;">${escapeHtml(sr.resolvedPrompt)}</div>
          </div>
        `
            : ''
        }

        <div style="margin-top:10px;">
          <div style="font-size:11px;font-weight:800;color:${sr.error ? '#b91c1c' : '#047857'};margin-bottom:4px;">
            ${sr.error ? 'שגיאה' : 'פלט שהתקבל'}
          </div>
          <div style="background:${sr.error ? '#fef2f2' : '#f0fdf4'};border:1px solid ${sr.error ? '#fecaca' : '#bbf7d0'};border-radius:9px;padding:11px 13px;font-size:12px;line-height:1.65;color:${sr.error ? '#991b1b' : '#0f172a'};white-space:pre-wrap;word-break:break-word;">
            ${escapeHtml(sr.error || sr.output)}
          </div>
        </div>
      </section>
    `
    )
    .join('');

  const html = `
    <div dir="rtl" style="font-family:'Heebo','Rubik','Assistant','Segoe UI',Arial,sans-serif;color:#0f172a;background:#ffffff;padding:8px 6px;box-sizing:border-box;">
      <div style="background:linear-gradient(135deg,#0f172a 0%,#312e81 60%,#4f46e5 100%);color:#ffffff;border-radius:16px;padding:20px 22px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:11px;font-weight:800;background:rgba(255,255,255,0.16);padding:4px 10px;border-radius:7px;">דוח הרצת שרשרת · PROMPTVAULT</span>
          <span style="font-size:11px;color:#e0e7ff;">${escapeHtml(runDateStr)}</span>
        </div>
        <h1 style="margin:0 0 10px 0;font-size:20px;font-weight:900;">${escapeHtml(run.chainName)}</h1>
        <div style="display:flex;flex-wrap:wrap;gap:10px;font-size:11.5px;font-weight:700;color:#e0e7ff;">
          <span>סטטוס: ${escapeHtml(statusText)}</span>
          <span>·</span>
          <span>שלבים שהורצו: ${run.stepResults.length}</span>
          <span>·</span>
          <span>זמן כולל: ${(run.totalLatencyMs / 1000).toFixed(2)}s</span>
          <span>·</span>
          <span>~${totalTokens} טוקנים</span>
        </div>
      </div>

      <div style="page-break-inside:avoid;break-inside:avoid;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:13px 15px;margin-bottom:16px;">
        <div style="font-size:11px;font-weight:800;color:#3730a3;margin-bottom:5px;">קלט ראשוני</div>
        <div style="font-size:12.5px;line-height:1.6;color:#0f172a;white-space:pre-wrap;word-break:break-word;">${escapeHtml(run.initialInput)}</div>
      </div>

      ${stepsHtml}
    </div>
  `;

  await renderHtmlToPdf(html, buildSafeFilename(`run_${run.chainName}`, 'chain_run_report'));
}
