// The Vercel function with a stand-in for Supabase's REST API.
import test from 'node:test';
import assert from 'node:assert/strict';

test('the website function plays a round through the Supabase store', async () => {
  const rows = new Map(), seen = [];
  globalThis.fetch = async (url, { method, headers, body }) => {
    const u = new URL(url), eq = (k) => u.searchParams.get(k)?.replace('eq.', ''), send = (status, x) => new Response(JSON.stringify(x), { status });
    assert.equal(u.origin + u.pathname, 'https://x.supabase.co/rest/v1/rooms');
    seen.push(headers);
    const row = rows.get(eq('code')), data = body && JSON.parse(body);
    if (method === 'GET') return send(200, row ? [structuredClone(row)] : []);
    if (method === 'POST') { if (rows.has(data.code)) return send(409, {}); rows.set(data.code, data); return send(201, [{ code: data.code }]); }
    if (method === 'PATCH') { if (!row || String(row.version) !== eq('version')) return send(200, []); Object.assign(row, data); return send(200, [{ code: row.code }]); }
    return send(200, []);
  };
  const { default: handler } = await import('../api/room.js');
  const call = async (body, method = 'POST') => {
    const res = { setHeader() {}, status(s) { this.code = s; return this; }, json(x) { this.body = x; return this; } };
    await handler({ method, body }, res);
    return res;
  };
  assert.equal((await call({})).body.error, 'setup');
  Object.assign(process.env, { SUPABASE_URL: 'https://x.supabase.co/', SUPABASE_SECRET_KEY: 'sb_secret_test' });
  assert.equal((await call(null, 'GET')).code, 405);
  assert.equal((await call({ op: 'constructor' })).code, 400);
  const host = (await call({ op: 'create', name: 'An' })).body, { code } = host.view;
  const joined = await Promise.all(['B', 'C', 'D', 'E'].map((name) => call({ op: 'join', code, name })));
  assert.ok(joined.every((r) => r.code === 200));
  const go = await call({ op: 'act', code, token: host.token, action: { type: 'startGame', id: 'nhin-hinh', step: 0 } });
  assert.equal(go.body.view.current.live.phase, 'ready');
  assert.equal(go.body.view.players.length, 5);
  assert.equal((await call({ op: 'view', code, token: host.token, since: go.body.version })).body.same, true);
  assert.equal((await call({ op: 'join', code: 'ZZZZ', name: 'x' })).body.error, 'no_room');
  assert.ok(seen.every((x) => x.apikey === 'sb_secret_test' && !x.authorization));
});
