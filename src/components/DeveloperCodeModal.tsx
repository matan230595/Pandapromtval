import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Code2, Copy, Check, X, Terminal, Download, Sparkles, 
  FileCode, Cpu, Layers, ExternalLink, CheckCircle2 
} from 'lucide-react';
import { Prompt } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  prompt: Prompt | null;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

type TabType = 'py-openai' | 'py-gemini' | 'ts-gemini' | 'curl' | 'langchain';

export const DeveloperCodeModal: React.FC<Props> = ({
  isOpen,
  onClose,
  prompt,
  onShowToast
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('py-gemini');
  const [includeSystemPrompt, setIncludeSystemPrompt] = useState(true);
  const [isCopied, setIsCopied] = useState(false);

  if (!isOpen || !prompt) return null;

  // Extract variables
  const variables = useMemo(() => {
    const matches = (prompt.content || '').match(/\{\{([a-zA-Z0-9_\u0590-\u05FF\s]+)\}\}/g) || [];
    return Array.from(new Set(matches.map(m => m.replace(/[{}]/g, '').trim())));
  }, [prompt.content]);

  const escapedContent = useMemo(() => {
    return (prompt.content || '').replace(/"""/g, '\\"\\"\\"');
  }, [prompt.content]);

  // Generate snippets for each target
  const snippets: Record<TabType, { code: string; language: string; filename: string; description: string }> = {
    'py-gemini': {
      language: 'python',
      filename: 'run_prompt_gemini.py',
      description: 'Python עם ה-SDK הרשמי של Google GenAI (@google/genai)',
      code: `import os
from google import genai
from google.genai import types

# ודא שהגדרת את משתנה הסביבה GEMINI_API_KEY
client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY"))

prompt_text = """${escapedContent}"""

${variables.length > 0 ? `# החלפת משתנים דינמיים
variables = {
${variables.map(v => `    "${v}": "ערך_לדוגמה",`).join('\n')}
}
for key, value in variables.items():
    prompt_text = prompt_text.replace(f"{{{{{key}}}}}", str(value))
` : ''}
response = client.models.generate_content(
    model="gemini-4-hydrogen",
    contents=prompt_text,
    ${includeSystemPrompt && prompt.platform ? `config=types.GenerateContentConfig(\n        system_instruction="אתה מומחה מנוסה ל-${prompt.platform}."\n    )` : ''}
)

print("--- AI Output ---")
print(response.text)
`
    },
    'py-openai': {
      language: 'python',
      filename: 'run_prompt_openai.py',
      description: 'Python עם ספריית OpenAI הרשמית (תואם GPT-4o)',
      code: `import os
from openai import OpenAI

client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

prompt_content = """${escapedContent}"""

${variables.length > 0 ? `# החלפת משתנים
variables = {
${variables.map(v => `    "${v}": "ערך_לדוגמה",`).join('\n')}
}
for k, v in variables.items():
    prompt_content = prompt_content.replace(f"{{{{{k}}}}}", str(v))
` : ''}
response = client.chat.completions.create(
    model="gpt-4o",
    messages=[
        ${includeSystemPrompt ? `{"role": "system", "content": "You are a professional assistant specialized in ${prompt.platform}."},` : ''}
        {"role": "user", "content": prompt_content}
    ],
    temperature=0.7
)

print(response.choices[0].message.content)
`
    },
    'ts-gemini': {
      language: 'typescript',
      filename: 'runPrompt.ts',
      description: 'TypeScript / Node.js עם Google GenAI SDK',
      code: `import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

async function main() {
  let promptText = \`${(prompt.content || '').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\`;

  ${variables.length > 0 ? `// החלפת משתנים דינמיים
  const variables: Record<string, string> = {
${variables.map(v => `    '${v}': 'ערך_לדוגמה',`).join('\n')}
  };

  Object.entries(variables).forEach(([k, v]) => {
    promptText = promptText.replace(new RegExp(\`\\\\{\\\\{\${k}\\\\}\\\\}\`, 'g'), v);
  });
` : ''}
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: promptText,${includeSystemPrompt && prompt.platform ? `\n    config: {\n      systemInstruction: 'אתה מומחה מקצועי ל-${prompt.platform}.',\n    }` : ''}
  });

  console.log(response.text);
}

main().catch(console.error);
`
    },
    'curl': {
      language: 'bash',
      filename: 'run_prompt.sh',
      description: 'פקודת Terminal / Bash טהורה באמצעות cURL ו-REST API',
      code: `#!/usr/bin/env bash

# הגדר את מפתח ה-API
export GEMINI_API_KEY="\${GEMINI_API_KEY:-YOUR_API_KEY}"

curl "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key=\${GEMINI_API_KEY}" \\
  -H 'Content-Type: application/json' \\
  -X POST \\
  -d '{
    "contents": [
      {
        "parts": [
          {
            "text": ${JSON.stringify(prompt.content)}
          }
        ]
      }
    ]
  }'
`
    },
    'langchain': {
      language: 'python',
      filename: 'langchain_pipeline.py',
      description: 'צינור LangChain / LCEL עם PromptTemplate',
      code: `from langchain_core.prompts import PromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.output_parsers import StrOutputParser

# הגדרת תבנית הפרומפט
template_string = """${escapedContent.replace(/\{\{/g, '{').replace(/\}\}/g, '}')}"""

prompt = PromptTemplate(
    input_variables=[${variables.map(v => `"${v}"`).join(', ')}],
    template=template_string
)

# אתחול המודל
llm = ChatGoogleGenerativeAI(
    model="gemini-4-hydrogen"
)

# שרשור LCEL
chain = prompt | llm | StrOutputParser()

# הרצה
result = chain.invoke({
${variables.map(v => `    "${v}": "ערך_לדוגמה",`).join('\n')}
})

print(result)
`
    }
  };

  const currentSnippet = snippets[activeTab];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentSnippet.code);
    setIsCopied(true);
    onShowToast('קוד ה-SDK הועתק ללוח בהצלחה! 💻', 'success');
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([currentSnippet.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = currentSnippet.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast(`הקובץ ${currentSnippet.filename} הורד בהצלחה!`, 'success');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-md overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 15 }}
          className="w-full max-w-4xl bg-white dark:bg-[#141414] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[90dvh]"
          dir="rtl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-500/20 text-indigo-400 rounded-2xl border border-indigo-500/30">
                <Code2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>ייצוא קוד מפתחים (Developer SDK Snippets)</span>
                  <span className="text-[10px] bg-indigo-500/30 text-indigo-300 border border-indigo-400/30 px-2 py-0.5 rounded-full font-bold">
                    Production Ready
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  קוד מוכן להעתקה והרצה בכל שפה עם משתנים ו-SDK מעודכן
                </p>
              </div>
            </div>

            <button 
              onClick={onClose} 
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Target Tabs */}
          <div className="px-6 py-3 bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-2 shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('py-gemini')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'py-gemini'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>Python (Gemini)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('py-openai')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'py-openai'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>Python (OpenAI)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('ts-gemini')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'ts-gemini'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>TypeScript / Node.js</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('curl')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'curl'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>cURL (Bash)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('langchain')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                  activeTab === 'langchain'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>LangChain</span>
              </button>
            </div>

            {/* Include System Prompt Toggle */}
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-600 dark:text-slate-400 select-none">
              <input
                type="checkbox"
                checked={includeSystemPrompt}
                onChange={(e) => setIncludeSystemPrompt(e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>כלול הוראת מערכת (System Instruction)</span>
            </label>
          </div>

          {/* Description banner */}
          <div className="px-6 py-2 bg-slate-100/70 dark:bg-[#1c1c1c] border-b border-slate-200 dark:border-white/5 flex items-center justify-between text-xs text-slate-500 shrink-0">
            <span>{currentSnippet.description}</span>
            <span className="font-mono text-[11px] text-indigo-500 font-bold">{currentSnippet.filename}</span>
          </div>

          {/* Code Viewer */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#0d1117] text-[#c9d1d9] font-mono text-xs leading-relaxed select-text shadow-inner" dir="ltr">
            <pre className="whitespace-pre-wrap break-words">{currentSnippet.code}</pre>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50 dark:bg-white/[0.02] border-t border-slate-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:scale-98 text-white font-bold rounded-2xl text-xs sm:text-sm transition-all shadow-md shadow-indigo-600/20 flex items-center gap-2"
              >
                {isCopied ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4" />}
                <span>{isCopied ? 'הקוד הועתק!' : 'העתק קוד'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                className="px-4 py-2.5 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300 font-bold rounded-2xl text-xs sm:text-sm transition-all flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>הורד קובץ ({currentSnippet.filename})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-bold rounded-2xl text-xs sm:text-sm hover:opacity-90 transition-all"
            >
              סגור
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
