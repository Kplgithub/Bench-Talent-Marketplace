'use client';

/** Browser-side API helper. Requests go to the same origin (/api/...), so the session cookie is sent automatically. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public issues?: { path: string; message: string }[]) {
    super(message);
  }
}

export async function req<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: { accept: 'application/json', ...(isForm ? {} : { 'content-type': 'application/json' }), ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body?.error || `Request failed (${res.status})`, body?.code, body?.issues);
  return body as T;
}

export const post = <T = any>(path: string, data?: unknown) => req<T>(path, { method: 'POST', body: data === undefined ? undefined : JSON.stringify(data) });
export const put = <T = any>(path: string, data?: unknown) => req<T>(path, { method: 'PUT', body: JSON.stringify(data ?? {}) });
export const del = <T = any>(path: string, data?: unknown) => req<T>(path, { method: 'DELETE', body: data === undefined ? undefined : JSON.stringify(data) });
export const upload = <T = any>(path: string, form: FormData) => req<T>(path, { method: 'POST', body: form });

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Something went wrong. Please try again.';
}
