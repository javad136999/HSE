export const CITIES = {
  asaluyeh: { id: 'asaluyeh', name: 'عسلویه', site: 'پتروشیمی‌های عسلویه', lat: 27.4735, lon: 52.6075 },
  mahshahr: { id: 'mahshahr', name: 'ماهشهر', site: 'مجتمع پتروشیمی بندر امام', lat: 30.437038, lon: 49.108708 },
  tabriz: { id: 'tabriz', name: 'تبریز', site: 'مجتمع پتروشیمی تبریز', lat: 38.070394, lon: 46.148841 },
  shiraz: { id: 'shiraz', name: 'شیراز', site: 'مجتمع پتروشیمی شیراز – مرودشت', lat: 29.887276, lon: 52.739677 },
  isfahan: { id: 'isfahan', name: 'اصفهان', site: 'مجتمع پتروشیمی اصفهان', lat: 32.765716, lon: 51.503871 },
  arak: { id: 'arak', name: 'اراک', site: 'مجتمع پتروشیمی شازند', lat: 34.018865, lon: 49.459687 },
  kermanshah: { id: 'kermanshah', name: 'کرمانشاه', site: 'مجتمع پتروشیمی کرمانشاه – هرسین', lat: 34.353765, lon: 47.456243 },
  khark: { id: 'khark', name: 'خارک', site: 'مجتمع پتروشیمی خارک', lat: 29.214142, lon: 50.318837 },
  ilam: { id: 'ilam', name: 'ایلام', site: 'مجتمع پتروشیمی ایلام – چوار', lat: 33.71511, lon: 46.294915 },
  gachsaran: { id: 'gachsaran', name: 'گچساران', site: 'مجتمع پتروشیمی گچساران', lat: 30.41062, lon: 50.745162 },
  kangan: { id: 'kangan', name: 'کنگان', site: 'پتروپالایش کنگان', lat: 27.731043, lon: 52.171401 },
  abadan: { id: 'abadan', name: 'آبادان', site: 'مجتمع پتروشیمی آبادان', lat: 30.35976, lon: 48.26581 },
  kurdistan: { id: 'kurdistan', name: 'کردستان', site: 'مجتمع پتروشیمی کردستان – سنندج', lat: 35.2230251, lon: 47.029431 },
  urmia: { id: 'urmia', name: 'ارومیه', site: 'مجتمع پتروشیمی ارومیه', lat: 37.348426, lon: 45.2845275 },
  lordegan: { id: 'lordegan', name: 'لردگان', site: 'پتروشیمی لردگان – فلارد', lat: 31.2348388, lon: 51.2837436 },
  bidboland: { id: 'bidboland', name: 'بیدبلند خلیج فارس', site: 'پالایشگاه گاز بیدبلند خلیج فارس (موقعیت تقریبی)', lat: 30.730559, lon: 50.102766 },
  bisotun: { id: 'bisotun', name: 'بیستون', site: 'پتروشیمی بیستون', lat: 34.3408312, lon: 47.2243563 },
  khorasan: { id: 'khorasan', name: 'خراسان', site: 'مجتمع پتروشیمی خراسان – بجنورد', lat: 37.519808, lon: 57.511322 },
  lorestan: { id: 'lorestan', name: 'لرستان', site: 'مجتمع پتروشیمی لرستان', lat: 33.481827, lon: 48.2309335 },
  'masjed-soleyman': { id: 'masjed-soleyman', name: 'مسجدسلیمان', site: 'صنایع پتروشیمی مسجدسلیمان', lat: 32.16897, lon: 49.05277 },
  hegmataneh: { id: 'hegmataneh', name: 'هگمتانه', site: 'پتروشیمی هگمتانه – همدان', lat: 34.9451838, lon: 48.5713693 }
};
export const DEFAULT_CITY = 'asaluyeh';
const SUB = { pm25:'us_aqi_pm2_5', pm10:'us_aqi_pm10', no2:'us_aqi_nitrogen_dioxide', o3:'us_aqi_ozone', so2:'us_aqi_sulphur_dioxide', co:'us_aqi_carbon_monoxide' };
export async function getLive(cityId = DEFAULT_CITY) {
  const city = CITIES[cityId];
  if (!city) throw new Error('Unknown city');
  const aUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&timezone=Asia%2FTehran&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,${Object.values(SUB).join(',')}`;
  const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&timezone=Asia%2FTehran&wind_speed_unit=kmh&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,surface_pressure`;
  const [ar, wr] = await Promise.all([fetch(aUrl), fetch(wUrl)]);
  if (!ar.ok || !wr.ok) throw new Error(`Open-Meteo request failed (${ar.status}/${wr.status})`);
  const [a, w] = await Promise.all([ar.json(), wr.json()]);
  if (!a.current || !w.current) throw new Error('Open-Meteo response is missing current data');
  const c = a.current, k = w.current;
  let dominant = null, max = -1;
  for (const [n, f] of Object.entries(SUB)) if ((c[f] ?? -1) > max) { max = c[f]; dominant = n; }
  return {
    city: { id: city.id, name: city.name, site: city.site },
    ts: new Date().toISOString(),
    aqi: c.us_aqi, dominant,
    pm25: c.pm2_5, pm10: c.pm10, o3: c.ozone, no2: c.nitrogen_dioxide, so2: c.sulphur_dioxide, co: c.carbon_monoxide,
    sub: Object.fromEntries(Object.entries(SUB).map(([n, f]) => [n, c[f]])),
    wind_speed: k.wind_speed_10m, wind_dir: k.wind_direction_10m, gust: k.wind_gusts_10m,
    temp: k.temperature_2m, humidity: k.relative_humidity_2m, pressure: k.surface_pressure, code: k.weather_code
  };
}
export const sb = (path, opt = {}) => fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
  ...opt, headers: { apikey: process.env.SUPABASE_SERVICE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal', ...(opt.headers || {}) }
});

export const RETENTION_DAYS = 45;
export function monthRange(m) {
  const [y, mo] = m.split('-').map(Number);
  return [new Date(Date.UTC(y, mo - 1, 1)).toISOString(), new Date(Date.UTC(y, mo, 1)).toISOString()];
}
export function computeReport(rows, m) {
  const days = {};
  for (const r of rows) {
    const d = new Date(new Date(r.ts).getTime() + 12600000).toISOString().slice(0, 10); // Tehran time
    (days[d] ||= []).push(r);
  }
  const daily = Object.entries(days).map(([date, a]) => ({ date, avg: Math.round(a.reduce((s, x) => s + x.aqi, 0) / a.length), max: Math.max(...a.map(x => x.aqi)) }));
  const all = rows.map(r => r.aqi), dom = {};
  rows.filter(r => r.aqi > 100).forEach(r => dom[r.dominant] = (dom[r.dominant] || 0) + 1);
  return { month: m, count: rows.length, avg: all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null, max: all.length ? Math.max(...all) : null, exceedHours: all.filter(x => x > 100).length, dominantExceed: dom, daily };
}
