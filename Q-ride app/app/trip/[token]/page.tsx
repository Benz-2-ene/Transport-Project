'use client';
import { useEffect, useState } from 'react';
import { Logo } from '../../../components/brand/logo';

interface Share { status: string; pickup: string; destination: string; etaMinutes: number | null; driver: string | null; vehicle: string | null; plate: string | null; driverLocation: { lat: number; lng: number; updated_at: string } | null; expiresAt: string }

/** Public trip-sharing page (PRD §32). Refreshes every 15 s until the link expires. */
export default function SharedTrip({ params }: { params: { token: string } }) {
  const [trip, setTrip] = useState<Share | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const load = () => fetch(`/api/v1/trip-shares/${params.token}`).then(async r => { const j = await r.json(); if (r.ok) setTrip(j); else setError(j.error?.message ?? 'Link unavailable'); });
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [params.token]);

  return (
    <main className="portal shared-trip">
      <Logo size={32} />
      {error ? <p className="banner banner-muted">{error}</p> : !trip ? <p className="muted">Loading trip…</p> : (
        <section className="card">
          <p className="eyebrow">Shared trip · {trip.status.replace(/_/g, ' ')}</p>
          <h1>{trip.pickup} → {trip.destination}</h1>
          <dl className="policy">
            <div><dt>Driver</dt><dd>{trip.driver ?? 'Not assigned yet'}</dd></div>
            <div><dt>Vehicle</dt><dd>{trip.vehicle ?? '–'} {trip.plate && `· ${trip.plate}`}</dd></div>
            <div><dt>Estimated trip time</dt><dd>{trip.etaMinutes ? `${trip.etaMinutes} min` : '–'}</dd></div>
            <div><dt>Driver location</dt><dd>{trip.driverLocation ? <a href={`https://www.google.com/maps?q=${trip.driverLocation.lat},${trip.driverLocation.lng}`} target="_blank" rel="noreferrer">View on map</a> : '–'}</dd></div>
          </dl>
          <p className="muted small">Link expires {new Date(trip.expiresAt).toLocaleString()}.</p>
        </section>
      )}
    </main>
  );
}
