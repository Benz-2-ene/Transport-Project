-- API & Integration Centre (PRD §62–63). Credentials are AES-256-GCM encrypted by the app; only masked values are ever returned.
create table if not exists public.jr_api_integrations (
  provider text primary key check (provider in ('paystack','google_maps','sms','whatsapp','email')),
  kind text not null check (kind in ('payments','maps','sms','whatsapp','email')),
  enabled boolean not null default false,
  secrets text,
  masked jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'unknown' check (status in ('unknown','operational','degraded','down')),
  last_success_at timestamptz, last_error text, last_error_at timestamptz,
  updated_by uuid references public.jr_profiles(id), updated_at timestamptz not null default now()
);
create table if not exists public.jr_integration_logs (
  id bigint generated always as identity primary key,
  provider text not null references public.jr_api_integrations(provider) on delete cascade,
  ok boolean not null, message text not null, actor_id uuid references public.jr_profiles(id),
  created_at timestamptz not null default now()
);
alter table public.jr_api_integrations enable row level security; -- service role only
alter table public.jr_integration_logs enable row level security;
grant all on public.jr_api_integrations, public.jr_integration_logs to service_role;
grant all on all sequences in schema public to service_role;
create index if not exists jr_config_lookup_idx on public.jr_configuration_versions(key, effective_from desc);
