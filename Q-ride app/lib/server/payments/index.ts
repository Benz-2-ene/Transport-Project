import { PaystackProvider } from './paystack';
import { PaymentNotConfiguredError, type PaymentProvider } from './provider';
import { getIntegrationSecret } from '../integrations';

/** Resolves the active payment provider: Admin → Integrations first, then environment variables. */
export async function getPaymentProvider(): Promise<PaymentProvider | null> {
  const key = (await getIntegrationSecret('paystack', 'secretKey')) ?? process.env.PAYSTACK_SECRET_KEY;
  return key ? new PaystackProvider(key) : null;
}

export async function requirePaymentProvider(): Promise<PaymentProvider> {
  const p = await getPaymentProvider();
  if (!p) throw new PaymentNotConfiguredError();
  return p;
}
