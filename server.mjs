// Local server: `npm run dev`. Phones on the same Wi-Fi can join.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { createService, handle } from './lib/service.js';
import { memoryStore } from './lib/store-memory.js';
import { supabaseStore } from './lib/store-supabase.js';

const { SUPABASE_URL, SUPABASE_SECRET_KEY, PORT = 3000 } = process.env;
const service = createService(SUPABASE_URL && SUPABASE_SECRET_KEY ? supabaseStore(SUPABASE_URL, SUPABASE_SECRET_KEY) : memoryStore());
const root = join(import.meta.dirname, 'public');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };

createServer(async (req, res) => {
  const send = (status, type, body) => res.writeHead(status, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' }).end(body);
  try {
    const path = new URL(req.url, 'http://x').pathname;
    if (path === '/api/room') {
      let raw = '';
      for await (const chunk of req) if ((raw += chunk).length > 1e5) return send(413, 'application/json', '{"error":"bad_action"}');
      let body = null;
      try { body = JSON.parse(raw); } catch {}
      const [status, out] = await handle(service, body);
      return send(status, 'application/json', JSON.stringify(out));
    }
    const file = normalize(join(root, path === '/' ? 'index.html' : path));
    if (!file.startsWith(root)) return send(404, 'text/plain', 'Not found');
    send(200, types[extname(file)] ?? 'application/octet-stream', await readFile(file));
  } catch { send(404, 'text/plain', 'Not found'); }
}).listen(PORT, () => {
  console.log(`On this computer: http://localhost:${PORT}`);
  for (const n of Object.values(networkInterfaces()).flat()) if (n.family === 'IPv4' && !n.internal) console.log(`On phones, same Wi-Fi: http://${n.address}:${PORT}`);
});
