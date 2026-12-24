# AutoApply v2 — Universal Application Auto-Fill, a Concept for LinkedIn Premium

> Positioning: an independent concept showing an extension LinkedIn could offer Premium members. The light theme (tokens in `src/index.css`) is meant to feel at home beside LinkedIn, but never use LinkedIn's logo or imply LinkedIn made, endorsed, or tested it. See `docs/PITCH.md`. The published extension itself does not use LinkedIn's name as branding, stays off linkedin.com, and only reads a page when the user opens AutoApply on it (`activeTab`).

## End Goal
An AI-powered Chrome Extension (Manifest V3, React + TypeScript + Vite + Tailwind + Zustand) that serves as a **single-place "Super Info" hub** for all user data (resumes, LinkedIn PDFs, notes, FAQs, addresses, work authorization, custom facts, JSON backups) and **eliminates repetitively entering the same information** on any web form — job postings (LinkedIn, Indeed, Workday, Greenhouse, Lever) or any other form (registrations, applications, surveys, portals).

## Master Agent Pre-Flight Protocol (MANDATORY)
Before executing any edits, the **Master Orchestrator** MUST:
1. **Verify All Skills & Tooling**:
   - Check `package.json` scripts (`build`, `lint`, `dev`).
   - Run `npm run build` (`tsc -b && vite build`) and `npm run lint` (`oxlint`) to confirm baseline health.
   - Verify browser/DOM test capabilities (e.g., `mock-form.html` or Playwright/Vitest if installed).
2. **Think Before Executing**:
   - Map affected files across `src/shared/`, `src/background/`, `src/content/`, `src/options/`, and `src/popup/`.
   - Confirm BYOK (Bring Your Own Key) security: keys stay in `chrome.storage.local` and are only sent to the user's chosen provider (`openai`, `anthropic`, `gemini`, `groq`, `ollama`).
   - Confirm zero-AI fallback (`matchFieldsLocally`) works offline without an API key.
3. **Delegate to Specialist Agents** in `.claude/agents/`:
   - `master-orchestrator.md` — Pre-flight skill check, planning, coordination, final sign-off.
   - `schema-storage-agent.md` — Super Info schema, smart-merge, deduplication, JSON backup/restore.
   - `extension-dom-agent.md` — Universal form scanner, DOM injection, React/Vue event dispatching, Popup UX.
   - `ai-byok-agent.md` — BYOK multi-provider router, key testing, resume/notes extraction, AI form mapping.
   - `qa-verifier-agent.md` — Unit tests, build/lint checks, edge-case analysis, form-fill verification.

## Recorded Workflow
See `.claude/workflows/super-info-autofill-workflow.md` for the canonical recorded user & system workflow.
