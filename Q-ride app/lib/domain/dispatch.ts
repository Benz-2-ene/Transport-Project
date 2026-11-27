import { haversineMeters, type LatLng } from './routepass';
import type { RideCategory } from './pricing';

/** Dispatch engine: ranks eligible drivers for a ride request. */
export interface DriverCandidate {
  driverId: string;
  status: 'approved' | 'active' | 'suspended' | 'pending' | 'rejected';
  online: boolean;
  onTrip: boolean;
  categories: RideCategory[];
  location: LatLng;
  rating: number; // 1..5
  acceptanceRate: number; // 0..1
  documentsValid: boolean;
}

export function isEligible(d: DriverCandidate, category: RideCategory): boolean {
  return (d.status === 'approved' || d.status === 'active') && d.online && !d.onTrip && d.documentsValid && d.categories.includes(category);
}

/**
 * Score = distance (dominant) adjusted by quality. Lower is better.
 * Drivers beyond `maxRadiusMeters` are never offered the ride.
 */
export function rankDrivers(pickup: LatLng, category: RideCategory, drivers: DriverCandidate[], maxRadiusMeters = 5000, limit = 5) {
  return drivers
    .filter(d => isEligible(d, category))
    .map(d => {
      const distance = haversineMeters(pickup, d.location);
      const qualityPenalty = (5 - d.rating) * 300 + (1 - d.acceptanceRate) * 500;
      return { driverId: d.driverId, distanceMeters: Math.round(distance), score: distance + qualityPenalty };
    })
    .filter(d => d.distanceMeters <= maxRadiusMeters)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
}
