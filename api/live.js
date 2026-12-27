import { CITIES, DEFAULT_CITY, getLive } from './_lib.js';
export default async function handler(req, res) {
  const city = typeof req.query?.city === 'string' ? req.query.city : DEFAULT_CITY;
  if (!CITIES[city]) return res.status(400).json({ error: 'Unsupported city' });
  try { res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=60'); res.json(await getLive(city)); }
  catch (e) { res.status(502).json({ error: String(e) }); }
}
