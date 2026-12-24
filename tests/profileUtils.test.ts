import { describe, it, expect } from 'vitest';
import { mergeIntoProfile, matchFieldsLocally, isLinkedInExport } from '../src/shared/profileUtils';
import { DEFAULT_PROFILE } from '../src/shared/storage';
import type { FormField, UserProfile } from '../src/shared/types';

const base = (over: Partial<UserProfile> = {}): UserProfile => ({ ...structuredClone(DEFAULT_PROFILE), ...over });

const field = (over: Partial<FormField>): FormField => ({
  key: over.key ?? over.id ?? over.name ?? 'k',
  id: '', name: '', type: 'text', label: '', placeholder: '', required: false,
  ...over,
});

describe('mergeIntoProfile', () => {
  it('fills empty scalars but never overwrites populated ones', () => {
    const cur = base({ firstName: 'Asha', email: 'asha@old.dev' });
    const out = mergeIntoProfile(cur, { firstName: 'Someone', email: 'new@x.dev', city: ' Pune ', phone: '   ' });
    expect(out.firstName).toBe('Asha');
    expect(out.email).toBe('asha@old.dev');
    expect(out.city).toBe('Pune');
    expect(out.phone).toBe('');
  });

  it('replaces summary only when the new one is substantially longer', () => {
    const cur = base({ summary: 'Short bio.' });
    expect(mergeIntoProfile(cur, { summary: 'Short bio, a bit more.' }).summary).toBe('Short bio.');
    const long = 'A'.repeat(80);
    expect(mergeIntoProfile(cur, { summary: long }).summary).toBe(long);
  });

  it('merges multiple sources and dedupes skills, languages, experience, education, certs, projects, Q&A', () => {
    let p = base();
    const resume: Partial<UserProfile> = {
      skills: ['TypeScript', 'React'],
      languages: ['English'],
      experience: [{ id: '', company: 'Acme', title: 'Engineer', startDate: '2020-01', endDate: null, description: '' }],
      education: [{ id: '', institution: 'IIT', degree: 'BTech', field: 'CS', startYear: 2015, endYear: 2019 }],
      certifications: [{ id: '', name: 'AWS SAA', issuer: 'AWS' }],
      projects: [{ id: '', name: 'AutoApply', description: 'x' }],
      customQA: [{ id: '', question: 'Why us?', answer: 'Mission' }],
    };
    const linkedin: Partial<UserProfile> = {
      skills: ['typescript', ' REACT ', 'Go', '', null as unknown as string, 42 as unknown as string],
      languages: ['english', 'Hindi'],
      experience: [
        { id: '', company: 'ACME', title: 'engineer', startDate: '', endDate: null, description: 'dup' },
        { id: '', company: 'Beta', title: 'Lead', startDate: '', endDate: null, description: '' },
        { id: '', company: 'Beta', title: 'Lead', startDate: '', endDate: null, description: 'dup in same batch' },
        { id: '', company: '', title: '', startDate: '', endDate: null, description: 'empty' },
      ],
      education: [{ id: '', institution: 'iit', degree: 'btech', field: '', startYear: 0, endYear: 0 }],
      certifications: [{ id: '', name: 'aws saa', issuer: '' }, { id: '', name: '', issuer: 'x' }],
      projects: [{ id: '', name: 'autoapply', description: '' }, { id: '', name: 'Other', description: '' }],
      customQA: [
        { id: '', question: 'why us?', answer: 'Different' },
        { id: '', question: 'Notice?', answer: '' },
        { id: '', question: 'Notice period?', answer: '30 days' },
      ],
    };
    p = mergeIntoProfile(p, resume);
    p = mergeIntoProfile(p, linkedin);

    expect(p.skills).toEqual(['TypeScript', 'React', 'Go', '42']);
    expect(p.languages).toEqual(['English', 'Hindi']);
    expect(p.experience.map((e) => e.company)).toEqual(['Acme', 'Beta']);
    expect(p.experience.every((e) => e.id)).toBe(true);
    expect(p.education).toHaveLength(1);
    expect(p.certifications?.map((c) => c.name)).toEqual(['AWS SAA']);
    expect(p.projects?.map((x) => x.name)).toEqual(['AutoApply', 'Other']);
    expect(p.customQA?.map((q) => q.answer)).toEqual(['Mission', '30 days']);
  });

  it('keeps existing customFields values and adds new keys', () => {
    const cur = base({ customFields: { 'T-shirt size': 'M' } });
    const out = mergeIntoProfile(cur, {
      customFields: { 'T-shirt size': 'XL', 'Blood group': 'O+', Empty: '', Age: 30 as unknown as string },
    });
    expect(out.customFields).toEqual({ 'T-shirt size': 'M', 'Blood group': 'O+', Age: '30' });
  });

  it('survives malformed LLM output (null / wrong types)', () => {
    const bad = { skills: null, experience: 'oops', education: [null], customQA: [{}], customFields: null } as unknown as Partial<UserProfile>;
    expect(() => mergeIntoProfile(base(), bad)).not.toThrow();
    expect(() => mergeIntoProfile(base(), null as unknown as Partial<UserProfile>)).not.toThrow();
  });

  it('records the import source and sets resumeText for the first resume only', () => {
    const src = { name: 'cv.pdf', sourceType: 'resume' as const, charCount: 5, rawText: 'hello' };
    const once = mergeIntoProfile(base(), {}, src);
    expect(once.importedSources).toHaveLength(1);
    expect(once.resumeText).toBe('hello');
    const twice = mergeIntoProfile(once, {}, { ...src, rawText: 'second' });
    expect(twice.importedSources).toHaveLength(2);
    expect(twice.resumeText).toBe('hello');
  });

  it('round-trips a full JSON backup losslessly into an empty profile', () => {
    const full = base({
      firstName: 'Asha', lastName: 'Rao', email: 'a@x.dev', phone: '+91 99', addressLine1: '1 Main St',
      city: 'Pune', state: 'MH', postalCode: '411001', country: 'India', linkedin: 'li', github: 'gh',
      portfolio: 'pf', summary: 'Bio', workAuthorization: 'Citizen', resumeText: 'RAW', resumeFileName: 'cv.pdf',
      skills: ['TS'], languages: ['English'],
      experience: [{ id: 'e1', company: 'Acme', title: 'Eng', startDate: '2020-01', endDate: null, description: 'd' }],
      education: [{ id: 'ed1', institution: 'IIT', degree: 'BTech', field: 'CS', startYear: 2015, endYear: 2019, gpa: '9' }],
      certifications: [{ id: 'c1', name: 'AWS', issuer: 'AWS' }],
      projects: [{ id: 'p1', name: 'P', description: 'd', technologies: ['ts'] }],
      customQA: [{ id: 'q1', question: 'Why us?', answer: 'Mission', category: 'General' }],
      customFields: { Shirt: 'M' },
      importedSources: [{ id: 's1', name: 'cv.pdf', sourceType: 'resume', importedAt: '2026-01-01T00:00:00Z', charCount: 3, rawText: 'RAW' }],
    });
    const restored = mergeIntoProfile(base(), JSON.parse(JSON.stringify(full)));
    expect(restored).toEqual(full);
    // Re-importing the same backup again is idempotent
    expect(mergeIntoProfile(restored, JSON.parse(JSON.stringify(full)))).toEqual(full);
  });
});

describe('matchFieldsLocally', () => {
  const profile = base({
    firstName: 'Asha', lastName: 'Rao', email: 'asha@x.dev', phone: '+91 9999',
    addressLine1: '1 Main St', addressLine2: 'Apt 4', city: 'Pune', state: 'MH', postalCode: '411001', country: 'India',
    linkedin: 'https://linkedin.com/in/asha', github: 'https://github.com/asha', portfolio: 'https://asha.dev',
    workAuthorization: 'Yes', requiresSponsorship: 'No',
    customQA: [{ id: '1', question: 'Why do you want to work here?', answer: 'Because of the mission.' }],
    customFields: { 'T-shirt size': 'M', id: 'SHOULD-NOT-MATCH' },
  });

  it('maps standard identity and contact fields', () => {
    const m = matchFieldsLocally([
      field({ key: 'a', label: 'First Name' }),
      field({ key: 'b', name: 'last_name' }),
      field({ key: 'c', label: 'Name', name: 'name', id: 'name' }),
      field({ key: 'd', autocomplete: 'email' }),
      field({ key: 'e', label: 'Mobile number' }),
      field({ key: 'f', label: 'LinkedIn Profile' }),
      field({ key: 'g', label: 'GitHub' }),
      field({ key: 'h', label: 'Portfolio' }),
      field({ key: 'i', autocomplete: 'given-name' }),
      field({ key: 'j', autocomplete: 'tel' }),
    ], profile);
    expect(m).toEqual({
      a: 'Asha', b: 'Rao', c: 'Asha Rao', d: 'asha@x.dev', e: '+91 9999',
      f: 'https://linkedin.com/in/asha', g: 'https://github.com/asha', h: 'https://asha.dev',
      i: 'Asha', j: '+91 9999',
    });
  });

  it('maps the full address', () => {
    const m = matchFieldsLocally([
      field({ key: 'a1', autocomplete: 'address-line1' }),
      field({ key: 'a2', label: 'Address Line 2' }),
      field({ key: 'c', label: 'City' }),
      field({ key: 's', label: 'State / Province' }),
      field({ key: 'z', label: 'ZIP / Postal Code' }),
      field({ key: 'co', autocomplete: 'country' }),
      field({ key: 'l2', autocomplete: 'address-level2' }),
    ], profile);
    expect(m).toEqual({ a1: '1 Main St', a2: 'Apt 4', c: 'Pune', s: 'MH', z: '411001', co: 'India', l2: 'Pune' });
  });

  it('maps work authorization and sponsorship', () => {
    const m = matchFieldsLocally([
      field({ key: 'w', label: 'Are you legally authorized to work in this country?' }),
      field({ key: 'v', label: 'Will you require visa sponsorship?' }),
    ], profile);
    expect(m).toEqual({ w: 'Yes', v: 'No' });
  });

  it('uses customQA and customFields, ignoring too-short keys and labels', () => {
    const m = matchFieldsLocally([
      field({ key: 'q', label: 'Why do you want to work here?' }),
      field({ key: 't', label: 'T-shirt size (for swag)' }),
      field({ key: 'x', label: 'Favourite colour', id: 'fav_id' }),
      field({ key: 'n', label: 'Here' }),
    ], profile);
    expect(m.q).toBe('Because of the mission.');
    expect(m.t).toBe('M');
    expect(m.x).toBeUndefined();
    expect(m.n).toBeUndefined();
  });

  it('falls back on input type email/tel and skips unknown or empty-profile fields', () => {
    const m = matchFieldsLocally([
      field({ key: 'e', type: 'email', label: 'Contact' }),
      field({ key: 't', type: 'tel', label: 'Reach me' }),
      field({ key: 'u', label: 'Something unrelated' }),
      field({ key: 'blank' }),
    ], profile);
    expect(m).toEqual({ e: 'asha@x.dev', t: '+91 9999' });
    expect(matchFieldsLocally([field({ key: 'g', label: 'Gender' })], profile)).toEqual({});
  });
});

describe('isLinkedInExport', () => {
  it('recognises the LinkedIn "Save to PDF" layout, even when the URL wraps', () => {
    expect(isLinkedInExport('Contact asha@example.com www.linkedin.com/in/asha- kulkarni-demo (LinkedIn) Top Skills SQL')).toBe(true);
    expect(isLinkedInExport('  Contact\nTop Skills\nSQL\nAsha Kulkarni\nExperience')).toBe(true);
  });

  it('does not treat a resume that links to LinkedIn as an export', () => {
    expect(isLinkedInExport('Asha Kulkarni asha@example.com linkedin.com/in/asha Experience Data Analyst')).toBe(false);
    expect(isLinkedInExport('My Profile Contact: asha@example.com Experience Brightcart')).toBe(false);
  });
});
