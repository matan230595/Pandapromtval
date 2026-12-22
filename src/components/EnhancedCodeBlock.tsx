import React, { useState, useMemo } from 'react';
import { Copy, Check, Terminal, FileCode2, WrapText, CheckCircle2, ChevronRight } from 'lucide-react';
import * as Prism from 'prismjs';

interface EnhancedCodeBlockProps {
  code: string;
  language?: string;
  fileName?: string;
  showLineNumbers?: boolean;
  onCopy?: () => void;
  className?: string;
}

const LANGUAGE_LABELS: Record<string, { name: string; color: string; badgeBg: string }> = {
  javascript: { name: 'JavaScript', color: '#f7df1e', badgeBg: 'rgba(247, 223, 30, 0.15)' },
  js: { name: 'JavaScript', color: '#f7df1e', badgeBg: 'rgba(247, 223, 30, 0.15)' },
  typescript: { name: 'TypeScript', color: '#3178c6', badgeBg: 'rgba(49, 120, 198, 0.15)' },
  ts: { name: 'TypeScript', color: '#3178c6', badgeBg: 'rgba(49, 120, 198, 0.15)' },
  python: { name: 'Python', color: '#3572A5', badgeBg: 'rgba(53, 114, 165, 0.15)' },
  py: { name: 'Python', color: '#3572A5', badgeBg: 'rgba(53, 114, 165, 0.15)' },
  json: { name: 'JSON', color: '#cbd5e1', badgeBg: 'rgba(203, 213, 225, 0.15)' },
  html: { name: 'HTML', color: '#e34c26', badgeBg: 'rgba(227, 76, 38, 0.15)' },
  css: { name: 'CSS', color: '#563d7c', badgeBg: 'rgba(86, 61, 124, 0.15)' },
  bash: { name: 'Bash / Shell', color: '#89e051', badgeBg: 'rgba(137, 224, 81, 0.15)' },
  sh: { name: 'Shell', color: '#89e051', badgeBg: 'rgba(137, 224, 81, 0.15)' },
  sql: { name: 'SQL', color: '#e38c00', badgeBg: 'rgba(227, 140, 0, 0.15)' },
  markdown: { name: 'Markdown', color: '#0891b2', badgeBg: 'rgba(8, 145, 178, 0.15)' },
  md: { name: 'Markdown', color: '#0891b2', badgeBg: 'rgba(8, 145, 178, 0.15)' },
  yaml: { name: 'YAML', color: '#cb171e', badgeBg: 'rgba(203, 23, 30, 0.15)' },
  yml: { name: 'YAML', color: '#cb171e', badgeBg: 'rgba(203, 23, 30, 0.15)' },
};

export const EnhancedCodeBlock: React.FC<EnhancedCodeBlockProps> = ({
  code,
  language = 'javascript',
  fileName,
  showLineNumbers = true,
  onCopy,
  className = ''
}) => {
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);

  const cleanLang = (language || 'javascript').toLowerCase().trim();
  const langConfig = LANGUAGE_LABELS[cleanLang] || {
    name: cleanLang ? cleanLang.toUpperCase() : 'CODE',
    color: '#6366f1',
    badgeBg: 'rgba(99, 102, 241, 0.15)'
  };

  // Syntax highlighting via Prism
  const highlightedCode = useMemo(() => {
    if (!code) return '';
    try {
      const grammar = Prism.languages[cleanLang] || Prism.languages.javascript || Prism.languages.clike;
      if (grammar) {
        return Prism.highlight(code, grammar, cleanLang);
      }
    } catch {
      // Fallback
    }
    return code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }, [code, cleanLang]);

  const lines = useMemo(() => {
    return code.split('\n');
  }, [code]);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (onCopy) onCopy();
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code:', err);
    }
  };

  return (
    <div className={`my-4 rounded-2xl overflow-hidden border border-slate-800 bg-[#0d1117] text-slate-100 shadow-xl group transition-all duration-200 ${className}`}>
      {/* Code Block Header */}
      <div 
        className="flex items-center justify-between px-4 py-2.5 bg-[#161b22] border-b border-slate-800/80 text-xs select-none"
        dir="ltr"
      >
        {/* Left: Window Controls / Language Pill */}
        <div className="flex items-center gap-2.5">
          {/* macOS style dots */}
          <div className="flex items-center gap-1.5 opacity-70 group-hover:opacity-100 transition-opacity">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]/80 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]/80 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]/80 inline-block" />
          </div>

          <div className="h-3 w-px bg-slate-700/60 mx-1" />

          {/* Language Pill */}
          <div 
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold tracking-wide"
            style={{ backgroundColor: langConfig.badgeBg, color: langConfig.color }}
          >
            <FileCode2 className="w-3 h-3" />
            <span>{fileName || langConfig.name}</span>
          </div>

          <span className="text-[11px] text-slate-500 font-mono hidden sm:inline">
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>

        {/* Right: Actions (Wrap Toggle & Copy Button) */}
        <div className="flex items-center gap-1.5">
          {/* Wrap lines toggle */}
          <button
            type="button"
            onClick={() => setWrapLines(!wrapLines)}
            className={`p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors ${
              wrapLines ? 'bg-slate-700/60 text-white' : 'hover:bg-slate-800'
            }`}
            title={wrapLines ? 'בטל גלישת שורות' : 'גלישת שורות (Wrap Lines)'}
          >
            <WrapText className="w-3.5 h-3.5" />
          </button>

          {/* Quick Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 active:scale-95 ${
              copied
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-xs'
                : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700/60'
            }`}
            title="העתק את כל הקוד ללוח"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5] animate-scale-check" />
                <span className="text-emerald-400 font-bold">הועתק!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>העתק קוד</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code Editor Body */}
      <div 
        className="relative flex font-mono text-[13px] leading-relaxed overflow-x-auto selection:bg-indigo-500/30 text-left dir-ltr p-3 sm:p-4"
        dir="ltr"
      >
        {/* Optional Line Numbers Column */}
        {showLineNumbers && (
          <div 
            className="select-none pr-4 text-right text-slate-600 font-mono text-[12px] border-r border-slate-800/70 mr-4 shrink-0 flex flex-col"
            aria-hidden="true"
          >
            {lines.map((_, i) => (
              <span key={i} className="leading-relaxed opacity-60 hover:opacity-100 transition-opacity">
                {i + 1}
              </span>
            ))}
          </div>
        )}

        {/* Code Content */}
        <pre 
          className={`flex-1 overflow-x-auto outline-none font-mono ${
            wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
          }`}
        >
          <code 
            className={`language-${cleanLang}`}
            dangerouslySetInnerHTML={{ __html: highlightedCode }}
          />
        </pre>
      </div>
    </div>
  );
};
