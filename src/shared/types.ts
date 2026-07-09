export type AIProvider = 'openai' | 'anthropic' | 'gemini' | 'groq' | 'ollama';
export type Currency = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ApplicationStatus = 'Applied' | 'Screening' | 'Interview' | 'Offer' | 'Rejected' | 'Withdrawn';

// ─── User Profile ─────────────────────────────────────────────────
export interface Education {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startYear: number;
  endYear: number | null;
  gpa?: string;
}

export interface Experience {
  id: string;
  company: string;
  title: string;
  startDate: string;    // "YYYY-MM"
  endDate: string | null; // null = "Present"
  description: string;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  linkedin: string;
  github: string;
  portfolio: string;
  summary: string;
  skills: string[];
  experience: Experience[];
  education: Education[];
  resumeText: string;
  resumeFileName: string;
}

// ─── App Settings ─────────────────────────────────────────────────
export interface AppSettings {
  aiProvider: AIProvider;
  apiKey: string;
  targetJobTitles: string[];
  targetLocations: string[];
  targetSalary: number | null;
  targetCurrency: Currency;
  autoScrapeJD: boolean;
  showHumanFallback: boolean;
  ollamaUrl?: string;
  ollamaModel?: string;
}

// ─── Job Tracker ──────────────────────────────────────────────────
export interface JobTrackerItem {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  targetSalary: string;
  dateApplied: string;
  status: ApplicationStatus;
  url: string;
  jdSnippet?: string;
  coverLetter?: string;
  notes?: string;
}

// ─── Scraped JD Context ───────────────────────────────────────────
export interface ScrapedJD {
  jd: string;
  jobTitle: string;
  company: string;
  location: string;
  url: string;
}

// ─── AI Outputs ───────────────────────────────────────────────────
export interface AIGeneratedContent {
  coverLetter: string;
  tailoredResumeSummary: string;
  formAnswers: Record<string, string>; // fieldLabel → answer
}

export interface FormField {
  id: string;
  name: string;
  type: string;
  label: string;
  placeholder: string;
  required: boolean;
  options?: Array<{ value: string; text: string }>;
}
