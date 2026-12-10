import 'server-only';

import crypto from 'crypto';
import { mediaUrl } from '../media';
import { getVisualizerProduct, getVisualizerVariant } from './catalog';
import {
  JOB_STATUS_LABELS,
  VISUALIZER_LIMITS,
  type CreateJobRequest,
  type JobState,
  type JobStatusResponse,
  type LeadRequest,
  type LeadResponse,
  type LightingPreset,
  type PlaceRequest,
  type PlaceResponse,
  type RenderQuality,
  type SceneJson,
  type ShareResponse,
  type UploadResponse,
  type VisualizerErrorCode,
  type VisualizerStatusResponse,
} from './types';

interface StoredPhoto {
  photo_id: string;
  buffer: Buffer;
  mime: string;
  width: number;
  height: number;
  filename: string;
  created_at: number;
}

interface StoredJob {
  job_id: string;
  photo_id: string;
  sku: string[];
  quality: RenderQuality;
  visitor_key: string;
  idempotency_key: string | null;
  state: JobState;
  progress: number;
  created_at: number;
  placed_at: number | null;
  selected_surface_id: string | null;
  selected_anchor: [number, number] | null;
  auto_place: boolean;
  lighting_override: LightingPreset;
  scene: SceneJson;
  error?: string;
  error_code?: VisualizerErrorCode;
  share_token?: string;
  share_delete_token?: string;
  share_expires_at?: string;
  force_low_light?: boolean;
}

interface VisitorUsage {
  day_key: string;
  day_count: number;
  hour_key: string;
  hour_count: number;
  email: string | null;
}

interface DemoState {
  photos: Map<string, StoredPhoto>;
  jobs: Map<string, StoredJob>;
  idempotency: Map<string, string>;
  usage: Map<string, VisitorUsage>;
  leads: Array<{ email: string; context: string; job_id?: string; created_at: string }>;
  monthly_key: string;
  monthly_count: number;
}

const globalForDemo = globalThis as unknown as { __vvVisualizerDemo?: DemoState };

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function currentDayKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
}

function currentHourKey(): string {
  const now = new Date();
  return `${currentDayKey()}T${String(now.getUTCHours()).padStart(2, '0')}`;
}

function getState(): DemoState {
  if (!globalForDemo.__vvVisualizerDemo) {
    globalForDemo.__vvVisualizerDemo = {
      photos: new Map(),
      jobs: new Map(),
      idempotency: new Map(),
      usage: new Map(),
      leads: [],
      monthly_key: currentMonthKey(),
      monthly_count: 12,
    };
  }
  const state = globalForDemo.__vvVisualizerDemo;
  const month = currentMonthKey();
  if (state.monthly_key !== month) {
    state.monthly_key = month;
    state.monthly_count = 0;
  }
  return state;
}

function getVisitorUsage(visitorKey: string, registeredEmail?: string | null): VisitorUsage {
  const state = getState();
  const day = currentDayKey();
  const hour = currentHourKey();
  let entry = state.usage.get(visitorKey);
  if (!entry) {
    entry = {
      day_key: day,
      day_count: 0,
      hour_key: hour,
      hour_count: 0,
      email: registeredEmail ?? null,
    };
    state.usage.set(visitorKey, entry);
  }
  if (entry.day_key !== day) {
    entry.day_key = day;
    entry.day_count = 0;
  }
  if (entry.hour_key !== hour) {
    entry.hour_key = hour;
    entry.hour_count = 0;
  }
  if (registeredEmail && !entry.email) {
    entry.email = registeredEmail;
  }
  return entry;
}

function buildDemoScene(filename: string, forceLowLight?: boolean): SceneJson {
  const lower = filename.toLowerCase();
  const blockers: SceneJson['blockers'] = [];
  if (lower.includes('not_a_room') || lower.includes('geen-kamer')) {
    blockers.push('not_a_room');
  }
  if ((lower.includes('low_light') || lower.includes('donker')) && !forceLowLight) {
    blockers.push('low_light');
  }
  if (lower.includes('person') || lower.includes('persoon')) {
    blockers.push('person');
  }

  return {
    camera: {
      height_cm: 128,
      pitch_deg: -9,
      fov_deg: 56,
      horizon_y: 0.44,
    },
    lighting: {
      key_direction: 'linksboven',
      key_kelvin: 4600,
      softness: 'zacht daglicht',
      ambient_ratio: 0.42,
      shadow_direction_deg: 132,
      white_balance_cast: 'neutraal warm',
    },
    room: {
      type: 'woonkamer',
      style: 'modern warm minimalisme',
      wall_color_hex: '#EFE9E1',
    },
    surfaces: [
      {
        id: 'surface-table',
        label: 'Eettafel / salontafel',
        material: 'licht eiken',
        polygon: [
          [0.22, 0.58],
          [0.78, 0.58],
          [0.86, 0.76],
          [0.14, 0.76],
        ],
        height_cm: 75,
        free_area_ratio: 0.72,
        score: 0.94,
      },
      {
        id: 'surface-sideboard',
        label: 'Dressoir of vensterbank',
        material: 'natuursteen',
        polygon: [
          [0.08, 0.44],
          [0.34, 0.44],
          [0.36, 0.54],
          [0.06, 0.54],
        ],
        height_cm: 88,
        free_area_ratio: 0.65,
        score: 0.84,
      },
    ],
    placements: [
      {
        surface_id: 'surface-table',
        anchor: [0.5, 0.66],
        footprint_cm: [32, 32],
        max_height_cm: 75,
        px_per_cm: 6.4,
        occluders: [],
        rationale: 'Centrale vrije plek op het tafelblad met zacht zijlicht.',
      },
      {
        surface_id: 'surface-sideboard',
        anchor: [0.21, 0.49],
        footprint_cm: [24, 24],
        max_height_cm: 68,
        px_per_cm: 5.2,
        occluders: [],
        rationale: 'Rustige zijplek op ooghoogte naast het raam.',
      },
    ],
    blockers,
  };
}

function advanceJobState(job: StoredJob): void {
  if (job.state === 'done' || job.state === 'failed') return;

  const now = Date.now();
  const blockers = job.scene.blockers;

  if (job.placed_at === null) {
    const elapsed = now - job.created_at;
    if (elapsed < 700) {
      job.state = 'queued';
      job.progress = 12;
      return;
    }
    if (elapsed < 1700) {
      job.state = 'analysing';
      job.progress = 35;
      return;
    }

    if (blockers.includes('not_a_room')) {
      job.state = 'failed';
      job.progress = 100;
      job.error_code = 'not_a_room';
      job.error = 'We herkennen geen interieur op deze foto. Kies een foto van een kamer, tafel of dressoir.';
      return;
    }

    if (blockers.includes('low_light') && !job.force_low_light) {
      job.state = 'failed';
      job.progress = 100;
      job.error_code = 'low_light';
      job.error = 'De foto is vrij donker. Met daglicht wordt het resultaat realistischer, maar je kunt ook doorgaan.';
      return;
    }

    if (!job.auto_place && !job.selected_surface_id && job.scene.surfaces.length > 1) {
      job.state = 'awaiting_choice';
      job.progress = 52;
      return;
    }

    // Auto-place (or single clear surface / explicit surface_id)
    const chosenPlacement =
      (job.selected_surface_id
        ? job.scene.placements.find((p) => p.surface_id === job.selected_surface_id)
        : undefined) ?? job.scene.placements[0];
    job.selected_surface_id = job.selected_surface_id ?? chosenPlacement?.surface_id ?? 'surface-table';
    job.selected_anchor = job.selected_anchor ?? chosenPlacement?.anchor ?? [0.5, 0.65];
    job.placed_at = now;
  }

  const sincePlace = now - (job.placed_at ?? now);
  if (sincePlace < 1100) {
    job.state = 'detecting';
    job.progress = 68;
  } else if (sincePlace < 2600) {
    job.state = 'rendering';
    job.progress = 88;
  } else {
    job.state = 'done';
    job.progress = 100;
  }
}

export function demoGetStatus(visitorKey: string, registeredEmail?: string | null): VisualizerStatusResponse {
  const state = getState();
  const usage = getVisitorUsage(visitorKey, registeredEmail);
  const remainingToday = Math.max(0, VISUALIZER_LIMITS.DAILY_RENDERS_PER_VISITOR - usage.day_count);
  return {
    enabled: state.monthly_count < VISUALIZER_LIMITS.MONTHLY_CAP,
    monthly_count: state.monthly_count,
    monthly_limit: VISUALIZER_LIMITS.MONTHLY_CAP,
    remaining_today: remainingToday,
    requires_email_next: usage.day_count >= 1 && !usage.email,
    demo_mode: true,
  };
}

export function demoSavePhoto(buffer: Buffer, mime: string, filename: string): UploadResponse {
  const state = getState();
  // Keep at most 40 photos in memory during local dev
  if (state.photos.size >= 40) {
    const oldestKey = state.photos.keys().next().value;
    if (oldestKey) state.photos.delete(oldestKey);
  }
  const photo_id = `ph_${crypto.randomBytes(8).toString('hex')}`;
  state.photos.set(photo_id, {
    photo_id,
    buffer,
    mime,
    width: 1536,
    height: 1152,
    filename,
    created_at: Date.now(),
  });
  return {
    photo_id,
    signed_url: `/api/visualizer/demo-asset/${photo_id}?kind=photo`,
    width: 1536,
    height: 1152,
  };
}

export function demoCreateJob(
  req: CreateJobRequest,
  visitorKey: string,
  idempotencyKey: string | null,
  registeredEmail?: string | null,
): { status: number; body: JobStatusResponse } {
  const state = getState();

  if (state.monthly_count >= VISUALIZER_LIMITS.MONTHLY_CAP) {
    return {
      status: 503,
      body: {
        job_id: '',
        state: 'failed',
        progress: 0,
        status_label: JOB_STATUS_LABELS.failed,
        error: 'De visualizer is deze maand tijdelijk niet beschikbaar.',
        error_code: 'budget_exhausted',
        demo_mode: true,
      },
    };
  }

  const photo = state.photos.get(req.photo_id);
  if (!photo) {
    return {
      status: 404,
      body: {
        job_id: '',
        state: 'failed',
        progress: 0,
        status_label: JOB_STATUS_LABELS.failed,
        error: 'De geüploade foto is niet meer gevonden. Upload de foto opnieuw.',
        error_code: 'not_found',
        demo_mode: true,
      },
    };
  }

  // Idempotency check: reuse cached job at zero cost
  if (idempotencyKey) {
    const existingId = state.idempotency.get(`${visitorKey}:${idempotencyKey}`);
    if (existingId) {
      const existingJob = state.jobs.get(existingId);
      if (existingJob) {
        advanceJobState(existingJob);
        return {
          status: 200,
          body: formatJobResponse(existingJob, getVisitorUsage(visitorKey, registeredEmail), true),
        };
      }
    }
  }

  const emailToUse = req.email?.trim().toLowerCase() || registeredEmail || null;
  const usage = getVisitorUsage(visitorKey, emailToUse);
  if (emailToUse) {
    usage.email = emailToUse;
  }

  const hourlyLimit = usage.email
    ? VISUALIZER_LIMITS.HOURLY_EMAIL_LIMIT
    : VISUALIZER_LIMITS.HOURLY_ANON_LIMIT;
  if (usage.hour_count >= hourlyLimit) {
    return {
      status: 429,
      body: {
        job_id: '',
        state: 'failed',
        progress: 0,
        status_label: JOB_STATUS_LABELS.failed,
        error: 'Je hebt tijdelijk te veel pogingen gedaan. Probeer het over een uurtje opnieuw.',
        error_code: 'rate_limited',
        remaining_today: Math.max(0, VISUALIZER_LIMITS.DAILY_RENDERS_PER_VISITOR - usage.day_count),
        demo_mode: true,
      },
    };
  }

  if (usage.day_count >= VISUALIZER_LIMITS.DAILY_RENDERS_PER_VISITOR) {
    return {
      status: 429,
      body: {
        job_id: '',
        state: 'failed',
        progress: 0,
        status_label: JOB_STATUS_LABELS.failed,
        error: 'Je hebt vandaag 2 previews gemaakt. Morgen kun je opnieuw proberen.',
        error_code: 'daily_limit_reached',
        remaining_today: 0,
        demo_mode: true,
      },
    };
  }

  // 2nd render requires email
  if (usage.day_count >= 1 && !usage.email) {
    return {
      status: 402,
      body: {
        job_id: '',
        state: 'failed',
        progress: 0,
        status_label: JOB_STATUS_LABELS.failed,
        error: 'Vul je e-mailadres in om een tweede preview te maken.',
        error_code: 'email_required',
        requires_email: true,
        remaining_today: Math.max(0, VISUALIZER_LIMITS.DAILY_RENDERS_PER_VISITOR - usage.day_count),
        demo_mode: true,
      },
    };
  }

  const job_id = `job_${crypto.randomBytes(8).toString('hex')}`;
  const scene = buildDemoScene(photo.filename, req.force_low_light);
  const lightingOverride: LightingPreset = req.lighting_override ?? 'auto';
  if (lightingOverride === 'warm_evening') {
    scene.lighting.key_kelvin = 2800;
    scene.lighting.white_balance_cast = 'warm avondlicht';
  } else if (lightingOverride === 'soft_daylight') {
    scene.lighting.key_kelvin = 4800;
    scene.lighting.white_balance_cast = 'zacht daglicht';
  } else if (lightingOverride === 'bright_morning') {
    scene.lighting.key_kelvin = 5600;
    scene.lighting.white_balance_cast = 'helder ochtendlicht';
  }

  const job: StoredJob = {
    job_id,
    photo_id: req.photo_id,
    sku: req.sku,
    quality: req.quality,
    visitor_key: visitorKey,
    idempotency_key: idempotencyKey,
    state: 'queued',
    progress: 10,
    created_at: Date.now(),
    placed_at: null,
    selected_surface_id: req.surface_id ?? null,
    selected_anchor: req.anchor ?? null,
    auto_place: req.auto_place ?? true,
    lighting_override: lightingOverride,
    scene,
    force_low_light: req.force_low_light,
  };

  state.jobs.set(job_id, job);
  if (idempotencyKey) {
    state.idempotency.set(`${visitorKey}:${idempotencyKey}`, job_id);
  }
  usage.day_count += 1;
  usage.hour_count += 1;
  state.monthly_count += 1;

  return {
    status: 201,
    body: formatJobResponse(job, usage, false),
  };
}

export function demoGetJob(
  jobId: string,
  visitorKey: string,
  registeredEmail?: string | null,
): JobStatusResponse | null {
  const state = getState();
  const job = state.jobs.get(jobId);
  if (!job) return null;
  advanceJobState(job);
  const usage = getVisitorUsage(visitorKey, registeredEmail);
  return formatJobResponse(job, usage, false);
}

export function demoPlaceJob(jobId: string, body: PlaceRequest): { status: number; body: PlaceResponse | { error: string; error_code: VisualizerErrorCode } } {
  const state = getState();
  const job = state.jobs.get(jobId);
  if (!job) {
    return {
      status: 404,
      body: { error: 'Taak niet gevonden.', error_code: 'not_found' },
    };
  }

  advanceJobState(job);
  if (job.state !== 'awaiting_choice' && job.state !== 'done') {
    return {
      status: 409,
      body: { error: `Taak staat op ${job.state}.`, error_code: 'invalid_state' },
    };
  }

  job.selected_surface_id = body.surface_id;
  job.selected_anchor = body.anchor;
  job.placed_at = Date.now();
  job.state = 'detecting';
  job.progress = 65;

  return {
    status: 200,
    body: {
      job_id: job.job_id,
      state: job.state,
      progress: job.progress,
      status_label: JOB_STATUS_LABELS[job.state],
    },
  };
}

export function demoShareJob(jobId: string, origin: string): ShareResponse | null {
  const state = getState();
  const job = state.jobs.get(jobId);
  if (!job) return null;

  if (!job.share_token) {
    job.share_token = crypto.randomBytes(12).toString('base64url');
    job.share_delete_token = crypto.randomBytes(16).toString('base64url');
    job.share_expires_at = new Date(
      Date.now() + VISUALIZER_LIMITS.SHARE_RETENTION_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();
  }

  return {
    job_id: job.job_id,
    share_token: job.share_token,
    delete_token: job.share_delete_token!,
    share_url: `${origin}/visualizer?share=${job.share_token}`,
    expires_at: job.share_expires_at!,
  };
}

export function demoDeleteShare(jobId: string, token: string): boolean {
  const state = getState();
  const job = state.jobs.get(jobId);
  if (!job) return false;
  if (job.share_delete_token !== token && job.share_token !== token) {
    return false;
  }
  job.share_token = undefined;
  job.share_delete_token = undefined;
  job.share_expires_at = undefined;
  return true;
}

export function demoSaveLead(req: LeadRequest, visitorKey: string): LeadResponse {
  const state = getState();
  const normalized = req.email.trim().toLowerCase();
  const usage = getVisitorUsage(visitorKey, normalized);
  usage.email = normalized;

  state.leads.push({
    email: normalized,
    context: req.context,
    job_id: req.job_id,
    created_at: new Date().toISOString(),
  });

  return {
    ok: true,
    email_registered: true,
    message:
      req.context === 'queue_fallback'
        ? 'Bedankt! Zodra je render klaar is, sturen we deze naar je e-mailadres.'
        : 'Je e-mailadres is geregistreerd. Je kunt nu een tweede preview maken.',
  };
}

function formatJobResponse(
  job: StoredJob,
  usage: VisitorUsage,
  cached: boolean,
): JobStatusResponse {
  const remainingToday = Math.max(0, VISUALIZER_LIMITS.DAILY_RENDERS_PER_VISITOR - usage.day_count);
  const primarySku = job.sku[0];
  const productMatch = primarySku ? getVisualizerProduct(primarySku) : undefined;
  const elapsedS = Math.max(0, Math.round((Date.now() - job.created_at) / 1000));
  const currentStep =
    job.state === 'queued'
      ? 'analysing'
      : job.state === 'failed'
        ? undefined
        : job.state;

  return {
    job_id: job.job_id,
    state: job.state,
    progress: job.progress,
    status_label: JOB_STATUS_LABELS[job.state],
    current_step: currentStep,
    step_meta: {
      surfaces_count: job.scene.surfaces.length,
      room_type: job.scene.room.type,
      key_kelvin: job.scene.lighting.key_kelvin,
      shadow_direction_deg: job.scene.lighting.shadow_direction_deg,
      confidence: 0.94,
      product_name: productMatch?.name,
      elapsed_s: elapsedS,
    },
    scene: job.state === 'queued' ? undefined : job.scene,
    surfaces: job.state === 'queued' ? undefined : job.scene.surfaces,
    selected_surface_id: job.selected_surface_id,
    selected_anchor: job.selected_anchor,
    result_url:
      job.state === 'done'
        ? `/api/visualizer/demo-asset/${job.job_id}?kind=result`
        : undefined,
    error: job.error,
    error_code: job.error_code,
    remaining_today: remainingToday,
    requires_email: usage.day_count >= 1 && !usage.email,
    quality: job.quality,
    cached,
    share_url: job.share_token ? `/visualizer?share=${job.share_token}` : undefined,
    share_delete_token: job.share_delete_token,
    share_expires_at: job.share_expires_at,
    demo_mode: true,
  };
}

export function demoGetPhotoAsset(photoId: string): { buffer: Buffer; mime: string } | null {
  const photo = getState().photos.get(photoId);
  if (!photo) return null;
  return { buffer: photo.buffer, mime: photo.mime };
}

export async function demoRenderResultSvg(jobId: string): Promise<string | null> {
  const state = getState();
  const job = state.jobs.get(jobId);
  if (!job) return null;
  const photo = state.photos.get(job.photo_id);
  if (!photo) return null;

  const primarySku = job.sku[0];
  const variantMatch = primarySku ? getVisualizerVariant(primarySku) : undefined;
  const productMatch = primarySku ? getVisualizerProduct(primarySku) : undefined;
  const imageRelPath = variantMatch?.variant.imageUrl ?? productMatch?.imageUrl ?? null;

  // Productbeelden staan in de media-bucket (zie lib/media.ts), niet meer in
  // public/. We halen het beeld daar op en zetten het als data-URI in de SVG.
  let productDataUri = '';
  const productImageUrl = mediaUrl(imageRelPath);
  if (productImageUrl) {
    try {
      const res = await fetch(productImageUrl, { cache: 'force-cache' });
      if (res.ok) {
        const productBuf = Buffer.from(await res.arrayBuffer());
        const prodMime = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/png';
        productDataUri = `data:${prodMime};base64,${productBuf.toString('base64')}`;
      }
    } catch {
      productDataUri = '';
    }
  }

  const roomDataUri = `data:${photo.mime};base64,${photo.buffer.toString('base64')}`;
  const [ax, ay] = job.selected_anchor ?? [0.5, 0.65];

  const W = 1200;
  const H = 900;
  const cx = Math.round(ax * W);
  const baseY = Math.round(ay * H);
  const objH = productMatch ? Math.min(440, Math.max(150, Math.round(productMatch.height_cm * 6.2))) : 280;
  const objW = Math.round(objH * 0.85);
  const objX = Math.round(cx - objW / 2);
  const objY = Math.round(baseY - objH + 22);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <filter id="vv-shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="12" />
    </filter>
    <filter id="vv-soft" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="8" dy="10" stdDeviation="10" flood-color="#1E1915" flood-opacity="0.26" />
    </filter>
  </defs>
  <image href="${roomDataUri}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" />
  <ellipse cx="${cx}" cy="${baseY + 8}" rx="${Math.round(objW * 0.28)}" ry="${Math.round(objW * 0.075)}" fill="#1A1512" fill-opacity="0.34" filter="url(#vv-shadow)" />
  ${
    productDataUri
      ? `<image href="${productDataUri}" x="${objX}" y="${objY}" width="${objW}" height="${objH}" preserveAspectRatio="xMidYMax meet" filter="url(#vv-soft)" />`
      : ''
  }
</svg>`;
}
