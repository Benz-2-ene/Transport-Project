import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { apiError, ok, rateLimit, readJson, requireIdempotencyKey } from '../../../../../lib/server/http';
import { requestWithdrawal, WithdrawalError } from '../../../../../lib/server/withdrawals';

/** POST /api/v1/wallets/withdrawals — driver requests a payout: { amountMinor } (PRD §40). */
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'ride:accept')) return apiError(403, 'forbidden', 'Only drivers can withdraw earnings.');
  if (!rateLimit(`wd:${actor.userId}`, 5)) return apiError(429, 'rate_limited', 'Too many requests.');
  const body = await readJson(request);
  const key = requireIdempotencyKey(request, body);
  if (!body || !key) return apiError(400, 'idempotency_key_required', 'An Idempotency-Key header is required.');
  try { return ok({ withdrawal: await requestWithdrawal(actor.userId, Number(body.amountMinor), key) }, 201); }
  catch (e) {
    if (e instanceof WithdrawalError) return apiError(422, e.code, e.message);
    return apiError(500, 'withdrawal_failed', 'Could not request the withdrawal.');
  }
}
