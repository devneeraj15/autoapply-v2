import type { UserProfile, AppSettings, JobTrackerItem } from './types';

export const DEFAULT_PROFILE: UserProfile = {
  firstName: '', lastName: '', email: '', phone: '',
  addressLine1: '', addressLine2: '', city: '', state: '', postalCode: '', country: '',
  linkedin: '', github: '', portfolio: '', website: '', twitter: '',
  headline: '', summary: '',
  dateOfBirth: '', nationality: '', gender: '', pronouns: '',
  workAuthorization: '', requiresSponsorship: '', noticePeriod: '',
  availableStartDate: '', expectedSalary: '', willingToRelocate: '', yearsOfExperience: '',
  skills: [], languages: [], experience: [], education: [],
  certifications: [], projects: [], customQA: [], customFields: {}, importedSources: [],
  resumeText: '', resumeFileName: '',
};

const DEFAULT_SETTINGS: AppSettings = {
  aiProvider: 'openai',
  apiKey: '',
  targetJobTitles: [],
  targetLocations: [],
  targetSalary: null,
  targetCurrency: 'USD',
  autoScrapeJD: true,
  showHumanFallback: true,
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3',
};

// ─── Generic Helpers ──────────────────────────────────────────────
export async function storageGet<T>(key: string): Promise<T | undefined> {
  return new Promise((resolve) => {
    chrome.storage.local.get(key, (result) => resolve(result[key] as T));
  });
}

export async function storageSet(data: Record<string, unknown>): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set(data, resolve);
  });
}

// ─── Profile ──────────────────────────────────────────────────────
export async function getProfile(): Promise<UserProfile> {
  const saved = await storageGet<UserProfile>('userProfile');
  return { ...DEFAULT_PROFILE, ...saved };
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await storageSet({ userProfile: profile });
}

// ─── Settings ─────────────────────────────────────────────────────
export async function getSettings(): Promise<AppSettings> {
  const saved = await storageGet<AppSettings>('appSettings');
  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await storageSet({ appSettings: settings });
}

// ─── Job Tracker ──────────────────────────────────────────────────
export async function getTrackedJobs(): Promise<JobTrackerItem[]> {
  const jobs = await storageGet<JobTrackerItem[]>('trackedJobs');
  return jobs || [];
}

export async function addTrackedJob(job: JobTrackerItem): Promise<void> {
  const jobs = await getTrackedJobs();
  await storageSet({ trackedJobs: [job, ...jobs] });
}

export async function updateTrackedJob(id: string, updates: Partial<JobTrackerItem>): Promise<void> {
  const jobs = await getTrackedJobs();
  const updated = jobs.map((j) => (j.id === id ? { ...j, ...updates } : j));
  await storageSet({ trackedJobs: updated });
}

export async function deleteTrackedJob(id: string): Promise<void> {
  const jobs = await getTrackedJobs();
  await storageSet({ trackedJobs: jobs.filter((j) => j.id !== id) });
}
