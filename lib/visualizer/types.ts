export type VisualizerCategory = 'vazen' | 'schalen' | 'boeketten';

export type ReferenceImageStatus = 'ready' | 'partial' | 'pending_shoot';

export interface VisualizerCategoryMeta {
  id: VisualizerCategory;
  label: string;
  description: string;
}

export interface VisualizerVariant {
  sku: string;
  name: string;
  colorHex: string;
  imageUrl: string;
  webshopSlug: string;
  referenceImageStatus: ReferenceImageStatus;
  referenceCount: number;
  priceEur: number;
  height_cm?: number;
  width_cm?: number;
}

export interface VisualizerProduct {
  sku: string;
  name: string;
  category: VisualizerCategory;
  description: string;
  height_cm: number;
  width_cm: number;
  priceEur: number;
  webshopSlug: string;
  imageUrl: string;
  referenceImageStatus: ReferenceImageStatus;
  variants: VisualizerVariant[];
}

export interface SceneCamera {
  height_cm: number;
  pitch_deg: number;
  fov_deg: number;
  horizon_y: number;
}

export interface SceneLighting {
  key_direction: string;
  key_kelvin: number;
  softness: string;
  ambient_ratio: number;
  shadow_direction_deg: number;
  white_balance_cast: string;
}

export interface SceneRoom {
  type: string;
  style: string;
  wall_color_hex: string;
}

export interface SceneSurface {
  id: string;
  label: string;
  material: string;
  /** 4 normalized [x, y] corners (0..1) ordered clockwise */
  polygon: [number, number][];
  height_cm: number;
  free_area_ratio: number;
  score: number;
}

export interface ScenePlacement {
  surface_id: string;
  anchor: [number, number];
  footprint_cm: [number, number];
  max_height_cm: number;
  px_per_cm: number;
  occluders: string[];
  rationale: string;
}

export type SceneBlocker =
  | 'not_a_room'
  | 'low_light'
  | 'person'
  | 'too_blurry'
  | 'no_surface'
  | (string & {});

export interface SceneJson {
  camera: SceneCamera;
  lighting: SceneLighting;
  room: SceneRoom;
  surfaces: SceneSurface[];
  placements: ScenePlacement[];
  blockers: SceneBlocker[];
}

export interface MasksJson {
  placement_mask_url: string;
  placement_box: [number, number, number, number];
  occluder_mask_urls: string[];
  edit_region: [number, number, number, number];
  confidence: number;
}

export type JobState =
  | 'queued'
  | 'analysing'
  | 'awaiting_choice'
  | 'detecting'
  | 'rendering'
  | 'done'
  | 'failed';

export type PipelineStepKey =
  | 'upload'
  | 'analysing'
  | 'geometry'
  | 'awaiting_choice'
  | 'detecting'
  | 'rendering'
  | 'compositing'
  | 'verifying'
  | 'done';

export interface StepMeta {
  surfaces_count?: number;
  room_type?: string;
  key_kelvin?: number;
  shadow_direction_deg?: number;
  confidence?: number;
  product_name?: string;
  elapsed_s?: number;
  detail?: string;
}

export type RenderQuality = '1K' | '2K';

export type LightingPreset = 'auto' | 'warm_evening' | 'soft_daylight' | 'bright_morning';

export type VisualizerErrorCode =
  | 'not_a_room'
  | 'low_light'
  | 'person_detected'
  | 'budget_exhausted'
  | 'daily_limit_reached'
  | 'email_required'
  | 'rate_limited'
  | 'invalid_file'
  | 'file_too_large'
  | 'upstream_error'
  | 'timeout'
  | 'not_found'
  | 'invalid_state';

export interface UploadResponse {
  photo_id: string;
  signed_url: string;
  width: number;
  height: number;
}

export interface CreateJobRequest {
  photo_id: string;
  sku: string[];
  quality: RenderQuality;
  email?: string;
  force_low_light?: boolean;
  auto_place?: boolean;
  surface_id?: string;
  anchor?: [number, number];
  lighting_override?: LightingPreset;
}

export interface JobStatusResponse {
  job_id: string;
  state: JobState;
  progress: number;
  status_label: string;
  current_step?: PipelineStepKey | string;
  step_meta?: StepMeta;
  scene?: SceneJson;
  surfaces?: SceneSurface[];
  selected_surface_id?: string | null;
  selected_anchor?: [number, number] | null;
  result_url?: string;
  error?: string;
  error_code?: VisualizerErrorCode;
  remaining_today?: number;
  requires_email?: boolean;
  quality?: RenderQuality;
  cached?: boolean;
  share_url?: string;
  share_delete_token?: string;
  share_expires_at?: string;
  demo_mode?: boolean;
}

export interface PlaceRequest {
  surface_id: string;
  anchor: [number, number];
}

export interface PlaceResponse {
  job_id: string;
  state: JobState;
  progress: number;
  status_label: string;
}

export interface ShareResponse {
  job_id: string;
  share_url: string;
  share_token: string;
  delete_token: string;
  expires_at: string;
}

export interface LeadRequest {
  email: string;
  context: 'second_render' | 'queue_fallback' | 'general';
  job_id?: string;
  photo_id?: string;
  sku?: string[];
}

export interface LeadResponse {
  ok: boolean;
  email_registered: boolean;
  message: string;
}

export interface VisualizerStatusResponse {
  enabled: boolean;
  monthly_count: number;
  monthly_limit: number;
  remaining_today?: number;
  requires_email_next?: boolean;
  demo_mode?: boolean;
}

export const JOB_STATUS_LABELS: Record<JobState, string> = {
  queued: 'Ruimte lezen',
  analysing: 'Ruimte lezen',
  awaiting_choice: 'Kies een plek',
  detecting: 'Vlakken zoeken',
  rendering: 'Compositie plaatsen',
  done: 'Klaar',
  failed: 'Niet gelukt',
};

export const VISUALIZER_LIMITS = {
  MAX_UPLOAD_BYTES: 12 * 1024 * 1024,
  MONTHLY_CAP: 160,
  DAILY_RENDERS_PER_VISITOR: 2,
  HOURLY_ANON_LIMIT: 5,
  HOURLY_EMAIL_LIMIT: 30,
  POLL_INTERVAL_MS: 1500,
  RETENTION_HOURS: 24,
  SHARE_RETENTION_DAYS: 30,
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp'] as const,
} as const;
