'use client';
import { useCallback, useEffect, useState } from 'react';
import { Check, Download, LoaderCircle, PlugZap, Search, X } from 'lucide-react';
import { api, ApiError } from '../../lib/client/api';
import { supabase } from '../../lib/supabase-browser';
import { formatMoney } from '../../lib/domain/money';
import { EmptyState } from '../brand/logo';

const useMsg = () => { const [msg, setMsg] = useState(''); const fail = (e: unknown) => setMsg(e instanceof ApiError ? e.message : 'Something went wrong.'); return { msg, setMsg, fail }; };
const Msg = ({ msg }: { msg: string }) => (msg ? <p className="banner banner-muted" role="status">{msg}</p> : null);

interface Version { id: string; value: Record<string, unknown>; effective_from: string; effective_to: string | null; created_by: string; approved_by: string | null }
interface Setting { key: string; label: string; defaults: Record<string, unknown>; effective: Record<string, unknown>; versions: Version[] }

/** Configuration Centre (PRD §60, §61, §64, §65): search, propose dated versions, four-eyes approval. */
export function ConfigCentre() {
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ settings: Setting[]; integrations: { provider: string; label: string; fields: string[] }[]; canApprove: boolean } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const { msg, setMsg, fail } = useMsg();
  const load = useCallback(() => api<NonNullable<typeof data>>(`/api/v1/admin/config?q=${encodeURIComponent(q)}`).then(setData).catch(fail), [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  async function propose(s: Setting) {
    const d = drafts[s.key] ?? {};
    const value = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== '').map(([k, v]) => [k, typeof s.defaults[k] === 'number' ? Number(v) : typeof s.defaults[k] === 'boolean' ? v === 'true' : v]));
    try { await api('/api/v1/admin/config', { body: { key: s.key, value, effectiveFrom: d.__from || undefined } }); setMsg('Proposal saved. A second administrator must approve it.'); setDrafts({ ...drafts, [s.key]: {} }); load(); } catch (e) { fail(e); }
  }
  const decide = (id: string, decision: 'approve' | 'reject') => api(`/api/v1/admin/config/${id}`, { body: { decision } }).then(() => { setMsg(`Version ${decision === 'approve' ? 'approved' : 'rejected'}.`); load(); }).catch(fail);

  return (
    <>
      <div className="promo config-search"><Search size={16} /><input aria-label="Search settings" placeholder="Search settings, e.g. commission, WhatsApp, withdrawal" value={q} onChange={e => setQ(e.target.value)} /></div>
      <Msg msg={msg} />
      {data?.integrations.map(i => <p key={i.provider} className="banner banner-muted"><PlugZap size={15} /> {i.label}: {i.fields.join(', ')} · manage under Integrations</p>)}
      {!data ? <p className="muted">Loading…</p> : data.settings.map(s => (
        <section key={s.key} className="card">
          <div className="card-head"><div><p className="eyebrow">{s.key}</p><h2>{s.label}</h2></div></div>
          <div className="table-wrap"><table className="table"><thead><tr><th>Field</th><th>Effective now</th><th>Default</th><th>Propose</th></tr></thead>
            <tbody>{Object.keys(s.defaults).map(f => (
              <tr key={f}><td><b>{f}</b></td><td>{String(s.effective[f])}</td><td className="muted">{String(s.defaults[f])}</td>
                <td><input className="select-plain cfg-input" aria-label={`New ${f}`} placeholder={String(s.effective[f])} value={drafts[s.key]?.[f] ?? ''} onChange={e => setDrafts({ ...drafts, [s.key]: { ...drafts[s.key], [f]: e.target.value } })} /></td></tr>
            ))}</tbody></table></div>
          <div className="booking-controls">
            <label className="field"><span>Effective from</span><input type="datetime-local" value={drafts[s.key]?.__from ?? ''} onChange={e => setDrafts({ ...drafts, [s.key]: { ...drafts[s.key], __from: e.target.value } })} /></label>
            <button className="btn btn-primary" onClick={() => propose(s)} disabled={!Object.entries(drafts[s.key] ?? {}).some(([k, v]) => k !== '__from' && v)}>Propose new version</button>
          </div>
          {s.versions.length > 0 && <ul className="approval-list">{s.versions.map(v => (
            <li key={v.id}><div><b>{JSON.stringify(v.value)}</b><small>from {new Date(v.effective_from).toLocaleString()}{v.effective_to ? ` to ${new Date(v.effective_to).toLocaleString()}` : ''}</small></div>
              <span className={`pill ${v.approved_by ? 'pill-green' : 'pill-gold'}`}>{v.approved_by ? 'Approved' : 'Pending approval'}</span>
              {!v.approved_by && data.canApprove ? <div className="approval-actions"><button className="icon-btn icon-btn-danger" aria-label="Reject" onClick={() => decide(v.id, 'reject')}><X size={18} /></button><button className="icon-btn icon-btn-ok" aria-label="Approve" onClick={() => decide(v.id, 'approve')}><Check size={18} /></button></div> : <span />}
            </li>))}</ul>}
        </section>
      ))}
    </>
  );
}

interface Integration { provider: string; label: string; kind: string; secretFields: string[]; settingFields: string[]; enabled: boolean; masked: Record<string, string>; settings: Record<string, string>; status: string; lastSuccessAt: string | null; lastError: string | null; logs: { ok: boolean; message: string; created_at: string }[] }

/** API & Integration Centre (PRD §62–63): masked credentials, enable/disable, test connection, status, logs. */
export function Integrations() {
  const [data, setData] = useState<{ integrations: Integration[]; canManage: boolean; encryptionReady: boolean } | null>(null);
  const [form, setForm] = useState<Record<string, Record<string, string>>>({});
  const [busy, setBusy] = useState('');
  const { msg, setMsg, fail } = useMsg();
  const load = () => api<NonNullable<typeof data>>('/api/v1/admin/integrations').then(setData).catch(fail);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(i: Integration, enabled?: boolean) {
    const f = form[i.provider] ?? {};
    setBusy(i.provider);
    try {
      await api(`/api/v1/admin/integrations/${i.provider}`, { body: { enabled, secrets: Object.fromEntries(i.secretFields.map(k => [k, f[k] ?? ''])), settings: Object.fromEntries(i.settingFields.filter(k => f[k] !== undefined).map(k => [k, f[k]])) } });
      setForm({ ...form, [i.provider]: {} }); setMsg(`${i.label} saved.`); load();
    } catch (e) { fail(e); } finally { setBusy(''); }
  }
  async function test(i: Integration) {
    setBusy(i.provider);
    try { const r = await api<{ ok: boolean; message: string }>(`/api/v1/admin/integrations/${i.provider}/test`, { body: {} }); setMsg(`${i.label}: ${r.message}`); load(); } catch (e) { fail(e); } finally { setBusy(''); }
  }

  return (
    <>
      <Msg msg={msg} />
      {data && !data.encryptionReady && <p className="banner banner-gold">APP_ENCRYPTION_KEY is not set on the server, so credentials cannot be stored.</p>}
      {data?.integrations.map(i => (
        <section key={i.provider} className="card">
          <div className="card-head"><div><p className="eyebrow">{i.kind}</p><h2>{i.label}</h2></div>
            <span className={`pill ${i.status === 'operational' ? 'pill-green' : i.status === 'down' ? 'pill-red' : 'pill-muted'}`}>{i.status}</span></div>
          <p className="muted small">Last success: {i.lastSuccessAt ? new Date(i.lastSuccessAt).toLocaleString() : 'never'}{i.lastError ? ` · Last error: ${i.lastError}` : ''}</p>
          <div className="booking-controls">
            {[...i.secretFields, ...i.settingFields].map(f => (
              <label key={f} className="field"><span>{f}{i.secretFields.includes(f) ? ' (secret)' : ''}</span>
                <input type={i.secretFields.includes(f) ? 'password' : 'text'} autoComplete="off" disabled={!data.canManage}
                  placeholder={i.secretFields.includes(f) ? i.masked[f] ?? 'not set' : i.settings[f] ?? ''} value={form[i.provider]?.[f] ?? ''}
                  onChange={e => setForm({ ...form, [i.provider]: { ...form[i.provider], [f]: e.target.value } })} /></label>
            ))}
          </div>
          {data.canManage && <div className="chip-row">
            <button className="btn btn-primary btn-sm" disabled={busy === i.provider} onClick={() => save(i)}>{busy === i.provider ? <LoaderCircle className="spin" size={14} /> : 'Save'}</button>
            <button className="btn btn-outline btn-sm" disabled={busy === i.provider} onClick={() => save(i, !i.enabled)}>{i.enabled ? 'Disable' : 'Enable'}</button>
            <button className="btn btn-outline btn-sm" disabled={busy === i.provider} onClick={() => test(i)}>Test connection</button>
          </div>}
          {i.logs.length > 0 && <ul className="doc-list">{i.logs.map((l, n) => <li key={n}><span className={`status-dot ${l.ok ? '' : 'degraded'}`} /><span><small>{new Date(l.created_at).toLocaleString()} · {l.message}</small></span></li>)}</ul>}
        </section>
      ))}
    </>
  );
}

interface Wd { id: string; driver_id: string; amount_minor: number; fee_minor: number; status: string; failure_reason: string | null; created_at: string }

/** Withdrawal queue (PRD §40): pending → approved/rejected → processing → completed/failed. */
export function Withdrawals() {
  const [status, setStatus] = useState('pending');
  const [rows, setRows] = useState<Wd[] | null>(null);
  const { msg, setMsg, fail } = useMsg();
  const load = useCallback(() => api<{ withdrawals: Wd[] }>(`/api/v1/admin/withdrawals${status ? `?status=${status}` : ''}`).then(r => setRows(r.withdrawals)).catch(fail), [status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const decide = (id: string, decision: string) => {
    if (decision === 'reject' && !window.confirm('Reject this withdrawal? The funds return to the driver wallet.')) return;
    api(`/api/v1/admin/withdrawals/${id}`, { body: { decision } }).then(() => { setMsg(`Withdrawal ${decision.replace('_', ' ')}.`); load(); }).catch(fail);
  };
  return (
    <section className="card">
      <nav className="tabs">{['pending', 'approved', 'processing', 'completed', 'rejected', 'failed', ''].map(s => <button key={s} className={status === s ? 'on' : ''} onClick={() => setStatus(s)}>{s || 'all'}</button>)}</nav>
      <Msg msg={msg} />
      {!rows ? <p className="muted">Loading…</p> : rows.length === 0 ? <EmptyState title="Nothing here" body="No withdrawals in this state." /> : (
        <div className="table-wrap"><table className="table"><thead><tr><th>Requested</th><th>Driver</th><th>Amount</th><th>Fee</th><th>Status</th><th /></tr></thead>
          <tbody>{rows.map(w => <tr key={w.id}><td>{new Date(w.created_at).toLocaleString()}</td><td className="mono">{w.driver_id.slice(0, 8)}</td><td>{formatMoney(Number(w.amount_minor))}</td><td>{formatMoney(Number(w.fee_minor))}</td>
            <td><span className="pill pill-muted">{w.status}</span>{w.failure_reason && <small className="block muted">{w.failure_reason}</small>}</td>
            <td className="nowrap">{w.status === 'pending' && <><button className="btn btn-primary btn-sm" onClick={() => decide(w.id, 'approve')}>Approve</button> <button className="btn btn-ghost btn-sm" onClick={() => decide(w.id, 'reject')}>Reject</button></>}
              {(w.status === 'approved' || w.status === 'processing') && <button className="btn btn-outline btn-sm" onClick={() => decide(w.id, 'mark_completed')}>Mark paid</button>}</td></tr>)}</tbody></table></div>
      )}
    </section>
  );
}

const REPORTS = ['rides', 'payments', 'ledger', 'withdrawals', 'tokens', 'cancellations', 'support'];

/** Reports (PRD §80): CSV and Excel downloads, filtered by date, generated server-side. */
export function Reports() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { msg, setMsg } = useMsg();
  async function download(type: string, format: 'csv' | 'xls') {
    setMsg('');
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    const res = await fetch(`/api/v1/reports/${type}?format=${format}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`, { headers: session ? { Authorization: `Bearer ${session.access_token}` } : {} });
    if (!res.ok) { setMsg((await res.json().catch(() => null))?.error?.message ?? 'Download failed'); return; }
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement('a'), { href: url, download: `jride-${type}.${format}` }).click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="card">
      <div className="booking-controls">
        <label className="field"><span>From</span><input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="field"><span>To</span><input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      </div>
      <Msg msg={msg} />
      <ul className="doc-list">{REPORTS.map(r => <li key={r}><Download size={16} /><span><b>{r[0].toUpperCase() + r.slice(1)}</b></span>
        <button className="btn btn-outline btn-sm" onClick={() => download(r, 'csv')}>CSV</button><button className="btn btn-outline btn-sm" onClick={() => download(r, 'xls')}>Excel</button></li>)}</ul>
      <p className="muted small">Full API reference: <a href="/docs/api">OpenAPI documentation</a>.</p>
    </section>
  );
}
