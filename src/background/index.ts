import type { UserProfile, AppSettings, ScrapedJD, FormField, HiringManagerInfo, OutreachAnalysis } from '../shared/types';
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

      case 'MERGE_LINKEDIN_PROFILE': {
        const { linkedInText, currentProfile } = message.payload as { linkedInText: string; currentProfile: UserProfile };
        return await handleMergeLinkedIn(linkedInText, currentProfile);
      }

      case 'DRAFT_OUTREACH': {
        const { manager, profile, jd } = message.payload as { manager: HiringManagerInfo; profile: UserProfile; jd: ScrapedJD };
        return await handleDraftOutreach(manager, profile, jd);
      }

      case 'GENERATE_OUTREACH_ANALYSIS': {
        const { manager, profile, jd } = message.payload as { manager: HiringManagerInfo; profile: UserProfile; jd: ScrapedJD };
        return await handleGenerateOutreachAnalysis(manager, profile, jd);
      }

      case 'CUSTOMIZE_RESUME': {
        const { profile, jd } = message.payload as { profile: UserProfile; jd: ScrapedJD };
        return await handleCustomizeResume(profile, jd);
      }

      case 'GET_LINKEDIN_COOKIE': {
        return await handleGetLinkedInCookie();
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
      max_tokens: 4096,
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
        max_tokens: 4096,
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

// ─── Phase 3 Support Functions ────────────────────────────────────
async function handleMergeLinkedIn(linkedInText: string, currentProfile: UserProfile): Promise<BgResponse> {
  const settings = await getSettings();
  const prompt = `You are a resume data auditor. Compare the LinkedIn profile text below with the user's current resume profile. Identify any new jobs, experiences, achievements, skills, or projects that are in the LinkedIn text but missing/incomplete in the current profile.

Keep descriptions very brief and tight (max 3 bullet points per job entry) to prevent output truncation.
Return ONLY a valid JSON object suggesting additions and modifications to merge:
{
  "summary": "Updated summary merging both if appropriate (max 2-3 sentences)",
  "skills": ["added_skill1", "added_skill2"],
  "experience": [{"company":"","title":"","startDate":"YYYY-MM","endDate":"YYYY-MM or null","description":"Bullet points containing accomplishments (concise, newline-separated)"}],
  "education": [{"institution":"","degree":"","field":"","startYear":0,"endYear":0}]
}

CURRENT PROFILE:
${JSON.stringify(currentProfile)}

LINKEDIN PROFILE TEXT:
${linkedInText}`;

  const text = await callLLM(settings, prompt, true);
  try {
    const cleaned = cleanJSON(text);
    const parsed = JSON.parse(cleaned);
    return { success: true, data: parsed };
  } catch (e: any) {
    return { success: false, error: 'Failed to merge profiles. AI returned: ' + text.slice(0, 300) };
  }
}

async function handleDraftOutreach(manager: HiringManagerInfo, profile: UserProfile, jd: ScrapedJD): Promise<BgResponse> {
  const settings = await getSettings();
  const prompt = `You are a senior professional networking coach. Draft a highly personalized, compelling cold outreach email to a hiring manager/recruiter about a specific job posting.

Hiring Manager: ${manager.name} (${manager.title})
Company: ${jd.company}
Role: ${jd.jobTitle}

Candidate: ${profile.firstName} ${profile.lastName}
Relevant Experience: ${profile.experience.map(e => `${e.title} at ${e.company}`).join('; ')}
Relevant Skills: ${profile.skills.join(', ')}

Job Description:
${jd.jd.slice(0, 2000)}

Requirements:
1. Keep it short (max 150 words).
2. Customize it to show exactly why the candidate is a strong fit for this specific JD.
3. Include a call to action (e.g. asking for a 10-minute chat or stating application submission).
4. Write in a warm, professional, authentic tone (no AI buzzwords).

Return the email draft as plain text.`;

  try {
    const text = await callLLM(settings, prompt, false);
    return { success: true, data: { draftEmail: text } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

async function handleGenerateOutreachAnalysis(
  manager: HiringManagerInfo, profile: UserProfile, jd: ScrapedJD
): Promise<BgResponse> {
  const settings = await getSettings();
  const prompt = `You are a Senior Staff Product Engineer and critical Designer. Cross-analyze the candidate's resume/profile details below against the target job posting to find the highest-impact intersections.
Also, compile a concise, constructive, and wittily critical "Product/Engineering Analysis" proposing how the company could improve their current product, user experience, or architecture.

Company: ${jd.company}
Role: ${jd.jobTitle}
Hiring Manager: ${manager.name} (${manager.title})

Candidate Resume Profile:
- Summary: ${profile.summary}
- Skills: ${profile.skills.join(', ')}
- Experience: ${profile.experience.map(e => `${e.title} at ${e.company} (${e.description})`).join('; ')}

Job Description:
${jd.jd.slice(0, 3000)}

Return ONLY a valid JSON object matching this schema:
{
  "pitch": "A 2-3 sentence personalized pitch linking candidate experience to the company's domain, written in a warm, professional, witty tone.",
  "critique": "A sharp, intelligent, and constructively critical observation of a product/engineering choice the company makes today (e.g. Stripe checkout conversion, Airbnb room categorization UX, etc.) and why it's suboptimal.",
  "recommendations": [
    "A wittily phrased engineering/design recommendation to resolve the critique.",
    "Another recommendation pointing out a technical/product opportunity."
  ],
  "combinedEmail": "The full outreach email ready to be copied. It must combine the personalized pitch, the critique, and the recommendations in a cohesive, highly professional, yet witty cold email layout (max 200 words). Make it sound incredibly premium and authentic, avoiding AI jargon."
}
`;

  const text = await callLLM(settings, prompt, true);
  try {
    const cleaned = cleanJSON(text);
    const parsed = JSON.parse(cleaned);
    return { success: true, data: parsed };
  } catch (e: any) {
    return { success: false, error: 'Failed to generate value critique pitch. AI returned: ' + text.slice(0, 300) };
  }
}

async function handleCustomizeResume(profile: UserProfile, jd: ScrapedJD): Promise<BgResponse> {
  const settings = await getSettings();
  const prompt = `You are an expert resume writer. Customize the user's resume summary and experience bullet points to match the target job description. Focus on highlighting achievements, tools, and technical keywords mentioned in the JD.

Return ONLY a valid JSON object matching the TailoredResume structure:
{
  "jobId": "${Date.now().toString()}",
  "jobTitle": "${jd.jobTitle}",
  "company": "${jd.company}",
  "summary": "Tailored 2-3 sentence resume summary",
  "experience": [
    {
      "id": "match existing experience ID exactly",
      "company": "company name",
      "title": "title",
      "startDate": "YYYY-MM",
      "endDate": "YYYY-MM or null",
      "description": "Tailored accomplishments matching keywords, newline-separated bullet points"
    }
  ],
  "skills": ["tailored", "skills", "list"]
}

BASE PROFILE:
${JSON.stringify(profile)}

JOB DESCRIPTION:
${jd.jd.slice(0, 3000)}`;

  const text = await callLLM(settings, prompt, true);
  try {
    const cleaned = cleanJSON(text);
    const parsed = JSON.parse(cleaned);
    return { success: true, data: parsed };
  } catch (e: any) {
    return { success: false, error: 'Failed to customize resume. AI returned: ' + text.slice(0, 300) };
  }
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

async function handleGetLinkedInCookie(): Promise<BgResponse> {
  return new Promise((resolve) => {
    chrome.cookies.get({ url: 'https://www.linkedin.com', name: 'li_at' }, (cookie) => {
      if (chrome.runtime.lastError) {
        resolve({ success: false, error: chrome.runtime.lastError.message });
      } else if (cookie) {
        resolve({ success: true, data: { cookieValue: cookie.value } });
      } else {
        resolve({ success: false, error: 'LinkedIn session cookie (li_at) not found. Please log in to LinkedIn first in this browser.' });
      }
    });
  });
}
