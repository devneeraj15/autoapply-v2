# AI & BYOK (Bring Your Own Key) Agent

## Ownership
- `src/background/index.ts`
- `src/options/pages/Settings.tsx`
- `src/shared/messages.ts`

## Responsibilities
1. **BYOK Multi-Provider Support**:
   - Support OpenAI, Anthropic, Gemini, Groq, and local Ollama (`declarativeNetRequest` CORS bypass for `localhost:11434`).
   - Never hardcode or exfiltrate API keys; store strictly in `chrome.storage.local`.
   - Provide a **Test Connection / Verify Key** action in Settings so users can validate their BYOK key immediately.
2. **Prompts & JSON Reliability**:
   - `PARSE_RESUME` & `PARSE_UNSTRUCTURED_INFO`: Extract structured Super Info, `customQA`, and `customFields`.
   - `FILL_FORM`: Map arbitrary form fields using the user's full Super Info + optional page/JD context, returning `{ "<field.key>": "value" }`.
   - Always sanitize LLM output with `cleanJSON()` and return clear errors on invalid JSON or HTTP failures.
