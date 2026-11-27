import { resolveActor } from '../../../../lib/server/actor';
import { getConfig } from '../../../../lib/server/config';
import { appUrl, requireDb } from '../../../../lib/server/db';
import { apiError, ok, readJson, requireIdempotencyKey } from '../../../../lib/server/http';
import { getPaymentProvider } from '../../../../lib/server/payments';
import { startWalletTopup } from '../../../../lib/server/payments/service';
import { tokenBalance } from '../../../../lib/server/ride-completion';
import { tokensToNextMilestone } from '../../../../lib/domain/rewards';

export const dynamic = 'force-dynamic';

/** GET /api/v1/wallets — the caller's wallets, recent ledger entries, J-Tokens and withdrawals (PRD §38, §41). */
export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  const sb = requireDb();
  const { data: wallets } = await sb.from('jr_wallets').select('id, owner_type, currency, available_minor, pending_minor').eq('owner_id', actor.userId);
  const ids = (wallets ?? []).map(w => w.id);
  const { data: entries } = ids.length
    ? await sb.from('jr_ledger_entries').select('id, wallet_id, ride_id, kind, amount_minor, currency, balance_after_minor, created_at').in('wallet_id', ids).order('created_at', { ascending: false }).limit(50)
    : { data: [] };
  const summary: Record<string, number> = {};
  for (const e of entries ?? []) summary[e.kind] = (summary[e.kind] ?? 0) + Number(e.amount_minor);
  const [{ data: withdrawals }, { data: bank }, tokens, rules] = await Promise.all([
    sb.from('jr_withdrawals').select('id, amount_minor, fee_minor, status, failure_reason, created_at').eq('driver_id', actor.userId).order('created_at', { ascending: false }).limit(20),
    sb.from('jr_bank_accounts').select('bank_code, account_last4, account_name, verified_at').eq('driver_id', actor.userId).maybeSingle(),
    tokenBalance(actor.userId),
    getConfig('tokens'),
  ]);
  return ok({
    wallets, entries, summary, withdrawals, bankAccount: bank,
    tokens: { balance: tokens, threshold: rules.threshold, rewardMinor: rules.rewardMinor, toNextMilestone: tokensToNextMilestone(tokens, rules.threshold) },
  });
}

/** POST /api/v1/wallets — top up the customer wallet by card: { amountMinor }. */
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  const body = await readJson(request);
  const key = requireIdempotencyKey(request, body);
  if (!body || !key) return apiError(400, 'idempotency_key_required', 'An Idempotency-Key header is required.');
  const amount = Number(body.amountMinor);
  if (!Number.isSafeInteger(amount) || amount < 50000 || amount > 50000000) return apiError(422, 'invalid_amount', 'Top-ups must be between ₦500 and ₦500,000.');
  if (!(await getPaymentProvider())) return apiError(422, 'payment_not_configured', 'Card payments are not available yet.');
  if (!actor.email) return apiError(422, 'email_required', 'Add an email address to your account to pay by card.');
  try { return ok({ payment: await startWalletTopup(actor.userId, amount, 'NGN', actor.email, appUrl(request), key) }, 201); }
  catch (e) { return apiError(502, 'payment_init_failed', 'Could not start the top-up.', (e as Error).message); }
}
