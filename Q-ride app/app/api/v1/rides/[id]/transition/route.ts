import { timingSafeEqual } from 'crypto';
import { can } from '../../../../../../lib/domain/rbac';
import { TRANSITIONS, TransitionError, actorFor, nextStatus, type RideAction } from '../../../../../../lib/domain/ride-state';
import { resolveActor } from '../../../../../../lib/server/actor';
import { getConfig } from '../../../../../../lib/server/config';
import { apiError, ok, readJson, requireIdempotencyKey } from '../../../../../../lib/server/http';
import { processCompletedRide } from '../../../../../../lib/server/ride-completion';
import { rides, type RideRecord } from '../../../../../../lib/server/ride-repository';

const USER_ACTIONS: RideAction[] = ['request', 'submit_for_approval', 'approve', 'reject', 'open_negotiation', 'accept', 'decline', 'start_pickup', 'arrive', 'start_trip', 'complete', 'cancel', 'dispute', 'assign', 'suspend'];

/** Only the rider sees the trip PIN. */
const view = (ride: RideRecord, userId: string) => ({ ...ride, tripPin: ride.customerId === userId ? ride.tripPin : undefined });

/**
 * POST /api/v1/rides/:id/transition  { action, pin? }
 * Validates actor + current state (PRD §18), records history, and on completion runs
 * payment → settlement → J-Tokens. Replaying an Idempotency-Key returns the stored ride.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  const body = await readJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Request body must be a JSON object.');
  const idempotencyKey = requireIdempotencyKey(request, body);
  if (!idempotencyKey) return apiError(400, 'idempotency_key_required', 'An Idempotency-Key header is required.');
  const action = body.action as RideAction;
  if (!(action in TRANSITIONS) || !USER_ACTIONS.includes(action)) return apiError(422, 'invalid_action', 'Unknown ride action.');

  const ride = await rides.get(params.id);
  if (!ride) return apiError(404, 'not_found', 'Ride not found.');
  if (ride.events.some(e => e.idempotencyKey === idempotencyKey)) return ok({ ride: view(ride, actor.userId), replayed: true });
  if (action === 'accept' && ride.customerId === actor.userId) return apiError(403, 'forbidden_actor', 'Drivers cannot accept their own ride requests.');

  // A driver becomes a participant by accepting; only approved drivers hold 'ride:accept'.
  const isDriver = action === 'accept' ? can(actor.role, 'ride:accept') : ride.driverId === actor.userId;
  const isCustomer = ride.customerId === actor.userId;
  const resolved = actorFor(actor.role, isCustomer, isDriver);
  const isRideCompanyApprover = !!ride.corporateId && ride.corporateId === actor.corporateId && can(actor.role, 'corporate:approve_ride');
  const effective = resolved === 'corporate_approver' && !isRideCompanyApprover ? null : resolved;

  // Trip PIN (PRD §29): the trip cannot start until the rider's PIN is entered, when required.
  if (action === 'start_trip' && ride.tripPin && (await getConfig('tripPin')).required) {
    const pin = String(body.pin ?? '');
    if (pin.length !== ride.tripPin.length || !timingSafeEqual(Buffer.from(pin), Buffer.from(ride.tripPin))) return apiError(422, 'invalid_pin', 'The trip PIN is incorrect. Ask the rider for their 4-digit PIN.');
  }

  try {
    ride.status = nextStatus(ride.status, action, effective);
  } catch (error) {
    if (error instanceof TransitionError) return apiError(error.code === 'forbidden_actor' ? 403 : 409, error.code, error.message);
    throw error;
  }

  if (action === 'accept') ride.driverId = actor.userId;
  if (action === 'decline') ride.driverId = null;
  ride.events.push({ action, status: ride.status, actorId: actor.userId, at: new Date().toISOString(), idempotencyKey });
  try { await rides.save(ride); }
  catch { return apiError(409, 'conflict', 'This ride was just updated by someone else. Refresh and try again.'); }

  const extras = action === 'complete' ? await processCompletedRide(ride) : {};
  return ok({ ride: view(ride, actor.userId), replayed: false, ...extras });
}
