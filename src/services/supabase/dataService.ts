import { supabase } from './client';
import type {
  AlertRecord,
  ComponentHealthRecord,
  ConnectivityState,
  MonitoringSite,
  OperatingMode,
  PumpEventRecord,
  PumpMode,
  SensorReading,
  TimeSeriesPoint,
  UserRole,
} from '../../types/telemetry';
import { formatShortTime } from '../../lib/utils';

export interface CloudSnapshot {
  sites: MonitoringSite[];
  readingsBySite: Record<string, SensorReading>;
  seriesBySite: Record<string, TimeSeriesPoint[]>;
  alerts: AlertRecord[];
  pumpEvents: PumpEventRecord[];
  componentHealth: ComponentHealthRecord[];
}

export async function fetchCloudSnapshot(modeFilter: 'simulation' | 'hardware'): Promise<CloudSnapshot> {
  if (!supabase) {
    throw new Error('Supabase client is not initialized.');
  }

  const [sitesRes, devicesRes, readingsRes, alertsRes, pumpRes, healthRes] = await Promise.all([
    supabase.from('monitoring_sites').select('*').order('code'),
    supabase.from('devices').select('*').order('device_uid'),
    supabase
      .from('sensor_readings')
      .select('*')
      .eq('source_mode', modeFilter)
      .order('device_ts', { ascending: false })
      .limit(200),
    supabase
      .from('alerts')
      .select('*')
      .eq('source_mode', modeFilter)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('pump_events')
      .select('*')
      .eq('source_mode', modeFilter)
      .order('event_ts', { ascending: false })
      .limit(60),
    supabase.from('device_health').select('*').order('component'),
  ]);

  if (sitesRes.error) throw sitesRes.error;
  if (devicesRes.error) throw devicesRes.error;
  if (readingsRes.error) throw readingsRes.error;
  if (alertsRes.error) throw alertsRes.error;
  if (pumpRes.error) throw pumpRes.error;
  if (healthRes.error) throw healthRes.error;

  const deviceBySite = new Map<string, Record<string, unknown>>();
  const deviceUidById = new Map<string, string>();
  for (const d of devicesRes.data ?? []) {
    deviceUidById.set(String(d.id), String(d.device_uid));
    if (d.mode_type === modeFilter || !deviceBySite.has(String(d.site_id))) {
      deviceBySite.set(String(d.site_id), d);
    }
  }

  const sites: MonitoringSite[] = (sitesRes.data ?? []).map((s) => {
    const dev = deviceBySite.get(String(s.id));
    return {
      id: String(s.id),
      code: String(s.code),
      name: String(s.name),
      facility: 'AQUAGUARD 360 Industrial Facility',
      deviceId: dev ? String(dev.device_uid) : 'UNASSIGNED',
      referenceDepthM: Number(s.reference_depth_m),
      dailyLimitLitres: Number(s.daily_limit_litres),
      warningLevelM: Number(s.warning_level_m),
      criticalLevelM: Number(s.critical_level_m),
      latitude: s.latitude !== null ? Number(s.latitude) : null,
      longitude: s.longitude !== null ? Number(s.longitude) : null,
      coordinatesConfigured: Boolean(s.coordinates_configured),
      connectivity: (dev?.connectivity_status as ConnectivityState) ?? 'offline',
      lastUpdateIso: dev?.last_heartbeat_at ? String(dev.last_heartbeat_at) : String(s.updated_at),
    };
  });

  const siteNameById = new Map<string, string>(sites.map((s) => [s.id, s.name]));

  const readingsBySite: Record<string, SensorReading> = {};
  const seriesBySite: Record<string, TimeSeriesPoint[]> = {};

  for (const r of readingsRes.data ?? []) {
    const siteId = String(r.site_id);
    const devUid = deviceUidById.get(String(r.device_id)) ?? String(r.device_id);
    const rawPayload = (r.raw_payload ?? {}) as Record<string, unknown>;
    const rawDistCm =
      typeof rawPayload.sensor_distance_cm === 'number'
        ? rawPayload.sensor_distance_cm
        : r.sensor_distance_m !== null
          ? Number((Number(r.sensor_distance_m) * 100).toFixed(2))
          : null;
    const startThreshCm =
      typeof rawPayload.start_threshold_cm === 'number' ? rawPayload.start_threshold_cm : null;

    if (!readingsBySite[siteId]) {
      readingsBySite[siteId] = {
        id: String(r.id),
        siteId,
        deviceId: devUid,
        sourceMode: r.source_mode as OperatingMode,
        waterLevelM: r.water_level_m !== null ? Number(r.water_level_m) : null,
        sensorDistanceM: r.sensor_distance_m !== null ? Number(r.sensor_distance_m) : null,
        sensorDistanceCm: rawDistCm,
        startThresholdCm: startThreshCm,
        flowRateLpm: r.flow_rate_lpm !== null ? Number(r.flow_rate_lpm) : null,
        cumulativeExtractionLitres: Number(r.cumulative_extraction_litres ?? 0),
        pumpRunning: Boolean(r.pump_running),
        pumpMode: (r.pump_mode as PumpMode) ?? 'auto',
        dryRunDetected: Boolean(r.dry_run_detected),
        sensorValid: Boolean(r.sensor_valid),
        deviceTimestampIso: String(r.device_ts),
        ingestedTimestampIso: String(r.ingested_ts),
      };
    }
    if (!seriesBySite[siteId]) seriesBySite[siteId] = [];
    seriesBySite[siteId].unshift({
      timestampLabel: formatShortTime(String(r.device_ts)),
      isoTime: String(r.device_ts),
      waterLevelM: r.water_level_m !== null ? Number(r.water_level_m) : null,
      flowRateLpm: r.flow_rate_lpm !== null ? Number(r.flow_rate_lpm) : null,
      extractionLitres: Number(r.cumulative_extraction_litres ?? 0),
      pumpRuntimeHours: 0,
    });
  }

  const alerts: AlertRecord[] = (alertsRes.data ?? []).map((a) => ({
    id: String(a.id),
    incidentCode: String(a.incident_code),
    siteId: String(a.site_id),
    siteName: siteNameById.get(String(a.site_id)) ?? 'Monitoring Station',
    deviceId: a.device_id ? (deviceUidById.get(String(a.device_id)) ?? String(a.device_id)) : 'N/A',
    severity: a.severity,
    status: a.status,
    component: String(a.component),
    triggerType: String(a.trigger_type),
    description: String(a.description),
    measuredValue: String(a.measured_value),
    thresholdValue: String(a.threshold_value),
    sourceMode: a.source_mode as OperatingMode,
    createdAtIso: String(a.created_at),
    acknowledgedAtIso: a.acknowledged_at ? String(a.acknowledged_at) : null,
    acknowledgedBy: a.acknowledged_by ? String(a.acknowledged_by) : null,
    resolvedAtIso: a.resolved_at ? String(a.resolved_at) : null,
    channels: ['dashboard'],
    notificationStatus: 'sent',
    recommendedAction: String(a.recommended_action ?? ''),
  }));

  const pumpEvents: PumpEventRecord[] = (pumpRes.data ?? []).map((p) => ({
    id: String(p.id),
    siteId: String(p.site_id),
    deviceId: deviceUidById.get(String(p.device_id)) ?? String(p.device_id),
    action: p.action,
    mode: p.pump_mode as PumpMode,
    actor: String(p.actor_label),
    flowRateAtEventLpm: p.flow_rate_lpm !== null ? Number(p.flow_rate_lpm) : null,
    waterLevelAtEventM: p.water_level_m !== null ? Number(p.water_level_m) : null,
    interlockActive: Boolean(p.interlock_active),
    timestampIso: String(p.event_ts),
    notes: String(p.notes ?? ''),
  }));

  const componentHealth: ComponentHealthRecord[] = (healthRes.data ?? []).map((h) => ({
    id: String(h.id),
    component: String(h.component),
    category: h.category,
    gpioOrBus: String(h.gpio_or_bus),
    status: h.health_status,
    diagnosticBasis: h.diagnostic_basis,
    lastReadingOrAckIso: h.last_ack_at ? String(h.last_ack_at) : null,
    errorCount: Number(h.error_count ?? 0),
    message: String(h.diagnostic_message ?? ''),
  }));

  return { sites, readingsBySite, seriesBySite, alerts, pumpEvents, componentHealth };
}

export async function acknowledgeAlertCloud(alertId: string, userId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('alerts')
    .update({ status: 'acknowledged', acknowledged_by: userId, acknowledged_at: new Date().toISOString() })
    .eq('id', alertId);
  if (error) throw error;
}

export async function resolveAlertCloud(alertId: string, userId: string): Promise<void> {
  if (!supabase) return;
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('alerts')
    .update({ status: 'resolved', acknowledged_by: userId, acknowledged_at: now, resolved_at: now })
    .eq('id', alertId);
  if (error) throw error;
}

export async function updateSiteThresholdsCloud(
  siteId: string,
  updates: {
    dailyLimitLitres: number;
    warningLevelM: number;
    criticalLevelM: number;
    referenceDepthM: number;
  },
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('monitoring_sites')
    .update({
      daily_limit_litres: updates.dailyLimitLitres,
      warning_level_m: updates.warningLevelM,
      critical_level_m: updates.criticalLevelM,
      reference_depth_m: updates.referenceDepthM,
      updated_at: new Date().toISOString(),
    })
    .eq('id', siteId);
  if (error) throw error;
}

export async function updateSiteCoordinatesCloud(
  siteId: string,
  latitude: number | null,
  longitude: number | null,
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('monitoring_sites')
    .update({
      latitude,
      longitude,
      coordinates_configured: latitude !== null && longitude !== null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', siteId);
  if (error) throw error;
}

export async function fetchAllProfilesCloud(): Promise<
  Array<{ id: string; email: string; full_name: string; role: UserRole; created_at: string }>
> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: String(p.id),
    email: String(p.email ?? ''),
    full_name: String(p.full_name ?? ''),
    role: (p.role as UserRole) ?? 'viewer',
    created_at: String(p.created_at),
  }));
}

export async function updateProfileRoleCloud(profileId: string, role: UserRole): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('profiles')
    .update({ role, updated_at: new Date().toISOString() })
    .eq('id', profileId);
  if (error) throw error;
}
