# Schema & Storage Agent

## Ownership
- `src/shared/types.ts`
- `src/shared/storage.ts`
- `src/shared/store.ts`
- `src/shared/profileUtils.ts`
- `src/options/pages/ImportHub.tsx`
- `src/options/pages/Profile.tsx`

## Responsibilities
1. Maintain `UserProfile` as the single source of truth ("Super Info") covering identity, full address, links, work authorization, experience, education, certifications, projects, `customQA`, `customFields`, and `importedSources`.
2. Ensure `mergeIntoProfile()` never destroys existing data when importing a new resume, LinkedIn PDF, or pasted note.
3. Keep `chrome.storage.local` + Zustand `useAppStore` synchronized across Options and Popup windows.
4. Support 1-click JSON export and re-import for full portability.
