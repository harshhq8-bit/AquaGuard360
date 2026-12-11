import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders });

  const body = await req.json().catch(() => ({}));
  const dryRun = body.dry_run !== false || Deno.env.get("LIVE_NOTIFICATIONS_ENABLED") !== "true";
  const sid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const token = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_PHONE_NUMBER");
  const to = typeof body.to === "string" ? body.to.trim() : "";

  const spokenText = `Alert from AQUAGUARD 360. Monitoring station ${body.site ?? "unknown"}. Condition: ${body.condition ?? "critical threshold triggered"}. Measured value ${body.measured_value ?? "unavailable"}. Please inspect the pump and groundwater status immediately.`;
  const twiml = `<Response><Say voice="alice">${spokenText}</Say></Response>`;

  if (dryRun || !sid || !token || !from || !to) {
    return Response.json({
      ok: true,
      dry_run: true,
      configured: Boolean(sid && token && from),
      reason: dryRun
        ? "Safe dry-run test mode active — automated voice calls require explicit approval."
        : "Missing Twilio secrets or recipient number.",
      twiml_preview: twiml,
    }, { headers: corsHeaders });
  }

  const form = new URLSearchParams({ To: to, From: from, Twiml: twiml });
  const auth = btoa(`${sid}:${token}`);
  const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  const payload = await resp.json().catch(() => ({}));
  return Response.json({ ok: resp.ok, status: resp.status, sid: payload.sid ?? null }, { status: resp.ok ? 200 : 502, headers: corsHeaders });
});
