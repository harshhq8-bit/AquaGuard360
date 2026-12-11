#!/usr/bin/env node
/**
 * AQUAGUARD 360 — Local Mokxi / Serial Telemetry Bridge
 * Developed by SilverEagles
 *
 * Reads newline-delimited JSON or KEY=VALUE serial telemetry from stdin or a
 * captured Mokxi serial log file and forwards validated packets to Supabase
 * Edge Function `ingest-sensor-data` using scoped device credentials.
 *
 * Required environment variables:
 *   SUPABASE_URL=https://vmufggmhiiaerszquzmr.supabase.co
 *   DEVICE_UID=MOKXI-ESP32-SIM-01
 *   DEVICE_TOKEN=<scoped_device_token>
 *   SOURCE_MODE=simulation   (or "hardware")
 *
 * Usage:
 *   node scripts/mokxi-serial-bridge.mjs --file path/to/mokxi-serial.log
 *   type serial.log | node scripts/mokxi-serial-bridge.mjs
 */

import fs from 'node:fs';
import readline from 'node:readline';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://vmufggmhiiaerszquzmr.supabase.co';
const DEVICE_UID = process.env.DEVICE_UID || '';
const DEVICE_TOKEN = process.env.DEVICE_TOKEN || '';
const SOURCE_MODE = process.env.SOURCE_MODE === 'hardware' ? 'hardware' : 'simulation';

if (!DEVICE_UID || !DEVICE_TOKEN) {
  console.error('[AQUAGUARD 360 Bridge] Missing DEVICE_UID or DEVICE_TOKEN environment variables.');
  process.exit(1);
}

const INGEST_ENDPOINT = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/ingest-sensor-data`;
const offlineBuffer = [];

function parseLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed);
      return {
        source_mode: SOURCE_MODE,
        sensor_distance_m: typeof obj.sensor_distance_m === 'number' ? obj.sensor_distance_m : obj.distance_m ?? null,
        flow_rate_lpm: typeof obj.flow_rate_lpm === 'number' ? obj.flow_rate_lpm : obj.flow_lpm ?? null,
        cumulative_extraction_litres: Number(obj.cumulative_extraction_litres ?? obj.total_litres ?? 0),
        pump_running: Boolean(obj.pump_running ?? obj.pump),
        pump_mode: obj.pump_mode === 'manual' ? 'manual' : 'auto',
        dry_run_detected: Boolean(obj.dry_run_detected ?? obj.dry_run),
        device_ts: obj.device_ts || new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }
  return null;
}

async function sendPacket(packet) {
  const res = await fetch(INGEST_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-device-uid': DEVICE_UID,
      'x-device-token': DEVICE_TOKEN,
    },
    body: JSON.stringify(packet),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return res.json();
}

async function flushBuffer() {
  while (offlineBuffer.length > 0) {
    const next = offlineBuffer[0];
    try {
      await sendPacket(next);
      offlineBuffer.shift();
    } catch (err) {
      console.warn('[Bridge] Flush paused (cloud unreachable):', err.message);
      break;
    }
  }
}

const fileFlagIdx = process.argv.indexOf('--file');
const inputStream =
  fileFlagIdx >= 0 && process.argv[fileFlagIdx + 1]
    ? fs.createReadStream(process.argv[fileFlagIdx + 1], 'utf8')
    : process.stdin;

const rl = readline.createInterface({ input: inputStream, crlfDelay: Infinity });

rl.on('line', async (line) => {
  const packet = parseLine(line);
  if (!packet) return;

  offlineBuffer.push(packet);
  await flushBuffer();
});
