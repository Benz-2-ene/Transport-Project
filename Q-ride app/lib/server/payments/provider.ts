/** Payment abstraction (PRD §35). The ride engine only talks to this interface. */
export interface InitializeInput { reference: string; amountMinor: number; currency: string; email: string; callbackUrl: string; metadata: Record<string, unknown> }
export interface VerifyResult { status: 'success' | 'failed' | 'pending'; amountMinor: number; currency: string; raw: unknown }
export interface TransferInput { reference: string; amountMinor: number; currency: string; recipientCode: string; reason: string }

export interface PaymentProvider {
  readonly name: string;
  initialize(input: InitializeInput): Promise<{ authorizationUrl: string; reference: string }>;
  verify(reference: string): Promise<VerifyResult>;
  verifyWebhook(rawBody: string, signature: string | null): boolean;
  refund(reference: string, amountMinor: number): Promise<{ status: string }>;
  transfer(input: TransferInput): Promise<{ status: string; transferCode: string }>;
  resolveAccount(accountNumber: string, bankCode: string): Promise<{ accountName: string }>;
  createRecipient(input: { name: string; accountNumber: string; bankCode: string; currency: string }): Promise<{ recipientCode: string }>;
  testConnection(): Promise<{ ok: boolean; message: string }>;
}

export class PaymentNotConfiguredError extends Error {
  constructor() { super('No payment provider is configured. Add Paystack credentials in Admin → Integrations.'); }
}
