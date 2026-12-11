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
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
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
    return Response.json({ error: "Missing device authentication headers" }, { status: 401, headers: corsHeaders });
  }

  const { data: device } = await admin
    .from("devices")
    .select("id, firmware_version, is_active")
    .eq("device_uid", deviceUid)
    .maybeSingle();

  if (!device || !device.is_active) {
    return Response.json({ error: "Unknown or inactive device" }, { status: 401, headers: corsHeaders });
  }

  const { data: cred } = await admin
    .from("device_credentials")
    .select("token_sha256")
    .eq("device_id", device.id)
    .maybeSingle();

  if (!cred || cred.token_sha256 !== (await sha256Hex(deviceToken))) {
    return Response.json({ error: "Invalid device credentials" }, { status: 403, headers: corsHeaders });
  }

  const body = await req.json().catch(() => ({}));
  const nowIso = new Date().toISOString();

  await admin
    .from("devices")
    .update({
      connectivity_status: "online",
      last_heartbeat_at: nowIso,
      firmware_version: typeof body.firmware_version === "string" ? body.firmware_version : device.firmware_version,
    })
    .eq("id", device.id);

  if (Array.isArray(body.components)) {
    for (const item of body.components) {
      if (!item || typeof item.component !== "string") continue;
      await admin.from("device_health").upsert(
        {
          device_id: device.id,
          component: item.component,
          category: item.category ?? "sensor",
          gpio_or_bus: item.gpio_or_bus ?? "Unmapped",
          health_status: item.health_status ?? "unknown",
          diagnostic_basis: item.diagnostic_basis ?? "inferred-connectivity",
          error_count: Number(item.error_count ?? 0),
          last_ack_at: nowIso,
          diagnostic_message: String(item.diagnostic_message ?? ""),
          updated_at: nowIso,
        },
        { onConflict: "device_id,component" },
      );
    }
  }

  return Response.json({ ok: true, device_uid: deviceUid, heartbeat_at: nowIso }, { headers: corsHeaders });
});
