import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import React from 'react';

const require = createRequire(import.meta.url);
const id = '11111111-1111-4111-8111-111111111111';
const compiled = ts.transpileModule(readFileSync(new URL('../components/internships/StudentApplicationDialog.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const flush = () => new Promise(resolve => setImmediate(resolve));

// Deterministic hook harness: execute real form handlers, with all API I/O mocked.
async function harness({ duplicate = false, rejectSubmit = false, failedCapability = false } = {}) {
  const states = [], effects = [], requests = [], receipts = [];
  let cursor = 0, first = true;
  const hooks = { ...React,
    useState(initial) { const index = cursor++; if (!(index in states)) states[index] = initial; return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }]; },
    useRef(initial) { const index = cursor++; return states[index] ??= { current: initial }; },
    useEffect(effect) { if (first) effects.push(effect); },
  };
  const request = async (path, options) => {
    requests.push([path, options]);
    if (path === '/auth/me') return { name: 'Synthetic Student', email: 'student@healthconnect.test', role: 'student' };
    if (path === '/internships/my-applications') return duplicate ? [{ id, status: 'Pending', internship: { id } }] : [];
    if (path === '/internships/capabilities') { if (failedCapability) throw new Error('Capabilities unavailable'); return { detailedApplicationsReady: false }; }
    assert.equal(path, `/internships/${id}/apply`);
    if (rejectSubmit) throw new Error('Application not saved');
    return { id, status: 'Pending' };
  };
  const exports = {};
  vm.runInNewContext(compiled, { exports, AbortController, FormData, Error,
    require: name => name === 'react' ? hooks : name === '@/lib/internships-api' ? { internshipsRequest: request } : require(name),
  });
  const render = () => { cursor = 0; const tree = exports.default({ row: { id, title: 'Saved internship' }, onClose() {}, onSaved: receipt => receipts.push(receipt) }); first = false; return tree; };
  render(); effects.forEach(effect => effect()); await flush();
  return { render, requests, receipts };
}
function nodes(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}
function button(tree, label) { return nodes(tree).find(node => node.props?.children === label && typeof node.props?.onClick === 'function'); }

test('dedicated inline form disables CV/details and preserves explicit legacy review submission', async () => {
  const h = await harness(); let tree = h.render();
  assert.equal(nodes(tree).some(n => n.props?.open === true), false);
  assert.equal(nodes(tree).find(n => n.props?.type === 'file').props.disabled, true);
  assert.equal(nodes(tree).find(n => n.props?.component === 'fieldset').props.disabled, true);
  button(tree, 'Review application').props.onClick(); tree = h.render();
  const consent = nodes(tree).find(n => n.props?.control)?.props.control;
  consent.props.onChange({ target: { checked: true } }); tree = h.render();
  button(tree, 'Submit profile-only application').props.onClick(); await flush();
  assert.equal(h.receipts.length, 1); assert.equal(h.receipts[0].status, 'Pending');
  const post = h.requests.find(([, options]) => options?.method === 'POST');
  assert.equal(post[1].body, undefined);
});
test('duplicate or capability failure disables proceeding; failed POST never reports success', async () => {
  for (const options of [{ duplicate: true }, { failedCapability: true }]) {
    const h = await harness(options);
    assert.equal(button(h.render(), 'Review application').props.disabled, true);
    assert.equal(h.requests.some(([, options]) => options?.method === 'POST'), false);
  }
  const h = await harness({ rejectSubmit: true });
  button(h.render(), 'Review application').props.onClick();
  nodes(h.render()).find(n => n.props?.control).props.control.props.onChange({ target: { checked: true } });
  button(h.render(), 'Submit profile-only application').props.onClick(); await flush();
  assert.equal(h.receipts.length, 0);
  assert.ok(nodes(h.render()).some(n => n.props?.children === 'Application not saved'));
});
