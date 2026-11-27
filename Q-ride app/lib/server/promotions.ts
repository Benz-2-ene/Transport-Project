import type { Promotion } from '../domain/pricing';

/** Promotion catalogue lookup. Production reads jr_promotions; codes are matched case-insensitively. */
const CATALOGUE: Promotion[] = [
  { code: 'WELCOME20', kind: 'percent', value: 20, maxDiscountMinor: 100000, minFareMinor: 150000, validFrom: new Date('2026-01-01'), validTo: new Date('2027-12-31'), active: true },
  { code: 'PRIME500', kind: 'fixed', value: 50000, maxDiscountMinor: 50000, minFareMinor: 300000, validFrom: new Date('2026-01-01'), validTo: new Date('2027-12-31'), categories: ['prime'], active: true },
];

export async function findPromotion(code: unknown): Promise<Promotion | null> {
  if (typeof code !== 'string' || !code.trim()) return null;
  return CATALOGUE.find(p => p.code === code.trim().toUpperCase()) ?? null;
}
