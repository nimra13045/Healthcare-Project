import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAuth, token } from './auth-test-utils.mjs';

test('admin metrics use protected API and preserve real empty totals', async () => {
  let request;
  const { load, session } = loadAuth({ fetch: async (...args) => { request = args; return Response.json({ totalAppointments: 0, totalInternships: 8 }); } });
  const jwt = token('admin'); session.saveSession(jwt, 'admin', false);
  const result = await load('lib/admin-api.ts').getAdminMetrics();
  assert.equal(result.totalAppointments, 0); assert.equal(result.totalInternships, 8);
  assert.equal(new URL(request[0]).pathname, '/admin/metrics');
  assert.equal(request[1].headers.get('Authorization'), 'Bearer ' + jwt);
  assert.equal(request[1].cache, 'no-store');
});
test('denied, failed and malformed metrics never become zero counts', async () => {
  for (const status of [401, 403, 500]) {
    const { load, session } = loadAuth({ fetch: async () => Response.json({}, { status }) });
    session.saveSession(token('admin'), 'admin', false);
    await assert.rejects(load('lib/admin-api.ts').getAdminMetrics());
  }
  for (const data of [{}, { totalAppointments: -1, totalInternships: 0 }, { totalAppointments: '0', totalInternships: 0 }]) {
    const { load, session } = loadAuth({ fetch: async () => Response.json(data) });
    session.saveSession(token('admin'), 'admin', false);
    await assert.rejects(load('lib/admin-api.ts').getAdminMetrics(), /Invalid metrics/);
  }
});
