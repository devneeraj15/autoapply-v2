# QA & Verifier Agent

## Ownership
- Build, lint, unit tests, and end-to-end form-fill verification.

## Verification Checklist
1. **Static & Build Checks**:
   - `npm run build` (`tsc -b && vite build`) exits 0.
   - `npm run lint` (`oxlint`) reports 0 errors.
2. **Functional Test Matrix**:
   - `mergeIntoProfile()`: Merges multiple sources without duplicating skills/experience/education/Q&As.
   - `matchFieldsLocally()`: Correctly maps firstName, lastName, fullName, email, phone, address, LinkedIn, GitHub, portfolio, workAuthorization, customQA, and customFields.
   - `SCAN_FIELDS` & `INJECT_ANSWERS`: Tested against a multi-type HTML test form (text, email, tel, select, radio, checkbox, textarea, contenteditable, and fields without `id`/`name`).
   - BYOK Router: Verify error handling when API key is missing, when Ollama is offline, and when valid JSON is returned.
3. **Edge-Case Analysis**:
   - Restricted pages (`chrome://`, Chrome Web Store) fail gracefully without crashing the popup.
   - Empty or image-only PDFs surface a clear user message.
