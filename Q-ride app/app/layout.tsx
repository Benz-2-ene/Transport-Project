import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { default: "J'Ride | Move Smarter. Ride Better.", template: "%s · J'Ride" },
  description: "J'Ride enterprise mobility platform — rides, drivers, business travel and operations. Built by MB-Connect Dev Team.",
  applicationName: "J'Ride",
  authors: [{ name: 'MB-Connect Dev Team' }],
  icons: { apple: '/brand/app-icon.svg' },
  themeColor: '#0A1A3F',
  viewport: { width: 'device-width', initialScale: 1 },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
