import { CITIES, DEFAULT_CITY, sb, monthRange, computeReport } from './_lib.js';

export default async function handler(req, res) {
  const cityId = typeof req.query?.city === 'string' ? req.query.city : DEFAULT_CITY;
  if (!CITIES[cityId]) return res.status(400).json({ error: 'Unsupported city' });

  const m = /^\d{4}-\d{2}$/.test(req.query?.month || '') ? req.query.month : new Date().toISOString().slice(0, 7);
  const [from, to] = monthRange(m);
  const rowsRes = await sb(`aqi_readings?select=ts,aqi,dominant&city_id=eq.${encodeURIComponent(cityId)}&ts=gte.${encodeURIComponent(from)}&ts=lt.${encodeURIComponent(to)}&order=ts`);
  if (!rowsRes.ok) return res.status(502).json({ error: 'Could not read AQI history' });
  const rows = await rowsRes.json();

  if (!rows.length) { // Raw data purged → use the saved summary for this city and month.
    const summaryRes = await sb(`aqi_monthly?select=data&city_id=eq.${encodeURIComponent(cityId)}&month=eq.${m}`);
    if (!summaryRes.ok) return res.status(502).json({ error: 'Could not read monthly AQI summary' });
    const summaries = await summaryRes.json();
    if (summaries.length) return res.json(summaries[0].data);
  }
  return res.json(computeReport(rows, m));
}
