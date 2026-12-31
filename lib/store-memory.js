// Rooms in memory: for trying the app on one computer. Gone when it stops.
export function memoryStore() {
  const rows = new Map();
  return {
    async get(code) { const r = rows.get(code); return r ? { version: r.version, state: JSON.parse(r.json) } : null; },
    async insert(code, state) { if (rows.has(code)) return false; rows.set(code, { version: 1, json: JSON.stringify(state) }); return true; },
    async save(code, version, state) {
      if (rows.get(code)?.version !== version) return false;
      rows.set(code, { version: version + 1, json: JSON.stringify(state) });
      return true;
    },
  };
}
