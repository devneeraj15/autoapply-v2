import { useState, useEffect } from 'react';
import { useAppStore } from '../../shared/store';
import { DEFAULT_PROFILE } from '../../shared/storage';
import type { UserProfile, Experience, Education, CustomQA } from '../../shared/types';

export default function Profile() {
  const { profile, updateProfile } = useAppStore();
  const [form, setForm] = useState<UserProfile>({ ...DEFAULT_PROFILE, ...(profile ?? {}) });
  const [saved, setSaved] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [customVal, setCustomVal] = useState('');

  useEffect(() => {
    if (profile) {
      setForm({ ...DEFAULT_PROFILE, ...profile });
    }
  }, [profile]);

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
    set('experience', [
      ...form.experience,
      { id: Date.now().toString(), company: '', title: '', startDate: '', endDate: null, description: '' },
    ]);
  }

  function updateEdu(i: number, key: keyof Education, val: string | number | null) {
    const updated = [...form.education];
    updated[i] = { ...updated[i], [key]: val };
    set('education', updated);
  }

  function addEdu() {
    set('education', [
      ...form.education,
      { id: Date.now().toString(), institution: '', degree: '', field: '', startYear: 0, endYear: null, gpa: '' },
    ]);
  }

  function addQA() {
    const list = form.customQA || [];
    set('customQA', [...list, { id: Date.now().toString(), question: '', answer: '', category: 'General' }]);
  }

  function updateQA(i: number, key: keyof CustomQA, val: string) {
    const list = [...(form.customQA || [])];
    list[i] = { ...list[i], [key]: val };
    set('customQA', list);
  }

  function addCustomField() {
    if (!customKey.trim() || !customVal.trim()) return;
    set('customFields', { ...(form.customFields || {}), [customKey.trim()]: customVal.trim() });
    setCustomKey('');
    setCustomVal('');
  }

  function removeCustomField(k: string) {
    const next = { ...(form.customFields || {}) };
    delete next[k];
    set('customFields', next);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Super Info</h1>
          <p className="text-sm text-slate-400">
            Your single source of truth for every job application and web form.
          </p>
        </div>
        <button onClick={handleSave} className="btn-primary">
          {saved ? '✅ Saved!' : 'Save Super Info'}
        </button>
      </div>

      {/* Personal & Contact Info */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Identity & Contact</h2>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['firstName', 'First Name'],
              ['lastName', 'Last Name'],
              ['email', 'Email'],
              ['phone', 'Phone'],
              ['headline', 'Professional Headline'],
              ['dateOfBirth', 'Date of Birth (YYYY-MM-DD)'],
              ['nationality', 'Nationality / Citizenship'],
              ['pronouns', 'Pronouns'],
              ['gender', 'Gender'],
            ] as [keyof UserProfile, string][]
          ).map(([k, label]) => (
            <div key={k} className={k === 'headline' ? 'col-span-2' : ''}>
              <label className="text-xs text-slate-400 mb-1 block">{label}</label>
              <input
                className="input-field"
                value={(form[k] as string) || ''}
                onChange={(e) => set(k, e.target.value)}
                placeholder={label}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Full Address */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Address</h2>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['addressLine1', 'Street Address (Line 1)', true],
              ['addressLine2', 'Apt / Suite (Line 2)', true],
              ['city', 'City', false],
              ['state', 'State / Province', false],
              ['postalCode', 'Postal / ZIP Code', false],
              ['country', 'Country', false],
            ] as [keyof UserProfile, string, boolean][]
          ).map(([k, label, full]) => (
            <div key={k} className={full ? 'col-span-2' : ''}>
              <label className="text-xs text-slate-400 mb-1 block">{label}</label>
              <input
                className="input-field"
                value={(form[k] as string) || ''}
                onChange={(e) => set(k, e.target.value)}
                placeholder={label}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Links */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Links & Socials</h2>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['linkedin', 'LinkedIn URL'],
              ['github', 'GitHub URL'],
              ['portfolio', 'Portfolio URL'],
              ['website', 'Personal Website'],
              ['twitter', 'X / Twitter'],
            ] as [keyof UserProfile, string][]
          ).map(([k, label]) => (
            <div key={k} className={k === 'linkedin' ? 'col-span-2' : ''}>
              <label className="text-xs text-slate-400 mb-1 block">{label}</label>
              <input
                className="input-field"
                value={(form[k] as string) || ''}
                onChange={(e) => set(k, e.target.value)}
                placeholder={`https://…`}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Work Authorization & Job Logistics */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Work Authorization & Logistics</h2>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['workAuthorization', 'Work Authorization (e.g. US Citizen, H-1B)'],
              ['requiresSponsorship', 'Requires Visa Sponsorship? (Yes / No)'],
              ['yearsOfExperience', 'Total Years of Experience'],
              ['expectedSalary', 'Expected Salary / Compensation'],
              ['noticePeriod', 'Notice Period (e.g. 2 weeks)'],
              ['availableStartDate', 'Available Start Date'],
              ['willingToRelocate', 'Willing to Relocate? (Yes / No)'],
            ] as [keyof UserProfile, string][]
          ).map(([k, label]) => (
            <div key={k}>
              <label className="text-xs text-slate-400 mb-1 block">{label}</label>
              <input
                className="input-field"
                value={(form[k] as string) || ''}
                onChange={(e) => set(k, e.target.value)}
                placeholder={label}
              />
            </div>
          ))}
        </div>
      </section>

      {/* Summary */}
      <section className="glass-card p-6 flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Professional Summary / Bio</h2>
        <textarea
          className="input-field resize-none"
          rows={4}
          value={form.summary}
          onChange={(e) => set('summary', e.target.value)}
          placeholder="A concise summary of your background…"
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

      {/* Reusable Q&A Bank */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Reusable Q&A Bank</h2>
            <p className="text-xs text-slate-500">Save answers to common questions so you never type them twice.</p>
          </div>
          <button onClick={addQA} className="btn-secondary text-xs">+ Add Q&A</button>
        </div>
        {(form.customQA || []).map((qa, i) => (
          <div key={qa.id} className="border border-white/8 rounded-xl p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">Q&A {i + 1}</span>
              <button
                onClick={() => set('customQA', (form.customQA || []).filter((_, j) => j !== i))}
                className="text-xs text-red-400 hover:text-red-300"
              >
                Remove
              </button>
            </div>
            <input
              className="input-field text-xs"
              placeholder="Question (e.g. Why do you want to work here? / How did you hear about us?)"
              value={qa.question}
              onChange={(e) => updateQA(i, 'question', e.target.value)}
            />
            <textarea
              className="input-field resize-none text-xs"
              rows={2}
              placeholder="Your reusable answer…"
              value={qa.answer}
              onChange={(e) => updateQA(i, 'answer', e.target.value)}
            />
          </div>
        ))}
        {(!form.customQA || form.customQA.length === 0) && (
          <p className="text-xs text-slate-500">No saved Q&As yet. Add common questions or paste them in the Import Hub.</p>
        )}
      </section>

      {/* Custom Facts (Key-Value) */}
      <section className="glass-card p-6 flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Custom Facts</h2>
          <p className="text-xs text-slate-500">Any extra field-value pair (e.g. "Driver's License": "Yes", "Security Clearance": "None").</p>
        </div>
        <div className="flex gap-2">
          <input
            className="input-field w-1/3 text-xs"
            placeholder="Label (e.g. T-Shirt Size)"
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
          />
          <input
            className="input-field flex-1 text-xs"
            placeholder="Value (e.g. Large)"
            value={customVal}
            onChange={(e) => setCustomVal(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addCustomField(); }}
          />
          <button onClick={addCustomField} className="btn-secondary text-xs">Add</button>
        </div>
        <div className="flex flex-col gap-1.5">
          {Object.entries(form.customFields || {}).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between border border-white/8 rounded-lg px-3 py-1.5 text-xs">
              <span><strong className="text-slate-300">{k}:</strong> <span className="text-slate-400">{v}</span></span>
              <button onClick={() => removeCustomField(k)} className="text-red-400 hover:text-red-300">✕</button>
            </div>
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
        {form.experience.length === 0 && <p className="text-xs text-slate-500">No experience entries. Import a resume or add manually.</p>}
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
        {form.education.length === 0 && <p className="text-xs text-slate-500">No education entries. Import a resume or add manually.</p>}
      </section>

      <button onClick={handleSave} className="btn-primary self-start px-8">
        {saved ? '✅ Saved!' : 'Save Super Info'}
      </button>
    </div>
  );
}
