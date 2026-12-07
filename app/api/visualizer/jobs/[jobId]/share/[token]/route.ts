import { NextResponse } from 'next/server';
import { demoDeleteShare } from '@/lib/visualizer/demo-store';
import {
  attachVisitorCookie,
  buildVisitorKey,
  errorJson,
  fetchUpstream,
  getOrCreateVisitorId,
  isDemoMode,
  isValidId,
} from '@/lib/visualizer/server-utils';

export const dynamic = 'force-dynamic';

export async function DELETE(
  req: Request,
  context: { params: { jobId: string; token: string } },
) {
  const { visitorId, isNew } = getOrCreateVisitorId();
  const visitorKey = buildVisitorKey(req, visitorId);
  const { jobId, token } = context.params;

  if (!isValidId(jobId) || !isValidId(token)) {
    return attachVisitorCookie(
      errorJson('Ongeldige verwijderlink.', 'not_found', 400),
      visitorId,
      isNew,
    );
  }

  if (isDemoMode()) {
    const deleted = demoDeleteShare(jobId, token);
    if (!deleted) {
      return attachVisitorCookie(
        errorJson('Gedeelde preview niet gevonden of al verwijderd.', 'not_found', 404),
        visitorId,
        isNew,
      );
    }
    return attachVisitorCookie(
      NextResponse.json({ deleted: true, job_id: jobId }),
      visitorId,
      isNew,
    );
  }

  try {
    const upstream = await fetchUpstream(
      `/v1/jobs/${encodeURIComponent(jobId)}/share/${encodeURIComponent(token)}`,
      {
        method: 'DELETE',
        headers: {
          'X-Visitor-Id': visitorKey,
        },
        timeoutMs: 12000,
      },
    );

    if (!upstream.ok) {
      return attachVisitorCookie(
        errorJson(
          'De gedeelde preview kon niet worden verwijderd.',
          upstream.status === 404 ? 'not_found' : 'upstream_error',
          upstream.status >= 500 ? 503 : upstream.status,
        ),
        visitorId,
        isNew,
      );
    }

    return attachVisitorCookie(
      NextResponse.json({ deleted: true, job_id: jobId }),
      visitorId,
      isNew,
    );
  } catch (err) {
    console.error('[visualizer/jobs/share/delete] upstream error:', err);
    return attachVisitorCookie(
      errorJson('Verwijderen is tijdelijk niet mogelijk.', 'upstream_error', 503),
      visitorId,
      isNew,
    );
  }
}
