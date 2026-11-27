import { describe, expect, it } from 'vitest';
import { LAGOS_PRICING, PricingError, quoteFare, validateOffer, type Promotion } from '../lib/domain/pricing';
import { TransitionError, cancellationFeeMinor, nextStatus } from '../lib/domain/ride-state';
import { settle, validateRefund } from '../lib/domain/settlement';
import { milestonesReached, qualifies, referralEligible, tokensToNextMilestone } from '../lib/domain/rewards';
import { evaluatePolicy, type TravelPolicy } from '../lib/domain/corporate';
import { assessRisk } from '../lib/domain/risk';
import { canApproveConfigChange, can } from '../lib/domain/rbac';
import { matchesRoute, routePassPrice, ROUTEPASS_PLANS } from '../lib/domain/routepass';
import { rankDrivers, type DriverCandidate } from '../lib/domain/dispatch';
import { checkFix } from '../lib/domain/gps';
import { PaystackProvider } from '../lib/server/payments/paystack';
import { createHmac } from 'crypto';

const promo = (over: Partial<Promotion> = {}): Promotion => ({ code: 'T', kind: 'percent', value: 20, maxDiscountMinor: 100000, minFareMinor: 0, validFrom: new Date('2026-01-01'), validTo: new Date('2027-01-01'), active: true, ...over });
const NOW = new Date('2026-11-26T12:00:00Z');

describe('pricing engine', () => {
  it('computes fare in integer minor units, rounded up to ₦50', () => {
    const q = quoteFare({ distanceKm: 8.4, durationMinutes: 24, category: 'jgo' });
    // 70000 + 19000*8.4 + 4500*24 = 337600, + booking 10000 = 347600 → 350000
    expect(q.fareMinor).toBe(350000);
    expect(Number.isInteger(q.fareMinor)).toBe(true);
    expect(q.fareMinor % LAGOS_PRICING.roundingStepMinor).toBe(0);
  });

  it('applies the category minimum fare', () => {
    const q = quoteFare({ distanceKm: 0.5, durationMinutes: 2, category: 'prime' });
    expect(q.fareMinor).toBe(280000 + 20000);
  });

  it('caps surge at the city limit and ignores multipliers below 1', () => {
    expect(quoteFare({ distanceKm: 5, durationMinutes: 10, category: 'jgo', surgeMultiplier: 9 }).surgeMultiplier).toBe(LAGOS_PRICING.surgeCap);
    expect(quoteFare({ distanceKm: 5, durationMinutes: 10, category: 'jgo', surgeMultiplier: 0.2 }).surgeMultiplier).toBe(1);
  });

  it('rejects invalid trips', () => {
    expect(() => quoteFare({ distanceKm: -1, durationMinutes: 10, category: 'jgo' })).toThrow(PricingError);
    expect(() => quoteFare({ distanceKm: 5, durationMinutes: Number.NaN, category: 'jgo' })).toThrow(PricingError);
  });

  it('applies a valid promotion, capped, and never below the minimum fare', () => {
    const q = quoteFare({ distanceKm: 8.4, durationMinutes: 24, category: 'jgo', promotion: promo(), now: NOW });
    expect(q.promotionApplied).toBe('T');
    expect(q.breakdown.discountMinor).toBe(69520); // 20% of 347600
    const big = quoteFare({ distanceKm: 1, durationMinutes: 3, category: 'jgo', promotion: promo({ kind: 'fixed', value: 999999, maxDiscountMinor: 999999 }), now: NOW });
    expect(big.fareMinor).toBeGreaterThanOrEqual(LAGOS_PRICING.categories.jgo.minimumMinor);
  });

  it('rejects expired, inactive or wrong-category promotions', () => {
    expect(quoteFare({ distanceKm: 8, durationMinutes: 20, category: 'jgo', promotion: promo({ validTo: new Date('2026-01-02') }), now: NOW }).promotionRejectedReason).toMatch(/expired/);
    expect(quoteFare({ distanceKm: 8, durationMinutes: 20, category: 'jgo', promotion: promo({ active: false }), now: NOW }).breakdown.discountMinor).toBe(0);
    expect(quoteFare({ distanceKm: 8, durationMinutes: 20, category: 'jgo', promotion: promo({ categories: ['prime'] }), now: NOW }).promotionRejectedReason).toMatch(/ride type/);
  });

  it('enforces negotiation limits server-side', () => {
    const q = quoteFare({ distanceKm: 8.4, durationMinutes: 24, category: 'jgo' });
    expect(validateOffer(q.negotiationRange!.minMinor, q).ok).toBe(true);
    expect(validateOffer(q.negotiationRange!.minMinor - 5000, q).ok).toBe(false);
    expect(validateOffer(q.negotiationRange!.maxMinor + 5000, q).ok).toBe(false);
    expect(validateOffer(100000.5, q).ok).toBe(false);
  });
});

describe('ride state machine (PRD §18)', () => {
  it('follows the full lifecycle to SETTLED', () => {
    const path: [Parameters<typeof nextStatus>[1], Parameters<typeof nextStatus>[2], string][] = [
      ['start_search', 'system', 'searching_for_driver'], ['assign', 'system', 'driver_assigned'], ['accept', 'driver', 'driver_accepted'],
      ['start_pickup', 'driver', 'driver_en_route'], ['arrive', 'driver', 'driver_arrived'], ['start_trip', 'driver', 'trip_started'],
      ['complete', 'driver', 'trip_completed'], ['process_payment', 'system', 'payment_processing'], ['payment_succeeded', 'system', 'payment_completed'], ['settle', 'system', 'settled'],
    ];
    let s: Parameters<typeof nextStatus>[0] = 'requested';
    for (const [action, actor, expected] of path) { s = nextStatus(s, action, actor); expect(s).toBe(expected); }
  });

  it('records who cancelled', () => {
    expect(nextStatus('searching_for_driver', 'cancel', 'customer')).toBe('customer_cancelled');
    expect(nextStatus('driver_en_route', 'cancel', 'driver')).toBe('driver_cancelled');
    expect(nextStatus('driver_accepted', 'cancel', 'staff')).toBe('cancelled');
    expect(() => nextStatus('searching_for_driver', 'cancel', 'driver')).toThrow(TransitionError);
  });

  it('blocks illegal transitions and wrong actors', () => {
    expect(() => nextStatus('searching_for_driver', 'complete', 'driver')).toThrow(TransitionError);
    expect(() => nextStatus('trip_started', 'complete', 'customer')).toThrow(/not allowed/);
    expect(() => nextStatus('trip_started', 'cancel', 'customer')).toThrow(/Cannot cancel/);
    expect(() => nextStatus('settled', 'cancel', 'staff')).toThrow(TransitionError);
    expect(() => nextStatus('trip_completed', 'settle', 'system')).toThrow(TransitionError);
    expect(() => nextStatus('payment_processing', 'payment_succeeded', 'driver')).toThrow(/not allowed/);
  });

  it('handles payment failure, card authorisation, approval, expiry and disputes', () => {
    expect(nextStatus('payment_processing', 'fail_payment', 'system')).toBe('payment_failed');
    expect(nextStatus('payment_failed', 'process_payment', 'system')).toBe('payment_processing');
    expect(nextStatus('quoted', 'payment_authorized', 'system')).toBe('searching_for_driver');
    expect(nextStatus('pending_approval', 'approve', 'corporate_approver')).toBe('searching_for_driver');
    expect(nextStatus('searching_for_driver', 'no_driver', 'system')).toBe('no_driver_found');
    expect(nextStatus('quoted', 'expire', 'system')).toBe('expired');
    expect(nextStatus('settled', 'dispute', 'customer')).toBe('disputed');
    expect(nextStatus('driver_assigned', 'decline', 'driver')).toBe('searching_for_driver');
  });

  it('charges cancellation fees only after the grace window', () => {
    expect(cancellationFeeMinor('searching_for_driver', 'customer', 10)).toBe(0);
    expect(cancellationFeeMinor('driver_accepted', 'customer', 2)).toBe(0);
    expect(cancellationFeeMinor('driver_en_route', 'customer', 5)).toBe(50000);
    expect(cancellationFeeMinor('driver_arrived', 'customer', 0)).toBe(50000);
    expect(cancellationFeeMinor('driver_arrived', 'driver', 9)).toBe(0);
  });
});

describe('settlement', () => {
  it('splits fare with tax-inclusive commission and balanced postings', () => {
    const s = settle({ rideId: 'r1', fareMinor: 350000, commissionRate: 0.1 });
    expect(s.platformCommissionMinor).toBe(35000);
    expect(s.driverEarningsMinor).toBe(315000);
    expect(s.postings.reduce((a, p) => a + p.amountMinor, 0)).toBe(0);
    expect(new Set(s.postings.map(p => p.idempotencyKey)).size).toBe(s.postings.length);
  });

  it('platform funds promotions; tips and tolls go fully to the driver', () => {
    const s = settle({ rideId: 'r2', fareMinor: 280000, commissionRate: 0.1, promoDiscountMinor: 70000, tipMinor: 20000, tollsMinor: 30000 });
    expect(s.grossFareMinor).toBe(350000);
    expect(s.platformCommissionMinor).toBe(35000);
    expect(s.driverEarningsMinor).toBe(350000 - 35000 + 20000 + 30000);
    expect(s.customerChargedMinor).toBe(280000 + 20000 + 30000);
    expect(s.postings.reduce((a, p) => a + p.amountMinor, 0)).toBe(0);
  });

  it('rejects invalid inputs and over-refunds', () => {
    expect(() => settle({ rideId: 'x', fareMinor: 10.5, commissionRate: 0.1 })).toThrow();
    expect(() => settle({ rideId: 'x', fareMinor: 100, commissionRate: 0.9 })).toThrow();
    expect(validateRefund(100000, 60000, 50000)).toMatch(/exceeds/);
    expect(validateRefund(100000, 60000, 40000)).toBeNull();
  });
});

describe('J-Tokens (PRD §42) & referrals', () => {
  it('only settled, non-blocked rides qualify', () => {
    expect(qualifies('settled', null)).toBe(true);
    expect(qualifies('settled', 'review')).toBe(true);
    expect(qualifies('settled', 'block')).toBe(false);
    expect(qualifies('customer_cancelled', null)).toBe(false);
    expect(qualifies('payment_failed', null)).toBe(false);
  });

  it('issues the reward exactly once when crossing each 100,000 milestone', () => {
    expect(milestonesReached(99999, 100000, 100000)).toEqual([1]);
    expect(milestonesReached(100000, 100001, 100000)).toEqual([]);
    expect(milestonesReached(99998, 99999, 100000)).toEqual([]);
    expect(milestonesReached(199999, 200000, 100000)).toEqual([2]);
    expect(milestonesReached(5, 5, 100000)).toEqual([]);
    expect(tokensToNextMilestone(99999, 100000)).toBe(1);
  });

  it('blocks self-referral patterns', () => {
    expect(referralEligible(true, false, false)).toBe(true);
    expect(referralEligible(true, true, false)).toBe(false);
    expect(referralEligible(false, false, false)).toBe(false);
  });
});

describe('corporate policy', () => {
  const policy: TravelPolicy = { allowedCategories: ['jgo', 'comfort'], maxFarePerRideMinor: 1000000, monthlyBudgetPerEmployeeMinor: 5000000, allowedHours: { start: 6, end: 22 }, allowedWeekdays: [1, 2, 3, 4, 5], approvalRequiredAboveMinor: 800000 };
  const ctx = { category: 'jgo' as const, fareMinor: 300000, employeeSpentThisMonthMinor: 0, departmentRemainingBudgetMinor: 10000000, localHour: 9, weekday: 3 };

  it('allows in-policy rides', () => expect(evaluatePolicy(policy, ctx).decision).toBe('allow'));
  it('denies disallowed categories and exhausted budgets', () => {
    expect(evaluatePolicy(policy, { ...ctx, category: 'prime' }).decision).toBe('deny');
    expect(evaluatePolicy(policy, { ...ctx, departmentRemainingBudgetMinor: 100 }).decision).toBe('deny');
  });
  it('requires approval for exceptions', () => {
    expect(evaluatePolicy(policy, { ...ctx, localHour: 23 }).decision).toBe('needs_approval');
    expect(evaluatePolicy(policy, { ...ctx, weekday: 0 }).decision).toBe('needs_approval');
    expect(evaluatePolicy(policy, { ...ctx, fareMinor: 900000 }).decision).toBe('needs_approval');
    expect(evaluatePolicy(policy, { ...ctx, employeeSpentThisMonthMinor: 4900000 }).decision).toBe('needs_approval');
  });
  it('handles overnight hour windows', () => {
    expect(evaluatePolicy({ ...policy, allowedHours: { start: 20, end: 4 } }, { ...ctx, localHour: 2 }).decision).toBe('allow');
  });
});

describe('risk, RBAC, RoutePass, dispatch', () => {
  it('scores risk into allow / review / block', () => {
    const base = { accountAgeHours: 500, failedPaymentsLast24h: 0, distinctCardsLast7d: 1, ridesCancelledLast24h: 0, gpsSpeedAnomaly: false, deviceSharedWithBannedAccount: false, promoRedemptionsSameDevice: 0, driverAndRiderSameDevice: false };
    expect(assessRisk(base).action).toBe('allow');
    expect(assessRisk({ ...base, gpsSpeedAnomaly: true, ridesCancelledLast24h: 6 }).action).toBe('review');
    expect(assessRisk({ ...base, deviceSharedWithBannedAccount: true }).action).toBe('block');
  });

  it('enforces RBAC and four-eyes approval', () => {
    expect(can('customer', 'refund:issue')).toBe(false);
    expect(can('finance_admin', 'refund:issue')).toBe(true);
    expect(can('driver', 'ride:accept')).toBe(true);
    expect(canApproveConfigChange('super_admin', 'u1', 'u1')).toBe(false);
    expect(canApproveConfigChange('super_admin', 'u2', 'u1')).toBe(true);
  });

  it('prices RoutePass bundles below single fares and matches routes by radius', () => {
    const p = routePassPrice(ROUTEPASS_PLANS[1], 350000);
    expect(p.perTripMinor).toBeLessThan(350000);
    expect(p.savingsMinor).toBeGreaterThan(0);
    const route = { pickup: { lat: 6.4474, lng: 3.4723 }, destination: { lat: 6.4281, lng: 3.4219 } };
    expect(matchesRoute(route, { pickup: { lat: 6.448, lng: 3.473 }, destination: { lat: 6.4285, lng: 3.4222 } })).toBe(true);
    expect(matchesRoute(route, { pickup: { lat: 6.5833, lng: 3.35 }, destination: route.destination })).toBe(false);
  });

  it('only dispatches to eligible nearby drivers, nearest first', () => {
    const d = (id: string, lat: number, over: Partial<DriverCandidate> = {}): DriverCandidate => ({ driverId: id, status: 'active', online: true, onTrip: false, categories: ['jgo'], location: { lat, lng: 3.47 }, rating: 4.9, acceptanceRate: 0.95, documentsValid: true, ...over });
    const ranked = rankDrivers({ lat: 6.447, lng: 3.47 }, 'jgo', [
      d('far', 6.47), d('near', 6.448), d('suspended', 6.447, { status: 'suspended' }), d('expired', 6.447, { documentsValid: false }), d('busy', 6.447, { onTrip: true }), d('wrongcat', 6.447, { categories: ['prime'] }), d('outside', 6.6),
    ]);
    expect(ranked.map(r => r.driverId)).toEqual(['near', 'far']);
  });
});

describe('business rule acceptance (PRD §100)', () => {
  it('commission: ₦10,000 fare → ₦1,000 commission, ₦9,000 driver, no second VAT', () => {
    const r = settle({ rideId: 'acc', fareMinor: 1000000, commissionRate: 0.1 });
    expect(r.platformCommissionMinor).toBe(100000);
    expect(r.driverEarningsMinor).toBe(900000);
    expect(r.customerChargedMinor).toBe(1000000);
  });
  it('RoutePass: ₦3,000 normal fare at 10% → ₦2,700 per trip', () => {
    expect(routePassPrice(ROUTEPASS_PLANS[0], 300000).perTripMinor).toBe(270000);
  });
  it('negotiation: ₦5,500 driver offer on a ₦5,000 quote is within limits', () => {
    const q = { ...quoteFare({ distanceKm: 8, durationMinutes: 20, category: 'jgo' }), negotiationRange: { minMinor: 425000, maxMinor: 750000 } };
    expect(validateOffer(550000, q).ok).toBe(true);
  });
});

describe('GPS & webhooks', () => {
  it('rejects impossible travel and invalid coordinates', () => {
    const prev = { lat: 6.4474, lng: 3.4723, at: 0 };
    expect(checkFix({ lat: 6.4480, lng: 3.4730, at: 5000 }, prev).ok).toBe(true);
    expect(checkFix({ lat: 6.5833, lng: 3.35, at: 5000 }, prev)).toEqual({ ok: false, reason: 'impossible_travel' });
    expect(checkFix({ lat: 95, lng: 3, at: 1 }, null)).toEqual({ ok: false, reason: 'invalid_coordinates' });
  });
  it('verifies Paystack webhook signatures', () => {
    const p = new PaystackProvider('sk_test_x');
    const body = '{"event":"charge.success"}';
    const sig = createHmac('sha512', 'sk_test_x').update(body).digest('hex');
    expect(p.verifyWebhook(body, sig)).toBe(true);
    expect(p.verifyWebhook(body, 'f'.repeat(128))).toBe(false);
    expect(p.verifyWebhook(body, null)).toBe(false);
  });
});
