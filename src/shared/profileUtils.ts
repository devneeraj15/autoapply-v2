import type {
  UserProfile,
  FormField,
  Experience,
  Education,
  Certification,
  Project,
  CustomQA,
  ImportedSource,
} from './types';

const lc = (v: unknown): string => (typeof v === 'string' ? v.trim().toLowerCase() : '');
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * True only for LinkedIn's own "Save to PDF" export. A normal resume that merely
 * links to a LinkedIn profile must go through the resume parser instead.
 */
export function isLinkedInExport(text: string): boolean {
  const flat = text.replace(/\s+/g, ' ').trim();
  const labelledUrl = /linkedin\.com\/in\/.{1,120}?\(LinkedIn\)/i.test(flat);
  const sidebar = /^Contact\b/.test(flat) && /\bTop Skills\b/.test(flat);
  return labelledUrl || sidebar;
}

function dedupeStrings(items: unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (typeof item !== 'string' && typeof item !== 'number') continue;
    const trimmed = String(item).trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  return out;
}

/** Appends incoming items whose dedupe key is new (also dedupes within the incoming batch). */
function mergeList<T extends { id?: string }>(
  existing: unknown,
  incoming: unknown,
  keyOf: (item: T) => string
): T[] {
  const base = arr<T>(existing);
  const keys = new Set(base.map((x) => (x && typeof x === 'object' ? keyOf(x) : '')));
  const out = [...base];
  for (const item of arr<T>(incoming)) {
    if (!item || typeof item !== 'object') continue;
    const key = keyOf(item);
    if (!key.replace(/\|/g, '') || keys.has(key)) continue;
    keys.add(key);
    out.push({ ...item, id: item.id || uid() });
  }
  return out;
}

/**
 * Intelligently merges newly extracted profile data into the existing Super Info profile
 * without wiping out previously imported information.
 */
export function mergeIntoProfile(
  current: UserProfile,
  incoming: Partial<UserProfile>,
  source?: Omit<ImportedSource, 'id' | 'importedAt'>
): UserProfile {
  const next: UserProfile = { ...current };
  incoming = incoming && typeof incoming === 'object' ? incoming : {};

  const scalarKeys: (keyof UserProfile)[] = [
    'firstName', 'lastName', 'email', 'phone',
    'addressLine1', 'addressLine2', 'city', 'state', 'postalCode', 'country',
    'linkedin', 'github', 'portfolio', 'website', 'twitter',
    'headline', 'summary', 'dateOfBirth', 'nationality', 'gender', 'pronouns',
    'workAuthorization', 'requiresSponsorship', 'noticePeriod',
    'availableStartDate', 'expectedSalary', 'willingToRelocate', 'yearsOfExperience',
    'resumeFileName', 'resumeText',
  ];

  for (const k of scalarKeys) {
    const incomingVal = incoming[k];
    const currentVal = current[k];
    if (typeof incomingVal === 'string' && incomingVal.trim()) {
      if (typeof currentVal !== 'string' || !currentVal.trim()) {
        (next as unknown as Record<string, unknown>)[k] = incomingVal.trim();
      } else if (k === 'summary' && incomingVal.trim().length > currentVal.trim().length + 40) {
        (next as unknown as Record<string, unknown>)[k] = incomingVal.trim();
      }
    }
  }

  // Merge skills & languages
  next.skills = dedupeStrings([...arr(current.skills), ...arr(incoming.skills)]);
  next.languages = dedupeStrings([...arr(current.languages), ...arr(incoming.languages)]);

  next.experience = mergeList<Experience>(current.experience, incoming.experience, (e) => `${lc(e.company)}|${lc(e.title)}`);
  next.education = mergeList<Education>(current.education, incoming.education, (e) => `${lc(e.institution)}|${lc(e.degree)}`);
  next.certifications = mergeList<Certification>(current.certifications, incoming.certifications, (c) => lc(c.name));
  next.projects = mergeList<Project>(current.projects, incoming.projects, (p) => lc(p.name));
  next.customQA = mergeList<CustomQA>(
    current.customQA,
    arr<CustomQA>(incoming.customQA).filter((q) => lc(q?.question) && lc(q?.answer)),
    (q) => lc(q.question)
  );

  // Merge customFields: existing non-empty values win, new keys are added
  const mergedFields: Record<string, string> = { ...(current.customFields || {}) };
  const incomingFields = incoming.customFields && typeof incoming.customFields === 'object' ? incoming.customFields : {};
  for (const [k, v] of Object.entries(incomingFields)) {
    const key = k.trim();
    const val = v === null || v === undefined || typeof v === 'object' ? '' : String(v).trim();
    if (!key || !val) continue;
    if (!mergedFields[key]?.trim()) mergedFields[key] = val;
  }
  next.customFields = mergedFields;

  // Carry over imported sources from a JSON backup (dedupe by id)
  const sources = [...arr<ImportedSource>(current.importedSources)];
  const sourceIds = new Set(sources.map((s) => s?.id));
  for (const s of arr<ImportedSource>(incoming.importedSources)) {
    if (s?.id && !sourceIds.has(s.id)) {
      sources.push(s);
      sourceIds.add(s.id);
    }
  }
  next.importedSources = sources;

  // Record imported source & keep combined resumeText
  if (source && source.rawText.trim()) {
    const entry: ImportedSource = {
      ...source,
      id: uid(),
      importedAt: new Date().toISOString(),
    };
    next.importedSources = [entry, ...sources];
    if (source.sourceType === 'resume' && !next.resumeText?.trim()) {
      next.resumeText = source.rawText;
    }
  }

  return next;
}

/**
 * Deterministic, zero-latency local form matcher for standard & custom fields.
 * Works on any website (job postings, signups, applications, forms) without an LLM call.
 */
export function matchFieldsLocally(
  fields: FormField[],
  profile: UserProfile
): Record<string, string> {
  const mapping: Record<string, string> = {};
  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
  const currentExp = profile.experience?.[0];
  const latestEdu = profile.education?.[0];

  const rules: Array<{ test: RegExp; value: () => string | undefined }> = [
    // Question-style rules first: "authorized to work in this country?" must not hit the country rule.
    { test: /\bwork[\s_-]*auth|\bauthori[sz]ed[\s_-]*to[\s_-]*work\b|\beligible[\s_-]*to[\s_-]*work\b/, value: () => profile.workAuthorization },
    { test: /\bsponsorship\b|\bvisa\b/, value: () => profile.requiresSponsorship },
    { test: /\bfirst[\s_-]*name\b|\bgiven[\s_-]*name\b|\bfname\b/, value: () => profile.firstName },
    { test: /\blast[\s_-]*name\b|\bfamily[\s_-]*name\b|\bsurname\b|\blname\b/, value: () => profile.lastName },
    { test: /\bfull[\s_-]*name\b|\byour[\s_-]*name\b|^name$/, value: () => fullName },
    { test: /\be-?mail\b/, value: () => profile.email },
    { test: /\bphone\b|\bmobile\b|\bcell\b|\btelephone\b|\btel\b|\bcontact[\s_-]*number\b/, value: () => profile.phone },
    { test: /\blinkedin\b/, value: () => profile.linkedin },
    { test: /\bgithub\b/, value: () => profile.github },
    { test: /\bportfolio\b|\bpersonal[\s_-]*site\b/, value: () => profile.portfolio || profile.website },
    { test: /\bwebsite\b|\bweb[\s_-]*url\b|\bhomepage\b/, value: () => profile.website || profile.portfolio },
    { test: /\btwitter\b|\bx[\s_-]*handle\b/, value: () => profile.twitter },
    { test: /\baddress[\s_-]*(line)?[\s_-]*1\b|\bstreet[\s_-]*address\b|^address$/, value: () => profile.addressLine1 },
    { test: /\baddress[\s_-]*(line)?[\s_-]*2\b|\bapt\b|\bsuite\b/, value: () => profile.addressLine2 },
    { test: /\bcity\b|\btown\b|\blocality\b|\baddress[\s_-]*level2\b/, value: () => profile.city },
    { test: /\bstate\b|\bprovince\b|\bregion\b|\baddress[\s_-]*level1\b/, value: () => profile.state },
    { test: /\bzip\b|\bpostal[\s_-]*code\b|\bpostcode\b|\bpin[\s_-]*code\b/, value: () => profile.postalCode },
    { test: /\bcountry\b|\bnation\b/, value: () => profile.country },
    { test: /\bcurrent[\s_-]*company\b|\bemployer\b|\borganization\b/, value: () => currentExp?.company },
    { test: /\bcurrent[\s_-]*title\b|\bjob[\s_-]*title\b|\bheadline\b|\brole\b/, value: () => profile.headline || currentExp?.title },
    { test: /\buniversity\b|\bcollege\b|\bschool\b|\binstitution\b/, value: () => latestEdu?.institution },
    { test: /\bdegree\b/, value: () => latestEdu?.degree },
    { test: /\bmajor\b|\bfield[\s_-]*of[\s_-]*study\b|\bdiscipline\b/, value: () => latestEdu?.field },
    { test: /\bgpa\b|\bcgpa\b/, value: () => latestEdu?.gpa },
    { test: /\byears?[\s_-]*(of)?[\s_-]*experience\b/, value: () => profile.yearsOfExperience },
    { test: /\bsalary\b|\bcompensation\b|\bexpected[\s_-]*pay\b/, value: () => profile.expectedSalary },
    { test: /\bnotice[\s_-]*period\b/, value: () => profile.noticePeriod },
    { test: /\bstart[\s_-]*date\b|\bavailable[\s_-]*from\b/, value: () => profile.availableStartDate },
    { test: /\brelocate\b|\brelocation\b/, value: () => profile.willingToRelocate },
    { test: /\bdate[\s_-]*of[\s_-]*birth\b|\bdob\b|\bbirthday\b|\bbday\b/, value: () => profile.dateOfBirth },
    { test: /\bnationality\b|\bcitizenship\b/, value: () => profile.nationality },
    { test: /\bgender\b/, value: () => profile.gender },
    { test: /\bpronouns\b/, value: () => profile.pronouns },
    { test: /\bsummary\b|\bbio\b|\babout[\s_-]*you\b|\bcover[\s_-]*letter\b/, value: () => profile.summary },
  ];

  for (const field of fields) {
    // Unique parts only, so a field labelled "Name" with name="name" id="name" still reads as "name".
    const haystack = dedupeStrings([
      field.autocomplete,
      field.label,
      field.placeholder,
      field.ariaLabel,
      field.name,
      field.id,
    ])
      .join(' ')
      .toLowerCase();

    if (!haystack) continue;
    const label = (field.label || '').toLowerCase().trim();

    // 1. Check customFields substring match (keys < 3 chars would match almost anything)
    let matchedValue: string | undefined;
    if (profile.customFields) {
      for (const [k, v] of Object.entries(profile.customFields)) {
        const key = k.toLowerCase().trim();
        if (key.length >= 3 && typeof v === 'string' && v.trim() && haystack.includes(key)) {
          matchedValue = v.trim();
          break;
        }
      }
    }

    // 2. Check customQA question match (reverse match only for descriptive labels)
    if (!matchedValue && profile.customQA) {
      for (const qa of profile.customQA) {
        const q = (qa.question || '').toLowerCase().trim();
        if (q.length < 4 || !qa.answer?.trim()) continue;
        if (haystack.includes(q) || (label.length >= 12 && q.includes(label))) {
          matchedValue = qa.answer.trim();
          break;
        }
      }
    }

    // 3. Check standard rules
    if (!matchedValue) {
      for (const rule of rules) {
        if (rule.test.test(haystack)) {
          const val = rule.value();
          if (val && val.trim()) {
            matchedValue = val.trim();
            break;
          }
        }
      }
    }

    // 4. Special fallback for HTML input type="email" or type="tel"
    if (!matchedValue) {
      if (field.type === 'email' && profile.email) matchedValue = profile.email;
      else if (field.type === 'tel' && profile.phone) matchedValue = profile.phone;
    }

    if (matchedValue) {
      mapping[field.key] = matchedValue;
    }
  }

  return mapping;
}
