import { Logo, RouteLoader } from '../components/brand/logo';

/** Splash / route-transition screen. */
export default function Loading() {
  return (
    <main className="splash">
      <Logo tone="dark" size={56} showTagline />
      <RouteLoader label="Loading J'Ride" />
    </main>
  );
}
