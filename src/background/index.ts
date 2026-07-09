import type { UserProfile, AppSettings, ScrapedJD, FormField } from '../shared/types';
import type { BgResponse } from '../shared/messages';
import { getProfile, getSettings } from '../shared/storage';

const MODEL_MAP = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-haiku-20240307',
  gemini: 'gemini-2.0-flash',
};

// ─── Setup DNR Rules for Ollama CORS Bypass ───────────────────────
function setupOllamaRules() {
  chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [1, 2],
    addRules: [
      {
        id: 1,
        priority: 1,
        action: {
          type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
          requestHeaders: [
            { header: 'origin', operation: 'remove' as chrome.declarativeNetRequest.HeaderOperation }
          ]
        },
        condition: {
          urlFilter: 'http://localhost:11434/*',
          resourceTypes: ['xmlhttprequest' as chrome.declarativeNetRequest.ResourceType]
        }
      },
      {
        id: 2,
        priority: 1,
        action: {
          type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
          requestHeaders: [
            { header: 'origin', operation: 'remove' as chrome.declarativeNetRequest.HeaderOperation }
          ]
        },
        condition: {
          urlFilter: 'http://127.0.0.1:11434/*',
          resourceTypes: ['xmlhttprequest' as chrome.declarativeNetRequest.ResourceType]
        }
      }
    ]
  });
}
setupOllamaRules();

// ─── Message Router ───────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handle = async () => {
    switch (message.type) {
      case 'CHECK_PROFILE': {
        const profile = await getProfile();
        const settings = await getSettings();
        const hasProfile = !!profile.firstName;
        const hasKey = settings.aiProvider === 'ollama' ? true : !!settings.apiKey;
        return {
          success: true,
          data: {
            hasProfile,
            hasKey,
            ready: hasProfile && hasKey,
          },
        };
      }

      case 'GENERATE_CONTENT': {
        const { profile, jd } = message.payload as { profile: UserProfile; jd: ScrapedJD };
        return await handleGenerateContent(profile, jd);
      }

      case 'FILL_FORM': {
        const { fields, profile, jd } = message.payload as { fields: FormField[]; profile: UserProfile; jd: string };
        return await handleFillForm(fields, profile, jd);
      }

      case 'PARSE_RESUME': {
        const { resumeText } = message.payload as { resumeText: string };
        return await handleParseResume(resumeText);
      }

      default:
        return { success: false, error: `Unknown message type: ${message.type}` };
    }
  };

  handle().then(sendResponse).catch((err) =>
    sendResponse({ success: false, error: err.message })
  );
  return true; // keep channel open for async
});

// ─── Generate Cover Letter + Tailored Summary ─────────────────────
async function handleGenerateContent(
  profile: UserProfile, jd: ScrapedJD
): Promise<BgResponse> {
  const settings = await getSettings();
  const prompt = buildGeneratePrompt(profile, jd, settings);
  const text = await callLLM(settings, prompt, true);
  try {
    const cleaned = cleanJSON(text);
    const parsed = JSON.parse(cleaned);
    return { success: true, data: parsed };
  } catch (e: any) {
    return { success: false, error: 'AI returned invalid JSON. Raw: ' + text.slice(0, 300) };
  }
}

// ─── Form Auto-Fill ───────────────────────────────────────────────
async function handleFillForm(
  fields: FormField[], profile: UserProfile, jd: string
): Promise<BgResponse> {
  const settings = await getSettings();
  const prompt = buildFillPrompt(fields, profile, jd, settings);
  const text = await callLLM(settings, prompt, true);
  try {
    const cleaned = cleanJSON(text);
    const mapping = JSON.parse(cleaned);
    return { success: true, data: { mapping } };
  } catch (e: any) {
    return { success: false, error: 'AI returned invalid JSON for form fill.' };
  }
}

// ─── Resume Parser ────────────────────────────────────────────────
async function handleParseResume(resumeText: string): Promise<BgResponse> {
  const settings = await getSettings();
  const prompt = `You are an expert resume parser. Extract ALL structured information from the resume text below.

Return ONLY a valid JSON object with these exact fields:
{
  "firstName": "", "lastName": "", "email": "", "phone": "",
  "city": "", "country": "", "linkedin": "", "github": "", "portfolio": "",
  "summary": "",
  "skills": ["skill1", "skill2"],
  "experience": [{"company":"","title":"","startDate":"YYYY-MM","endDate":"YYYY-MM or null","description":""}],
  "education": [{"institution":"","degree":"","field":"","startYear":0,"endYear":0,"gpa":""}]
}

RESUME TEXT:
${resumeText}`;

  const text = await callLLM(settings, prompt, true);
  try {
    const cleaned = cleanJSON(text);
    const parsed = JSON.parse(cleaned);
    return { success: true, data: parsed };
  } catch (e: any) {
    return { success: false, error: 'Failed to parse resume JSON. AI returned: ' + text.slice(0, 300) };
  }
}

// ─── LLM Router ───────────────────────────────────────────────────
async function callLLM(settings: AppSettings, prompt: string, jsonMode = false): Promise<string> {
  const { aiProvider, apiKey, ollamaUrl, ollamaModel } = settings;
  
  if (aiProvider === 'ollama') {
    return callOllama(
      ollamaUrl || 'http://localhost:11434',
      ollamaModel || 'llama3',
      prompt,
      jsonMode
    );
  }

  if (!apiKey) throw new Error('No API key configured.');

  switch (aiProvider) {
    case 'openai':   return callOpenAI(apiKey, prompt, jsonMode);
    case 'anthropic': return callAnthropic(apiKey, prompt);
    case 'gemini':   return callGemini(apiKey, prompt, jsonMode);
    case 'groq':     return callGroq(apiKey, prompt, jsonMode);
    default:         throw new Error(`Unknown provider: ${aiProvider}`);
  }
}

async function callOpenAI(apiKey: string, prompt: string, jsonMode: boolean): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL_MAP.openai,
      messages: [{ role: 'user', content: prompt }],
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      temperature: 0.3,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}

async function callAnthropic(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL_MAP.anthropic,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.content[0].text;
}

async function callGemini(apiKey: string, prompt: string, jsonMode: boolean): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_MAP.gemini}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 8192,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  if (!res.ok) throw new Error(`Gemini error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callGroq(apiKey: string, prompt: string, jsonMode: boolean): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'llama-3.1-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      temperature: 0.3,
    }),
  });
  if (!res.ok) throw new Error(`Groq error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}

async function callOllama(url: string, model: string, prompt: string, jsonMode: boolean): Promise<string> {
  const endpoint = `${url.replace(/\/$/, '')}/v1/chat/completions`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: prompt }],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        temperature: 0.3,
      }),
    });
    if (!res.ok) throw new Error(`Ollama error ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.choices[0].message.content;
  } catch (e: any) {
    if (e.message.includes('Failed to fetch') || e.message.includes('Load failed')) {
      throw new Error(`Ollama is not running at ${url}. Please make sure Ollama is open and running on your laptop (run "ollama run llama3" in your terminal).`);
    }
    throw e;
  }
}

// ─── JSON Cleaning Helper ─────────────────────────────────────────
function cleanJSON(text: string): string {
  let cleaned = text.replace(/```json\s*/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1) {
    cleaned = cleaned.slice(start, end + 1);
  }
  return cleaned;
}

// ─── Prompt Builders ──────────────────────────────────────────────
function buildGeneratePrompt(profile: UserProfile, jd: ScrapedJD, settings: AppSettings): string {
  return `You are an expert career coach and resume writer. Generate tailored content for a job application.

Return ONLY a valid JSON object with these fields:
{
  "coverLetter": "Full cover letter text",
  "tailoredResumeSummary": "2-3 sentence tailored summary",
  "formAnswers": {
    "Why do you want to work here?": "...",
    "What are your salary expectations?": "...",
    "Why are you a good fit?": "..."
  }
}

## Candidate Profile
Name: ${profile.firstName} ${profile.lastName}
Current Title: ${profile.experience[0]?.title ?? 'N/A'}
Skills: ${profile.skills.join(', ')}
Experience: ${profile.experience.map(e => `${e.title} at ${e.company}`).join('; ')}
Education: ${profile.education.map(e => `${e.degree} in ${e.field} from ${e.institution}`).join('; ')}
Summary: ${profile.summary}

## Target Preferences
Job Titles: ${settings.targetJobTitles.join(', ')}
Locations: ${settings.targetLocations.join(', ')}
Salary: ${settings.targetSalary ? `${settings.targetSalary} ${settings.targetCurrency}` : 'Negotiable'}

## Job Description
Title: ${jd.jobTitle}
Company: ${jd.company}
Location: ${jd.location}
---
${jd.jd.slice(0, 4000)}`;
}

function buildFillPrompt(fields: FormField[], profile: UserProfile, jd: string, settings: AppSettings): string {
  const fieldsText = fields.map((f, i) => {
    let desc = `Field ${i + 1}: id="${f.id}", name="${f.name}", type="${f.type}", label="${f.label}"`;
    if (f.options?.length) desc += `, options=[${f.options.map(o => `"${o.text}(${o.value})"`).join(', ')}]`;
    if (f.required) desc += ' [REQUIRED]';
    return desc;
  }).join('\n');

  return `You are a job application assistant. Map the user's profile to the form fields.

Return ONLY valid JSON: { "fieldId_or_name": "value_to_fill" }

Rules:
1. Match fields to profile data accurately.
2. For select/dropdown fields, use the exact option VALUE.
3. For open-ended questions, write concise professional answers using the profile.
4. For checkboxes (consent/terms), return "true".
5. Target Salary: ${settings.targetSalary} ${settings.targetCurrency}.
6. Return ONLY the JSON, no markdown.

## Profile
${profile.firstName} ${profile.lastName} | ${profile.email} | ${profile.phone}
Skills: ${profile.skills.join(', ')}
Experience: ${profile.experience.map(e => `${e.title} at ${e.company}`).join('; ')}

## Job Description
${jd.slice(0, 2000)}

## Form Fields
${fieldsText}`;
}
