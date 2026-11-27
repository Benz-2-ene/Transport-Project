import { ok } from '../../../../lib/server/http';

export const dynamic = 'force-dynamic';

/** Liveness probe for load balancers and uptime monitoring. */
export async function GET() {
  return ok({ status: 'ok', service: 'jride-api', version: process.env.npm_package_version ?? '1.0.0', time: new Date().toISOString() });
}
