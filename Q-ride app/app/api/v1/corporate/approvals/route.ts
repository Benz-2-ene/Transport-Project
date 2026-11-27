import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { apiError, ok } from '../../../../../lib/server/http';
import { rides } from '../../../../../lib/server/ride-repository';

/** GET /api/v1/corporate/approvals — business rides waiting on this approver's company. */
export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!actor.corporateId || !can(actor.role, 'corporate:approve_ride')) return apiError(403, 'forbidden', 'Only company approvers can view approvals.');
  const pending = await rides.listPendingApproval(actor.corporateId);
  return ok({
    approvals: pending.map(r => ({ id: r.id, employeeId: r.customerId, route: `${r.pickup.label} → ${r.destination.label}`, category: r.quote.categoryName, fareMinor: r.agreedFareMinor, requestedAt: r.createdAt })),
  });
}
