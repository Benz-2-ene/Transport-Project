'use client';
import { useEffect, useRef } from 'react';
import { PLACES } from '../../lib/demo-data';
import { loadGoogleMaps } from '../../lib/client/google-maps';

export interface Point { label: string; lat?: number; lng?: number }

/** Text input with Google Places autocomplete when available, otherwise a curated Lagos list. */
export function LocationInput({ id, label, value, onChange, icon, placeholder }: { id: string; label: string; value: Point; onChange: (p: Point) => void; icon: React.ReactNode; placeholder: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    let active = true;
    loadGoogleMaps().then(() => {
      if (!active || !ref.current || !window.google) return;
      const ac = new window.google.maps.places.Autocomplete(ref.current, { fields: ['formatted_address', 'geometry', 'name'], componentRestrictions: { country: 'ng' } });
      ac.addListener('place_changed', () => {
        const p = ac.getPlace();
        const loc = p.geometry?.location;
        cb.current({ label: p.name || p.formatted_address || '', lat: loc?.lat(), lng: loc?.lng() });
      });
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  return (
    <label className="loc-field" htmlFor={id}>
      <span className="loc-icon" aria-hidden="true">{icon}</span>
      <span className="sr-only">{label}</span>
      <input
        id={id}
        ref={ref}
        list={`${id}-list`}
        value={value.label}
        placeholder={placeholder}
        autoComplete="off"
        onChange={e => {
          const match = PLACES.find(p => p.label.toLowerCase() === e.target.value.toLowerCase());
          onChange(match ? { label: match.label, lat: match.lat, lng: match.lng } : { label: e.target.value });
        }}
      />
      <datalist id={`${id}-list`}>{PLACES.map(p => <option key={p.id} value={p.label}>{p.area}</option>)}</datalist>
    </label>
  );
}
