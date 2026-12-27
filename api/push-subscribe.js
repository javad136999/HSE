import { CITIES, sb } from './_lib.js';

const ALLOWED_ORIGIN = 'https://hsepetroenv.vercel.app';
function isAllowedOrigin(origin, headers) {
  if (!origin) return true;
  let parsed;
  try { parsed = new URL(origin); } catch { return false; }
  if (parsed.origin === ALLOWED_ORIGIN) return true;
  const host = String(headers.host || headers['x-forwarded-host'] || '').split(',')[0].trim().toLowerCase();
  return parsed.protocol === 'https:' && Boolean(host) && parsed.host.toLowerCase() === host;
}
const parseBody = body => typeof body === 'string' ? JSON.parse(body || '{}') : (body || {});

export default async function handler(req, res) {
  if (!['POST', 'DELETE'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
  if (!isAllowedOrigin(req.headers.origin, req.headers)) return res.status(403).json({ error: 'Origin not allowed' });

  let body;
  try { body = parseBody(req.body); } catch { return res.status(400).json({ error: 'Invalid JSON body' }); }

  const endpoint = body.endpoint || body.subscription?.endpoint;
  if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) return res.status(400).json({ error: 'Invalid push endpoint' });

  if (req.method === 'DELETE') {
    const result = await sb(`push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE' });
    if (!result.ok) return res.status(502).json({ error: 'Could not remove push subscription' });
    return res.json({ ok: true });
  }

  const cityId = body.cityId;
  const subscription = body.subscription;
  if (!CITIES[cityId]) return res.status(400).json({ error: 'Unsupported city' });
  if (!subscription || subscription.endpoint !== endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    return res.status(400).json({ error: 'Invalid push subscription' });
  }

  const existingRes = await sb(`push_subscriptions?select=city_id,alert_active&endpoint=eq.${encodeURIComponent(endpoint)}&limit=1`);
  if (!existingRes.ok) return res.status(502).json({ error: 'Could not inspect push subscription' });
  const existing = (await existingRes.json())[0];
  const sameCity = existing?.city_id === cityId;
  const row = {
    endpoint,
    subscription,
    city_id: cityId,
    alert_active: sameCity ? Boolean(existing.alert_active) : false
  };
  const saved = await sb('push_subscriptions?on_conflict=endpoint', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(row)
  });
  if (!saved.ok) return res.status(502).json({ error: 'Could not save push subscription' });
  return res.json({ ok: true, cityId });
}
