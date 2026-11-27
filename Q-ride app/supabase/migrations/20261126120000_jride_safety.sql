-- Trip PIN (PRD §29), trip sharing (PRD §32), per-city emergency details (PRD §31).
alter table public.jr_rides add column if not exists trip_pin text;
alter table public.jr_cities add column if not exists emergency_numbers jsonb not null default '[]'::jsonb;
update public.jr_cities set emergency_numbers = '[{"label":"Emergency (all services)","number":"112"},{"label":"Lagos State Emergency","number":"767"},{"label":"Police","number":"199"}]'::jsonb
where name = 'Lagos' and country_code = 'NG';

create table if not exists public.jr_trip_shares (
  token_hash text primary key,
  ride_id uuid not null references public.jr_rides(id) on delete cascade,
  created_by uuid not null references public.jr_profiles(id),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists jr_trip_shares_ride_idx on public.jr_trip_shares(ride_id);
alter table public.jr_trip_shares enable row level security; -- service role only; public access goes through the API
grant all on public.jr_trip_shares to service_role;
