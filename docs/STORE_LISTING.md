# Chrome Web Store listing

Copy these into the Developer Dashboard. LinkedIn's name is left out of the title, summary and icon on purpose.

**Name:** AutoApply

**Category:** Productivity (suggested)

**Description**

> Job applications ask the same questions again and again. AutoApply saves your answers once and fills them in on companies' careers sites.
>
> - Import a resume or profile PDF, then add details such as notice period and right to work.
> - Instant Fill matches the form to your saved answers, with no AI.
> - Smart Fill drafts the remaining answers with AI. Each one is marked, so you can check it before it goes in.
> - Keep track of the jobs you applied for.
>
> You always press submit yourself.
>
> AutoApply is free and open source. AI features need your own API key, or a local Ollama model. Your profile stays in your browser, except for what is sent to the AI provider you choose when you use an AI feature.

**Single purpose:** Help a person complete job application forms using information they saved.

**Permission reasons**

| Permission | Reason |
| --- | --- |
| `activeTab` | Read and fill the form on the page where the user opens AutoApply |
| `scripting` | Add the form-filling script to that page |
| `storage` | Save the profile, settings and tracked jobs in the browser |
| `declarativeNetRequest` | Remove the `Origin` header on requests to a local Ollama server, which otherwise refuses them |
| AI provider addresses | Send requests to the provider the user chose |
| `localhost`, `127.0.0.1` | Connect to a local Ollama model |

**Remote code:** No.

**Data to declare:** personally identifiable information, authentication information (the user's API key), and website content.

**Privacy policy:** https://github.com/devneeraj15/autoapply-v2/blob/main/PRIVACY.md (works after this branch is merged)

**Screenshots:** `docs/images/store/`, 1280 × 800.

## Package

```bash
npm ci && npm run build
cd dist && zip -r ../autoapply.zip .
```
