-- ==============================================================================
-- AQUAGUARD 360 — Initial PostgreSQL Schema, RLS, Indexes, Triggers & Realtime
-- Project: vmufggmhiiaerszquzmr (ap-south-1)
-- Developed by SilverEagles
-- ==============================================================================

create extension if not exists pgcrypto;

-- Private schema for security-sensitive helpers & device token hashes (not exposed via Data API)
create schema if not exists private;

-- ------------------------------------------------------------------------------
-- 1. Profiles & Role Management
-- ------------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'viewer' check (role in ('administrator', 'operator', 'viewer')),
  assigned_site_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);

create or replace function private.get_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid())
  limit 1;
$$;

revoke all on function private.get_user_role() from public;
grant execute on function private.get_user_role() to authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'viewer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure private.handle_new_user();

-- ------------------------------------------------------------------------------
-- 2. Facilities, Monitoring Sites & Devices
-- ------------------------------------------------------------------------------
create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  organization text not null default 'Industrial Groundwater Facility',
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.monitoring_sites (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  code text not null unique,
  name text not null,
  reference_depth_m numeric(6,2) not null default 25.00 check (reference_depth_m > 0),
  daily_limit_litres numeric(12,2) not null default 25000.00 check (daily_limit_litres > 0),
  warning_level_m numeric(6,2) not null default 12.00,
  critical_level_m numeric(6,2) not null default 8.50,
  latitude numeric(9,6),
  longitude numeric(9,6),
  coordinates_configured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_monitoring_sites_facility_id on public.monitoring_sites (facility_id);

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  device_uid text not null unique,
  label text not null,
  mode_type text not null check (mode_type in ('simulation', 'hardware')),
  firmware_version text not null default 'unverified',
  calibration_factor numeric(8,3) not null default 7.500 check (calibration_factor > 0),
  connectivity_status text not null default 'offline'
    check (connectivity_status in ('online', 'offline', 'stale', 'degraded', 'unknown')),
  last_heartbeat_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_devices_site_id on public.devices (site_id);

-- Private device credential hashes (never exposed via PostgREST public schema)
create table if not exists private.device_credentials (
  device_id uuid primary key references public.devices(id) on delete cascade,
  token_sha256 text not null,
  rotated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 3. Time-Series Sensor Readings, Observations & Extraction Summaries
-- ------------------------------------------------------------------------------
create table if not exists public.sensor_readings (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  source_mode text not null check (source_mode in ('simulation', 'hardware')),
  sensor_distance_m numeric(7,3),
  water_level_m numeric(7,3),
  flow_rate_lpm numeric(8,3) check (flow_rate_lpm is null or flow_rate_lpm >= 0),
  cumulative_extraction_litres numeric(14,3) not null default 0 check (cumulative_extraction_litres >= 0),
  pump_running boolean not null default false,
  pump_mode text not null default 'auto' check (pump_mode in ('auto', 'manual')),
  dry_run_detected boolean not null default false,
  sensor_valid boolean not null default true,
  validation_notes text,
  device_ts timestamptz not null,
  ingested_ts timestamptz not null default now(),
  raw_payload jsonb not null default '{}'::jsonb,
  unique (device_id, device_ts, source_mode)
);

create index if not exists idx_sensor_readings_site_ts on public.sensor_readings (site_id, device_ts desc);
create index if not exists idx_sensor_readings_device_ts on public.sensor_readings (device_id, device_ts desc);

create table if not exists public.groundwater_observations (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  device_id uuid references public.devices(id) on delete set null,
  observed_level_m numeric(7,3) not null,
  measured_distance_m numeric(7,3),
  reference_depth_m numeric(6,2) not null,
  stress_classification text not null check (stress_classification in ('normal', 'warning', 'critical')),
  stress_score integer not null check (stress_score between 0 and 100),
  rationale text not null,
  observed_at timestamptz not null default now()
);

create index if not exists idx_gw_obs_site_time on public.groundwater_observations (site_id, observed_at desc);

create table if not exists public.extraction_records (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  source_mode text not null check (source_mode in ('simulation', 'hardware')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  volume_litres numeric(14,3) not null check (volume_litres >= 0),
  avg_flow_lpm numeric(8,3),
  max_flow_lpm numeric(8,3),
  pump_runtime_seconds integer not null default 0 check (pump_runtime_seconds >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_extraction_records_site_period on public.extraction_records (site_id, period_start desc);

create table if not exists public.daily_summaries (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  summary_date date not null,
  source_mode text not null check (source_mode in ('simulation', 'hardware')),
  total_extraction_litres numeric(14,3) not null default 0,
  min_water_level_m numeric(7,3),
  max_water_level_m numeric(7,3),
  avg_flow_lpm numeric(8,3),
  pump_runtime_hours numeric(6,2) not null default 0,
  alert_count integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (site_id, summary_date, source_mode)
);

-- ------------------------------------------------------------------------------
-- 4. Thresholds, Pump Events, Alerts & Notifications
-- ------------------------------------------------------------------------------
create table if not exists public.groundwater_thresholds (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null unique references public.monitoring_sites(id) on delete cascade,
  warning_water_level_m numeric(6,2) not null default 12.00,
  critical_water_level_m numeric(6,2) not null default 8.50,
  max_flow_rate_lpm numeric(8,2) not null default 55.00,
  daily_extraction_limit_litres numeric(12,2) not null default 25000.00,
  dry_run_grace_seconds integer not null default 10 check (dry_run_grace_seconds >= 1),
  alert_cooldown_minutes integer not null default 15 check (alert_cooldown_minutes >= 1),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.pump_events (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  source_mode text not null check (source_mode in ('simulation', 'hardware')),
  action text not null check (action in ('PUMP_ON', 'PUMP_OFF', 'DRY_RUN_TRIP', 'MODE_AUTO', 'MODE_MANUAL', 'COMMAND_REQUESTED', 'COMMAND_REJECTED_INTERLOCK')),
  pump_mode text not null check (pump_mode in ('auto', 'manual')),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_label text not null,
  flow_rate_lpm numeric(8,3),
  water_level_m numeric(7,3),
  interlock_active boolean not null default true,
  notes text,
  event_ts timestamptz not null default now()
);

create index if not exists idx_pump_events_site_ts on public.pump_events (site_id, event_ts desc);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  incident_code text not null unique,
  dedup_key text not null,
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  device_id uuid references public.devices(id) on delete set null,
  source_mode text not null check (source_mode in ('simulation', 'hardware')),
  severity text not null check (severity in ('critical', 'warning', 'info')),
  status text not null default 'active' check (status in ('active', 'acknowledged', 'resolved')),
  component text not null,
  trigger_type text not null,
  description text not null,
  measured_value text not null,
  threshold_value text not null,
  recommended_action text not null default '',
  cooldown_until timestamptz,
  acknowledged_by uuid references public.profiles(id) on delete set null,
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_alerts_site_status on public.alerts (site_id, status, created_at desc);
create index if not exists idx_alerts_dedup on public.alerts (dedup_key, status);

create table if not exists public.alert_notifications (
  id bigint generated always as identity primary key,
  alert_id uuid not null references public.alerts(id) on delete cascade,
  channel text not null check (channel in ('dashboard', 'telegram', 'sms', 'voice', 'email')),
  recipient_masked text not null,
  delivery_status text not null check (delivery_status in ('queued', 'test-only', 'sent', 'suppressed-cooldown', 'failed')),
  retry_count integer not null default 0,
  provider_message_id text,
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_alert_notifications_alert_id on public.alert_notifications (alert_id);

create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  site_id uuid references public.monitoring_sites(id) on delete cascade,
  channel text not null check (channel in ('telegram', 'sms', 'voice', 'email')),
  recipient_label text not null,
  recipient_destination text not null,
  min_severity text not null default 'critical' check (min_severity in ('critical', 'warning', 'info')),
  send_recovery boolean not null default true,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------------------
-- 5. Device Health, Maintenance, Settings & Audit Logs
-- ------------------------------------------------------------------------------
create table if not exists public.device_health (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.devices(id) on delete cascade,
  component text not null,
  category text not null check (category in ('controller', 'sensor', 'actuator', 'indicator', 'connectivity')),
  gpio_or_bus text not null,
  health_status text not null check (health_status in ('healthy', 'warning', 'fault', 'offline', 'unknown', 'not-monitored')),
  diagnostic_basis text not null check (diagnostic_basis in ('telemetry-verified', 'inferred-connectivity', 'unmonitored-electrical')),
  error_count integer not null default 0,
  last_ack_at timestamptz,
  diagnostic_message text not null default '',
  updated_at timestamptz not null default now(),
  unique (device_id, component)
);

create table if not exists public.maintenance_logs (
  id bigint generated always as identity primary key,
  site_id uuid not null references public.monitoring_sites(id) on delete cascade,
  device_id uuid references public.devices(id) on delete set null,
  performed_by uuid references public.profiles(id) on delete set null,
  summary text not null,
  notes text,
  performed_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  target_table text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- ------------------------------------------------------------------------------
-- 6. Row Level Security (RLS) on ALL exposed tables (no multiple permissive SELECTs)
-- ------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.facilities enable row level security;
alter table public.monitoring_sites enable row level security;
alter table public.devices enable row level security;
alter table public.sensor_readings enable row level security;
alter table public.groundwater_observations enable row level security;
alter table public.extraction_records enable row level security;
alter table public.daily_summaries enable row level security;
alter table public.groundwater_thresholds enable row level security;
alter table public.pump_events enable row level security;
alter table public.alerts enable row level security;
alter table public.alert_notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.device_health enable row level security;
alter table public.maintenance_logs enable row level security;
alter table public.system_settings enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles policies
create policy "profiles_select_self_or_admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.get_user_role()) = 'administrator');

create policy "profiles_update_self_or_admin"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.get_user_role()) = 'administrator')
  with check (
    (select private.get_user_role()) = 'administrator'
    or (id = (select auth.uid()) and role = (select private.get_user_role()))
  );

create policy "profiles_admin_insert"
  on public.profiles for insert to authenticated
  with check ((select private.get_user_role()) = 'administrator');

create policy "profiles_admin_delete"
  on public.profiles for delete to authenticated
  using ((select private.get_user_role()) = 'administrator');

-- Facilities policies
create policy "facilities_select_auth" on public.facilities for select to authenticated using (true);
create policy "facilities_admin_insert" on public.facilities for insert to authenticated
  with check ((select private.get_user_role()) = 'administrator');
create policy "facilities_admin_update" on public.facilities for update to authenticated
  using ((select private.get_user_role()) = 'administrator')
  with check ((select private.get_user_role()) = 'administrator');
create policy "facilities_admin_delete" on public.facilities for delete to authenticated
  using ((select private.get_user_role()) = 'administrator');

-- Monitoring sites policies
create policy "sites_select_auth" on public.monitoring_sites for select to authenticated using (true);
create policy "sites_admin_insert" on public.monitoring_sites for insert to authenticated
  with check ((select private.get_user_role()) = 'administrator');
create policy "sites_admin_update" on public.monitoring_sites for update to authenticated
  using ((select private.get_user_role()) = 'administrator')
  with check ((select private.get_user_role()) = 'administrator');
create policy "sites_admin_delete" on public.monitoring_sites for delete to authenticated
  using ((select private.get_user_role()) = 'administrator');

-- Devices policies
create policy "devices_select_auth" on public.devices for select to authenticated using (true);
create policy "devices_admin_insert" on public.devices for insert to authenticated
  with check ((select private.get_user_role()) = 'administrator');
create policy "devices_admin_update" on public.devices for update to authenticated
  using ((select private.get_user_role()) = 'administrator')
  with check ((select private.get_user_role()) = 'administrator');
create policy "devices_admin_delete" on public.devices for delete to authenticated
  using ((select private.get_user_role()) = 'administrator');

-- Telemetry / Analytics read-only for clients (written via validated Edge Functions)
create policy "readings_select_auth" on public.sensor_readings for select to authenticated using (true);
create policy "observations_select_auth" on public.groundwater_observations for select to authenticated using (true);
create policy "extraction_select_auth" on public.extraction_records for select to authenticated using (true);
create policy "daily_summaries_select_auth" on public.daily_summaries for select to authenticated using (true);

-- Thresholds policies
create policy "thresholds_select_auth" on public.groundwater_thresholds for select to authenticated using (true);
create policy "thresholds_admin_insert" on public.groundwater_thresholds for insert to authenticated
  with check ((select private.get_user_role()) = 'administrator');
create policy "thresholds_admin_update" on public.groundwater_thresholds for update to authenticated
  using ((select private.get_user_role()) = 'administrator')
  with check ((select private.get_user_role()) = 'administrator');
create policy "thresholds_admin_delete" on public.groundwater_thresholds for delete to authenticated
  using ((select private.get_user_role()) = 'administrator');

-- Pump events policies
create policy "pump_events_select_auth" on public.pump_events for select to authenticated using (true);
create policy "pump_events_operator_insert" on public.pump_events for insert to authenticated
  with check ((select private.get_user_role()) in ('administrator', 'operator'));

-- Alerts & notifications policies
create policy "alerts_select_auth" on public.alerts for select to authenticated using (true);
create policy "alerts_operator_update" on public.alerts for update to authenticated
  using ((select private.get_user_role()) in ('administrator', 'operator'))
  with check ((select private.get_user_role()) in ('administrator', 'operator'));

create policy "alert_notifications_select_auth" on public.alert_notifications for select to authenticated using (true);

create policy "notification_prefs_admin_all" on public.notification_preferences for all to authenticated
  using ((select private.get_user_role()) = 'administrator')
  with check ((select private.get_user_role()) = 'administrator');

-- Device health, maintenance, settings, audit logs
create policy "device_health_select_auth" on public.device_health for select to authenticated using (true);
create policy "maintenance_select_auth" on public.maintenance_logs for select to authenticated using (true);
create policy "maintenance_operator_insert" on public.maintenance_logs for insert to authenticated
  with check ((select private.get_user_role()) in ('administrator', 'operator'));

create policy "settings_select_auth" on public.system_settings for select to authenticated using (true);
create policy "settings_admin_insert" on public.system_settings for insert to authenticated
  with check ((select private.get_user_role()) = 'administrator');
create policy "settings_admin_update" on public.system_settings for update to authenticated
  using ((select private.get_user_role()) = 'administrator')
  with check ((select private.get_user_role()) = 'administrator');
create policy "settings_admin_delete" on public.system_settings for delete to authenticated
  using ((select private.get_user_role()) = 'administrator');

create policy "audit_logs_admin_select" on public.audit_logs for select to authenticated
  using ((select private.get_user_role()) = 'administrator');

-- ------------------------------------------------------------------------------
-- 7. Supabase Realtime Publication
-- ------------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.sensor_readings;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.alerts;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.pump_events;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.device_health;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.devices;
exception when duplicate_object then null;
end $$;

-- ------------------------------------------------------------------------------
-- 8. Initial Facility & Station Metadata (NO fabricated sensor readings)
-- ------------------------------------------------------------------------------
insert into public.facilities (code, name, organization)
values ('FAC-AG360-01', 'AQUAGUARD 360 Industrial Testbed', 'SilverEagles')
on conflict (code) do nothing;

insert into public.monitoring_sites (facility_id, code, name, reference_depth_m, daily_limit_litres, warning_level_m, critical_level_m)
select id, 'AG360-BH-01', 'Primary Borewell — Mokxi Simulation', 25.00, 25000.00, 12.00, 8.50
from public.facilities where code = 'FAC-AG360-01'
on conflict (code) do nothing;

insert into public.monitoring_sites (facility_id, code, name, reference_depth_m, daily_limit_litres, warning_level_m, critical_level_m)
select id, 'AG360-BH-02', 'Field Borewell — Physical ESP32 Target', 30.00, 20000.00, 14.00, 10.00
from public.facilities where code = 'FAC-AG360-01'
on conflict (code) do nothing;

insert into public.devices (site_id, device_uid, label, mode_type, connectivity_status)
select id, 'MOKXI-ESP32-SIM-01', 'Mokxi Simulation ESP32 Controller', 'simulation', 'offline'
from public.monitoring_sites where code = 'AG360-BH-01'
on conflict (device_uid) do nothing;

insert into public.devices (site_id, device_uid, label, mode_type, connectivity_status)
select id, 'ESP32-FIELD-HW-01', 'Physical ESP32 Field Node', 'hardware', 'offline'
from public.monitoring_sites where code = 'AG360-BH-02'
on conflict (device_uid) do nothing;

insert into public.groundwater_thresholds (site_id, warning_water_level_m, critical_water_level_m, daily_extraction_limit_litres)
select id, warning_level_m, critical_level_m, daily_limit_litres
from public.monitoring_sites
on conflict (site_id) do nothing;
