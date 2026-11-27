import { checkFix } from '../../../../../lib/domain/gps';
import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { requireDb } from '../../../../../lib/server/db';
import { apiError, ok, rateLimit, readJson } from '../../../../../lib/server/http';

const ACTIVE = ['assigned', 'driver_arriving', 'driver_arrived', 'in_progress', 'driver_accepted', 'driver_en_route', 'trip_started'];

/** POST /api/v1/drivers/location — authenticated, rate-limited driver GPS updates (PRD §28). */
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'ride:accept')) return apiError(403, 'forbidden', 'Only drivers can publish a location.');
  if (!rateLimit(`gps:${actor.userId}`, 30)) return apiError(429, 'rate_limited', 'Location updates are too frequent.');
  const b = await readJson(request);
  if (!b) return apiError(400, 'invalid_json', 'Request body must be a JSON object.');

  const sb = requireDb();
  const fix = { lat: Number(b.lat), lng: Number(b.lng), at: Date.now() };
  const { data: prev } = await sb.from('jr_driver_locations').select('lat, lng, updated_at').eq('driver_id', actor.userId).maybeSingle();
  const check = checkFix(fix, prev ? { lat: prev.lat, lng: prev.lng, at: new Date(prev.updated_at).getTime() } : null);
  if (!check.ok) {
    if (check.reason === 'impossible_travel') await sb.from('jr_risk_assessments').insert({ subject_type: 'profile', subject_id: actor.userId, score: 35, action: 'review', reasons: ['GPS impossible travel'] });
    return apiError(422, check.reason, 'Location rejected.');
  }

  const online = b.online !== false;
  const { error } = await sb.from('jr_driver_locations').upsert({
    driver_id: actor.userId, lat: fix.lat, lng: fix.lng, online,
    heading: Number.isFinite(Number(b.heading)) ? Number(b.heading) : null, speed_mps: Number.isFinite(Number(b.speed)) ? Number(b.speed) : null,
    accuracy_m: Number.isFinite(Number(b.accuracy)) ? Number(b.accuracy) : null, updated_at: new Date(fix.at).toISOString(),
  });
  if (error) return apiError(500, 'location_failed', 'Could not save location.');

  const { data: active } = await sb.from('jr_rides').select('id').eq('driver_id', actor.userId).in('status', ACTIVE).limit(1);
  if (active?.length) await sb.from('jr_ride_locations').insert({ ride_id: active[0].id, lat: fix.lat, lng: fix.lng });
  return ok({ accepted: true });
}
