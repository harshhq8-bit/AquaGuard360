import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateExtractionLitres,
  calculateFlowRateLpm,
  calculateWaterLevelM,
  parseMokxiSerialBlock,
  parseMokxiSerialStream,
  validateTelemetryPacket,
} from '../src/services/telemetry/telemetryValidator.ts';
import { evaluateDemoStress } from '../src/data/demoData.ts';
import { calculatePercentDelta } from '../src/lib/utils.ts';

test('calculates water level from reference depth minus HC-SR04 distance', () => {
  assert.equal(calculateWaterLevelM(25.0, 9.2), 15.8);
  assert.equal(calculateWaterLevelM(25.0, -1), null);
  assert.equal(calculateWaterLevelM(25.0, null), null);
});

test('calculates calibrated YF-S201 flow rate and extraction volume', () => {
  assert.equal(calculateFlowRateLpm(7.5, 7.5), 60);
  assert.equal(calculateExtractionLitres(750, 7.5), 100);
  assert.equal(calculateFlowRateLpm(-2, 7.5), null);
});

test('validates telemetry packet and flags stale data without filling missing values with zero', () => {
  const now = Date.parse('2026-12-11T14:00:00.000Z');
  const stale = validateTelemetryPacket(
    {
      deviceUid: 'ESP32-1',
      sourceMode: 'simulation',
      sensorDistanceM: 10.0,
      referenceDepthM: 25.0,
      flowRateLpm: 30.0,
      cumulativeExtractionLitres: 500,
      pumpRunning: true,
      pumpMode: 'auto',
      dryRunDetected: false,
      deviceTsIso: '2026-12-11T13:55:00.000Z',
    },
    now,
    60_000,
  );
  assert.equal(stale.valid, true);
  assert.equal(stale.isStale, true);
  assert.equal(stale.waterLevelM, 15);

  const invalid = validateTelemetryPacket(
    {
      deviceUid: 'ESP32-1',
      sourceMode: 'hardware',
      sensorDistanceM: null,
      referenceDepthM: 25.0,
      flowRateLpm: null,
      pumpRunning: false,
      pumpMode: 'auto',
      dryRunDetected: false,
      deviceTsIso: '2026-12-11T13:59:55.000Z',
    },
    now,
  );
  assert.equal(invalid.valid, false);
  assert.equal(invalid.waterLevelM, null);
  assert.equal(invalid.flowRateLpm, null);
});

test('handles zero and null previous periods safely in percentage comparison', () => {
  assert.equal(calculatePercentDelta(120, 100).label, '+20.0%');
  assert.equal(calculatePercentDelta(120, 0).label, 'Baseline 0');
  assert.equal(calculatePercentDelta(120, null).label, 'No prior period');
});

test('stress classification triggers critical on dry-run detection', () => {
  const stress = evaluateDemoStress(
    {
      id: 's1',
      code: 'BH-1',
      name: 'Test',
      facility: 'Fac',
      deviceId: 'D1',
      referenceDepthM: 25,
      dailyLimitLitres: 25000,
      warningLevelM: 12,
      criticalLevelM: 8.5,
      latitude: null,
      longitude: null,
      coordinatesConfigured: false,
      connectivity: 'online',
      lastUpdateIso: '2026-12-11T14:00:00.000Z',
    },
    {
      id: 'r1',
      siteId: 's1',
      deviceId: 'D1',
      sourceMode: 'simulation',
      waterLevelM: 16,
      sensorDistanceM: 9,
      flowRateLpm: 0,
      cumulativeExtractionLitres: 5000,
      pumpRunning: false,
      pumpMode: 'auto',
      dryRunDetected: true,
      sensorValid: true,
      deviceTimestampIso: '2026-12-11T14:00:00.000Z',
      ingestedTimestampIso: '2026-12-11T14:00:00.000Z',
    },
  );
  assert.equal(stress.classification, 'critical');
  assert.ok(stress.scientificDisclaimer.includes('not constitute scientific proof'));
});

test('parses exact Mokxi ESP32 serial telemetry block and handles -1 timeout cleanly', () => {
  const sample = `
--- GROUNDWATER SYSTEM ---
Water Distance: 100.41
Start Threshold: 47.68 cm
Flow Rate: 0.00 L/min
Total Water: 0.00 Litres
Pump: ON
Mode: AUTO
Dry Run Alarm: NO
--------------------------
`;
  const frame = parseMokxiSerialBlock(sample);
  assert.equal(frame.complete, true);
  assert.equal(frame.waterDistanceCm, 100.41);
  assert.equal(frame.sensorDistanceM, 1.0041);
  assert.equal(frame.startThresholdCm, 47.68);
  assert.equal(frame.flowRateLpm, 0);
  assert.equal(frame.totalWaterLitres, 0);
  assert.equal(frame.pumpRunning, true);
  assert.equal(frame.pumpMode, 'auto');
  assert.equal(frame.dryRunAlarm, false);

  const stream = parseMokxiSerialStream(`
--- GROUNDWATER SYSTEM ---
Water Distance: -1.00
Start Threshold: 55.00 cm
Flow Rate: 12.50 L/min
Total Water: 42.10 Litres
Pump: OFF
Mode: MANUAL
Dry Run Alarm: YES
--------------------------
`);
  assert.equal(stream.length, 1);
  assert.equal(stream[0].waterDistanceCm, null);
  assert.equal(stream[0].sensorDistanceM, null);
  assert.equal(stream[0].pumpRunning, false);
  assert.equal(stream[0].pumpMode, 'manual');
  assert.equal(stream[0].dryRunAlarm, true);
});
