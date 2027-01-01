import { mount } from './app.js';

const api = async (body) => {
  let res;
  try {
    res = await fetch('/api/room', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  } catch { throw { code: 'network' }; }
  const out = await res.json().catch(() => ({ error: 'other' }));
  if (!res.ok) throw { code: out.error };
  return out;
};
const memory = {};
const storage = {
  get(k) { try { return JSON.parse(localStorage.getItem('hub.' + k)); } catch { return memory[k]; } },
  set(k, v) { memory[k] = v; try { localStorage.setItem('hub.' + k, JSON.stringify(v)); } catch {} },
};
mount(document.getElementById('app'), {
  api, storage, code: location.hash.slice(1),
  link: (code) => `${location.origin}/#${code}`,
  onView: () => { if (location.hash) history.replaceState(null, '', location.pathname); }, // in the room: a reload keeps the seat
});
addEventListener('hashchange', () => location.reload()); // another room's code was scanned
