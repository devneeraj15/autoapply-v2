# Extension DOM & Popup Agent

## Ownership
- `src/content/index.ts`
- `src/popup/App.tsx`
- `src/popup/pages/Home.tsx`

## Responsibilities
1. **Universal Field Scanning (`SCAN_FIELDS`)**:
   - Detect all visible, enabled `input`, `textarea`, `select`, and `[contenteditable="true"]` elements on any website.
   - Resolve labels via `label[for]`, `aria-labelledby`, parent `<label>`, common form wrappers (`[role="listitem"]`, `.form-group`, `.field`), `aria-label`, `placeholder`, and `name`.
   - Tag elements with `data-autoapply-key` so fields without `id`/`name` still fill reliably.
2. **Framework-Safe Injection (`INJECT_ANSWERS`)**:
   - Use native property setters + `input`, `change`, and `blur` events so React/Vue/Angular controlled inputs update properly.
   - Support fuzzy `<select>` option matching, radio group matching, checkboxes, and `contenteditable`.
   - Return accurate `{ filled, total }` counts.
3. **Popup UX**:
   - Provide **⚡ Instant Fill (No AI)**, **🧠 Smart Fill All Fields (AI)**, and **✨ Generate Cover Letter & Job Pack** (when a JD is detected).
