import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { RideRecord, RideRepository } from './ride-repository';

const COLS = 'id, customer_id, driver_id, corporate_id, status, pickup, destination, fare_breakdown, quoted_fare_minor, payment_method, scheduled_for, trip_pin, created_at, jr_ride_events(actor_id, event_type, payload, created_at)';

type Row = {
  id: string; customer_id: string; driver_id: string | null; corporate_id: string | null; status: RideRecord['status'];
  pickup: RideRecord['pickup']; destination: RideRecord['destination']; fare_breakdown: RideRecord['quote']; quoted_fare_minor: number;
  payment_method: RideRecord['paymentMethod']; scheduled_for: string | null; trip_pin: string | null; created_at: string;
  jr_ride_events: { actor_id: string; event_type: string; payload: { status: RideRecord['status']; idempotencyKey: string }; created_at: string }[];
};

function toRecord(r: Row): RideRecord {
  return {
    id: r.id, customerId: r.customer_id, driverId: r.driver_id, corporateId: r.corporate_id, status: r.status,
    pickup: r.pickup, destination: r.destination, quote: r.fare_breakdown, agreedFareMinor: Number(r.quoted_fare_minor),
    paymentMethod: r.payment_method, scheduledFor: r.scheduled_for, tripPin: r.trip_pin ?? undefined, createdAt: r.created_at,
    events: (r.jr_ride_events ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(e => ({
      action: e.event_type as RideRecord['events'][number]['action'], status: e.payload.status, actorId: e.actor_id, at: e.created_at, idempotencyKey: e.payload.idempotencyKey,
    })),
  };
}

/** Persists rides to jr_rides and every state change to jr_ride_events (service role, server only). */
export class SupabaseRideRepository implements RideRepository {
  private db: SupabaseClient;
  private refs = new Map<string, string>();
  constructor(url: string, serviceKey: string) { this.db = createClient(url, serviceKey, { auth: { persistSession: false } }); }

  private async categoryRef(code: string) {
    if (!this.refs.has(code)) {
      const { data, error } = await this.db.from('jr_ride_categories').select('id, city_id').eq('code', code).eq('active', true).limit(1).single();
      if (error) throw error;
      this.refs.set(code, `${data.city_id}|${data.id}`);
    }
    const [cityId, categoryId] = this.refs.get(code)!.split('|');
    return { cityId, categoryId };
  }

  private async event(rideId: string, e: RideRecord['events'][number]) {
    const { error } = await this.db.from('jr_ride_events').insert({ ride_id: rideId, actor_id: e.actorId || null, event_type: e.action, payload: { status: e.status, idempotencyKey: e.idempotencyKey } });
    if (error) throw error;
  }

  async create(ride: RideRecord, idempotencyKey: string) {
    const { cityId, categoryId } = await this.categoryRef(ride.quote.category);
    const { error } = await this.db.from('jr_rides').insert({
      id: ride.id, customer_id: ride.customerId, corporate_id: ride.corporateId, city_id: cityId, category_id: categoryId, status: ride.status,
      pickup: ride.pickup, destination: ride.destination, distance_meters: Math.round(ride.quote.distanceKm * 1000), duration_seconds: Math.round(ride.quote.durationMinutes * 60),
      quoted_fare_minor: ride.agreedFareMinor, fare_breakdown: ride.quote, discount_minor: ride.quote.breakdown.discountMinor, promotion_code: ride.quote.promotionApplied,
      payment_method: ride.paymentMethod, scheduled_for: ride.scheduledFor, trip_pin: ride.tripPin, idempotency_key: idempotencyKey, pricing_version: ride.quote.pricingVersion, requested_at: ride.createdAt,
    });
    if (error?.code === '23505') {
      const { data } = await this.db.from('jr_rides').select(COLS).eq('customer_id', ride.customerId).eq('idempotency_key', idempotencyKey).single();
      return { ride: toRecord(data as unknown as Row), replayed: true };
    }
    if (error) throw error;
    for (const e of ride.events) await this.event(ride.id, e);
    return { ride, replayed: false };
  }

  async get(id: string) {
    const { data } = await this.db.from('jr_rides').select(COLS).eq('id', id).maybeSingle();
    return data ? toRecord(data as unknown as Row) : null;
  }

  /** Optimistic update: only applies if the stored status still matches the previous status. */
  async save(ride: RideRecord) {
    const last = ride.events[ride.events.length - 1];
    const previous = ride.events[ride.events.length - 2]?.status;
    const { data, error } = await this.db.from('jr_rides')
      .update({ status: ride.status, driver_id: ride.driverId, completed_at: ride.status === 'trip_completed' ? last.at : undefined })
      .eq('id', ride.id).eq('status', previous).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Ride state changed concurrently');
    await this.event(ride.id, last);
  }

  private async list(query: PromiseLike<{ data: unknown; error: unknown }>) {
    const { data, error } = await query;
    if (error) throw error;
    return ((data as Row[] | null) ?? []).map(toRecord);
  }

  listForCustomer(customerId: string) { return this.list(this.db.from('jr_rides').select(COLS).eq('customer_id', customerId).order('created_at', { ascending: false }).limit(50)); }
  listOpen() { return this.list(this.db.from('jr_rides').select(COLS).in('status', ['searching_for_driver', 'negotiating']).order('created_at').limit(50)); }
  listPendingApproval(corporateId: string) { return this.list(this.db.from('jr_rides').select(COLS).eq('status', 'pending_approval').eq('corporate_id', corporateId).limit(50)); }
}
