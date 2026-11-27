import { roundMinor } from './money';

/**
 * Commission & settlement engine. Commission is tax-inclusive by default:
 * no VAT is added on top unless a dated tax configuration requires it.
 * The three postings below MUST be written in a single DB transaction.
 */
export interface SettlementInput {
  rideId: string;
  fareMinor: number;
  commissionRate: number; // 0.10 = 10%
  promoDiscountMinor?: number; // funded by the platform, not the driver
  tipMinor?: number; // 100% to driver
  tollsMinor?: number; // pass-through to driver
}

export interface LedgerPosting {
  account: 'customer_payment' | 'driver_wallet' | 'platform_revenue' | 'platform_promo_expense';
  amountMinor: number;
  idempotencyKey: string;
}

export interface Settlement {
  grossFareMinor: number;
  platformCommissionMinor: number;
  driverEarningsMinor: number;
  customerChargedMinor: number;
  commissionTaxTreatment: 'inclusive';
  postings: LedgerPosting[];
}

export function settle(input: SettlementInput): Settlement {
  const { rideId, fareMinor, commissionRate } = input;
  if (!Number.isSafeInteger(fareMinor) || fareMinor < 0) throw new RangeError('fareMinor must be a non-negative integer');
  if (commissionRate < 0 || commissionRate > 0.5) throw new RangeError('commissionRate must be between 0 and 0.5');
  const promo = input.promoDiscountMinor ?? 0;
  const tip = input.tipMinor ?? 0;
  const tolls = input.tollsMinor ?? 0;

  // Commission is taken on the pre-promotion fare so drivers aren't penalised by platform promotions.
  const grossFareMinor = fareMinor + promo;
  const platformCommissionMinor = roundMinor(grossFareMinor * commissionRate);
  const driverEarningsMinor = grossFareMinor - platformCommissionMinor + tip + tolls;
  const customerChargedMinor = fareMinor + tip + tolls;

  const postings: LedgerPosting[] = [
    { account: 'customer_payment', amountMinor: -customerChargedMinor, idempotencyKey: `${rideId}:capture` },
    { account: 'driver_wallet', amountMinor: driverEarningsMinor, idempotencyKey: `${rideId}:driver_credit` },
    { account: 'platform_revenue', amountMinor: platformCommissionMinor, idempotencyKey: `${rideId}:commission` },
  ];
  if (promo > 0) postings.push({ account: 'platform_promo_expense', amountMinor: -promo, idempotencyKey: `${rideId}:promo` });

  const sum = postings.reduce((acc, p) => acc + p.amountMinor, 0);
  if (sum !== 0) throw new Error(`Unbalanced settlement for ${rideId}: ${sum}`);

  return { grossFareMinor, platformCommissionMinor, driverEarningsMinor, customerChargedMinor, commissionTaxTreatment: 'inclusive', postings };
}

/** Refunds may never exceed what was captured minus prior refunds. */
export function validateRefund(capturedMinor: number, alreadyRefundedMinor: number, requestedMinor: number): string | null {
  if (!Number.isSafeInteger(requestedMinor) || requestedMinor <= 0) return 'Refund must be a positive integer amount';
  if (alreadyRefundedMinor + requestedMinor > capturedMinor) return 'Refund exceeds the captured amount';
  return null;
}
