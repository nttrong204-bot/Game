// Rooms in one Supabase table, through its REST API. Server only.
const KEEP_DAYS = 3;

export function supabaseStore(url, key) {
  const base = url.replace(/\/+$/, '') + '/rest/v1/rooms';
  const headers = { apikey: key, 'content-type': 'application/json', prefer: 'return=representation' };
  if (key.startsWith('eyJ')) headers.authorization = 'Bearer ' + key; // older service_role keys
  async function call(method, query, body) {
    const res = await fetch(base + query, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    if (res.status === 409) return null;
    if (!res.ok) throw new Error(`Supabase ${method} ${res.status}: ${await res.text()}`);
    return res.json();
  }
  const at = (code) => `?code=eq.${encodeURIComponent(code)}`;
  return {
    async get(code) { return (await call('GET', at(code) + '&select=version,state'))[0] ?? null; },
    async insert(code, state) { return !!(await call('POST', '?select=code', { code, version: 1, state })); },
    async save(code, version, state) {
      const rows = await call('PATCH', `${at(code)}&version=eq.${version}&select=code`, { version: version + 1, state, updated_at: new Date().toISOString() });
      return rows.length === 1;
    },
    async cleanup() {
      const old = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
      await call('DELETE', `?updated_at=lt.${encodeURIComponent(old)}&select=code`).catch((e) => console.error(e));
    },
  };
}
