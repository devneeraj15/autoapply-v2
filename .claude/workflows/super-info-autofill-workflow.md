# Recorded Workflow: Super Info Import → Universal Auto-Fill

This is the canonical recorded workflow for the extension.

## Phase 1: One-Time Setup & BYOK
1. User opens Extension Options → **Settings**.
2. User selects an AI provider (`OpenAI`, `Anthropic`, `Gemini`, `Groq`, or local `Ollama`) and enters their own API key (stored locally in `chrome.storage.local`).
3. User clicks **Save** (and optionally **Test Key**).

## Phase 2: One-Stop Data Import ("Super Info")
1. User opens **Import Hub** (`src/options/pages/ImportHub.tsx`).
2. User drops one or more files (`.pdf` resume, LinkedIn PDF export, `.docx`, `.txt`, or `.json` backup) OR pastes raw bio/notes/FAQs into **Paste Any Info**.
3. Extension extracts raw text (`pdfjsLib` / `mammoth` / `file.text()`), sends it to `background/index.ts` (`PARSE_RESUME`, `MERGE_LINKEDIN_PROFILE`, or `PARSE_UNSTRUCTURED_INFO`), and calls `mergeIntoProfile()` to deduplicate and merge into `UserProfile` without overwriting existing data.
4. User reviews/edits any field in **Super Info** (`src/options/pages/Profile.tsx`), including full address, work authorization, Reusable Q&A Bank, and Custom Facts, and can export a JSON backup anytime.

## Phase 3: Universal Auto-Fill (Job Postings or Any Form)
1. User navigates to any web form (Workday, Greenhouse, Lever, LinkedIn Easy Apply, Google Forms, signup/registration, etc.) and clicks the extension icon.
2. `Popup` (`src/popup/pages/Home.tsx`) sends `SCAN_FIELDS` (and `EXTRACT_JD` if `autoScrapeJD` is enabled) to `src/content/index.ts`.
3. **Fast Path (No AI)**: User clicks **⚡ Instant Fill (No AI)** → `matchFieldsLocally()` maps standard + custom Q&A/fact fields in <10ms → `INJECT_ANSWERS` fills and highlights fields on the page.
4. **AI Path (All Remaining Fields)**: User clicks **🧠 Smart Fill All Fields (AI)** → `matchFieldsLocally()` handles known fields → remaining fields + full Super Info + optional page/JD context go to `FILL_FORM` in `background/index.ts` → user reviews mapped values → clicks **💉 Fill Page Now**.
5. **Job Mode Bonus**: If a job posting was detected, user can also generate a tailored cover letter, save the application to **Tracker**, or draft hiring manager outreach.
