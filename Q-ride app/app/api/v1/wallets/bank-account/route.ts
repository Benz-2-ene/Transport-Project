import { can } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { requireDb } from '../../../../../lib/server/db';
import { apiError, ok, rateLimit, readJson } from '../../../../../lib/server/http';
import { getPaymentProvider } from '../../../../../lib/server/payments';

/** POST /api/v1/wallets/bank-account — verify and save the driver's payout account via the provider (PRD §40). */
export async function POST(request: Request) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  if (!can(actor.role, 'ride:accept')) return apiError(403, 'forbidden', 'Only drivers can add a payout account.');
  if (!rateLimit(`bank:${actor.userId}`, 5)) return apiError(429, 'rate_limited', 'Too many attempts.');
  const b = await readJson(request);
  const accountNumber = String(b?.accountNumber ?? ''), bankCode = String(b?.bankCode ?? '');
  if (!/^\d{10}$/.test(accountNumber) || !/^\d{3,6}$/.test(bankCode)) return apiError(422, 'invalid_account', 'Enter a 10-digit account number and a valid bank code.');
  const provider = await getPaymentProvider();
  if (!provider) return apiError(422, 'payment_not_configured', 'Bank verification is not available yet.');
  try {
    const { accountName } = await provider.resolveAccount(accountNumber, bankCode);
    const { recipientCode } = await provider.createRecipient({ name: accountName, accountNumber, bankCode, currency: 'NGN' });
    const row = { driver_id: actor.userId, bank_code: bankCode, account_last4: accountNumber.slice(-4), account_name: accountName, recipient_code: recipientCode, verified_at: new Date().toISOString() };
    const { error } = await requireDb().from('jr_bank_accounts').upsert(row);
    if (error) throw error;
    return ok({ bankAccount: { bankCode, accountLast4: row.account_last4, accountName } });
  } catch (e) { return apiError(422, 'verification_failed', 'We could not verify that account.', (e as Error).message); }
}
