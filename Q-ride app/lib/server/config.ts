import { db } from './db';

/**
 * Platform configuration (PRD §60, §65). Defaults live here; administrators override them with
 * dated, four-eyes-approved versions in jr_configuration_versions. The version effective at a
 * given time is used, so historical transactions keep the rule that applied when they happened.
 */
export const CONFIG_DEFAULTS = {
  commission: { rate: 0.1, taxTreatment: 'inclusive' as 'inclusive' | 'exclusive', vatRate: 0 },
  tripPin: { required: true },
  cancellation: { feeMinor: 50000, graceMinutes: 3 },
  dispatch: { radiusMeters: 5000, offerTimeoutSeconds: 20 },
  tokens: { perRide: 1, threshold: 100000, rewardMinor: 1000000 },
  withdrawals: { minMinor: 100000, maxMinor: 50000000, feeMinor: 5000, dailyLimitMinor: 100000000 },
  waiting: { freeMinutes: 5, perMinuteMinor: 2000 },
};

export type ConfigKey = keyof typeof CONFIG_DEFAULTS;
export type ConfigValue<K extends ConfigKey> = (typeof CONFIG_DEFAULTS)[K];

export const CONFIG_DESCRIPTIONS: Record<ConfigKey, { label: string; keywords: string }> = {
  commission: { label: 'Commission rate and tax treatment', keywords: 'commission rate rules tax vat treatment effective dates finance' },
  tripPin: { label: 'Trip PIN verification', keywords: 'trip pin verification safety start mandatory' },
  cancellation: { label: 'Cancellation fee and grace period', keywords: 'cancellation fee grace penalty refund' },
  dispatch: { label: 'Dispatch radius and offer timeout', keywords: 'dispatch radius timeout matching drivers' },
  tokens: { label: 'J-Tokens per ride, threshold and reward', keywords: 'tokens rewards loyalty threshold milestone j-token' },
  withdrawals: { label: 'Driver withdrawal limits and fee', keywords: 'withdrawal payout minimum maximum fee daily limit wallet' },
  waiting: { label: 'Free waiting time and per-minute charge', keywords: 'waiting time fee per minute free' },
};

export async function getConfig<K extends ConfigKey>(key: K, at: Date = new Date()): Promise<ConfigValue<K>> {
  const sb = db();
  if (!sb) return CONFIG_DEFAULTS[key];
  const iso = at.toISOString();
  const { data } = await sb.from('jr_configuration_versions').select('value')
    .eq('key', key).not('approved_by', 'is', null).lte('effective_from', iso)
    .or(`effective_to.is.null,effective_to.gt.${iso}`)
    .order('effective_from', { ascending: false }).limit(1);
  return { ...CONFIG_DEFAULTS[key], ...((data?.[0]?.value as object) ?? {}) } as ConfigValue<K>;
}

const RANGES: Partial<Record<string, [number, number]>> = {
  'commission.rate': [0, 0.5], 'commission.vatRate': [0, 0.5], 'tokens.perRide': [1, 1000], 'tokens.threshold': [1, 10_000_000],
  'dispatch.radiusMeters': [500, 50000], 'dispatch.offerTimeoutSeconds': [5, 120], 'cancellation.graceMinutes': [0, 60], 'waiting.freeMinutes': [0, 60],
};

/** Server-side validation of a proposed configuration value: known fields, same types, sane ranges. */
export function validateConfigValue(key: string, value: unknown): string | null {
  if (!(key in CONFIG_DEFAULTS)) return 'Unknown configuration key';
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'Value must be an object';
  const defaults = CONFIG_DEFAULTS[key as ConfigKey] as Record<string, unknown>;
  for (const [field, v] of Object.entries(value)) {
    if (!(field in defaults)) return `Unknown field ${field}`;
    if (typeof v !== typeof defaults[field]) return `${field} must be a ${typeof defaults[field]}`;
    if (typeof v === 'number') {
      if (!Number.isFinite(v) || v < 0) return `${field} must be a non-negative number`;
      if (field.endsWith('Minor') && !Number.isSafeInteger(v)) return `${field} must be a whole amount in kobo`;
      const r = RANGES[`${key}.${field}`];
      if (r && (v < r[0] || v > r[1])) return `${field} must be between ${r[0]} and ${r[1]}`;
    }
  }
  if (key === 'commission' && 'taxTreatment' in value && !['inclusive', 'exclusive'].includes((value as { taxTreatment: string }).taxTreatment)) return 'taxTreatment must be inclusive or exclusive';
  if (key === 'withdrawals') {
    const m = { ...defaults, ...value } as { minMinor: number; maxMinor: number };
    if (m.minMinor > m.maxMinor) return 'minMinor cannot exceed maxMinor';
  }
  return null;
}
