import { useEffect, useState } from 'react';
import { useAppStore } from '../shared/store';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import Resume from './pages/Resume';
import Tracker from './pages/TrackerPage';
import LinkedInPage from './pages/LinkedInPage';
import ResumeBuilder from './pages/ResumeBuilder';

type Page = 'settings' | 'profile' | 'resume' | 'linkedin' | 'builder' | 'tracker';

const NAV: { id: Page; icon: string; label: string }[] = [
  { id: 'settings', icon: '⚙️', label: 'Settings' },
  { id: 'profile',  icon: '👤', label: 'Profile' },
  { id: 'resume',   icon: '📄', label: 'Resume' },
  { id: 'linkedin', icon: '🔗', label: 'LinkedIn Audit' },
  { id: 'builder',  icon: '✨', label: 'Resume Builder' },
  { id: 'tracker',  icon: '📋', label: 'Tracker' },
];

export default function OptionsApp() {
  const { loadAll, isLoading } = useAppStore();
  const [page, setPage] = useState<Page>('settings');

  useEffect(() => { loadAll(); }, []);

  return (
    <div className="min-h-screen flex bg-[#0f0f1a] print:bg-white print:min-h-0">
      {/* Sidebar */}
      <aside className="w-56 border-r border-white/8 flex flex-col pt-6 px-3 gap-1 shrink-0 print:hidden">
        <div className="flex items-center gap-2 px-3 mb-6">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center font-bold">⚡</div>
          <div>
            <p className="text-sm font-bold text-white">AutoApply</p>
            <p className="text-xs text-slate-500">v2.0</p>
          </div>
        </div>
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setPage(n.id)}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-all ${
              page === n.id
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <span className="text-base">{n.icon}</span> {n.label}
          </button>
        ))}
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto print:overflow-visible">
        {isLoading ? (
          <div className="flex items-center justify-center h-full print:hidden">
            <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          </div>
        ) : (
          <div className="max-w-3xl mx-auto p-8 print:p-0 print:max-w-none">
            {page === 'settings' && <Settings />}
            {page === 'profile'  && <Profile />}
            {page === 'resume'   && <Resume />}
            {page === 'linkedin' && <LinkedInPage />}
            {page === 'builder'  && <ResumeBuilder />}
            {page === 'tracker'  && <Tracker />}
          </div>
        )}
      </main>
    </div>
  );
}
