import { LAGOS_PRICING, PricingError, RIDE_CATEGORIES, isRideCategory, quoteFare } from '../../../../lib/domain/pricing';
import { apiError, clientKey, ok, rateLimit, readJson } from '../../../../lib/server/http';
import { findPromotion } from '../../../../lib/server/promotions';
import { ROUTEPASS_PLANS, routePassPrice } from '../../../../lib/domain/routepass';

/**
 * POST /api/v1/fare-estimate
 * Body: { distanceKm, durationMinutes, category?, promoCode? }
 * Returns a quote per category (or one category). Surge comes from server-side
 * demand signals, never from the client.
 */
export async function POST(request: Request) {
  if (!rateLimit(`quote:${clientKey(request)}`, 120)) return apiError(429, 'rate_limited', 'Too many quote requests. Try again shortly.');
  const body = await readJson(request);
  if (!body) return apiError(400, 'invalid_json', 'Request body must be a JSON object.');

  const distanceKm = Number(body.distanceKm);
  const durationMinutes = Number(body.durationMinutes);
  if (body.category !== undefined && !isRideCategory(body.category)) return apiError(422, 'invalid_category', 'Unknown ride category.');

  const promotion = await findPromotion(body.promoCode);
  if (body.promoCode && !promotion) return apiError(422, 'invalid_promotion', 'That promo code is not valid.');

  const surgeMultiplier = currentSurge();
  const categories = body.category ? [body.category as (typeof RIDE_CATEGORIES)[number]] : RIDE_CATEGORIES;
  try {
    const quotes = categories.map(category => ({
      ...quoteFare({ distanceKm, durationMinutes, category, surgeMultiplier, promotion }),
      tagline: LAGOS_PRICING.categories[category].tagline,
      seats: LAGOS_PRICING.categories[category].seats,
    }));
    // RoutePass offers are priced from the un-surged, un-discounted J'Go fare for this route.
    const routePass = body.includeRoutePass
      ? ROUTEPASS_PLANS.map(plan => ({ ...plan, ...routePassPrice(plan, quoteFare({ distanceKm, durationMinutes, category: 'jgo' }).fareMinor) }))
      : undefined;
    return ok({ quotes, routePass, quotedAt: new Date().toISOString(), validForSeconds: 120 });
  } catch (error) {
    if (error instanceof PricingError) return apiError(422, 'invalid_trip', error.message);
    return apiError(500, 'internal', 'Could not calculate a fare.');
  }
}

/** Placeholder for the demand/supply surge service (driver supply vs open requests per H3 cell). */
function currentSurge(): number {
  return 1;
}
