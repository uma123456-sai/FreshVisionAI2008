export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
}

/**
 * Safely fetches a JSON API endpoint and converts HTML, plain-text 404/500 pages
 * (e.g. Vercel "The page could not be found"), timeouts, or network failures into
 * clear user-friendly errors instead of JSON syntax errors.
 */
export async function safeFetchJson<T>(
  url: string,
  options: SafeFetchOptions = {}
): Promise<T> {
  const { timeoutMs = 45000, ...fetchOptions } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchOptions,
      headers: {
        Accept: 'application/json',
        ...(fetchOptions.headers || {}),
      },
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timer);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiRequestError(
        'The inspection request timed out. Please try again with a smaller or clearer image.',
        408,
        'TIMEOUT'
      );
    }
    throw new ApiRequestError(
      'Unable to reach the FreshVision AI backend server. Please check your internet connection and try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  window.clearTimeout(timer);

  const rawText = await response.text();
  const contentType = response.headers.get('content-type') || '';

  let parsed: Record<string, unknown> | null = null;
  if (rawText.trim()) {
    const looksLikeJson =
      contentType.toLowerCase().includes('application/json') ||
      rawText.trim().startsWith('{') ||
      rawText.trim().startsWith('[');

    if (looksLikeJson) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }
  }

  if (!response.ok) {
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      throw new ApiRequestError(
        parsed.error,
        response.status,
        typeof parsed.code === 'string' ? parsed.code : undefined
      );
    }

    if (response.status === 404) {
      throw new ApiRequestError(
        'The inspection API endpoint (/api/inspect) was not found on this deployment. Redeploy with vercel.json and the /api serverless functions enabled, or run the Express server locally.',
        404,
        'API_NOT_FOUND'
      );
    }

    if (response.status === 413) {
      throw new ApiRequestError(
        'The uploaded image is too large for the server limit. Please select a smaller image and retry.',
        413,
        'PAYLOAD_TOO_LARGE'
      );
    }

    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new ApiRequestError(
        'The AI analysis service is temporarily unavailable or timed out. Please wait a moment and try again.',
        response.status,
        'SERVICE_UNAVAILABLE'
      );
    }

    throw new ApiRequestError(
      `The server returned an unexpected response (HTTP ${response.status}). Please retry or verify your backend configuration.`,
      response.status,
      'NON_JSON_ERROR'
    );
  }

  if (!parsed) {
    throw new ApiRequestError(
      'The backend did not return valid JSON data. Please check that the API routes (/api/*) are deployed correctly.',
      response.status,
      'INVALID_JSON_RESPONSE'
    );
  }

  return parsed as T;
}
