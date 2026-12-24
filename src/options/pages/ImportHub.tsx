import { useState, useCallback } from 'react';
import { useAppStore } from '../../shared/store';
import { DEFAULT_PROFILE } from '../../shared/storage';
import { mergeIntoProfile, isLinkedInExport } from '../../shared/profileUtils';
import type { UserProfile } from '../../shared/types';

export default function ImportHub({ onNavigateToProfile }: { onNavigateToProfile?: () => void }) {
  const { profile, settings, updateProfile } = useAppStore();
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<'idle' | 'parsing' | 'done' | 'error'>('idle');
  const [stageMsg, setStageMsg] = useState('');
  const [rawNotes, setRawNotes] = useState('');
  const [notesLabel, setNotesLabel] = useState('Personal Notes & FAQs');

  const currentProfile: UserProfile = { ...DEFAULT_PROFILE, ...(profile ?? {}) };

  async function extractTextFromFile(file: File): Promise<string> {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'txt' || ext === 'md' || ext === 'json') {
      return await file.text();
    }
    if (ext === 'docx' || ext === 'doc') {
      const mammoth = (window as any).mammoth;
      if (!mammoth) throw new Error('Word document parser failed to load.');
      const ab = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer: ab });
      return result.value;
    }
    if (ext === 'pdf') {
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
      return pages.join('\n\n');
    }
    throw new Error(`Unsupported file type ".${ext}". Use PDF, DOCX, TXT, MD, or JSON.`);
  }

  function ensureAiConfigured() {
    const isOllama = settings?.aiProvider === 'ollama';
    if (!isOllama && !settings?.apiKey) {
      throw new Error('Add your AI API key in Settings first (or import a JSON backup).');
    }
  }

  async function handleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length) return;

    setStage('parsing');
    setStageMsg(`Importing ${files.length} file${files.length > 1 ? 's' : ''}…`);

    let workingProfile = currentProfile;
    let importedCount = 0;

    try {
      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase();
        setStageMsg(`Reading "${file.name}"…`);
        const text = await extractTextFromFile(file);

        if (!text.trim()) {
          throw new Error(`"${file.name}" appears empty or image-based.`);
        }

        // Direct JSON Super Info import (no AI required)
        if (ext === 'json') {
          const parsedJson = JSON.parse(text) as Partial<UserProfile>;
          workingProfile = mergeIntoProfile(workingProfile, parsedJson, {
            name: file.name,
            sourceType: 'json',
            charCount: text.length,
            rawText: text.slice(0, 4000),
          });
          importedCount++;
          continue;
        }

        ensureAiConfigured();

        const isLinkedIn = isLinkedInExport(text);

        setStageMsg(
          isLinkedIn
            ? `Extracting LinkedIn profile from "${file.name}"…`
            : `Extracting structured info from "${file.name}"…`
        );

        const res = await chrome.runtime.sendMessage(
          isLinkedIn
            ? {
                type: 'MERGE_LINKEDIN_PROFILE',
                payload: { linkedInText: text.slice(0, 12000), currentProfile: workingProfile },
              }
            : {
                type: 'PARSE_RESUME',
                payload: { resumeText: text },
              }
        );

        if (!res?.success) throw new Error(res?.error || `Failed to parse ${file.name}`);

        workingProfile = mergeIntoProfile(workingProfile, res.data as Partial<UserProfile>, {
          name: file.name,
          sourceType: isLinkedIn ? 'linkedin' : 'resume',
          charCount: text.length,
          rawText: text,
        });
        importedCount++;
      }

      await updateProfile(workingProfile);
      setStage('done');
      setStageMsg(`Merged ${importedCount} file${importedCount > 1 ? 's' : ''} into your Super Info!`);
    } catch (e: unknown) {
      setStage('error');
      setStageMsg(e instanceof Error ? e.message : String(e));
    }
  }

  async function handlePasteImport() {
    if (!rawNotes.trim()) return;
    setStage('parsing');
    setStageMsg('Extracting structured info, Q&As, and facts…');

    try {
      ensureAiConfigured();
      const res = await chrome.runtime.sendMessage({
        type: 'PARSE_UNSTRUCTURED_INFO',
        payload: { rawText: rawNotes, sourceName: notesLabel || 'Pasted Notes' },
      });
      if (!res?.success) throw new Error(res?.error || 'Failed to parse notes.');

      const merged = mergeIntoProfile(currentProfile, res.data as Partial<UserProfile>, {
        name: notesLabel.trim() || 'Pasted Notes',
        sourceType: 'notes',
        charCount: rawNotes.length,
        rawText: rawNotes,
      });
      await updateProfile(merged);
      setRawNotes('');
      setStage('done');
      setStageMsg('Extracted and merged into your Super Info!');
    } catch (e: unknown) {
      setStage('error');
      setStageMsg(e instanceof Error ? e.message : String(e));
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(currentProfile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `super-info-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleRemoveSource(id: string) {
    const updated: UserProfile = {
      ...currentProfile,
      importedSources: (currentProfile.importedSources || []).filter((s) => s.id !== id),
    };
    await updateProfile(updated);
  }

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files?.length) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [settings, profile]
  );

  const sources = currentProfile.importedSources || [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Import Hub</h1>
          <p className="text-sm text-slate-400">
            Drop all your data in one place — resumes, LinkedIn PDFs, notes, FAQs, or JSON backups. Everything smart-merges into your single Super Info profile.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button onClick={handleExportJson} className="btn-secondary text-xs">
            Export JSON
          </button>
          {onNavigateToProfile && (
            <button onClick={onNavigateToProfile} className="btn-primary text-xs">
              View Super Info →
            </button>
          )}
        </div>
      </div>

      {/* LinkedIn-first start */}
      <section className="glass-card p-5 grid grid-cols-2 gap-5">
        <div>
          <p className="text-sm font-semibold text-white">1. Start with your LinkedIn profile</p>
          <p className="text-xs text-slate-400 mt-1">
            On your profile, choose “Save to PDF”, then drop the file below. It brings in your name, work history, education and skills.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-white">2. Add what a profile doesn’t hold</p>
          <p className="text-xs text-slate-400 mt-1">
            Paste your notice period, work authorization and answers you reuse. They are saved in this browser and shared only with the AI provider you choose.
          </p>
        </div>
      </section>

      {/* Multi-file Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`glass-card p-8 flex flex-col items-center justify-center gap-3 border-2 border-dashed transition-all cursor-pointer ${
          isDragging ? 'border-indigo-400 bg-indigo-500/10' : 'border-white/15 hover:border-indigo-500/50'
        }`}
        onClick={() => document.getElementById('hub-file-input')?.click()}
      >
        <input
          id="hub-file-input"
          type="file"
          multiple
          accept=".pdf,.docx,.doc,.txt,.md,.json"
          className="hidden"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
        <div className="text-4xl">📥</div>
        <div className="text-center">
          <p className="text-sm font-semibold text-white">Drop Resumes, LinkedIn PDFs, Docs, or JSON Backups</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Supports multiple files at once (.pdf, .docx, .txt, .md, .json) — smart-merges without overwriting
          </p>
        </div>
      </div>

      {/* Paste Anything Box */}
      <section className="glass-card p-6 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-200">Paste Any Info, Bio, or Q&As</h2>
            <p className="text-xs text-slate-400">
              Paste your address, work authorization, visa status, project notes, or answers to common questions.
            </p>
          </div>
          <input
            className="input-field w-48 text-xs"
            value={notesLabel}
            onChange={(e) => setNotesLabel(e.target.value)}
            placeholder="Source label"
          />
        </div>
        <textarea
          className="input-field resize-y text-xs"
          rows={5}
          value={rawNotes}
          onChange={(e) => setRawNotes(e.target.value)}
          placeholder="Example: I am authorized to work in the US without sponsorship. Notice period is 2 weeks. My address is 123 Main St, Austin, TX 78701. Answer for 'Why this company?': I love building developer tools..."
        />
        <div className="flex justify-end">
          <button
            onClick={handlePasteImport}
            disabled={!rawNotes.trim() || stage === 'parsing'}
            className="btn-primary text-xs disabled:opacity-40"
          >
            Extract & Merge into Super Info
          </button>
        </div>
      </section>

      {/* Status */}
      {stage === 'parsing' && (
        <div className="glass-card p-4 flex items-center gap-3">
          <div className="w-5 h-5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin shrink-0" />
          <p className="text-sm text-indigo-300">{stageMsg}</p>
        </div>
      )}
      {stage === 'done' && (
        <div className="glass-card p-4 border-emerald-500/30 bg-emerald-500/5 flex items-center justify-between gap-3">
          <p className="text-sm text-emerald-300">✅ {stageMsg}</p>
          {onNavigateToProfile && (
            <button onClick={onNavigateToProfile} className="btn-secondary text-xs">
              Review Super Info
            </button>
          )}
        </div>
      )}
      {stage === 'error' && (
        <div className="glass-card p-4 border-red-500/30 bg-red-500/5">
          <p className="text-sm text-red-400">⚠️ {stageMsg}</p>
        </div>
      )}

      {/* Imported Sources */}
      <section className="glass-card p-6 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Imported Sources ({sources.length})
          </h2>
        </div>
        {sources.length === 0 ? (
          <p className="text-xs text-slate-500">
            No sources imported yet. Upload a file or paste notes above to build your Super Info.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {sources.map((src) => (
              <div key={src.id} className="flex items-center justify-between border border-white/8 rounded-xl px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{src.name}</p>
                  <p className="text-xs text-slate-500">
                    {src.sourceType.toUpperCase()} · {src.charCount.toLocaleString()} chars · {new Date(src.importedAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={() => handleRemoveSource(src.id)}
                  className="text-xs text-red-400 hover:text-red-300 shrink-0 ml-3"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
