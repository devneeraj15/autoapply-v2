import type { AppSettings, AIProvider } from '../shared/types';

export const MODEL_MAP = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-haiku-5-5',
  gemini: 'gemini-2.0-flash',
  groq: 'llama-3.3-70b-versatile',
};

const DEFAULT_OLLAMA_URL = 'http://localhost:11434';
const DEFAULT_OLLAMA_MODEL = 'llama3';

/** Strip the user's key from any text before it reaches the UI or logs. */
export function redactKey(text: string, apiKey?: string): string {
  if (!apiKey || apiKey.length < 6) return text;
  return text.split(apiKey).join('[REDACTED]');
}

async function httpError(provider: string, res: Response, apiKey?: string): Promise<Error> {
  let body = '';
  try { body = (await res.text()).slice(0, 300); } catch { /* ignore */ }
  const hint = res.status === 401 || res.status === 403 ? ' (invalid or unauthorized API key)' : '';
  return new Error(redactKey(`${provider} error ${res.status}${hint}: ${body}`, apiKey));
}

function isNetworkError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return e instanceof TypeError || /failed to fetch|load failed|fetch failed|ECONNREFUSED|NetworkError/i.test(msg);
}

function ollamaOfflineError(url: string): Error {
  return new Error(`Ollama is not running at ${url}. Please make sure Ollama is open and running on your laptop (run "ollama run llama3" in your terminal).`);
}

// ─── LLM Router ───────────────────────────────────────────────────
export async function callLLM(settings: AppSettings, prompt: string, jsonMode = false): Promise<string> {
  const { aiProvider, apiKey, ollamaUrl, ollamaModel } = settings;

  if (aiProvider === 'ollama') {
    return callOllama(ollamaUrl || DEFAULT_OLLAMA_URL, ollamaModel || DEFAULT_OLLAMA_MODEL, prompt, jsonMode);
  }

  if (!apiKey?.trim()) throw new Error('No API key configured.');

  switch (aiProvider) {
    case 'openai':    return callOpenAI(apiKey, prompt, jsonMode);
    case 'anthropic': return callAnthropic(apiKey, prompt);
    case 'gemini':    return callGemini(apiKey, prompt, jsonMode);
    case 'groq':      return callGroq(apiKey, prompt, jsonMode);
    default:          throw new Error(`Unknown provider: ${aiProvider}`);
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
  if (!res.ok) throw await httpError('OpenAI', res, apiKey);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

async function callAnthropic(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL_MAP.anthropic,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) throw await httpError('Anthropic', res, apiKey);
  const data = await res.json();
  return data.content?.[0]?.text ?? '';
}

async function callGemini(apiKey: string, prompt: string, jsonMode: boolean): Promise<string> {
  // Key goes in a header, not the URL, so it never lands in URL logs/history.
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_MAP.gemini}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 8192,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });
  if (!res.ok) throw await httpError('Gemini', res, apiKey);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callGroq(apiKey: string, prompt: string, jsonMode: boolean): Promise<string> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL_MAP.groq,
      messages: [{ role: 'user', content: prompt }],
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
      temperature: 0.3,
      max_tokens: 4096,
    }),
  });
  if (!res.ok) throw await httpError('Groq', res, apiKey);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

async function callOllama(url: string, model: string, prompt: string, jsonMode: boolean): Promise<string> {
  const endpoint = `${url.replace(/\/$/, '')}/v1/chat/completions`;
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        temperature: 0.3,
        max_tokens: 4096,
      }),
    });
  } catch (e) {
    if (isNetworkError(e)) throw ollamaOfflineError(url);
    throw e;
  }
  if (!res.ok) throw await httpError('Ollama', res);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

// ─── BYOK Key / Connection Test ───────────────────────────────────
export interface KeyTestInput {
  aiProvider: AIProvider;
  apiKey?: string;
  ollamaUrl?: string;
  ollamaModel?: string;
}

/**
 * Verifies a BYOK key (or local Ollama) using each provider's free "list models"
 * endpoint, so no tokens are spent. The key is only sent to the chosen provider.
 */
export async function testApiKey(input: KeyTestInput): Promise<{ provider: AIProvider; message: string }> {
  const { aiProvider } = input;
  const apiKey = input.apiKey?.trim() ?? '';

  if (aiProvider === 'ollama') {
    const base = (input.ollamaUrl || DEFAULT_OLLAMA_URL).replace(/\/$/, '');
    const model = input.ollamaModel || DEFAULT_OLLAMA_MODEL;
    let res: Response;
    try {
      res = await fetch(`${base}/api/tags`);
    } catch (e) {
      if (isNetworkError(e)) throw ollamaOfflineError(base);
      throw e;
    }
    if (!res.ok) throw await httpError('Ollama', res);
    const data = await res.json().catch(() => ({}));
    const names: string[] = Array.isArray(data?.models) ? data.models.map((m: { name?: string }) => m.name ?? '') : [];
    const found = names.some((n) => n === model || n.split(':')[0] === model.split(':')[0]);
    if (!found) {
      throw new Error(`Ollama is running, but model "${model}" is not installed. Run "ollama pull ${model}".${names.length ? ` Installed: ${names.slice(0, 5).join(', ')}` : ''}`);
    }
    return { provider: aiProvider, message: `Ollama is running and "${model}" is available.` };
  }

  if (!apiKey) throw new Error('No API key entered.');

  let req: { url: string; headers: Record<string, string> };
  switch (aiProvider) {
    case 'openai':
      req = { url: 'https://api.openai.com/v1/models', headers: { Authorization: `Bearer ${apiKey}` } };
      break;
    case 'groq':
      req = { url: 'https://api.groq.com/openai/v1/models', headers: { Authorization: `Bearer ${apiKey}` } };
      break;
    case 'anthropic':
      req = {
        url: 'https://api.anthropic.com/v1/models',
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      };
      break;
    case 'gemini':
      req = { url: 'https://generativelanguage.googleapis.com/v1beta/models', headers: { 'x-goog-api-key': apiKey } };
      break;
    default:
      throw new Error(`Unknown provider: ${aiProvider}`);
  }

  let res: Response;
  try {
    res = await fetch(req.url, { method: 'GET', headers: req.headers });
  } catch (e) {
    if (isNetworkError(e)) throw new Error(`Could not reach ${aiProvider}. Check your internet connection.`);
    throw e;
  }
  const label = aiProvider.charAt(0).toUpperCase() + aiProvider.slice(1);
  if (!res.ok) throw await httpError(label, res, apiKey);
  return { provider: aiProvider, message: `${label} key is valid.` };
}

// ─── JSON Cleaning Helper ─────────────────────────────────────────
/** Extracts the JSON object from an LLM reply (strips ``` fences and surrounding prose). */
export function cleanJSON(text: string): string {
  let cleaned = (text ?? '').replace(/```(?:json)?\s*/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }
  return cleaned;
}

/** cleanJSON + JSON.parse; throws a clear error when the model returned non-JSON. */
export function parseLLMJson<T = unknown>(text: string): T {
  const parsed = JSON.parse(cleanJSON(text));
  if (parsed === null || typeof parsed !== 'object') throw new Error('AI did not return a JSON object.');
  return parsed as T;
}
