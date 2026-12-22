import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
}

const RELOAD_GUARD_KEY = 'promptvault_chunk_reload_at';

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
    const msg = error?.message || '';
    const isScriptLoadError =
      error?.name === 'ChunkLoadError' ||
      msg.includes('text/html') ||
      msg.includes('dynamically imported module') ||
      msg.includes('Cross-origin script load') ||
      msg.includes('Importing a module script failed');

    if (isScriptLoadError) {
      try {
        const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
        if (Date.now() - lastReload > 10000) {
          sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[100dvh] w-full items-center justify-center bg-slate-50 dark:bg-[#0a0a0a] text-slate-900 dark:text-slate-100 px-6">
          <div className="text-center max-w-sm">
            <h1 className="mb-2 text-xl font-bold">משהו השתבש בטעינת התצוגה</h1>
            <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
              אנא רענן את העמוד כדי לטעון מחדש את האפליקציה.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              רענן עמוד
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
