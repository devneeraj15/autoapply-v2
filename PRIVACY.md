# AutoApply Privacy Policy

Last updated: 24 December 2026

AutoApply is a Chrome extension that fills in web forms using details you save. It has no servers, accounts, analytics or ads. The developer never receives your data.

## What is stored, and where

These are kept in Chrome's local extension storage on your device:

- Profile details you enter or import, such as name, contact details, address, work history, work authorization, saved answers and resume text
- Your settings, including any AI provider API key you add
- Jobs you save to the tracker and resumes you tailor

This storage is not encrypted by AutoApply, so anyone with access to your Chrome profile could read it.

## What AutoApply reads on web pages

When you open the popup, AutoApply reads the form fields on the current tab and, if job detection is on, the job description. It fills fields only when you click a fill button. It does not submit forms.

## When data leaves your device

- **Instant Fill** works entirely on your device.
- **AI features**, including importing resumes, LinkedIn PDFs and notes, are optional and need your own API key or a local Ollama server. When you use one, AutoApply sends what the task needs directly to the provider you chose: OpenAI, Anthropic, Google Gemini, Groq, or your Ollama address. This can include your profile, resume or imported text, the form's questions, the job description, and the page's title and address. The provider's own privacy policy applies to that data.
- **Test Key** sends your API key to the provider it belongs to, to check that it works.
- **Fonts** load from Google Fonts when you open AutoApply's screens. Google receives a normal web request, including your IP address, but none of your saved data.
- **Websites** receive the details you fill into their forms, as if you had typed them.

AutoApply does not sell your data, share it with anyone else, or use it for advertising or credit decisions.

AutoApply's use of information received from Chrome APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## Deleting your data

Removing AutoApply from Chrome deletes everything it stored. You can also edit your details at any time in AutoApply's options page. Data already sent to an AI provider or a website must be deleted with them.

## Questions

Open an issue at https://github.com/devneeraj15/autoapply-v2/issues. Issues are public, so don't include personal details.
