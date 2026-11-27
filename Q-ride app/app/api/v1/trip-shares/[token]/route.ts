import { createHash } from 'crypto';
import { requireDb } from '../../../../../lib/server/db';
import { apiError, clientKey, ok, rateLimit } from '../../../../../lib/server/http';

export const dynamic = 'force-dynamic';

/** GET /api/v1/trip-shares/:token — public, limited trip view for a valid unexpired link. No phone numbers or internal ids. */
export async function GET(request: Request, { params }: { params: { token: string } }) {
  if (!rateLimit(`share:${clientKey(request)}`, 60)) return apiError(429, 'rate_limited', 'Too many requests.');
  const sb = requireDb();
  const { data: share } = await sb.from('jr_trip_shares').select('ride_id, expires_at, revoked_at')
    .eq('token_hash', createHash('sha256').update(params.token).digest('hex')).maybeSingle();
  if (!share || share.revoked_at || new Date(share.expires_at) < new Date()) return apiError(404, 'link_expired', 'This trip link has expired.');

  const { data: ride } = await sb.from('jr_rides').select('status, pickup, destination, duration_seconds, driver_id, vehicle_id').eq('id', share.ride_id).single();
  if (!ride) return apiError(404, 'link_expired', 'This trip link has expired.');
  const [driver, vehicle, location] = await Promise.all([
    ride.driver_id ? sb.from('jr_profiles').select('display_name').eq('id', ride.driver_id).maybeSingle() : Promise.resolve({ data: null }),
    ride.vehicle_id ? sb.from('jr_vehicles').select('make, model, plate_number').eq('id', ride.vehicle_id).maybeSingle() : Promise.resolve({ data: null }),
    ride.driver_id ? sb.from('jr_driver_locations').select('lat, lng, updated_at').eq('driver_id', ride.driver_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return ok({
    status: ride.status,
    pickup: (ride.pickup as { label: string }).label,
    destination: (ride.destination as { label: string }).label,
    etaMinutes: ride.duration_seconds ? Math.round(ride.duration_seconds / 60) : null,
    driver: driver.data ? (driver.data as { display_name: string }).display_name.split(' ')[0] : null,
    vehicle: vehicle.data ? `${(vehicle.data as { make: string; model: string }).make} ${(vehicle.data as { model: string }).model}` : null,
    plate: vehicle.data ? (vehicle.data as { plate_number: string }).plate_number : null,
    driverLocation: location.data,
    expiresAt: share.expires_at,
  });
}
