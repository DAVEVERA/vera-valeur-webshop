import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function POST(req: Request) {
  const body = z.object({ email: z.string().email().max(200), source: z.string().max(40).default('site') }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ ok: false }, { status: 400 });
  const db = supabaseAdmin();
  if (!db) {
    console.info('[newsletter] (geen Supabase) inschrijving', body.data.email);
    return NextResponse.json({ ok: true });
  }
  const { error } = await db.from('newsletter_subscribers').upsert({ email: body.data.email.toLowerCase(), source: body.data.source }, { onConflict: 'email', ignoreDuplicates: true });
  if (error) { console.error('[newsletter]', error.message); return NextResponse.json({ ok: false }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
