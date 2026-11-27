'use client';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, BadgeCheck, Banknote, Car, CheckCircle2, Clock3, FileText, LoaderCircle, MapPin, Navigation, Phone, Power, ShieldAlert, Star, Wallet } from 'lucide-react';
import { api, ApiError, DEMO_USERS, newIdempotencyKey } from '../../lib/client/api';
import { DRIVER } from '../../lib/demo-data';
import { formatMoney } from '../../lib/domain/money';
import { EmptyState } from '../brand/logo';

interface Offer { id: string; category: string; pickup: string; destination: string; distanceKm: number; durationMinutes: number; fareMinor: number; driverEarningsMinor: number; paymentMethod: string }
interface Ride { id: string; status: string; agreedFareMinor: number; pickup: { label: string }; destination: { label: string }; quote: { categoryName: string; distanceKm: number; durationMinutes: number } }
interface Settlement { grossFareMinor: number; platformCommissionMinor: number; driverEarningsMinor: number }

const NEXT: Record<string, { action: string; label: string }> = {
  driver_accepted: { action: 'start_pickup', label: 'Start pickup' },
  driver_en_route: { action: 'arrive', label: 'I’ve arrived' },
  driver_arrived: { action: 'start_trip', label: 'Start trip' },
  trip_started: { action: 'complete', label: 'Complete trip' },
};

export function DriverApp() {
  const [online, setOnline] = useState(true);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [ride, setRide] = useState<Ride | null>(null);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pin, setPin] = useState('');
  const [gps, setGps] = useState<'off' | 'live' | 'denied' | 'unavailable'>('off');

  // Real device GPS (PRD §28): watch position while online, publish at most every 5 s.
  useEffect(() => {
    if (!online) { setGps('off'); return; }
    if (!('geolocation' in navigator)) { setGps('unavailable'); return; }
    let last = 0;
    const id = navigator.geolocation.watchPosition(p => {
      setGps('live');
      if (Date.now() - last < 5000) return;
      last = Date.now();
      api('/api/v1/drivers/location', { as: DEMO_USERS.driver, body: { lat: p.coords.latitude, lng: p.coords.longitude, heading: p.coords.heading, speed: p.coords.speed, accuracy: p.coords.accuracy } }).catch(() => undefined);
    }, e => setGps(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable'), { enableHighAccuracy: true, maximumAge: 5000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [online]);

  useEffect(() => {
    if (!online || ride) return;
    let active = true;
    const load = () => api<{ offers: Offer[] }>('/api/v1/dispatch', { as: DEMO_USERS.driver }).then(r => active && setOffers(r.offers)).catch(() => undefined);
    load();
    const t = setInterval(load, 3000);
    return () => { active = false; clearInterval(t); };
  }, [online, ride]);

  async function transition(rideId: string, action: string) {
    setBusy(true); setError('');
    try {
      const r = await api<{ ride: Ride; settlement?: Settlement }>(`/api/v1/rides/${rideId}/transition`, { as: DEMO_USERS.driver, idempotencyKey: newIdempotencyKey(action), body: { action, pin: action === 'start_trip' ? pin : undefined } });
      setRide(r.ride);
      if (r.settlement) setSettlement(r.settlement);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Action failed.');
      if (e instanceof ApiError && e.status === 409) setOffers(o => o.filter(x => x.id !== rideId));
    } finally { setBusy(false); }
  }

  async function createTestRequest() {
    setBusy(true);
    try {
      await api('/api/v1/rides', { as: 'test_rider:customer', idempotencyKey: newIdempotencyKey('test'), body: { pickup: { label: 'Yaba' }, destination: { label: 'Ikeja GRA' }, category: 'comfort', distanceKm: 11.2, durationMinutes: 32 } });
      const r = await api<{ offers: Offer[] }>('/api/v1/dispatch', { as: DEMO_USERS.driver });
      setOffers(r.offers);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Could not create a test request.'); } finally { setBusy(false); }
  }

  const offer = offers[0];
  const next = ride ? NEXT[ride.status] : undefined;

  return (
    <main className="portal">
      <header className="portal-head">
        <div><p className="eyebrow">J’Ride Driver</p><h1>Good evening, {DRIVER.name.split(' ')[0]}</h1><p className="muted">{DRIVER.vehicle} · GPS {gps === 'live' ? 'live' : gps === 'denied' ? 'permission denied: enable location to receive rides' : gps}</p></div>
        <button className={`online-toggle ${online ? 'on' : ''}`} onClick={() => setOnline(o => !o)} aria-pressed={online} disabled={!!ride && ride.status !== 'completed'}>
          <Power size={22} /> {online ? 'You’re online' : 'Go online'}
        </button>
      </header>

      <div className="driver-grid">
        <section className="card drive-panel" aria-live="polite">
          {ride ? (
            <>
              <p className="eyebrow">{['settled', 'payment_failed', 'trip_completed'].includes(ride.status) ? 'Trip complete' : 'Active trip'} · {ride.quote.categoryName}</p>
              <h2 className="drive-route"><span><MapPin size={20} /> {ride.pickup.label}</span><ArrowRight size={20} /><span>{ride.destination.label}</span></h2>
              <p className="muted">{ride.quote.distanceKm} km · ~{ride.quote.durationMinutes} min · Fare {formatMoney(ride.agreedFareMinor)}</p>
              {ride.status !== 'completed' && (
                <div className="drive-actions">
                  <button className="btn btn-outline btn-lg"><Navigation size={20} /> Navigate</button>
                  <button className="btn btn-outline btn-lg"><Phone size={20} /> Call rider</button>
                </div>
              )}
              {next?.action === 'start_trip' && <input className="pin-input" inputMode="numeric" maxLength={4} aria-label="Rider trip PIN" placeholder="Rider PIN" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} />}
              {next && <button className="btn btn-primary btn-xl" disabled={busy} onClick={() => transition(ride.id, next.action)}>{busy && <LoaderCircle className="spin" />} {next.label}</button>}
              {['settled', 'payment_failed', 'trip_completed'].includes(ride.status) && settlement && (
                <div className="settlement">
                  <div><span>Fare</span><b>{formatMoney(settlement.grossFareMinor)}</b></div>
                  <div><span>J’Ride commission (10%, tax-inclusive)</span><b>−{formatMoney(settlement.platformCommissionMinor)}</b></div>
                  <div className="total"><span>Credited to your wallet</span><b>{formatMoney(settlement.driverEarningsMinor)}</b></div>
                  <button className="btn btn-primary btn-xl" onClick={() => { setRide(null); setSettlement(null); }}>Back to requests</button>
                </div>
              )}
              {['customer_cancelled', 'cancelled'].includes(ride.status) && <button className="btn btn-primary btn-xl" onClick={() => setRide(null)}>Rider cancelled · back to requests</button>}
              <button className="sos-btn" aria-label="Emergency SOS"><ShieldAlert size={18} /> SOS</button>
            </>
          ) : !online ? (
            <EmptyState title="You’re offline" body="Go online to start receiving ride requests near you." />
          ) : offer ? (
            <div className="offer-card">
              <p className="eyebrow eyebrow-gold">New request · {offer.category}</p>
              <b className="offer-earn">{formatMoney(offer.driverEarningsMinor)}</b>
              <small className="muted">Your estimated earnings · {offer.paymentMethod}</small>
              <ul className="offer-route">
                <li><span className="dot dot-blue" /> {offer.pickup}</li>
                <li><span className="dot dot-gold" /> {offer.destination}</li>
              </ul>
              <p className="muted"><Clock3 size={15} /> {offer.durationMinutes} min · {offer.distanceKm} km</p>
              <div className="drive-actions">
                <button className="btn btn-outline btn-xl" onClick={() => setOffers(o => o.slice(1))}>Skip</button>
                <button className="btn btn-primary btn-xl" disabled={busy} onClick={() => transition(offer.id, 'accept')}>{busy && <LoaderCircle className="spin" />} Accept</button>
              </div>
            </div>
          ) : (
            <div className="waiting">
              <span className="radar" aria-hidden="true" />
              <h2>Looking for riders nearby…</h2>
              <p className="muted">Book a ride in the <a href="/">User App</a> and it will appear here, or create a test request.</p>
              <button className="btn btn-outline" onClick={createTestRequest} disabled={busy}>Create test request</button>
            </div>
          )}
          {error && <p className="form-msg" role="alert">{error}</p>}
        </section>

        <aside className="side-stack">
          <section className="card card-navy">
            <p className="eyebrow eyebrow-gold">Today</p>
            <div className="stat-row">
              <div><small>Earnings</small><b>{formatMoney(DRIVER.earningsTodayMinor)}</b></div>
              <div><small>Trips</small><b>{DRIVER.tripsToday}</b></div>
              <div><small>Online</small><b>{Math.floor(DRIVER.onlineMinutes / 60)}h {DRIVER.onlineMinutes % 60}m</b></div>
            </div>
            <div className="stat-row">
              <div><small><Star size={12} /> Rating</small><b>{DRIVER.rating}</b></div>
              <div><small>Acceptance</small><b>{Math.round(DRIVER.acceptance * 100)}%</b></div>
            </div>
          </section>
          <section className="card">
            <div className="card-head"><p className="eyebrow">Wallet</p><Wallet size={18} /></div>
            <b className="big-num">{formatMoney(DRIVER.walletMinor)}</b>
            <p className="muted small">Available for payout · next automatic payout tonight 11:00 PM</p>
            <button className="btn btn-outline btn-sm"><Banknote size={15} /> Cash out now</button>
          </section>
          <section className="card">
            <div className="card-head"><p className="eyebrow">Documents</p><FileText size={18} /></div>
            <ul className="doc-list">
              {DRIVER.documents.map(d => (
                <li key={d.name}>
                  {d.status === 'valid' ? <BadgeCheck size={17} className="ok" /> : <AlertTriangle size={17} className="warn" />}
                  <span><b>{d.name}</b><small>Expires {d.expires}</small></span>
                  {d.status !== 'valid' && <button className="link">Renew</button>}
                </li>
              ))}
            </ul>
          </section>
          <section className="card card-sand"><Car size={20} /><b>Safety first</b><p className="small">Requests can only be accepted while stopped. Rider phone numbers are masked; calls route through J’Ride.</p><CheckCircle2 size={16} /></section>
        </aside>
      </div>
    </main>
  );
}
