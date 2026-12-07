import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { env } from '@/lib/env';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/**
 * Stripe → Supabase. Abonneer in Stripe op:
 * checkout.session.completed, checkout.session.async_payment_succeeded,
 * checkout.session.async_payment_failed, checkout.session.expired
 */
export async function POST(req: Request) {
  const s = stripe();
  if (!s || !env.stripeWebhookSecret) return NextResponse.json({ error: 'not configured' }, { status: 503 });

  const sig = req.headers.get('stripe-signature');
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = s.webhooks.constructEvent(body, sig ?? '', env.stripeWebhookSecret);
  } catch (e) {
    return NextResponse.json({ error: `Ongeldige handtekening: ${(e as Error).message}` }, { status: 400 });
  }

  const db = supabaseAdmin();
  if (!db) return NextResponse.json({ received: true, note: 'Supabase niet gekoppeld' });

  const session = event.data.object as Stripe.Checkout.Session;
  const orderId = session.metadata?.order_id;
  if (!orderId) return NextResponse.json({ received: true });

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      if (session.payment_status !== 'paid') {
        await db.from('orders').update({ status: 'in_afwachting', stripe_session_id: session.id }).eq('id', orderId);
        break;
      }
      // Idempotent: alleen de eerste keer voorraad afboeken
      const { data: updated } = await db
        .from('orders')
        .update({
          status: 'betaald',
          paid_at: new Date().toISOString(),
          stripe_session_id: session.id,
          stripe_payment_intent: typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null,
          total: session.amount_total ?? undefined,
          discount: session.total_details?.amount_discount ?? 0,
        })
        .eq('id', orderId)
        .neq('status', 'betaald')
        .select('id')
        .maybeSingle();
      if (updated) {
        const { error } = await db.rpc('decrement_stock_for_order', { p_order_id: orderId });
        if (error) console.error('[webhook] voorraad', error.message);
      }
      break;
    }
    case 'checkout.session.async_payment_failed':
      await db.from('orders').update({ status: 'mislukt' }).eq('id', orderId).neq('status', 'betaald');
      break;
    case 'checkout.session.expired':
      await db.from('orders').update({ status: 'verlopen' }).eq('id', orderId).eq('status', 'open');
      break;
  }
  return NextResponse.json({ received: true });
}
