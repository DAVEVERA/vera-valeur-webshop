import 'server-only';

import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { VISUALIZER_LIMITS, type VisualizerErrorCode } from './types';

export const VISITOR_COOKIE_NAME = 'vv_vis_id';
export const EMAIL_COOKIE_NAME = 'vv_vis_email';

const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function getVisualizerApiUrl(): string | null {
  const raw = process.env.VISUALIZER_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

export function getVisualizerApiKey(): string | undefined {
  return process.env.VISUALIZER_API_KEY?.trim() || undefined;
}

export function isDemoMode(): boolean {
  return !getVisualizerApiUrl();
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return '127.0.0.1';
}

export function getOrCreateVisitorId(): { visitorId: string; isNew: boolean } {
  const store = cookies();
  const existing = store.get(VISITOR_COOKIE_NAME)?.value?.trim();
  if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
    return { visitorId: existing, isNew: false };
  }
  return { visitorId: crypto.randomBytes(16).toString('base64url'), isNew: true };
}

export function getRegisteredEmailCookie(): string | null {
  const store = cookies();
  const value = store.get(EMAIL_COOKIE_NAME)?.value?.trim();
  if (!value || !value.includes('@')) return null;
  return value.toLowerCase();
}

export function attachVisitorCookie(res: NextResponse, visitorId: string, isNew: boolean): NextResponse {
  if (isNew) {
    res.cookies.set(VISITOR_COOKIE_NAME, visitorId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: VISITOR_COOKIE_MAX_AGE,
    });
  }
  return res;
}

export function attachEmailCookie(res: NextResponse, email: string): NextResponse {
  res.cookies.set(EMAIL_COOKIE_NAME, email.trim().toLowerCase(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: VISITOR_COOKIE_MAX_AGE,
  });
  return res;
}

export function buildVisitorKey(req: Request, visitorId: string): string {
  const ip = getClientIp(req);
  const hash = crypto.createHash('sha256').update(`${visitorId}:${ip}`).digest('hex').slice(0, 24);
  return hash;
}

export function buildUpstreamHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    ...(extra ?? {}),
  };
  const apiKey = getVisualizerApiKey();
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
    headers['X-Internal-Key'] = apiKey;
  }
  return headers;
}

export async function fetchUpstream(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const base = getVisualizerApiUrl();
  if (!base) {
    throw new Error('VISUALIZER_API_URL is not configured');
  }

  const { timeoutMs = 15000, headers, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(`${base}${path}`, {
      ...rest,
      headers: {
        ...buildUpstreamHeaders(),
        ...(headers instanceof Headers
          ? Object.fromEntries(headers.entries())
          : Array.isArray(headers)
            ? Object.fromEntries(headers)
            : headers ?? {}),
      },
      signal: controller.signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

export function errorJson(
  message: string,
  errorCode: VisualizerErrorCode,
  status: number,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    {
      error: message,
      error_code: errorCode,
      ...(extra ?? {}),
    },
    { status },
  );
}

export function validateUploadFile(file: File): { ok: true; mime: string } | { ok: false; code: VisualizerErrorCode; message: string; status: number } {
  if (file.size <= 0) {
    return {
      ok: false,
      code: 'invalid_file',
      message: 'Het bestand is leeg. Kies een foto van je interieur.',
      status: 400,
    };
  }
  if (file.size > VISUALIZER_LIMITS.MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      code: 'file_too_large',
      message: 'De foto is groter dan 12 MB. Kies een kleinere foto.',
      status: 413,
    };
  }

  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  const allowedMimes = new Set<string>(VISUALIZER_LIMITS.ALLOWED_MIME_TYPES);
  const allowedExt = /\.(jpe?g|png|heic|heif|webp)$/i.test(name);

  if (!allowedMimes.has(mime) && !allowedExt) {
    return {
      ok: false,
      code: 'invalid_file',
      message: 'Alleen JPEG, PNG, HEIC of WebP foto’s worden ondersteund.',
      status: 415,
    };
  }

  return { ok: true, mime: mime || (name.endsWith('.png') ? 'image/png' : name.endsWith('.heic') || name.endsWith('.heif') ? 'image/heic' : 'image/jpeg') };
}

export const createJobSchema = z.object({
  photo_id: z.string().min(4).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  sku: z.array(z.string().min(1).max(64)).min(1).max(3),
  quality: z.enum(['1K', '2K']).default('1K'),
  email: z.string().email().max(200).optional(),
  force_low_light: z.boolean().optional(),
  auto_place: z.boolean().optional(),
  surface_id: z.string().min(1).max(64).optional(),
  anchor: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
  lighting_override: z.enum(['auto', 'warm_evening', 'soft_daylight', 'bright_morning']).optional(),
});

export const placeJobSchema = z.object({
  surface_id: z.string().min(1).max(64),
  anchor: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
});

export const leadSchema = z.object({
  email: z.string().trim().email().max(200),
  context: z.enum(['second_render', 'queue_fallback', 'general']).default('second_render'),
  job_id: z.string().max(128).optional(),
  photo_id: z.string().max(128).optional(),
  sku: z.array(z.string().max(64)).max(3).optional(),
});

export function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,128}$/.test(id);
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

export function mapUpstreamErrorCode(
  rawCode: string | undefined,
  httpStatus?: number,
): VisualizerErrorCode {
  switch (rawCode) {
    case 'monthly_budget_exhausted':
    case 'budget_exhausted':
      return 'budget_exhausted';
    case 'hourly_rate_limited':
    case 'rate_limited':
      return 'rate_limited';
    case 'daily_limit_reached':
      return 'daily_limit_reached';
    case 'email_required':
      return 'email_required';
    case 'not_a_room':
      return 'not_a_room';
    case 'low_light':
      return 'low_light';
    case 'person_detected':
      return 'person_detected';
    case 'invalid_file':
      return 'invalid_file';
    case 'file_too_large':
      return 'file_too_large';
    case 'timeout':
      return 'timeout';
    case 'not_found':
      return 'not_found';
    case 'invalid_state':
      return 'invalid_state';
    default:
      if (httpStatus === 402) return 'email_required';
      if (httpStatus === 429) return 'rate_limited';
      if (httpStatus === 503) return 'budget_exhausted';
      if (httpStatus === 404) return 'not_found';
      return 'upstream_error';
  }
}

export function extractUpstreamError(
  payload: unknown,
  httpStatus: number,
  fallbackMessage: string,
): { message: string; errorCode: VisualizerErrorCode } {
  const obj = (payload && typeof payload === 'object' ? payload : {}) as {
    error?: unknown;
    error_code?: unknown;
    detail?: unknown;
  };

  let rawMessage: string | undefined;
  let rawCode: string | undefined =
    typeof obj.error_code === 'string' ? obj.error_code : undefined;

  if (obj.detail && typeof obj.detail === 'object') {
    const detailObj = obj.detail as { message?: unknown; error_code?: unknown };
    if (typeof detailObj.message === 'string' && detailObj.message.trim()) {
      rawMessage = detailObj.message;
    }
    if (typeof detailObj.error_code === 'string' && detailObj.error_code.trim()) {
      rawCode = detailObj.error_code;
    }
  } else if (typeof obj.detail === 'string' && obj.detail.trim()) {
    rawMessage = obj.detail;
  }

  if (!rawMessage && typeof obj.error === 'string' && obj.error.trim()) {
    rawMessage = obj.error;
  }

  return {
    message: rawMessage || fallbackMessage,
    errorCode: mapUpstreamErrorCode(rawCode, httpStatus),
  };
}

export function normalizeUpstreamScene<T extends { blockers?: unknown[] } | undefined>(
  scene: T,
): T {
  if (!scene || !Array.isArray(scene.blockers)) {
    return scene;
  }
  const normalizedBlockers = scene.blockers
    .map((blocker) => {
      if (typeof blocker === 'string') return blocker;
      if (blocker && typeof blocker === 'object' && 'code' in blocker) {
        const code = (blocker as { code?: unknown }).code;
        return typeof code === 'string' ? code : '';
      }
      return '';
    })
    .filter((code): code is string => Boolean(code));

  return {
    ...scene,
    blockers: normalizedBlockers,
  };
}
