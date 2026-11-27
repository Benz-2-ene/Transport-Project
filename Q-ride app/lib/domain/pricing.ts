import { roundMinor, roundUpTo, type Currency } from './money';

/**
 * J'Ride Pricing Engine — server only.
 * Fare = max(minimum, (base + perKm·km + perMin·min) × surge) + bookingFee − discount
 * Surge is capped by city configuration, promotions are validated here, and negotiated
 * offers are bounded relative to the system quote.
 */
export type RideCategory = 'jgo' | 'comfort' | 'prime' | 'xl';

export interface CategoryRule {
  code: RideCategory;
  name: string;
  tagline: string;
  seats: number;
  baseMinor: number;
  perKmMinor: number;
  perMinuteMinor: number;
  minimumMinor: number;
  bookingFeeMinor: number;
}

export interface CityPricingConfig {
  cityCode: string;
  currency: Currency;
  surgeCap: number;
  roundingStepMinor: number;
  negotiation: { enabled: boolean; minRatio: number; maxRatio: number };
  pricingVersion: string;
  categories: Record<RideCategory, CategoryRule>;
}

/** Default Lagos configuration. In production this is loaded from jr_configuration_versions. */
export const LAGOS_PRICING: CityPricingConfig = {
  cityCode: 'LOS',
  currency: 'NGN',
  surgeCap: 2.5,
  roundingStepMinor: 5000,
  negotiation: { enabled: true, minRatio: 0.85, maxRatio: 1.5 },
  pricingVersion: '2026-11-26',
  categories: {
    jgo: { code: 'jgo', name: "J'Go", tagline: 'Everyday value', seats: 4, baseMinor: 70000, perKmMinor: 19000, perMinuteMinor: 4500, minimumMinor: 120000, bookingFeeMinor: 10000 },
    comfort: { code: 'comfort', name: "J'Comfort", tagline: 'Newer cars, extra legroom', seats: 4, baseMinor: 105000, perKmMinor: 27500, perMinuteMinor: 6500, minimumMinor: 190000, bookingFeeMinor: 15000 },
    prime: { code: 'prime', name: "J'Prime", tagline: 'Premium sedans, top drivers', seats: 4, baseMinor: 160000, perKmMinor: 39000, perMinuteMinor: 9000, minimumMinor: 280000, bookingFeeMinor: 20000 },
    xl: { code: 'xl', name: "J'XL", tagline: 'Room for six', seats: 6, baseMinor: 145000, perKmMinor: 34000, perMinuteMinor: 8000, minimumMinor: 250000, bookingFeeMinor: 20000 },
  },
};

export const RIDE_CATEGORIES = Object.keys(LAGOS_PRICING.categories) as RideCategory[];

export function isRideCategory(value: unknown): value is RideCategory {
  return typeof value === 'string' && (RIDE_CATEGORIES as string[]).includes(value);
}

export interface Promotion {
  code: string;
  kind: 'percent' | 'fixed';
  value: number; // percent (0-100) or fixed minor amount
  maxDiscountMinor: number;
  minFareMinor: number;
  validFrom: Date;
  validTo: Date;
  categories?: RideCategory[];
  active: boolean;
}

export interface QuoteInput {
  distanceKm: number;
  durationMinutes: number;
  category: RideCategory;
  surgeMultiplier?: number;
  promotion?: Promotion | null;
  now?: Date;
}

export interface FareQuote {
  currency: Currency;
  category: RideCategory;
  categoryName: string;
  distanceKm: number;
  durationMinutes: number;
  breakdown: { baseMinor: number; distanceMinor: number; timeMinor: number; surgeMinor: number; bookingFeeMinor: number; discountMinor: number };
  surgeMultiplier: number;
  fareMinor: number;
  promotionApplied: string | null;
  promotionRejectedReason: string | null;
  negotiationRange: { minMinor: number; maxMinor: number } | null;
  pricingVersion: string;
}

export class PricingError extends Error {}

export function validatePromotion(promo: Promotion, category: RideCategory, preDiscountMinor: number, now: Date): string | null {
  if (!promo.active) return 'Promotion is not active';
  if (now < promo.validFrom || now > promo.validTo) return 'Promotion has expired or has not started';
  if (promo.categories && !promo.categories.includes(category)) return 'Promotion does not apply to this ride type';
  if (preDiscountMinor < promo.minFareMinor) return 'Fare is below the promotion minimum';
  return null;
}

export function quoteFare(input: QuoteInput, config: CityPricingConfig = LAGOS_PRICING): FareQuote {
  const { distanceKm, durationMinutes, category } = input;
  if (!Number.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > 500) throw new PricingError('Distance must be between 0 and 500 km');
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0 || durationMinutes > 600) throw new PricingError('Duration must be between 0 and 600 minutes');
  const rule = config.categories[category];
  if (!rule) throw new PricingError('Unknown ride category');

  const surge = Math.min(config.surgeCap, Math.max(1, input.surgeMultiplier ?? 1));
  const distanceMinor = roundMinor(rule.perKmMinor * distanceKm);
  const timeMinor = roundMinor(rule.perMinuteMinor * durationMinutes);
  const metered = Math.max(rule.minimumMinor, rule.baseMinor + distanceMinor + timeMinor);
  const surged = roundMinor(metered * surge);
  const surgeMinor = surged - metered;
  const preDiscount = surged + rule.bookingFeeMinor;

  let discountMinor = 0;
  let promotionApplied: string | null = null;
  let promotionRejectedReason: string | null = null;
  if (input.promotion) {
    const reason = validatePromotion(input.promotion, category, preDiscount, input.now ?? new Date());
    if (reason) promotionRejectedReason = reason;
    else {
      const raw = input.promotion.kind === 'percent' ? roundMinor((preDiscount * input.promotion.value) / 100) : input.promotion.value;
      discountMinor = Math.min(raw, input.promotion.maxDiscountMinor, preDiscount - rule.minimumMinor);
      discountMinor = Math.max(0, discountMinor);
      promotionApplied = input.promotion.code;
    }
  }

  const fareMinor = roundUpTo(preDiscount - discountMinor, config.roundingStepMinor);
  const negotiationRange = config.negotiation.enabled
    ? { minMinor: Math.max(rule.minimumMinor, roundUpTo(fareMinor * config.negotiation.minRatio, config.roundingStepMinor)), maxMinor: roundUpTo(fareMinor * config.negotiation.maxRatio, config.roundingStepMinor) }
    : null;

  return {
    currency: config.currency,
    category,
    categoryName: rule.name,
    distanceKm,
    durationMinutes,
    breakdown: { baseMinor: rule.baseMinor, distanceMinor, timeMinor, surgeMinor, bookingFeeMinor: rule.bookingFeeMinor, discountMinor },
    surgeMultiplier: surge,
    fareMinor,
    promotionApplied,
    promotionRejectedReason,
    negotiationRange,
    pricingVersion: config.pricingVersion,
  };
}

/** Server-side guard for negotiated (offer/counter-offer) fares. */
export function validateOffer(offerMinor: number, quote: FareQuote): { ok: true } | { ok: false; reason: string } {
  if (!quote.negotiationRange) return { ok: false, reason: 'Negotiation is disabled in this city' };
  if (!Number.isSafeInteger(offerMinor)) return { ok: false, reason: 'Offer must be an integer minor amount' };
  if (offerMinor < quote.negotiationRange.minMinor) return { ok: false, reason: 'Offer is below the allowed minimum' };
  if (offerMinor > quote.negotiationRange.maxMinor) return { ok: false, reason: 'Offer is above the allowed maximum' };
  return { ok: true };
}
