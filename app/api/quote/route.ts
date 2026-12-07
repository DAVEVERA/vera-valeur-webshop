import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';

const schema = z.object({
  company: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(120),
  email: z.string().email().max(200),
  phone: z.string().max(40).optional().default(''),
  project_type: z.enum(['Botanische wand', 'Lobby & receptie', 'Hospitality', 'Seizoensabonnement', 'Etalage', 'Anders']),
  area_m2: z.string().max(20).optional().default(''),
  message: z.string().max(4000).optional().default(''),
  website: z.string().max(0).optional(), // honeypot
});

export async function POST(req: Request) {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ ok: false, errors: body.error.flatten().fieldErrors }, { status: 400 });
  const { website: _hp, area_m2, ...rest } = body.data;
  const db = supabaseAdmin();
  if (!db) { console.info('[quote] (geen Supabase)', rest); return NextResponse.json({ ok: true }); }
  const area = Number(area_m2.replace(',', '.'));
  const { error } = await db.from('quote_requests').insert({ ...rest, area_m2: Number.isFinite(area) && area > 0 ? area : null });
  if (error) { console.error('[quote]', error.message); return NextResponse.json({ ok: false }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
