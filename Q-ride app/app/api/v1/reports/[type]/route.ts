import { can, type Permission } from '../../../../../lib/domain/rbac';
import { resolveActor } from '../../../../../lib/server/actor';
import { requireDb } from '../../../../../lib/server/db';
import { apiError, ok } from '../../../../../lib/server/http';
import { toCsv, toExcelXml } from '../../../../../lib/server/report-format';

export const dynamic = 'force-dynamic';

const REPORTS: Record<string, { table: string; columns: string; permission: Permission; dateColumn: string }> = {
  rides: { table: 'jr_rides', columns: 'id, status, payment_method, quoted_fare_minor, discount_minor, distance_meters, duration_seconds, corporate_id, created_at, completed_at', permission: 'ride:view_any', dateColumn: 'created_at' },
  payments: { table: 'jr_payment_attempts', columns: 'id, ride_id, provider, provider_reference, amount_minor, currency, state, created_at', permission: 'ledger:view', dateColumn: 'created_at' },
  ledger: { table: 'jr_ledger_entries', columns: 'id, wallet_id, ride_id, kind, amount_minor, currency, idempotency_key, created_at', permission: 'ledger:view', dateColumn: 'created_at' },
  withdrawals: { table: 'jr_withdrawals', columns: 'id, driver_id, amount_minor, fee_minor, status, created_at, decided_at', permission: 'payout:approve', dateColumn: 'created_at' },
  tokens: { table: 'jr_token_ledger', columns: 'id, customer_id, ride_id, amount, reason, created_at', permission: 'ledger:view', dateColumn: 'created_at' },
  cancellations: { table: 'jr_rides', columns: 'id, status, payment_method, quoted_fare_minor, cancellation_fee_minor, created_at', permission: 'ride:view_any', dateColumn: 'created_at' },
  support: { table: 'jr_support_tickets', columns: 'number, category, subject, priority, status, created_at', permission: 'support:handle_ticket', dateColumn: 'created_at' },
};

/** GET /api/v1/reports/:type?format=csv|xls|json&from=YYYY-MM-DD&to=YYYY-MM-DD (staff only, PRD §80). */
export async function GET(request: Request, { params }: { params: { type: string } }) {
  const actor = await resolveActor(request);
  if (!actor) return apiError(401, 'unauthenticated', 'Sign in first.');
  const def = REPORTS[params.type];
  if (!def) return apiError(404, 'unknown_report', `Available reports: ${Object.keys(REPORTS).join(', ')}`);
  if (!can(actor.role, def.permission)) return apiError(403, 'forbidden', 'You do not have access to this report.');

  const q = new URL(request.url).searchParams;
  let query = requireDb().from(def.table).select(def.columns).order(def.dateColumn, { ascending: false }).limit(10000);
  if (params.type === 'cancellations') query = query.in('status', ['cancelled', 'customer_cancelled', 'driver_cancelled']);
  if (q.get('from')) query = query.gte(def.dateColumn, q.get('from')!);
  if (q.get('to')) query = query.lte(def.dateColumn, `${q.get('to')}T23:59:59Z`);
  const { data, error } = await query;
  if (error) return apiError(500, 'report_failed', 'Could not build the report.', error.message);
  const rows = (data ?? []) as unknown as Record<string, unknown>[];

  const format = q.get('format') ?? 'csv';
  const name = `jride-${params.type}-${new Date().toISOString().slice(0, 10)}`;
  if (format === 'json') return ok({ rows });
  const body = format === 'xls' ? toExcelXml(rows, params.type) : toCsv(rows);
  return new Response(body, { headers: {
    'Content-Type': format === 'xls' ? 'application/vnd.ms-excel' : 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${name}.${format === 'xls' ? 'xls' : 'csv'}"`, 'Cache-Control': 'no-store',
  } });
}
