import { create } from 'zustand';
import type { UserProfile, AppSettings, JobTrackerItem, ScrapedJD, AIGeneratedContent } from '../shared/types';
import { getProfile, getSettings, getTrackedJobs, saveProfile, saveSettings, addTrackedJob, updateTrackedJob, deleteTrackedJob } from '../shared/storage';

interface AppState {
  // Data
  profile: UserProfile | null;
  settings: AppSettings | null;
  trackedJobs: JobTrackerItem[];
  currentJD: ScrapedJD | null;
  generatedContent: AIGeneratedContent | null;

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
}

export const useAppStore = create<AppState>((set) => ({
  profile: null,
  settings: null,
  trackedJobs: [],
  currentJD: null,
  generatedContent: null,
  isLoading: false,
  error: null,

  loadAll: async () => {
    set({ isLoading: true });
    try {
      const [profile, settings, trackedJobs] = await Promise.all([
        getProfile(),
        getSettings(),
        getTrackedJobs(),
      ]);
      set({ profile, settings, trackedJobs, isLoading: false });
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
}));
