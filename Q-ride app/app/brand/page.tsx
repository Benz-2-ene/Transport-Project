import type { Metadata } from 'next';
import { Bell } from 'lucide-react';
import { AppShell } from '../../components/app-shell';
import { EmptyState, Logo, LogoMark, RouteLoader } from '../../components/brand/logo';

export const metadata: Metadata = { title: 'Brand' };

const PALETTE = [
  { name: 'Royal Blue', hex: '#1D3FAF', use: 'Primary actions, navigation, brand', ink: '#fff' },
  { name: 'Deep Navy', hex: '#0A1A3F', use: 'Headers, dark surfaces, text', ink: '#fff' },
  { name: 'Golden', hex: '#C9A13B', use: 'Rewards, premium, highlights', ink: '#0A1A3F' },
  { name: 'Gold Light', hex: '#E3C877', use: 'Accents on dark surfaces', ink: '#0A1A3F' },
  { name: 'Sand', hex: '#CBBBA0', use: 'Secondary surfaces, illustrations', ink: '#0A1A3F' },
  { name: 'Sand Mist', hex: '#F8F4EC', use: 'Page background', ink: '#0A1A3F' },
  { name: 'Charcoal', hex: '#23272F', use: 'Body text alternative', ink: '#fff' },
  { name: 'Slate', hex: '#5B6476', use: 'Secondary text (5.9:1 on white)', ink: '#fff' },
];

export default function BrandPage() {
  return (
    <AppShell>
      <main className="portal brand-page">
        <header className="portal-head"><div><p className="eyebrow">Brand system</p><h1>J’Ride identity</h1><p className="muted">Move Smarter. Ride Better. · Built by MB-Connect Dev Team</p></div></header>

        <section className="brand-grid">
          <article className="card brand-tile"><Logo size={44} /><small>Horizontal · light background</small><a href="/brand/logo-horizontal-light.svg" className="link">SVG</a></article>
          <article className="card card-navy brand-tile"><Logo tone="dark" size={44} /><small>Horizontal · dark background</small><a href="/brand/logo-horizontal-dark.svg" className="link link-gold">SVG</a></article>
          <article className="card brand-tile"><LogoMark size={64} /><small>Compact mark / favicon</small><a href="/brand/logo-compact.svg" className="link">SVG</a></article>
          <article className="card brand-tile"><img src="/brand/app-icon.svg" width={88} height={88} alt="J'Ride app icon" className="app-icon" /><small>App icon (1024², full-bleed)</small><a href="/brand/app-icon.svg" className="link">SVG</a></article>
          <article className="card card-navy brand-tile"><img src="/brand/splash.svg" width={70} height={150} alt="J'Ride splash screen" className="splash-thumb" /><small>Splash screen</small><RouteLoader /></article>
          <article className="card brand-tile"><EmptyState title="No trips yet" body="Empty-state illustration" /></article>
        </section>

        <h2 className="section-title">Colour</h2>
        <section className="swatches">
          {PALETTE.map(p => (
            <article key={p.hex} className="swatch">
              <span style={{ background: p.hex, color: p.ink }}>Aa</span>
              <b>{p.name}</b><code>{p.hex}</code><small>{p.use}</small>
            </article>
          ))}
        </section>

        <h2 className="section-title">Touchpoints</h2>
        <section className="touchpoints">
          <article className="notif">
            <LogoMark size={36} />
            <div><b>J’Ride · now</b><p>Emeka is 2 min away in a silver Toyota Camry (LND 482 KJ).</p></div>
            <Bell size={16} />
          </article>

          <article className="receipt">
            <header><Logo size={28} /><small>Receipt · 26 Nov 2026</small></header>
            <h3>Thanks for riding, Ada</h3>
            <p className="receipt-total">₦4,250</p>
            <dl>
              <div><dt>Base fare</dt><dd>₦700</dd></div>
              <div><dt>Distance · 8.4 km</dt><dd>₦1,596</dd></div>
              <div><dt>Time · 24 min</dt><dd>₦1,080</dd></div>
              <div><dt>Booking fee</dt><dd>₦100</dd></div>
              <div><dt>Rounding</dt><dd>₦24</dd></div>
              <div className="gold"><dt>J-Tokens earned</dt><dd>+42</dd></div>
            </dl>
            <footer>J’Ride Mobility Ltd · Move Smarter. Ride Better.</footer>
          </article>

          <article className="invoice">
            <header><Logo size={28} /><div><b>Tax invoice</b><small>INV-2026-10</small></div></header>
            <p><b>Bill to:</b> Northwind Logistics · Finance Dept</p>
            <table className="table">
              <thead><tr><th>Department</th><th>Rides</th><th>Amount</th></tr></thead>
              <tbody>
                <tr><td>Operations</td><td>512</td><td>₦3,104,200</td></tr>
                <tr><td>Sales</td><td>401</td><td>₦2,488,900</td></tr>
                <tr><td>Executive</td><td>96</td><td>₦1,302,400</td></tr>
                <tr><td>Finance</td><td>88</td><td>₦716,500</td></tr>
              </tbody>
            </table>
            <p className="invoice-total"><span>Total due 15 Nov 2026</span><b>₦7,612,000</b></p>
          </article>

          <article className="email">
            <div className="email-bar"><Logo tone="dark" size={26} /></div>
            <div className="email-body"><h3>Verify your email</h3><p>Use this code to finish setting up your J’Ride account:</p><p className="code">482 913</p><p className="muted small">The code expires in 10 minutes. If you didn’t request it, ignore this email.</p></div>
            <div className="email-foot">J’Ride · Built by MB-Connect Dev Team</div>
          </article>
        </section>
      </main>
    </AppShell>
  );
}
