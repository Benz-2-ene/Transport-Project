import { NextResponse } from 'next/server';
import { appUrl } from '../../../../../lib/server/db';
import { confirmPayment } from '../../../../../lib/server/payments/service';

export const dynamic = 'force-dynamic';

/** Paystack redirects here after checkout. Payment is re-verified server-side before the ride proceeds. */
export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get('reference');
  const base = appUrl(request);
  if (!reference) return NextResponse.redirect(`${base}/?payment=failed`);
  try {
    const r = await confirmPayment(reference);
    return NextResponse.redirect(r.rideId ? `${base}/?ride=${r.rideId}&payment=${r.status}` : `${base}/wallet?topup=${r.status}`);
  } catch {
    return NextResponse.redirect(`${base}/?payment=failed`);
  }
}
