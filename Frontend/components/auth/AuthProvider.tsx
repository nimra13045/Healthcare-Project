'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { apiFetch, ApiError } from '@/lib/auth-api';
import { clearSession, LOGOUT_EVENT_KEY, loginUrl, logout, requiredRole, ROLE_ROUTES, SESSION_EVENT, storedToken, tokenClaims, type Session } from '@/lib/auth-session';

type AuthState = { path: string; session: Session | null; status: 'loading' | 'guest' | 'ready' | 'error'; error?: string };
const AuthContext = createContext<{ session: Session | null; logout: typeof logout }>({ session: null, logout });
export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const verifiedToken = useRef<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<AuthState>({ path: '', session: null, status: 'loading' });
  const role = requiredRole(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const refresh = () => {
      verifiedToken.current = null;
      setState({ path: '', session: null, status: 'loading' });
      setRevision(value => value + 1);
    };
    const resume = () => {
      const token = storedToken();
      if (token !== verifiedToken.current || (token && !tokenClaims(token))) refresh();
    };
    const storage = (event: StorageEvent) => {
      if (event.key === LOGOUT_EVENT_KEY) clearSession(false);
      else if (event.key === 'token' || event.key === null) refresh();
    };
    window.addEventListener(SESSION_EVENT, refresh);
    window.addEventListener('storage', storage);
    window.addEventListener('focus', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      window.removeEventListener(SESSION_EVENT, refresh);
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', resume);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function verify() {
      const token = storedToken();
      const claims = token ? tokenClaims(token) : null;
      if (!claims) {
        if (token) clearSession();
        if (active) setState({ path: pathname, status: 'guest', session: null });
        return;
      }
      try {
        const response = await apiFetch('/auth/session', { signal: controller.signal });
        const user = await response.json();
        if (!tokenClaims(token!) || user.userId !== claims.userId || user.role !== claims.role || user.email !== claims.email) {
          throw new ApiError('Please sign in again to verify your account.', 401);
        }
        if (active && storedToken() === token) {
          verifiedToken.current = token;
          setState({ path: pathname, status: 'ready', session: claims });
        }
      } catch (error) {
        if (!active || storedToken() !== token) return;
        if (error instanceof ApiError && error.status === 401) {
          clearSession();
          setState({ path: pathname, status: 'guest', session: null });
        } else setState({ path: pathname, status: 'error', session: null, error: error instanceof Error ? error.message : 'Unable to verify your session.' });
      }
    }
    void verify();
    return () => { active = false; controller.abort(); };
  }, [pathname, revision]);

  useEffect(() => {
    if (!state.session) return;
    const timer = window.setTimeout(() => clearSession(), Math.min(Math.max(0, state.session.expiresAt - Date.now()), 2147483647));
    return () => window.clearTimeout(timer);
  }, [state.session]);

  useEffect(() => {
    if (!role || state.path !== pathname) return;
    if (state.status === 'guest') router.replace(loginUrl(window.location.pathname + window.location.search));
    else if (state.status === 'ready' && state.session && state.session.role !== role) router.replace(ROLE_ROUTES[state.session.role]);
  }, [pathname, role, router, state]);

  const token = mounted ? storedToken() : null;
  const localClaims = token ? tokenClaims(token) : null;
  const verifiedSession = state.path === pathname && state.status === 'ready' ? state.session : null;
  const session = role ? verifiedSession : (verifiedSession ?? (mounted && state.status !== 'guest' ? localClaims : null));
  if (role && (!session || session.role !== role)) {
    return <Box sx={{ minHeight: '100vh', display: 'grid', placeContent: 'center', gap: 2, p: 3 }}>
      {state.path === pathname && state.status === 'error' ? <>
        <Alert severity="error">{state.error}</Alert>
        <Button onClick={() => setRevision(value => value + 1)}>Try again</Button>
        <Button onClick={logout}>Sign out</Button>
      </> : <CircularProgress aria-label="Verifying your session" />}
    </Box>;
  }
  return <AuthContext.Provider value={{ session, logout }}>{children}</AuthContext.Provider>;
}
