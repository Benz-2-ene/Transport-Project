import 'react-native-url-polyfill/auto';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

/** Shared J'Ride API + Supabase auth for the native app. Tokens are kept in the device keychain (PRD §76). */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '', process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '', {
  auth: {
    storage: { getItem: SecureStore.getItemAsync, setItem: SecureStore.setItemAsync, removeItem: SecureStore.deleteItemAsync },
    persistSession: true, autoRefreshToken: true, detectSessionInUrl: false,
  },
});

export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }

export async function api<T>(path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch(API_URL + path, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json?.error?.message ?? 'Request failed', res.status);
  return json as T;
}

export const key = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
export const naira = (minor: number) => `₦${Math.round(minor / 100).toLocaleString('en-NG')}`;

export const C = { royal: '#1D3FAF', navy: '#0A1A3F', gold: '#C9A13B', goldLight: '#E3C877', sand: '#CBBBA0', sandMist: '#F8F4EC', ink: '#13203A', muted: '#5B6476', line: '#E4DFD4', red: '#B42318', green: '#1E7F4F', white: '#FFFFFF' };

export const PLACES = [
  { label: 'Lekki Phase 1', lat: 6.4474, lng: 3.4723 }, { label: 'Victoria Island', lat: 6.4281, lng: 3.4219 },
  { label: 'Ikoyi', lat: 6.4549, lng: 3.4346 }, { label: 'Yaba', lat: 6.5095, lng: 3.3711 },
  { label: 'Ikeja GRA', lat: 6.5833, lng: 3.35 }, { label: 'Murtala Muhammed Airport (MMIA)', lat: 6.5774, lng: 3.3212 },
];

/** Straight-line distance × urban road factor; the server re-prices every request. */
export function estimateTrip(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  const km = Math.max(1, 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.35);
  return { km: Math.round(km * 10) / 10, minutes: Math.round((km / 22) * 60 + 4) };
}
