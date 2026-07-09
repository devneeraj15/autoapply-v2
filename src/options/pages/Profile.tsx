import { useState } from 'react';
import { useAppStore } from '../../shared/store';
import type { UserProfile, Experience, Education } from '../../shared/types';

export default function Profile() {
  const { profile, updateProfile } = useAppStore();
  const [form, setForm] = useState<UserProfile>(profile ?? {
    firstName: '', lastName: '', email: '', phone: '', city: '', country: '',
    linkedin: '', github: '', portfolio: '', summary: '', skills: [],
    experience: [], education: [], resumeText: '', resumeFileName: '',
  });
  const [saved, setSaved] = useState(false);
  const [skillInput, setSkillInput] = useState('');

  const set = (key: keyof UserProfile, val: unknown) => setForm((f) => ({ ...f, [key]: val }));

  async function handleSave() {
    await updateProfile(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function addSkill(s: string) {
    if (!s.trim() || form.skills.includes(s.trim())) return;
    set('skills', [...form.skills, s.trim()]);
    setSkillInput('');
  }

  function updateExp(i: number, key: keyof Experience, val: string | null) {
    const updated = [...form.experience];
    updated[i] = { ...updated[i], [key]: val };
    set('experience', updated);
  }

  function addExp() {
    set('experience', [...form.experience, {
      id: Date.now().toString(), company: '', title: '', startDate: '', endDate: null, description: '',
    }]);
  }

  function updateEdu(i: number, key: keyof Education, val: string | number | null) {
    const updated = [...form.education];
    updated[i] = { ...updated[i], [key]: val };
    set('education', updated);
  }

  function addEdu() {
    set('education', [...form.education, {
      id: Date.now().toString(), institution: '', degree: '', field: '', startYear: 0, endYear: null, gpa: '',
    }]);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Profile</h1>
          <p className="text-sm text-slate-400">This is the ground truth sent to the AI. Review and correct any extracted data.</p>
        </div>
        <button onClick={handleSave} className="btn-primary">
          {saved ? '✅ Saved!' : 'Save Profile'}
        </button>
      </div>

      {/* Personal Info */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Personal Info</h2>
        <div className="grid grid-cols-2 gap-3">
          {(['firstName','lastName','email','phone','city','country','linkedin','github','portfolio'] as (keyof UserProfile)[]).map((k) => (
            <div key={k} className={k === 'linkedin' || k === 'github' || k === 'portfolio' ? 'col-span-2' : ''}>
              <label className="text-xs text-slate-400 mb-1 block capitalize">{k.replace(/([A-Z])/g, ' $1')}</label>
              <input
                className="input-field"
                value={(form[k] as string) || ''}
                onChange={(e) => set(k, e.target.value)}
                placeholder={k}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Summary */}
      <section className="glass-card p-6 flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Professional Summary</h2>
        <textarea
          className="input-field resize-none"
          rows={4}
          value={form.summary}
          onChange={(e) => set('summary', e.target.value)}
          placeholder="A concise summary of your professional background…"
        />
      </section>

      {/* Skills */}
      <section className="glass-card p-6 flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Skills</h2>
        <div className="flex gap-2">
          <input
            className="input-field flex-1"
            placeholder="Add a skill…"
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addSkill(skillInput); }}
          />
          <button onClick={() => addSkill(skillInput)} className="btn-secondary text-xs">Add</button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {form.skills.map((s, i) => (
            <span
              key={i}
              onClick={() => set('skills', form.skills.filter((_, j) => j !== i))}
              className="badge badge-applied cursor-pointer hover:opacity-70"
            >
              {s} ✕
            </span>
          ))}
        </div>
      </section>

      {/* Experience */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Experience</h2>
          <button onClick={addExp} className="btn-secondary text-xs">+ Add</button>
        </div>
        {form.experience.map((exp, i) => (
          <div key={exp.id} className="border border-white/8 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">Entry {i + 1}</span>
              <button onClick={() => set('experience', form.experience.filter((_, j) => j !== i))} className="text-xs text-red-400 hover:text-red-300">Remove</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs text-slate-400 mb-1 block">Job Title</label><input className="input-field" value={exp.title} onChange={(e) => updateExp(i, 'title', e.target.value)} /></div>
              <div><label className="text-xs text-slate-400 mb-1 block">Company</label><input className="input-field" value={exp.company} onChange={(e) => updateExp(i, 'company', e.target.value)} /></div>
              <div><label className="text-xs text-slate-400 mb-1 block">Start (YYYY-MM)</label><input className="input-field" value={exp.startDate} onChange={(e) => updateExp(i, 'startDate', e.target.value)} /></div>
              <div><label className="text-xs text-slate-400 mb-1 block">End (or leave blank)</label><input className="input-field" value={exp.endDate ?? ''} placeholder="Present" onChange={(e) => updateExp(i, 'endDate', e.target.value || null)} /></div>
            </div>
            <div><label className="text-xs text-slate-400 mb-1 block">Description / Bullet Points</label>
              <textarea className="input-field resize-none" rows={3} value={exp.description} onChange={(e) => updateExp(i, 'description', e.target.value)} />
            </div>
          </div>
        ))}
        {form.experience.length === 0 && <p className="text-xs text-slate-500">No experience entries. Upload a resume or add manually.</p>}
      </section>

      {/* Education */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Education</h2>
          <button onClick={addEdu} className="btn-secondary text-xs">+ Add</button>
        </div>
        {form.education.map((edu, i) => (
          <div key={edu.id} className="border border-white/8 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">Entry {i + 1}</span>
              <button onClick={() => set('education', form.education.filter((_, j) => j !== i))} className="text-xs text-red-400 hover:text-red-300">Remove</button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className="text-xs text-slate-400 mb-1 block">Institution</label><input className="input-field" value={edu.institution} onChange={(e) => updateEdu(i, 'institution', e.target.value)} /></div>
              <div><label className="text-xs text-slate-400 mb-1 block">Degree</label><input className="input-field" value={edu.degree} onChange={(e) => updateEdu(i, 'degree', e.target.value)} /></div>
              <div><label className="text-xs text-slate-400 mb-1 block">Field / Major</label><input className="input-field" value={edu.field} onChange={(e) => updateEdu(i, 'field', e.target.value)} /></div>
              <div><label className="text-xs text-slate-400 mb-1 block">Start Year</label><input type="number" className="input-field" value={edu.startYear || ''} onChange={(e) => updateEdu(i, 'startYear', Number(e.target.value))} /></div>
              <div><label className="text-xs text-slate-400 mb-1 block">End Year</label><input type="number" className="input-field" value={edu.endYear ?? ''} placeholder="Present" onChange={(e) => updateEdu(i, 'endYear', e.target.value ? Number(e.target.value) : null)} /></div>
            </div>
          </div>
        ))}
        {form.education.length === 0 && <p className="text-xs text-slate-500">No education entries. Upload a resume or add manually.</p>}
      </section>

      <button onClick={handleSave} className="btn-primary self-start px-8">
        {saved ? '✅ Saved!' : 'Save Profile'}
      </button>
    </div>
  );
}
