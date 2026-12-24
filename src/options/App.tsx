import { useEffect, useState } from 'react';
import { useAppStore } from '../shared/store';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import ImportHub from './pages/ImportHub';
import Tracker from './pages/TrackerPage';
import ResumeBuilder from './pages/ResumeBuilder';

type Page = 'import' | 'profile' | 'builder' | 'tracker' | 'settings';

const NAV: { id: Page; label: string }[] = [
  { id: 'import',   label: 'Import Hub' },
  { id: 'profile',  label: 'Super Info' },
  { id: 'builder',  label: 'Resume Builder' },
  { id: 'tracker',  label: 'Tracker' },
  { id: 'settings', label: 'Settings' },
];

export default function OptionsApp() {
  const { loadAll, isLoading } = useAppStore();
  const [page, setPage] = useState<Page>('import');

  useEffect(() => { loadAll(); }, []);

  return (
    <div className="min-h-screen flex flex-col bg-canvas print:bg-white print:min-h-0">
      {/* Top navigation */}
      <header className="bg-surface border-b border-line border-t-[3px] border-t-gold print:hidden">
        <div className="max-w-5xl mx-auto px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 shrink-0 py-2.5">
            <img src="/icons/icon128.png" alt="" className="w-8 h-8" />
            <div>
              <p className="text-sm font-bold leading-tight">AutoApply</p>
              <p className="text-[11px] leading-tight text-gold-ink">Concept for LinkedIn Premium</p>
            </div>
          </div>
          <nav className="flex self-stretch">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => setPage(n.id)}
                aria-current={page === n.id ? 'page' : undefined}
                className={`px-3.5 text-sm font-medium border-b-2 transition-colors ${
                  page === n.id ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {n.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 overflow-auto print:overflow-visible">
        {isLoading ? (
          <div className="flex items-center justify-center h-full print:hidden">
            <div className="w-8 h-8 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          </div>
        ) : (
          <div className="max-w-3xl mx-auto px-6 py-7 print:p-0 print:max-w-none">
            {page === 'import'   && <ImportHub onNavigateToProfile={() => setPage('profile')} />}
            {page === 'profile'  && <Profile />}
            {page === 'builder'  && <ResumeBuilder />}
            {page === 'tracker'  && <Tracker />}
            {page === 'settings' && <Settings />}
          </div>
        )}
      </main>
    </div>
  );
}
