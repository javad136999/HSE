import { CITIES, DEFAULT_CITY, getLive, sb, monthRange, computeReport, RETENTION_DAYS } from './_lib.js';

const readingRow = (cityId, d) => ({
  city_id: cityId,
  aqi: d.aqi,
  dominant: d.dominant,
  pm25: d.pm25,
  pm10: d.pm10,
  o3: d.o3,
  no2: d.no2,
  so2: d.so2,
  co: d.co,
  wind_speed: d.wind_speed,
  wind_dir: d.wind_dir,
  temp: d.temp
});

export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).end();

  // Keep the existing Asaluyeh collection as-is and append separately tagged rows for other regions.
  const asaluyeh = await getLive(DEFAULT_CITY);
  const asaluyehWrite = await sb('aqi_readings', { method: 'POST', body: JSON.stringify(readingRow(DEFAULT_CITY, asaluyeh)) });
  const cityWrites = { [DEFAULT_CITY]: asaluyehWrite.ok };
  const otherCities = Object.keys(CITIES).filter(cityId => cityId !== DEFAULT_CITY);
  const otherWrites = await Promise.all(otherCities.map(async cityId => {
    try {
      const data = await getLive(cityId);
      const result = await sb('aqi_readings', { method: 'POST', body: JSON.stringify(readingRow(cityId, data)) });
      return [cityId, result.ok];
    } catch (e) {
      console.error(`AQI collection failed for ${cityId}:`, e);
      return [cityId, false];
    }
  }));
  for (const [cityId, ok] of otherWrites) cityWrites[cityId] = ok;

  // Save the previous month's summaries per city before purging raw readings.
  const p = new Date(); p.setUTCDate(1); p.setUTCMonth(p.getUTCMonth() - 1);
  const pm = p.toISOString().slice(0, 7);
  const [from, to] = monthRange(pm);
  for (const cityId of Object.keys(CITIES)) {
    const haveRes = await sb(`aqi_monthly?select=month&city_id=eq.${encodeURIComponent(cityId)}&month=eq.${pm}`);
    if (!haveRes.ok) throw new Error(`Could not check monthly summary for ${cityId}`);
    const have = await haveRes.json();
    if (have.length) continue;

    const rowsRes = await sb(`aqi_readings?select=ts,aqi,dominant&city_id=eq.${encodeURIComponent(cityId)}&ts=gte.${encodeURIComponent(from)}&ts=lt.${encodeURIComponent(to)}&order=ts`);
    if (!rowsRes.ok) throw new Error(`Could not load monthly readings for ${cityId}`);
    const rows = await rowsRes.json();
    if (rows.length) {
      const summaryRes = await sb('aqi_monthly', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ city_id: cityId, month: pm, data: computeReport(rows, pm) })
      });
      if (!summaryRes.ok) throw new Error(`Could not save monthly summary for ${cityId}`);
    }
  }

  // Purge old raw rows after the per-city monthly summaries have been saved.
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 864e5).toISOString();
  await sb(`aqi_readings?ts=lt.${encodeURIComponent(cutoff)}`, { method: 'DELETE' });
  const ok = asaluyehWrite.ok && otherWrites.every(([, written]) => written);
  res.status(ok ? 200 : 207).json({ ok, cities: cityWrites });
}
