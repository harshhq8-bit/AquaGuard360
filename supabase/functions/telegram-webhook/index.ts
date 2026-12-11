import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const secretHeader = req.headers.get("x-telegram-bot-api-secret-token");
  const expectedSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
  if (!expectedSecret || secretHeader !== expectedSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!botToken || !supabaseUrl || !serviceRoleKey) {
    return new Response("Missing secrets", { status: 500 });
  }

  const update = await req.json().catch(() => null);
  const text = update?.message?.text?.trim() ?? "";
  const chatId = update?.message?.chat?.id;
  if (!chatId || !text) {
    return Response.json({ ok: true });
  }

  let reply = "AQUAGUARD 360 Bot Commands:\n/status - Latest station readings\n/help - Command reference";
  if (text.startsWith("/status")) {
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: latest } = await admin
      .from("sensor_readings")
      .select("source_mode, water_level_m, flow_rate_lpm, cumulative_extraction_litres, pump_running, device_ts")
      .order("device_ts", { ascending: false })
      .limit(1)
      .maybeSingle();

    reply = latest
      ? `AQUAGUARD 360 Status (${latest.source_mode.toUpperCase()}):\nWater Level: ${latest.water_level_m ?? "N/A"} m\nFlow Rate: ${latest.flow_rate_lpm ?? "N/A"} L/min\nExtraction: ${latest.cumulative_extraction_litres} L\nPump: ${latest.pump_running ? "ON" : "OFF"}\nTimestamp: ${latest.device_ts}`
      : "AQUAGUARD 360 Status: No live telemetry recorded yet.";
  }

  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: reply }),
  });

  return Response.json({ ok: true });
});
