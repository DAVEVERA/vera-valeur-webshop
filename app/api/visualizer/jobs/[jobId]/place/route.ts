import { NextResponse } from 'next/server';
import { demoPlaceJob } from '@/lib/visualizer/demo-store';
import {
  attachVisitorCookie,
  buildVisitorKey,
  errorJson,
  fetchUpstream,
  getOrCreateVisitorId,
  isDemoMode,
  isValidId,
  placeJobSchema,
} from '@/lib/visualizer/server-utils';
import { JOB_STATUS_LABELS, type PlaceResponse } from '@/lib/visualizer/types';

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

  const rawBody = await req.json().catch(() => null);
  const parsed = placeJobSchema.safeParse(rawBody);
  if (!parsed.success) {
    return attachVisitorCookie(
      errorJson('Kies een geldig oppervlak en ankerpunt op de foto.', 'invalid_state', 400),
      visitorId,
      isNew,
    );
  }

  if (isDemoMode()) {
    const result = demoPlaceJob(jobId, parsed.data);
    return attachVisitorCookie(
      NextResponse.json(result.body, { status: result.status }),
      visitorId,
      isNew,
    );
  }

  try {
    const upstream = await fetchUpstream(`/v1/jobs/${encodeURIComponent(jobId)}/place`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Visitor-Id': visitorKey,
      },
      body: JSON.stringify(parsed.data),
      timeoutMs: 15000,
    });

    if (!upstream.ok) {
      const errBody = (await upstream.json().catch(() => ({}))) as { detail?: string; error?: string };
      return attachVisitorCookie(
        errorJson(
          errBody.detail || errBody.error || 'Plaatsen op dit oppervlak is niet gelukt.',
          upstream.status === 404 ? 'not_found' : upstream.status === 409 ? 'invalid_state' : 'upstream_error',
          upstream.status >= 500 ? 503 : upstream.status,
        ),
        visitorId,
        isNew,
      );
    }

    const data = (await upstream.json()) as Partial<PlaceResponse>;
    const state = data.state ?? 'rendering';
    return attachVisitorCookie(
      NextResponse.json({
        job_id: data.job_id ?? jobId,
        state,
        progress: data.progress ?? 70,
        status_label: data.status_label || JOB_STATUS_LABELS[state],
      } satisfies PlaceResponse),
      visitorId,
      isNew,
    );
  } catch (err) {
    console.error('[visualizer/jobs/place] upstream error:', err);
    return attachVisitorCookie(
      errorJson('De visualizer is tijdelijk niet bereikbaar.', 'upstream_error', 503),
      visitorId,
      isNew,
    );
  }
}
