import { useState, useCallback } from 'react';
import { useAppStore } from '../../shared/store';
import type { UserProfile } from '../../shared/types';

export default function LinkedInPage() {
  const { profile, updateProfile } = useAppStore();
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<'idle' | 'parsing' | 'diff' | 'done' | 'error'>('idle');
  const [stageMsg, setStageMsg] = useState('');
  const [suggestions, setSuggestions] = useState<Partial<UserProfile> | null>(null);

  const FUNNY_MSGS = [
    'Downloading your profile endorsement cloud…',
    'Inflating your titles to sound executive…',
    'Analyzing connections you forgot you had…',
    'Converting corporate speak to raw accomplishments…',
  ];
  let msgIdx = 0;
  let msgInterval: ReturnType<typeof setInterval>;

  function startFunny() {
    setStageMsg(FUNNY_MSGS[0]);
    msgInterval = setInterval(() => {
      msgIdx = (msgIdx + 1) % FUNNY_MSGS.length;
      setStageMsg(FUNNY_MSGS[msgIdx]);
    }, 2000);
  }
  function stopFunny() { clearInterval(msgInterval); }

  async function handleFile(file: File) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'pdf') {
      setStage('error');
      setStageMsg('Please upload a PDF file exported from LinkedIn.');
      return;
    }

    setStage('parsing');
    startFunny();

    try {
      const pdfjsLib = (window as any).pdfjsLib;
      if (!pdfjsLib) throw new Error('PDF parser failed to load.');
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/lib/pdf.worker.min.js';
      const ab = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: ab }).promise;
      const pages: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const pg = await pdf.getPage(i);
        const content = await pg.getTextContent();
        pages.push(content.items.map((it: any) => it.str).join(' '));
      }
      const text = pages.join('\n\n');

      if (!text.includes('linkedin.com/in/') && !text.includes('Contact')) {
        throw new Error('This PDF does not look like a LinkedIn Profile export. Download it by clicking "More" -> "Save to PDF" on your LinkedIn profile page.');
      }

      const res = await chrome.runtime.sendMessage({
        type: 'MERGE_LINKEDIN_PROFILE',
        payload: { linkedInText: text, currentProfile: profile },
      });

      if (!res.success) throw new Error(res.error);

      setSuggestions(res.data);
      stopFunny();
      setStage('diff');
    } catch (e: any) {
      stopFunny();
      setStage('error');
      setStageMsg(e.message || String(e));
    }
  }

  async function handleMerge() {
    if (!suggestions) return;
    const mergedProfile = { ...profile };

    if (suggestions.summary) mergedProfile.summary = suggestions.summary;
    if (suggestions.skills?.length) {
      mergedProfile.skills = Array.from(new Set([...(mergedProfile.skills || []), ...(suggestions.skills ?? [])]));
    }
    if (suggestions.experience?.length) {
      mergedProfile.experience = [...(suggestions.experience ?? []), ...(mergedProfile.experience || [])];
    }
    if (suggestions.education?.length) {
      mergedProfile.education = [...(suggestions.education ?? []), ...(mergedProfile.education || [])];
    }

    await updateProfile(mergedProfile as UserProfile);
    setStage('done');
    setStageMsg('LinkedIn profile details successfully merged into your master profile!');
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [profile]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">LinkedIn Profile Auditor</h1>
        <p className="text-sm text-slate-400">Import your LinkedIn Profile PDF. The AI will audit your profile, finding missing accomplishments, skills, and projects to add.</p>
      </div>

      {stage === 'idle' && (
        <div className="bg-indigo-500/10 border border-indigo-500/20 p-4 rounded-xl text-xs text-indigo-300 leading-relaxed">
          💡 <strong>How to download:</strong> Go to your LinkedIn Profile page → Click the <strong>"More"</strong> button (below your headline) → Select <strong>"Save to PDF"</strong>. Drop that PDF file here.
        </div>
      )}

      {/* Drop Zone */}
      {(stage === 'idle' || stage === 'parsing' || stage === 'error') && (
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => document.getElementById('liFile')?.click()}
          className={`glass-card p-10 flex flex-col items-center gap-3 cursor-pointer transition-all ${
            isDragging ? 'border-indigo-500 bg-indigo-500/10' : 'hover:border-white/20 hover:bg-white/5'
          }`}
        >
          <div className="text-4xl">{stage === 'parsing' ? '⚙️' : '🔗'}</div>
          {stage === 'parsing' ? (
            <>
              <div className="w-6 h-6 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
              <p className="text-sm text-indigo-300 animate-pulse text-center">{stageMsg}</p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-white">Drop your LinkedIn Profile PDF here</p>
              <p className="text-xs text-slate-500">PDF only · Max 10MB</p>
            </>
          )}
          <input id="liFile" type="file" accept=".pdf" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
        </div>
      )}

      {stage === 'error' && (
        <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          ❌ {stageMsg}
        </div>
      )}

      {stage === 'done' && (
        <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
          ✅ {stageMsg} Check the <strong>Profile</strong> tab to view your updated dashboard.
        </div>
      )}

      {/* Suggested Suggestions Diff Display */}
      {stage === 'diff' && suggestions && (
        <div className="flex flex-col gap-4">
          <div className="glass-card p-6 flex flex-col gap-4">
            <h2 className="text-base font-semibold text-white">👀 Audit Review Suggestions</h2>
            <p className="text-xs text-slate-400">Review the differences the AI extracted from LinkedIn to merge into your current profile:</p>

            {suggestions.summary && (
              <div className="flex flex-col gap-1 border-b border-white/5 pb-3">
                <span className="text-xs font-semibold text-indigo-400">Summary Suggestion</span>
                <p className="text-xs text-slate-300 bg-white/5 p-2.5 rounded-lg leading-relaxed">{suggestions.summary}</p>
              </div>
            )}

            {suggestions.skills && suggestions.skills.length > 0 && (
              <div className="flex flex-col gap-1 border-b border-white/5 pb-3">
                <span className="text-xs font-semibold text-indigo-400">Suggested Skills to Add</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {suggestions.skills.map((s, i) => (
                    <span key={i} className="text-[10px] font-medium bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-500/25">
                      + {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {suggestions.experience && suggestions.experience.length > 0 && (
              <div className="flex flex-col gap-2 border-b border-white/5 pb-3">
                <span className="text-xs font-semibold text-indigo-400">Suggested Experience Additions</span>
                <div className="flex flex-col gap-3">
                  {suggestions.experience.map((e, i) => (
                    <div key={i} className="bg-white/5 p-3 rounded-lg border border-white/5 flex flex-col gap-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-white">{e.title}</span>
                        <span className="text-slate-400">{e.startDate} - {e.endDate || 'Present'}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-medium">{e.company}</span>
                      <p className="text-[11px] text-slate-300 whitespace-pre-line mt-1.5 leading-relaxed">{e.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button onClick={handleMerge} className="btn-primary flex-1">
              Confirm & Merge Suggestions
            </button>
            <button onClick={() => setStage('idle')} className="btn-secondary px-6">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
