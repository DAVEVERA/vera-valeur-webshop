import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { env } from '@/lib/env';
import { checkoutSchema, OrderError, priceOrder } from '@/lib/order';
import { shippingMethods } from '@/lib/shipping';
import { stripe } from '@/lib/stripe';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Controleer uw gegevens en probeer het opnieuw.' }, { status: 400 });
  const input = parsed.data;

  const s = stripe();
  if (!s) return NextResponse.json({ message: 'Betalen is nog niet geactiveerd (Stripe-sleutel ontbreekt).' }, { status: 503 });

  let priced;
  try {
    priced = await priceOrder(input);
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ message: e.message }, { status: 409 });
    throw e;
  }
  const { lines, subtotal, shipping } = priced;
  const method = shippingMethods.find((m) => m.id === input.customer.shipping)!;
  const c = input.customer;

  // 1 · Bestelling vastleggen (status: open)
  const db = supabaseAdmin();
  let orderId: string | null = null;
  if (db) {
    const { data, error } = await db.from('orders').insert({
      status: 'open',
      email: c.email.toLowerCase(),
      phone: c.phone || null,
      customer: { first_name: c.first_name, last_name: c.last_name, street: c.street, postal_code: c.postal_code, city: c.city, country: c.country },
      shipping_method: c.shipping,
      items: lines.map((l) => ({
        slug: l.product.slug, name: l.product.name, vase: l.vase?.slug ?? null, color: l.color, stems: l.stems,
        quantity: l.quantity, unit_price: l.unit_price, description: l.description,
      })),
      subtotal, shipping, total: subtotal + shipping,
      gift_wrap: input.gift.wrap, gift_message: input.gift.message || null,
      newsletter: c.newsletter,
    }).select('id').single();
    if (error) {
      console.error('[checkout] order insert', error.message);
      return NextResponse.json({ message: 'De bestelling kon niet worden aangemaakt. Probeer het opnieuw.' }, { status: 500 });
    }
    orderId = data.id;
  }

  // 2 · Stripe Checkout Session
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = lines.map((l) => ({
    quantity: l.quantity,
    price_data: {
      currency: 'eur',
      unit_amount: l.unit_price,
      tax_behavior: 'inclusive',
      product_data: {
        name: l.product.name,
        description: l.description || l.product.material_label,
        images: l.product.images.slice(0, 1).filter((u) => u.startsWith('https://')),
        metadata: { slug: l.product.slug },
      },
    },
  }));

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: 'payment',
    locale: 'nl',
    customer_email: c.email,
    line_items: lineItems,
    shipping_options: [{
      shipping_rate_data: {
        display_name: method.name,
        type: 'fixed_amount',
        fixed_amount: { amount: shipping, currency: 'eur' },
        tax_behavior: 'inclusive',
      },
    }],
    payment_intent_data: {
      description: orderId ? `Vera & Valeur — bestelling ${orderId.slice(0, 8).toUpperCase()}` : 'Vera & Valeur — bestelling',
      metadata: { order_id: orderId ?? '' },
      ...(c.shipping !== 'ophalen' ? {
        shipping: {
          name: `${c.first_name} ${c.last_name}`,
          phone: c.phone || undefined,
          address: { line1: c.street, postal_code: c.postal_code, city: c.city, country: c.country },
        },
      } : {}),
    },
    metadata: { order_id: orderId ?? '', shipping_method: c.shipping, gift_wrap: String(input.gift.wrap) },
    success_url: `${env.siteUrl}/bestelling/bedankt?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.siteUrl}/afrekenen?geannuleerd=1`,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
  };
  if (input.promotion_code) params.discounts = [{ promotion_code: input.promotion_code }];

  try {
    const session = await s.checkout.sessions.create(params);
    if (db && orderId) await db.from('orders').update({ stripe_session_id: session.id }).eq('id', orderId);
    return NextResponse.json({ url: session.url });
  } catch (e) {
    console.error('[checkout] stripe', e);
    if (db && orderId) await db.from('orders').update({ status: 'mislukt' }).eq('id', orderId);
    return NextResponse.json({ message: 'De betaling kon niet worden gestart. Probeer het opnieuw.' }, { status: 502 });
  }
}
