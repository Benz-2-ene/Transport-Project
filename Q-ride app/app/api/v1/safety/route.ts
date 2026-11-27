import { resolveActor } from '../../../../lib/server/actor';
import { requireDb } from '../../../../lib/server/db';
import { apiError, ok, rateLimit, readJson } from '../../../../lib/server/http';

export const dynamic = 'force-dynamic';
const KINDS = ['sos', 'accident', 'harassment', 'route_deviation', 'unsafe_driving', 'other'];

/** GET /api/v1/safety — emergency numbers configured for the city (PRD §31). */
export async function GET(request: Request) {
  const city = new URL(request.url).searchParams.get('city') ?? 'Lagos';
  const { data } = await requireDb().from('jr_cities').select('name, emergency_numbers').eq('name', city).maybeSingle();
  return ok({ city: data?.name ?? city, emergencyNumbers: data?.emergency_numbers ?? [] });
}

/** POST /api/v1/safety — SOS or incident report. Only participants of the ride can attach it. */
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first. In an emergency call 112.');
  if (!rateLimit(`sos:${actor.userId}`, 10)) return apiError(429, 'rate_limited', 'Too many reports. In an emergency call 112.');
  const b = await readJson(request);
  if (!b || !KINDS.includes(String(b.kind))) return apiError(422, 'invalid_kind', `kind must be one of ${KINDS.join(', ')}`);

  const sb = requireDb();
  let rideId: string | null = null;
  if (typeof b.rideId === 'string') {
    const { data: ride } = await sb.from('jr_rides').select('id, customer_id, driver_id').eq('id', b.rideId).maybeSingle();
    if (!ride || (ride.customer_id !== actor.userId && ride.driver_id !== actor.userId)) return apiError(403, 'forbidden', 'You are not part of this ride.');
    rideId = ride.id;
  }
  const location = Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng)) ? { lat: Number(b.lat), lng: Number(b.lng) } : null;
  const { data, error } = await sb.from('jr_safety_incidents').insert({
    ride_id: rideId, reporter_id: actor.userId, kind: b.kind, location, status: 'open',
  }).select('id, kind, status, created_at').single();
  if (error) return apiError(500, 'incident_failed', 'Could not record the report. Call 112 in an emergency.');
  console.warn(JSON.stringify({ level: 'alert', msg: 'safety incident', incidentId: data.id, kind: data.kind }));
  return ok({ incident: data }, 201);
}
