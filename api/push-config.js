import { sb } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const result = await sb('push_config?select=public_key&id=eq.1&limit=1');
  if (!result.ok) return res.status(502).json({ error: 'Push configuration unavailable' });
  const rows = await result.json();
  if (!rows.length || !rows[0].public_key) return res.status(503).json({ error: 'Push is not configured yet' });
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ publicKey: rows[0].public_key });
}
