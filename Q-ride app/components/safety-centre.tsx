'use client';
import { useEffect, useState } from 'react';
import { Headphones, LoaderCircle, Phone, Share2, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react';
import { api, ApiError, DEMO_USERS } from '../lib/client/api';

interface ActiveRide { id: string; status: string; pickup: { label: string }; destination: { label: string } }
const ACTIVE = ['requested', 'searching_for_driver', 'driver_assigned', 'driver_accepted', 'driver_en_route', 'driver_arrived', 'trip_started'];

/** Safety Centre (PRD §31): SOS, emergency numbers, trip sharing, incident reporting, instructions, support. */
export function SafetyCentre() {
  const [numbers, setNumbers] = useState<{ label: string; number: string }[]>([]);
  const [ride, setRide] = useState<ActiveRide | null>(null);
  const [kind, setKind] = useState('unsafe_driving');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ emergencyNumbers: { label: string; number: string }[] }>('/api/v1/safety').then(r => setNumbers(r.emergencyNumbers)).catch(() => setNumbers([{ label: 'Emergency', number: '112' }]));
    api<{ rides: ActiveRide[] }>('/api/v1/rides', { as: DEMO_USERS.rider }).then(r => setRide(r.rides.find(x => ACTIVE.includes(x.status)) ?? null)).catch(() => undefined);
  }, []);

  const position = () => new Promise<GeolocationCoordinates | null>(res => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => res(p.coords), () => res(null), { timeout: 5000 }) : res(null));

  async function report(k: string) {
    if (k === 'sos' && !window.confirm('Send an SOS to the J’Ride safety team now?')) return;
    setBusy(true); setMsg('');
    try {
      const c = await position();
      await api('/api/v1/safety', { as: DEMO_USERS.rider, body: { kind: k, rideId: ride?.id, lat: c?.latitude, lng: c?.longitude } });
      setMsg(k === 'sos' ? 'SOS sent. The safety team will call you back. If you are in danger, call 112 now.' : 'Report received. Our safety team will follow up.');
    } catch (e) { setMsg(e instanceof ApiError ? e.message : 'Could not send. Call 112 in an emergency.'); } finally { setBusy(false); }
  }

  async function share() {
    if (!ride) return;
    try {
      const r = await api<{ url: string }>(`/api/v1/rides/${ride.id}/share`, { as: DEMO_USERS.rider, body: {} });
      if (navigator.share) await navigator.share({ title: 'My J’Ride trip', url: r.url }).catch(() => undefined);
      else { await navigator.clipboard.writeText(r.url); setMsg('Trip link copied. It expires in 12 hours.'); }
    } catch (e) { setMsg(e instanceof ApiError ? e.message : 'Could not create a link.'); }
  }

  return (
    <main className="portal">
      <header className="portal-head"><div><p className="eyebrow">Safety Centre</p><h1>Help is one tap away</h1><p className="muted">{ride ? `Active trip: ${ride.pickup.label} → ${ride.destination.label}` : 'No active trip'}</p></div></header>
      <div className="two-col">
        <section className="card">
          <button className="btn btn-xl sos-big" disabled={busy} onClick={() => report('sos')}>{busy ? <LoaderCircle className="spin" /> : <ShieldAlert />} SOS: alert J’Ride safety team</button>
          {msg && <p className="banner banner-muted" role="status">{msg}</p>}
          <h2><Phone size={18} /> Emergency numbers</h2>
          <ul className="doc-list">{numbers.map(n => <li key={n.number}><Phone size={16} /><span><b>{n.label}</b></span><a className="btn btn-outline btn-sm" href={`tel:${n.number}`}>Call {n.number}</a></li>)}</ul>
          <button className="btn btn-outline" onClick={share} disabled={!ride}><Share2 size={16} /> Share live trip</button>
        </section>
        <section className="card">
          <h2><TriangleAlert size={18} /> Report an incident</h2>
          <label className="field"><span>What happened?</span>
            <select value={kind} onChange={e => setKind(e.target.value)} className="select-plain">
              <option value="unsafe_driving">Unsafe driving</option><option value="harassment">Harassment</option><option value="route_deviation">Route deviation</option><option value="accident">Accident</option><option value="other">Other</option>
            </select>
          </label>
          <button className="btn btn-primary" disabled={busy} onClick={() => report(kind)}>Submit report</button>
          <h2><ShieldCheck size={18} /> Before every trip</h2>
          <ul className="safety-tips"><li>Check the plate and driver photo match the app.</li><li>Give your 4-digit trip PIN only to your driver, inside the car.</li><li>Sit in the back and share your trip with someone you trust.</li></ul>
          <a className="btn btn-ghost" href="mailto:support@jride.example"><Headphones size={16} /> Contact support</a>
        </section>
      </div>
    </main>
  );
}
