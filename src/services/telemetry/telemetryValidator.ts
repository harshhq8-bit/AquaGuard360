export interface RawTelemetryInput {
  deviceUid: string;
  sourceMode: 'simulation' | 'hardware';
  sensorDistanceM: number | null;
  referenceDepthM: number;
  pulseFrequencyHz?: number | null;
  totalPulses?: number | null;
  calibrationFactor?: number;
  flowRateLpm?: number | null;
  cumulativeExtractionLitres?: number | null;
  pumpRunning: boolean;
  pumpMode: 'auto' | 'manual';
  dryRunDetected: boolean;
  deviceTsIso: string;
}

export interface ValidatedTelemetryResult {
  valid: boolean;
  waterLevelM: number | null;
  flowRateLpm: number | null;
  cumulativeExtractionLitres: number;
  isStale: boolean;
  reasons: string[];
}

export interface MokxiSerialFrame {
  waterDistanceCm: number | null;
  sensorDistanceM: number | null;
  startThresholdCm: number | null;
  flowRateLpm: number | null;
  totalWaterLitres: number | null;
  pumpRunning: boolean | null;
  pumpMode: 'auto' | 'manual' | null;
  dryRunAlarm: boolean | null;
  complete: boolean;
  errors: string[];
}

function parseLeadingNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const match = raw.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : null;
}

export function parseMokxiSerialBlock(blockText: string): MokxiSerialFrame {
  const errors: string[] = [];
  const fields = new Map<string, string>();

  for (const rawLine of blockText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('---')) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const val = line.slice(colonIdx + 1).trim();
    fields.set(key, val);
  }

  const rawDist = parseLeadingNumber(fields.get('water distance'));
  let waterDistanceCm: number | null = null;
  if (rawDist === null) {
    errors.push('Missing Water Distance field.');
  } else if (rawDist < 0) {
    errors.push('Ultrasonic timeout (-1) — water distance unavailable.');
  } else {
    waterDistanceCm = Number(rawDist.toFixed(2));
  }

  const startThresholdCm = parseLeadingNumber(fields.get('start threshold'));
  if (startThresholdCm === null) errors.push('Missing Start Threshold field.');

  const rawFlow = parseLeadingNumber(fields.get('flow rate'));
  const flowRateLpm = rawFlow !== null && rawFlow >= 0 ? Number(rawFlow.toFixed(2)) : null;
  if (flowRateLpm === null) errors.push('Missing or negative Flow Rate field.');

  const rawTotal = parseLeadingNumber(fields.get('total water'));
  const totalWaterLitres = rawTotal !== null && rawTotal >= 0 ? Number(rawTotal.toFixed(2)) : null;
  if (totalWaterLitres === null) errors.push('Missing or negative Total Water field.');

  const pumpStr = fields.get('pump')?.toUpperCase();
  const pumpRunning = pumpStr === 'ON' ? true : pumpStr === 'OFF' ? false : null;
  if (pumpRunning === null) errors.push('Missing or invalid Pump state (expected ON/OFF).');

  const modeStr = fields.get('mode')?.toUpperCase();
  const pumpMode = modeStr === 'MANUAL' ? 'manual' : modeStr === 'AUTO' ? 'auto' : null;
  if (pumpMode === null) errors.push('Missing or invalid Mode (expected AUTO/MANUAL).');

  const dryStr = fields.get('dry run alarm')?.toUpperCase();
  const dryRunAlarm = dryStr === 'YES' ? true : dryStr === 'NO' ? false : null;
  if (dryRunAlarm === null) errors.push('Missing or invalid Dry Run Alarm (expected YES/NO).');

  const complete =
    startThresholdCm !== null &&
    flowRateLpm !== null &&
    totalWaterLitres !== null &&
    pumpRunning !== null &&
    pumpMode !== null &&
    dryRunAlarm !== null;

  return {
    waterDistanceCm,
    sensorDistanceM: waterDistanceCm !== null ? Number((waterDistanceCm / 100).toFixed(4)) : null,
    startThresholdCm,
    flowRateLpm,
    totalWaterLitres,
    pumpRunning,
    pumpMode,
    dryRunAlarm,
    complete,
    errors,
  };
}

export function parseMokxiSerialStream(rawText: string): MokxiSerialFrame[] {
  const blocks: MokxiSerialFrame[] = [];
  const lines = rawText.split(/\r?\n/);
  let current: string[] | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.includes('--- GROUNDWATER SYSTEM ---')) {
      current = [line];
      continue;
    }
    if (current) {
      current.push(line);
      if (line.startsWith('---') && line.includes('---')) {
        blocks.push(parseMokxiSerialBlock(current.join('\n')));
        current = null;
      }
    }
  }
  return blocks;
}

export function calculateWaterLevelM(
  referenceDepthM: number,
  sensorDistanceM: number | null,
): number | null {
  if (
    sensorDistanceM === null ||
    Number.isNaN(sensorDistanceM) ||
    Number.isNaN(referenceDepthM) ||
    referenceDepthM <= 0 ||
    sensorDistanceM < 0 ||
    sensorDistanceM > referenceDepthM + 2
  ) {
    return null;
  }
  const level = referenceDepthM - sensorDistanceM;
  return Math.max(0, Number(level.toFixed(3)));
}

export function calculateFlowRateLpm(
  pulseFrequencyHz: number | null | undefined,
  calibrationFactor = 7.5,
): number | null {
  if (
    pulseFrequencyHz === null ||
    pulseFrequencyHz === undefined ||
    Number.isNaN(pulseFrequencyHz) ||
    pulseFrequencyHz < 0 ||
    calibrationFactor <= 0
  ) {
    return null;
  }
  return Number(((pulseFrequencyHz * 60) / calibrationFactor).toFixed(3));
}

export function calculateExtractionLitres(
  totalPulses: number | null | undefined,
  calibrationFactor = 7.5,
): number | null {
  if (
    totalPulses === null ||
    totalPulses === undefined ||
    Number.isNaN(totalPulses) ||
    totalPulses < 0 ||
    calibrationFactor <= 0
  ) {
    return null;
  }
  return Number((totalPulses / calibrationFactor).toFixed(3));
}

export function validateTelemetryPacket(
  input: RawTelemetryInput,
  nowMs = Date.now(),
  staleThresholdMs = 60_000,
): ValidatedTelemetryResult {
  const reasons: string[] = [];
  const cal = input.calibrationFactor ?? 7.5;

  const waterLevelM = calculateWaterLevelM(input.referenceDepthM, input.sensorDistanceM);
  if (waterLevelM === null) {
    reasons.push('Invalid or out-of-range HC-SR04 distance measurement.');
  }

  const computedFlow =
    input.flowRateLpm !== undefined && input.flowRateLpm !== null
      ? input.flowRateLpm >= 0
        ? Number(input.flowRateLpm.toFixed(3))
        : null
      : calculateFlowRateLpm(input.pulseFrequencyHz, cal);

  if (computedFlow === null) {
    reasons.push('Invalid or missing YF-S201 flow measurement.');
  }

  const computedTotal =
    input.cumulativeExtractionLitres !== undefined && input.cumulativeExtractionLitres !== null
      ? Math.max(0, Number(input.cumulativeExtractionLitres.toFixed(3)))
      : (calculateExtractionLitres(input.totalPulses, cal) ?? 0);

  const parsedTs = Date.parse(input.deviceTsIso);
  let isStale = false;
  if (Number.isNaN(parsedTs)) {
    reasons.push('Invalid device timestamp.');
  } else if (nowMs - parsedTs > staleThresholdMs) {
    isStale = true;
  }

  return {
    valid: reasons.length === 0,
    waterLevelM,
    flowRateLpm: computedFlow,
    cumulativeExtractionLitres: computedTotal,
    isStale,
    reasons,
  };
}
