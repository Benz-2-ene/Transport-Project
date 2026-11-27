import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { db } from '../../../../../lib/server/db';
import { apiError, ok } from '../../../../../lib/server/http';
import { rides } from '../../../../../lib/server/ride-repository';

/** GET /api/v1/rides/:id — visible only to participants, the ride's company, or staff. Includes the driver's live position. */
export async function GET(request: Request, { params }: { params: { id: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in to view this ride.');
  const ride = await rides.get(params.id);
  const isCustomer = ride?.customerId === actor.userId;
  const visible = ride && (isCustomer || ride.driverId === actor.userId || (ride.corporateId && ride.corporateId === actor.corporateId) || can(actor.role, 'ride:view_any'));
  if (!visible) return apiError(404, 'not_found', 'Ride not found.');

  let driverLocation = null;
  const sb = db();
  if (sb && ride.driverId) {
    const { data } = await sb.from('jr_driver_locations').select('lat, lng, heading, updated_at').eq('driver_id', ride.driverId).maybeSingle();
    driverLocation = data;
  }
  return ok({ ride: { ...ride, tripPin: isCustomer ? ride.tripPin : undefined }, driverLocation });
}
