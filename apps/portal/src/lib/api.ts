const BASE_URL = (process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:3001/v1').replace(/\/$/, '');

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

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const body = await res.json() as { success: boolean; data?: T; error?: string; code?: string };

  if (!body.success) {
    throw new ApiError(res.status, body.code ?? 'ERROR', body.error ?? 'Something went wrong');
  }

  return body.data as T;
}
