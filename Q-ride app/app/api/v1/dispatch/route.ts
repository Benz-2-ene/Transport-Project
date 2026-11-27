import { can } from '../../../../lib/domain/rbac';
import { resolveActor } from '../../../../lib/server/actor';
import { apiError, ok } from '../../../../lib/server/http';
import { rides } from '../../../../lib/server/ride-repository';
import { settle } from '../../../../lib/domain/settlement';
import { getConfig } from '../../../../lib/server/config';

/**
 * GET /api/v1/dispatch — open ride offers for an approved, online driver.
 * Production: offers are pushed over WebSocket to the drivers ranked by `rankDrivers`,
 * one wave at a time; this polling endpoint is the fallback channel.
 * Rider contact details are never included — only pickup area, destination and fare.
 */
export async function GET(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'ride:accept')) return apiError(403, 'forbidden', 'Only approved drivers receive ride offers.');
  const { rate } = await getConfig('commission');
  const open = (await rides.listOpen()).filter(r => r.customerId !== actor.userId);
  return ok({
    offers: open.map(r => ({
      id: r.id,
      category: r.quote.categoryName,
      pickup: r.pickup.label,
      destination: r.destination.label,
      distanceKm: r.quote.distanceKm,
      durationMinutes: r.quote.durationMinutes,
      fareMinor: r.agreedFareMinor,
      driverEarningsMinor: settle({ rideId: r.id, fareMinor: r.agreedFareMinor, commissionRate: rate, promoDiscountMinor: r.quote.breakdown.discountMinor }).driverEarningsMinor,
      paymentMethod: r.paymentMethod,
      createdAt: r.createdAt,
    })),
  });
}
