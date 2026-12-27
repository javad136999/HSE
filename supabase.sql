create table if not exists aqi_readings (
  id bigserial primary key,
  ts timestamptz not null default now(),
  city_id text not null default 'asaluyeh',
  aqi int, dominant text,
  pm25 numeric, pm10 numeric, o3 numeric, no2 numeric, so2 numeric, co numeric,
  wind_speed numeric, wind_dir numeric, temp numeric
);
-- Upgrade existing installations without changing old rows; legacy records stay assigned to Asaluyeh.
alter table aqi_readings add column if not exists city_id text not null default 'asaluyeh';
create index if not exists aqi_ts_idx on aqi_readings(ts);
create index if not exists aqi_readings_city_ts_idx on aqi_readings(city_id, ts);
alter table aqi_readings enable row level security; -- access only via server (service key)

-- خلاصه‌ی ماهانه (بعد از پاکسازی داده‌های خام، گزارش ماه‌های قبل از اینجا خوانده می‌شود)
create table if not exists aqi_monthly (
  city_id text not null default 'asaluyeh',
  month text not null,
  data jsonb not null,
  created_at timestamptz default now(),
  primary key (city_id, month)
);
alter table aqi_monthly add column if not exists city_id text not null default 'asaluyeh';
alter table aqi_monthly drop constraint if exists aqi_monthly_pkey;
alter table aqi_monthly add constraint aqi_monthly_pkey primary key (city_id, month);
alter table aqi_monthly enable row level security;

-- منابع آتش‌نشانی و امدادی شرکت‌ها (برای نقشه‌ی اتاق فرماندهی)
create table if not exists fire_resources (
  id bigserial primary key,
  company text not null, site text not null,
  lat double precision not null, lon double precision not null,
  category text not null, qty int not null check (qty > 0),
  updated_at timestamptz default now(),
  unique (company, site, category)
);
alter table fire_resources enable row level security;


-- Web Push subscriptions and server-only VAPID configuration for alerts while the PWA is closed.
create table if not exists push_subscriptions (
  endpoint text primary key,
  subscription jsonb not null,
  city_id text not null default 'asaluyeh',
  alert_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_city_idx on push_subscriptions(city_id);
alter table push_subscriptions enable row level security;

create table if not exists push_config (
  id smallint primary key check (id = 1),
  public_key text not null,
  private_key text not null,
  subject text not null,
  updated_at timestamptz not null default now()
);
alter table push_config enable row level security;
