import { useEffect, useState } from 'react';
import { useAppStore } from '../shared/store';
import Home from './pages/Home';
import Tracker from './pages/Tracker';
import Outreach from './pages/Outreach';

type Tab = 'apply' | 'outreach' | 'tracker';

export default function PopupApp() {
  const { loadAll, isLoading } = useAppStore();
  const [activeTab, setActiveTab] = useState<Tab>('apply');

  useEffect(() => { loadAll(); }, []);

  if (isLoading) {
    return (
      <div className="w-[400px] min-h-[300px] flex items-center justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="w-[420px] bg-[#0f0f1a] text-slate-200 min-h-[480px] flex flex-col">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between border-b border-white/8">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-sm font-bold">⚡</div>
          <span className="font-bold text-white text-sm">AutoApply</span>
          <span className="text-[10px] font-medium text-amber-300 bg-amber-400/10 border border-amber-400/25 rounded-full px-2 py-0.5">Concept for LinkedIn Premium</span>
        </div>
        <button
          onClick={() => chrome.runtime.openOptionsPage()}
          className="text-slate-400 hover:text-white transition-colors text-xs"
          title="Open Super Info & Import Hub"
        >
          🧠 Super Info
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/8 px-4">
        {(['apply', 'outreach', 'tracker'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`py-2.5 px-3 text-xs font-semibold capitalize transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            {tab === 'apply' ? '⚡ Auto-Fill' : tab === 'outreach' ? '✉️ Outreach' : '📋 Tracker'}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'apply' && <Home />}
        {activeTab === 'outreach' && <Outreach />}
        {activeTab === 'tracker' && <Tracker />}
      </div>
    </div>
  );
}
