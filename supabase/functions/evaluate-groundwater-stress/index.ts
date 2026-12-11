import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: "Server config incomplete" }, { status: 500, headers: corsHeaders });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const body = await req.json().catch(() => ({}));
  const siteId = typeof body.site_id === "string" ? body.site_id : null;
  if (!siteId) {
    return Response.json({ error: "Missing site_id" }, { status: 400, headers: corsHeaders });
  }

  const [{ data: site }, { data: reading }] = await Promise.all([
    admin.from("monitoring_sites").select("*").eq("id", siteId).maybeSingle(),
    admin
      .from("sensor_readings")
      .select("*")
      .eq("site_id", siteId)
      .order("device_ts", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!site) return Response.json({ error: "Site not found" }, { status: 404, headers: corsHeaders });
  if (!reading) {
    return Response.json({
      classification: "normal",
      score: 0,
      reason: "No sensor readings recorded yet for this site.",
      disclaimer: "Operational warning indicator only — not scientific proof of aquifer depletion.",
    }, { headers: corsHeaders });
  }

  const waterLevel = reading.water_level_m !== null ? Number(reading.water_level_m) : null;
  const flowRate = reading.flow_rate_lpm !== null ? Number(reading.flow_rate_lpm) : 0;
  const extraction = Number(reading.cumulative_extraction_litres ?? 0);

  let score = 15;
  const reasons: string[] = [];
  if (waterLevel !== null && waterLevel <= Number(site.critical_level_m)) {
    score += 45;
    reasons.push(`Water level ${waterLevel}m <= critical ${site.critical_level_m}m`);
  } else if (waterLevel !== null && waterLevel <= Number(site.warning_level_m)) {
    score += 25;
    reasons.push(`Water level ${waterLevel}m <= warning ${site.warning_level_m}m`);
  }
  if (extraction >= Number(site.daily_limit_litres)) {
    score += 30;
    reasons.push(`Daily extraction ${extraction}L >= limit ${site.daily_limit_litres}L`);
  } else if (extraction >= Number(site.daily_limit_litres) * 0.75) {
    score += 18;
    reasons.push(`Daily extraction above 75% of limit`);
  }
  if (flowRate > 55) {
    score += 15;
    reasons.push(`High flow rate ${flowRate} L/min`);
  }
  if (reading.dry_run_detected) {
    score += 35;
    reasons.push("Pump dry-run interlock triggered");
  }

  score = Math.min(100, score);
  const classification = score >= 70 ? "critical" : score >= 40 ? "warning" : "normal";

  return Response.json({
    site_id: siteId,
    classification,
    score,
    reasons: reasons.length ? reasons : ["All monitored operational indicators within thresholds."],
    disclaimer: "Operational warning indicator only — single-borewell telemetry does not prove regional aquifer depletion.",
    evaluated_at: new Date().toISOString(),
  }, { headers: corsHeaders });
});
