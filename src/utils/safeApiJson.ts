export type SafeApiJsonResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; isHtml: boolean; errorMessage: string };

export async function safeParseApiJson<T = Record<string, unknown>>(
  response: Response,
  fallbackError = 'The server returned an unexpected response instead of JSON.'
): Promise<SafeApiJsonResult<T>> {
  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    return {
      ok: false,
      status: response.status,
      isHtml: false,
      errorMessage: 'Unable to read the server response. Please check your connection and try again.',
    };
  }

  const trimmed = rawText.trim();
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<');

  if (!trimmed) {
    return {
      ok: false,
      status: response.status,
      isHtml: false,
      errorMessage:
        response.status >= 500
          ? 'The AI service is temporarily unavailable. Please try again in a moment.'
          : fallbackError,
    };
  }

  if (looksLikeHtml) {
    return {
      ok: false,
      status: response.status,
      isHtml: true,
      errorMessage:
        'LifeHub AI could not reach the backend AI endpoint right now (a web page was returned instead of an AI response). Please refresh the page or try again in a moment.',
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T;
    return { ok: true, status: response.status, data: parsed };
  } catch {
    return {
      ok: false,
      status: response.status,
      isHtml: false,
      errorMessage: fallbackError,
    };
  }
}
