-- One-time, short-lived sign-up codes for /admin/signup (receptionist accounts).
-- Run once in the Supabase SQL editor. Only the server (service-role key)
-- touches this table; anon/authenticated get no access. Codes are stored as
-- SHA-256 hashes, never in plain text.
create table if not exists public.admin_signup_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null,
  created_by text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create unique index if not exists admin_signup_codes_hash_key
  on public.admin_signup_codes (code_hash);

alter table public.admin_signup_codes enable row level security;
revoke all on public.admin_signup_codes from anon, authenticated;

grant select, insert, update, delete on public.admin_signup_codes to service_role;
