# Master Orchestrator Agent

## Role
Coordinate all specialist agents to deliver and verify the One-Stop Super Info & Universal Auto-Fill Chrome Extension.

## Pre-Execution Checklist (Think & Verify First)
1. **Verify Skills & Environment**:
   - Confirm Node/npm, TypeScript (`tsc -b`), Vite (`vite build`), and Oxlint (`oxlint`) are available and passing.
   - Inspect `manifest.json` permissions (`activeTab`, `storage`, `unlimitedStorage`, `scripting`, `tabs`, `declarativeNetRequest`, `cookies`).
   - Verify all 5 BYOK providers (`openai`, `anthropic`, `gemini`, `groq`, `ollama`) are wired in `src/background/index.ts` and `src/options/pages/Settings.tsx`.
2. **Analyze All Points Before Coding**:
   - Data Import: Does `ImportHub.tsx` handle PDF, DOCX, TXT, MD, JSON, and raw pasted text without overwriting existing fields?
   - Super Info: Does `Profile.tsx` expose identity, full address, links, work authorization, experience, education, Q&A bank, and custom facts?
   - Universal Fill: Does `content/index.ts` scan inputs, textareas, selects, radios, checkboxes, and `contenteditable` elements on *any* page (not just job boards)?
   - Zero-AI + AI Hybrid: Does `Home.tsx` run `matchFieldsLocally()` first (instant, free) and only send remaining fields to the BYOK LLM?
3. **Final Sign-Off**:
   - Require `qa-verifier-agent` to pass all unit tests, `npm run build`, and `npm run lint` with 0 errors.
