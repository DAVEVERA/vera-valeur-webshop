import { NextResponse } from 'next/server';
import { z } from 'zod';
import { stripe } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

/** Valideert een kortingscode tegen Stripe Promotion Codes. */
export async function POST(req: Request) {
  const body = z.object({ code: z.string().trim().min(1).max(80), subtotal: z.number().int().min(0) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ ok: false, message: 'Vul een code in' }, { status: 400 });
  const s = stripe();
  if (!s) return NextResponse.json({ ok: false, message: 'Codes zijn nog niet beschikbaar' });

  const { data } = await s.promotionCodes.list({ code: body.data.code, active: true, limit: 1, expand: ['data.coupon'] });
  const pc = data[0];
  if (!pc || !pc.coupon.valid) return NextResponse.json({ ok: false, message: 'Deze code is niet geldig' });
  if (pc.restrictions.minimum_amount && body.data.subtotal < pc.restrictions.minimum_amount) {
    return NextResponse.json({ ok: false, message: 'Het minimumbedrag voor deze code is nog niet bereikt' });
  }
  const c = pc.coupon;
  const discount = c.percent_off ? Math.round((body.data.subtotal * c.percent_off) / 100) : c.amount_off ?? 0;
  return NextResponse.json({ ok: true, id: pc.id, label: `Code ${pc.code}`, discount });
}
