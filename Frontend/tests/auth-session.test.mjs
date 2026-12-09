import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { loadAuth, token } from './auth-test-utils.mjs';

const routes = { patient: '/patient/dashboard', doctor: '/doctor-dashboard', student: '/student', organization: '/organization-dashboard', admin: '/admin' };
test('application route requires student and retains its return destination', () => {
  const { session } = loadAuth();
  const path = '/internships/11111111-1111-4111-8111-111111111111/apply';
  assert.equal(session.requiredRole(path), 'student');
  assert.equal(session.loginDestination(path, 'student'), path);
  for (const role of ['patient', 'doctor', 'organization', 'admin']) assert.equal(session.loginDestination(path, role), routes[role]);
});
for (const [role, route] of Object.entries(routes)) {
  test(`${role}: correct destination, all other dashboards denied, and SSR hides dashboard`, () => {
    const { session, load } = loadAuth({ pathname: route });
    assert.equal(session.loginDestination(route + '?tab=appointments', role), route + '?tab=appointments');
    for (const [otherRole, otherRoute] of Object.entries(routes)) {
      assert.equal(session.requiredRole(otherRoute), otherRole);
      if (otherRole !== role) assert.equal(session.loginDestination(otherRoute, role), route);
    }
    const Provider = load('components/auth/AuthProvider.tsx').default;
    const html = renderToString(React.createElement(Provider, null, 'PRIVATE_DASHBOARD_CONTENT'));
    assert.ok(!html.includes('PRIVATE_DASHBOARD_CONTENT'));
    assert.ok(html.includes('Verifying your session'));
  });
}

test('public pages including singular internship stay visible', () => {
  const { session, load } = loadAuth({ pathname: '/internship' });
  assert.equal(session.requiredRole('/internship'), null);
  assert.equal(session.loginDestination('/internship', 'student'), '/internship');
  assert.equal(session.loginDestination('/internships', 'patient'), '/internships');
  const Provider = load('components/auth/AuthProvider.tsx').default;
  assert.ok(renderToString(React.createElement(Provider, null, 'PUBLIC_CONTENT')).includes('PUBLIC_CONTENT'));
});

test('rejects unsafe, external, auth-loop and wrong-role return destinations', () => {
  const { session } = loadAuth();
  for (const url of ['https://evil.example', '//evil.example', '/\\evil.example', '/login', '/register', '/reset-password?token=x', '/%61dmin', '/doctor-dashboard', '/%zz', '/%2f%2fevil.example']) {
    assert.equal(session.loginDestination(url, 'patient'), '/patient/dashboard');
  }
  assert.equal(session.loginDestination('/book-appointment?id=123', 'patient'), '/book-appointment?id=123');
  assert.equal(session.requiredRole('/patient/settings'), 'patient');
  assert.equal(session.requiredRole('/%61dmin'), 'admin');
});

test('remembers only when selected and removes legacy flags on login/logout', () => {
  const { session, window, redirects } = loadAuth();
  window.localStorage.setItem('isLoggedIn', 'true');
  window.localStorage.setItem('user', 'old-user');
  session.saveSession(token(), 'patient', false);
  assert.ok(window.sessionStorage.getItem('token'));
  assert.equal(window.localStorage.getItem('token'), null);
  assert.equal(window.localStorage.getItem('isLoggedIn'), null);
  assert.equal(window.localStorage.getItem('user'), null);
  session.saveSession(token('admin'), 'admin', true);
  assert.ok(window.localStorage.getItem('token'));
  assert.equal(window.sessionStorage.getItem('token'), null);
  session.logout();
  assert.equal(session.storedToken(), null);
  assert.deepEqual(redirects, ['/login']);
});

test('rejects malformed, expired, reset and mismatched-role login tokens', () => {
  const { session } = loadAuth();
  for (const value of ['bad', token('patient', 1), token('owner'), token('patient', undefined, { purpose: 'password-reset' }), token('patient', undefined, { nbf: Date.now() }), token('patient', undefined, { exp: 'later' })]) {
    assert.equal(session.tokenClaims(value), null);
  }
  assert.throws(() => session.saveSession(token('patient'), 'admin', true), /Invalid/);
});

test('protected API sends bearer token only to configured backend and preserves caller headers', async () => {
  const calls = [];
  const { api, session } = loadAuth({ fetch: async (...args) => { calls.push(args); return Response.json({ ok: true }); } });
  const value = token();
  session.saveSession(value, 'patient', false);
  await api.apiFetch('/appointments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(calls[0][0], 'http://localhost:3001/appointments');
  assert.equal(calls[0][1].headers.get('Authorization'), `Bearer ${value}`);
  assert.equal(calls[0][1].headers.get('Content-Type'), 'application/json');
  assert.equal(calls[0][1].redirect, 'error');
  for (const path of ['https://evil.example', '//evil.example', '/\\evil.example']) await assert.rejects(api.apiFetch(path), /Invalid API/);
  assert.equal(calls.length, 1);
});

test('expired session makes no request and clears stored token', async () => {
  let called = false;
  const { api, session, window } = loadAuth({ fetch: async () => { called = true; } });
  window.localStorage.setItem('token', token('patient', 1));
  await assert.rejects(api.apiFetch('/auth/session'), error => error.status === 401);
  assert.equal(called, false);
  assert.equal(session.storedToken(), null);
});

test('401 clears session; 403 and resource 404 retain it with distinct errors', async () => {
  for (const status of [401, 403, 404]) {
    const { api, session } = loadAuth({ fetch: async () => Response.json({}, { status }) });
    session.saveSession(token(), 'patient', true);
    await assert.rejects(api.apiFetch('/appointments'), error => error.status === status);
    assert.equal(session.storedToken() !== null, status !== 401);
  }
});

test('a stale request 401 cannot clear a newer login', async () => {
  let finish;
  const { api, session } = loadAuth({ fetch: () => new Promise(resolve => { finish = resolve; }) });
  session.saveSession(token(), 'patient', true);
  const pending = api.apiFetch('/auth/session');
  const newer = token('doctor');
  session.saveSession(newer, 'doctor', true);
  finish(Response.json({}, { status: 401 }));
  await assert.rejects(pending, error => error.status === 401);
  assert.equal(session.storedToken(), newer);
});

test('network failure is retryable without destroying session', async () => {
  const { api, session } = loadAuth({ fetch: async () => { throw new Error('offline'); } });
  session.saveSession(token(), 'patient', false);
  await assert.rejects(api.apiFetch('/auth/session'), /Cannot connect/);
  assert.ok(session.storedToken());
});

test('public login/reset requests never attach bearer credentials or clear sessions on 401', async () => {
  const calls = [];
  const { api, session } = loadAuth({ fetch: async (...args) => { calls.push(args); return Response.json({}, { status: 401 }); } });
  session.saveSession(token('admin'), 'admin', true);
  for (const path of ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password']) {
    const response = await api.authFetch(api.API_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(response.status, 401);
  }
  assert.ok(calls.every(([, options]) => !new Headers(options.headers).has('Authorization')));
  assert.ok(session.storedToken());
});
