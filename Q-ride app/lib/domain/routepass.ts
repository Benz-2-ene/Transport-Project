/**
 * RoutePass — J'Ride's route subscription. A customer subscribes to a fixed commute
 * (e.g. home → office) for a bundle of trips at a discounted, locked price.
 */
export interface RoutePassPlan {
  code: 'commuter_10' | 'commuter_20' | 'commuter_40';
  trips: number;
  discountRate: number;
  validityDays: number;
}

export const ROUTEPASS_PLANS: RoutePassPlan[] = [
  { code: 'commuter_10', trips: 10, discountRate: 0.1, validityDays: 30 },
  { code: 'commuter_20', trips: 20, discountRate: 0.15, validityDays: 30 },
  { code: 'commuter_40', trips: 40, discountRate: 0.2, validityDays: 45 },
];

export function routePassPrice(plan: RoutePassPlan, singleTripFareMinor: number, roundingStepMinor = 5000): { totalMinor: number; perTripMinor: number; savingsMinor: number } {
  const perTrip = Math.ceil((singleTripFareMinor * (1 - plan.discountRate)) / roundingStepMinor) * roundingStepMinor;
  const total = perTrip * plan.trips;
  return { totalMinor: total, perTripMinor: perTrip, savingsMinor: singleTripFareMinor * plan.trips - total };
}

/** A pass trip is only valid if both ends are within the radius of the subscribed route. */
export function matchesRoute(
  route: { pickup: LatLng; destination: LatLng },
  trip: { pickup: LatLng; destination: LatLng },
  radiusMeters = 750,
): boolean {
  return haversineMeters(route.pickup, trip.pickup) <= radiusMeters && haversineMeters(route.destination, trip.destination) <= radiusMeters;
}

export interface LatLng { lat: number; lng: number }

export function haversineMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
