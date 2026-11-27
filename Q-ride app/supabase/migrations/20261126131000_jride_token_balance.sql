-- J-Token balance from the immutable token ledger (PRD §42).
create or replace function public.jr_token_balance(p_customer uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::bigint from jr_token_ledger where customer_id = p_customer
$$;
revoke all on function public.jr_token_balance(uuid) from public, anon;
revoke all on function public.jr_token_balance(uuid) from authenticated;
grant execute on function public.jr_token_balance(uuid) to service_role;
