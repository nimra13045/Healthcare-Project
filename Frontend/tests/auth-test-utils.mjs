import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) };
}
export function token(role = 'patient', exp = Math.floor(Date.now() / 1000) + 600, extra = {}) {
  const claims = { sub: '11111111-1111-4111-8111-111111111111', email: 'test@example.com', role, exp, ...extra };
  return `${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.test-signature`;
}
export function loadAuth({ fetch = async () => { throw new Error('Real network is forbidden'); }, api = 'http://localhost:3001/', pathname = '/' } = {}) {
  const events = new EventTarget();
  const redirects = [];
  const window = {
    localStorage: storage(), sessionStorage: storage(),
    location: { origin: 'http://localhost:3000', pathname, search: '', replace: url => redirects.push(url) },
    dispatchEvent: event => events.dispatchEvent(event),
  };
  const modules = new Map();
  function load(file) {
    if (modules.has(file)) return modules.get(file);
    const exports = {};
    modules.set(file, exports);
    const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
    const context = { exports, module: { exports }, process: { env: { NODE_ENV: 'development', NEXT_PUBLIC_API_URL: api } }, window,
      URL, URLSearchParams, fetch, Headers, FormData, AbortSignal, Event, atob, TextDecoder, Uint8Array,
      require: name => {
        if (name === './organization-category' || name === '@/lib/organization-category') return load('lib/organization-category.ts');
        if (name === './auth-session' || name === '@/lib/auth-session') return load('lib/auth-session.ts');
        if (name === '@/lib/auth-api' || name === './auth-api') return load('lib/auth-api.ts');
        if (name === 'next/navigation') return { usePathname: () => pathname, useRouter: () => ({ replace: url => redirects.push(url) }) };
        return require(name);
      },
    };
    vm.runInNewContext(compiled, context, { filename: file });
    return exports;
  }
  return { api: load('lib/auth-api.ts'), session: load('lib/auth-session.ts'), window, redirects, load };
}
