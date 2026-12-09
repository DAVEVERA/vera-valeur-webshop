'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  VISUALIZER_PRODUCTS,
  findVisualizerProductByWebshopSlug,
} from '@/lib/visualizer/catalog';
import {
  VISUALIZER_LIMITS,
  type JobStatusResponse,
  type RenderQuality,
  type SceneSurface,
  type UploadResponse,
  type VisualizerCategory,
  type VisualizerProduct,
  type VisualizerStatusResponse,
  type VisualizerVariant,
} from '@/lib/visualizer/types';
import {
  EmailGatePanel,
  LowLightPanel,
  NotARoomPanel,
  PersonReassuranceNotice,
  QueueFallbackPanel,
} from './FailureAndGatePanels';
import { PhotoUploadZone, type UploadStatus } from './PhotoUploadZone';
import { ProductCatalogPicker } from './ProductCatalogPicker';
import { ProgressStages } from './ProgressStages';
import { ResultViewer } from './ResultViewer';
import { SurfaceSelectorOverlay } from './SurfaceSelectorOverlay';

async function computeIdempotencyKey(parts: string[]): Promise<string> {
  const input = parts.join('|');
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const bytes = Array.from(new Uint8Array(hashBuffer));
      return bytes.map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
    }
  } catch {
    /* fallback hieronder */
  }
  // Deterministische FNV-1a fallback
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `vv-${(hash >>> 0).toString(16)}-${input.length}`;
}

export function VisualizerStudio({
  initialProductSlug,
}: {
  initialProductSlug?: string;
}) {
  // 1. Maandlimiet-status (verborgen wanneer enabled === false, geen wachtlijst)
  const [statusLoading, setStatusLoading] = useState(true);
  const [status, setStatus] = useState<VisualizerStatusResponse | null>(null);

  // 2. Parallelle cataloguskeuze
  const initialProduct = useMemo(() => {
    if (initialProductSlug) {
      const found = findVisualizerProductByWebshopSlug(initialProductSlug);
      if (found) return found;
    }
    return VISUALIZER_PRODUCTS[0];
  }, [initialProductSlug]);

  const [activeCategory, setActiveCategory] = useState<VisualizerCategory>(
    initialProduct.category,
  );
  const [selectedProduct, setSelectedProduct] = useState<VisualizerProduct>(initialProduct);
  const [selectedVariant, setSelectedVariant] = useState<VisualizerVariant>(
    initialProduct.variants[0],
  );

  // 3. Parallelle foto-upload
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedPhoto, setUploadedPhoto] = useState<UploadResponse | null>(null);

  // 4. Job & polling state
  const [job, setJob] = useState<JobStatusResponse | null>(null);
  const [submittingJob, setSubmittingJob] = useState(false);
  const [submittingPlacement, setSubmittingPlacement] = useState(false);
  const [quality, setQuality] = useState<RenderQuality>('1K');
  const [lastPlacementKey, setLastPlacementKey] = useState<string>('auto');

  // 5. Failure modes & e-mail gate
  const [emailGateOpen, setEmailGateOpen] = useState(false);
  const [emailGateError, setEmailGateError] = useState<string | null>(null);
  const [emailGateSubmitting, setEmailGateSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string>('');
  const [queueError, setQueueError] = useState<string | null>(null);
  const [dailyLimitReached, setDailyLimitReached] = useState(false);

  // Lokale cache op Idempotency-Key zodat wisselen tussen producten direct en kosteloos hergebruikt wordt
  const renderCacheRef = useRef<Map<string, JobStatusResponse>>(new Map());
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollAbortRef = useRef<AbortController | null>(null);
  const stageAnchorRef = useRef<HTMLDivElement | null>(null);
  const surfaceAnchorRef = useRef<HTMLDivElement | null>(null);
  const resultAnchorRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledStateRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/visualizer/status', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<VisualizerStatusResponse>) : null))
      .then((data) => {
        if (!active) return;
        setStatus(data);
        setStatusLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setStatus({ enabled: false, monthly_count: 160, monthly_limit: 160 });
        setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Ruim object URL en polling op bij unmount
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      pollAbortRef.current?.abort();
    };
  }, [previewUrl]);

  // Scroll actief onderdeel soepel in beeld bij fase-overgangen (vooral op mobiel)
  useEffect(() => {
    const stateKey = job?.state ?? null;
    if (!stateKey || stateKey === lastScrolledStateRef.current) return;
    lastScrolledStateRef.current = stateKey;

    if (stateKey === 'awaiting_choice') {
      surfaceAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (stateKey === 'done') {
      resultAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (stateKey === 'queued' || stateKey === 'analysing' || stateKey === 'rendering') {
      stageAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [job?.state]);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollAbortRef.current?.abort();
    pollAbortRef.current = null;
  }, []);

  const pollJob = useCallback(
    (jobId: string, cacheKey: string) => {
      stopPolling();
      let consecutiveErrors = 0;

      const tick = async () => {
        const controller = new AbortController();
        pollAbortRef.current = controller;

        try {
          const res = await fetch(`/api/visualizer/jobs/${encodeURIComponent(jobId)}`, {
            cache: 'no-store',
            signal: controller.signal,
          });

          if (res.status >= 500) {
            throw new Error('server_error');
          }
          if (!res.ok) {
            const errBody = (await res.json().catch(() => ({}))) as Partial<JobStatusResponse>;
            setJob((prev) => ({
              job_id: jobId,
              state: 'failed',
              progress: prev?.progress ?? 0,
              status_label: 'Niet gelukt',
              error: errBody.error || 'Er ging iets mis bij het ophalen van uw voorbeeld.',
              error_code: errBody.error_code,
            }));
            return;
          }

          const data = (await res.json()) as JobStatusResponse;
          consecutiveErrors = 0;
          setJob(data);

          if (data.state === 'done') {
            renderCacheRef.current.set(cacheKey, data);
            return;
          }

          if (data.state === 'failed' || data.state === 'awaiting_choice') {
            return;
          }

          pollTimerRef.current = setTimeout(tick, VISUALIZER_LIMITS.POLL_INTERVAL_MS);
        } catch (err) {
          if (controller.signal.aborted) return;
          consecutiveErrors += 1;
          if (consecutiveErrors >= 2) {
            setQueueError(
              'De verbinding duurt langer dan verwacht. Laat uw e-mailadres achter, dan sturen wij het voorbeeld zodra het gereed is.',
            );
            return;
          }
          pollTimerRef.current = setTimeout(tick, VISUALIZER_LIMITS.POLL_INTERVAL_MS);
        }
      };

      pollTimerRef.current = setTimeout(tick, VISUALIZER_LIMITS.POLL_INTERVAL_MS);
    },
    [stopPolling],
  );

  // Upload start DIRECT op de achtergrond
  const handleSelectFile = useCallback(
    async (file: File) => {
      stopPolling();
      setJob(null);
      setQueueError(null);
      setDailyLimitReached(false);
      setEmailGateOpen(false);
      setUploadError(null);
      setUploadedPhoto(null);

      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      const objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
      setUploadStatus('uploading');

      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/visualizer/upload', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Het uploaden van de foto is niet gelukt.');
        }

        const data = (await res.json()) as UploadResponse;
        setUploadedPhoto(data);
        setUploadStatus('ready');
      } catch (err) {
        setUploadStatus('error');
        setUploadError(
          err instanceof Error
            ? err.message
            : 'Het uploaden van de foto is niet gelukt. Probeer het opnieuw.',
        );
      }
    },
    [previewUrl, stopPolling],
  );

  const handleClearPhoto = useCallback(() => {
    stopPolling();
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setUploadedPhoto(null);
    setUploadStatus('idle');
    setUploadError(null);
    setJob(null);
    setQueueError(null);
    setEmailGateOpen(false);
  }, [previewUrl, stopPolling]);

  const startRenderJob = useCallback(
    async (opts?: {
      variant?: VisualizerVariant;
      qualityOverride?: RenderQuality;
      emailOverride?: string;
      forceLowLight?: boolean;
      placementKey?: string;
    }) => {
      if (!uploadedPhoto) return;

      const targetVariant = opts?.variant ?? selectedVariant;
      const targetQuality = opts?.qualityOverride ?? quality;
      const targetEmail = opts?.emailOverride ?? registeredEmail;
      const placementKey = opts?.placementKey ?? lastPlacementKey;

      const idemKey = await computeIdempotencyKey([
        uploadedPhoto.photo_id,
        targetVariant.sku,
        placementKey,
        targetQuality,
      ]);

      // Hergebruik lokale cache bij heen-en-weer schakelen tussen producten
      const cached = renderCacheRef.current.get(idemKey);
      if (cached && cached.state === 'done' && !opts?.forceLowLight) {
        stopPolling();
        setQueueError(null);
        setEmailGateOpen(false);
        setJob(cached);
        setQuality(targetQuality);
        return;
      }

      // E-mail gate voor 2e render van de dag
      if (status?.requires_email_next && !targetEmail) {
        setEmailGateOpen(true);
        return;
      }

      stopPolling();
      setSubmittingJob(true);
      setQueueError(null);
      setDailyLimitReached(false);
      setEmailGateOpen(false);
      setQuality(targetQuality);

      try {
        const res = await fetch('/api/visualizer/jobs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idemKey,
          },
          body: JSON.stringify({
            photo_id: uploadedPhoto.photo_id,
            sku: [targetVariant.sku],
            quality: targetQuality,
            email: targetEmail || undefined,
            force_low_light: opts?.forceLowLight || undefined,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as Partial<JobStatusResponse>;

        if (res.status === 402 || data.requires_email || data.error_code === 'email_required') {
          setEmailGateOpen(true);
          return;
        }

        if (data.error_code === 'daily_limit_reached' || res.status === 429) {
          setDailyLimitReached(true);
          return;
        }

        if (res.status >= 500 || data.error_code === 'upstream_error' || data.error_code === 'timeout') {
          setQueueError(
            data.error ||
              'Het is even druk in ons digitale atelier. Laat uw e-mailadres achter, dan sturen wij het resultaat zodra het gereed is.',
          );
          return;
        }

        if (!res.ok || !data.job_id) {
          setJob({
            job_id: data.job_id || 'error',
            state: 'failed',
            progress: 0,
            status_label: 'Niet gelukt',
            error: data.error || 'Het starten van het voorbeeld is niet gelukt.',
            error_code: data.error_code,
          });
          return;
        }

        const initialJob: JobStatusResponse = {
          job_id: data.job_id,
          state: data.state ?? 'queued',
          progress: data.progress ?? 10,
          status_label: data.status_label ?? 'Ruimte & licht lezen',
          current_step: data.current_step ?? (data.state === 'done' ? 'done' : 'analysing'),
          step_meta: data.step_meta,
          scene: data.scene,
          surfaces: data.surfaces,
          result_url: data.result_url,
          error: data.error,
          error_code: data.error_code,
          remaining_today: data.remaining_today,
          quality: targetQuality,
          cached: data.cached,
        };

        setJob(initialJob);

        if (initialJob.state === 'done') {
          renderCacheRef.current.set(idemKey, initialJob);
        } else if (initialJob.state !== 'failed' && initialJob.state !== 'awaiting_choice') {
          pollJob(initialJob.job_id, idemKey);
        }
      } catch {
        setQueueError(
          'De server reageert even niet. Laat uw e-mailadres achter, dan sturen wij uw voorbeeld zodra het gereed is.',
        );
      } finally {
        setSubmittingJob(false);
      }
    },
    [
      uploadedPhoto,
      selectedVariant,
      quality,
      registeredEmail,
      lastPlacementKey,
      status?.requires_email_next,
      stopPolling,
      pollJob,
    ],
  );

  const handleSelectPlacement = useCallback(
    async (surfaceId: string, anchor: [number, number]) => {
      if (!job?.job_id || !uploadedPhoto) return;
      setSubmittingPlacement(true);
      setQueueError(null);

      const placementKey = `${surfaceId}:${anchor[0].toFixed(2)},${anchor[1].toFixed(2)}`;
      setLastPlacementKey(placementKey);

      const idemKey = await computeIdempotencyKey([
        uploadedPhoto.photo_id,
        selectedVariant.sku,
        placementKey,
        quality,
      ]);

      try {
        const res = await fetch(
          `/api/visualizer/jobs/${encodeURIComponent(job.job_id)}/place`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': idemKey,
            },
            body: JSON.stringify({ surface_id: surfaceId, anchor }),
          },
        );

        if (res.status >= 500) {
          setQueueError(
            'Het plaatsen duurt langer dan verwacht. Laat uw e-mailadres achter, dan sturen wij uw voorbeeld zodra het gereed is.',
          );
          return;
        }

        const data = (await res.json().catch(() => ({}))) as Partial<JobStatusResponse>;
        if (!res.ok) {
          setJob((prev) =>
            prev
              ? {
                  ...prev,
                  state: 'failed',
                  error: data.error || 'Het plaatsen op dit vlak is niet gelukt.',
                  error_code: data.error_code,
                }
              : null,
          );
          return;
        }

        setJob((prev) =>
          prev
            ? {
                ...prev,
                state: data.state ?? 'rendering',
                progress: data.progress ?? 50,
                status_label: data.status_label ?? 'Diepte & voorgrond maskeren',
                current_step: data.current_step ?? 'detecting',
                step_meta: data.step_meta ?? prev.step_meta,
              }
            : null,
        );
        pollJob(job.job_id, idemKey);
      } catch {
        setQueueError(
          'De verbinding viel weg tijdens het plaatsen. Laat uw e-mailadres achter voor nazending.',
        );
      } finally {
        setSubmittingPlacement(false);
      }
    },
    [job?.job_id, uploadedPhoto, selectedVariant.sku, quality, pollJob],
  );

  const handleEmailGateSubmit = async (email: string) => {
    setEmailGateSubmitting(true);
    setEmailGateError(null);
    try {
      const res = await fetch('/api/visualizer/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          context: 'second_render',
          photo_id: uploadedPhoto?.photo_id,
          sku: [selectedVariant.sku],
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'E-mailadres kon niet worden geregistreerd.');
      }
      setRegisteredEmail(email);
      setEmailGateOpen(false);
      setStatus((prev) => (prev ? { ...prev, requires_email_next: false } : prev));
      await startRenderJob({ emailOverride: email });
    } catch (err) {
      setEmailGateError(
        err instanceof Error ? err.message : 'Opslaan mislukt. Probeer het opnieuw.',
      );
    } finally {
      setEmailGateSubmitting(false);
    }
  };

  // Verberg widget volledig als maandlimiet (160 renders) is bereikt — geen wachtlijst
  if (statusLoading) {
    return (
      <div className="wrap py-12">
        <div className="h-[420px] animate-pulse border border-line bg-surface" />
      </div>
    );
  }

  if (!status?.enabled) {
    return null;
  }

  const blockers = job?.scene?.blockers ?? [];
  const hasPersonBlocker =
    blockers.includes('person') || job?.error_code === 'person_detected';
  const isNotARoom =
    job?.error_code === 'not_a_room' ||
    (job?.state === 'failed' && blockers.includes('not_a_room'));
  const isLowLight =
    job?.error_code === 'low_light' ||
    (job?.state === 'failed' && blockers.includes('low_light'));
  const isProcessing =
    submittingJob ||
    (job != null &&
      ['queued', 'analysing', 'detecting', 'rendering'].includes(job.state));
  const showJourney = Boolean(previewUrl || job || uploadStatus === 'uploading');
  const roomImageSrc = uploadedPhoto?.signed_url || previewUrl || '';

  return (
    <div className="wrap pb-24 pt-6 md:pb-28">
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-14">
        {/* Linkerkolom: Upload, voortgang, oppervlaktekeuze of resultaat */}
        <div className="flex flex-col gap-6">
          <PhotoUploadZone
            previewUrl={previewUrl}
            uploadStatus={uploadStatus}
            uploadError={uploadError}
            onSelectFile={handleSelectFile}
            onClear={handleClearPhoto}
          />

          {/* Subtiele geruststelling bij persoon in beeld (pixel lock) */}
          {hasPersonBlocker && <PersonReassuranceNotice />}

          {/* E-mail gate voor 2e render van de dag */}
          {emailGateOpen && (
            <EmailGatePanel
              initialEmail={registeredEmail}
              submitting={emailGateSubmitting}
              error={emailGateError}
              onSubmitEmail={handleEmailGateSubmit}
              onCancel={() => setEmailGateOpen(false)}
            />
          )}

          {/* Daglimiet bereikt */}
          {dailyLimitReached && (
            <div role="status" className="border border-frame bg-surface p-6">
              <span className="label text-accent">Daglimiet bereikt</span>
              <h3 className="h5 mt-2 text-fg">U heeft vandaag 2 voorbeelden gemaakt</h3>
              <p className="body-sm mt-2 text-fg2">
                Morgen kunt u weer nieuwe composities in uw interieur bekijken. Wilt u persoonlijk
                advies voor uw ruimte? Ons atelier helpt u graag verder.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/atelier" className="btn btn-primary btn-md">
                  Atelier op afspraak
                </Link>
                <Link href="/collectie" className="btn btn-secondary btn-md">
                  Bekijk collectie
                </Link>
              </div>
            </div>
          )}

          {/* 5xx / timeout wachtrij-fallback */}
          {queueError && (
            <QueueFallbackPanel
              jobId={job?.job_id}
              message={queueError}
              onRetry={() => startRenderJob()}
            />
          )}

          {/* Failure mode: not_a_room */}
          {isNotARoom && <NotARoomPanel onPickNewPhoto={handleClearPhoto} />}

          {/* Failure mode: low_light */}
          {isLowLight && (
            <LowLightPanel
              onProceedAnyway={() => startRenderJob({ forceLowLight: true })}
              onPickNewPhoto={handleClearPhoto}
            />
          )}

          {/* Generieke foutmelding (niet een van bovenstaande) */}
          {job?.state === 'failed' && !isNotARoom && !isLowLight && !queueError && (
            <QueueFallbackPanel
              jobId={job.job_id}
              message={job.error}
              onRetry={() => startRenderJob()}
            />
          )}

          {/* Flagship A-tot-Z live voortgang gedurende de hele flow */}
          {showJourney && job?.state !== 'failed' && !isNotARoom && !isLowLight && (
            <div ref={stageAnchorRef}>
              <ProgressStages
                uploadStatus={uploadStatus}
                state={submittingJob && !job ? 'queued' : job?.state}
                currentStep={submittingJob && !job ? 'analysing' : job?.current_step}
                statusLabel={job?.status_label}
                progress={job?.progress}
                stepMeta={job?.step_meta}
                surfacesCount={job?.surfaces?.length ?? job?.scene?.surfaces?.length}
                keyKelvin={job?.scene?.lighting?.key_kelvin}
                roomType={job?.scene?.room?.type}
                productName={`${selectedProduct.name} · ${selectedVariant.name}`}
              />
            </div>
          )}

          {/* Interactieve oppervlakte-selectie wanneer state === "awaiting_choice" */}
          {job?.state === 'awaiting_choice' && roomImageSrc && (
            <div ref={surfaceAnchorRef}>
              <SurfaceSelectorOverlay
                imageUrl={roomImageSrc}
                surfaces={job.surfaces ?? job.scene?.surfaces ?? []}
                submitting={submittingPlacement}
                onSelectSurface={(surface: SceneSurface, anchor: [number, number]) =>
                  handleSelectPlacement(surface.id, anchor)
                }
                onSelectManualAnchor={(anchor: [number, number]) =>
                  handleSelectPlacement('manual', anchor)
                }
              />
            </div>
          )}

          {/* Resultaatweergave */}
          {job?.state === 'done' && job.result_url && roomImageSrc && (
            <div ref={resultAnchorRef}>
              <ResultViewer
                jobId={job.job_id}
                beforeUrl={roomImageSrc}
                afterUrl={job.result_url}
                product={selectedProduct}
                variant={selectedVariant}
                quality={job.quality ?? quality}
                upgradingTo2K={submittingJob && quality === '2K'}
                onUpgrade2K={() => startRenderJob({ qualityOverride: '2K' })}
                onTryAnotherPlacement={() => {
                  setJob((prev) =>
                    prev
                      ? {
                          ...prev,
                          state: 'awaiting_choice',
                          current_step: 'awaiting_choice',
                          surfaces: prev.surfaces ?? prev.scene?.surfaces ?? [],
                        }
                      : null,
                  );
                }}
              />
            </div>
          )}

          {/* Voorbeeld van geüploade foto + Start-CTA zolang nog geen job draait */}
          {previewUrl && !job && !isProcessing && !emailGateOpen && !queueError && !dailyLimitReached && (
            <div className="flex flex-col gap-4">
              <div className="frame bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Voorbeeld van uw geüploade interieurfoto"
                  className="block max-h-[520px] w-full object-contain bg-bg"
                />
              </div>

              <div className="flex flex-col gap-3 border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <span className="label text-accent">Gekozen stuk</span>
                  <p className="product-name mt-0.5 text-fg">
                    {selectedProduct.name} ·{' '}
                    <span className="font-sans text-[15px] text-fg2">{selectedVariant.name}</span>
                  </p>
                  <p className="caption">
                    Werkelijke hoogte: {selectedVariant.height_cm ?? selectedProduct.height_cm} cm
                  </p>
                </div>

                <button
                  type="button"
                  disabled={uploadStatus !== 'ready' || submittingJob}
                  onClick={() => startRenderJob({ qualityOverride: '1K' })}
                  className="btn btn-primary btn-md w-full shrink-0 sm:w-auto"
                >
                  {(uploadStatus === 'uploading' || submittingJob) && (
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="animate-spin"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
                      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>
                  )}
                  <span>
                    {uploadStatus === 'uploading'
                      ? 'Foto voorbereiden…'
                      : submittingJob
                        ? 'Visualisatie starten…'
                        : 'Visualiseer in uw interieur'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Rechterkolom: Altijd direct bladerbaar (parallel aan upload!) */}
        <div className="lg:sticky lg:top-24">
          <ProductCatalogPicker
            activeCategory={activeCategory}
            selectedProduct={selectedProduct}
            selectedVariant={selectedVariant}
            onSelectCategory={(cat) => setActiveCategory(cat)}
            onSelectVariant={(product, variant) => {
              setSelectedProduct(product);
              setSelectedVariant(variant);
              // Als er al een foto klaarstaat én we al een render zagen, direct opnieuw renderen (hergebruikt Idempotency-Key cache)
              if (uploadedPhoto && job?.state === 'done') {
                void startRenderJob({ variant, qualityOverride: '1K' });
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
