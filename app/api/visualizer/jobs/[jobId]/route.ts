import { NextResponse } from 'next/server';
import { demoGetJob } from '@/lib/visualizer/demo-store';
import {
  attachVisitorCookie,
  buildVisitorKey,
  errorJson,
  fetchUpstream,
  getOrCreateVisitorId,
  getRegisteredEmailCookie,
  isDemoMode,
  isValidId,
  mapUpstreamErrorCode,
  normalizeUpstreamScene,
} from '@/lib/visualizer/server-utils';
import { JOB_STATUS_LABELS, type JobStatusResponse } from '@/lib/visualizer/types';

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  context: { params: { jobId: string } },
) {
  const { visitorId, isNew } = getOrCreateVisitorId();
  const visitorKey = buildVisitorKey(req, visitorId);
  const registeredEmail = getRegisteredEmailCookie();
  const { jobId } = context.params;

  if (!isValidId(jobId)) {
    return attachVisitorCookie(
      errorJson('Ongeldig taak-ID.', 'not_found', 400),
      visitorId,
      isNew,
    );
  }

  if (isDemoMode()) {
    const job = demoGetJob(jobId, visitorKey, registeredEmail);
    if (!job) {
      return attachVisitorCookie(
        errorJson('Preview niet gevonden of verlopen.', 'not_found', 404),
        visitorId,
        isNew,
      );
    }
    return attachVisitorCookie(
      NextResponse.json(job, { headers: { 'Cache-Control': 'no-store, max-age=0' } }),
      visitorId,
      isNew,
    );
  }

  try {
    const upstream = await fetchUpstream(`/v1/jobs/${encodeURIComponent(jobId)}`, {
      method: 'GET',
      timeoutMs: 12000,
      headers: {
        'X-Visitor-Id': visitorKey,
      },
    });

    if (upstream.status === 404) {
      return attachVisitorCookie(
        errorJson('Preview niet gevonden of verlopen.', 'not_found', 404),
        visitorId,
        isNew,
      );
    }

    if (!upstream.ok) {
      return attachVisitorCookie(
        errorJson(
          'De status van je preview kon niet worden opgehaald.',
          'upstream_error',
          upstream.status >= 500 ? 503 : upstream.status,
        ),
        visitorId,
        isNew,
      );
    }

    const data = (await upstream.json()) as Partial<JobStatusResponse>;
    const state = data.state ?? 'queued';
    const normalizedScene = normalizeUpstreamScene(data.scene);
    const normalized: JobStatusResponse = {
      job_id: data.job_id ?? jobId,
      state,
      progress: data.progress ?? 0,
      status_label: data.status_label || JOB_STATUS_LABELS[state],
      current_step: data.current_step,
      step_meta: data.step_meta,
      scene: normalizedScene,
      surfaces: data.surfaces ?? normalizedScene?.surfaces,
      selected_surface_id: data.selected_surface_id ?? null,
      selected_anchor: data.selected_anchor ?? null,
      result_url: data.result_url,
      error: data.error,
      error_code: data.error_code ? mapUpstreamErrorCode(data.error_code) : undefined,
      remaining_today: data.remaining_today,
      requires_email: data.requires_email,
      quality: data.quality,
      cached: data.cached,
      share_url: data.share_url,
      share_delete_token: data.share_delete_token,
      share_expires_at: data.share_expires_at,
      demo_mode: false,
    };

    return attachVisitorCookie(
      NextResponse.json(normalized, { headers: { 'Cache-Control': 'no-store, max-age=0' } }),
      visitorId,
      isNew,
    );
  } catch (err) {
    console.error('[visualizer/jobs/get] upstream error:', err);
    return attachVisitorCookie(
      errorJson(
        'De visualizer reageert tijdelijk niet. Probeer het over een moment opnieuw.',
        'timeout',
        503,
      ),
      visitorId,
      isNew,
    );
  }
}
