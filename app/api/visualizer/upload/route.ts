import { NextResponse } from 'next/server';
import { demoSavePhoto } from '@/lib/visualizer/demo-store';
import {
  attachVisitorCookie,
  buildVisitorKey,
  errorJson,
  fetchUpstream,
  getOrCreateVisitorId,
  isDemoMode,
  validateUploadFile,
} from '@/lib/visualizer/server-utils';
import type { UploadResponse } from '@/lib/visualizer/types';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const { visitorId, isNew } = getOrCreateVisitorId();
  const visitorKey = buildVisitorKey(req, visitorId);

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return attachVisitorCookie(
      errorJson('Ongeldig uploadverzoek. Gebruik multipart/form-data.', 'invalid_file', 400),
      visitorId,
      isNew,
    );
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return attachVisitorCookie(
      errorJson('Geen foto meegestuurd.', 'invalid_file', 400),
      visitorId,
      isNew,
    );
  }

  const check = validateUploadFile(file);
  if (!check.ok) {
    return attachVisitorCookie(
      errorJson(check.message, check.code, check.status),
      visitorId,
      isNew,
    );
  }

  if (isDemoMode()) {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = demoSavePhoto(buffer, check.mime, file.name || 'interieur.jpg');
    return attachVisitorCookie(NextResponse.json(result, { status: 201 }), visitorId, isNew);
  }

  try {
    const forwardForm = new FormData();
    forwardForm.append('file', file, file.name || 'interieur.jpg');

    const upstream = await fetchUpstream('/v1/upload', {
      method: 'POST',
      body: forwardForm,
      timeoutMs: 25000,
      headers: {
        'X-Visitor-Id': visitorKey,
      },
    });

    if (!upstream.ok) {
      const errBody = (await upstream.json().catch(() => ({}))) as { detail?: string; error?: string };
      return attachVisitorCookie(
        errorJson(
          errBody.detail || errBody.error || 'Uploaden van de foto is niet gelukt.',
          upstream.status === 413 ? 'file_too_large' : upstream.status === 415 ? 'invalid_file' : 'upstream_error',
          upstream.status >= 500 ? 502 : upstream.status,
        ),
        visitorId,
        isNew,
      );
    }

    const data = (await upstream.json()) as UploadResponse;
    return attachVisitorCookie(NextResponse.json(data, { status: 201 }), visitorId, isNew);
  } catch (err) {
    console.error('[visualizer/upload] upstream error:', err);
    return attachVisitorCookie(
      errorJson(
        'De uploadservice is tijdelijk niet bereikbaar. Probeer het zo opnieuw.',
        'upstream_error',
        503,
      ),
      visitorId,
      isNew,
    );
  }
}
