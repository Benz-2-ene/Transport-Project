'use client';
import { useState } from 'react';
import {
  Activity, AlertOctagon, PlugZap, FileDown, Wallet, BadgeCheck, Banknote, Cog, FileSearch, Headphones, LayoutDashboard, ShieldAlert, UserCheck, XCircle, Clock3,
} from 'lucide-react';
import { ADMIN } from '../../lib/demo-data';
import { formatMoney } from '../../lib/domain/money';
import { ConfigCentre, Integrations, Reports, Withdrawals } from './admin-live';

type Section = 'overview' | 'drivers' | 'finance' | 'withdrawals' | 'risk' | 'support' | 'reports' | 'config' | 'integrations' | 'audit';
interface CategoryView { code: string; name: string; baseMinor: number; perKmMinor: number; perMinuteMinor: number; minimumMinor: number; bookingFeeMinor: number }
interface Props { pricing: { cityCode: string; surgeCap: number; pricingVersion: string; categories: CategoryView[]; negotiation: { minRatio: number; maxRatio: number } }; commissionRate: number }

const NAV: { id: Section; label: string; icon: typeof Activity; role: string }[] = [
  { id: 'overview', label: 'Operations', icon: LayoutDashboard, role: 'Operations' },
  { id: 'drivers', label: 'Driver verification', icon: UserCheck, role: 'Compliance' },
  { id: 'finance', label: 'Finance & payouts', icon: Banknote, role: 'Finance' },
  { id: 'withdrawals', label: 'Withdrawals', icon: Wallet, role: 'Finance' },
  { id: 'risk', label: 'Risk & fraud', icon: ShieldAlert, role: 'Risk' },
  { id: 'support', label: 'Support', icon: Headphones, role: 'Support' },
  { id: 'reports', label: 'Reports', icon: FileDown, role: 'Finance / Ops' },
  { id: 'config', label: 'Configuration Centre', icon: Cog, role: 'Super Admin' },
  { id: 'integrations', label: 'Integrations', icon: PlugZap, role: 'System Admin' },
  { id: 'audit', label: 'Audit log', icon: FileSearch, role: 'System Admin' },
];

const AUDIT = [
  { at: '26 Nov 18:42', actor: 'finance.lead@jride', action: 'payout.batch.created', target: 'PO-2026-11-26-A', ip: '10.2.4.18' },
  { at: '26 Nov 17:10', actor: 'ops.lagos@jride', action: 'driver.suspended', target: 'D-4471', ip: '10.2.4.22' },
  { at: '26 Nov 15:03', actor: 'superadmin@jride', action: 'config.approved', target: 'pricing.LOS v2026-11-26', ip: '10.2.1.7' },
  { at: '26 Nov 14:55', actor: 'citymgr.lagos@jride', action: 'config.proposed', target: 'pricing.LOS v2026-11-26', ip: '10.2.4.30' },
  { at: '26 Nov 09:21', actor: 'support.ada@jride', action: 'refund.issued', target: 'ride_m3k2… ₦2,100', ip: '10.2.5.11' },
];

export function AdminApp({ pricing, commissionRate }: Props) {
  const [section, setSection] = useState<Section>('overview');
  const [queue, setQueue] = useState(ADMIN.verificationQueue);
  const m = ADMIN.metrics;

  return (
    <div className="admin">
      <aside className="admin-nav" aria-label="Admin sections">
        <p className="eyebrow eyebrow-gold">Admin · Lagos</p>
        {NAV.map(n => (
          <button key={n.id} className={section === n.id ? 'on' : ''} onClick={() => setSection(n.id)} aria-current={section === n.id ? 'page' : undefined}>
            <n.icon size={17} /><span>{n.label}<small>{n.role}</small></span>
          </button>
        ))}
      </aside>

      <main className="admin-main">
        {section === 'overview' && (
          <>
            <Head eyebrow="Operations" title="City pulse" />
            <div className="kpi-grid">
              <Kpi label="Active trips" value={m.activeTrips.toLocaleString()} note="↑ 14% vs last hour" />
              <Kpi label="Drivers online" value={m.driversOnline.toLocaleString()} note="Supply coverage 87%" />
              <Kpi label="Gross bookings today" value={formatMoney(m.gbvTodayMinor)} note="NGN · all categories" />
              <Kpi label="Completion rate" value={`${(m.completionRate * 100).toFixed(1)}%`} note={`Avg pickup ${m.avgPickupMin} min`} />
            </div>
            <div className="two-col">
              <section className="card">
                <p className="eyebrow">Demand vs supply · last 12 hours</p>
                <Bars />
              </section>
              <section className="card">
                <p className="eyebrow">Platform health</p>
                <ul className="status-list">{ADMIN.services.map(s => <li key={s.name}><span className={`status-dot ${s.status}`} />{s.name}<small>{s.status}</small></li>)}</ul>
                <p className="banner banner-gold"><AlertOctagon size={16} /> {m.openIncidents} open incidents · SMS provider failover active</p>
              </section>
            </div>
          </>
        )}

        {section === 'drivers' && (
          <>
            <Head eyebrow="Compliance" title="Driver verification queue" />
            <div className="table-wrap card">
              <table className="table">
                <thead><tr><th>Applicant</th><th>City</th><th>Vehicle</th><th>Identity</th><th>Licence</th><th>Vehicle docs</th><th>Background</th><th>Decision</th></tr></thead>
                <tbody>
                  {queue.map(d => {
                    const all = Object.values(d.checks);
                    const ready = all.every(c => c === 'pass');
                    return (
                      <tr key={d.id}>
                        <td><b>{d.name}</b><small className="block muted">{d.submitted}</small></td><td>{d.city}</td><td>{d.vehicle}</td>
                        {all.map((c, i) => <td key={i}><Check state={c} /></td>)}
                        <td className="nowrap">
                          <button className="btn btn-primary btn-sm" disabled={!ready} title={ready ? '' : 'All checks must pass'} onClick={() => setQueue(q => q.filter(x => x.id !== d.id))}>Approve</button>{' '}
                          <button className="btn btn-ghost btn-sm" onClick={() => setQueue(q => q.filter(x => x.id !== d.id))}>Reject</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="muted small">Approval is only possible once every check passes. The server re-verifies this before the driver role is granted.</p>
          </>
        )}

        {section === 'finance' && (
          <>
            <Head eyebrow="Finance" title="Ledger, commission & payouts" />
            <div className="kpi-grid">
              <Kpi label="Commission (today)" value={formatMoney(Math.round(m.gbvTodayMinor * commissionRate))} note={`${(commissionRate * 100).toFixed(0)}% · tax-inclusive`} />
              <Kpi label="Driver earnings (today)" value={formatMoney(Math.round(m.gbvTodayMinor * (1 - commissionRate)))} note="Credited on completion" />
              <Kpi label="Refunds (today)" value={formatMoney(84200000)} note="0.46% of GBV" />
              <Kpi label="Unreconciled" value="3" note="Payment webhooks pending" />
            </div>
            <section className="card">
              <p className="eyebrow">Payout batches</p>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Batch</th><th>Drivers</th><th>Amount</th><th>Status</th><th /></tr></thead>
                  <tbody>{ADMIN.payouts.map(p => <tr key={p.batch}><td><b>{p.batch}</b></td><td>{p.drivers.toLocaleString()}</td><td>{formatMoney(p.amountMinor)}</td><td><span className={`pill ${p.status === 'Settled' ? 'pill-green' : 'pill-gold'}`}>{p.status}</span></td><td>{p.status !== 'Settled' && <button className="btn btn-primary btn-sm">Approve (2nd approver)</button>}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="muted small">Ledger entries are append-only. Payouts need two approvers; the batch creator can’t approve their own batch.</p>
            </section>
          </>
        )}

        {section === 'risk' && (
          <>
            <Head eyebrow="Risk & fraud" title="Alerts" />
            <div className="risk-list">
              {ADMIN.riskAlerts.map(r => (
                <article key={r.id} className="card risk">
                  <span className={`score ${r.score >= 70 ? 'high' : 'mid'}`}>{r.score}</span>
                  <div><b>{r.subject}</b><small>{r.reason}</small></div>
                  <span className={`pill ${r.action === 'Blocked' ? 'pill-red' : 'pill-gold'}`}>{r.action}</span>
                  <button className="btn btn-outline btn-sm">Investigate</button>
                </article>
              ))}
            </div>
            <p className="muted small">Scores ≥ 70 block automatically; 40–69 go to manual review. Signals: device graph, payment velocity, GPS anomalies, promo abuse, collusion.</p>
          </>
        )}

        {section === 'support' && (
          <>
            <Head eyebrow="Support" title="Ticket queue" />
            <div className="table-wrap card">
              <table className="table">
                <thead><tr><th>Ticket</th><th>Subject</th><th>Priority</th><th>Channel</th><th>Age</th><th>SLA</th></tr></thead>
                <tbody>{ADMIN.tickets.map(t => <tr key={t.id}><td><b>{t.id}</b></td><td>{t.subject}</td><td><span className={`pill ${t.priority === 'Urgent' ? 'pill-red' : t.priority === 'High' ? 'pill-gold' : 'pill-muted'}`}>{t.priority}</span></td><td>{t.channel}</td><td>{t.age}</td><td>{t.sla === 'ok' ? <span className="pill pill-green">On track</span> : <span className="pill pill-red"><Clock3 size={12} /> At risk</span>}</td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}

        {section === 'withdrawals' && <><Head eyebrow="Finance" title="Driver withdrawals" /><Withdrawals /></>}
        {section === 'reports' && <><Head eyebrow="Reports" title="Exports" /><Reports /></>}
        {section === 'integrations' && <><Head eyebrow="System" title="API & Integration Centre" /><Integrations /></>}
        {section === 'config' && (
          <>
            <Head eyebrow="Configuration Centre" title="Business rules" />
            <ConfigCentre />
            <section className="card">
              <div className="card-head"><p className="eyebrow">Pricing · {pricing.cityCode} · version {pricing.pricingVersion}</p></div>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Category</th><th>Base</th><th>Per km</th><th>Per min</th><th>Minimum</th><th>Booking fee</th></tr></thead>
                  <tbody>{pricing.categories.map(c => <tr key={c.code}><td><b>{c.name}</b></td><td>{formatMoney(c.baseMinor)}</td><td>{formatMoney(c.perKmMinor)}</td><td>{formatMoney(c.perMinuteMinor)}</td><td>{formatMoney(c.minimumMinor)}</td><td>{formatMoney(c.bookingFeeMinor)}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="muted small">Surge cap {pricing.surgeCap}× · negotiation {Math.round(pricing.negotiation.minRatio * 100)}–{Math.round(pricing.negotiation.maxRatio * 100)}% of quote · commission {(commissionRate * 100).toFixed(2)}%</p>
            </section>
          </>
        )}

        {section === 'audit' && (
          <>
            <Head eyebrow="System" title="Audit log" />
            <div className="table-wrap card">
              <table className="table mono">
                <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Target</th><th>IP</th></tr></thead>
                <tbody>{AUDIT.map((a, i) => <tr key={i}><td>{a.at}</td><td>{a.actor}</td><td>{a.action}</td><td>{a.target}</td><td>{a.ip}</td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Head({ eyebrow, title }: { eyebrow: string; title: string }) {
  return <header className="admin-head"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1></header>;
}
function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="card kpi"><small>{label}</small><b>{value}</b><span>{note}</span></article>;
}
function Check({ state }: { state: string }) {
  if (state === 'pass') return <span className="check ok"><BadgeCheck size={16} /> Pass</span>;
  if (state === 'fail') return <span className="check bad"><XCircle size={16} /> Fail</span>;
  return <span className="check wait"><Clock3 size={16} /> Pending</span>;
}
function Bars() {
  const demand = [42, 38, 55, 71, 88, 94, 76, 61, 58, 72, 90, 84];
  const supply = [50, 48, 52, 63, 79, 85, 80, 70, 64, 68, 82, 86];
  return (
    <div className="bars" role="img" aria-label="Hourly demand and driver supply. Demand peaks at 8 AM and 7 PM; supply tracks within 10%.">
      {demand.map((d, i) => <div key={i} className="bar-pair"><span className="bar demand" style={{ height: `${d}%` }} /><span className="bar supply" style={{ height: `${supply[i]}%` }} /></div>)}
      <div className="bars-legend"><span><i className="demand" /> Ride requests</span><span><i className="supply" /> Drivers online</span></div>
    </div>
  );
}
