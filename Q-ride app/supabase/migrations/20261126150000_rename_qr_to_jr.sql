-- Rename every qr_* database object to jr_* (Q-Ride → J'Ride). Renames keep OIDs, so data,
-- RLS policies, triggers and realtime publication membership are preserved. On a fresh database
-- (where earlier migrations already use jr_*) this is a no-op apart from re-creating function bodies.
do $$
declare r record;
begin
  for r in select c.conrelid::regclass as tbl, c.conname from pg_constraint c join pg_namespace n on n.oid = c.connamespace
           where n.nspname = 'public' and c.conname like 'qr\_%' loop
    execute format('alter table %s rename constraint %I to %I', r.tbl, r.conname, 'jr_' || substr(r.conname, 4));
  end loop;
  for r in select indexname from pg_indexes where schemaname = 'public' and indexname like 'qr\_%' loop
    execute format('alter index public.%I rename to %I', r.indexname, 'jr_' || substr(r.indexname, 4));
  end loop;
  for r in select tablename from pg_tables where schemaname = 'public' and tablename like 'qr\_%' loop
    execute format('alter table public.%I rename to %I', r.tablename, 'jr_' || substr(r.tablename, 4));
  end loop;
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'S' and c.relname like 'qr\_%' loop
    execute format('alter sequence public.%I rename to %I', r.relname, 'jr_' || substr(r.relname, 4));
  end loop;
  for r in select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typtype = 'e' and t.typname like 'qr\_%' loop
    execute format('alter type public.%I rename to %I', r.typname, 'jr_' || substr(r.typname, 4));
  end loop;
  for r in select t.tgname, t.tgrelid::regclass as tbl from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
           where not t.tgisinternal and n.nspname = 'public' and t.tgname like 'qr\_%' loop
    execute format('alter trigger %I on %s rename to %I', r.tgname, r.tbl, 'jr_' || substr(r.tgname, 4));
  end loop;
  for r in select p.oid::regprocedure as fn, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'qr\_%' loop
    execute format('alter function %s rename to %I', r.fn, 'jr_' || substr(r.proname, 4));
  end loop;
end $$;

-- Function bodies reference tables by name, so re-create them against the jr_* names (same OIDs, policies keep working).
create or replace function public.jr_is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from jr_profiles where id = auth.uid() and role::text in ('super_admin','operations_admin','finance_admin','support_agent','compliance_officer','marketing_manager','risk_analyst','system_admin','city_manager'))
$$;
create or replace function public.jr_corporate_role(cid uuid) returns text language sql stable security definer set search_path = public as $$
  select member_role from jr_corporate_members where corporate_id = cid and profile_id = auth.uid() and status = 'active'
$$;
create or replace function public.jr_reject_ledger_mutation() returns trigger language plpgsql as $$ begin raise exception 'Ledger entries are immutable'; end $$;
create or replace function public.jr_handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into jr_profiles (id, display_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email, new.phone, 'Rider'), new.email, new.phone)
  on conflict (id) do nothing;
  return new;
end $$;
create or replace function public.jr_token_balance(p_customer uuid) returns bigint language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::bigint from jr_token_ledger where customer_id = p_customer
$$;
create or replace function public.jr_wallet_for(p_owner uuid, p_type jr_wallet_owner, p_currency char(3)) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from jr_wallets where owner_id = p_owner and owner_type = p_type and currency = p_currency;
  if v is null then
    insert into jr_wallets (owner_id, owner_type, currency) values (p_owner, p_type, p_currency)
    on conflict (owner_id, owner_type, currency) do update set currency = excluded.currency returning id into v;
  end if;
  return v;
end $$;
create or replace function public.jr_post_ledger(p_group text, p_entries jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare e jsonb; total bigint := 0; w record; amt bigint;
begin
  if exists (select 1 from jr_ledger_entries where idempotency_key like p_group || ':%') then return false; end if;
  select coalesce(sum((x->>'amount')::bigint), 0) into total from jsonb_array_elements(p_entries) x;
  if total <> 0 then raise exception 'Unbalanced ledger posting (%)', total; end if;
  for e in select * from jsonb_array_elements(p_entries) loop
    amt := (e->>'amount')::bigint;
    select * into w from jr_wallets where id = (e->>'wallet_id')::uuid for update;
    if w.id is null then raise exception 'Unknown wallet %', e->>'wallet_id'; end if;
    if w.owner_type <> 'platform' and amt < 0 and w.available_minor + amt < 0 and not coalesce((e->>'allow_negative')::boolean, false) then
      raise exception 'Insufficient balance' using errcode = 'P0001';
    end if;
    update jr_wallets set available_minor = available_minor + amt where id = w.id;
    insert into jr_ledger_entries (wallet_id, ride_id, kind, amount_minor, currency, idempotency_key, metadata, balance_after_minor)
    values (w.id, nullif(e->>'ride_id', '')::uuid, (e->>'kind')::jr_ledger_kind, amt, w.currency, p_group || ':' || (e->>'key'), coalesce(e->'metadata', '{}'::jsonb), w.available_minor + amt);
  end loop;
  return true;
end $$;

-- auth.users is owned by Supabase, so its sign-up trigger is re-created rather than renamed.
drop trigger if exists qr_on_auth_user_created on auth.users;
drop trigger if exists jr_on_auth_user_created on auth.users;
create trigger jr_on_auth_user_created after insert on auth.users for each row execute function public.jr_handle_new_user();

revoke all on function public.jr_post_ledger(text, jsonb) from public, anon, authenticated;
revoke all on function public.jr_wallet_for(uuid, jr_wallet_owner, char) from public, anon, authenticated;
revoke all on function public.jr_token_balance(uuid) from public, anon, authenticated;
grant execute on function public.jr_post_ledger(text, jsonb), public.jr_wallet_for(uuid, jr_wallet_owner, char), public.jr_token_balance(uuid) to service_role;
