'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Logo } from './brand/logo';
import { AuthDialog } from './auth-dialog';
import { supabase } from '../lib/supabase-browser';

const APPS = [
  { href: '/', label: 'Ride', desc: 'User App' },
  { href: '/driver', label: 'Drive', desc: 'Driver App' },
  { href: '/company', label: 'Business', desc: 'Company App' },
  { href: '/admin', label: 'Admin', desc: 'Admin App' },
];

export function AppShell({ children, tone = 'light' }: { children: React.ReactNode; tone?: 'light' | 'dark' }) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => data.user && setName(data.user.user_metadata.full_name || data.user.email || 'Rider'));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setName(s?.user.user_metadata.full_name || s?.user.email || null));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className={`shell shell-${tone}`}>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="topbar-brand" aria-label="J'Ride home"><Logo tone={tone === 'dark' ? 'dark' : 'light'} size={34} /></Link>
          <nav className="app-switch" aria-label="J'Ride applications">
            {APPS.map(a => (
              <Link key={a.href} href={a.href} className={path === a.href ? 'active' : ''} aria-current={path === a.href ? 'page' : undefined}>
                {a.label}
              </Link>
            ))}
          </nav>
          <button className="btn btn-primary btn-sm topbar-sign" onClick={() => setAuthOpen(true)}>
            {name ? `Hi, ${name.split(' ')[0]}` : 'Sign in'} <ArrowRight size={15} />
          </button>
          <button className="icon-btn topbar-menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
        {menuOpen && (
          <div className="mobile-nav">
            {APPS.map(a => (
              <Link key={a.href} href={a.href} onClick={() => setMenuOpen(false)} className={path === a.href ? 'active' : ''}>
                <b>{a.label}</b><small>{a.desc}</small>
              </Link>
            ))}
            <button className="btn btn-primary" onClick={() => { setMenuOpen(false); setAuthOpen(true); }}>Sign in</button>
          </div>
        )}
      </header>
      {children}
      <footer className="site-footer">
        <div className="footer-inner">
          <Logo size={28} showTagline />
          <p className="footer-links"><a href="/safety">Safety</a><a href="#">Help Centre</a><a href="#">Terms</a><a href="#">Privacy</a><Link href="/brand">Brand</Link></p>
          <p className="footer-credit">Built by <b>MB-Connect Dev Team</b> · © {new Date().getFullYear()} J’Ride</p>
        </div>
      </footer>
      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} onAuthenticated={setName} />
    </div>
  );
}
