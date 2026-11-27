'use client';
import { supabase } from '../supabase-browser';

/** Demo identities used only in local development when Supabase is not configured. */
export const DEMO_USERS = {
  rider: 'demo_rider:customer',
  corporateRider: 'demo_employee:corporate_member',
  driver: 'demo_driver:driver',
  approver: 'demo_manager:corporate_approver',
} as const;

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number, readonly details?: unknown) { super(message); }
}

export function newIdempotencyKey(prefix = 'k'): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '') : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${prefix}_${rand}`.slice(0, 64);
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; as?: string; idempotencyKey?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (session) headers.Authorization = `Bearer ${session.access_token}`;
  else if (init.as) headers['x-jride-dev-user'] = init.as;
  if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey;

  const res = await fetch(path, { method: init.method ?? (init.body ? 'POST' : 'GET'), headers, body: init.body ? JSON.stringify(init.body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json?.error?.message ?? 'Something went wrong.', json?.error?.code ?? 'unknown', res.status, json?.error?.details);
  return json as T;
}
