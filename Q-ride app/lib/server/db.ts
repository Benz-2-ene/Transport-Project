import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Server-only Supabase client with the service role. Returns null when the database is not configured. */
export function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return (client ??= createClient(url, key, { auth: { persistSession: false } }));
}

export function requireDb(): SupabaseClient {
  const c = db();
  if (!c) throw new Error('Database is not configured');
  return c;
}

export function appUrl(request?: Request): string {
  return process.env.APP_URL ?? (request ? new URL(request.url).origin : 'http://localhost:3000');
}
