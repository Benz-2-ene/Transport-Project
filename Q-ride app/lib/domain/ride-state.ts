import type { Role } from './rbac';

/**
 * Ride lifecycle state machine (PRD §18). Every transition is validated server-side,
 * recorded in the ride status history, and guarded by an idempotency key.
 *
 * REQUESTED → SEARCHING_FOR_DRIVER → DRIVER_ASSIGNED → DRIVER_ACCEPTED → DRIVER_EN_ROUTE → DRIVER_ARRIVED
 * → TRIP_STARTED → TRIP_COMPLETED → PAYMENT_PROCESSING → PAYMENT_COMPLETED → SETTLED
 * `quoted` (awaiting card payment) and `pending_approval` (corporate) precede REQUESTED.
 */
export type RideStatus =
  | 'quoted' | 'pending_approval' | 'requested' | 'searching_for_driver' | 'negotiating'
  | 'driver_assigned' | 'driver_accepted' | 'driver_en_route' | 'driver_arrived' | 'trip_started'
  | 'trip_completed' | 'payment_processing' | 'payment_completed' | 'settled'
  | 'cancelled' | 'customer_cancelled' | 'driver_cancelled' | 'expired' | 'no_driver_found'
  | 'payment_failed' | 'disputed' | 'suspended';

export type RideAction =
  | 'request' | 'payment_authorized' | 'start_search' | 'submit_for_approval' | 'approve' | 'reject'
  | 'open_negotiation' | 'assign' | 'accept' | 'decline' | 'start_pickup' | 'arrive' | 'start_trip' | 'complete'
  | 'process_payment' | 'payment_succeeded' | 'fail_payment' | 'settle'
  | 'cancel' | 'expire' | 'no_driver' | 'dispute' | 'suspend';

export type Actor = 'customer' | 'driver' | 'corporate_approver' | 'system' | 'staff';

interface Transition { from: RideStatus[]; to: RideStatus | Partial<Record<Actor, RideStatus>>; actors: Actor[] }

const PRE_TRIP: RideStatus[] = ['quoted', 'pending_approval', 'requested', 'searching_for_driver', 'negotiating', 'driver_assigned', 'driver_accepted', 'driver_en_route', 'driver_arrived'];

export const TRANSITIONS: Record<RideAction, Transition> = {
  request: { from: ['quoted'], to: 'requested', actors: ['customer'] },
  payment_authorized: { from: ['quoted'], to: 'searching_for_driver', actors: ['system'] },
  start_search: { from: ['requested'], to: 'searching_for_driver', actors: ['system'] },
  submit_for_approval: { from: ['quoted'], to: 'pending_approval', actors: ['customer'] },
  approve: { from: ['pending_approval'], to: 'searching_for_driver', actors: ['corporate_approver', 'system'] },
  reject: { from: ['pending_approval'], to: 'cancelled', actors: ['corporate_approver'] },
  open_negotiation: { from: ['searching_for_driver'], to: 'negotiating', actors: ['customer', 'driver'] },
  assign: { from: ['searching_for_driver'], to: 'driver_assigned', actors: ['system', 'staff'] },
  accept: { from: ['searching_for_driver', 'negotiating', 'driver_assigned'], to: 'driver_accepted', actors: ['driver'] },
  decline: { from: ['driver_assigned'], to: 'searching_for_driver', actors: ['driver'] },
  start_pickup: { from: ['driver_accepted'], to: 'driver_en_route', actors: ['driver'] },
  arrive: { from: ['driver_en_route'], to: 'driver_arrived', actors: ['driver'] },
  start_trip: { from: ['driver_arrived'], to: 'trip_started', actors: ['driver'] },
  complete: { from: ['trip_started'], to: 'trip_completed', actors: ['driver'] },
  process_payment: { from: ['trip_completed', 'payment_failed'], to: 'payment_processing', actors: ['system'] },
  payment_succeeded: { from: ['payment_processing'], to: 'payment_completed', actors: ['system'] },
  fail_payment: { from: ['payment_processing'], to: 'payment_failed', actors: ['system'] },
  settle: { from: ['payment_completed'], to: 'settled', actors: ['system'] },
  cancel: {
    from: PRE_TRIP,
    to: { customer: 'customer_cancelled', driver: 'driver_cancelled', staff: 'cancelled' },
    actors: ['customer', 'driver', 'staff'],
  },
  expire: { from: ['quoted', 'pending_approval'], to: 'expired', actors: ['system'] },
  no_driver: { from: ['searching_for_driver', 'negotiating', 'driver_assigned'], to: 'no_driver_found', actors: ['system'] },
  dispute: { from: ['payment_completed', 'settled'], to: 'disputed', actors: ['customer', 'staff'] },
  suspend: { from: [...PRE_TRIP, 'trip_started'], to: 'suspended', actors: ['staff'] },
};

/** A driver may only cancel once they have accepted (PRD §86). */
const DRIVER_CANCELLABLE: RideStatus[] = ['driver_accepted', 'driver_en_route', 'driver_arrived'];

export const TERMINAL: RideStatus[] = ['settled', 'cancelled', 'customer_cancelled', 'driver_cancelled', 'expired', 'no_driver_found', 'suspended'];
export const OPEN_FOR_DISPATCH: RideStatus[] = ['searching_for_driver', 'negotiating'];
export const DRIVER_ACTIVE: RideStatus[] = ['driver_accepted', 'driver_en_route', 'driver_arrived', 'trip_started'];

export function actorFor(role: Role, isCustomer: boolean, isDriver: boolean): Actor | null {
  if (role === 'system') return 'system';
  if (isDriver) return 'driver';
  if (isCustomer) return 'customer';
  if (role === 'corporate_admin' || role === 'corporate_approver') return 'corporate_approver';
  if (role === 'super_admin' || role === 'operations_admin' || role === 'support_agent') return 'staff';
  return null;
}

export class TransitionError extends Error {
  constructor(message: string, readonly code: 'invalid_transition' | 'forbidden_actor' | 'driver_not_eligible') { super(message); }
}

export function nextStatus(current: RideStatus, action: RideAction, actor: Actor | null): RideStatus {
  const t = TRANSITIONS[action];
  if (!t) throw new TransitionError(`Unknown action ${action}`, 'invalid_transition');
  if (!actor || !t.actors.includes(actor)) throw new TransitionError(`Actor is not allowed to ${action}`, 'forbidden_actor');
  if (!t.from.includes(current)) throw new TransitionError(`Cannot ${action} a ride that is ${current}`, 'invalid_transition');
  if (action === 'cancel' && actor === 'driver' && !DRIVER_CANCELLABLE.includes(current)) throw new TransitionError(`Cannot cancel a ride that is ${current}`, 'invalid_transition');
  const to = typeof t.to === 'string' ? t.to : t.to[actor];
  if (!to) throw new TransitionError(`Actor is not allowed to ${action}`, 'forbidden_actor');
  return to;
}

/** Customer cancellation fee: free before acceptance or within the grace window; flat fee once the driver has arrived. */
export function cancellationFeeMinor(status: RideStatus, actor: Actor, minutesSinceAccepted: number, flatFeeMinor = 50000, graceMinutes = 3): number {
  if (actor !== 'customer') return 0;
  if (status === 'driver_arrived') return flatFeeMinor;
  if ((status === 'driver_accepted' || status === 'driver_en_route') && minutesSinceAccepted > graceMinutes) return flatFeeMinor;
  return 0;
}
