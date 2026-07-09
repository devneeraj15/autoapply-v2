import { useState, useEffect } from 'react';
import { useAppStore } from '../../shared/store';
import type { UserProfile, TailoredResume, ScrapedJD } from '../../shared/types';

export default function ResumeBuilder() {
  const { profile, settings } = useAppStore();
  const [activeTab, setActiveTab] = useState<'master' | 'tailored'>('master');
  const [tailoredResumes, setTailoredResumes] = useState<TailoredResume[]>([]);
  const [selectedTailoredIdx, setSelectedTailoredIdx] = useState<number>(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customMsg, setCustomMsg] = useState('Tailoring bullet points…');

  const [customJD, setCustomJD] = useState<ScrapedJD>({
    jd: '',
    jobTitle: 'Frontend Engineer',
    company: 'Stripe',
    location: 'Remote, US',
    url: '',
  });

  const LOADING_MSGS = [
    'Massaging experience verbs to satisfy the ATS algorithm…',
    'Adding statistically insignificant yet highly persuasive numbers…',
    'Rephrasing "fixed bugs" to "architected comprehensive runtime resolution frameworks"…',
    'Aligning your professional achievements with the company\'s core synergy…',
    'Almost ready... polishing the font spacing for optimum readability…'
  ];

  // Load tailored resumes from storage on mount
  useEffect(() => {
    chrome.storage.local.get('tailoredResumes', (res: any) => {
      const list = res?.tailoredResumes || [];
      setTailoredResumes(list);
      if (list.length > 0) {
        setSelectedTailoredIdx(0);
      }
    });
  }, []);

  async function handleCustomize() {
    if (!profile?.firstName) {
      setError('Please complete your profile details first.');
      return;
    }
    setLoading(true);
    setError(null);
    setCustomMsg(LOADING_MSGS[0]);
    let idx = 0;
    const interval = setInterval(() => {
      idx = (idx + 1) % LOADING_MSGS.length;
      setCustomMsg(LOADING_MSGS[idx]);
    }, 2500);

    try {
      const res = await chrome.runtime.sendMessage({
        type: 'CUSTOMIZE_RESUME',
        payload: { profile, jd: customJD },
      });
      if (!res.success) throw new Error(res.error);

      const newTailored: TailoredResume = res.data;
      const updated = [newTailored, ...tailoredResumes];
      setTailoredResumes(updated);
      setSelectedTailoredIdx(0);
      setActiveTab('tailored');
      await chrome.storage.local.set({ tailoredResumes: updated });
    } catch (e: any) {
      setError(e.message || String(e));
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  if (!profile) {
    return <div className="text-slate-400 text-sm p-6">Loading profile data...</div>;
  }

  // Active state to display
  const activeResume = activeTab === 'master' 
    ? {
        name: `${profile.firstName} ${profile.lastName}`,
        title: profile.experience[0]?.title ?? 'Frontend Developer',
        email: profile.email,
        phone: profile.phone,
        city: `${profile.city}, ${profile.country}`,
        linkedin: profile.linkedin,
        github: profile.github,
        portfolio: profile.portfolio,
        summary: profile.summary,
        experience: profile.experience,
        skills: profile.skills,
        education: profile.education
      }
    : tailoredResumes[selectedTailoredIdx] ? {
        name: `${profile.firstName} ${profile.lastName}`,
        title: tailoredResumes[selectedTailoredIdx].jobTitle,
        email: profile.email,
        phone: profile.phone,
        city: `${profile.city}, ${profile.country}`,
        linkedin: profile.linkedin,
        github: profile.github,
        portfolio: profile.portfolio,
        summary: tailoredResumes[selectedTailoredIdx].summary,
        experience: tailoredResumes[selectedTailoredIdx].experience,
        skills: tailoredResumes[selectedTailoredIdx].skills,
        education: profile.education
      } : null;

  return (
    <div className="flex flex-col gap-6 print:p-0 print:m-0 print:bg-white print:text-black">
      {/* Hide controls when printing */}
      <div className="flex flex-col gap-6 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Aesthetic Resume Builder</h1>
          <p className="text-sm text-slate-400">Preview your master resume or generate customized, JD-tailored resumes styled beautifully.</p>
        </div>

        {/* Tab Controls */}
        <div className="flex gap-4 border-b border-white/5 pb-4">
          <button 
            onClick={() => setActiveTab('master')}
            className={`pb-2 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'master' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-300'
            }`}
          >
            📄 Master Resume
          </button>
          <button 
            onClick={() => setActiveTab('tailored')}
            className={`pb-2 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'tailored' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-300'
            }`}
          >
            ✨ Custom Tailored Resumes
          </button>
        </div>

        {activeTab === 'tailored' && (
          <div className="glass-card p-6 flex flex-col gap-4">
            <h2 className="text-base font-semibold text-white">⚙️ Generate Custom Resume Version</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-slate-400 font-medium">Job Title</label>
                <input 
                  className="input-field" 
                  value={customJD.jobTitle} 
                  onChange={(e) => setCustomJD(f => ({ ...f, jobTitle: e.target.value }))}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-slate-400 font-medium">Company Name</label>
                <input 
                  className="input-field" 
                  value={customJD.company} 
                  onChange={(e) => setCustomJD(f => ({ ...f, company: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-slate-400 font-medium">Paste Job Description</label>
              <textarea 
                className="input-field min-h-24 text-xs font-mono" 
                placeholder="Paste JD bullet points here..."
                value={customJD.jd}
                onChange={(e) => setCustomJD(f => ({ ...f, jd: e.target.value }))}
              />
            </div>
            <button 
              onClick={handleCustomize}
              disabled={loading}
              className="btn-primary self-start px-6 text-xs flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating Custom Resume…
                </>
              ) : 'Tailor Bullet Points & Summary'}
            </button>

            {error && (
              <div className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5">
                ❌ {error}
              </div>
            )}

            {/* Custom Resume List */}
            {tailoredResumes.length > 0 && (
              <div className="flex flex-col gap-1.5 mt-4 border-t border-white/5 pt-4">
                <label className="text-xs text-slate-400 font-medium">Available Custom Resume Versions</label>
                <select 
                  className="input-field text-xs" 
                  value={selectedTailoredIdx}
                  onChange={(e) => setSelectedTailoredIdx(Number(e.target.value))}
                >
                  {tailoredResumes.map((r, i) => (
                    <option key={i} value={i}>{r.jobTitle} at {r.company}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-4">
          <button onClick={handlePrint} className="btn-secondary text-xs px-6 py-2">
            🖨️ Download / Print Resume (PDF)
          </button>
        </div>
      </div>

      {/* A4 Aesthetic Preview Container */}
      <div className="flex justify-center p-4 bg-slate-950/20 rounded-2xl border border-white/5 print:p-0 print:border-none print:bg-white">
        {activeResume ? (
          <div 
            id="resume-a4-page" 
            className="w-[210mm] min-h-[297mm] bg-white text-slate-800 p-[20mm] flex flex-col gap-6 shadow-2xl font-serif text-[13px] print:shadow-none print:p-[15mm] print:w-full print:min-h-0 print:text-black leading-relaxed"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            {/* Header */}
            <div className="flex flex-col items-center gap-1.5 text-center border-b pb-4 border-slate-200">
              <h1 className="text-2xl font-bold tracking-wide text-slate-900 uppercase font-sans">{activeResume.name}</h1>
              <span className="text-[12px] font-semibold text-indigo-700 tracking-wider uppercase font-sans">{activeResume.title}</span>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500 font-sans mt-1">
                {activeResume.email && <span>✉ {activeResume.email}</span>}
                {activeResume.phone && <span>☎ {activeResume.phone}</span>}
                {activeResume.city && <span>📍 {activeResume.city}</span>}
                {activeResume.linkedin && <span>🔗 LinkedIn</span>}
                {activeResume.github && <span>github.com/{activeResume.github.replace(/.*github\.com\//, '')}</span>}
                {activeResume.portfolio && <span>🌐 Portfolio</span>}
              </div>
            </div>

            {/* Summary */}
            {activeResume.summary && (
              <div className="flex flex-col gap-1">
                <h2 className="text-[12px] font-bold text-slate-900 tracking-wider uppercase border-b border-slate-200 pb-0.5 font-sans">Professional Summary</h2>
                <p className="text-[12px] text-slate-700 italic">{activeResume.summary}</p>
              </div>
            )}

            {/* Experience */}
            {activeResume.experience && activeResume.experience.length > 0 && (
              <div className="flex flex-col gap-3">
                <h2 className="text-[12px] font-bold text-slate-900 tracking-wider uppercase border-b border-slate-200 pb-0.5 font-sans">Professional Experience</h2>
                <div className="flex flex-col gap-4">
                  {activeResume.experience.map((exp, i) => (
                    <div key={i} className="flex flex-col gap-1">
                      <div className="flex justify-between items-baseline">
                        <span className="font-bold text-slate-900 text-[13px]">{exp.title}</span>
                        <span className="text-[11px] text-slate-500 font-sans">{exp.startDate} – {exp.endDate || 'Present'}</span>
                      </div>
                      <div className="text-[11px] font-bold text-indigo-700 font-sans uppercase tracking-wide">{exp.company}</div>
                      <ul className="list-disc pl-4 text-[12px] text-slate-700 mt-1 flex flex-col gap-0.5">
                        {exp.description.split('\n').filter(Boolean).map((bullet, idx) => (
                          <li key={idx} className="pl-0.5">{bullet.replace(/^-\s*/, '')}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Skills */}
            {activeResume.skills && activeResume.skills.length > 0 && (
              <div className="flex flex-col gap-1">
                <h2 className="text-[12px] font-bold text-slate-900 tracking-wider uppercase border-b border-slate-200 pb-0.5 font-sans">Core competencies & Skills</h2>
                <p className="text-[12px] text-slate-700 font-sans tracking-wide">
                  {activeResume.skills.join('  •  ')}
                </p>
              </div>
            )}

            {/* Education */}
            {activeResume.education && activeResume.education.length > 0 && (
              <div className="flex flex-col gap-2">
                <h2 className="text-[12px] font-bold text-slate-900 tracking-wider uppercase border-b border-slate-200 pb-0.5 font-sans">Education</h2>
                <div className="flex flex-col gap-2">
                  {activeResume.education.map((edu, i) => (
                    <div key={i} className="flex justify-between items-baseline">
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 text-[12px]">{edu.degree} in {edu.field}</span>
                        <span className="text-[11px] text-slate-500 font-sans">{edu.institution}</span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-sans">{edu.startYear} – {edu.endYear || 'Present'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-sm text-slate-400 py-10">No tailored resume generated yet. Generate one above.</div>
        )}
      </div>
    </div>
  );
}
