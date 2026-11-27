import { can } from '../../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../../lib/server/actor';
import { audit } from '../../../../../../lib/server/audit';
import { apiError, ok, readJson } from '../../../../../../lib/server/http';
import { decideWithdrawal, WithdrawalError } from '../../../../../../lib/server/withdrawals';

const DECISIONS = ['approve', 'reject', 'mark_completed'] as const;

/** POST /api/v1/admin/withdrawals/:id  { decision: approve | reject | mark_completed } */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'payout:approve')) return apiError(403, 'forbidden', 'Finance access required.');
  const decision = (await readJson(request))?.decision as (typeof DECISIONS)[number];
  if (!DECISIONS.includes(decision)) return apiError(422, 'invalid_decision', 'decision must be approve, reject or mark_completed');
  try {
    const w = await decideWithdrawal(params.id, actor.userId, decision);
    await audit(request, actor, `withdrawal.${decision}`, 'withdrawal', params.id, null, { status: w?.status });
    return ok({ withdrawal: w });
  } catch (e) {
    if (e instanceof WithdrawalError) return apiError(e.code === 'not_found' ? 404 : 409, e.code, e.message);
    return apiError(500, 'decision_failed', 'Could not update the withdrawal.');
  }
}
