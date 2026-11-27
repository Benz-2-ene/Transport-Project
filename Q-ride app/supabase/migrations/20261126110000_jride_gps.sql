-- Live GPS (PRD §28) and real-time ride updates (PRD §52).
create table if not exists public.jr_driver_locations (
  driver_id uuid primary key references public.jr_profiles(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  heading real, speed_mps real, accuracy_m real,
  online boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.jr_ride_locations (
  id bigint generated always as identity primary key,
  ride_id uuid not null references public.jr_rides(id) on delete cascade,
  lat double precision not null, lng double precision not null,
  recorded_at timestamptz not null default now()
);
create index if not exists jr_ride_locations_ride_idx on public.jr_ride_locations(ride_id, recorded_at);

alter table public.jr_driver_locations enable row level security;
alter table public.jr_ride_locations enable row level security;
-- A rider sees their driver's live position only while the driver is serving their active ride.
create policy "driver location self, active rider or staff" on public.jr_driver_locations for select to authenticated using (
  driver_id = auth.uid() or jr_is_staff() or exists (
    select 1 from jr_rides r where r.driver_id = jr_driver_locations.driver_id and r.customer_id = auth.uid()
      and r.status::text in ('assigned','driver_arriving','driver_arrived','in_progress','driver_accepted','driver_en_route','trip_started')));
create policy "ride locations participant or staff" on public.jr_ride_locations for select to authenticated using (
  jr_is_staff() or exists (select 1 from jr_rides r where r.id = ride_id and (r.customer_id = auth.uid() or r.driver_id = auth.uid())));

grant all on public.jr_driver_locations, public.jr_ride_locations to service_role;
grant select on public.jr_driver_locations, public.jr_ride_locations to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.jr_rides, public.jr_driver_locations;
exception when duplicate_object then null; end $$;
