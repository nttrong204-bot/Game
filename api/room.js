// Vercel function: POST /api/room
import { createService, handle } from '../lib/service.js';
import { supabaseStore } from '../lib/store-supabase.js';

let service;
export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'bad_action' });
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) return res.status(500).json({ error: 'setup' });
  service ??= createService(supabaseStore(SUPABASE_URL, SUPABASE_SECRET_KEY));
  let body;
  try { body = req.body; } catch { return res.status(400).json({ error: 'bad_action' }); }
  const [status, out] = await handle(service, body);
  return res.status(status).json(out);
}
