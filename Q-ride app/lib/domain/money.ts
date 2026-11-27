/**
 * Money is always handled in integer minor units (e.g. kobo for NGN) on the server.
 * Floating point is never used for stored or settled amounts.
 */
export type Currency = 'NGN' | 'GHS' | 'KES' | 'USD';

export interface Money {
  amountMinor: number;
  currency: Currency;
}

const MINOR_UNITS: Record<Currency, number> = { NGN: 100, GHS: 100, KES: 100, USD: 100 };

export function assertMinor(value: number, label = 'amount'): number {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${label} must be an integer in minor units`);
  return value;
}

export function toMajor(amountMinor: number, currency: Currency): number {
  return amountMinor / MINOR_UNITS[currency];
}

/** Banker-safe rounding of a fractional minor amount to an integer (half away from zero). */
export function roundMinor(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value));
}

/** Rounds up to the nearest `step` minor units, e.g. 5000 kobo = ₦50 for friendlier fares. */
export function roundUpTo(amountMinor: number, step: number): number {
  return Math.ceil(amountMinor / step) * step;
}

export function formatMoney(amountMinor: number, currency: Currency = 'NGN', locale = 'en-NG'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(toMajor(amountMinor, currency));
}
