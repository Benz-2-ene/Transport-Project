-- Runtime support: role grants, full fare breakdown per ride (PRD §21), profile on signup, Lagos seed data.
-- Server (service_role) has full access; signed-in clients read only, still restricted by RLS.
grant usage on schema public to service_role, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.jr_saved_places, public.jr_emergency_contacts to authenticated;

alter table public.jr_rides add column if not exists fare_breakdown jsonb not null default '{}'::jsonb;

create or replace function public.jr_handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into jr_profiles (id, display_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email, new.phone, 'Rider'), new.email, new.phone)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists jr_on_auth_user_created on auth.users;
create trigger jr_on_auth_user_created after insert on auth.users for each row execute function public.jr_handle_new_user();

insert into public.jr_cities (country_code, name, currency, timezone) values ('NG', 'Lagos', 'NGN', 'Africa/Lagos') on conflict do nothing;
insert into public.jr_ride_categories (city_id, code, name, base_fare_minor, minimum_fare_minor, per_km_minor, per_minute_minor)
select c.id, v.code, v.name, v.base, v.minimum, v.km, v.min
from public.jr_cities c,
  (values ('jgo', 'J''Go', 70000, 120000, 19000, 4500),
          ('comfort', 'J''Comfort', 105000, 190000, 27500, 6500),
          ('prime', 'J''Prime', 160000, 280000, 39000, 9000),
          ('xl', 'J''XL', 145000, 250000, 34000, 8000)) as v(code, name, base, minimum, km, min)
where c.name = 'Lagos' and c.country_code = 'NG'
on conflict (city_id, code) do nothing;
