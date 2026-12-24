# AutoApply

**An extension concept for LinkedIn Premium: answer once, fill any job application, and check every answer first.**

> Independent project. Not made, endorsed or tested by LinkedIn.

![AutoApply showing which answers come from saved information and which are AI drafts](docs/images/review.png)

## The idea

LinkedIn Premium already helps members apply. Its Premium Apply Assistant, rolling out since June 2026, [pre-fills supported fields and drafts letters](https://www.socialmediatoday.com/news/linkedin-automates-job-application-process-for-premium-users/823719/), including for jobs not posted on LinkedIn.

Applications also ask for things a profile doesn't hold: notice period, right to work, "Why this company?". AutoApply is a working prototype of an extension built for those questions.

| Step | What it does |
| --- | --- |
| **Import** | Reads a LinkedIn profile PDF, then adds the facts a profile leaves out |
| **Instant Fill** | Matches form labels to saved answers, with no AI |
| **Review** | Drafts the leftover answers with AI and labels each one "From your info" or "AI draft, please check" |
| **Track** | Saves the application and its status |

AutoApply never presses submit. The full case, including rollout and open questions, is in [docs/PITCH.md](docs/PITCH.md).

![Import Hub, starting from a LinkedIn profile](docs/images/import.png)

## Try it

You need Node.js and Chrome.

```bash
git clone https://github.com/devneeraj15/autoapply-v2
cd autoapply-v2
npm ci
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `dist` folder.
3. Open AutoApply, go to **Settings**, and add an API key (OpenAI, Anthropic, Gemini or Groq) or connect a local Ollama model.
4. In **Import Hub**, drop in your LinkedIn profile PDF and paste your extra answers.
5. Open a job application, click the extension, and choose **Instant Fill** or **Smart Fill**.

Instant Fill needs no API key. Importing a PDF or notes does. A JSON backup imports without one.

![A sample application with all 12 fields filled](docs/images/filled.png)

## Your data

- Your profile, saved answers and API key are kept in `chrome.storage.local`, in your browser.
- Using an AI feature sends your profile, the form questions and the job text to the provider you chose. With Ollama on your own computer, they stay there.
- There is no AutoApply server.

## Current limits

- Instant Fill writes to the page straight away. Only Smart Fill shows the review screen.
- File uploads, such as attaching a resume, are not filled.
- A generated cover letter can be copied but is not placed in the form.
- On LinkedIn job pages, the extension reads the job text. LinkedIn [does not allow](https://www.linkedin.com/help/linkedin/answer/90586) outside extensions to scrape its site, so use AutoApply on employers' own sites.

## How it works

| Part | Code | Job |
| --- | --- | --- |
| Popup | `src/popup` | Matches known answers and shows the review |
| Content script | `src/content` | Reads the form and types the answers |
| Background | `src/background` | Calls the AI provider you chose |
| Options pages | `src/options` | Import, profile, tracker and settings |

The light theme lives in `src/index.css` as colour tokens. It is meant to feel at home beside LinkedIn while keeping AutoApply's own logo and its "Concept" label.

```bash
npm test        # unit tests
npm run lint
npm run build
```
