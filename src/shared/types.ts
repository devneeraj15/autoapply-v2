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

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  date?: string;
  url?: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  url?: string;
  technologies?: string[];
}

export interface CustomQA {
  id: string;
  question: string;
  answer: string;
  category?: string;
}

export interface ImportedSource {
  id: string;
  name: string;
  sourceType: 'resume' | 'linkedin' | 'notes' | 'json' | 'other';
  importedAt: string;
  charCount: number;
  rawText: string;
}

export interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressLine1?: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode?: string;
  country: string;
  linkedin: string;
  github: string;
  portfolio: string;
  website?: string;
  twitter?: string;
  headline?: string;
  summary: string;
  dateOfBirth?: string;
  nationality?: string;
  gender?: string;
  pronouns?: string;
  workAuthorization?: string;
  requiresSponsorship?: string;
  noticePeriod?: string;
  availableStartDate?: string;
  expectedSalary?: string;
  willingToRelocate?: string;
  yearsOfExperience?: string;
  skills: string[];
  languages?: string[];
  experience: Experience[];
  education: Education[];
  certifications?: Certification[];
  projects?: Project[];
  customQA?: CustomQA[];
  customFields?: Record<string, string>;
  importedSources?: ImportedSource[];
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
  hiringManager?: HiringManagerInfo;
}

export interface HiringManagerInfo {
  name: string;
  title: string;
  profileUrl: string;
  draftEmail?: string;
}

// ─── LinkedIn / Tailored Resume ──────────────────────────────────
export interface LinkedInProfile {
  summary: string;
  skills: string[];
  experience: Experience[];
  education: Education[];
}

export interface TailoredResume {
  jobId: string;
  jobTitle: string;
  company: string;
  summary: string;
  experience: Experience[];
  skills: string[];
}

// ─── AI Outputs ───────────────────────────────────────────────────
export interface AIGeneratedContent {
  coverLetter: string;
  tailoredResumeSummary: string;
  formAnswers: Record<string, string>;
  tailoredResume?: TailoredResume;
}

export interface FormField {
  key: string;
  id: string;
  name: string;
  type: string;
  label: string;
  placeholder: string;
  autocomplete?: string;
  ariaLabel?: string;
  currentValue?: string;
  required: boolean;
  options?: Array<{ value: string; text: string }>;
}

export interface OutreachAnalysis {
  pitch: string;
  critique: string;
  recommendations: string[];
  combinedEmail: string;
}
