import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isOpenDay, SLOTS } from '@/lib/appointments';
import { supabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/** GET ?van=2026-10-01&tot=2026-10-31 → bezette tijdsloten { "2026-10-22": ["14.30"] } */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const from = url.searchParams.get('van');
  const to = url.searchParams.get('tot');
  if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return NextResponse.json({ taken: {} });
  const db = supabaseAdmin();
  if (!db) return NextResponse.json({ taken: {} });
  const { data } = await db.from('appointments').select('date,time').gte('date', from).lte('date', to).neq('status', 'geannuleerd');
  const taken: Record<string, string[]> = {};
  (data ?? []).forEach((a: { date: string; time: string }) => { (taken[a.date] ??= []).push(a.time); });
  return NextResponse.json({ taken });
}

const schema = z.object({
  type: z.enum(['atelier', 'video', 'aan-huis']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.enum(SLOTS as [string, ...string[]]),
  name: z.string().trim().min(1).max(120),
  email: z.string().email().max(200),
  message: z.string().max(2000).optional().default(''),
});

export async function POST(req: Request) {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ ok: false, message: 'Controleer uw gegevens.' }, { status: 400 });
  const d = new Date(body.data.date + 'T12:00:00');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (d < today || !isOpenDay(d)) return NextResponse.json({ ok: false, message: 'Kies een dag waarop het atelier geopend is.' }, { status: 400 });

  const db = supabaseAdmin();
  if (!db) { console.info('[afspraak] (geen Supabase)', body.data); return NextResponse.json({ ok: true }); }
  const { error } = await db.from('appointments').insert({ ...body.data, status: 'bevestigd' });
  if (error) {
    if (error.code === '23505') return NextResponse.json({ ok: false, message: 'Dit tijdstip is zojuist vergeven. Kies een ander moment.' }, { status: 409 });
    console.error('[afspraak]', error.message);
    return NextResponse.json({ ok: false, message: 'De afspraak kon niet worden vastgelegd.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
