# AQUAGUARD 360

**Intelligent Industrial Groundwater Extraction & Stress Monitoring System**  
*Intelligent • Real-Time • Predictive • Sustainable*  
Developed by **SilverEagles**

## Current Status

- **Phase 1 (Project Inspection & Dashboard Foundation):** Implemented with responsive industrial control-room UI, 12 routed views, Recharts visualizations, interactive alert registry, CSV/print reporting, and clearly labeled **DEMO DATA**.
- **Phase 2 (Supabase Backend Integration):** Pending Supabase MCP sign-in and publishable key configuration (`vmufggmhiiaerszquzmr`, `ap-south-1`).
- **Phase 3 (Mokxi & ESP32 Integration):** Pending inspection of the existing Mokxi circuit/firmware (`app.mokxi.com`) via Chrome remote debugging or exported circuit JSON.

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` for local configuration (never commit `.env` or put `SUPABASE_SERVICE_ROLE_KEY`, Twilio Auth Token, or Telegram Bot Token in `VITE_*` variables):
   ```bash
   cp .env.example .env
   ```
3. Run linting, typechecking/build, and local dev server:
   ```bash
   npm run lint
   npm run build
   npm run dev
   ```

## Security & Operational Safety Notes

- Critical pump safety interlocks and dry-run shutdown logic must remain local on the ESP32 controller and must never rely solely on cloud connectivity.
- Any previously shared Twilio Auth Token must be rotated before live Phase 5 notification testing.
- `VITE_*` variables are shipped to the browser; keep all provider secrets in Supabase Edge Function secrets.
