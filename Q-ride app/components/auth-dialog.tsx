'use client';

import { useEffect, useState } from 'react';
import { LoaderCircle, Mail, Phone, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../lib/supabase-browser';
import { LogoMark } from './brand/logo';

type Mode = 'phone' | 'email';

export function AuthDialog({ open, onClose, onAuthenticated }: { open: boolean; onClose: () => void; onAuthenticated: (name: string) => void }) {
  const [mode, setMode] = useState<Mode>('phone');
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Hooks run unconditionally (the previous version called useEffect after an early return).
  useEffect(() => { if (!open) { setMessage(''); setOtp(''); setOtpSent(false); } }, [open]);
  useEffect(() => {
    if (!open || !supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) { onAuthenticated(data.user.user_metadata.full_name || data.user.email || 'Rider'); onClose(); }
    });
  }, [open, onAuthenticated, onClose]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const needsConfig = () => { setMessage('Sign-in needs Supabase settings in .env.local.'); return !supabase; };

  async function sendOtp() {
    if (!supabase) return needsConfig();
    setLoading(true); setMessage('');
    const { error } = mode === 'phone'
      ? await supabase.auth.signInWithOtp({ phone: identifier.trim() })
      : await supabase.auth.signInWithOtp({ email: identifier.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    setLoading(false);
    if (error) setMessage(error.message);
    else { setOtpSent(true); setMessage(mode === 'phone' ? 'We sent a 6-digit code by SMS.' : 'Check your inbox for a code or sign-in link.'); }
  }

  async function verifyOtp() {
    if (!supabase) return needsConfig();
    setLoading(true);
    const { data, error } = mode === 'phone'
      ? await supabase.auth.verifyOtp({ phone: identifier.trim(), token: otp, type: 'sms' })
      : await supabase.auth.verifyOtp({ email: identifier.trim(), token: otp, type: 'email' });
    setLoading(false);
    if (error) { setMessage(error.message); return; }
    onAuthenticated(data.user?.user_metadata.full_name || data.user?.email || data.user?.phone || 'Rider');
    onClose();
  }

  async function oauth(provider: 'google' | 'apple') {
    if (!supabase) return needsConfig();
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) { setMessage(error.message); setLoading(false); }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={e => e.target === e.currentTarget && onClose()}>
      <section className="modal">
        <button className="icon-btn modal-close" aria-label="Close" onClick={onClose}><X size={20} /></button>
        <LogoMark size={44} />
        <p className="eyebrow">Welcome to J’Ride</p>
        <h2 id="auth-title">Sign in or create an account</h2>
        <div className="segmented" role="tablist">
          <button role="tab" aria-selected={mode === 'phone'} className={mode === 'phone' ? 'on' : ''} onClick={() => { setMode('phone'); setOtpSent(false); }}><Phone size={15} /> Phone</button>
          <button role="tab" aria-selected={mode === 'email'} className={mode === 'email' ? 'on' : ''} onClick={() => { setMode('email'); setOtpSent(false); }}><Mail size={15} /> Email</button>
        </div>
        <label className="field">
          <span>{mode === 'phone' ? 'Mobile number' : 'Email address'}</span>
          <input value={identifier} onChange={e => setIdentifier(e.target.value)} type={mode === 'phone' ? 'tel' : 'email'} placeholder={mode === 'phone' ? '+234 801 234 5678' : 'you@example.com'} autoComplete={mode === 'phone' ? 'tel' : 'email'} />
        </label>
        {otpSent && (
          <label className="field">
            <span>Verification code</span>
            <input value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" />
          </label>
        )}
        <button className="btn btn-primary btn-block" disabled={loading || !identifier} onClick={otpSent ? verifyOtp : sendOtp}>
          {loading && <LoaderCircle className="spin" size={18} />} {otpSent ? 'Verify and continue' : 'Send code'}
        </button>
        <div className="divider"><span>or</span></div>
        <div className="oauth-row">
          <button className="btn btn-outline" onClick={() => oauth('google')} disabled={loading}><span className="g-mark">G</span> Google</button>
          <button className="btn btn-outline" onClick={() => oauth('apple')} disabled={loading}> Apple</button>
        </div>
        <p className="note"><ShieldCheck size={16} /> We verify every account by OTP. Your phone number is masked from drivers.</p>
        {message && <p className="form-msg" role="status">{message}</p>}
      </section>
    </div>
  );
}
