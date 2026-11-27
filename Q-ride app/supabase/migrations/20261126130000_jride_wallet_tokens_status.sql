-- Wallets & withdrawals (PRD §38–41), J-Token milestones (PRD §42), ride lifecycle states (PRD §18).

-- ── Ride lifecycle states (§18) ───────────────────────────────────────────────
alter type public.jr_ride_status add value if not exists 'searching_for_driver';
alter type public.jr_ride_status add value if not exists 'driver_assigned';
alter type public.jr_ride_status add value if not exists 'driver_accepted';
alter type public.jr_ride_status add value if not exists 'driver_en_route';
alter type public.jr_ride_status add value if not exists 'trip_started';
alter type public.jr_ride_status add value if not exists 'trip_completed';
alter type public.jr_ride_status add value if not exists 'payment_processing';
alter type public.jr_ride_status add value if not exists 'payment_completed';
alter type public.jr_ride_status add value if not exists 'settled';
alter type public.jr_ride_status add value if not exists 'expired';
alter type public.jr_ride_status add value if not exists 'disputed';
alter type public.jr_ride_status add value if not exists 'suspended';
alter type public.jr_ride_status add value if not exists 'customer_cancelled';
alter type public.jr_ride_status add value if not exists 'driver_cancelled';

-- ── Wallet accounts ───────────────────────────────────────────────────────────
alter type public.jr_wallet_owner add value if not exists 'customer';
alter type public.jr_ledger_kind add value if not exists 'withdrawal_fee';
alter type public.jr_ledger_kind add value if not exists 'withdrawal_reversal';
alter type public.jr_ledger_kind add value if not exists 'wallet_payment';
alter type public.jr_ledger_kind add value if not exists 'wallet_topup';

alter table public.jr_wallets alter column owner_id drop not null;
alter table public.jr_wallets add column if not exists label text;
alter table public.jr_wallets add constraint jr_wallets_owner_check check ((owner_type = 'platform') = (owner_id is null));
create unique index if not exists jr_wallets_platform_label_idx on public.jr_wallets(label, currency) where owner_id is null;
alter table public.jr_ledger_entries add column if not exists balance_after_minor bigint;

-- Platform accounts keep accounting concepts separate (PRD §70).
insert into public.jr_wallets (owner_id, owner_type, currency, label)
select null, 'platform', 'NGN', l from unnest(array['revenue','customer_payments','promo_expense','rewards_expense','corporate_receivable','payout_clearing','payouts_settled']) l
on conflict do nothing;

/** Atomic, idempotent, balanced ledger posting. Wallet rows are locked; the cached balance is updated in the same transaction. */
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
revoke all on function public.jr_post_ledger(text, jsonb) from public, anon, authenticated;
grant execute on function public.jr_post_ledger(text, jsonb) to service_role;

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
revoke all on function public.jr_wallet_for(uuid, jr_wallet_owner, char) from public, anon, authenticated;
grant execute on function public.jr_wallet_for(uuid, jr_wallet_owner, char) to service_role;

-- ── Payments: wallet top-ups share the payment attempt table ─────────────────
alter table public.jr_payment_attempts alter column ride_id drop not null;
alter table public.jr_payment_attempts add column if not exists purpose text not null default 'ride' check (purpose in ('ride','wallet_topup'));
alter table public.jr_payment_attempts add column if not exists profile_id uuid references public.jr_profiles(id);

-- ── Driver bank accounts & withdrawals (§40) ─────────────────────────────────
create table if not exists public.jr_bank_accounts (
  driver_id uuid primary key references public.jr_profiles(id) on delete cascade,
  bank_code text not null, account_last4 text not null, account_name text not null,
  recipient_code text, verified_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.jr_withdrawals (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.jr_profiles(id),
  amount_minor bigint not null check (amount_minor > 0),
  fee_minor bigint not null default 0 check (fee_minor >= 0),
  currency char(3) not null default 'NGN',
  status text not null default 'pending' check (status in ('pending','approved','rejected','processing','completed','failed')),
  idempotency_key text not null unique,
  provider_reference text unique, failure_reason text,
  decided_by uuid references public.jr_profiles(id), decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (decided_by is null or decided_by <> driver_id)
);
create index if not exists jr_withdrawals_status_idx on public.jr_withdrawals(status, created_at);
alter table public.jr_bank_accounts enable row level security;
alter table public.jr_withdrawals enable row level security;
create policy "bank account owner or staff" on public.jr_bank_accounts for select to authenticated using (driver_id = auth.uid() or jr_is_staff());
create policy "withdrawals owner or staff" on public.jr_withdrawals for select to authenticated using (driver_id = auth.uid() or jr_is_staff());
grant all on public.jr_bank_accounts, public.jr_withdrawals to service_role;
grant select on public.jr_bank_accounts, public.jr_withdrawals to authenticated;
