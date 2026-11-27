import { canApproveConfigChange } from '../../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../../lib/server/actor';
import { audit } from '../../../../../../lib/server/audit';
import { getConfig, type ConfigKey } from '../../../../../../lib/server/config';
import { requireDb } from '../../../../../../lib/server/db';
import { apiError, ok, readJson } from '../../../../../../lib/server/http';

/**
 * POST /api/v1/admin/config/:id { decision: approve | reject } — four-eyes approval (PRD §64).
 * Approval closes the previous version at the new effective date; history is never rewritten (PRD §65).
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  const decision = (await readJson(request))?.decision;
  if (decision !== 'approve' && decision !== 'reject') return apiError(422, 'invalid_decision', 'decision must be approve or reject');

  const sb = requireDb();
  const { data: v } = await sb.from('jr_configuration_versions').select('*').eq('id', params.id).maybeSingle();
  if (!v) return apiError(404, 'not_found', 'Proposal not found.');
  if (v.approved_by) return apiError(409, 'already_approved', 'This version is already approved.');
  if (!canApproveConfigChange(actor.role, actor.userId, v.created_by)) return apiError(403, 'four_eyes', 'A different administrator with approval rights must review this change.');

  if (decision === 'reject') {
    await sb.from('jr_configuration_versions').delete().eq('id', v.id).is('approved_by', null);
    await audit(request, actor, 'config.rejected', 'configuration', `${v.key}:${v.id}`, v.value, null);
    return ok({ rejected: true });
  }

  const before = await getConfig(v.key as ConfigKey);
  await sb.from('jr_configuration_versions').update({ effective_to: v.effective_from })
    .eq('key', v.key).not('approved_by', 'is', null).is('effective_to', null).lt('effective_from', v.effective_from);
  const { data, error } = await sb.from('jr_configuration_versions').update({ approved_by: actor.userId }).eq('id', v.id).is('approved_by', null).select('*').single();
  if (error) return apiError(500, 'approve_failed', 'Could not approve.', error.message);
  await audit(request, actor, 'config.approved', 'configuration', `${v.key}:${v.id}`, before, v.value);
  return ok({ version: data });
}
