-- ==============================================================================
-- AQUAGUARD 360 — Service-Role-Only Device Credentials Table
-- ==============================================================================

create table if not exists public.device_credentials (
  device_id uuid primary key references public.devices(id) on delete cascade,
  token_sha256 text not null,
  rotated_at timestamptz not null default now()
);

alter table public.device_credentials enable row level security;
revoke all on table public.device_credentials from public, anon, authenticated;
grant select, insert, update, delete on table public.device_credentials to service_role;

drop table if exists private.device_credentials;
