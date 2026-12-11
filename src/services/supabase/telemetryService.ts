import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  AlertRecord,
  ComponentHealthRecord,
  MonitoringSite,
  OperatingMode,
  PumpEventRecord,
  SensorReading,
  TimeSeriesPoint,
} from '../../types/telemetry';
import { formatShortTime } from '../../lib/utils';
import { supabase } from './client';

export interface CloudTelemetrySnapshot {
  sites: MonitoringSite[];
  readingsBySite: Record<string, SensorReading>;
  seriesBySite: Record<string, TimeSeriesPoint[]>;
  alerts: AlertRecord[];
  pumpEvents: PumpEventRecord[];
  componentHealth: ComponentHealthRecord[];
}

export async function fetchCloudSnapshot(
  sourceMode: Exclude<OperatingMode, 'demo'>,
): Promise<{ data: CloudTelemetrySnapshot | null; error: string | null }> {
  if (!supabase) {
    return { data: null, error: 'Supabase client is not configured.' };
  }

  const [sitesRes, devicesRes, readingsRes, alertsRes, pumpRes, healthRes] =
    await Promise.all([
      supabase
        .from('monitoring_sites')
        .select('id, code, name, reference_depth_m, daily_limit_litres, warning_level_m, critical_level_m, latitude, longitude, coordinates_configured, updated_at, facilities(name)')
        .order('code', { ascending: true }),
      supabase
        .from('devices')
        .select('id, site_id, device_uid, mode_type, connectivity_status, last_heartbeat_at')
        .eq('mode_type', sourceMode),
      supabase
        .from('sensor_readings')
        .select('id, site_id, device_id, source_mode, sensor_distance_m, water_level_m, flow_rate_lpm, cumulative_extraction_litres, pump_running, pump_mode, dry_run_detected, sensor_valid, device_ts, ingested_ts, raw_payload')
        .eq('source_mode', sourceMode)
        .order('device_ts', { ascending: false })
        .limit(120),
      supabase
        .from('alerts')
        .select('id, incident_code, site_id, device_id, source_mode, severity, status, component, trigger_type, description, measured_value, threshold_value, recommended_action, created_at, acknowledged_at, resolved_at')
        .eq('source_mode', sourceMode)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('pump_events')
        .select('id, site_id, device_id, action, pump_mode, actor_label, flow_rate_lpm, water_level_m, interlock_active, notes, event_ts')
        .eq('source_mode', sourceMode)
        .order('event_ts', { ascending: false })
        .limit(40),
      supabase
        .from('device_health')
        .select('id, device_id, component, category, gpio_or_bus, health_status, diagnostic_basis, error_count, last_ack_at, diagnostic_message'),
    ]);

  const firstError =
    sitesRes.error ||
    devicesRes.error ||
    readingsRes.error ||
    alertsRes.error ||
    pumpRes.error ||
    healthRes.error;

  if (firstError) {
    return { data: null, error: firstError.message };
  }

  const deviceBySite = new Map<string, (typeof devicesRes.data)[number]>();
  const deviceUidById = new Map<string, string>();
  for (const d of devicesRes.data ?? []) {
    deviceBySite.set(d.site_id, d);
    deviceUidById.set(d.id, d.device_uid);
  }

  const sites: MonitoringSite[] = (sitesRes.data ?? []).map((row) => {
    const dev = deviceBySite.get(row.id);
    const facRel = row.facilities as unknown as { name?: string } | Array<{ name?: string }> | null;
    const facilityName = Array.isArray(facRel)
      ? (facRel[0]?.name ?? 'Industrial Facility')
      : (facRel?.name ?? 'Industrial Facility');
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      facility: facilityName,
      deviceId: dev?.device_uid ?? 'UNASSIGNED',
      referenceDepthM: Number(row.reference_depth_m),
      dailyLimitLitres: Number(row.daily_limit_litres),
      warningLevelM: Number(row.warning_level_m),
      criticalLevelM: Number(row.critical_level_m),
      latitude: row.latitude !== null ? Number(row.latitude) : null,
      longitude: row.longitude !== null ? Number(row.longitude) : null,
      coordinatesConfigured: Boolean(row.coordinates_configured),
      connectivity: (dev?.connectivity_status as MonitoringSite['connectivity']) ?? 'offline',
      lastUpdateIso: dev?.last_heartbeat_at ?? row.updated_at,
    };
  });

  const siteNameById = new Map(sites.map((s) => [s.id, s.name]));
  const readingsBySite: Record<string, SensorReading> = {};
  const seriesBySite: Record<string, TimeSeriesPoint[]> = {};

  for (const r of [...(readingsRes.data ?? [])].reverse()) {
    const rawPayload = (r.raw_payload ?? {}) as Record<string, unknown>;
    const rawDistCm =
      typeof rawPayload.sensor_distance_cm === 'number'
        ? rawPayload.sensor_distance_cm
        : r.sensor_distance_m !== null
          ? Number((Number(r.sensor_distance_m) * 100).toFixed(2))
          : null;
    const startThreshCm =
      typeof rawPayload.start_threshold_cm === 'number' ? rawPayload.start_threshold_cm : null;

    const mapped: SensorReading = {
      id: String(r.id),
      siteId: r.site_id,
      deviceId: deviceUidById.get(r.device_id) ?? r.device_id,
      sourceMode,
      waterLevelM: r.water_level_m !== null ? Number(r.water_level_m) : null,
      sensorDistanceM: r.sensor_distance_m !== null ? Number(r.sensor_distance_m) : null,
      sensorDistanceCm: rawDistCm,
      startThresholdCm: startThreshCm,
      flowRateLpm: r.flow_rate_lpm !== null ? Number(r.flow_rate_lpm) : null,
      cumulativeExtractionLitres: Number(r.cumulative_extraction_litres),
      pumpRunning: Boolean(r.pump_running),
      pumpMode: r.pump_mode as SensorReading['pumpMode'],
      dryRunDetected: Boolean(r.dry_run_detected),
      sensorValid: Boolean(r.sensor_valid),
      deviceTimestampIso: r.device_ts,
      ingestedTimestampIso: r.ingested_ts,
    };
    readingsBySite[r.site_id] = mapped;

    if (!seriesBySite[r.site_id]) seriesBySite[r.site_id] = [];
    seriesBySite[r.site_id].push({
      timestampLabel: formatShortTime(r.device_ts),
      isoTime: r.device_ts,
      waterLevelM: mapped.waterLevelM,
      flowRateLpm: mapped.flowRateLpm,
      extractionLitres: mapped.cumulativeExtractionLitres,
      pumpRuntimeHours: mapped.pumpRunning ? 0.1 : 0,
    });
  }

  const alerts: AlertRecord[] = (alertsRes.data ?? []).map((a) => ({
    id: a.id,
    incidentCode: a.incident_code,
    siteId: a.site_id,
    siteName: siteNameById.get(a.site_id) ?? a.site_id,
    deviceId: a.device_id ? (deviceUidById.get(a.device_id) ?? a.device_id) : 'SYSTEM',
    severity: a.severity as AlertRecord['severity'],
    status: a.status as AlertRecord['status'],
    component: a.component,
    triggerType: a.trigger_type,
    description: a.description,
    measuredValue: a.measured_value,
    thresholdValue: a.threshold_value,
    sourceMode,
    createdAtIso: a.created_at,
    acknowledgedAtIso: a.acknowledged_at,
    acknowledgedBy: a.acknowledged_at ? 'Operator' : null,
    resolvedAtIso: a.resolved_at,
    channels: ['dashboard'],
    notificationStatus: 'sent',
    recommendedAction: a.recommended_action ?? '',
  }));

  const pumpEvents: PumpEventRecord[] = (pumpRes.data ?? []).map((p) => ({
    id: String(p.id),
    siteId: p.site_id,
    deviceId: deviceUidById.get(p.device_id) ?? p.device_id,
    action: p.action as PumpEventRecord['action'],
    mode: p.pump_mode as PumpEventRecord['mode'],
    actor: p.actor_label,
    flowRateAtEventLpm: p.flow_rate_lpm !== null ? Number(p.flow_rate_lpm) : null,
    waterLevelAtEventM: p.water_level_m !== null ? Number(p.water_level_m) : null,
    interlockActive: Boolean(p.interlock_active),
    timestampIso: p.event_ts,
    notes: p.notes ?? '',
  }));

  const componentHealth: ComponentHealthRecord[] = (healthRes.data ?? []).map((h) => ({
    id: h.id,
    component: h.component,
    category: h.category as ComponentHealthRecord['category'],
    gpioOrBus: h.gpio_or_bus,
    status: h.health_status as ComponentHealthRecord['status'],
    diagnosticBasis: h.diagnostic_basis as ComponentHealthRecord['diagnosticBasis'],
    lastReadingOrAckIso: h.last_ack_at,
    errorCount: h.error_count,
    message: h.diagnostic_message,
  }));

  return {
    data: { sites, readingsBySite, seriesBySite, alerts, pumpEvents, componentHealth },
    error: null,
  };
}

export function subscribeRealtimeTelemetry(onChange: () => void): RealtimeChannel | null {
  if (!supabase) return null;
  const channel = supabase
    .channel('ag360-live-telemetry')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sensor_readings' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'pump_events' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'devices' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'device_health' }, onChange)
    .subscribe();

  return channel;
}
