import { useState, useCallback } from 'react';
import { useAppStore } from '../../shared/store';
import type { UserProfile } from '../../shared/types';

export default function LinkedInPage() {
  const {
    profile,
    updateProfile,
    linkedInAuditStage,
    linkedInAuditMsg,
    linkedInSuggestions,
    linkedInSecondsRemaining,
    setLinkedInAudit
  } = useAppStore();

  const [isDragging, setIsDragging] = useState(false);

  const FUNNY_MSGS = [
    'Downloading your profile endorsement cloud…',
    'Inflating your titles to sound executive…',
    'Analyzing connections you forgot you had…',
    'Converting corporate speak to raw accomplishments…',
  ];

  async function handleFile(file: File) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'pdf') {
      setLinkedInAudit({
        linkedInAuditStage: 'error',
        linkedInAuditMsg: 'Please upload a PDF file exported from LinkedIn.',
      });
      return;
    }

    setLinkedInAudit({
      linkedInAuditStage: 'parsing',
      linkedInAuditMsg: FUNNY_MSGS[0],
      linkedInSecondsRemaining: 15,
      linkedInSuggestions: null,
    });

    let msgIdx = 0;
    const msgInterval = setInterval(() => {
      msgIdx = (msgIdx + 1) % FUNNY_MSGS.length;
      setLinkedInAudit({ linkedInAuditMsg: FUNNY_MSGS[msgIdx] });
    }, 2500);

    let secRemaining = 15;
    const timerInterval = setInterval(() => {
      if (secRemaining > 1) {
        secRemaining -= 1;
        setLinkedInAudit({ linkedInSecondsRemaining: secRemaining });
      }
    }, 1000);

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
      let text = pages.join('\n\n');
      
      // Prune corporate noise, page footers, and redundant whitespaces
      text = text.replace(/Page \d+ of \d+/gi, '');
      text = text.replace(/\s+/g, ' ');
      text = text.trim();
      
      // Limit text length to prevent context exhaustion in local LLMs
      if (text.length > 12000) {
        text = text.slice(0, 12000) + '... [TRUNCATED]';
      }

      if (!text.includes('linkedin.com/in/') && !text.includes('Contact')) {
        throw new Error('This PDF does not look like a LinkedIn Profile export. Download it by clicking "More" -> "Save to PDF" on your LinkedIn profile page.');
      }

      const res = await chrome.runtime.sendMessage({
        type: 'MERGE_LINKEDIN_PROFILE',
        payload: { linkedInText: text, currentProfile: profile },
      });

      if (!res.success) throw new Error(res.error);

      setLinkedInAudit({
        linkedInSuggestions: res.data,
        linkedInAuditStage: 'diff',
      });
    } catch (e: any) {
      setLinkedInAudit({
        linkedInAuditStage: 'error',
        linkedInAuditMsg: e.message || String(e),
      });
    } finally {
      clearInterval(msgInterval);
      clearInterval(timerInterval);
    }
  }

  async function handleMerge() {
    if (!linkedInSuggestions) return;
    const mergedProfile = { ...profile };

    if (linkedInSuggestions.summary) mergedProfile.summary = linkedInSuggestions.summary;
    if (linkedInSuggestions.skills?.length) {
      mergedProfile.skills = Array.from(new Set([...(mergedProfile.skills || []), ...(linkedInSuggestions.skills ?? [])]));
    }
    if (linkedInSuggestions.experience?.length) {
      const formattedExp = linkedInSuggestions.experience.map((e: any) => ({
        id: e.id || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        company: e.company || '',
        title: e.title || '',
        startDate: e.startDate || '',
        endDate: e.endDate || null,
        description: e.description || '',
      }));
      mergedProfile.experience = [...formattedExp, ...(mergedProfile.experience || [])];
    }
    if (linkedInSuggestions.education?.length) {
      const formattedEdu = linkedInSuggestions.education.map((edu: any) => ({
        id: edu.id || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        institution: edu.institution || '',
        degree: edu.degree || '',
        field: edu.field || '',
        startYear: Number(edu.startYear) || 0,
        endYear: edu.endYear ? Number(edu.endYear) : null,
      }));
      mergedProfile.education = [...formattedEdu, ...(mergedProfile.education || [])];
    }

    await updateProfile(mergedProfile as UserProfile);
    setLinkedInAudit({
      linkedInAuditStage: 'done',
      linkedInAuditMsg: 'LinkedIn profile details successfully merged into your master profile!',
    });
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

      {linkedInAuditStage === 'idle' && (
        <div className="bg-indigo-500/10 border border-indigo-500/20 p-4 rounded-xl text-xs text-indigo-300 leading-relaxed">
          💡 <strong>How to download:</strong> Go to your LinkedIn Profile page → Click the <strong>"More"</strong> button (below your headline) → Select <strong>"Save to PDF"</strong>. Drop that PDF file here.
        </div>
      )}

      {/* Drop Zone */}
      {(linkedInAuditStage === 'idle' || linkedInAuditStage === 'parsing' || linkedInAuditStage === 'error') && (
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => document.getElementById('liFile')?.click()}
          className={`glass-card p-10 flex flex-col items-center gap-3 cursor-pointer transition-all ${
            isDragging ? 'border-indigo-500 bg-indigo-500/10' : 'hover:border-white/20 hover:bg-white/5'
          }`}
        >
          <div className="text-4xl">{linkedInAuditStage === 'parsing' ? '⚙️' : '🔗'}</div>
          {linkedInAuditStage === 'parsing' ? (
            <>
              <div className="w-6 h-6 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
              <p className="text-sm text-indigo-300 animate-pulse text-center">{linkedInAuditMsg}</p>
              <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">
                ETA: ~{linkedInSecondsRemaining}s remaining
              </p>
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

      {linkedInAuditStage === 'error' && (
        <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          ❌ {linkedInAuditMsg}
        </div>
      )}

      {linkedInAuditStage === 'done' && (
        <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
          ✅ {linkedInAuditMsg} Check the <strong>Profile</strong> tab to view your updated dashboard.
        </div>
      )}

      {/* Suggested Suggestions Diff Display */}
      {linkedInAuditStage === 'diff' && linkedInSuggestions && (
        <div className="flex flex-col gap-4">
          <div className="glass-card p-6 flex flex-col gap-4">
            <h2 className="text-base font-semibold text-white">👀 Audit Review Suggestions</h2>
            <p className="text-xs text-slate-400">Review the differences the AI extracted from LinkedIn to merge into your current profile:</p>

            {linkedInSuggestions.summary && (
              <div className="flex flex-col gap-1 border-b border-white/5 pb-3">
                <span className="text-xs font-semibold text-indigo-400">Summary Suggestion</span>
                <p className="text-xs text-slate-300 bg-white/5 p-2.5 rounded-lg leading-relaxed">{linkedInSuggestions.summary}</p>
              </div>
            )}

            {linkedInSuggestions.skills && linkedInSuggestions.skills.length > 0 && (
              <div className="flex flex-col gap-1 border-b border-white/5 pb-3">
                <span className="text-xs font-semibold text-indigo-400">Suggested Skills to Add</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {linkedInSuggestions.skills.map((s, i) => (
                    <span key={i} className="text-[10px] font-medium bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-500/25">
                      + {s}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {linkedInSuggestions.experience && linkedInSuggestions.experience.length > 0 && (
              <div className="flex flex-col gap-2 border-b border-white/5 pb-3">
                <span className="text-xs font-semibold text-indigo-400">Suggested Experience Experience Additions</span>
                <div className="flex flex-col gap-3">
                  {linkedInSuggestions.experience.map((e, i) => (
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
            <button onClick={() => setLinkedInAudit({ linkedInAuditStage: 'idle' })} className="btn-secondary px-6">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
