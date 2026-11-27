import { NextResponse } from 'next/server';

/** Structured API errors with a correlation id that support can search logs for. */
export function apiError(status: number, code: string, message: string, details?: unknown) {
  const errorId = `err_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  if (status >= 500) console.error(JSON.stringify({ level: 'error', errorId, code, message, details }));
  return NextResponse.json({ error: { code, message, errorId, details } }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function ok<T>(body: T, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function requireIdempotencyKey(request: Request, body?: Record<string, unknown> | null): string | null {
  const key = request.headers.get('idempotency-key') ?? (typeof body?.idempotencyKey === 'string' ? body.idempotencyKey : null);
  return key && /^[A-Za-z0-9_-]{8,80}$/.test(key) ? key : null;
}

/** Fixed-window in-memory rate limiter. Replace with Redis in multi-instance deployments. */
const windows = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(key: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const w = windows.get(key);
  if (!w || w.resetAt < now) { windows.set(key, { count: 1, resetAt: now + windowMs }); return true; }
  w.count += 1;
  return w.count <= limit;
}

export function clientKey(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}
