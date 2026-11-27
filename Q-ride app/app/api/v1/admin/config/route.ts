import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { audit } from '../../../../../lib/server/audit';
import { CONFIG_DEFAULTS, CONFIG_DESCRIPTIONS, getConfig, validateConfigValue, type ConfigKey } from '../../../../../lib/server/config';
import { requireDb } from '../../../../../lib/server/db';
import { PROVIDERS } from '../../../../../lib/server/integrations';
import { apiError, ok, readJson } from '../../../../../lib/server/http';

export const dynamic = 'force-dynamic';

/** GET /api/v1/admin/config?q=… — settings with effective values, version history and pending proposals; `q` is Settings Search (PRD §61). */
export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'config:propose') && !can(actor.role, 'config:approve')) return apiError(403, 'forbidden', 'Configuration access required.');
  const q = (new URL(request.url).searchParams.get('q') ?? '').toLowerCase().trim();
  const match = (text: string) => !q || q.split(/\s+/).every(w => text.toLowerCase().includes(w));

  const { data: versions } = await requireDb().from('jr_configuration_versions')
    .select('id, key, value, effective_from, effective_to, created_by, approved_by, created_at').order('created_at', { ascending: false }).limit(300);
  const keys = (Object.keys(CONFIG_DEFAULTS) as ConfigKey[]).filter(k => match(`${k} ${CONFIG_DESCRIPTIONS[k].label} ${CONFIG_DESCRIPTIONS[k].keywords} ${Object.keys(CONFIG_DEFAULTS[k]).join(' ')}`));
  const settings = await Promise.all(keys.map(async k => ({
    key: k, label: CONFIG_DESCRIPTIONS[k].label, defaults: CONFIG_DEFAULTS[k], effective: await getConfig(k),
    versions: (versions ?? []).filter(v => v.key === k),
  })));
  const integrations = (Object.entries(PROVIDERS) as [string, (typeof PROVIDERS)[keyof typeof PROVIDERS]][])
    .filter(([id, p]) => q && match(`${id} ${p.label} ${p.kind} credentials api key secret ${[...p.secretFields, ...p.settingFields].join(' ')} webhook templates`))
    .map(([id, p]) => ({ provider: id, label: p.label, fields: [...p.secretFields, ...p.settingFields] }));
  return ok({ settings, integrations, canApprove: can(actor.role, 'config:approve') });
}

/** POST /api/v1/admin/config — propose a new dated version { key, value, effectiveFrom }. Needs a second admin to approve. */
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'config:propose')) return apiError(403, 'forbidden', 'You cannot propose configuration changes.');
  const b = await readJson(request);
  const key = String(b?.key ?? '');
  const problem = validateConfigValue(key, b?.value);
  if (problem) return apiError(422, 'invalid_config', problem);
  const effectiveFrom = b?.effectiveFrom ? new Date(String(b.effectiveFrom)) : new Date();
  if (Number.isNaN(effectiveFrom.getTime())) return apiError(422, 'invalid_date', 'effectiveFrom must be a valid date.');

  const { data, error } = await requireDb().from('jr_configuration_versions')
    .insert({ key, value: b!.value, scope: {}, effective_from: effectiveFrom.toISOString(), created_by: actor.userId }).select('*').single();
  if (error) return apiError(500, 'propose_failed', 'Could not save the proposal.', error.message);
  await audit(request, actor, 'config.proposed', 'configuration', `${key}:${data.id}`, null, data.value);
  return ok({ version: data }, 201);
}
