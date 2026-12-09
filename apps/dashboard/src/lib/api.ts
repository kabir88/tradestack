import { getToken, clearAuth } from './auth';


export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const CONFIGURED_API_URL = (process.env['NEXT_PUBLIC_API_URL'] ?? '').replace(/\/$/, '');

/**
 * Where API calls go.
 * In the browser, an API URL on the same host but another port (Replit's
 * `…replit.dev:3001`, or `localhost:3001`) is swapped for the same-origin
 * `/v1` path, which next.config proxies to the API. Calling the other port
 * directly fails on Replit: its preview proxy redirects the CORS preflight,
 * so the browser blocks the request before it reaches the API.
 */
function apiBaseUrl(): string {
  if (typeof window === 'undefined') {
    return CONFIGURED_API_URL || 'http://localhost:3001/v1';
  }
  if (!CONFIGURED_API_URL) return '/v1';
  if (CONFIGURED_API_URL.startsWith('/')) return CONFIGURED_API_URL;
  try {
    const url = new URL(CONFIGURED_API_URL);
    if (url.hostname === window.location.hostname && url.port !== window.location.port) return '/v1';
  } catch {
    // Not a valid URL: use it as written.
  }
  return CONFIGURED_API_URL;
}

const NETWORK_ERROR_MESSAGE = "Can't reach the TradeStack server right now. Check your connection and try again.";

async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK_ERROR_MESSAGE);
  }
}

async function readBody<T>(res: Response): Promise<{ success: boolean; data?: T; error?: string; code?: string }> {
  try {
    return await res.json() as { success: boolean; data?: T; error?: string; code?: string };
  } catch {
    throw new ApiError(res.status, 'BAD_RESPONSE', `The server returned an unexpected response (HTTP ${res.status}). Try again in a moment.`);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await send(`${apiBaseUrl()}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearAuth();
    window.location.href = '/login';
    throw new ApiError(401, 'UNAUTHORIZED', 'Session expired');
  }

  const body = await readBody<T>(res);

  if (!body.success) {
    throw new ApiError(res.status, body.code ?? 'ERROR', body.error ?? 'Something went wrong');
  }

  return body.data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(data) }),
  patch: <T>(path: string, data: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),

  async uploadFiles<T>(path: string, formData: FormData): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await send(`${apiBaseUrl()}${path}`, { method: 'POST', headers, body: formData });

    if (res.status === 401) {
      clearAuth();
      window.location.href = '/login';
      throw new ApiError(401, 'UNAUTHORIZED', 'Session expired');
    }

    const body = await readBody<T>(res);
    if (!body.success) {
      throw new ApiError(res.status, body.code ?? 'ERROR', body.error ?? 'Something went wrong');
    }
    return body.data as T;
  },
};
