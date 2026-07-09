import { useState, useCallback } from 'react';
import { useAppStore } from '../../shared/store';
import type { UserProfile } from '../../shared/types';

export default function Resume() {
  const { profile, settings, updateProfile } = useAppStore();
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<'idle' | 'parsing' | 'done' | 'error'>('idle');
  const [stageMsg, setStageMsg] = useState('');

  const FUNNY_MSGS = [
    'Bribing the ATS robot…',
    'Converting "worked hard" → "spearheaded cross-functional synergies"…',
    'Decoding your employment gaps…',
    'Counting your buzzwords…',
    'Extracting your superpowers…',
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
    if (!['pdf', 'txt', 'docx', 'doc'].includes(ext ?? '')) {
      setStage('error');
      setStageMsg('Unsupported file type. Please upload a PDF, DOCX, or TXT.');
      return;
    }
    
    const isOllama = settings?.aiProvider === 'ollama';
    if (!isOllama && !settings?.apiKey) {
      setStage('error');
      setStageMsg('Add your API key in Settings before parsing a resume.');
      return;
    }

    setStage('parsing');
    startFunny();

    try {
      let text = '';
      if (ext === 'txt') {
        text = await file.text();
      } else if (ext === 'docx' || ext === 'doc') {
        const mammoth = (window as any).mammoth;
        if (!mammoth) throw new Error('Word document parser failed to load.');
        const ab = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer: ab });
        text = result.value;
      } else {
        // PDF: use globally loaded pdfjsLib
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
        text = pages.join('\n\n');
      }

      if (!text.trim()) throw new Error('Could not extract text. The file may be empty or image-based.');

      const res = await chrome.runtime.sendMessage({
        type: 'PARSE_RESUME',
        payload: { resumeText: text, settings },
      });

      if (!res.success) throw new Error(res.error);

      const parsed: Partial<UserProfile> = res.data;
      await updateProfile({
        ...(profile ?? {}),
        ...parsed,
        resumeText: text,
        resumeFileName: file.name,
      } as UserProfile);

      stopFunny();
      setStage('done');
      setStageMsg(`Parsed "${file.name}" successfully!`);
    } catch (e: unknown) {
      stopFunny();
      setStage('error');
      setStageMsg(String(e));
    }
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [settings, profile]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-white mb-1">Resume Upload</h1>
        <p className="text-sm text-slate-400">Upload your master PDF or Word resume. The AI will extract structured data into your profile.</p>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => document.getElementById('resumeFile')?.click()}
        className={`glass-card p-10 flex flex-col items-center gap-3 cursor-pointer transition-all ${
          isDragging ? 'border-indigo-500 bg-indigo-500/10' : 'hover:border-white/20 hover:bg-white/5'
        }`}
      >
        <div className="text-4xl">{stage === 'parsing' ? '⚙️' : '📄'}</div>
        {stage === 'parsing' ? (
          <>
            <div className="w-6 h-6 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
            <p className="text-sm text-indigo-300 animate-pulse text-center">{stageMsg}</p>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-white">Drop your resume here</p>
            <p className="text-xs text-slate-500">PDF, DOCX, or TXT · Max 10MB</p>
          </>
        )}
        <input id="resumeFile" type="file" accept=".pdf,.txt,.docx,.doc" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
      </div>

      {/* Status */}
      {stage === 'done' && (
        <div className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
          ✅ {stageMsg} Head to the <strong>Profile</strong> tab to review and edit the extracted data.
        </div>
      )}
      {stage === 'error' && (
        <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          ❌ {stageMsg}
        </div>
      )}

      {/* Current File */}
      {profile?.resumeFileName && (
        <div className="glass-card p-4 flex items-center gap-3">
          <div className="text-2xl">📎</div>
          <div>
            <p className="text-sm font-medium text-white">{profile.resumeFileName}</p>
            <p className="text-xs text-slate-400">Currently active resume</p>
          </div>
        </div>
      )}
    </div>
  );
}
