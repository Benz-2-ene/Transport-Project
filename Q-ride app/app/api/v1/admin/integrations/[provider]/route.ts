import { can } from '../../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../../lib/server/actor';
import { audit } from '../../../../../../lib/server/audit';
import { requireDb } from '../../../../../../lib/server/db';
import { apiError, ok, readJson } from '../../../../../../lib/server/http';
import { decryptSecrets, encryptSecrets, mask, PROVIDERS, type ProviderId } from '../../../../../../lib/server/integrations';

/**
 * POST /api/v1/admin/integrations/:provider { enabled?, secrets?, settings? } — save credentials (encrypted at rest).
 * Blank secret fields keep the stored value, which supports rotation of one field at a time.
 */
export async function POST(request: Request, { params }: { params: { provider: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'integration:manage')) return apiError(403, 'forbidden', 'Only system administrators can change integration credentials.');
  const def = PROVIDERS[params.provider as ProviderId];
  if (!def) return apiError(404, 'unknown_provider', 'Unknown integration.');
  if (!process.env.APP_ENCRYPTION_KEY) return apiError(500, 'encryption_not_configured', 'APP_ENCRYPTION_KEY must be set before storing credentials.');
  const b = (await readJson(request)) ?? {};

  const sb = requireDb();
  const { data: current } = await sb.from('jr_api_integrations').select('secrets, settings, enabled').eq('provider', params.provider).maybeSingle();
  const secrets: Record<string, string> = current?.secrets ? decryptSecrets(current.secrets) : {};
  for (const f of def.secretFields) {
    const v = (b.secrets as Record<string, unknown> | undefined)?.[f];
    if (typeof v === 'string' && v.trim()) secrets[f] = v.trim();
  }
  const settings: Record<string, string> = { ...(current?.settings ?? {}) };
  for (const f of def.settingFields) {
    const v = (b.settings as Record<string, unknown> | undefined)?.[f];
    if (typeof v === 'string') settings[f] = v.trim().slice(0, 300);
  }
  const masked = Object.fromEntries(Object.entries(secrets).map(([k, v]) => [k, mask(v)]));
  const enabled = typeof b.enabled === 'boolean' ? b.enabled : current?.enabled ?? false;

  const { error } = await sb.from('jr_api_integrations').upsert({
    provider: params.provider, kind: def.kind, enabled, secrets: Object.keys(secrets).length ? encryptSecrets(secrets) : null,
    masked, settings, updated_by: actor.userId, updated_at: new Date().toISOString(),
  });
  if (error) return apiError(500, 'save_failed', 'Could not save the integration.', error.message);
  await audit(request, actor, 'integration.updated', 'integration', params.provider, { enabled: current?.enabled ?? false }, { enabled, masked, settings });
  return ok({ provider: params.provider, enabled, masked, settings });
}
