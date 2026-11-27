'use client';

declare global { interface Window { google?: any; __jrideMaps?: Promise<void> } }

/** Loads the Google Maps JS SDK once. Rejects when no browser key is configured. */
export function loadGoogleMaps(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('ssr'));
  if (window.google?.maps?.places) return Promise.resolve();
  if (window.__jrideMaps) return window.__jrideMaps;
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error('missing-key'));
  window.__jrideMaps = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places`;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { window.__jrideMaps = undefined; reject(new Error('load-failed')); };
    document.head.appendChild(s);
  });
  return window.__jrideMaps;
}
