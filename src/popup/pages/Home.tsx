import { useState, useEffect } from 'react';
import { useAppStore } from '../../shared/store';
import type { ScrapedJD, AIGeneratedContent, FormField } from '../../shared/types';

type Stage = 'idle' | 'scraping' | 'review' | 'filling' | 'done' | 'error';

export default function Home() {
  const { profile, settings, currentJD, generatedContent, setCurrentJD, setGeneratedContent, addJob, error } = useAppStore();
  const [stage, setStage] = useState<Stage>('idle');
  const [stageError, setStageError] = useState<string | null>(null);
  const [editableContent, setEditableContent] = useState<AIGeneratedContent | null>(null);
  const [fillResult, setFillResult] = useState<{ filled: number; total: number } | null>(null);

  // Auto-scrape JD on mount
  useEffect(() => {
    if (settings?.autoScrapeJD) handleScrapeJD();
  }, [settings]);

  async function handleScrapeJD() {
    setStage('scraping');
    setStageError(null);
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('No active tab.');
      const res = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_JD' });
      if (res?.success && res.data?.jd) {
        setCurrentJD(res.data as ScrapedJD);
        setStage('idle');
      } else {
        setStage('idle');
      }
    } catch {
      setStage('idle');
    }
  }

  async function handleGenerate() {
    if (!profile?.firstName) {
      setStageError('Please complete your profile in Settings first.');
      return;
    }
    const isOllama = settings?.aiProvider === 'ollama';
    if (!isOllama && !settings?.apiKey) {
      setStageError('Please add your API key in Settings.');
      return;
    }
    if (!currentJD?.jd) {
      setStageError('No job description found on this page. Try a LinkedIn, Indeed, or Workday job page.');
      return;
    }
    setStage('scraping');
    setStageError(null);
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'GENERATE_CONTENT',
        payload: { profile, jd: currentJD },
      });
      if (!res.success) throw new Error(res.error);
      setGeneratedContent(res.data as AIGeneratedContent);
      setEditableContent(res.data as AIGeneratedContent);
      setStage('review');
    } catch (e: unknown) {
      setStageError(String(e));
      setStage('error');
    }
  }

  async function handleInjectAnswers() {
    if (!editableContent) return;
    setStage('filling');
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) throw new Error('No active tab.');
      const res = await chrome.tabs.sendMessage(tab.id, {
        type: 'INJECT_ANSWERS',
        payload: { mapping: editableContent.formAnswers },
      });
      setFillResult({ filled: res?.filled ?? 0, total: res?.total ?? 0 });
      setStage('done');
    } catch (e: unknown) {
      setStageError(String(e));
      setStage('error');
    }
  }

  async function handleSaveToTracker() {
    if (!currentJD) return;
    await addJob({
      id: Date.now().toString(),
      jobTitle: currentJD.jobTitle,
      company: currentJD.company,
      location: currentJD.location,
      targetSalary: settings?.targetSalary ? `${settings.targetSalary} ${settings.targetCurrency}` : '—',
      dateApplied: new Date().toISOString(),
      status: 'Applied',
      url: currentJD.url,
      jdSnippet: currentJD.jd.slice(0, 200),
      coverLetter: editableContent?.coverLetter,
    });
  }

  const hasProfile = !!profile?.firstName;
  const hasKey = settings?.aiProvider === 'ollama' ? true : !!settings?.apiKey;
  const hasJD = !!currentJD?.jd;

  return (
    <div className="p-4 flex flex-col gap-4">
      {/* Status Chips */}
      <div className="flex flex-wrap gap-2">
        <StatusChip ok={hasProfile} label="Profile" />
        <StatusChip ok={hasKey} label="API Key" />
        <StatusChip ok={hasJD} label={hasJD ? `JD: ${currentJD!.jobTitle.slice(0,20)}…` : 'No JD detected'} />
      </div>

      {/* JD Preview */}
      {currentJD && (
        <div className="glass-card p-3">
          <p className="text-xs text-slate-400 mb-1">Detected Job</p>
          <p className="text-sm font-semibold text-white">{currentJD.jobTitle || 'Unknown Role'}</p>
          <p className="text-xs text-slate-400">{currentJD.company} · {currentJD.location}</p>
        </div>
      )}

      {/* Error Banner */}
      {(stageError || error) && (
        <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
          {stageError || error}
        </div>
      )}

      {/* Stage: idle */}
      {(stage === 'idle' || stage === 'error') && (
        <div className="flex flex-col gap-2">
          <button onClick={handleScrapeJD} className="btn-secondary text-xs justify-center">
            🔄 Re-scan Page for JD
          </button>
          <button
            onClick={handleGenerate}
            disabled={!hasProfile || !hasKey || !hasJD}
            className="btn-primary justify-center"
          >
            ✨ Generate with AI
          </button>
        </div>
      )}

      {/* Stage: scraping/loading */}
      {stage === 'scraping' && (
        <div className="flex flex-col items-center gap-3 py-6">
          <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <p className="text-xs text-slate-400">Calling AI… This may take a few seconds</p>
        </div>
      )}

      {/* Stage: review - Human Fallback */}
      {stage === 'review' && editableContent && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">Review AI Output</p>

          <div className="glass-card p-3 flex flex-col gap-2">
            <label className="text-xs text-slate-400">Cover Letter</label>
            <textarea
              className="input-field text-xs resize-none"
              rows={6}
              value={editableContent.coverLetter}
              onChange={(e) => setEditableContent({ ...editableContent, coverLetter: e.target.value })}
            />
          </div>

          <div className="glass-card p-3 flex flex-col gap-2">
            <label className="text-xs text-slate-400">Tailored Summary</label>
            <textarea
              className="input-field text-xs resize-none"
              rows={3}
              value={editableContent.tailoredResumeSummary}
              onChange={(e) => setEditableContent({ ...editableContent, tailoredResumeSummary: e.target.value })}
            />
          </div>

          {Object.keys(editableContent.formAnswers).length > 0 && (
            <div className="glass-card p-3 flex flex-col gap-2">
              <label className="text-xs text-slate-400">Form Answers</label>
              {Object.entries(editableContent.formAnswers).map(([q, a]) => (
                <div key={q} className="flex flex-col gap-1">
                  <span className="text-xs text-slate-500">{q}</span>
                  <textarea
                    className="input-field text-xs resize-none"
                    rows={2}
                    value={a}
                    onChange={(e) =>
                      setEditableContent({
                        ...editableContent,
                        formAnswers: { ...editableContent.formAnswers, [q]: e.target.value },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <button onClick={handleInjectAnswers} className="btn-primary flex-1 justify-center text-xs">
              💉 Inject into Page
            </button>
            <button onClick={handleSaveToTracker} className="btn-secondary flex-1 justify-center text-xs">
              📋 Save to Tracker
            </button>
          </div>
        </div>
      )}

      {/* Stage: done */}
      {stage === 'done' && (
        <div className="flex flex-col items-center gap-3 py-4">
          <div className="text-3xl">✅</div>
          <p className="text-sm font-semibold text-white">Done!</p>
          {fillResult && (
            <p className="text-xs text-slate-400">Filled {fillResult.filled} fields</p>
          )}
          <div className="flex gap-2">
            <button onClick={handleSaveToTracker} className="btn-secondary text-xs">📋 Save to Tracker</button>
            <button onClick={() => { setStage('idle'); setGeneratedContent(null); }} className="btn-secondary text-xs">
              🔄 Start Over
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusChip({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
      ok ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
    }`}>
      {ok ? '✓' : '✗'} {label}
    </span>
  );
}
