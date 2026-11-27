import { getConfig } from './config';
import { requireDb } from './db';
import { balance, platformWallet, post, walletFor } from './ledger';
import { getPaymentProvider } from './payments';

/**
 * Driver withdrawals (PRD §40). The amount + fee leave the driver wallet when requested (held in payout
 * clearing), so the balance can never be withdrawn twice. Rejection or provider failure reverses the hold.
 */
export class WithdrawalError extends Error { constructor(message: string, readonly code: string) { super(message); } }

export async function requestWithdrawal(driverId: string, amountMinor: number, idempotencyKey: string) {
  const sb = requireDb();
  const rules = await getConfig('withdrawals');
  if (!Number.isSafeInteger(amountMinor) || amountMinor < rules.minMinor) throw new WithdrawalError(`Minimum withdrawal is ₦${rules.minMinor / 100}`, 'below_minimum');
  if (amountMinor > rules.maxMinor) throw new WithdrawalError(`Maximum withdrawal is ₦${rules.maxMinor / 100}`, 'above_maximum');

  const { data: existing } = await sb.from('jr_withdrawals').select('*').eq('idempotency_key', `${driverId}:${idempotencyKey}`).maybeSingle();
  if (existing) return existing;
  const { data: bank } = await sb.from('jr_bank_accounts').select('verified_at').eq('driver_id', driverId).maybeSingle();
  if (!bank?.verified_at) throw new WithdrawalError('Add and verify a bank account first.', 'bank_unverified');

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data: today } = await sb.from('jr_withdrawals').select('amount_minor').eq('driver_id', driverId).gte('created_at', since).not('status', 'in', '(rejected,failed)');
  if ((today ?? []).reduce((t, w) => t + Number(w.amount_minor), 0) + amountMinor > rules.dailyLimitMinor) throw new WithdrawalError('Daily withdrawal limit reached.', 'daily_limit');

  const wallet = await walletFor(driverId, 'driver');
  if ((await balance(wallet)) < amountMinor + rules.feeMinor) throw new WithdrawalError('Insufficient available balance.', 'insufficient_balance');

  const { data: w, error } = await sb.from('jr_withdrawals').insert({ driver_id: driverId, amount_minor: amountMinor, fee_minor: rules.feeMinor, idempotency_key: `${driverId}:${idempotencyKey}` }).select('*').single();
  if (error) throw error;
  try {
    await post(`withdrawal:${w.id}`, [
      { wallet_id: wallet, amount: -(amountMinor + rules.feeMinor), kind: 'withdrawal', key: 'driver', metadata: { withdrawalId: w.id } },
      { wallet_id: await platformWallet('payout_clearing'), amount: amountMinor, kind: 'withdrawal', key: 'clearing', metadata: { withdrawalId: w.id } },
      ...(rules.feeMinor ? [{ wallet_id: await platformWallet('revenue'), amount: rules.feeMinor, kind: 'withdrawal_fee', key: 'fee', metadata: { withdrawalId: w.id } }] : []),
    ]);
  } catch (e) {
    await sb.from('jr_withdrawals').update({ status: 'failed', failure_reason: 'insufficient_balance' }).eq('id', w.id);
    throw new WithdrawalError('Insufficient available balance.', 'insufficient_balance');
  }
  return w;
}

async function reverse(w: { id: string; driver_id: string; amount_minor: number; fee_minor: number }) {
  await post(`withdrawal_reversal:${w.id}`, [
    { wallet_id: await walletFor(w.driver_id, 'driver'), amount: Number(w.amount_minor) + Number(w.fee_minor), kind: 'withdrawal_reversal', key: 'driver', metadata: { withdrawalId: w.id } },
    { wallet_id: await platformWallet('payout_clearing'), amount: -Number(w.amount_minor), kind: 'withdrawal_reversal', key: 'clearing', metadata: { withdrawalId: w.id } },
    ...(Number(w.fee_minor) ? [{ wallet_id: await platformWallet('revenue'), amount: -Number(w.fee_minor), kind: 'withdrawal_reversal', key: 'fee', metadata: { withdrawalId: w.id } }] : []),
  ]);
}

async function settleOut(w: { id: string; amount_minor: number }) {
  await post(`withdrawal_paid:${w.id}`, [
    { wallet_id: await platformWallet('payout_clearing'), amount: -Number(w.amount_minor), kind: 'withdrawal', key: 'clearing', metadata: { withdrawalId: w.id } },
    { wallet_id: await platformWallet('payouts_settled'), amount: Number(w.amount_minor), kind: 'withdrawal', key: 'settled', metadata: { withdrawalId: w.id } },
  ]);
}

/** Admin decision. approve → provider transfer (processing) when configured; mark_completed for manual bank payouts. */
export async function decideWithdrawal(id: string, adminId: string, decision: 'approve' | 'reject' | 'mark_completed') {
  const sb = requireDb();
  const { data: w } = await sb.from('jr_withdrawals').select('*').eq('id', id).single();
  if (!w) throw new WithdrawalError('Withdrawal not found.', 'not_found');
  if (w.driver_id === adminId) throw new WithdrawalError('You cannot decide your own withdrawal.', 'four_eyes');
  const move = async (from: string[], patch: Record<string, unknown>) => {
    const { data } = await sb.from('jr_withdrawals').update({ ...patch, decided_by: adminId, decided_at: new Date().toISOString() }).eq('id', id).in('status', from).select('*');
    if (!data?.length) throw new WithdrawalError(`Withdrawal is ${w.status}.`, 'invalid_state');
    return data[0];
  };

  if (decision === 'reject') { const r = await move(['pending'], { status: 'rejected' }); await reverse(w); return r; }
  if (decision === 'mark_completed') { const r = await move(['approved', 'processing'], { status: 'completed' }); await settleOut(w); return r; }

  const approved = await move(['pending'], { status: 'approved' });
  const provider = await getPaymentProvider();
  const { data: bank } = await sb.from('jr_bank_accounts').select('recipient_code').eq('driver_id', w.driver_id).single();
  if (!provider || !bank?.recipient_code) return approved; // paid manually, then marked completed
  try {
    const reference = `jrw_${w.id.replace(/-/g, '')}`;
    await provider.transfer({ reference, amountMinor: Number(w.amount_minor), currency: w.currency, recipientCode: bank.recipient_code, reason: 'J’Ride earnings withdrawal' });
    const { data } = await sb.from('jr_withdrawals').update({ status: 'processing', provider_reference: reference }).eq('id', id).select('*').single();
    return data;
  } catch (e) {
    const { data } = await sb.from('jr_withdrawals').update({ status: 'failed', failure_reason: (e as Error).message.slice(0, 200) }).eq('id', id).select('*').single();
    await reverse(w);
    return data;
  }
}

/** Provider transfer webhook outcome. */
export async function onTransferResult(reference: string, success: boolean, reason?: string) {
  const sb = requireDb();
  const { data: w } = await sb.from('jr_withdrawals').select('*').eq('provider_reference', reference).maybeSingle();
  if (!w || w.status !== 'processing') return;
  const { data } = await sb.from('jr_withdrawals').update({ status: success ? 'completed' : 'failed', failure_reason: success ? null : reason ?? 'transfer_failed' }).eq('id', w.id).eq('status', 'processing').select('id');
  if (!data?.length) return;
  if (success) await settleOut(w); else await reverse(w);
}
