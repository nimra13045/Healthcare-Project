import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../lib/auth-api.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
function load(fetch, api = 'http://localhost:3001/') {
  const context = { exports: {}, process: { env: { NODE_ENV: 'development', NEXT_PUBLIC_API_URL: api } }, window: { location: { origin: 'http://localhost:3000' } }, URL, fetch };
  vm.runInNewContext(compiled, context);
  return context.exports;
}

test('uses backend port and preserves a genuine invalid-credentials response', async () => {
  let requested;
  const api = load(async url => { requested = url; return Response.json({ message: 'Invalid credentials' }, { status: 401 }); });
  assert.equal(api.API_URL, 'http://localhost:3001');
  const response = await api.authFetch(api.API_URL + '/auth/login', { method: 'POST' });
  assert.equal(requested, 'http://localhost:3001/auth/login');
  assert.equal(response.status, 401);
});
test('rejects frontend-as-backend configuration before sending credentials', async () => {
  let called = false;
  const api = load(async () => { called = true; }, 'http://localhost:3000');
  await assert.rejects(api.authFetch(api.API_URL + '/auth/login', {}), /API address points to the website/);
  assert.equal(called, false);
});
test('reports a Next.js 404 as a routing error, not invalid credentials', async () => {
  const api = load(async () => new Response('<html>Not found</html>', { status: 404, headers: { 'content-type': 'text/html' } }));
  await assert.rejects(api.authFetch(api.API_URL + '/auth/login', {}), /authentication API was not found/);
});
test('reports an offline backend and defaults development to port 3001', async () => {
  const api = load(async () => { throw new TypeError('fetch failed'); }, '');
  assert.equal(api.API_URL, 'http://localhost:3001');
  await assert.rejects(api.authFetch(api.API_URL + '/auth/login', {}), /Cannot connect to the API/);
});
