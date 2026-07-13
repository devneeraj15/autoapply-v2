import type { UserProfile, AppSettings, FormField, ScrapedJD, HiringManagerInfo } from './types';

// ─── Content Script → Background ─────────────────────────────────
export type ContentToBackground =
  | { type: 'SCRAPE_JD_RESULT'; payload: ScrapedJD }
  | { type: 'FORM_FIELDS_FOUND'; payload: { fields: FormField[] } }
  | { type: 'PING' };

// ─── Background / Popup → Content Script ─────────────────────────
export type BackgroundToContent =
  | { type: 'INJECT_ANSWERS'; payload: { mapping: Record<string, string> } }
  | { type: 'EXTRACT_JD' }
  | { type: 'HIGHLIGHT_FIELD'; payload: { fieldId: string } };

// ─── Popup → Background ───────────────────────────────────────────
export type PopupToBackground =
  | { type: 'GENERATE_CONTENT'; payload: { profile: UserProfile; jd: ScrapedJD } }
  | { type: 'FILL_FORM'; payload: { fields: FormField[]; profile: UserProfile; jd: string } }
  | { type: 'PARSE_RESUME'; payload: { resumeText: string } }
  | { type: 'MERGE_LINKEDIN_PROFILE'; payload: { linkedInText: string; currentProfile: UserProfile } }
  | { type: 'DRAFT_OUTREACH'; payload: { manager: HiringManagerInfo; profile: UserProfile; jd: ScrapedJD } }
  | { type: 'GENERATE_OUTREACH_ANALYSIS'; payload: { manager: HiringManagerInfo; profile: UserProfile; jd: ScrapedJD } }
  | { type: 'CUSTOMIZE_RESUME'; payload: { profile: UserProfile; jd: ScrapedJD } }
  | { type: 'GET_LINKEDIN_COOKIE' }
  | { type: 'CHECK_PROFILE' };

// ─── Unified Message Type ─────────────────────────────────────────
export type ExtensionMessage = ContentToBackground | BackgroundToContent | PopupToBackground;

// ─── Standard Response Envelope ───────────────────────────────────
export interface BgResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
