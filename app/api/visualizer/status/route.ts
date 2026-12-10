import { NextResponse } from 'next/server';
import { demoGetStatus } from '@/lib/visualizer/demo-store';
import {
  attachVisitorCookie,
  buildVisitorKey,
  fetchUpstream,
  getOrCreateVisitorId,
  getRegisteredEmailCookie,
  isDemoMode,
} from '@/lib/visualizer/server-utils';
import { VISUALIZER_LIMITS, type VisualizerStatusResponse } from '@/lib/visualizer/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { visitorId, isNew } = getOrCreateVisitorId();
  const visitorKey = buildVisitorKey(req, visitorId);
  const registeredEmail = getRegisteredEmailCookie();

  if (isDemoMode()) {
    const status = demoGetStatus(visitorKey, registeredEmail);
    return attachVisitorCookie(NextResponse.json(status), visitorId, isNew);
  }

  try {
    const upstream = await fetchUpstream('/v1/status', {
      method: 'GET',
      timeoutMs: 15000,
      headers: {
        'X-Visitor-Id': visitorKey,
        ...(registeredEmail ? { 'X-Visitor-Email': registeredEmail } : {}),
      },
    });

    if (!upstream.ok) {
      // Transient Cloud Run error/cold-start: return 200 enabled:true so browser has zero 503 console errors
      const fallback: VisualizerStatusResponse = {
        enabled: true,
        monthly_count: 0,
        monthly_limit: VISUALIZER_LIMITS.MONTHLY_CAP,
        demo_mode: false,
      };
      return attachVisitorCookie(
        NextResponse.json(fallback, {
          status: 200,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        }),
        visitorId,
        isNew,
      );
    }

    const data = (await upstream.json()) as VisualizerStatusResponse;
    return attachVisitorCookie(
      NextResponse.json(
        {
          enabled: data.enabled !== false,
          monthly_count: Number(data.monthly_count ?? 0),
          monthly_limit: Number(data.monthly_limit ?? VISUALIZER_LIMITS.MONTHLY_CAP),
          remaining_today: data.remaining_today,
          requires_email_next: data.requires_email_next,
          demo_mode: false,
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } },
      ),
      visitorId,
      isNew,
    );
  } catch (err) {
    console.error('[visualizer/status] upstream error:', err);
    // Transient timeout/network error: return 200 enabled:true so browser has zero 503 console errors
    return attachVisitorCookie(
      NextResponse.json(
        {
          enabled: true,
          monthly_count: 0,
          monthly_limit: VISUALIZER_LIMITS.MONTHLY_CAP,
          demo_mode: false,
        } satisfies VisualizerStatusResponse,
        {
          status: 200,
          headers: { 'Cache-Control': 'no-store, max-age=0' },
        },
      ),
      visitorId,
      isNew,
    );
  }
}
