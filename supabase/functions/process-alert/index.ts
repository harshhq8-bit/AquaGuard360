import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function maskDestination(dest: string): string {
  if (dest.includes("@")) {
    const [u, d] = dest.split("@");
    return `${u.slice(0, 2)}***@${d}`;
  }
  return dest.length > 4 ? `${dest.slice(0, 3)}****${dest.slice(-3)}` : "****";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: "Server configuration incomplete" }, { status: 500, headers: corsHeaders });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const body = await req.json().catch(() => ({}));
  const alertId = typeof body.alert_id === "string" ? body.alert_id : null;
  const dryRun = body.dry_run !== false || Deno.env.get("LIVE_NOTIFICATIONS_ENABLED") !== "true";

  if (!alertId) {
    return Response.json({ error: "Missing alert_id" }, { status: 400, headers: corsHeaders });
  }

  const { data: alert } = await admin.from("alerts").select("*").eq("id", alertId).maybeSingle();
  if (!alert) return Response.json({ error: "Alert not found" }, { status: 404, headers: corsHeaders });

  // Cooldown suppression check
  if (alert.cooldown_until && Date.parse(alert.cooldown_until) > Date.now() && !body.force_test) {
    await admin.from("alert_notifications").insert({
      alert_id: alert.id,
      channel: "dashboard",
      recipient_masked: "cooldown-engine",
      delivery_status: "suppressed-cooldown",
      error_message: `Suppressed until ${alert.cooldown_until}`,
    });
    return Response.json({ ok: true, suppressed: true, cooldown_until: alert.cooldown_until }, { headers: corsHeaders });
  }

  const allowedChannels =
    alert.severity === "critical"
      ? ["dashboard", "telegram", "sms", "voice", "email"]
      : alert.severity === "warning"
        ? ["dashboard", "telegram"]
        : ["dashboard"];

  const results: Array<{ channel: string; status: string }> = [];
  for (const channel of allowedChannels) {
    const status = dryRun ? "test-only" : "queued";
    await admin.from("alert_notifications").insert({
      alert_id: alert.id,
      channel,
      recipient_masked: maskDestination(channel),
      delivery_status: status,
      error_message: dryRun ? "Safe dry-run mode active (requires explicit live approval & secrets)" : null,
    });
    results.push({ channel, status });
  }

  return Response.json({ ok: true, alert_id: alert.id, dry_run: dryRun, results }, { headers: corsHeaders });
});
