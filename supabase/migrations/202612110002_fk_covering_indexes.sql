-- ==============================================================================
-- AQUAGUARD 360 — Covering Indexes for Foreign Keys
-- ==============================================================================

create index if not exists idx_alerts_acknowledged_by on public.alerts (acknowledged_by);
create index if not exists idx_alerts_device_id on public.alerts (device_id);
create index if not exists idx_audit_logs_actor_id on public.audit_logs (actor_id);
create index if not exists idx_extraction_records_device_id on public.extraction_records (device_id);
create index if not exists idx_gw_obs_device_id on public.groundwater_observations (device_id);
create index if not exists idx_thresholds_updated_by on public.groundwater_thresholds (updated_by);
create index if not exists idx_maintenance_logs_device_id on public.maintenance_logs (device_id);
create index if not exists idx_maintenance_logs_performed_by on public.maintenance_logs (performed_by);
create index if not exists idx_maintenance_logs_site_id on public.maintenance_logs (site_id);
create index if not exists idx_notification_prefs_site_id on public.notification_preferences (site_id);
create index if not exists idx_pump_events_actor_id on public.pump_events (actor_id);
create index if not exists idx_pump_events_device_id on public.pump_events (device_id);
create index if not exists idx_system_settings_updated_by on public.system_settings (updated_by);
