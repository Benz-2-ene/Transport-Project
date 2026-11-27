import { settle, type Settlement } from '../domain/settlement';
import { nextStatus, type RideAction } from '../domain/ride-state';
import { milestonesReached, qualifies } from '../domain/rewards';
import { getConfig } from './config';
import { requireDb } from './db';
import { balance, InsufficientBalanceError, platformWallet, post, walletFor, type Entry } from './ledger';
import { rides, type RideRecord } from './ride-repository';

async function step(ride: RideRecord, action: RideAction, key: string) {
  ride.status = nextStatus(ride.status, action, 'system');
  ride.events.push({ action, status: ride.status, actorId: '', at: new Date().toISOString(), idempotencyKey: `${key}_${ride.id}` });
  await rides.save(ride);
}

/** Debits for the customer's side of the fare, by payment method (PRD §36, §48). */
async function customerSide(ride: RideRecord, amount: number, currency: string): Promise<Entry[]> {
  const base = { kind: 'payment_capture', ride_id: ride.id };
  switch (ride.paymentMethod) {
    case 'card': {
      const { data } = await requireDb().from('jr_payment_attempts').select('state').eq('ride_id', ride.id).eq('state', 'captured').limit(1);
      if (!data?.length) throw new InsufficientBalanceError();
      return [{ ...base, wallet_id: await platformWallet('customer_payments', currency), amount: -amount, key: 'customer' }];
    }
    case 'cash': // the driver already holds the cash, so the driver wallet carries it (commission becomes owed)
      return [{ ...base, wallet_id: await walletFor(ride.driverId!, 'driver', currency), amount: -amount, key: 'cash_collected', allow_negative: true }];
    case 'corporate':
      return [{ ...base, wallet_id: await platformWallet('corporate_receivable', currency), amount: -amount, key: 'corporate_receivable', metadata: { corporateId: ride.corporateId } }];
    case 'wallet': { // reward credit is used first, then the cash wallet
      const reward = await walletFor(ride.customerId, 'customer_reward', currency);
      const fromReward = Math.min(amount, Math.max(0, await balance(reward)));
      const out: Entry[] = [];
      if (fromReward > 0) out.push({ wallet_id: reward, amount: -fromReward, kind: 'wallet_payment', key: 'reward_wallet', ride_id: ride.id });
      if (amount - fromReward > 0) out.push({ wallet_id: await walletFor(ride.customerId, 'customer', currency), amount: -(amount - fromReward), kind: 'wallet_payment', key: 'cash_wallet', ride_id: ride.id });
      return out;
    }
  }
}

/**
 * TRIP_COMPLETED → PAYMENT_PROCESSING → PAYMENT_COMPLETED → SETTLED.
 * Payment debit, driver credit, commission and promotion cost post as one atomic ledger group.
 */
export async function processCompletedRide(ride: RideRecord): Promise<{ settlement?: Settlement; tokensEarned: number; milestones: number[] }> {
  await step(ride, 'process_payment', 'pay');
  const currency = ride.quote.currency;
  const { rate } = await getConfig('commission', new Date(ride.createdAt)); // rule in force when the ride was booked
  const s = settle({ rideId: ride.id, fareMinor: ride.agreedFareMinor, commissionRate: rate, promoDiscountMinor: ride.quote.breakdown.discountMinor });

  try {
    const entries: Entry[] = [
      ...(await customerSide(ride, s.customerChargedMinor, currency)),
      { wallet_id: await walletFor(ride.driverId!, 'driver', currency), amount: s.driverEarningsMinor, kind: 'ride_credit', key: 'driver_credit', ride_id: ride.id },
      { wallet_id: await platformWallet('revenue', currency), amount: s.platformCommissionMinor, kind: 'commission_debit', key: 'commission', ride_id: ride.id, metadata: { rate, taxTreatment: s.commissionTaxTreatment } },
    ];
    const promo = s.grossFareMinor - ride.agreedFareMinor;
    if (promo > 0) entries.push({ wallet_id: await platformWallet('promo_expense', currency), amount: -promo, kind: 'adjustment', key: 'promo', ride_id: ride.id });
    await post(`ride:${ride.id}`, entries);
  } catch (e) {
    if (!(e instanceof InsufficientBalanceError)) throw e;
    await step(ride, 'fail_payment', 'payfail');
    return { tokensEarned: 0, milestones: [] };
  }

  await step(ride, 'payment_succeeded', 'paid');
  await step(ride, 'settle', 'settled');
  return { settlement: s, ...(await awardTokens(ride)) };
}

/** J-Token issuance (PRD §42): once per settled ride; milestone reward credit exactly once per milestone. */
export async function awardTokens(ride: RideRecord): Promise<{ tokensEarned: number; milestones: number[] }> {
  const sb = requireDb();
  const rules = await getConfig('tokens');
  const { data: risk } = await sb.from('jr_risk_assessments').select('action').eq('subject_type', 'profile').eq('subject_id', ride.customerId).order('created_at', { ascending: false }).limit(1);
  if (!qualifies(ride.status, (risk?.[0]?.action as 'allow' | 'review' | 'block') ?? null)) return { tokensEarned: 0, milestones: [] };

  const { error } = await sb.from('jr_token_ledger').insert({ customer_id: ride.customerId, ride_id: ride.id, amount: rules.perRide, reason: 'qualifying_ride', idempotency_key: `ride:${ride.id}` });
  if (error?.code === '23505') return { tokensEarned: 0, milestones: [] };
  if (error) throw error;

  const after = await tokenBalance(ride.customerId);
  const reached = milestonesReached(after - rules.perRide, after, rules.threshold);
  for (const n of reached) {
    await post(`milestone:${ride.customerId}:${n}`, [
      { wallet_id: await walletFor(ride.customerId, 'customer_reward', ride.quote.currency), amount: rules.rewardMinor, kind: 'reward_credit', key: 'reward', metadata: { milestone: n, threshold: rules.threshold } },
      { wallet_id: await platformWallet('rewards_expense', ride.quote.currency), amount: -rules.rewardMinor, kind: 'reward_credit', key: 'expense', metadata: { milestone: n } },
    ]);
  }
  return { tokensEarned: rules.perRide, milestones: reached };
}

export async function tokenBalance(customerId: string): Promise<number> {
  const { data, error } = await requireDb().rpc('jr_token_balance', { p_customer: customerId });
  if (error) throw error;
  return Number(data ?? 0);
}
