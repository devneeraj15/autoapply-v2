import { create } from 'zustand';
import type { UserProfile, AppSettings, JobTrackerItem, ScrapedJD, AIGeneratedContent, TailoredResume } from '../shared/types';
import { getProfile, getSettings, getTrackedJobs, saveProfile, saveSettings, addTrackedJob, updateTrackedJob, deleteTrackedJob } from '../shared/storage';

interface AppState {
  // Data
  profile: UserProfile | null;
  settings: AppSettings | null;
  trackedJobs: JobTrackerItem[];
  currentJD: ScrapedJD | null;
  generatedContent: AIGeneratedContent | null;

  // LinkedIn Audit State
  linkedInAuditStage: 'idle' | 'parsing' | 'diff' | 'done' | 'error';
  linkedInAuditMsg: string;
  linkedInSuggestions: Partial<UserProfile> | null;
  linkedInSecondsRemaining: number;

  // Resume Tailor State
  resumeTailorStage: 'idle' | 'loading' | 'done' | 'error';
  resumeTailorMsg: string;
  resumeTailorSecondsRemaining: number;
  resumeTailoredResumes: TailoredResume[];
  resumeTailorError: string | null;

  // UI State
  isLoading: boolean;
  error: string | null;

  // Actions
  loadAll: () => Promise<void>;
  updateProfile: (profile: UserProfile) => Promise<void>;
  updateSettings: (settings: AppSettings) => Promise<void>;
  addJob: (job: JobTrackerItem) => Promise<void>;
  updateJob: (id: string, updates: Partial<JobTrackerItem>) => Promise<void>;
  removeJob: (id: string) => Promise<void>;
  setCurrentJD: (jd: ScrapedJD | null) => void;
  setGeneratedContent: (content: AIGeneratedContent | null) => void;
  setError: (error: string | null) => void;

  setLinkedInAudit: (updates: Partial<Pick<AppState, 'linkedInAuditStage' | 'linkedInAuditMsg' | 'linkedInSuggestions' | 'linkedInSecondsRemaining'>>) => void;
  setResumeTailor: (updates: Partial<Pick<AppState, 'resumeTailorStage' | 'resumeTailorMsg' | 'resumeTailorSecondsRemaining' | 'resumeTailoredResumes' | 'resumeTailorError'>>) => void;
}

export const useAppStore = create<AppState>((set) => ({
  profile: null,
  settings: null,
  trackedJobs: [],
  currentJD: null,
  generatedContent: null,
  isLoading: false,
  error: null,

  linkedInAuditStage: 'idle',
  linkedInAuditMsg: '',
  linkedInSuggestions: null,
  linkedInSecondsRemaining: 0,

  resumeTailorStage: 'idle',
  resumeTailorMsg: '',
  resumeTailorSecondsRemaining: 0,
  resumeTailoredResumes: [],
  resumeTailorError: null,

  loadAll: async () => {
    set({ isLoading: true });
    try {
      const [profile, settings, trackedJobs] = await Promise.all([
        getProfile(),
        getSettings(),
        getTrackedJobs(),
      ]);
      // Load tailored resumes
      const res: any = await chrome.storage.local.get('tailoredResumes');
      const resumeTailoredResumes: TailoredResume[] = res?.tailoredResumes || [];
      set({ profile, settings, trackedJobs, resumeTailoredResumes, isLoading: false });
    } catch (e) {
      set({ error: String(e), isLoading: false });
    }
  },

  updateProfile: async (profile) => {
    await saveProfile(profile);
    set({ profile });
  },

  updateSettings: async (settings) => {
    await saveSettings(settings);
    set({ settings });
  },

  addJob: async (job) => {
    await addTrackedJob(job);
    set((s) => ({ trackedJobs: [job, ...s.trackedJobs] }));
  },

  updateJob: async (id, updates) => {
    await updateTrackedJob(id, updates);
    set((s) => ({
      trackedJobs: s.trackedJobs.map((j) => (j.id === id ? { ...j, ...updates } : j)),
    }));
  },

  removeJob: async (id) => {
    await deleteTrackedJob(id);
    set((s) => ({ trackedJobs: s.trackedJobs.filter((j) => j.id !== id) }));
  },

  setCurrentJD: (jd) => set({ currentJD: jd }),
  setGeneratedContent: (content) => set({ generatedContent: content }),
  setError: (error) => set({ error }),

  setLinkedInAudit: (updates) => set((s) => ({ ...s, ...updates })),
  setResumeTailor: (updates) => set((s) => ({ ...s, ...updates })),
}));
