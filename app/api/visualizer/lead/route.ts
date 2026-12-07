import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { demoSaveLead } from '@/lib/visualizer/demo-store';
import {
  attachEmailCookie,
  attachVisitorCookie,
  buildVisitorKey,
  errorJson,
  getOrCreateVisitorId,
  isUuid,
  leadSchema,
} from '@/lib/visualizer/server-utils';
import type { LeadResponse } from '@/lib/visualizer/types';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { visitorId, isNew } = getOrCreateVisitorId();
  const visitorKey = buildVisitorKey(req, visitorId);

  const rawBody = await req.json().catch(() => null);
  const parsed = leadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return attachVisitorCookie(
      errorJson('Vul een geldig e-mailadres in.', 'invalid_state', 400),
      visitorId,
      isNew,
    );
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  // Persist to Supabase when configured (best-effort; never leaks credentials)
  const db = supabaseAdmin();
  if (db) {
    const reason =
      parsed.data.context === 'queue_fallback'
        ? 'fallback_queue'
        : parsed.data.context === 'general'
          ? 'marketing'
          : 'second_render';

    const { error } = await db.from('visualizer_email_leads').insert({
      email: normalizedEmail,
      visitor_id: visitorKey,
      reason,
      job_id: isUuid(parsed.data.job_id) ? parsed.data.job_id : null,
    });
    if (error) {
      console.warn('[visualizer/lead] supabase insert warning:', error.message);
    }
  }

  const result: LeadResponse = demoSaveLead(parsed.data, visitorKey);
  const res = NextResponse.json(result, { status: 201 });
  attachEmailCookie(res, normalizedEmail);
  return attachVisitorCookie(res, visitorId, isNew);
}
