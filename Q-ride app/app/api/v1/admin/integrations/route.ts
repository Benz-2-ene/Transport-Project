import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { requireDb } from '../../../../../lib/server/db';
import { apiError, ok } from '../../../../../lib/server/http';
import { PROVIDERS } from '../../../../../lib/server/integrations';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/integrations — status and masked credentials only (PRD §62–63). */
export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'integration:manage') && !can(actor.role, 'audit:view')) return apiError(403, 'forbidden', 'Integration access required.');
  const sb = requireDb();
  const [{ data: rows }, { data: logs }] = await Promise.all([
    sb.from('jr_api_integrations').select('provider, enabled, masked, settings, status, last_success_at, last_error, last_error_at, updated_at'),
    sb.from('jr_integration_logs').select('provider, ok, message, created_at').order('created_at', { ascending: false }).limit(50),
  ]);
  const integrations = Object.entries(PROVIDERS).map(([id, p]) => {
    const r = rows?.find(x => x.provider === id);
    return { provider: id, label: p.label, kind: p.kind, secretFields: p.secretFields, settingFields: p.settingFields,
      enabled: r?.enabled ?? false, masked: r?.masked ?? {}, settings: r?.settings ?? {}, status: r?.status ?? 'unknown',
      lastSuccessAt: r?.last_success_at ?? null, lastError: r?.last_error ?? null, lastErrorAt: r?.last_error_at ?? null,
      logs: (logs ?? []).filter(l => l.provider === id).slice(0, 5) };
  });
  return ok({ integrations, canManage: can(actor.role, 'integration:manage'), encryptionReady: !!process.env.APP_ENCRYPTION_KEY });
}
