import { useState } from 'react';
import { useAppStore } from '../../shared/store';
import type { AppSettings, AIProvider, Currency } from '../../shared/types';

const PROVIDERS: { value: AIProvider; label: string; models: string }[] = [
  { value: 'openai',    label: 'OpenAI',    models: 'gpt-4o-mini' },
  { value: 'anthropic', label: 'Anthropic', models: 'claude-haiku-5-5' },
  { value: 'gemini',    label: 'Gemini',    models: 'gemini-2.0-flash' },
  { value: 'groq',      label: 'Groq',      models: 'llama-3.3-70b' },
  { value: 'ollama',    label: 'Ollama',    models: 'Local Models' },
];

const CURRENCIES: Currency[] = ['USD', 'INR', 'EUR', 'GBP'];

export default function Settings() {
  const { settings, updateSettings } = useAppStore();
  const [form, setForm] = useState<AppSettings>(settings ?? {
    aiProvider: 'openai', apiKey: '', targetJobTitles: [], targetLocations: [],
    targetSalary: null, targetCurrency: 'USD', autoScrapeJD: true, showHumanFallback: true,
    ollamaUrl: 'http://localhost:11434', ollamaModel: 'llama3',
  });
  const [saved, setSaved] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [locInput, setLocInput] = useState('');
  const [cookieVal, setCookieVal] = useState('');
  const [fetchingCookie, setFetchingCookie] = useState(false);
  const [cookieError, setCookieError] = useState('');
  const [cookieCopied, setCookieCopied] = useState(false);
  const [keyTest, setKeyTest] = useState<{ status: 'idle' | 'testing' | 'ok' | 'error'; message: string }>({ status: 'idle', message: '' });

  async function fetchCookie() {
    setFetchingCookie(true);
    setCookieError('');
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GET_LINKEDIN_COOKIE' });
      if (!res.success) throw new Error(res.error);
      setCookieVal(res.data.cookieValue);
    } catch (e: any) {
      setCookieError(e.message || String(e));
      setCookieVal('');
    } finally {
      setFetchingCookie(false);
    }
  }

  async function handleTestKey() {
    setKeyTest({ status: 'testing', message: '' });
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'TEST_API_KEY',
        payload: {
          aiProvider: form.aiProvider,
          apiKey: form.apiKey,
          ollamaUrl: form.ollamaUrl,
          ollamaModel: form.ollamaModel,
        },
      });
      if (!res?.success) throw new Error(res?.error || 'Key test failed.');
      setKeyTest({ status: 'ok', message: res.data?.message || 'Connection OK.' });
    } catch (e: unknown) {
      setKeyTest({ status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }

  async function handleSave() {
    await updateSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function addTag(field: 'targetJobTitles' | 'targetLocations', val: string) {
    if (!val.trim()) return;
    setForm((f) => ({ ...f, [field]: [...f[field], val.trim()] }));
  }

  function removeTag(field: 'targetJobTitles' | 'targetLocations', idx: number) {
    setForm((f) => ({ ...f, [field]: f[field].filter((_, i) => i !== idx) }));
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">Settings</h1>
        <p className="text-sm text-slate-400">Configure your AI provider and job search preferences.</p>
      </div>

      {/* AI Provider */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-base font-semibold text-white">🤖 AI Provider</h2>

        <div className="grid grid-cols-5 gap-2">
          {PROVIDERS.map((p) => (
            <button
              key={p.value}
              onClick={() => { setForm((f) => ({ ...f, aiProvider: p.value })); setKeyTest({ status: 'idle', message: '' }); }}
              className={`py-2.5 px-2 rounded-xl border text-sm font-medium transition-all flex flex-col items-center justify-center text-center ${
                form.aiProvider === p.value
                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-300'
                  : 'border-white/10 text-slate-400 hover:border-white/20'
              }`}
            >
              <div className="font-semibold text-xs">{p.label}</div>
              <div className="text-[10px] opacity-60 truncate max-w-full">{p.models}</div>
            </button>
          ))}
        </div>

        {form.aiProvider !== 'ollama' ? (
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-slate-400 font-medium">API Key</label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                className="input-field pr-12"
                placeholder={`Enter your ${PROVIDERS.find(p => p.value === form.aiProvider)?.label} API key…`}
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
              />
              <button
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs"
              >
                {showKey ? '🙈' : '👁️'}
              </button>
            </div>
            <p className="text-xs text-slate-500">Stored locally in your browser — never sent to any server except the selected AI provider.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-slate-400 font-medium">Ollama URL</label>
              <input
                type="text"
                className="input-field"
                placeholder="http://localhost:11434"
                value={form.ollamaUrl ?? 'http://localhost:11434'}
                onChange={(e) => setForm((f) => ({ ...f, ollamaUrl: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-slate-400 font-medium">Local Model Name</label>
              <input
                type="text"
                className="input-field"
                placeholder="llama3"
                value={form.ollamaModel ?? 'llama3'}
                onChange={(e) => setForm((f) => ({ ...f, ollamaModel: e.target.value }))}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleTestKey}
            disabled={keyTest.status === 'testing' || (form.aiProvider !== 'ollama' && !form.apiKey.trim())}
            className="px-4 py-2 rounded-xl border border-indigo-500/40 text-indigo-300 text-sm font-medium hover:bg-indigo-500/10 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {keyTest.status === 'testing' ? 'Testing…' : form.aiProvider === 'ollama' ? '🔌 Test Connection' : '🔑 Test Key'}
          </button>
          {keyTest.status === 'ok' && <span className="text-xs text-emerald-400">✓ {keyTest.message}</span>}
          {keyTest.status === 'error' && <span className="text-xs text-red-400 break-all">✗ {keyTest.message}</span>}
        </div>
      </section>

      {/* Target Preferences */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-base font-semibold text-white">🎯 Target Preferences</h2>
        <p className="text-xs text-slate-400">The AI uses these as context when generating cover letters and answering form questions.</p>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-slate-400 font-medium">Target Job Titles</label>
          <div className="flex gap-2">
            <input
              className="input-field flex-1"
              placeholder="e.g. Frontend Engineer"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { addTag('targetJobTitles', titleInput); setTitleInput(''); } }}
            />
            <button onClick={() => { addTag('targetJobTitles', titleInput); setTitleInput(''); }} className="btn-secondary text-xs">Add</button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {form.targetJobTitles.map((t, i) => (
              <span key={i} className="badge badge-applied cursor-pointer" onClick={() => removeTag('targetJobTitles', i)}>
                {t} ✕
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs text-slate-400 font-medium">Target Locations</label>
          <div className="flex gap-2">
            <input
              className="input-field flex-1"
              placeholder="e.g. Remote, US, India"
              value={locInput}
              onChange={(e) => setLocInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { addTag('targetLocations', locInput); setLocInput(''); } }}
            />
            <button onClick={() => { addTag('targetLocations', locInput); setLocInput(''); }} className="btn-secondary text-xs">Add</button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {form.targetLocations.map((t, i) => (
              <span key={i} className="badge badge-interview cursor-pointer" onClick={() => removeTag('targetLocations', i)}>
                {t} ✕
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-slate-400 font-medium">Target Salary</label>
            <input
              type="number"
              className="input-field"
              placeholder="e.g. 150000"
              value={form.targetSalary ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, targetSalary: e.target.value ? Number(e.target.value) : null }))}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-slate-400 font-medium">Currency</label>
            <select
              className="input-field"
              value={form.targetCurrency}
              onChange={(e) => setForm((f) => ({ ...f, targetCurrency: e.target.value as Currency }))}
            >
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
      </section>

      {/* Behavior */}
      <section className="glass-card p-6 flex flex-col gap-3">
        <h2 className="text-base font-semibold text-white">🛠️ Behavior</h2>
        {[
          { key: 'autoScrapeJD', label: 'Auto-detect job description on page open' },
          { key: 'showHumanFallback', label: 'Always show AI answers for review before injecting' },
        ].map(({ key, label }) => (
          <label key={key} className="flex items-center gap-3 cursor-pointer">
            <div
              onClick={() => setForm((f) => ({ ...f, [key]: !f[key as keyof AppSettings] }))}
              className={`w-10 h-5 rounded-full transition-colors flex items-center px-0.5 ${
                form[key as keyof AppSettings] ? 'bg-indigo-500' : 'bg-white/10'
              }`}
            >
              <div className={`w-4 h-4 bg-white rounded-full transition-transform shadow ${
                form[key as keyof AppSettings] ? 'translate-x-5' : 'translate-x-0'
              }`} />
            </div>
            <span className="text-sm text-slate-300">{label}</span>
          </label>
        ))}
      </section>

      {/* Developer Utilities */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-base font-semibold text-white">🔗 LinkedIn Developer Utilities</h2>
        <p className="text-xs text-slate-400">
          Extract session cookies/tokens from your active LinkedIn login session for custom scraping or external automation scripts.
        </p>

        <div className="flex flex-col gap-2.5">
          <label className="text-xs text-slate-400 font-medium">LinkedIn Session Cookie (li_at)</label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              className="input-field flex-1 font-mono text-[11px] bg-slate-900 border-white/5 text-slate-300"
              placeholder="Click fetch to read session token..."
              value={cookieVal}
            />
            <button
              onClick={fetchCookie}
              disabled={fetchingCookie}
              className="btn-secondary text-xs px-4 flex items-center justify-center min-w-24"
            >
              {fetchingCookie ? 'Reading...' : 'Fetch Token'}
            </button>
          </div>
          {cookieError && (
            <p className="text-[10px] text-red-400">⚠️ {cookieError}</p>
          )}
          {cookieVal && (
            <button
              onClick={() => {
                navigator.clipboard.writeText(cookieVal);
                setCookieCopied(true);
                setTimeout(() => setCookieCopied(false), 2000);
              }}
              className="btn-secondary text-[11px] self-start py-1 px-3"
            >
              {cookieCopied ? '✅ Copied!' : '📋 Copy Cookie'}
            </button>
          )}
        </div>
      </section>

      <button onClick={handleSave} className="btn-primary self-start px-8">
        {saved ? '✅ Saved!' : 'Save Settings'}
      </button>
    </div>
  );
}
