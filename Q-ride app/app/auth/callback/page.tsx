'use client';
import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase-browser';
import { Logo, RouteLoader } from '../../../components/brand/logo';

export default function AuthCallback() {
  const [message, setMessage] = useState('Completing your secure sign-in…');
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code');
    if (!supabase || !code) { setMessage('Sign-in could not be completed. Please return and try again.'); return; }
    supabase.auth.exchangeCodeForSession(code).then(({ error }) =>
      error ? setMessage('Sign-in could not be completed. Please return and try again.') : window.location.replace('/'),
    );
  }, []);
  return (
    <main className="splash">
      <Logo tone="dark" size={52} />
      <RouteLoader label="Signing in" />
      <p>{message}</p>
    </main>
  );
}
