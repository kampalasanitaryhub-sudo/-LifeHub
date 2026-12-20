import { safeParseApiJson } from './safeApiJson';

export interface SocialServerStatus {
  geminiConfigured: boolean;
  model: string;
}

export type SocialAiTask =
  | 'instagram-caption'
  | 'tiktok-caption'
  | 'youtube-description'
  | 'hashtags'
  | 'bio'
  | 'username'
  | 'post-idea';

let cachedSocialStatus: SocialServerStatus | null = null;

export async function fetchSocialServerStatus(forceRefresh = false): Promise<SocialServerStatus> {
  if (cachedSocialStatus && !forceRefresh) return cachedSocialStatus;
  try {
    const res = await fetch('/api/social/status');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const parsed = await safeParseApiJson<SocialServerStatus>(res);
    if (!parsed.ok) throw new Error(parsed.errorMessage);
    cachedSocialStatus = parsed.data;
    return parsed.data;
  } catch {
    return {
      geminiConfigured: false,
      model: 'gemini-4-hydrogen',
    };
  }
}

export async function callServerSocialAi<T = Record<string, unknown>>(
  task: SocialAiTask,
  input: string,
  options?: Record<string, unknown>
): Promise<
  | { available: true; engine: 'gemini-ai'; model: string; result: T }
  | { available: false; reason: string }
> {
  try {
    const res = await fetch('/api/social/assist', {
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
    }>(res, 'Could not parse Social AI response.');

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
        reason: data.reason || 'Server AI is currently unavailable; using built-in template engine.',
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
      reason: 'Could not reach server AI endpoint; built-in template engine remains active.',
    };
  }
}
