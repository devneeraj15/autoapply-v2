import { describe, it, expect, vi, afterEach } from 'vitest';
import { callLLM, cleanJSON, parseLLMJson, testApiKey, redactKey } from '../src/background/llm';
import type { AppSettings } from '../src/shared/types';

const settings = (over: Partial<AppSettings> = {}): AppSettings => ({
  aiProvider: 'openai', apiKey: '', targetJobTitles: [], targetLocations: [], targetSalary: null,
  targetCurrency: 'USD', autoScrapeJD: true, showHumanFallback: true,
  ollamaUrl: 'http://localhost:11434', ollamaModel: 'llama3', ...over,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('cleanJSON / parseLLMJson', () => {
  it('strips code fences and surrounding prose', () => {
    expect(cleanJSON('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(cleanJSON('Sure! Here it is: {"a":{"b":2}} Hope that helps.')).toBe('{"a":{"b":2}}');
    expect(cleanJSON('```\n{"a":1}\n```')).toBe('{"a":1}');
  });
  it('throws on malformed JSON or non-object output', () => {
    expect(() => parseLLMJson('{"a": 1,,}')).toThrow();
    expect(() => parseLLMJson('I cannot help with that')).toThrow();
    expect(() => parseLLMJson('42')).toThrow(/JSON object/);
    expect(parseLLMJson<{ a: number }>('x {"a":1} y').a).toBe(1);
  });
  it('tolerates empty/undefined input', () => {
    expect(cleanJSON(undefined as unknown as string)).toBe('');
  });
});

describe('callLLM BYOK router', () => {
  it('rejects cloud providers with no key, without making a request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    for (const p of ['openai', 'anthropic', 'gemini', 'groq'] as const) {
      await expect(callLLM(settings({ aiProvider: p, apiKey: '  ' }), 'hi')).rejects.toThrow('No API key configured.');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a clear message when Ollama is offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(callLLM(settings({ aiProvider: 'ollama' }), 'hi')).rejects.toThrow(/Ollama is not running/);
  });

  it('sends each provider its own auth header, never the key in the URL', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes('anthropic')) return Promise.resolve(json({ content: [{ text: 'A' }] }));
      if (url.includes('googleapis')) return Promise.resolve(json({ candidates: [{ content: { parts: [{ text: 'G' }] } }] }));
      return Promise.resolve(json({ choices: [{ message: { content: 'O' } }] }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const key = 'sk-secret-123456';
    expect(await callLLM(settings({ aiProvider: 'openai', apiKey: key }), 'p')).toBe('O');
    expect(await callLLM(settings({ aiProvider: 'groq', apiKey: key }), 'p')).toBe('O');
    expect(await callLLM(settings({ aiProvider: 'anthropic', apiKey: key }), 'p')).toBe('A');
    expect(await callLLM(settings({ aiProvider: 'gemini', apiKey: key }), 'p')).toBe('G');
    expect(await callLLM(settings({ aiProvider: 'ollama' }), 'p')).toBe('O');

    const urls = fetchMock.mock.calls.map((c) => c[0] as string);
    expect(urls.every((u) => !u.includes(key))).toBe(true);
    const headers = fetchMock.mock.calls.map((c) => (c[1] as RequestInit).headers as Record<string, string>);
    expect(headers[0].Authorization).toBe(`Bearer ${key}`);
    expect(headers[2]['x-api-key']).toBe(key);
    expect(headers[3]['x-goog-api-key']).toBe(key);
    expect(headers[4].Authorization).toBeUndefined();
  });

  it('redacts the key from provider error messages', async () => {
    const key = 'sk-leaky-abcdef';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(`bad key ${key}`, { status: 401 })));
    const err = await callLLM(settings({ apiKey: key }), 'p').catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toMatch(/OpenAI error 401/);
    expect((err as Error).message).not.toContain(key);
    expect(redactKey('x sk-abcdef y', 'sk-abcdef')).toBe('x [REDACTED] y');
  });
});

describe('testApiKey', () => {
  it('validates cloud keys via the free models endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ data: [] }));
    vi.stubGlobal('fetch', fetchMock);
    const r = await testApiKey({ aiProvider: 'anthropic', apiKey: 'k-123456' });
    expect(r.message).toMatch(/valid/);
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/models');
  });

  it('fails on missing key, bad key, and network errors', async () => {
    await expect(testApiKey({ aiProvider: 'openai', apiKey: '' })).rejects.toThrow(/No API key/);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 401 })));
    await expect(testApiKey({ aiProvider: 'groq', apiKey: 'gsk-123456' })).rejects.toThrow(/invalid or unauthorized/);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(testApiKey({ aiProvider: 'gemini', apiKey: 'g-123456' })).rejects.toThrow(/Could not reach/);
  });

  it('checks Ollama is running and the model is installed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ models: [{ name: 'llama3:latest' }] })));
    await expect(testApiKey({ aiProvider: 'ollama', ollamaModel: 'llama3' })).resolves.toMatchObject({ provider: 'ollama' });
    await expect(testApiKey({ aiProvider: 'ollama', ollamaModel: 'mistral' })).rejects.toThrow(/ollama pull mistral/);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(testApiKey({ aiProvider: 'ollama' })).rejects.toThrow(/Ollama is not running/);
  });
});
