import { safeParseApiJson } from './safeApiJson';

export interface WritingServerStatus {
  geminiConfigured: boolean;
  model: string;
  publicServices: {
    translation: string;
    grammar: string;
  };
}

let cachedStatus: WritingServerStatus | null = null;

export async function fetchWritingServerStatus(forceRefresh = false): Promise<WritingServerStatus> {
  if (cachedStatus && !forceRefresh) return cachedStatus;
  try {
    const res = await fetch('/api/writing/status');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const parsed = await safeParseApiJson<WritingServerStatus>(res);
    if (!parsed.ok) throw new Error(parsed.errorMessage);
    cachedStatus = parsed.data;
    return parsed.data;
  } catch {
    return {
      geminiConfigured: false,
      model: 'gemini-4-hydrogen',
      publicServices: {
        translation: 'MyMemory Public API',
        grammar: 'LanguageTool Public API',
      },
    };
  }
}

export async function callServerWritingAi<T = Record<string, unknown>>(
  task: 'grammar' | 'summarize' | 'rewrite' | 'story' | 'translate',
  input: string,
  options?: Record<string, unknown>
): Promise<
  | { available: true; engine: 'gemini-ai'; model: string; result: T }
  | { available: false; reason: string }
> {
  try {
    const res = await fetch('/api/writing/assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task, input, options }),
    });
    const parsed = await safeParseApiJson<{
      available?: boolean;
      reason?: string;
      engine?: 'gemini-ai';
      model?: string;
      result?: T;
      error?: string;
    }>(res, 'Could not parse Writing AI response.');

    if (!parsed.ok) {
      return { available: false, reason: parsed.errorMessage };
    }
    const data = parsed.data;

    if (!res.ok) {
      return { available: false, reason: data.error || `Server error (HTTP ${res.status})` };
    }
    if (!data.available || !data.result) {
      return {
        available: false,
        reason: data.reason || 'Server AI is currently unavailable.',
      };
    }
    return {
      available: true,
      engine: 'gemini-ai',
      model: data.model || 'gemini-4-hydrogen',
      result: data.result,
    };
  } catch {
    return {
      available: false,
      reason: 'Could not reach server AI endpoint; built-in local processing remains active.',
    };
  }
}

export interface LanguageToolApiMatch {
  message: string;
  shortMessage?: string;
  offset: number;
  length: number;
  replacements?: Array<{ value: string }>;
  rule?: { id?: string; category?: { name?: string } };
}

export async function fetchLanguageToolCheck(
  text: string,
  language: 'en-US' | 'en-GB'
): Promise<{ ok: true; matches: LanguageToolApiMatch[] } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/writing/grammar-public', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language }),
    });
    const parsed = await safeParseApiJson<{
      matches?: LanguageToolApiMatch[];
      error?: string;
    }>(res, 'LanguageTool service returned an invalid response.');
    if (!parsed.ok) {
      return { ok: false, error: parsed.errorMessage };
    }
    const data = parsed.data;
    if (!res.ok) {
      return { ok: false, error: data.error || `LanguageTool HTTP ${res.status}` };
    }
    return { ok: true, matches: data.matches ?? [] };
  } catch {
    return {
      ok: false,
      error: 'Unable to reach LanguageTool online service. Using built-in local grammar checks.',
    };
  }
}

export async function fetchPublicTranslation(
  chunks: string[],
  sourceCode: string,
  targetCode: string
): Promise<{ ok: true; translatedText: string; provider: string } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/writing/translate-public', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chunks, sourceCode, targetCode }),
    });
    const parsed = await safeParseApiJson<{
      translatedText?: string;
      provider?: string;
      error?: string;
    }>(res, 'Translation service returned an invalid response.');
    if (!parsed.ok) {
      return { ok: false, error: parsed.errorMessage };
    }
    const data = parsed.data;
    if (!res.ok || !data.translatedText) {
      return {
        ok: false,
        error: data.error || `Translation service error (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      translatedText: data.translatedText,
      provider: data.provider || 'MyMemory Translation API',
    };
  } catch {
    return {
      ok: false,
      error: 'Translation service is offline or unreachable. Online translation requires an active connection.',
    };
  }
}
