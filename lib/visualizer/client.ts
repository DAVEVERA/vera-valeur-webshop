import type {
  CreateJobRequest,
  JobStatusResponse,
  LeadRequest,
  LeadResponse,
  LightingPreset,
  PlaceRequest,
  PlaceResponse,
  ShareResponse,
  UploadResponse,
  VisualizerStatusResponse,
} from './types';

/**
 * Deterministic client-side idempotency key for (photo_id + sku + quality + surface/anchor + lighting)
 * so switching back and forth between products reuses cached renders at zero cost.
 */
export function buildIdempotencyKey(parts: {
  photoId: string;
  sku: string[];
  quality?: string;
  surfaceId?: string;
  anchor?: [number, number];
  lightingOverride?: LightingPreset;
}): string {
  const normalized = [
    parts.photoId,
    [...parts.sku].sort().join(','),
    parts.quality ?? '1K',
    parts.surfaceId ?? 'auto',
    parts.anchor ? `${parts.anchor[0].toFixed(3)},${parts.anchor[1].toFixed(3)}` : 'auto',
    parts.lightingOverride ?? 'auto',
  ].join('|');

  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `vv-${(hash >>> 0).toString(16).padStart(8, '0')}-${normalized.length}`;
}

async function parseJsonSafe<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

export async function fetchVisualizerStatus(): Promise<VisualizerStatusResponse> {
  const res = await fetch('/api/visualizer/status', { cache: 'no-store' });
  return parseJsonSafe<VisualizerStatusResponse>(res);
}

export async function uploadRoomPhoto(file: File): Promise<{ ok: boolean; status: number; data: UploadResponse & { error?: string; error_code?: string } }> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch('/api/visualizer/upload', {
    method: 'POST',
    body: form,
  });
  const data = await parseJsonSafe<UploadResponse & { error?: string; error_code?: string }>(res);
  return { ok: res.ok, status: res.status, data };
}

export async function createVisualizerJob(
  payload: CreateJobRequest,
  idempotencyKey?: string,
): Promise<{ ok: boolean; status: number; data: JobStatusResponse }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }
  const res = await fetch('/api/visualizer/jobs', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<JobStatusResponse>(res);
  return { ok: res.ok, status: res.status, data };
}

export async function fetchVisualizerJob(
  jobId: string,
): Promise<{ ok: boolean; status: number; data: JobStatusResponse }> {
  const res = await fetch(`/api/visualizer/jobs/${encodeURIComponent(jobId)}`, {
    cache: 'no-store',
  });
  const data = await parseJsonSafe<JobStatusResponse>(res);
  return { ok: res.ok, status: res.status, data };
}

export async function placeVisualizerJob(
  jobId: string,
  payload: PlaceRequest,
): Promise<{ ok: boolean; status: number; data: PlaceResponse & { error?: string; error_code?: string } }> {
  const res = await fetch(`/api/visualizer/jobs/${encodeURIComponent(jobId)}/place`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<PlaceResponse & { error?: string; error_code?: string }>(res);
  return { ok: res.ok, status: res.status, data };
}

export async function shareVisualizerJob(
  jobId: string,
): Promise<{ ok: boolean; status: number; data: ShareResponse & { error?: string } }> {
  const res = await fetch(`/api/visualizer/jobs/${encodeURIComponent(jobId)}/share`, {
    method: 'POST',
  });
  const data = await parseJsonSafe<ShareResponse & { error?: string }>(res);
  return { ok: res.ok, status: res.status, data };
}

export async function deleteVisualizerShare(
  jobId: string,
  token: string,
): Promise<{ ok: boolean; status: number }> {
  const res = await fetch(
    `/api/visualizer/jobs/${encodeURIComponent(jobId)}/share/${encodeURIComponent(token)}`,
    { method: 'DELETE' },
  );
  return { ok: res.ok, status: res.status };
}

export async function submitVisualizerLead(
  payload: LeadRequest,
): Promise<{ ok: boolean; status: number; data: LeadResponse & { error?: string } }> {
  const res = await fetch('/api/visualizer/lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<LeadResponse & { error?: string }>(res);
  return { ok: res.ok, status: res.status, data };
}
