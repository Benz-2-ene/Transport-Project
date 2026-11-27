'use client';
import { useEffect, useState } from 'react';
import { Building2, Check, Download, FileText, LoaderCircle, Plus, ShieldCheck, Users, X } from 'lucide-react';
import { api, ApiError, DEMO_USERS, newIdempotencyKey } from '../../lib/client/api';
import { COMPANY } from '../../lib/demo-data';
import { formatMoney } from '../../lib/domain/money';
import { EmptyState } from '../brand/logo';

type Tab = 'overview' | 'employees' | 'policies' | 'billing';
interface LiveApproval { id: string; employeeId: string; route: string; category: string; fareMinor: number; requestedAt: string }

export function CompanyApp() {
  const [tab, setTab] = useState<Tab>('overview');
  const [live, setLive] = useState<LiveApproval[]>([]);
  const [sample, setSample] = useState(COMPANY.approvals);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let active = true;
    const load = () => api<{ approvals: LiveApproval[] }>('/api/v1/corporate/approvals', { as: DEMO_USERS.approver }).then(r => active && setLive(r.approvals)).catch(() => undefined);
    load();
    const t = setInterval(load, 4000);
    return () => { active = false; clearInterval(t); };
  }, []);

  async function decide(id: string, action: 'approve' | 'reject') {
    setBusy(id); setMsg('');
    try {
      await api(`/api/v1/rides/${id}/transition`, { as: DEMO_USERS.approver, idempotencyKey: newIdempotencyKey(action), body: { action } });
      setLive(l => l.filter(a => a.id !== id));
      setMsg(action === 'approve' ? 'Approved — the ride has been released to dispatch.' : 'Rejected — the employee has been notified.');
    } catch (e) { setMsg(e instanceof ApiError ? e.message : 'Could not update the approval.'); } finally { setBusy(null); }
  }

  const used = COMPANY.spendMtdMinor / COMPANY.budgetMinor;

  return (
    <main className="portal">
      <header className="portal-head">
        <div><p className="eyebrow">J’Ride Business</p><h1>{COMPANY.name}</h1><p className="muted">{COMPANY.headcount} employees · Corporate account · Monthly invoicing</p></div>
        <button className="btn btn-primary"><Plus size={16} /> Invite employees</button>
      </header>

      <nav className="tabs" role="tablist">
        {(['overview', 'employees', 'policies', 'billing'] as Tab[]).map(t => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
      </nav>

      {tab === 'overview' && (
        <>
          <div className="kpi-grid">
            <Kpi label="Spend this month" value={formatMoney(COMPANY.spendMtdMinor)} note={`${Math.round(used * 100)}% of ${formatMoney(COMPANY.budgetMinor)} budget`} meter={used} />
            <Kpi label="Business rides" value={COMPANY.ridesMtd.toLocaleString()} note="Month to date" />
            <Kpi label="Average fare" value={formatMoney(COMPANY.avgFareMinor)} note="−6% vs last month" />
            <Kpi label="Pending approvals" value={String(live.length + sample.length)} note="Policy exceptions" />
          </div>
          <div className="two-col">
            <section className="card">
              <div className="card-head"><div><p className="eyebrow">Approvals</p><h2>Rides waiting on you</h2></div></div>
              {msg && <p className="banner banner-muted">{msg}</p>}
              <ul className="approval-list">
                {live.map(a => (
                  <li key={a.id} className="live">
                    <div><b>{a.employeeId.replace('demo_', '').replace('_', ' ')} <span className="pill pill-blue">Live</span></b><small>{a.route} · {a.category}</small></div>
                    <strong>{formatMoney(a.fareMinor)}</strong>
                    <div className="approval-actions">
                      <button className="icon-btn icon-btn-danger" aria-label="Reject" disabled={busy === a.id} onClick={() => decide(a.id, 'reject')}><X size={18} /></button>
                      <button className="icon-btn icon-btn-ok" aria-label="Approve" disabled={busy === a.id} onClick={() => decide(a.id, 'approve')}>{busy === a.id ? <LoaderCircle className="spin" size={18} /> : <Check size={18} />}</button>
                    </div>
                  </li>
                ))}
                {sample.map(a => (
                  <li key={a.id}>
                    <div><b>{a.employee}</b><small>{a.route} · {a.when}</small><small className="reason">{a.reason}</small></div>
                    <strong>{formatMoney(a.fareMinor)}</strong>
                    <div className="approval-actions">
                      <button className="icon-btn icon-btn-danger" aria-label={`Reject ${a.employee}`} onClick={() => setSample(s => s.filter(x => x.id !== a.id))}><X size={18} /></button>
                      <button className="icon-btn icon-btn-ok" aria-label={`Approve ${a.employee}`} onClick={() => setSample(s => s.filter(x => x.id !== a.id))}><Check size={18} /></button>
                    </div>
                  </li>
                ))}
              </ul>
              {live.length + sample.length === 0 && <EmptyState title="All caught up" body="No business rides are waiting for approval." />}
              <p className="muted small">Tip: in the User App choose “Business” as payment for a ride over ₦10,000 to create a live approval here.</p>
            </section>
            <section className="card">
              <p className="eyebrow">Department budgets</p>
              <ul className="budget-list">
                {COMPANY.departments.map(d => {
                  const pct = d.spentMinor / d.budgetMinor;
                  return (
                    <li key={d.name}>
                      <div><b>{d.name}</b><small>{d.employees} people</small></div>
                      <div className="meter"><span style={{ width: `${Math.min(100, pct * 100)}%` }} className={pct > 0.8 ? 'hot' : ''} /></div>
                      <small>{formatMoney(d.spentMinor)} / {formatMoney(d.budgetMinor)}</small>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </>
      )}

      {tab === 'employees' && (
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">People</p><h2><Users size={18} /> Employees</h2></div><button className="btn btn-outline btn-sm">Bulk upload CSV</button></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Name</th><th>Department</th><th>Role</th><th>Rides (MTD)</th><th>Spend (MTD)</th><th>Status</th></tr></thead>
              <tbody>{COMPANY.employees.map(e => <tr key={e.name}><td><b>{e.name}</b></td><td>{e.dept}</td><td>{e.role}</td><td>{e.rides}</td><td>{formatMoney(e.spentMinor)}</td><td><span className={`pill ${e.status === 'Active' ? 'pill-green' : 'pill-muted'}`}>{e.status}</span></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'policies' && (
        <section className="card">
          <p className="eyebrow">Travel policy · All departments</p>
          <h2><ShieldCheck size={18} /> Standard business travel</h2>
          <dl className="policy">
            <div><dt>Allowed ride types</dt><dd>J’Go, J’Comfort, J’Prime</dd></div>
            <div><dt>Per-ride limit</dt><dd>{formatMoney(1500000)}</dd></div>
            <div><dt>Manager approval above</dt><dd>{formatMoney(1000000)}</dd></div>
            <div><dt>Monthly budget per employee</dt><dd>{formatMoney(15000000)}</dd></div>
            <div><dt>Permitted hours</dt><dd>Mon–Fri, 06:00–22:00 (Lagos)</dd></div>
            <div><dt>Outside policy</dt><dd>Routed to department approver; denied if department budget is exhausted</dd></div>
          </dl>
          <p className="muted small">Policies are enforced on J’Ride’s servers before a ride is dispatched. Employees can’t bypass them from the app.</p>
        </section>
      )}

      {tab === 'billing' && (
        <section className="card">
          <div className="card-head"><div><p className="eyebrow">Billing</p><h2><FileText size={18} /> Invoices & statements</h2></div><span className="muted small"><Building2 size={14} /> Billed to: Finance Dept · Net 15</span></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Invoice</th><th>Period</th><th>Amount</th><th>Due</th><th>Status</th><th /></tr></thead>
              <tbody>{COMPANY.invoices.map(i => <tr key={i.id}><td><b>{i.id}</b></td><td>{i.period}</td><td>{formatMoney(i.amountMinor)}</td><td>{i.due}</td><td><span className={`pill ${i.status === 'Paid' ? 'pill-green' : 'pill-gold'}`}>{i.status}</span></td><td><button className="link"><Download size={14} /> PDF</button></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}

function Kpi({ label, value, note, meter }: { label: string; value: string; note: string; meter?: number }) {
  return (
    <article className="card kpi">
      <small>{label}</small><b>{value}</b>
      {meter !== undefined && <div className="meter"><span style={{ width: `${Math.min(100, meter * 100)}%` }} /></div>}
      <span>{note}</span>
    </article>
  );
}
