import { haversineMeters, type LatLng } from './routepass';

export interface Fix extends LatLng { at: number } // epoch ms

/** Validates a GPS fix and flags impossible travel (PRD §28, §55). */
export function checkFix(fix: Fix, previous: Fix | null, maxSpeedKmh = 180): { ok: true } | { ok: false; reason: string } {
  if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lng) || Math.abs(fix.lat) > 90 || Math.abs(fix.lng) > 180) return { ok: false, reason: 'invalid_coordinates' };
  if (!previous) return { ok: true };
  const seconds = (fix.at - previous.at) / 1000;
  if (seconds <= 0) return { ok: false, reason: 'stale_fix' };
  const kmh = (haversineMeters(previous, fix) / 1000) / (seconds / 3600);
  return kmh > maxSpeedKmh ? { ok: false, reason: 'impossible_travel' } : { ok: true };
}
