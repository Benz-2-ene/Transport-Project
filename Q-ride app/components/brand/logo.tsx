/**
 * J'Ride brand mark: a white "J" drawn as a road curve, with a golden
 * location pin standing in for the apostrophe. Original artwork.
 */
type Tone = 'light' | 'dark';

export function LogoMark({ size = 36, title = "J'Ride" }: { size?: number; title?: string }) {
  const id = `jr-grad-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title} className="logo-mark">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2347C4" />
          <stop offset="1" stopColor="#0A1A3F" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill={`url(#${id})`} />
      <path d="M34 15v22.5c0 6.4-5.1 11.5-11.5 11.5H19" fill="none" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" />
      <path d="M34 20v14" fill="none" stroke="#0A1A3F" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" opacity=".55" />
      <path d="M46.5 11.5c3.4 0 6 2.6 6 5.9 0 4.4-6 10.6-6 10.6s-6-6.2-6-10.6c0-3.3 2.6-5.9 6-5.9z" fill="#E3C877" />
      <circle cx="46.5" cy="17.3" r="2.1" fill="#0A1A3F" />
    </svg>
  );
}

export function Logo({ tone = 'light', size = 34, showTagline = false }: { tone?: Tone; size?: number; showTagline?: boolean }) {
  return (
    <span className={`logo logo-${tone}`}>
      <LogoMark size={size} />
      <span className="logo-text">
        <span className="logo-word">J<span className="logo-apos">’</span>RIDE</span>
        {showTagline && <span className="logo-tagline">Move Smarter. Ride Better.</span>}
      </span>
    </span>
  );
}

/** Animated loader used by the splash screen and async states. */
export function RouteLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <span className="route-loader" role="status" aria-label={label}>
      <svg viewBox="0 0 120 24" width="120" height="24" aria-hidden="true">
        <path d="M6 12h108" stroke="currentColor" strokeOpacity=".18" strokeWidth="4" strokeLinecap="round" />
        <path className="route-loader-dash" d="M6 12h108" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <circle className="route-loader-dot" cx="6" cy="12" r="6" fill="#C9A13B" />
      </svg>
    </span>
  );
}

/** Empty-state illustration: an open road with a waiting pin. */
export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty-state">
      <svg viewBox="0 0 160 90" width="160" height="90" aria-hidden="true">
        <ellipse cx="80" cy="78" rx="70" ry="8" fill="var(--sand-100)" />
        <path d="M20 76c30-6 40-30 60-40s40-8 60-26" fill="none" stroke="var(--sand)" strokeWidth="10" strokeLinecap="round" />
        <path d="M20 76c30-6 40-30 60-40s40-8 60-26" fill="none" stroke="#fff" strokeWidth="1.6" strokeDasharray="5 6" />
        <path d="M118 6c6 0 10.5 4.5 10.5 10.3 0 7.7-10.5 18.7-10.5 18.7S107.5 24 107.5 16.3C107.5 10.5 112 6 118 6z" fill="var(--royal)" />
        <circle cx="118" cy="16.3" r="3.6" fill="#E3C877" />
      </svg>
      <b>{title}</b>
      <p>{body}</p>
    </div>
  );
}
