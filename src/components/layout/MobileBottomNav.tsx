import React from 'react';
import { BookOpen, Users, Plus, BarChart2, GitMerge } from 'lucide-react';
import { Language } from '../../i18n';

interface Props {
  currentView: string;
  setCurrentView: (view: any) => void;
  onOpenNewEditor: () => void;
  onOpenProfile?: () => void;
  language?: Language;
}

export const MobileBottomNav: React.FC<Props> = ({
  currentView,
  setCurrentView,
  onOpenNewEditor,
  language = 'he',
}) => {
  const isHe = language !== 'en';

  const tabClass = (active: boolean) =>
    `relative flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 gap-0.5 transition-colors active:scale-95 ${
      active
        ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
    }`;

  return (
    <nav
      aria-label={isHe ? 'ניווט תחתון למובייל' : 'Mobile navigation'}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#101012]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-white/10 px-1.5 pt-1 flex items-center justify-around select-none shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)] dark:shadow-[0_-4px_24px_-6px_rgba(0,0,0,0.45)]"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
    >
      <button
        type="button"
        onClick={() => setCurrentView('library')}
        aria-current={currentView === 'library' ? 'page' : undefined}
        className={tabClass(currentView === 'library')}
      >
        {currentView === 'library' && (
          <span className="absolute top-0 w-6 h-0.5 rounded-full bg-indigo-600 dark:bg-indigo-400" aria-hidden="true" />
        )}
        <BookOpen className="w-5 h-5" />
        <span className="text-[11px] leading-tight whitespace-nowrap">
          {isHe ? 'ספרייה' : 'Library'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setCurrentView('workflows')}
        aria-current={currentView === 'workflows' ? 'page' : undefined}
        className={tabClass(currentView === 'workflows')}
      >
        {currentView === 'workflows' && (
          <span className="absolute top-0 w-6 h-0.5 rounded-full bg-indigo-600 dark:bg-indigo-400" aria-hidden="true" />
        )}
        <GitMerge className="w-5 h-5" />
        <span className="text-[11px] leading-tight whitespace-nowrap">
          {isHe ? 'שרשראות' : 'Chains'}
        </span>
      </button>

      <div className="flex-1 flex items-center justify-center">
        <button
          type="button"
          onClick={onOpenNewEditor}
          className="w-11 h-10 min-h-[44px] min-w-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white flex items-center justify-center shadow-sm transition-transform"
          title={isHe ? 'פרומפט חדש' : 'New prompt'}
          aria-label={isHe ? 'פרומפט חדש' : 'New prompt'}
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => setCurrentView('community')}
        aria-current={currentView === 'community' ? 'page' : undefined}
        className={tabClass(currentView === 'community')}
      >
        {currentView === 'community' && (
          <span className="absolute top-0 w-6 h-0.5 rounded-full bg-indigo-600 dark:bg-indigo-400" aria-hidden="true" />
        )}
        <Users className="w-5 h-5" />
        <span className="text-[11px] leading-tight whitespace-nowrap">
          {isHe ? 'קהילה' : 'Community'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setCurrentView('dashboard')}
        aria-current={currentView === 'dashboard' ? 'page' : undefined}
        className={tabClass(currentView === 'dashboard')}
      >
        {currentView === 'dashboard' && (
          <span className="absolute top-0 w-6 h-0.5 rounded-full bg-indigo-600 dark:bg-indigo-400" aria-hidden="true" />
        )}
        <BarChart2 className="w-5 h-5" />
        <span className="text-[11px] leading-tight whitespace-nowrap">
          {isHe ? 'דשבורד' : 'Dashboard'}
        </span>
      </button>
    </nav>
  );
};
