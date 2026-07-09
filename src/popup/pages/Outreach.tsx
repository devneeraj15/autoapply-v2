import { useState, useEffect } from 'react';
import { useAppStore } from '../../shared/store';
import type { HiringManagerInfo } from '../../shared/types';

export default function Outreach() {
  const { profile, currentJD } = useAppStore();
  const [manager, setManager] = useState<HiringManagerInfo | null>(null);
  const [draft, setDraft] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (currentJD?.hiringManager) {
      setManager(currentJD.hiringManager);
    }
  }, [currentJD]);

  async function handleDraft() {
    if (!profile?.firstName) {
      setError('Complete your profile in Settings first.');
      return;
    }
    if (!currentJD) {
      setError('No job description found on this page.');
      return;
    }
    const targetManager = manager || {
      name: 'Hiring Manager',
      title: 'Hiring Team',
      profileUrl: '',
    };

    setLoading(true);
    setError(null);
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'DRAFT_OUTREACH',
        payload: { manager: targetManager, profile, jd: currentJD },
      });
      if (!res.success) throw new Error(res.error);
      setDraft(res.data.draftEmail);
    } catch (e: any) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="p-4 flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold text-white">✉️ Hiring Manager Outreach</h2>
        <p className="text-[11px] text-slate-400">Generate a personalized cold outreach template for recruiters or managers.</p>
      </div>

      {manager ? (
        <div className="glass-card p-3 flex flex-col gap-1 text-[11px]">
          <div className="flex justify-between items-start">
            <span className="font-semibold text-white">{manager.name}</span>
            {manager.profileUrl && (
              <a 
                href={manager.profileUrl} 
                target="_blank" 
                rel="noreferrer"
                className="text-indigo-400 hover:underline"
              >
                LinkedIn Profile ↗
              </a>
            )}
          </div>
          <span className="text-slate-400">{manager.title}</span>
        </div>
      ) : (
        <div className="text-[11px] text-slate-400 bg-white/5 border border-white/5 p-3 rounded-xl leading-relaxed">
          🔍 No poster detected on this LinkedIn page. You can still generate a generic template for the hiring team below.
        </div>
      )}

      {draft ? (
        <div className="flex flex-col gap-2">
          <textarea 
            className="input-field text-[11px] font-mono min-h-40 leading-relaxed"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button onClick={handleCopy} className="btn-secondary text-[11px] py-1.5">
            {copied ? '✅ Copied to Clipboard!' : '📋 Copy Draft'}
          </button>
        </div>
      ) : (
        <button 
          onClick={handleDraft}
          disabled={loading}
          className="btn-primary py-2 text-xs flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Drafting Message…
            </>
          ) : 'Draft Cold Outreach Message'}
        </button>
      )}

      {error && (
        <div className="text-[10px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg p-2">
          ❌ {error}
        </div>
      )}
    </div>
  );
}
