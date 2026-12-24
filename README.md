# AutoApply

A Chrome extension that fills job applications and other web forms from details you save once. You review and submit every form yourself.

- **Instant Fill:** fills standard fields and your saved answers on your device, with no AI and no key.
- **Smart Fill (optional):** answers open-ended questions with your own OpenAI, Anthropic, Gemini or Groq key, or a local Ollama model.
- **Import:** add details from a resume (PDF, DOCX or text), a LinkedIn PDF export or notes, using your own AI key. JSON backups import without one.
- **Resume builder and job tracker** are included.

AutoApply has no servers or accounts. Your details stay in your browser unless you use an AI feature or fill a form. See the [privacy policy](PRIVACY.md).

## Install

1. Download the `autoapply-v….zip` file from the [latest release](https://github.com/devneeraj15/autoapply-v2/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder. Keep that folder, because Chrome runs the extension from it.

This works in Chrome, Edge, Brave and other Chromium browsers on a computer. Versions installed this way don't update automatically.

## Use

1. Click the AutoApply icon, open **Super Info**, and type in your details, or import them.
2. Open a form, click the icon, and choose **Instant Fill**.
3. Check the answers, then submit the form yourself.

AutoApply can't run on browser pages such as `chrome://` or the Chrome Web Store.

## Develop

```bash
npm install
npm test
npm run build   # load the dist/ folder as an unpacked extension
```

AutoApply is an independent project and isn't affiliated with LinkedIn or any job site.
