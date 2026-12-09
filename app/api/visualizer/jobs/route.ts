import { NextResponse } from 'next/server';
import { isValidVisualizerSku } from '@/lib/visualizer/catalog';
import { demoCreateJob } from '@/lib/visualizer/demo-store';
import {
  attachEmailCookie,
  attachVisitorCookie,
  buildVisitorKey,
  createJobSchema,
  errorJson,
  extractUpstreamError,
  fetchUpstream,
  getClientIp,
  getOrCreateVisitorId,
  getRegisteredEmailCookie,
  isDemoMode,
  normalizeUpstreamScene,
} from '@/lib/visualizer/server-utils';
import { JOB_STATUS_LABELS, type JobStatusResponse } from '@/lib/visualizer/types';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { visitorId, isNew } = getOrCreateVisitorId();
  const visitorKey = buildVisitorKey(req, visitorId);
  const registeredEmail = getRegisteredEmailCookie();
  const idempotencyKey = req.headers.get('idempotency-key')?.trim() || null;

  const rawBody = await req.json().catch(() => null);
  const parsed = createJobSchema.safeParse(rawBody);
  if (!parsed.success) {
    return attachVisitorCookie(
      errorJson('Ongeldige aanvraaggegevens voor de visualizer.', 'invalid_state', 400),
      visitorId,
      isNew,
    );
  }

  for (const sku of parsed.data.sku) {
    if (!isValidVisualizerSku(sku)) {
      return attachVisitorCookie(
        errorJson(`Onbekend product: ${sku}`, 'not_found', 404),
        visitorId,
        isNew,
      );
    }
  }

  const effectiveEmail = parsed.data.email?.trim().toLowerCase() || registeredEmail || undefined;

  if (isDemoMode()) {
    const result = demoCreateJob(
      { ...parsed.data, email: effectiveEmail },
      visitorKey,
      idempotencyKey,
      registeredEmail,
    );
    const res = NextResponse.json(result.body, { status: result.status });
    if (parsed.data.email) {
      attachEmailCookie(res, parsed.data.email);
    }
    return attachVisitorCookie(res, visitorId, isNew);
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Visitor-Id': visitorKey,
      'X-Forwarded-For': getClientIp(req),
    };
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    if (effectiveEmail) {
      headers['X-Visitor-Email'] = effectiveEmail;
    }

    const upstream = await fetchUpstream('/v1/jobs', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        photo_id: parsed.data.photo_id,
        sku: parsed.data.sku,
        quality: parsed.data.quality,
        auto_place: parsed.data.auto_place ?? true,
        ...(parsed.data.surface_id ? { surface_id: parsed.data.surface_id } : {}),
        ...(parsed.data.anchor ? { anchor: parsed.data.anchor } : {}),
        ...(parsed.data.lighting_override ? { lighting_override: parsed.data.lighting_override } : {}),
        ...(effectiveEmail ? { email: effectiveEmail } : {}),
        ...(parsed.data.force_low_light ? { ignore_low_light: true } : {}),
      }),
      timeoutMs: 20000,
    });

    const data = (await upstream.json().catch(() => ({}))) as Partial<JobStatusResponse> & {
      detail?: unknown;
    };

    if (!upstream.ok) {
      const { message, errorCode } = extractUpstreamError(
        data,
        upstream.status,
        'Het starten van de preview is niet gelukt.',
      );
      const res = NextResponse.json(
        {
          job_id: data.job_id ?? '',
          state: 'failed',
          progress: 0,
          status_label: JOB_STATUS_LABELS.failed,
          error: message,
          error_code: errorCode,
          requires_email: data.requires_email ?? errorCode === 'email_required',
          remaining_today: data.remaining_today,
        } satisfies JobStatusResponse,
        { status: upstream.status >= 500 ? 503 : upstream.status },
      );
      return attachVisitorCookie(res, visitorId, isNew);
    }

    const state = data.state ?? 'queued';
    const normalizedScene = normalizeUpstreamScene(data.scene);
    const normalized: JobStatusResponse = {
      job_id: data.job_id ?? '',
      state,
      progress: data.progress ?? 10,
      status_label: data.status_label || JOB_STATUS_LABELS[state],
      current_step: data.current_step,
      step_meta: data.step_meta,
      scene: normalizedScene,
      surfaces: data.surfaces ?? normalizedScene?.surfaces,
      selected_surface_id: data.selected_surface_id ?? null,
      selected_anchor: data.selected_anchor ?? null,
      result_url: data.result_url,
      remaining_today: data.remaining_today,
      requires_email: data.requires_email,
      quality: data.quality ?? parsed.data.quality,
      cached: data.cached,
      demo_mode: false,
    };

    const res = NextResponse.json(normalized, {
      status: upstream.status,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
    if (parsed.data.email) {
      attachEmailCookie(res, parsed.data.email);
    }
    return attachVisitorCookie(res, visitorId, isNew);
  } catch (err) {
    console.error('[visualizer/jobs] upstream error:', err);
    return attachVisitorCookie(
      errorJson(
        'Het is momenteel druk. Laat je e-mailadres achter, dan sturen we je preview zodra hij klaar is.',
        'upstream_error',
        503,
      ),
      visitorId,
      isNew,
    );
  }
}
