import { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../../shared/store';
import { matchFieldsLocally } from '../../shared/profileUtils';
import type { ScrapedJD, AIGeneratedContent, FormField } from '../../shared/types';

type Stage = 'idle' | 'loading' | 'review' | 'done' | 'error';

export default function Home() {
  const { profile, settings, currentJD, setCurrentJD, setGeneratedContent, addJob, error } = useAppStore();
  const [stage, setStage] = useState<Stage>('idle');
  const [loadingMsg, setLoadingMsg] = useState('Working…');
  const [stageError, setStageError] = useState<string | null>(null);
  const [scannedFields, setScannedFields] = useState<FormField[]>([]);
  const [pageMeta, setPageMeta] = useState<{ title: string; url: string }>({ title: '', url: '' });
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({});
  const [aiKeys, setAiKeys] = useState<Set<string>>(new Set());
  const [editableContent, setEditableContent] = useState<AIGeneratedContent | null>(null);
  const [fillResult, setFillResult] = useState<{ filled: number; total: number } | null>(null);
  const [pageRestricted, setPageRestricted] = useState(false);
  const restrictedRef = useRef(false);

  useEffect(() => {
    scanPage();
  }, [settings?.autoScrapeJD]);

  function isRestrictedUrl(url?: string) {
    return !url || /^(chrome|edge|about|chrome-extension|devtools|view-source):/i.test(url) ||
      /^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com)/i.test(url);
  }

  /** LinkedIn does not allow extensions to read or automate its pages, so AutoApply stays off there. */
  function isLinkedInUrl(url?: string) {
    try { return /(^|\.)linkedin\.com$/i.test(new URL(url ?? '').hostname); } catch { return false; }
  }

  /** Messages the page script, adding it on first use. Access comes from activeTab, so only the page the user opens AutoApply on. */
  async function sendToTab<T = any>(tabId: number, message: unknown): Promise<T> {
    try {
      return await chrome.tabs.sendMessage(tabId, message);
    } catch {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
      return await chrome.tabs.sendMessage(tabId, message);
    }
  }

  async function scanPage(): Promise<FormField[]> {
    setStageError(null);
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return [];
      if (isRestrictedUrl(tab.url) || isLinkedInUrl(tab.url)) {
        restrictedRef.current = true; setPageRestricted(true);
        return [];
      }
      restrictedRef.current = false; setPageRestricted(false);

      const scanRes = await sendToTab(tab.id, { type: 'SCAN_FIELDS' }).catch(() => null);
      let fields: FormField[] = [];
      if (scanRes?.success && scanRes.data) {
        fields = scanRes.data.fields || [];
        setScannedFields(fields);
        setPageMeta({ title: scanRes.data.pageTitle || '', url: scanRes.data.pageUrl || '' });
      }

      if (settings?.autoScrapeJD) {
        const jdRes = await sendToTab(tab.id, { type: 'EXTRACT_JD' }).catch(() => null);
        if (jdRes?.success && jdRes.data?.jd) {
          setCurrentJD(jdRes.data as ScrapedJD);
        }
      }
      return fields;
    } catch {
      // Restricted pages (chrome://, Web Store) cannot be scripted
      restrictedRef.current = true; setPageRestricted(true);
      return [];
    }
  }

  const RESTRICTED_MSG = 'AutoApply works on companies’ careers sites. It stays off on LinkedIn and on pages Chrome protects.';

  async function injectMapping(mapping: Record<string, string>) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab.');
    if (isRestrictedUrl(tab.url) || isLinkedInUrl(tab.url)) throw new Error(RESTRICTED_MSG);
    const res = await sendToTab<{ filled?: number; total?: number }>(tab.id, {
      type: 'INJECT_ANSWERS',
      payload: { mapping },
    });
    setFillResult({ filled: res?.filled ?? 0, total: res?.total ?? scannedFields.length });
    setStage('done');
  }

  async function handleInstantFill() {
    if (!profile) return;
    const fields = await scanPage(); // fresh scan: forms often render after the popup opens
    if (fields.length === 0) {
      setStageError(restrictedRef.current ? RESTRICTED_MSG : 'No fillable form fields detected on this page.');
      return;
    }
    setStageError(null);
    const localMap = matchFieldsLocally(fields, profile);
    if (Object.keys(localMap).length === 0) {
      setStageError('No standard fields matched locally. Try "Smart Fill All (AI)" for custom questions.');
      return;
    }
    try {
      await injectMapping(localMap);
    } catch (e: unknown) {
      setStageError(String(e));
      setStage('error');
    }
  }

  async function handleSmartFillAI() {
    if (!profile) return;
    const isOllama = settings?.aiProvider === 'ollama';
    if (!isOllama && !settings?.apiKey) {
      setStageError('Add your API key in Settings, or use Instant Fill for standard fields.');
      return;
    }
    const fields = await scanPage();
    if (fields.length === 0) {
      setStageError(restrictedRef.current ? RESTRICTED_MSG : 'No fillable form fields detected on this page.');
      return;
    }

    setStage('loading');
    setLoadingMsg(`Mapping ${fields.length} fields from your Super Info…`);
    setStageError(null);

    try {
      const localMap = matchFieldsLocally(fields, profile);
      const remainingFields = fields.filter((f) => !(f.key in localMap));

      let aiMap: Record<string, string> = {};
      if (remainingFields.length > 0) {
        const res = await chrome.runtime.sendMessage({
          type: 'FILL_FORM',
          payload: {
            fields: remainingFields,
            profile,
            jd: currentJD?.jd || '',
            pageTitle: pageMeta.title,
            pageUrl: pageMeta.url,
          },
        });
        if (!res?.success) throw new Error(res?.error || 'AI form fill failed.');
        aiMap = (res.data?.mapping as Record<string, string>) || {};
      }

      const combined = { ...localMap, ...aiMap };
      setFieldMapping(combined);
      setAiKeys(new Set(Object.keys(aiMap)));
      setEditableContent(null);
      setStage('review');
    } catch (e: unknown) {
      setStageError(e instanceof Error ? e.message : String(e));
      setStage('error');
    }
  }

  async function handleGenerateJobPack() {
    if (!profile?.firstName) {
      setStageError('Please import or fill your Super Info first.');
      return;
    }
    const isOllama = settings?.aiProvider === 'ollama';
    if (!isOllama && !settings?.apiKey) {
      setStageError('Please add your API key in Settings.');
      return;
    }
    if (!currentJD?.jd) {
      setStageError('No job description found on this page.');
      return;
    }

    setStage('loading');
    setLoadingMsg('Generating cover letter & tailored summary…');
    setStageError(null);

    try {
      const res = await chrome.runtime.sendMessage({
        type: 'GENERATE_CONTENT',
        payload: { profile, jd: currentJD },
      });
      if (!res?.success) throw new Error(res?.error || 'Generation failed.');
      const data = res.data as AIGeneratedContent;
      setGeneratedContent(data);
      setEditableContent(data);
      setFieldMapping(matchFieldsLocally(scannedFields, profile));
      setAiKeys(new Set());
      setStage('review');
    } catch (e: unknown) {
      setStageError(e instanceof Error ? e.message : String(e));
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

  const hasProfile = !!(profile?.firstName || profile?.email || profile?.importedSources?.length);
  const hasKey = settings?.aiProvider === 'ollama' ? true : !!settings?.apiKey;
  const hasJD = !!currentJD?.jd;

  return (
    <div className="p-4 flex flex-col gap-4">
      {/* Status Chips */}
      <div className="flex flex-wrap gap-1.5">
        <StatusChip ok={hasProfile} label={hasProfile ? 'Super Info Ready' : 'No Super Info'} />
        <StatusChip ok={scannedFields.length > 0} label={pageRestricted ? 'Protected Page' : `${scannedFields.length} Form Fields`} />
        <StatusChip ok={hasKey} label="AI Key" />
      </div>

      {pageRestricted && (
        <div className="text-xs text-gold-ink bg-gold/10 border border-gold/20 rounded-xl px-3 py-2">
          {RESTRICTED_MSG}
        </div>
      )}

      {!hasProfile && (
        <div className="glass-card p-3 flex items-center justify-between gap-2">
          <p className="text-xs text-ink">Import your resume, LinkedIn, or notes once to auto-fill everywhere.</p>
          <button onClick={() => chrome.runtime.openOptionsPage()} className="btn-primary text-xs shrink-0">
            Import Data
          </button>
        </div>
      )}

      {/* JD Preview (if on a job posting) */}
      {hasJD && currentJD && (
        <div className="glass-card p-3">
          <p className="text-[10px] text-brand uppercase tracking-wider font-semibold mb-0.5">Detected Job Posting</p>
          <p className="text-sm font-semibold text-ink truncate">{currentJD.jobTitle || 'Unknown Role'}</p>
          <p className="text-xs text-muted truncate">{currentJD.company} {currentJD.location ? `· ${currentJD.location}` : ''}</p>
        </div>
      )}

      {/* Error Banner */}
      {(stageError || error) && (
        <div className="text-xs text-danger bg-danger/10 border border-danger/20 rounded-xl px-3 py-2">
          {stageError || error}
        </div>
      )}

      {/* Stage: idle / error */}
      {(stage === 'idle' || stage === 'error') && (
        <div className="flex flex-col gap-2">
          <button
            onClick={handleInstantFill}
            disabled={!hasProfile || scannedFields.length === 0}
            className="btn-primary justify-center disabled:opacity-40"
          >
            ⚡ Instant Fill (No AI)
          </button>
          <button
            onClick={handleSmartFillAI}
            disabled={!hasProfile || !hasKey || scannedFields.length === 0}
            className="btn-secondary justify-center text-xs disabled:opacity-40"
          >
            🧠 Smart Fill All Fields (AI)
          </button>
          {hasJD && (
            <button
              onClick={handleGenerateJobPack}
              disabled={!hasProfile || !hasKey}
              className="btn-secondary justify-center text-xs disabled:opacity-40"
            >
              ✨ Generate Cover Letter & Job Pack
            </button>
          )}
          <button onClick={scanPage} className="text-xs text-muted hover:text-ink py-1">
            🔄 Re-scan Page ({scannedFields.length} fields)
          </button>
        </div>
      )}

      {/* Stage: loading */}
      {stage === 'loading' && (
        <div className="flex flex-col items-center gap-3 py-6">
          <div className="w-8 h-8 rounded-full border-2 border-brand border-t-transparent animate-spin" />
          <p className="text-xs text-muted text-center">{loadingMsg}</p>
        </div>
      )}

      {/* Stage: review */}
      {stage === 'review' && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted font-medium uppercase tracking-wide">Review Before Filling</p>

          {Object.keys(fieldMapping).length > 0 && (
            <div className="glass-card p-3 flex flex-col gap-2 max-h-60 overflow-auto">
              <label className="text-xs text-muted">
                Mapped Fields ({Object.keys(fieldMapping).length}){aiKeys.size > 0 ? ` · ${aiKeys.size} written by AI` : ''}
              </label>
              {Object.entries(fieldMapping).map(([k, val]) => {
                const fieldMeta = scannedFields.find((f) => f.key === k);
                return (
                  <div key={k} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-muted truncate">{fieldMeta?.label || k}</span>
                      {aiKeys.has(k) ? (
                        <span className="shrink-0 text-[10px] font-semibold text-gold-ink">AI draft, please check</span>
                      ) : (
                        <span className="shrink-0 text-[10px] font-semibold text-ok">From your info</span>
                      )}
                    </div>
                    <input
                      className="input-field text-xs py-1"
                      value={val}
                      onChange={(e) => setFieldMapping({ ...fieldMapping, [k]: e.target.value })}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {editableContent && (
            <>
              <div className="glass-card p-3 flex flex-col gap-2">
                <label className="text-xs text-muted">Cover Letter</label>
                <textarea
                  className="input-field text-xs resize-none"
                  rows={5}
                  value={editableContent.coverLetter}
                  onChange={(e) => setEditableContent({ ...editableContent, coverLetter: e.target.value })}
                />
              </div>
              <div className="glass-card p-3 flex flex-col gap-2">
                <label className="text-xs text-muted">Tailored Summary</label>
                <textarea
                  className="input-field text-xs resize-none"
                  rows={2}
                  value={editableContent.tailoredResumeSummary}
                  onChange={(e) => setEditableContent({ ...editableContent, tailoredResumeSummary: e.target.value })}
                />
              </div>
            </>
          )}

          <div className="flex gap-2">
            <button onClick={() => injectMapping(fieldMapping)} className="btn-primary flex-1 justify-center text-xs">
              💉 Fill Page Now
            </button>
            {hasJD && (
              <button onClick={handleSaveToTracker} className="btn-secondary flex-1 justify-center text-xs">
                📋 Save Job
              </button>
            )}
          </div>
          <button onClick={() => setStage('idle')} className="text-xs text-muted hover:text-ink">
            ← Back
          </button>
        </div>
      )}

      {/* Stage: done */}
      {stage === 'done' && (
        <div className="flex flex-col items-center gap-3 py-4">
          <div className="text-3xl">✅</div>
          <p className="text-sm font-semibold text-ink">Form Filled!</p>
          {fillResult && (
            <p className="text-xs text-muted">
              Filled {fillResult.filled} of {fillResult.total} detected fields
            </p>
          )}
          <div className="flex gap-2">
            {hasJD && (
              <button onClick={handleSaveToTracker} className="btn-secondary text-xs">📋 Save to Tracker</button>
            )}
            <button onClick={() => { setStage('idle'); setGeneratedContent(null); }} className="btn-secondary text-xs">
              🔄 Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusChip({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
      ok ? 'bg-ok/15 text-ok' : 'bg-soft text-muted'
    }`}>
      {ok ? '✓' : '·'} {label}
    </span>
  );
}
