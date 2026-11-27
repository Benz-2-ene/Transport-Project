'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpDown, Briefcase, CalendarClock, Car, CircleDot, Clock3, Gift, History, Home, LoaderCircle, MapPin,
  Route, ShieldAlert, ShieldCheck, Sparkles, Star, Tag, WalletCards, X,
} from 'lucide-react';
import { api, ApiError, DEMO_USERS, newIdempotencyKey } from '../../lib/client/api';
import { CUSTOMER, PLACES, RECENT_TRIPS, SAVED_PLACES } from '../../lib/demo-data';
import { formatMoney } from '../../lib/domain/money';
import { haversineMeters } from '../../lib/domain/routepass';
import { EmptyState } from '../brand/logo';
import { LocationInput, type Point } from './location-input';
import { RouteMap } from './route-map';
import { subscribeRow } from '../../lib/client/realtime';

type Mode = 'now' | 'schedule' | 'routepass' | 'saved';
type Payment = 'card' | 'cash' | 'wallet' | 'corporate';

interface Quote {
  category: string; categoryName: string; tagline: string; seats: number; fareMinor: number; surgeMultiplier: number;
  promotionApplied: string | null; promotionRejectedReason: string | null; negotiationRange: { minMinor: number; maxMinor: number } | null;
  breakdown: { discountMinor: number };
}
interface RoutePassOffer { code: string; trips: number; discountRate: number; validityDays: number; totalMinor: number; perTripMinor: number; savingsMinor: number }
interface Ride { id: string; status: string; tripPin?: string; agreedFareMinor: number; quote: { categoryName: string }; pickup: { label: string }; destination: { label: string }; driverId: string | null }

const TERMINAL_STATES = ['completed', 'cancelled', 'no_driver_found', 'settled', 'customer_cancelled', 'driver_cancelled', 'expired'];

const STEPS = [
  { key: ['requested', 'searching_for_driver', 'negotiating', 'driver_assigned'], label: 'Finding driver' },
  { key: ['driver_accepted'], label: 'Driver accepted' },
  { key: ['driver_en_route'], label: 'On the way' },
  { key: ['driver_arrived'], label: 'Arrived' },
  { key: ['trip_started'], label: 'On trip' },
  { key: ['trip_completed', 'payment_processing', 'payment_completed', 'settled'], label: 'Completed' },
];

const place = (id: string): Point => { const p = PLACES.find(x => x.id === id)!; return { label: p.label, lat: p.lat, lng: p.lng }; };

/** Fallback when no maps key: straight-line distance × urban road factor, Lagos average speed. */
function estimate(a: Point, b: Point) {
  if (a.lat == null || b.lat == null || a.lng == null || b.lng == null) return null;
  const km = Math.max(1, (haversineMeters({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) / 1000) * 1.35);
  return { km: Math.round(km * 10) / 10, minutes: Math.round((km / 22) * 60 + 4) };
}

export function UserHome() {
  const [mode, setMode] = useState<Mode>('now');
  const [pickup, setPickup] = useState<Point>(place('lekki1'));
  const [destination, setDestination] = useState<Point>(place('vi'));
  const [measured, setMeasured] = useState<{ km: number; minutes: number } | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [routePass, setRoutePass] = useState<RoutePassOffer[]>([]);
  const [category, setCategory] = useState('jgo');
  const [promo, setPromo] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [payment, setPayment] = useState<Payment>('cash');
  const [offer, setOffer] = useState<number | null>(null);
  const [scheduledFor, setScheduledFor] = useState('');
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [error, setError] = useState('');
  const [ride, setRide] = useState<Ride | null>(null);
  const [rideAs, setRideAs] = useState<string>(DEMO_USERS.rider);
  const [booking, setBooking] = useState(false);
  const [notice, setNotice] = useState('');
  const [driverPos, setDriverPos] = useState<{ lat: number; lng: number } | null>(null);

  const trip = useMemo(() => measured ?? estimate(pickup, destination), [measured, pickup, destination]);
  const [tokens, setTokens] = useState<{ balance: number; threshold: number; rewardMinor: number; toNextMilestone: number } | null>(null);
  const selected = quotes.find(q => q.category === category);
  const onMeasured = useCallback((m: { km: number; minutes: number } | null) => setMeasured(m), []);

  useEffect(() => { api<{ tokens: NonNullable<typeof tokens> }>('/api/v1/wallets').then(r => setTokens(r.tokens)).catch(() => undefined); }, [ride?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Returning from card checkout: the server has already verified the payment.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get('ride');
    if (q.get('payment') === 'failed') setError('Payment was not completed. No ride was requested.');
    if (q.get('payment') === 'pending') setNotice('Payment is still being confirmed.');
    if (id) api<{ ride: Ride }>(`/api/v1/rides/${id}`, { as: DEMO_USERS.rider }).then(r => setRide(r.ride)).catch(() => undefined);
  }, []);

  // Server-side quote whenever the route, promo or category list changes.
  useEffect(() => {
    if (!trip) { setQuotes([]); return; }
    let active = true;
    setLoadingQuotes(true); setError('');
    api<{ quotes: Quote[]; routePass?: RoutePassOffer[] }>('/api/v1/fare-estimate', { body: { distanceKm: trip.km, durationMinutes: trip.minutes, promoCode: appliedPromo || undefined, includeRoutePass: true } })
      .then(r => { if (active) { setQuotes(r.quotes); setRoutePass(r.routePass ?? []); setOffer(null); } })
      .catch((e: ApiError) => { if (active) { setError(e.message); if (e.code === 'invalid_promotion') setAppliedPromo(''); } })
      .finally(() => active && setLoadingQuotes(false));
    return () => { active = false; };
  }, [trip?.km, trip?.minutes, appliedPromo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live updates: Supabase Realtime pushes ride and driver-location changes; polling is the reconnection fallback.
  useEffect(() => {
    if (!ride || TERMINAL_STATES.includes(ride.status)) return;
    const refresh = () => api<{ ride: Ride; driverLocation: { lat: number; lng: number } | null }>(`/api/v1/rides/${ride.id}`, { as: rideAs })
      .then(r => { setRide(r.ride); setDriverPos(r.driverLocation); }).catch(() => undefined);
    const offRide = subscribeRow('jr_rides', 'id', ride.id, () => refresh());
    const offDriver = ride.driverId ? subscribeRow('jr_driver_locations', 'driver_id', ride.driverId, row => setDriverPos({ lat: Number(row.lat), lng: Number(row.lng) })) : () => undefined;
    const t = setInterval(refresh, 10000);
    return () => { offRide(); offDriver(); clearInterval(t); };
  }, [ride?.id, ride?.status, ride?.driverId, rideAs]); // eslint-disable-line react-hooks/exhaustive-deps

  async function requestRide() {
    if (!trip || !selected) return;
    setBooking(true); setError(''); setNotice('');
    const as = identity(payment);
    try {
      const r = await api<{ ride: Ride; policyReasons: string[]; payment?: { authorizationUrl: string } }>('/api/v1/rides', {
        as,
        idempotencyKey: newIdempotencyKey('ride'),
        body: {
          pickup, destination, category, paymentMethod: payment, distanceKm: trip.km, durationMinutes: trip.minutes,
          promoCode: appliedPromo || undefined, offerMinor: offer ?? undefined, scheduledFor: mode === 'schedule' && scheduledFor ? new Date(scheduledFor).toISOString() : undefined,
        },
      });
      if (r.payment) { window.location.href = r.payment.authorizationUrl; return; }
      setRide(r.ride);
      setRideAs(as);
      if (r.ride.status === 'pending_approval') setNotice(`Sent to your manager for approval: ${r.policyReasons.join(' · ')}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not request the ride.');
    } finally { setBooking(false); }
  }

  async function cancelRide() {
    if (!ride) return;
    try {
      const r = await api<{ ride: Ride }>(`/api/v1/rides/${ride.id}/transition`, { as: rideAs, idempotencyKey: newIdempotencyKey('cancel'), body: { action: 'cancel' } });
      setRide(r.ride);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not cancel.'); }
  }

  const swap = () => { setPickup(destination); setDestination(pickup); setMeasured(null); };
  const stepIndex = ride ? STEPS.findIndex(s => s.key.includes(ride.status)) : -1;

  return (
    <main>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-panel">
            <p className="eyebrow eyebrow-gold"><Sparkles size={14} /> Good evening, {CUSTOMER.firstName}</p>
            <h1>Where are you going?</h1>

            <div className="mode-tabs" role="tablist" aria-label="Booking mode">
              {([['now', 'Ride now', Car], ['schedule', 'Schedule', CalendarClock], ['routepass', 'RoutePass', Route], ['saved', 'Saved places', Home]] as const).map(([k, label, Icon]) => (
                <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}><Icon size={16} /> {label}</button>
              ))}
            </div>

            <div className="loc-stack">
              <LocationInput id="pickup" label="Pickup" value={pickup} onChange={p => { setPickup(p); setMeasured(null); }} icon={<CircleDot size={18} />} placeholder="Pickup location" />
              <button className="swap-btn" onClick={swap} aria-label="Swap pickup and destination"><ArrowUpDown size={16} /></button>
              <LocationInput id="destination" label="Destination" value={destination} onChange={p => { setDestination(p); setMeasured(null); }} icon={<MapPin size={18} />} placeholder="Where to?" />
            </div>

            {mode === 'schedule' && (
              <label className="field field-dark"><span>Pickup time</span><input type="datetime-local" value={scheduledFor} onChange={e => setScheduledFor(e.target.value)} min={new Date(Date.now() + 15 * 60000).toISOString().slice(0, 16)} /></label>
            )}
            {mode === 'saved' && (
              <div className="chip-row">
                {SAVED_PLACES.map(s => <button key={s.name} className="chip chip-dark" onClick={() => { setDestination(place(s.placeId)); setMeasured(null); }}><Home size={14} /> {s.name}</button>)}
              </div>
            )}

            <p className="trip-meta">
              {trip ? <><Clock3 size={15} /> {trip.minutes} min · {trip.km.toFixed(1)} km {measured ? '· live traffic' : '· estimated'}</> : 'Pick a location from the list to see prices'}
            </p>
          </div>
          <div className="hero-map"><RouteMap pickup={pickup} destination={destination} onMeasured={onMeasured} driver={driverPos} /></div>
        </div>
      </section>

      <div className="page-grid">
        <section className="card booking-card" aria-labelledby="choose-ride">
          {ride ? (
            <div className="trip-live">
              <div className="trip-live-head">
                <div><p className="eyebrow">Current trip</p><h2 id="choose-ride">{ride.quote.categoryName} · {formatMoney(ride.agreedFareMinor)}</h2><p className="muted">{ride.pickup.label} → {ride.destination.label}</p></div>
                {['quoted', 'pending_approval', 'searching_for_driver', 'negotiating', 'driver_assigned', 'driver_accepted', 'driver_en_route', 'driver_arrived'].includes(ride.status) && <button className="btn btn-ghost" onClick={cancelRide}><X size={16} /> Cancel</button>}
              </div>
              {ride.status === 'pending_approval' && <p className="banner banner-gold"><Briefcase size={16} /> {notice || 'Awaiting manager approval'}</p>}
              {['cancelled', 'customer_cancelled', 'driver_cancelled'].includes(ride.status) && <p className="banner banner-muted">This ride was cancelled.</p>}
              {ride.status === 'payment_failed' && <p className="banner banner-gold">Payment failed. Top up your wallet or contact support.</p>}
              {ride.status === 'quoted' && <p className="banner banner-gold">Waiting for card payment confirmation.</p>}
              {ride.tripPin && !TERMINAL_STATES.includes(ride.status) && <p className="muted small">Your trip PIN: <span className="pin">{ride.tripPin}</span> · give it to your driver only inside the car.</p>}
              {!TERMINAL_STATES.includes(ride.status) && <p className="chip-row"><a className="btn btn-outline btn-sm" href="/safety"><ShieldAlert size={15} /> Safety Centre · share trip · SOS</a></p>}
              {stepIndex >= 0 && (
                <ol className="stepper">{STEPS.map((s, i) => <li key={s.label} className={i < stepIndex ? 'done' : i === stepIndex ? 'current' : ''}><span />{s.label}</li>)}</ol>
              )}
              {['searching_for_driver', 'negotiating'].includes(ride.status) && <p className="muted small"><LoaderCircle size={14} className="spin" /> Offering your trip to nearby verified drivers. Open the <a href="/driver">Driver App</a> to accept it.</p>}
              {ride.status === 'settled' && <p className="banner banner-success"><ShieldCheck size={16} /> Trip complete and paid. Your J-Token has been added.</p>}
              {(TERMINAL_STATES.includes(ride.status) || ride.status === 'payment_failed') && <button className="btn btn-primary" onClick={() => setRide(null)}>Book another ride <ArrowRight size={16} /></button>}
            </div>
          ) : mode === 'routepass' ? (
            <div>
              <div className="card-head"><div><p className="eyebrow">RoutePass</p><h2 id="choose-ride">Lock in your daily route</h2></div></div>
              <p className="muted">{pickup.label} ⇄ {destination.label}. A bundle of trips at a fixed, discounted price. Pickups within 750 m of your saved route qualify.</p>
              <div className="pass-grid">
                {routePass.map(p => (
                  <article key={p.code} className={`pass ${p.trips === 20 ? 'pass-featured' : ''}`}>
                    {p.trips === 20 && <span className="pill pill-gold">Most popular</span>}
                    <b>{p.trips} trips</b><small>{p.validityDays} days · save {Math.round(p.discountRate * 100)}%</small>
                    <strong>{formatMoney(p.totalMinor)}</strong><small>{formatMoney(p.perTripMinor)} per trip · you save {formatMoney(p.savingsMinor)}</small>
                    <button className="btn btn-outline btn-sm" onClick={() => setNotice('RoutePass checkout opens after you sign in.')}>Choose plan</button>
                  </article>
                ))}
              </div>
              {notice && <p className="banner banner-muted">{notice}</p>}
            </div>
          ) : (
            <>
              <div className="card-head">
                <div><p className="eyebrow">Choose your ride</p><h2 id="choose-ride">Prices are set by J’Ride’s server and locked for 2 min</h2></div>
                {loadingQuotes && <LoaderCircle className="spin" size={18} aria-label="Updating prices" />}
              </div>
              {quotes.length === 0 && !loadingQuotes ? (
                <EmptyState title="Set your route" body="Choose a pickup and destination to see prices." />
              ) : (
                <div className="ride-grid" role="radiogroup" aria-label="Ride type">
                  {quotes.map(q => (
                    <button key={q.category} role="radio" aria-checked={category === q.category} className={`ride-tile ${category === q.category ? 'on' : ''}`} onClick={() => { setCategory(q.category); setOffer(null); }}>
                      <span className="ride-tile-icon"><Car size={22} /></span>
                      <span className="ride-tile-body"><b>{q.categoryName}</b><small>{q.tagline} · {q.seats} seats</small></span>
                      <strong>{formatMoney(q.fareMinor)}</strong>
                      {q.breakdown.discountMinor > 0 && <span className="pill pill-gold">−{formatMoney(q.breakdown.discountMinor)}</span>}
                    </button>
                  ))}
                </div>
              )}

              <div className="booking-controls">
                <div className="promo">
                  <Tag size={16} />
                  <input aria-label="Promo code" value={promo} onChange={e => setPromo(e.target.value.toUpperCase())} placeholder="Promo code (try WELCOME20)" />
                  <button className="btn btn-ghost btn-sm" onClick={() => setAppliedPromo(promo)} disabled={!promo}>Apply</button>
                </div>
                <label className="select">
                  <WalletCards size={16} />
                  <select aria-label="Payment method" value={payment} onChange={e => setPayment(e.target.value as Payment)}>
                    <option value="card">Card •••• 4821</option>
                    <option value="wallet">J’Ride Wallet</option>
                    <option value="cash">Cash</option>
                    <option value="corporate">Business · {CUSTOMER.corporate}</option>
                  </select>
                </label>
              </div>
              {selected?.promotionRejectedReason && <p className="form-msg">{selected.promotionRejectedReason}</p>}

              {selected?.negotiationRange && (
                <details className="offer">
                  <summary>Offer your own fare</summary>
                  <p className="muted small">Drivers can accept offers between {formatMoney(selected.negotiationRange.minMinor)} and {formatMoney(selected.negotiationRange.maxMinor)}. The server enforces this range.</p>
                  <input type="range" min={selected.negotiationRange.minMinor} max={selected.negotiationRange.maxMinor} step={5000} value={offer ?? selected.fareMinor} onChange={e => setOffer(Number(e.target.value))} aria-label="Your offer" />
                  <b>{formatMoney(offer ?? selected.fareMinor)}</b>
                </details>
              )}

              {error && <p className="form-msg" role="alert">{error}</p>}
              <div className="booking-footer">
                <p className="muted small"><ShieldCheck size={15} /> Card payments are authorised now and captured only after your trip.</p>
                <button className="btn btn-primary btn-lg" onClick={requestRide} disabled={!selected || booking || (mode === 'schedule' && !scheduledFor)}>
                  {booking ? <LoaderCircle className="spin" size={18} /> : null}
                  {mode === 'schedule' ? 'Schedule' : 'Request'} {selected?.categoryName ?? 'ride'} {selected && `· ${formatMoney(offer ?? selected.fareMinor)}`} <ArrowRight size={18} />
                </button>
              </div>
            </>
          )}
        </section>

        <aside className="side-stack">
          <section className="card card-navy tokens-card">
            <div className="tokens-top"><p className="eyebrow eyebrow-gold">J-Tokens</p><a className="link link-gold" href="/wallet">Wallet</a></div>
            <b className="tokens-balance">{tokens ? tokens.balance.toLocaleString() : '–'}</b>
            <p>1 token per completed ride{tokens ? ` · ${formatMoney(tokens.rewardMinor)} reward every ${tokens.threshold.toLocaleString()} tokens` : ''}</p>
            {tokens && <div className="meter" aria-label="Progress to next reward"><span style={{ width: `${((tokens.threshold - tokens.toNextMilestone) / tokens.threshold) * 100}%` }} /></div>}
            {tokens && <small>{tokens.toNextMilestone.toLocaleString()} tokens to your next reward</small>}
          </section>

          <section className="card">
            <p className="eyebrow">Promotions</p>
            <div className="promo-item"><Gift size={18} /><div><b>20% off your next 3 rides</b><small>Code WELCOME20 · up to ₦1,000</small></div></div>
            <div className="promo-item"><Sparkles size={18} /><div><b>Refer a friend, get ₦1,500</b><small>Your code {CUSTOMER.referralCode}</small></div></div>
          </section>

          <section className="card">
            <div className="card-head"><p className="eyebrow">Recent trips</p><a href="#" className="link"><History size={14} /> All history</a></div>
            <ul className="trip-list">
              {RECENT_TRIPS.map(t => (
                <li key={t.id}>
                  <button onClick={() => { const p = PLACES.find(x => t.to.startsWith(x.label.split(' (')[0])); if (p) { setDestination(place(p.id)); setMeasured(null); setMode('now'); } }}>
                    <span><b>{t.to}</b><small>{t.when} · {t.category}</small></span><strong>{formatMoney(t.fareMinor)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="card card-sand">
            <Briefcase size={20} />
            <b>Riding for work?</b>
            <p className="small">Bill rides to <b>{CUSTOMER.corporate}</b>. Your company’s travel policy is checked before the ride is requested.</p>
            <button className="btn btn-outline btn-sm" onClick={() => setPayment('corporate')}>Use business profile</button>
          </section>
        </aside>
      </div>
    </main>
  );
}

function identity(payment: Payment) { return payment === 'corporate' ? DEMO_USERS.corporateRider : DEMO_USERS.rider; }
