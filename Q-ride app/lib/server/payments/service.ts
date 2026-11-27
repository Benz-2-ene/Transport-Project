import { requireDb } from '../db';
import { platformWallet, post, walletFor } from '../ledger';
import { rides, type RideRecord } from '../ride-repository';
import { nextStatus } from '../../domain/ride-state';
import { requirePaymentProvider } from './index';

async function begin(purpose: 'ride' | 'wallet_topup', reference: string, amountMinor: number, currency: string, email: string, callbackBase: string, rideId: string | null, profileId: string) {
  const provider = await requirePaymentProvider();
  const { error } = await requireDb().from('jr_payment_attempts').insert({
    ride_id: rideId, profile_id: profileId, purpose, provider: provider.name, provider_reference: reference, amount_minor: amountMinor, currency, state: 'created',
  });
  if (error && error.code !== '23505') throw error;
  return provider.initialize({ reference, amountMinor, currency, email, callbackUrl: `${callbackBase}/api/v1/payments/verify`, metadata: { purpose, rideId } });
}

/** Card ride: the ride waits in `quoted` until payment is verified server-side (PRD §36). */
export function startCardPayment(ride: RideRecord, email: string, callbackBase: string) {
  return begin('ride', `jr_${ride.id.replace(/-/g, '')}`, ride.agreedFareMinor, ride.quote.currency, email, callbackBase, ride.id, ride.customerId);
}

/** Customer wallet top-up by card (PRD §41). */
export function startWalletTopup(profileId: string, amountMinor: number, currency: string, email: string, callbackBase: string, idempotencyKey: string) {
  return begin('wallet_topup', `jrt_${idempotencyKey}`.slice(0, 90), amountMinor, currency, email, callbackBase, null, profileId);
}

/**
 * Idempotent: verifies with the provider's server API (never the browser), checks the amount,
 * marks the attempt captured, then releases the ride to dispatch or credits the wallet.
 */
export async function confirmPayment(reference: string): Promise<{ rideId: string | null; purpose: string; status: 'success' | 'failed' | 'pending' }> {
  const sb = requireDb();
  const { data: a, error } = await sb.from('jr_payment_attempts').select('id, ride_id, profile_id, purpose, amount_minor, currency, state').eq('provider_reference', reference).single();
  if (error || !a) throw new Error('Unknown payment reference');
  const out = (status: 'success' | 'failed' | 'pending') => ({ rideId: a.ride_id as string | null, purpose: a.purpose as string, status });
  if (a.state === 'captured') return out('success');

  const result = await (await requirePaymentProvider()).verify(reference);
  if (result.status === 'pending') return out('pending');
  const ok = result.status === 'success' && result.amountMinor === Number(a.amount_minor) && result.currency === a.currency;
  const { data: updated } = await sb.from('jr_payment_attempts')
    .update({ state: ok ? 'captured' : 'failed', raw_event: result.raw as object, updated_at: new Date().toISOString() })
    .eq('id', a.id).neq('state', 'captured').select('id');
  if (!ok) return out('failed');
  if (!updated?.length) return out('success'); // processed concurrently

  if (a.purpose === 'wallet_topup') {
    await post(`topup:${reference}`, [
      { wallet_id: await walletFor(a.profile_id, 'customer', a.currency), amount: Number(a.amount_minor), kind: 'wallet_topup', key: 'wallet', metadata: { reference } },
      { wallet_id: await platformWallet('customer_payments', a.currency), amount: -Number(a.amount_minor), kind: 'wallet_topup', key: 'clearing', metadata: { reference } },
    ]);
  } else if (a.ride_id) {
    const ride = await rides.get(a.ride_id);
    if (ride && ride.status === 'quoted') {
      ride.status = nextStatus(ride.status, 'payment_authorized', 'system');
      ride.events.push({ action: 'payment_authorized', status: ride.status, actorId: '', at: new Date().toISOString(), idempotencyKey: `pay_${reference}` });
      await rides.save(ride);
    }
  }
  return out('success');
}
