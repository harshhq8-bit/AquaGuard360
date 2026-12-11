# AQUAGUARD 360 — Deployment & Live Notification Setup Guide
**Developed by SilverEagles**

## 1. Public Deployment Preparation (Vercel — Pending Explicit Approval)

- `vercel.json` is configured with `framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, SPA rewrites to `/index.html` for all 13 routes, and baseline security headers.
- Before deploying publicly (only after your explicit approval):
  1. Sign in / link the project via `vercel` CLI (`vercel login` && `vercel link`) or Vercel Dashboard Git integration.
  2. Set ONLY public frontend variables in Vercel Project Environment Variables:
     - `VITE_SUPABASE_URL=https://vmufggmhiiaerszquzmr.supabase.co`
     - `VITE_SUPABASE_ANON_KEY=<publishable_key>`
     - `VITE_APP_DEFAULT_MODE=demo`
  3. **NEVER** add `SUPABASE_SERVICE_ROLE_KEY`, Twilio, Telegram, or Email keys to Vercel frontend environment variables.

## 2. Notification Edge Function Secrets (Supabase `vmufggmhiiaerszquzmr`)

Live notifications remain **disabled** (`ENABLE_LIVE_NOTIFICATIONS=false`) until explicit approval. Configure these secrets in **Supabase Dashboard -> Edge Functions -> Secrets** (or `supabase secrets set`):

1. `TWILIO_ACCOUNT_SID`
2. `TWILIO_AUTH_TOKEN` *(must be rotated; never reuse any previously exposed token)*
3. `TWILIO_PHONE_NUMBER`
4. `TELEGRAM_BOT_TOKEN`
5. `TELEGRAM_CHAT_ID`
6. `TELEGRAM_WEBHOOK_SECRET`
7. `EMAIL_API_KEY`
8. `EMAIL_FROM_ADDRESS`
9. `ENABLE_LIVE_NOTIFICATIONS=false` *(keep `false` until ready for an approved single-recipient test)*

Configure recipients in `public.notification_preferences` (authenticated admin) with `is_enabled=true` when ready.

## 3. `MOKXI_DEVICE_TOKEN` Provisioning (For `bridge/mokxi_serial_bridge.mjs`)

1. Generate a strong random token locally (e.g. `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
2. Compute its SHA-256 hex digest and store ONLY the hash in `public.device_credentials` (`device_id` for `MOKXI-ESP32-SIM-01`, `token_sha256`).
3. Set `MOKXI_DEVICE_TOKEN=<raw_token>` locally in your terminal session when running `node bridge/mokxi_serial_bridge.mjs`.
