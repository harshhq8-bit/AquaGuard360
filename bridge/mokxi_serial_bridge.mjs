#!/usr/bin/env node
/**
 * AQUAGUARD 360 — Mokxi Serial Bridge Adapter
 * Developed by SilverEagles
 *
 * Parses BOTH:
 * 1) Existing Mokxi ESP32 Serial Monitor block format (from sketch.ino):
 *      --- GROUNDWATER SYSTEM ---
 *      Water Distance: 100.41
 *      Start Threshold: 47.68 cm
 *      Flow Rate: 0.00 L/min
 *      Total Water: 0.00 Litres
 *      Pump: ON
 *      Mode: AUTO
 *      Dry Run Alarm: NO
 *      --------------------------
 * 2) Newline-delimited JSON telemetry lines
 *
 * Usage:
 *   node bridge/mokxi_serial_bridge.mjs --dry-run --file sample.log
 *   type serial.log | node bridge/mokxi_serial_bridge.mjs
 *   node bridge/mokxi_serial_bridge.mjs --watch path/to/mokxi-serial.log
 *
 * Env:
 *   AG360_INGEST_URL (default: https://vmufggmhiiaerszquzmr.supabase.co/functions/v1/ingest-sensor-data)
 *   MOKXI_DEVICE_UID (default: MOKXI-ESP32-SIM-01)
 *   MOKXI_DEVICE_TOKEN (required unless --dry-run)
 */

import fs from 'node:fs';
import readline from 'node:readline';

const INGEST_URL =
  process.env.AG360_INGEST_URL ||
  'https://vmufggmhiiaerszquzmr.supabase.co/functions/v1/ingest-sensor-data';
const DEVICE_UID = process.env.MOKXI_DEVICE_UID || 'MOKXI-ESP32-SIM-01';
const DEVICE_TOKEN = process.env.MOKXI_DEVICE_TOKEN || '';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const fileIdx = args.indexOf('--file');
const watchIdx = args.indexOf('--watch');
const filePath = fileIdx >= 0 ? args[fileIdx + 1] : watchIdx >= 0 ? args[watchIdx + 1] : null;
const watchMode = watchIdx >= 0;

if (!dryRun && !DEVICE_TOKEN) {
  console.error(
    '[MokxiBridge] Missing MOKXI_DEVICE_TOKEN env var. Set MOKXI_DEVICE_TOKEN or run with --dry-run to verify parsing.',
  );
  process.exit(1);
}

const queue = [];
let flushing = false;
let retryTimer = null;
let lastSignature = '';
let lastAcceptedMs = 0;

function parseNumber(raw) {
  if (!raw) return null;
  const m = raw.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

export function parseMokxiBlock(lines) {
  const fields = new Map();
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('---')) continue;
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    fields.set(line.slice(0, idx).trim().toLowerCase(), line.slice(idx + 1).trim());
  }

  const rawDistCm = parseNumber(fields.get('water distance'));
  const waterDistanceCm = rawDistCm !== null && rawDistCm >= 0 ? Number(rawDistCm.toFixed(2)) : null;
  const startThresholdCm = parseNumber(fields.get('start threshold'));
  const rawFlow = parseNumber(fields.get('flow rate'));
  const flowRateLpm = rawFlow !== null && rawFlow >= 0 ? Number(rawFlow.toFixed(2)) : null;
  const rawTotal = parseNumber(fields.get('total water'));
  const totalLitres = rawTotal !== null && rawTotal >= 0 ? Number(rawTotal.toFixed(2)) : null;

  const pumpStr = fields.get('pump')?.toUpperCase();
  const modeStr = fields.get('mode')?.toUpperCase();
  const dryStr = fields.get('dry run alarm')?.toUpperCase();

  if (
    startThresholdCm === null ||
    flowRateLpm === null ||
    totalLitres === null ||
    (pumpStr !== 'ON' && pumpStr !== 'OFF') ||
    (modeStr !== 'AUTO' && modeStr !== 'MANUAL') ||
    (dryStr !== 'YES' && dryStr !== 'NO')
  ) {
    return null;
  }

  return {
    sensor_distance_m: waterDistanceCm !== null ? Number((waterDistanceCm / 100).toFixed(4)) : null,
    sensor_distance_cm: waterDistanceCm,
    start_threshold_cm: Number(startThresholdCm.toFixed(2)),
    flow_rate_lpm: flowRateLpm,
    cumulative_extraction_litres: totalLitres,
    pump_running: pumpStr === 'ON',
    pump_mode: modeStr === 'MANUAL' ? 'manual' : 'auto',
    dry_run_detected: dryStr === 'YES',
    device_ts: new Date().toISOString(),
  };
}

function enqueuePacket(packet) {
  const signature = JSON.stringify({
    d: packet.sensor_distance_m,
    t: packet.start_threshold_cm,
    f: packet.flow_rate_lpm,
    v: packet.cumulative_extraction_litres,
    p: packet.pump_running,
    m: packet.pump_mode,
    a: packet.dry_run_detected,
  });
  const now = Date.now();
  if (signature === lastSignature && now - lastAcceptedMs < 2000) {
    return;
  }
  lastSignature = signature;
  lastAcceptedMs = now;

  if (dryRun) {
    console.log('[MokxiBridge DRY-RUN]', JSON.stringify({ device_uid: DEVICE_UID, source_mode: 'simulation', ...packet }));
    return;
  }

  queue.push(packet);
  if (queue.length > 500) queue.shift();
  void flushQueue();
}

async function postPacket(packet) {
  const res = await fetch(INGEST_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-uid': DEVICE_UID,
      'x-device-token': DEVICE_TOKEN,
    },
    body: JSON.stringify({
      ...packet,
      device_uid: DEVICE_UID,
      source_mode: 'simulation',
      device_ts: packet.device_ts || new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
}

async function flushQueue() {
  if (flushing || queue.length === 0) return;
  flushing = true;
  try {
    while (queue.length > 0) {
      const next = queue[0];
      await postPacket(next);
      queue.shift();
      console.log(`[MokxiBridge] Synced simulation packet ts=${next.device_ts}`);
    }
  } catch (err) {
    console.error(`[MokxiBridge] Disconnected / buffered (${queue.length} queued): ${err.message}`);
    if (!retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        void flushQueue();
      }, 5000);
    }
  } finally {
    flushing = false;
  }
}

let blockBuffer = null;

function processLine(rawLine) {
  const trimmed = rawLine.trim();
  if (!trimmed) return;

  if (trimmed.includes('--- GROUNDWATER SYSTEM ---')) {
    blockBuffer = [trimmed];
    return;
  }

  if (blockBuffer) {
    blockBuffer.push(trimmed);
    if (trimmed.startsWith('---') && trimmed.endsWith('---')) {
      const parsed = parseMokxiBlock(blockBuffer);
      blockBuffer = null;
      if (parsed) {
        enqueuePacket(parsed);
      } else {
        console.warn('[MokxiBridge] Skipped incomplete or malformed Mokxi serial block.');
      }
    }
    return;
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed);
      enqueuePacket({ ...obj, device_ts: obj.device_ts || new Date().toISOString() });
    } catch {
      console.warn('[MokxiBridge] Ignored malformed JSON line.');
    }
  }
}

function attachStream(stream) {
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  rl.on('line', processLine);
  rl.on('error', (err) => console.error('[MokxiBridge] Stream error:', err.message));
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('mokxi_serial_bridge.mjs')) {
  if (filePath && watchMode) {
    console.log(`[MokxiBridge] Watching Mokxi serial log: ${filePath}`);
    let offset = 0;
    const poll = () => {
      if (!fs.existsSync(filePath)) return;
      const stat = fs.statSync(filePath);
      if (stat.size < offset) offset = 0;
      if (stat.size > offset) {
        const stream = fs.createReadStream(filePath, { start: offset, encoding: 'utf8' });
        offset = stat.size;
        attachStream(stream);
      }
    };
    poll();
    setInterval(poll, 1000);
  } else if (filePath) {
    attachStream(fs.createReadStream(filePath, 'utf8'));
  } else {
    attachStream(process.stdin);
  }
}
