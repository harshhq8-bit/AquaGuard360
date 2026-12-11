import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-device-uid, x-device-token",
};

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: "Server configuration incomplete" }, { status: 500, headers: corsHeaders });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const deviceUid = req.headers.get("x-device-uid")?.trim();
  const deviceToken = req.headers.get("x-device-token")?.trim();

  if (!deviceUid || !deviceToken) {
    return Response.json({ error: "Missing x-device-uid or x-device-token" }, { status: 401, headers: corsHeaders });
  }

  const { data: device, error: devErr } = await admin
    .from("devices")
    .select("id, site_id, device_uid, mode_type, calibration_factor, is_active")
    .eq("device_uid", deviceUid)
    .maybeSingle();

  if (devErr || !device || !device.is_active) {
    return Response.json({ error: "Unknown or inactive device" }, { status: 401, headers: corsHeaders });
  }

  const { data: cred } = await admin
    .from("device_credentials")
    .select("token_sha256")
    .eq("device_id", device.id)
    .maybeSingle();

  const providedHash = await sha256Hex(deviceToken);
  if (!cred || cred.token_sha256 !== providedHash) {
    return Response.json({ error: "Invalid device credentials" }, { status: 403, headers: corsHeaders });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400, headers: corsHeaders });
  }

  const sourceMode = body.source_mode === "hardware" ? "hardware" : "simulation";
  if (sourceMode !== device.mode_type) {
    return Response.json({ error: "Device source_mode mismatch" }, { status: 400, headers: corsHeaders });
  }

  const { data: site } = await admin
    .from("monitoring_sites")
    .select("id, reference_depth_m, daily_limit_litres, warning_level_m, critical_level_m")
    .eq("id", device.site_id)
    .single();

  const sensorDistanceM =
    typeof body.sensor_distance_m === "number" && body.sensor_distance_m >= 0
      ? Number(body.sensor_distance_m.toFixed(3))
      : null;

  const waterLevelM =
    sensorDistanceM !== null && site
      ? Math.max(0, Number((Number(site.reference_depth_m) - sensorDistanceM).toFixed(3)))
      : null;

  const flowRateLpm =
    typeof body.flow_rate_lpm === "number" && body.flow_rate_lpm >= 0
      ? Number(body.flow_rate_lpm.toFixed(3))
      : null;

  const cumulativeLitres =
    typeof body.cumulative_extraction_litres === "number" && body.cumulative_extraction_litres >= 0
      ? Number(body.cumulative_extraction_litres.toFixed(3))
      : 0;

  const pumpRunning = Boolean(body.pump_running);
  const pumpMode = body.pump_mode === "manual" ? "manual" : "auto";
  const dryRunDetected = Boolean(body.dry_run_detected);
  const sensorValid = waterLevelM !== null && flowRateLpm !== null;

  const rawTs = typeof body.device_ts === "string" ? Date.parse(body.device_ts) : Date.now();
  const deviceTsIso = Number.isNaN(rawTs) ? new Date().toISOString() : new Date(rawTs).toISOString();

  const { error: insertErr } = await admin
    .from("sensor_readings")
    .upsert(
      {
        site_id: device.site_id,
        device_id: device.id,
        source_mode: sourceMode,
        sensor_distance_m: sensorDistanceM,
        water_level_m: waterLevelM,
        flow_rate_lpm: flowRateLpm,
        cumulative_extraction_litres: cumulativeLitres,
        pump_running: pumpRunning,
        pump_mode: pumpMode,
        dry_run_detected: dryRunDetected,
        sensor_valid: sensorValid,
        validation_notes: sensorValid ? null : "Missing or invalid ultrasonic/flow telemetry",
        device_ts: deviceTsIso,
        raw_payload: body,
      },
      { onConflict: "device_id,device_ts,source_mode", ignoreDuplicates: true },
    );

  if (insertErr) {
    return Response.json({ error: insertErr.message }, { status: 500, headers: corsHeaders });
  }

  await admin
    .from("devices")
    .update({ connectivity_status: "online", last_heartbeat_at: new Date().toISOString() })
    .eq("id", device.id);

  // Evaluate operational stress indicator & deduplicated alert state
  if (site && waterLevelM !== null) {
    const isCritical =
      dryRunDetected ||
      waterLevelM <= Number(site.critical_level_m) ||
      cumulativeLitres >= Number(site.daily_limit_litres);
    const isWarning =
      !isCritical &&
      (waterLevelM <= Number(site.warning_level_m) ||
        cumulativeLitres >= Number(site.daily_limit_litres) * 0.75);

    const classification = isCritical ? "critical" : isWarning ? "warning" : "normal";
    const score = isCritical ? 85 : isWarning ? 52 : 18;
    const rationale = dryRunDetected
      ? "Dry-run interlock detected on device"
      : `Water level ${waterLevelM} m, extraction ${cumulativeLitres} L`;

    await admin.from("groundwater_observations").insert({
      site_id: site.id,
      device_id: device.id,
      observed_level_m: waterLevelM,
      measured_distance_m: sensorDistanceM,
      reference_depth_m: site.reference_depth_m,
      stress_classification: classification,
      stress_score: score,
      rationale,
      observed_at: deviceTsIso,
    });

    if (classification !== "normal") {
      const triggerType = dryRunDetected
        ? "Pump Dry-Run Condition"
        : cumulativeLitres >= Number(site.daily_limit_litres)
          ? "Daily Extraction Limit Exceeded"
          : "Groundwater Stress Threshold Triggered";
      const dedupKey = `${device.id}:${triggerType}`;
      const { data: existing } = await admin
        .from("alerts")
        .select("id")
        .eq("dedup_key", dedupKey)
        .in("status", ["active", "acknowledged"])
        .maybeSingle();

      if (!existing) {
        await admin.from("alerts").insert({
          incident_code: `INC-${Date.now()}`,
          dedup_key: dedupKey,
          site_id: site.id,
          device_id: device.id,
          source_mode: sourceMode,
          severity: classification === "critical" ? "critical" : "warning",
          status: "active",
          component: dryRunDetected ? "YF-S201 Flow + Relay" : "HC-SR04 / Flow Engine",
          trigger_type: triggerType,
          description: rationale,
          measured_value: dryRunDetected ? `${flowRateLpm ?? 0} L/min` : `${waterLevelM} m`,
          threshold_value: `Crit ${site.critical_level_m} m / Limit ${site.daily_limit_litres} L`,
          cooldown_until: new Date(Date.now() + 15 * 60_000).toISOString(),
        });
      }
    }
  }

  return Response.json(
    { ok: true, device_uid: deviceUid, sensor_valid: sensorValid, ingested_at: new Date().toISOString() },
    { status: 200, headers: corsHeaders },
  );
});
