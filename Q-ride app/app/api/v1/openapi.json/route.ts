import { NextResponse } from 'next/server';
import { OPENAPI } from '../../../../lib/server/openapi';

/** GET /api/v1/openapi.json — machine-readable API description. */
export function GET() {
  return NextResponse.json(OPENAPI);
}
