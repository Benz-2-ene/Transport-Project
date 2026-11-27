import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { requireDb } from '../../../../../lib/server/db';
import { apiError, ok } from '../../../../../lib/server/http';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/withdrawals?status=pending — finance withdrawal queue (PRD §40). */
export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'payout:approve')) return apiError(403, 'forbidden', 'Finance access required.');
  const status = new URL(request.url).searchParams.get('status');
  let q = requireDb().from('jr_withdrawals').select('id, driver_id, amount_minor, fee_minor, status, failure_reason, created_at, decided_at').order('created_at', { ascending: false }).limit(200);
  if (status) q = q.eq('status', status);
  const { data, error } = await q;
  if (error) return apiError(500, 'list_failed', 'Could not load withdrawals.');
  return ok({ withdrawals: data });
}
