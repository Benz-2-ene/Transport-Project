'use client';
import { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps } from '../../lib/client/google-maps';
import type { Point } from './location-input';
import { haversineMeters } from '../../lib/domain/routepass';

/**
 * Live Google map with driving route when a browser key is configured;
 * otherwise a branded route illustration. Reports measured distance/duration.
 */
export function RouteMap({ pickup, destination, onMeasured, driver }: { pickup: Point; destination: Point; onMeasured: (m: { km: number; minutes: number } | null) => void; driver?: { lat: number; lng: number } | null }) {
  const driverMarker = useRef<any>(null);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const renderer = useRef<any>(null);
  const [live, setLive] = useState(false);
  const measured = useRef(onMeasured);
  measured.current = onMeasured;

  useEffect(() => {
    let active = true;
    loadGoogleMaps().then(() => {
      if (!active || !el.current) return;
      const g = window.google.maps;
      map.current = new g.Map(el.current, { center: { lat: 6.4541, lng: 3.3947 }, zoom: 12, disableDefaultUI: true, zoomControl: true, styles: MAP_STYLE });
      renderer.current = new g.DirectionsRenderer({ map: map.current, suppressMarkers: false, polylineOptions: { strokeColor: '#1D3FAF', strokeWeight: 6 } });
      setLive(true);
    }).catch(() => setLive(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!live || pickup.lat == null || destination.lat == null) return;
    const g = window.google.maps;
    new g.DirectionsService().route(
      { origin: { lat: pickup.lat, lng: pickup.lng }, destination: { lat: destination.lat, lng: destination.lng }, travelMode: g.TravelMode.DRIVING, drivingOptions: { departureTime: new Date() } },
      (res: any, status: string) => {
        if (status !== 'OK') { measured.current(null); return; }
        renderer.current.setDirections(res);
        const leg = res.routes[0].legs[0];
        measured.current({ km: leg.distance.value / 1000, minutes: Math.ceil((leg.duration_in_traffic ?? leg.duration).value / 60) });
      },
    );
  }, [live, pickup.lat, pickup.lng, destination.lat, destination.lng]);

  useEffect(() => {
    if (!live || !driver) return;
    const g = window.google.maps;
    driverMarker.current ??= new g.Marker({ map: map.current, title: 'Your driver', icon: { path: g.SymbolPath.FORWARD_CLOSED_ARROW, scale: 6, fillColor: '#C9A13B', fillOpacity: 1, strokeColor: '#0A1A3F', strokeWeight: 2 } });
    driverMarker.current.setPosition(driver);
  }, [live, driver?.lat, driver?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="route-map">
      <div ref={el} className="route-map-canvas" aria-label="Route map" />
      {!live && (
        <svg className="route-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0v40" fill="none" stroke="#fff" strokeOpacity=".06" /></pattern>
          </defs>
          <rect width="400" height="300" fill="url(#grid)" />
          <path d="M-20 220C80 200 120 120 210 140s140-40 230-90" fill="none" stroke="#fff" strokeOpacity=".08" strokeWidth="26" />
          <path d="M-20 70c90 30 160-10 220 40s120 140 240 120" fill="none" stroke="#fff" strokeOpacity=".06" strokeWidth="18" />
          <path className="route-art-path" d="M90 220C140 200 150 150 200 140s110-30 130-80" fill="none" stroke="#E3C877" strokeWidth="5" strokeLinecap="round" />
          <circle cx="90" cy="220" r="11" fill="#fff" /><circle cx="90" cy="220" r="5" fill="#1D3FAF" />
          <path d="M330 34c8 0 14 6 14 13.5 0 10-14 24.5-14 24.5s-14-14.5-14-24.5C316 40 322 34 330 34z" fill="#E3C877" />
          <circle cx="330" cy="47.5" r="4.5" fill="#0A1A3F" />
        </svg>
      )}
      <div className="route-map-badge">{driver && pickup.lat != null ? `Driver ${(haversineMeters(driver, { lat: pickup.lat, lng: pickup.lng! }) / 1000).toFixed(1)} km from pickup · ` : ''}{live ? 'Live traffic · Google Maps' : 'Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for live maps'}</div>
    </div>
  );
}

const MAP_STYLE = [
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', stylers: [{ color: '#c9d6ee' }] },
  { featureType: 'landscape', stylers: [{ color: '#f4f1ea' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#e3d6bd' }] },
];
