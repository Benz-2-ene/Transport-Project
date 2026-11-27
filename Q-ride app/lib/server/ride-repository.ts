import type { FareQuote } from '../domain/pricing';
import type { RideAction, RideStatus } from '../domain/ride-state';
import { SupabaseRideRepository } from './ride-repository-supabase';

export interface RideRecord {
  id: string;
  customerId: string;
  driverId: string | null;
  corporateId: string | null;
  status: RideStatus;
  pickup: { label: string; lat?: number; lng?: number };
  destination: { label: string; lat?: number; lng?: number };
  quote: FareQuote;
  agreedFareMinor: number;
  paymentMethod: 'card' | 'cash' | 'wallet' | 'corporate';
  scheduledFor: string | null;
  tripPin?: string;
  createdAt: string;
  events: { action: RideAction | 'create'; status: RideStatus; actorId: string; at: string; idempotencyKey: string }[];
}

/**
 * Repository boundary. `MemoryRideRepository` is the local/dev adapter; the production
 * adapter writes to jr_rides + jr_ride_events in one transaction via a security-definer RPC.
 */
export interface RideRepository {
  create(ride: RideRecord, idempotencyKey: string): Promise<{ ride: RideRecord; replayed: boolean }>;
  get(id: string): Promise<RideRecord | null>;
  save(ride: RideRecord): Promise<void>;
  listForCustomer(customerId: string): Promise<RideRecord[]>;
  listOpen(): Promise<RideRecord[]>;
  listPendingApproval(corporateId: string): Promise<RideRecord[]>;
}

class MemoryRideRepository implements RideRepository {
  private rides = new Map<string, RideRecord>();
  private keys = new Map<string, string>();

  async create(ride: RideRecord, idempotencyKey: string) {
    const scoped = `${ride.customerId}:${idempotencyKey}`;
    const existing = this.keys.get(scoped);
    if (existing) return { ride: this.rides.get(existing)!, replayed: true };
    this.rides.set(ride.id, ride);
    this.keys.set(scoped, ride.id);
    return { ride, replayed: false };
  }
  async get(id: string) { return this.rides.get(id) ?? null; }
  async save(ride: RideRecord) { this.rides.set(ride.id, ride); }
  async listForCustomer(customerId: string) { return Array.from(this.rides.values()).filter(r => r.customerId === customerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  async listPendingApproval(corporateId: string) { return Array.from(this.rides.values()).filter(r => r.status === 'pending_approval' && r.corporateId === corporateId); }
  async listOpen() { return Array.from(this.rides.values()).filter(r => r.status === 'searching_for_driver' || r.status === 'negotiating').sort((a, b) => a.createdAt.localeCompare(b.createdAt)); }
}

function createRepository(): RideRepository {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? new SupabaseRideRepository(url, key) : new MemoryRideRepository();
}

const g = globalThis as unknown as { __jrideRides?: RideRepository };
export const rides: RideRepository = g.__jrideRides ?? (g.__jrideRides = createRepository());

export function newRideId(): string {
  return crypto.randomUUID();
}
