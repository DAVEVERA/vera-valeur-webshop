import { NextResponse } from 'next/server';
import { demoShareJob } from '@/lib/visualizer/demo-store';
import {
  attachVisitorCookie,
  buildVisitorKey,
  errorJson,
  fetchUpstream,
  getOrCreateVisitorId,
  isDemoMode,
  isValidId,
} from '@/lib/visualizer/server-utils';
import type { ShareResponse } from '@/lib/visualizer/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: Request,
  context: { params: { jobId: string } },
) {
  const { visitorId, isNew } = getOrCreateVisitorId();
  const visitorKey = buildVisitorKey(req, visitorId);
  const { jobId } = context.params;

  if (!isValidId(jobId)) {
    return attachVisitorCookie(
      errorJson('Ongeldig taak-ID.', 'not_found', 400),
      visitorId,
      isNew,
    );
  }

  const origin = new URL(req.url).origin;

  if (isDemoMode()) {
    const shared = demoShareJob(jobId, origin);
    if (!shared) {
      return attachVisitorCookie(
        errorJson('Preview niet gevonden.', 'not_found', 404),
        visitorId,
        isNew,
      );
    }
    return attachVisitorCookie(NextResponse.json(shared), visitorId, isNew);
  }

  try {
    const upstream = await fetchUpstream(`/v1/jobs/${encodeURIComponent(jobId)}/share`, {
      method: 'POST',
      headers: {
        'X-Visitor-Id': visitorKey,
      },
      timeoutMs: 12000,
    });

    if (!upstream.ok) {
      return attachVisitorCookie(
        errorJson(
          'De deelbare link kon niet worden aangemaakt.',
          upstream.status === 404 ? 'not_found' : 'upstream_error',
          upstream.status >= 500 ? 503 : upstream.status,
        ),
        visitorId,
        isNew,
      );
    }

    const data = (await upstream.json()) as ShareResponse;
    return attachVisitorCookie(NextResponse.json(data), visitorId, isNew);
  } catch (err) {
    console.error('[visualizer/jobs/share] upstream error:', err);
    return attachVisitorCookie(
      errorJson('Delen is tijdelijk niet mogelijk.', 'upstream_error', 503),
      visitorId,
      isNew,
    );
  }
}
