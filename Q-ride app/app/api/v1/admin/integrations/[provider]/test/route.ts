import { can } from '../../../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../../../lib/server/actor';
import { requireDb } from '../../../../../../../lib/server/db';
import { apiError, ok } from '../../../../../../../lib/server/http';
import { decryptSecrets, PROVIDERS, type ProviderId } from '../../../../../../../lib/server/integrations';
import { PaystackProvider } from '../../../../../../../lib/server/payments/paystack';

/** POST /api/v1/admin/integrations/:provider/test — live connection test; records status, last success/error and a log line. */
export async function POST(request: Request, { params }: { params: { provider: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'integration:manage')) return apiError(403, 'forbidden', 'Only system administrators can test integrations.');
  if (!PROVIDERS[params.provider as ProviderId]) return apiError(404, 'unknown_provider', 'Unknown integration.');

  const sb = requireDb();
  const { data: row } = await sb.from('jr_api_integrations').select('secrets').eq('provider', params.provider).maybeSingle();
  if (!row) return ok({ ok: false, message: 'Save credentials before testing' });
  const secrets: Record<string, string> = row.secrets ? decryptSecrets(row.secrets) : {};
  let result: { ok: boolean; message: string };
  if (params.provider === 'paystack') {
    result = secrets.secretKey ? await new PaystackProvider(secrets.secretKey).testConnection() : { ok: false, message: 'Secret key not set' };
  } else if (params.provider === 'google_maps') {
    if (!secrets.apiKey) result = { ok: false, message: 'API key not set' };
    else {
      const r = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?address=Lagos&key=${encodeURIComponent(secrets.apiKey)}`, { cache: 'no-store' }).then(x => x.json()).catch(() => null);
      result = r?.status === 'OK' ? { ok: true, message: 'Geocoding request succeeded' } : { ok: false, message: r?.error_message ?? r?.status ?? 'Request failed' };
    }
  } else {
    result = { ok: false, message: 'No automated connection test is available for this provider yet' };
  }

  const now = new Date().toISOString();
  await sb.from('jr_api_integrations').update(result.ok
    ? { status: 'operational', last_success_at: now }
    : { status: secrets && Object.keys(secrets).length ? 'down' : 'unknown', last_error: result.message.slice(0, 300), last_error_at: now }).eq('provider', params.provider);
  await sb.from('jr_integration_logs').insert({ provider: params.provider, ok: result.ok, message: result.message.slice(0, 300), actor_id: actor.userId });
  return ok(result);
}
