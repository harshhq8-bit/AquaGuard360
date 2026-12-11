import type { OperatingMode, PumpMode } from '../../types/telemetry';

export interface TelemetryPacket {
  device_uid: string;
  source_mode: Exclude<OperatingMode, 'demo'>;
  sensor_distance_m: number | null;
  flow_rate_lpm: number | null;
  cumulative_extraction_litres: number;
  pump_running: boolean;
  pump_mode: PumpMode;
  dry_run_detected: boolean;
  device_ts: string;
  potentiometer_threshold_pct?: number;
}

export interface ValidatedTelemetry {
  valid: boolean;
  errors: string[];
  waterLevelM: number | null;
  packet: TelemetryPacket;
}

const OFFLINE_QUEUE_KEY = 'aquaguard360_offline_telemetry_queue_v1';

export function computeWaterLevelM(
  referenceDepthM: number,
  measuredDistanceM: number | null,
): number | null {
  if (measuredDistanceM === null || Number.isNaN(measuredDistanceM) || measuredDistanceM < 0) {
    return null;
  }
  return Math.max(0, Number((referenceDepthM - measuredDistanceM).toFixed(3)));
}

export function computeFlowFromPulses(
  pulseHz: number,
  totalPulses: number,
  calibrationFactor = 7.5,
): { flowRateLpm: number; totalLitres: number } {
  const safeFactor = calibrationFactor > 0 ? calibrationFactor : 7.5;
  return {
    flowRateLpm: Number(((Math.max(0, pulseHz) * 60) / safeFactor).toFixed(3)),
    totalLitres: Number((Math.max(0, totalPulses) / safeFactor).toFixed(3)),
  };
}

export function validateTelemetryPacket(
  packet: TelemetryPacket,
  referenceDepthM: number,
): ValidatedTelemetry {
  const errors: string[] = [];

  if (!packet.device_uid.trim()) errors.push('Missing device_uid.');
  if (packet.sensor_distance_m !== null) {
    if (Number.isNaN(packet.sensor_distance_m) || packet.sensor_distance_m < 0 || packet.sensor_distance_m > 100) {
      errors.push('HC-SR04 distance out of physical range (0–100 m).');
    }
  } else {
    errors.push('Missing ultrasonic distance reading (not zero-filled).');
  }

  if (packet.flow_rate_lpm !== null) {
    if (Number.isNaN(packet.flow_rate_lpm) || packet.flow_rate_lpm < 0 || packet.flow_rate_lpm > 500) {
      errors.push('YF-S201 flow rate out of range (0–500 L/min).');
    }
  } else {
    errors.push('Missing flow rate reading (not zero-filled).');
  }

  const parsedTs = Date.parse(packet.device_ts);
  if (Number.isNaN(parsedTs)) {
    errors.push('Invalid device_ts UTC timestamp.');
  }

  const waterLevelM = computeWaterLevelM(referenceDepthM, packet.sensor_distance_m);

  return {
    valid: errors.length === 0,
    errors,
    waterLevelM,
    packet,
  };
}

export function parseSerialTelemetryLine(
  rawLine: string,
  defaultDeviceUid: string,
  sourceMode: Exclude<OperatingMode, 'demo'>,
): TelemetryPacket | null {
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      return {
        device_uid: typeof obj.device_uid === 'string' ? obj.device_uid : defaultDeviceUid,
        source_mode: sourceMode,
        sensor_distance_m: typeof obj.distance_m === 'number'
          ? obj.distance_m
          : typeof obj.sensor_distance_m === 'number'
            ? obj.sensor_distance_m
            : null,
        flow_rate_lpm: typeof obj.flow_lpm === 'number'
          ? obj.flow_lpm
          : typeof obj.flow_rate_lpm === 'number'
            ? obj.flow_rate_lpm
            : null,
        cumulative_extraction_litres:
          typeof obj.total_litres === 'number'
            ? obj.total_litres
            : typeof obj.cumulative_extraction_litres === 'number'
              ? obj.cumulative_extraction_litres
              : 0,
        pump_running: Boolean(obj.pump_running ?? obj.pump),
        pump_mode: obj.pump_mode === 'manual' ? 'manual' : 'auto',
        dry_run_detected: Boolean(obj.dry_run_detected ?? obj.dry_run),
        device_ts: typeof obj.device_ts === 'string' ? obj.device_ts : new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  // Fallback KEY=VALUE parser for serial monitor output
  const kv = new Map<string, string>();
  for (const part of trimmed.split(/[,\s]+/)) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      kv.set(part.slice(0, eq).toLowerCase(), part.slice(eq + 1));
    }
  }
  if (kv.size === 0) return null;

  const distRaw = kv.get('dist_m') ?? kv.get('distance_m');
  const flowRaw = kv.get('flow_lpm') ?? kv.get('flow');
  const totalRaw = kv.get('total_l') ?? kv.get('litres');
  return {
    device_uid: kv.get('uid') ?? defaultDeviceUid,
    source_mode: sourceMode,
    sensor_distance_m: distRaw !== undefined && !Number.isNaN(Number(distRaw)) ? Number(distRaw) : null,
    flow_rate_lpm: flowRaw !== undefined && !Number.isNaN(Number(flowRaw)) ? Number(flowRaw) : null,
    cumulative_extraction_litres: totalRaw !== undefined && !Number.isNaN(Number(totalRaw)) ? Number(totalRaw) : 0,
    pump_running: kv.get('pump') === '1' || kv.get('pump') === 'ON' || kv.get('pump') === 'true',
    pump_mode: kv.get('mode') === 'manual' ? 'manual' : 'auto',
    dry_run_detected: kv.get('dry_run') === '1' || kv.get('dry_run') === 'true',
    device_ts: new Date().toISOString(),
  };
}

export function enqueueOfflineTelemetry(packet: TelemetryPacket): number {
  try {
    const existing = getOfflineTelemetryQueue();
    const next = [...existing.slice(-499), packet];
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
    return next.length;
  } catch {
    return 0;
  }
}

export function getOfflineTelemetryQueue(): TelemetryPacket[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearOfflineTelemetryQueue(): void {
  try {
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch {
    // Ignore storage restriction
  }
}
