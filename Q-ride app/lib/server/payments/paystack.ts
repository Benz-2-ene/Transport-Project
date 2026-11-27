import { createHmac, timingSafeEqual } from 'crypto';
import type { InitializeInput, PaymentProvider, TransferInput, VerifyResult } from './provider';

const BASE = 'https://api.paystack.co';

/** Paystack adapter. Amounts are already in minor units (kobo), which is what Paystack expects. */
export class PaystackProvider implements PaymentProvider {
  readonly name = 'paystack';
  constructor(private secretKey: string) {}

  private async call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(BASE + path, { ...init, headers: { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) }, cache: 'no-store' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.status === false) throw new Error(`Paystack ${path}: ${json.message ?? res.status}`);
    return json.data as T;
  }

  async initialize(i: InitializeInput) {
    const d = await this.call<{ authorization_url: string; reference: string }>('/transaction/initialize', {
      method: 'POST', body: JSON.stringify({ reference: i.reference, amount: i.amountMinor, currency: i.currency, email: i.email, callback_url: i.callbackUrl, metadata: i.metadata }),
    });
    return { authorizationUrl: d.authorization_url, reference: d.reference };
  }

  async verify(reference: string): Promise<VerifyResult> {
    const d = await this.call<{ status: string; amount: number; currency: string }>(`/transaction/verify/${encodeURIComponent(reference)}`);
    return { status: d.status === 'success' ? 'success' : d.status === 'failed' || d.status === 'abandoned' ? 'failed' : 'pending', amountMinor: d.amount, currency: d.currency, raw: d };
  }

  verifyWebhook(rawBody: string, signature: string | null) {
    if (!signature) return false;
    const expected = createHmac('sha512', this.secretKey).update(rawBody).digest('hex');
    const a = Buffer.from(expected), b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async refund(reference: string, amountMinor: number) {
    const d = await this.call<{ status: string }>('/refund', { method: 'POST', body: JSON.stringify({ transaction: reference, amount: amountMinor }) });
    return { status: d.status };
  }

  async transfer(t: TransferInput) {
    const d = await this.call<{ status: string; transfer_code: string }>('/transfer', {
      method: 'POST', body: JSON.stringify({ source: 'balance', amount: t.amountMinor, currency: t.currency, recipient: t.recipientCode, reference: t.reference, reason: t.reason }),
    });
    return { status: d.status, transferCode: d.transfer_code };
  }

  async resolveAccount(accountNumber: string, bankCode: string) {
    const d = await this.call<{ account_name: string }>(`/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`);
    return { accountName: d.account_name };
  }

  async createRecipient(i: { name: string; accountNumber: string; bankCode: string; currency: string }) {
    const d = await this.call<{ recipient_code: string }>('/transferrecipient', { method: 'POST', body: JSON.stringify({ type: 'nuban', name: i.name, account_number: i.accountNumber, bank_code: i.bankCode, currency: i.currency }) });
    return { recipientCode: d.recipient_code };
  }

  async testConnection() {
    try { await this.call('/balance'); return { ok: true, message: 'Connected to Paystack' }; }
    catch (e) { return { ok: false, message: (e as Error).message }; }
  }
}
