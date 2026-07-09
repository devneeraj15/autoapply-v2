import type { UserProfile, AppSettings, FormField, ScrapedJD } from './types';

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
  | { type: 'GENERATE_CONTENT'; payload: { profile: UserProfile; jd: ScrapedJD; settings: AppSettings } }
  | { type: 'FILL_FORM'; payload: { fields: FormField[]; profile: UserProfile; jd: string; settings: AppSettings } }
  | { type: 'PARSE_RESUME'; payload: { resumeText: string; settings: AppSettings } }
  | { type: 'CHECK_PROFILE' };

// ─── Unified Message Type ─────────────────────────────────────────
export type ExtensionMessage = ContentToBackground | BackgroundToContent | PopupToBackground;

// ─── Standard Response Envelope ───────────────────────────────────
export interface BgResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
