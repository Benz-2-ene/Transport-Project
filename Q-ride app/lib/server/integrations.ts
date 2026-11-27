import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { db } from './db';

/** Credentials are AES-256-GCM encrypted at rest with APP_ENCRYPTION_KEY and only decrypted on the server. */
function key(): Buffer {
  const k = process.env.APP_ENCRYPTION_KEY;
  if (!k) throw new Error('APP_ENCRYPTION_KEY is not set');
  return createHash('sha256').update(k).digest();
}

export function encryptSecrets(values: Record<string, string>): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(values), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map(b => b.toString('base64')).join('.');
}

export function decryptSecrets(payload: string): Record<string, string> {
  const [iv, tag, enc] = payload.split('.').map(p => Buffer.from(p, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(enc), d.final()]).toString('utf8'));
}

export function mask(value: string): string {
  return value.length <= 4 ? '••••' : '••••••••••••' + value.slice(-4);
}

/** Returns a decrypted credential for an enabled integration, or null. */
export async function getIntegrationSecret(provider: string, field: string): Promise<string | null> {
  const sb = db();
  if (!sb || !process.env.APP_ENCRYPTION_KEY) return null;
  const { data } = await sb.from('jr_api_integrations').select('enabled, secrets').eq('provider', provider).maybeSingle();
  if (!data?.enabled || !data.secrets) return null;
  try { return decryptSecrets(data.secrets)[field] ?? null; } catch { return null; }
}

export const PROVIDERS = {
  paystack: { kind: 'payments', label: 'Paystack', secretFields: ['secretKey'], settingFields: ['publicKey', 'currency', 'mode'] },
  google_maps: { kind: 'maps', label: 'Google Maps', secretFields: ['apiKey'], settingFields: [] },
  sms: { kind: 'sms', label: 'SMS gateway', secretFields: ['apiKey'], settingFields: ['provider', 'senderId', 'endpoint'] },
  whatsapp: { kind: 'whatsapp', label: 'WhatsApp Business', secretFields: ['token'], settingFields: ['phoneNumberId', 'webhookUrl'] },
  email: { kind: 'email', label: 'Email (SMTP / SendGrid)', secretFields: ['password'], settingFields: ['provider', 'host', 'port', 'username', 'fromAddress'] },
} as const;
export type ProviderId = keyof typeof PROVIDERS;
