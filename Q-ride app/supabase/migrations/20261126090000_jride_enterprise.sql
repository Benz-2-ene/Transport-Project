-- J'Ride enterprise domains: corporate, promotions, referrals, RoutePass, safety, support,
-- risk, notifications, payouts, audit. Builds on 20260918090000_qride_foundation.sql.
-- Tables use the jr_ prefix.

-- ── Roles & statuses ──────────────────────────────────────────────────────────
alter type public.jr_role add value if not exists 'corporate_approver';
alter type public.jr_role add value if not exists 'compliance_officer';
alter type public.jr_role add value if not exists 'marketing_manager';
alter type public.jr_role add value if not exists 'risk_analyst';
alter type public.jr_role add value if not exists 'system_admin';
alter type public.jr_role add value if not exists 'city_manager';
alter type public.jr_ride_status add value if not exists 'pending_approval';
alter type public.jr_ride_status add value if not exists 'negotiating';
alter type public.jr_ride_status add value if not exists 'driver_arriving';
alter type public.jr_ride_status add value if not exists 'no_driver_found';

-- ── Profiles ──────────────────────────────────────────────────────────────────
alter table public.jr_profiles
  add column if not exists email text,
  add column if not exists avatar_path text,
  add column if not exists preferred_language text not null default 'en',
  add column if not exists preferred_currency char(3) not null default 'NGN',
  add column if not exists corporate_id uuid,
  add column if not exists referral_code text unique,
  add column if not exists deactivated_at timestamptz;

create table public.jr_saved_places (id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.jr_profiles(id) on delete cascade, label text not null, address text not null, lat double precision not null, lng double precision not null, created_at timestamptz not null default now());
create table public.jr_emergency_contacts (id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.jr_profiles(id) on delete cascade, name text not null, phone text not null, relationship text, share_trips_automatically boolean not null default false, created_at timestamptz not null default now());
create table public.jr_devices (id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.jr_profiles(id) on delete cascade, device_fingerprint text not null, platform text not null check (platform in ('ios','android','web')), push_token text, last_seen_at timestamptz not null default now(), revoked_at timestamptz, unique(profile_id, device_fingerprint));

-- ── Ride extensions ───────────────────────────────────────────────────────────
alter table public.jr_rides
  add column if not exists corporate_id uuid,
  add column if not exists payment_method text not null default 'card' check (payment_method in ('card','cash','wallet','corporate')),
  add column if not exists promotion_code text,
  add column if not exists discount_minor bigint not null default 0 check (discount_minor >= 0),
  add column if not exists scheduled_for timestamptz,
  add column if not exists routepass_subscription_id uuid,
  add column if not exists cancellation_fee_minor bigint not null default 0;

-- ── Drivers: documents & payouts ──────────────────────────────────────────────
create table public.jr_driver_documents (id uuid primary key default gen_random_uuid(), driver_id uuid not null references public.jr_drivers(profile_id) on delete cascade, kind text not null check (kind in ('licence','identity','vehicle_registration','insurance','road_worthiness','background_check','permit')), storage_path text not null, status text not null default 'pending' check (status in ('pending','approved','rejected','expired')), expires_on date, reviewed_by uuid references public.jr_profiles(id), reviewed_at timestamptz, created_at timestamptz not null default now());
create table public.jr_payout_batches (id uuid primary key default gen_random_uuid(), reference text not null unique, currency char(3) not null, total_minor bigint not null check (total_minor >= 0), status text not null default 'draft' check (status in ('draft','awaiting_approval','approved','processing','settled','failed')), created_by uuid not null references public.jr_profiles(id), approved_by uuid references public.jr_profiles(id), created_at timestamptz not null default now(), check (approved_by is null or approved_by <> created_by));
create table public.jr_payouts (id uuid primary key default gen_random_uuid(), batch_id uuid not null references public.jr_payout_batches(id), driver_id uuid not null references public.jr_drivers(profile_id), amount_minor bigint not null check (amount_minor > 0), provider_reference text unique, status text not null default 'pending' check (status in ('pending','sent','settled','failed','reversed')), idempotency_key text not null unique, created_at timestamptz not null default now());

-- ── Corporate ─────────────────────────────────────────────────────────────────
create table public.jr_corporates (id uuid primary key default gen_random_uuid(), name text not null, billing_email text not null, tax_id text, billing_terms_days integer not null default 15, credit_limit_minor bigint not null default 0, currency char(3) not null default 'NGN', status text not null default 'active' check (status in ('pending','active','suspended','closed')), created_at timestamptz not null default now());
alter table public.jr_profiles add constraint jr_profiles_corporate_fk foreign key (corporate_id) references public.jr_corporates(id);
alter table public.jr_rides add constraint jr_rides_corporate_fk foreign key (corporate_id) references public.jr_corporates(id);
create table public.jr_departments (id uuid primary key default gen_random_uuid(), corporate_id uuid not null references public.jr_corporates(id) on delete cascade, name text not null, monthly_budget_minor bigint not null default 0 check (monthly_budget_minor >= 0), approver_id uuid references public.jr_profiles(id), unique(corporate_id, name));
create table public.jr_corporate_members (corporate_id uuid not null references public.jr_corporates(id) on delete cascade, profile_id uuid not null references public.jr_profiles(id) on delete cascade, department_id uuid references public.jr_departments(id), member_role text not null default 'member' check (member_role in ('member','approver','admin')), status text not null default 'invited' check (status in ('invited','active','removed')), primary key (corporate_id, profile_id));
create table public.jr_corporate_policies (id uuid primary key default gen_random_uuid(), corporate_id uuid not null references public.jr_corporates(id) on delete cascade, department_id uuid references public.jr_departments(id), allowed_categories text[] not null, max_fare_per_ride_minor bigint not null, monthly_budget_per_employee_minor bigint not null, approval_required_above_minor bigint, allowed_hours int4range, allowed_weekdays smallint[], effective_from timestamptz not null default now(), effective_to timestamptz);
create table public.jr_ride_approvals (id uuid primary key default gen_random_uuid(), ride_id uuid not null unique references public.jr_rides(id) on delete cascade, corporate_id uuid not null references public.jr_corporates(id), reasons text[] not null, decision text check (decision in ('approved','rejected','expired')), decided_by uuid references public.jr_profiles(id), decided_at timestamptz, created_at timestamptz not null default now());
create table public.jr_corporate_invoices (id uuid primary key default gen_random_uuid(), corporate_id uuid not null references public.jr_corporates(id), number text not null unique, period_start date not null, period_end date not null, subtotal_minor bigint not null, tax_minor bigint not null default 0, total_minor bigint not null, status text not null default 'draft' check (status in ('draft','issued','paid','overdue','void')), due_on date not null, pdf_path text, created_at timestamptz not null default now());

-- ── Promotions, referrals, loyalty ────────────────────────────────────────────
create table public.jr_promotions (id uuid primary key default gen_random_uuid(), code text not null unique, kind text not null check (kind in ('percent','fixed')), value bigint not null check (value > 0), max_discount_minor bigint not null, min_fare_minor bigint not null default 0, categories text[], city_id uuid references public.jr_cities(id), max_redemptions integer, per_user_limit integer not null default 1, valid_from timestamptz not null, valid_to timestamptz not null, active boolean not null default true, created_by uuid references public.jr_profiles(id), created_at timestamptz not null default now(), check (valid_to > valid_from));
create table public.jr_promotion_redemptions (id uuid primary key default gen_random_uuid(), promotion_id uuid not null references public.jr_promotions(id), profile_id uuid not null references public.jr_profiles(id), ride_id uuid not null unique references public.jr_rides(id), discount_minor bigint not null, created_at timestamptz not null default now());
create table public.jr_referrals (id uuid primary key default gen_random_uuid(), referrer_id uuid not null references public.jr_profiles(id), referred_id uuid not null unique references public.jr_profiles(id), status text not null default 'pending' check (status in ('pending','qualified','rewarded','rejected')), reward_minor bigint not null default 0, qualified_ride_id uuid references public.jr_rides(id), created_at timestamptz not null default now(), check (referrer_id <> referred_id));

-- ── RoutePass ─────────────────────────────────────────────────────────────────
create table public.jr_routepass_plans (code text primary key, trips integer not null check (trips > 0), discount_rate numeric(4,3) not null check (discount_rate between 0 and 0.5), validity_days integer not null, active boolean not null default true);
create table public.jr_routepass_subscriptions (id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.jr_profiles(id), plan_code text not null references public.jr_routepass_plans(code), category_code text not null, pickup jsonb not null, destination jsonb not null, per_trip_minor bigint not null, trips_total integer not null, trips_used integer not null default 0 check (trips_used <= trips_total), starts_at timestamptz not null, expires_at timestamptz not null, status text not null default 'active' check (status in ('active','exhausted','expired','cancelled')), payment_attempt_id uuid references public.jr_payment_attempts(id), created_at timestamptz not null default now());
alter table public.jr_rides add constraint jr_rides_routepass_fk foreign key (routepass_subscription_id) references public.jr_routepass_subscriptions(id);
insert into public.jr_routepass_plans (code, trips, discount_rate, validity_days) values ('commuter_10', 10, 0.10, 30), ('commuter_20', 20, 0.15, 30), ('commuter_40', 40, 0.20, 45) on conflict do nothing;

-- ── Safety, support, risk, notifications ─────────────────────────────────────
create table public.jr_safety_incidents (id uuid primary key default gen_random_uuid(), ride_id uuid references public.jr_rides(id), reporter_id uuid not null references public.jr_profiles(id), kind text not null check (kind in ('sos','accident','harassment','route_deviation','unsafe_driving','other')), location jsonb, status text not null default 'open' check (status in ('open','acknowledged','escalated','resolved')), assigned_to uuid references public.jr_profiles(id), created_at timestamptz not null default now(), resolved_at timestamptz);
create table public.jr_support_tickets (id uuid primary key default gen_random_uuid(), number bigint generated always as identity unique, requester_id uuid not null references public.jr_profiles(id), ride_id uuid references public.jr_rides(id), category text not null, subject text not null, priority text not null default 'normal' check (priority in ('low','normal','high','urgent')), status text not null default 'open' check (status in ('open','pending','resolved','closed')), assigned_to uuid references public.jr_profiles(id), sla_due_at timestamptz, created_at timestamptz not null default now());
create table public.jr_support_messages (id bigint generated always as identity primary key, ticket_id uuid not null references public.jr_support_tickets(id) on delete cascade, author_id uuid not null references public.jr_profiles(id), body text not null, internal boolean not null default false, created_at timestamptz not null default now());
create table public.jr_risk_assessments (id uuid primary key default gen_random_uuid(), subject_type text not null check (subject_type in ('profile','ride','payment','promotion')), subject_id text not null, score smallint not null check (score between 0 and 100), action text not null check (action in ('allow','review','block')), reasons text[] not null, reviewed_by uuid references public.jr_profiles(id), created_at timestamptz not null default now());
create table public.jr_notifications (id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.jr_profiles(id) on delete cascade, channel text not null check (channel in ('push','sms','email','in_app')), template text not null, payload jsonb not null default '{}'::jsonb, status text not null default 'queued' check (status in ('queued','sent','delivered','failed')), read_at timestamptz, created_at timestamptz not null default now());

-- ── Platform plumbing ─────────────────────────────────────────────────────────
create table public.jr_idempotency_keys (scope text not null, key text not null, response jsonb, created_at timestamptz not null default now(), primary key (scope, key));
create table public.jr_webhook_events (id uuid primary key default gen_random_uuid(), provider text not null, provider_event_id text not null, signature_valid boolean not null, payload jsonb not null, processed_at timestamptz, created_at timestamptz not null default now(), unique(provider, provider_event_id));
create table public.jr_audit_log (id bigint generated always as identity primary key, actor_id uuid references public.jr_profiles(id), actor_role text, action text not null, target_type text not null, target_id text, before jsonb, after jsonb, ip inet, user_agent text, created_at timestamptz not null default now());

create index jr_rides_corporate_idx on public.jr_rides(corporate_id, created_at desc) where corporate_id is not null;
create index jr_rides_scheduled_idx on public.jr_rides(scheduled_for) where scheduled_for is not null;
create index jr_tickets_queue_idx on public.jr_support_tickets(status, priority, created_at);
create index jr_notifications_inbox_idx on public.jr_notifications(profile_id, created_at desc);
create index jr_audit_target_idx on public.jr_audit_log(target_type, target_id, created_at desc);
create index jr_driver_docs_expiry_idx on public.jr_driver_documents(expires_on) where status = 'approved';

-- ── Append-only protection ────────────────────────────────────────────────────
create trigger jr_audit_immutable before update or delete on public.jr_audit_log for each row execute function public.jr_reject_ledger_mutation();
create trigger jr_ride_events_immutable before update or delete on public.jr_ride_events for each row execute function public.jr_reject_ledger_mutation();

-- ── Row level security ────────────────────────────────────────────────────────
create or replace function public.jr_is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from jr_profiles where id = auth.uid() and role::text in ('super_admin','operations_admin','finance_admin','support_agent','compliance_officer','marketing_manager','risk_analyst','system_admin','city_manager'))
$$;
create function public.jr_corporate_role(cid uuid) returns text language sql stable security definer set search_path = public as $$
  select member_role from jr_corporate_members where corporate_id = cid and profile_id = auth.uid() and status = 'active'
$$;

alter table public.jr_saved_places enable row level security;
alter table public.jr_emergency_contacts enable row level security;
alter table public.jr_devices enable row level security;
alter table public.jr_driver_documents enable row level security;
alter table public.jr_payout_batches enable row level security;
alter table public.jr_payouts enable row level security;
alter table public.jr_corporates enable row level security;
alter table public.jr_departments enable row level security;
alter table public.jr_corporate_members enable row level security;
alter table public.jr_corporate_policies enable row level security;
alter table public.jr_ride_approvals enable row level security;
alter table public.jr_corporate_invoices enable row level security;
alter table public.jr_promotions enable row level security;
alter table public.jr_promotion_redemptions enable row level security;
alter table public.jr_referrals enable row level security;
alter table public.jr_routepass_plans enable row level security;
alter table public.jr_routepass_subscriptions enable row level security;
alter table public.jr_safety_incidents enable row level security;
alter table public.jr_support_tickets enable row level security;
alter table public.jr_support_messages enable row level security;
alter table public.jr_risk_assessments enable row level security;
alter table public.jr_notifications enable row level security;
alter table public.jr_idempotency_keys enable row level security;
alter table public.jr_webhook_events enable row level security;
alter table public.jr_audit_log enable row level security;
alter table public.jr_payment_attempts enable row level security;
alter table public.jr_negotiation_offers enable row level security;
alter table public.jr_configuration_versions enable row level security;

-- Owner-managed personal data
create policy "saved places owner" on public.jr_saved_places for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "emergency contacts owner" on public.jr_emergency_contacts for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "devices owner" on public.jr_devices for select to authenticated using (profile_id = auth.uid());
create policy "notifications owner" on public.jr_notifications for select to authenticated using (profile_id = auth.uid());

-- Read-only to participants/owners; writes go through trusted RPCs and workers
create policy "driver docs owner or staff" on public.jr_driver_documents for select to authenticated using (driver_id = auth.uid() or jr_is_staff());
create policy "payouts owner or staff" on public.jr_payouts for select to authenticated using (driver_id = auth.uid() or jr_is_staff());
create policy "payout batches staff" on public.jr_payout_batches for select to authenticated using (jr_is_staff());
create policy "corporates members or staff" on public.jr_corporates for select to authenticated using (jr_corporate_role(id) is not null or jr_is_staff());
create policy "departments members or staff" on public.jr_departments for select to authenticated using (jr_corporate_role(corporate_id) is not null or jr_is_staff());
create policy "corporate members self, admins or staff" on public.jr_corporate_members for select to authenticated using (profile_id = auth.uid() or jr_corporate_role(corporate_id) in ('admin','approver') or jr_is_staff());
create policy "policies members or staff" on public.jr_corporate_policies for select to authenticated using (jr_corporate_role(corporate_id) is not null or jr_is_staff());
create policy "approvals approvers or staff" on public.jr_ride_approvals for select to authenticated using (jr_corporate_role(corporate_id) in ('admin','approver') or jr_is_staff());
create policy "invoices corporate admins or staff" on public.jr_corporate_invoices for select to authenticated using (jr_corporate_role(corporate_id) = 'admin' or jr_is_staff());
create policy "redemptions owner or staff" on public.jr_promotion_redemptions for select to authenticated using (profile_id = auth.uid() or jr_is_staff());
create policy "referrals party or staff" on public.jr_referrals for select to authenticated using (referrer_id = auth.uid() or referred_id = auth.uid() or jr_is_staff());
create policy "routepass plans readable" on public.jr_routepass_plans for select to authenticated using (active);
create policy "routepass owner or staff" on public.jr_routepass_subscriptions for select to authenticated using (profile_id = auth.uid() or jr_is_staff());
create policy "incidents reporter or staff" on public.jr_safety_incidents for select to authenticated using (reporter_id = auth.uid() or jr_is_staff());
create policy "tickets requester or staff" on public.jr_support_tickets for select to authenticated using (requester_id = auth.uid() or jr_is_staff());
create policy "ticket messages visible" on public.jr_support_messages for select to authenticated using (jr_is_staff() or (not internal and exists (select 1 from jr_support_tickets t where t.id = ticket_id and t.requester_id = auth.uid())));
create policy "payment attempts participant or staff" on public.jr_payment_attempts for select to authenticated using (jr_is_staff() or exists (select 1 from jr_rides r where r.id = ride_id and r.customer_id = auth.uid()));
create policy "offers participant or staff" on public.jr_negotiation_offers for select to authenticated using (jr_is_staff() or exists (select 1 from jr_rides r where r.id = ride_id and (r.customer_id = auth.uid() or r.driver_id = auth.uid())));
create policy "risk staff" on public.jr_risk_assessments for select to authenticated using (jr_is_staff());
create policy "audit staff" on public.jr_audit_log for select to authenticated using (jr_is_staff());
create policy "config staff" on public.jr_configuration_versions for select to authenticated using (jr_is_staff());
-- jr_promotions, jr_idempotency_keys, jr_webhook_events: no client policies (service role only).
-- Promo codes are validated by the API so the catalogue can't be enumerated.

-- Four-eyes rule for configuration changes
alter table public.jr_configuration_versions add constraint jr_config_four_eyes check (approved_by is null or approved_by <> created_by);
