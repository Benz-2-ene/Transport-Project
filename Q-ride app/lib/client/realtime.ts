'use client';
import { supabase } from '../supabase-browser';

/**
 * Supabase Realtime subscriptions (PRD §52). Row-level security still applies, so a user only
 * receives changes for rows they can read. Returns an unsubscribe function; no-op without Supabase.
 */
export function subscribeRow(table: string, column: string, value: string, onChange: (row: Record<string, unknown>) => void): () => void {
  if (!supabase) return () => undefined;
  const sb = supabase;
  const channel = sb
    .channel(`${table}:${value}`)
    .on('postgres_changes', { event: '*', schema: 'public', table, filter: `${column}=eq.${value}` }, p => onChange(p.new as Record<string, unknown>))
    .subscribe();
  return () => { sb.removeChannel(channel); };
}
