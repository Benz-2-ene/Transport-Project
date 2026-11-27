import { NextResponse } from 'next/server';
import { requireDb } from '../../../../../../lib/server/db';
import { getPaymentProvider } from '../../../../../../lib/server/payments';
import { confirmPayment } from '../../../../../../lib/server/payments/service';
import { onTransferResult } from '../../../../../../lib/server/withdrawals';

export const dynamic = 'force-dynamic';

/** Paystack webhook (PRD §72): receive → verify signature → dedupe → store → process → acknowledge. Non-2xx makes Paystack retry. */
export async function POST(request: Request) {
  const raw = await request.text();
  const provider = await getPaymentProvider();
  if (!provider || !provider.verifyWebhook(raw, request.headers.get('x-paystack-signature'))) return new NextResponse('invalid signature', { status: 401 });

  const event = JSON.parse(raw) as { event: string; data: { id: number; reference: string; reason?: string } };
  const sb = requireDb();
  const { data: stored, error } = await sb.from('jr_webhook_events')
    .insert({ provider: 'paystack', provider_event_id: `${event.event}:${event.data.id}`, signature_valid: true, payload: event })
    .select('id').single();
  if (error?.code === '23505') {
    const { data: prior } = await sb.from('jr_webhook_events').select('processed_at').eq('provider', 'paystack').eq('provider_event_id', `${event.event}:${event.data.id}`).single();
    if (prior?.processed_at) return NextResponse.json({ ok: true, duplicate: true });
  } else if (error) return new NextResponse('store failed', { status: 500 });

  try {
    if (event.event === 'charge.success') await confirmPayment(event.data.reference);
    if (event.event === 'transfer.success') await onTransferResult(event.data.reference, true);
    if (event.event === 'transfer.failed' || event.event === 'transfer.reversed') await onTransferResult(event.data.reference, false, event.data.reason ?? event.event);
    await sb.from('jr_webhook_events').update({ processed_at: new Date().toISOString() }).eq('provider', 'paystack').eq('provider_event_id', `${event.event}:${event.data.id}`);
    return NextResponse.json({ ok: true, id: stored?.id });
  } catch (e) {
    console.error(JSON.stringify({ level: 'error', msg: 'webhook processing failed', error: (e as Error).message }));
    return new NextResponse('processing failed', { status: 500 });
  }
}
