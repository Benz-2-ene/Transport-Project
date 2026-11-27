import { evaluatePolicy } from '../../../../lib/domain/corporate';
import { PricingError, isRideCategory, quoteFare, validateOffer } from '../../../../lib/domain/pricing';
import { can } from '../../../../lib/domain/rbac';
import { resolveActor } from '../../../../lib/server/actor';
import { DEMO_POLICY, demoBudgetContext } from '../../../../lib/server/corporate-store';
import { apiError, ok, rateLimit, readJson, requireIdempotencyKey } from '../../../../lib/server/http';
import { findPromotion } from '../../../../lib/server/promotions';
import { newRideId, rides, type RideRecord } from '../../../../lib/server/ride-repository';
import { appUrl } from '../../../../lib/server/db';
import { randomInt } from 'crypto';
import { getPaymentProvider } from '../../../../lib/server/payments';
import { startCardPayment } from '../../../../lib/server/payments/service';

const PAYMENT_METHODS = ['card', 'cash', 'wallet', 'corporate'] as const;

/** GET /api/v1/rides — the caller's own rides. */
export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in to view your rides.');
  return ok({ rides: await rides.listForCustomer(actor.userId) });
}

/**
 * POST /api/v1/rides — request a ride.
 * The server re-prices the trip; any client-sent fare is ignored except as a bounded negotiation offer.
 */
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in to request a ride.');
  if (!can(actor.role, 'ride:request')) return apiError(403, 'forbidden', 'This account cannot request rides.');
  if (!rateLimit(`ride:${actor.userId}`, 10)) return apiError(429, 'rate_limited', 'Too many ride requests.');

  const body = await readJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Request body must be a JSON object.');
  const idempotencyKey = requireIdempotencyKey(request, body);
  if (!idempotencyKey) return apiError(400, 'idempotency_key_required', 'An Idempotency-Key header (8-80 chars) is required.');

  const pickup = body.pickup as RideRecord['pickup'] | undefined;
  const destination = body.destination as RideRecord['destination'] | undefined;
  if (!pickup?.label || !destination?.label) return apiError(422, 'invalid_locations', 'Pickup and destination are required.');
  if (!isRideCategory(body.category)) return apiError(422, 'invalid_category', 'Unknown ride category.');
  const paymentMethod = PAYMENT_METHODS.find(m => m === body.paymentMethod) ?? 'card';
  if (paymentMethod === 'corporate' && !actor.corporateId) return apiError(403, 'not_corporate_member', 'You are not linked to a company account.');

  let quote;
  try {
    quote = quoteFare({ distanceKm: Number(body.distanceKm), durationMinutes: Number(body.durationMinutes), category: body.category, promotion: await findPromotion(body.promoCode) });
  } catch (error) {
    if (error instanceof PricingError) return apiError(422, 'invalid_trip', error.message);
    throw error;
  }

  let agreedFareMinor = quote.fareMinor;
  if (body.offerMinor !== undefined) {
    const check = validateOffer(Number(body.offerMinor), quote);
    if (!check.ok) return apiError(422, 'invalid_offer', check.reason, quote.negotiationRange);
    agreedFareMinor = Number(body.offerMinor);
  }

  if (paymentMethod === 'card') {
    if (!(await getPaymentProvider())) return apiError(422, 'payment_not_configured', 'Card payments are not available yet. Choose cash, wallet or business.');
    if (!actor.email) return apiError(422, 'email_required', 'Add an email address to your account to pay by card.');
  }

  if (paymentMethod === 'wallet') {
    const { walletFor, balance } = await import('../../../../lib/server/ledger');
    const funds = (await balance(await walletFor(actor.userId, 'customer_reward'))) + (await balance(await walletFor(actor.userId, 'customer')));
    if (funds < agreedFareMinor) return apiError(422, 'insufficient_wallet_balance', 'Your wallet balance is too low for this ride. Top up or choose another payment method.');
  }

  // Card rides wait in `quoted` until the provider confirms payment server-side (PRD §36).
  let status: RideRecord['status'] = paymentMethod === 'card' ? 'quoted' : 'requested';
  let policyReasons: string[] = [];
  if (paymentMethod === 'corporate') {
    const decision = evaluatePolicy(DEMO_POLICY, { category: quote.category, fareMinor: agreedFareMinor, ...demoBudgetContext(actor.userId) });
    if (decision.decision === 'deny') return apiError(422, 'policy_denied', 'This ride is outside your company travel policy.', decision.reasons);
    if (decision.decision === 'needs_approval') { status = 'pending_approval'; policyReasons = decision.reasons; }
  }

  const now = new Date().toISOString();
  const initialStatus = status;
  const ride: RideRecord = {
    id: newRideId(),
    customerId: actor.userId,
    driverId: null,
    corporateId: paymentMethod === 'corporate' ? actor.corporateId ?? null : null,
    status: initialStatus === 'requested' ? 'searching_for_driver' : initialStatus,
    pickup: { label: String(pickup.label).slice(0, 200), lat: pickup.lat, lng: pickup.lng },
    destination: { label: String(destination.label).slice(0, 200), lat: destination.lat, lng: destination.lng },
    quote,
    agreedFareMinor,
    paymentMethod,
    scheduledFor: typeof body.scheduledFor === 'string' ? body.scheduledFor : null,
    tripPin: String(randomInt(0, 10000)).padStart(4, '0'),
    createdAt: now,
    events: [
      { action: 'create', status, actorId: actor.userId, at: now, idempotencyKey },
      ...(status === 'requested' ? [{ action: 'start_search' as const, status: 'searching_for_driver' as const, actorId: '', at: now, idempotencyKey: `${idempotencyKey}_search` }] : []),
    ],
  };

  const result = await rides.create(ride, idempotencyKey);
  let payment: { authorizationUrl: string; reference: string } | undefined;
  if (paymentMethod === 'card' && result.ride.status === 'quoted') {
    try { payment = await startCardPayment(result.ride, actor.email!, appUrl(request)); }
    catch (e) { return apiError(502, 'payment_init_failed', 'Could not start card payment. Please try again.', (e as Error).message); }
  }
  return ok({ ride: result.ride, replayed: result.replayed, policyReasons, payment }, result.replayed ? 200 : 201);
}
