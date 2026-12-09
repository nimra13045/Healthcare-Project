import { clearSession, storedToken, tokenClaims } from './auth-session';

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:3001"
    : "https://healthcare-project-production-cace.up.railway.app")
).replace(/\/+$/, "");

export async function authFetch(url: string, options: RequestInit): Promise<Response> {
  if (new URL(url).origin !== new URL(API_URL).origin) throw new Error('Invalid API address.');
  if (typeof window !== "undefined" && new URL(url).origin === window.location.origin) {
    throw new Error("The API address points to the website. Set NEXT_PUBLIC_API_URL to the backend address (locally http://localhost:3001) and restart the frontend.");
  }
  let response: Response;
  try {
    response = await fetch(url, { ...options, signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000), cache: 'no-store', redirect: 'error' });
  } catch {
    throw new Error("Cannot connect to the API. Start the backend and check NEXT_PUBLIC_API_URL (locally http://localhost:3001).");
  }
  if (response.status === 404 || !response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("The authentication API was not found. Check the backend address and restart both servers. This is not a password error.");
  }
  return response;
}
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

// Protected requests only. Public auth endpoints continue using authFetch.
export async function apiFetch(path: string, options: RequestInit = {}, timeoutMs = 15000): Promise<Response> {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 75000) throw new Error('Invalid request timeout.');
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) throw new Error('Invalid API path.');
  const url = new URL(API_URL + path);
  if (url.origin !== new URL(API_URL).origin || (typeof window !== 'undefined' && url.origin === window.location.origin)) throw new Error('Invalid API address.');
  const token = storedToken();
  if (!token || !tokenClaims(token)) {
    clearSession();
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(url.href, { ...options, headers, cache: 'no-store', redirect: 'error',
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs) });
  } catch { throw new Error('Cannot connect to the API. Please check your connection and try again.'); }
  if (response.status === 401) {
    if (storedToken() === token) clearSession();
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }
  if (response.status === 403) throw new ApiError('Your account does not have permission for this action.', 403);
  if (response.status === 400 || response.status === 409) {
    const details = await response.clone().json().catch(() => ({}));
    if (typeof details.message === 'string') throw new ApiError(details.message, response.status);
  }
  if (!response.ok) throw new ApiError(`The request failed (HTTP ${response.status}). Please try again.`, response.status);
  return response;
}
