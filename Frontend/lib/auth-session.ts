export const ROLE_ROUTES = {
  patient: '/patient/dashboard', doctor: '/doctor-dashboard', student: '/student',
  organization: '/organization-dashboard', admin: '/admin',
} as const;
export type Role = keyof typeof ROLE_ROUTES;
export type Session = { userId: string; email: string; role: Role; expiresAt: number };
export const SESSION_EVENT = 'MedBridge:session';
export const LOGOUT_EVENT_KEY = 'MedBridge:logout';

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && Object.hasOwn(ROLE_ROUTES, value);
}

// These claims are only a local expiry check. The API must verify the signature.
export function tokenClaims(token: string): Session | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || parts.some(part => !part)) return null;
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')), char => char.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof claims.sub !== 'string' || !claims.sub || typeof claims.email !== 'string' ||
        !isRole(claims.role) || typeof claims.exp !== 'number' || !Number.isFinite(claims.exp) ||
        claims.exp * 1000 <= Date.now() || claims.purpose !== undefined ||
        (claims.nbf !== undefined && (typeof claims.nbf !== 'number' || claims.nbf * 1000 > Date.now()))) return null;
    return { userId: claims.sub, email: claims.email, role: claims.role, expiresAt: claims.exp * 1000 };
  } catch { return null; }
}

export function storedToken(): string | null {
  if (typeof window === 'undefined') return null;
  try { return window.sessionStorage.getItem('token') || window.localStorage.getItem('token'); }
  catch { return null; }
}

export function clearSession(broadcast = true) {
  if (typeof window === 'undefined') return;
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try {
      for (const key of ['token', 'user', 'remember_me', 'isLoggedIn', 'student_profile']) window[name].removeItem(key);
    } catch { /* Storage can be disabled by the browser. */ }
  }
  try { if (broadcast) window.localStorage.setItem(LOGOUT_EVENT_KEY, String(Date.now())); } catch { /* Optional cross-tab notification. */ }
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function saveSession(token: unknown, role: unknown, remember: boolean) {
  if (typeof token !== 'string' || !isRole(role)) throw new Error('Invalid login response. Please try again.');
  const claims = tokenClaims(token);
  if (!claims || claims.role !== role) throw new Error('Invalid or expired login session. Please sign in again.');
  clearSession(false);
  try {
    const storage = remember ? window.localStorage : window.sessionStorage;
    storage.setItem('token', token);
  } catch { throw new Error('Browser storage is unavailable. Please enable it to sign in.'); }
  window.dispatchEvent(new Event(SESSION_EVENT));
  return claims;
}

export function requiredRole(pathname: string): Role | null {
  try { pathname = decodeURIComponent(pathname).replace(/\/+/g, '/'); } catch { /* Invalid routes do not match a dashboard. */ }
  if (/^\/internships\/[0-9a-f-]{36}\/apply\/?$/i.test(pathname)) return 'student';
  for (const [role, route] of Object.entries(ROLE_ROUTES)) {
    const root = role === 'patient' ? '/patient' : route;
    if (pathname === root || pathname.startsWith(root + '/')) return role as Role;
  }
  return null;
}

export function loginDestination(requested: string | null, role: Role): string {
  const fallback = ROLE_ROUTES[role];
  if (!requested || !requested.startsWith('/') || requested.startsWith('//') || /[\\\x00-\x20]/.test(requested)) return fallback;
  try {
    const url = new URL(requested, 'https://MedBridge.invalid');
    if (url.origin !== 'https://MedBridge.invalid') return fallback;
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
    const needed = requiredRole(path);
    if (needed && needed !== role) return fallback;
    const publicDestinations = ['/', '/internship', '/internships', '/finddoctor', '/book-appointment', '/online', '/about', '/contact', '/community', '/AIassistant'];
    if (!needed && !publicDestinations.includes(path) && !/^\/doctors\/[^/]+$/.test(path) && !/^\/internships\/[0-9a-f-]{36}$/i.test(path)) return fallback;
    return url.pathname + url.search + url.hash;
  } catch { return fallback; }
}

export function loginUrl(destination: string) {
  return `/login?next=${encodeURIComponent(destination)}`;
}

export function logout() {
  clearSession();
  window.location.replace('/login');
}
