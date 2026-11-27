'use client';
import { useCallback, useEffect, useState } from 'react';
import { Banknote, Coins, Landmark, LoaderCircle, Plus, Wallet } from 'lucide-react';
import { api, ApiError, newIdempotencyKey } from '../lib/client/api';
import { formatMoney } from '../lib/domain/money';
import { EmptyState } from './brand/logo';

interface W { id: string; owner_type: string; available_minor: number }
interface Entry { id: string; kind: string; amount_minor: number; balance_after_minor: number | null; created_at: string }
interface Withdrawal { id: string; amount_minor: number; fee_minor: number; status: string; failure_reason: string | null; created_at: string }
interface Data { wallets: W[]; entries: Entry[]; summary: Record<string, number>; withdrawals: Withdrawal[]; bankAccount: { account_last4: string; account_name: string } | null; tokens: { balance: number; threshold: number; rewardMinor: number; toNextMilestone: number } }

const LABEL: Record<string, string> = { driver: 'Driver earnings', customer: 'Wallet balance', customer_reward: 'Reward balance' };

/** Wallet (PRD §38, §41, §42): balances come from the server ledger; nothing is computed in the browser. */
export function WalletApp() {
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [topup, setTopup] = useState('5000');
  const [wd, setWd] = useState('');
  const [acct, setAcct] = useState({ accountNumber: '', bankCode: '' });

  const load = useCallback(() => api<Data>('/api/v1/wallets').then(setD).catch((e: ApiError) => setMsg(e.status === 401 ? 'Sign in to see your wallet.' : e.message)), []);
  useEffect(() => {
    load();
    const t = new URLSearchParams(window.location.search).get('topup');
    if (t) setMsg(t === 'success' ? 'Top-up received and credited.' : t === 'pending' ? 'Top-up is still being confirmed.' : 'Top-up was not completed.');
  }, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg('');
    try { await fn(); setMsg(ok); await load(); } catch (e) { setMsg(e instanceof ApiError ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  };
  const naira = (s: string) => Math.round(Number(s) * 100);
  const isDriver = d?.wallets.some(w => w.owner_type === 'driver');

  return (
    <main className="portal">
      <header className="portal-head"><div><p className="eyebrow">Wallet</p><h1>Your money, on the ledger</h1></div></header>
      {msg && <p className="banner banner-muted" role="status">{msg}</p>}
      {!d ? <p className="muted">{msg ? '' : 'Loading…'}</p> : <>
        <div className="kpi-grid">
          {d.wallets.length === 0 && <article className="card kpi"><small>Wallet balance</small><b>{formatMoney(0)}</b><span>No transactions yet</span></article>}
          {d.wallets.map(w => <article key={w.id} className="card kpi"><small>{LABEL[w.owner_type] ?? w.owner_type}</small><b>{formatMoney(Number(w.available_minor))}</b><span>Available</span></article>)}
          <article className="card kpi card-navy"><small><Coins size={13} /> J-Tokens</small><b>{d.tokens.balance.toLocaleString()}</b>
            <div className="meter"><span style={{ width: `${((d.tokens.threshold - d.tokens.toNextMilestone) / d.tokens.threshold) * 100}%` }} /></div>
            <span>{d.tokens.toNextMilestone.toLocaleString()} to your next {formatMoney(d.tokens.rewardMinor)} reward</span></article>
        </div>

        <div className="two-col">
          <section className="card">
            <h2><Wallet size={18} /> Transactions</h2>
            {d.entries.length === 0 ? <EmptyState title="No transactions yet" body="Completed rides, top-ups and rewards appear here." /> : (
              <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Balance</th></tr></thead>
                <tbody>{d.entries.map(e => <tr key={e.id}><td>{new Date(e.created_at).toLocaleString()}</td><td>{e.kind.replace(/_/g, ' ')}</td><td>{formatMoney(Number(e.amount_minor))}</td><td>{e.balance_after_minor != null ? formatMoney(Number(e.balance_after_minor)) : '–'}</td></tr>)}</tbody></table></div>
            )}
          </section>
          <section className="card">
            <h2><Plus size={18} /> Top up wallet</h2>
            <div className="promo"><span>₦</span><input aria-label="Top-up amount" inputMode="numeric" value={topup} onChange={e => setTopup(e.target.value.replace(/\D/g, ''))} />
              <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => run(async () => { const r = await api<{ payment: { authorizationUrl: string } }>('/api/v1/wallets', { body: { amountMinor: naira(topup) }, idempotencyKey: newIdempotencyKey('topup') }); window.location.href = r.payment.authorizationUrl; }, 'Redirecting to secure checkout…')}>Pay by card</button></div>

            {isDriver && <>
              <h2><Landmark size={18} /> Payout account</h2>
              {d.bankAccount ? <p className="muted">{d.bankAccount.account_name} · ••••{d.bankAccount.account_last4} (verified)</p> : (
                <div className="booking-controls">
                  <input className="select-plain" placeholder="Account number" inputMode="numeric" maxLength={10} value={acct.accountNumber} onChange={e => setAcct({ ...acct, accountNumber: e.target.value.replace(/\D/g, '') })} />
                  <input className="select-plain" placeholder="Bank code (e.g. 058)" inputMode="numeric" value={acct.bankCode} onChange={e => setAcct({ ...acct, bankCode: e.target.value.replace(/\D/g, '') })} />
                  <button className="btn btn-outline" disabled={busy} onClick={() => run(() => api('/api/v1/wallets/bank-account', { body: acct }), 'Bank account verified.')}>Verify account</button>
                </div>
              )}
              <h2><Banknote size={18} /> Withdraw earnings</h2>
              <div className="promo"><span>₦</span><input aria-label="Withdrawal amount" inputMode="numeric" value={wd} onChange={e => setWd(e.target.value.replace(/\D/g, ''))} />
                <button className="btn btn-primary btn-sm" disabled={busy || !wd} onClick={() => run(() => api('/api/v1/wallets/withdrawals', { body: { amountMinor: naira(wd) }, idempotencyKey: newIdempotencyKey('wd') }), 'Withdrawal requested. Finance will review it.')}>{busy ? <LoaderCircle className="spin" size={16} /> : 'Request'}</button></div>
              <ul className="doc-list">{d.withdrawals.map(w => <li key={w.id}><Banknote size={16} /><span><b>{formatMoney(Number(w.amount_minor))}</b><small>{new Date(w.created_at).toLocaleDateString()} · fee {formatMoney(Number(w.fee_minor))}{w.failure_reason ? ` · ${w.failure_reason}` : ''}</small></span><span className="pill pill-muted">{w.status}</span></li>)}</ul>
            </>}
          </section>
        </div>
      </>}
    </main>
  );
}
