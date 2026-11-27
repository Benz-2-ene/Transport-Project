import { requireDb } from './db';

/** Immutable double-entry ledger access (PRD §38–39, §70). All postings go through the atomic jr_post_ledger function. */
export type PlatformAccount = 'revenue' | 'customer_payments' | 'promo_expense' | 'rewards_expense' | 'corporate_receivable' | 'payout_clearing' | 'payouts_settled';
export type WalletType = 'driver' | 'customer' | 'customer_reward';

export interface Entry { wallet_id: string; amount: number; kind: string; key: string; ride_id?: string; allow_negative?: boolean; metadata?: Record<string, unknown> }

export class InsufficientBalanceError extends Error { constructor() { super('Insufficient wallet balance'); } }

const platformIds = new Map<string, string>();

export async function platformWallet(label: PlatformAccount, currency = 'NGN'): Promise<string> {
  const k = `${label}:${currency}`;
  if (!platformIds.has(k)) {
    const { data, error } = await requireDb().from('jr_wallets').select('id').is('owner_id', null).eq('label', label).eq('currency', currency).single();
    if (error) throw error;
    platformIds.set(k, data.id);
  }
  return platformIds.get(k)!;
}

export async function walletFor(ownerId: string, type: WalletType, currency = 'NGN'): Promise<string> {
  const { data, error } = await requireDb().rpc('jr_wallet_for', { p_owner: ownerId, p_type: type, p_currency: currency });
  if (error) throw error;
  return data as string;
}

/** Posts a balanced group of entries exactly once. Returns false if the group was already posted. */
export async function post(group: string, entries: Entry[]): Promise<boolean> {
  const { data, error } = await requireDb().rpc('jr_post_ledger', { p_group: group, p_entries: entries });
  if (error?.code === '23505') return false;
  if (error?.code === 'P0001') throw new InsufficientBalanceError();
  if (error) throw error;
  return data as boolean;
}

export async function balance(walletId: string): Promise<number> {
  const { data, error } = await requireDb().from('jr_wallets').select('available_minor').eq('id', walletId).single();
  if (error) throw error;
  return Number(data.available_minor);
}
