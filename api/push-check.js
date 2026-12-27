import { sendNotification, setVapidDetails } from 'web-push';
import { CITIES, getLive, sb } from './_lib.js';

const AQI_LIMIT = 100;

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const configRes = await sb('push_config?select=public_key,private_key,subject&id=eq.1&limit=1');
  if (!configRes.ok) return res.status(502).json({ error: 'Could not read Web Push configuration' });
  const config = (await configRes.json())[0];
  if (!config?.public_key || !config?.private_key || !config?.subject) {
    return res.status(503).json({ error: 'Web Push is not configured' });
  }

  const subsRes = await sb('push_subscriptions?select=endpoint,subscription,city_id,alert_active&limit=1000');
  if (!subsRes.ok) return res.status(502).json({ error: 'Could not read push subscriptions' });
  const subscriptions = await subsRes.json();
  if (!subscriptions.length) return res.json({ ok: true, monitoredCities: 0, alertsSent: 0 });

  setVapidDetails(config.subject, config.public_key, config.private_key);
  const monitoredCities = [...new Set(subscriptions.map(x => x.city_id).filter(id => CITIES[id]))];
  let alertsSent = 0, failedCities = 0, staleSubscriptionsRemoved = 0;

  for (const cityId of monitoredCities) {
    let live;
    try { live = await getLive(cityId); }
    catch (error) {
      failedCities++;
      console.error(`Push AQI check failed for ${cityId}:`, error);
      continue;
    }
    const aqi = Number(live.aqi);
    if (!Number.isFinite(aqi)) continue;
    const overLimit = aqi > AQI_LIMIT;
    const citySubscriptions = subscriptions.filter(x => x.city_id === cityId);

    for (const row of citySubscriptions) {
      const wasOverLimit = Boolean(row.alert_active);
      if (overLimit === wasOverLimit) continue;

      if (!overLimit) {
        const reset = await sb(`push_subscriptions?endpoint=eq.${encodeURIComponent(row.endpoint)}`, {
          method: 'PATCH', body: JSON.stringify({ alert_active: false })
        });
        if (!reset.ok) console.error(`Could not reset alert state for ${cityId}`);
        continue;
      }

      const payload = {
        title: `هشدار کیفیت هوا — ${live.city.name}`,
        body: `شاخص AQI در ${live.city.name} به ${aqi} رسیده و از حد مجاز ۱۰۰ عبور کرده است. لطفاً توصیه‌های بهداشتی را رعایت کنید.`,
        cityId,
        aqi,
        url: `/?city=${encodeURIComponent(cityId)}`
      };
      try {
        await sendNotification(row.subscription, JSON.stringify(payload), { TTL: 3600 });
        const marked = await sb(`push_subscriptions?endpoint=eq.${encodeURIComponent(row.endpoint)}`, {
          method: 'PATCH', body: JSON.stringify({ alert_active: true })
        });
        if (!marked.ok) throw new Error('Push sent but alert state could not be saved');
        alertsSent++;
      } catch (error) {
        const statusCode = error.statusCode || error.status;
        if (statusCode === 404 || statusCode === 410) {
          const removed = await sb(`push_subscriptions?endpoint=eq.${encodeURIComponent(row.endpoint)}`, { method: 'DELETE' });
          if (removed.ok) staleSubscriptionsRemoved++;
        } else {
          console.error(`Push delivery failed for ${cityId}:`, error);
        }
      }
    }
  }

  return res.status(failedCities ? 207 : 200).json({
    ok: failedCities === 0,
    monitoredCities: monitoredCities.length,
    alertsSent,
    staleSubscriptionsRemoved,
    failedCities
  });
}
