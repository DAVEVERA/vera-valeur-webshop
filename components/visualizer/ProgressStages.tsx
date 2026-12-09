'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';

export type StepMetaLike = {
  surfaces_count?: number;
  room_type?: string;
  key_kelvin?: number;
  shadow_direction_deg?: number;
  confidence?: number;
  product_name?: string;
  elapsed_s?: number;
};

export type JourneyStepKey =
  | 'upload'
  | 'analysing'
  | 'awaiting_choice'
  | 'detecting'
  | 'rendering'
  | 'compositing'
  | 'done';

interface StepDef {
  key: JourneyStepKey;
  title: string;
  detail: string;
  activeNote: string;
}

const JOURNEY_STEPS: StepDef[] = [
  {
    key: 'upload',
    title: 'Foto voorbereiden',
    detail: 'Optimaliseren en EXIF-locatiegegevens wissen',
    activeNote: 'Uw interieurfoto wordt veilig geüpload en direct ontdaan van locatiegegevens.',
  },
  {
    key: 'analysing',
    title: 'Ruimte & licht lezen',
    detail: 'Perspectief, kleurtemperatuur en schaduwrichting bepalen',
    activeNote: 'We analyseren lichtinval, kleurtemperatuur en de schaal van uw meubels.',
  },
  {
    key: 'awaiting_choice',
    title: 'Plaatsingsvlak kiezen',
    detail: 'Selecteer waar uw compositie mag staan',
    activeNote: 'Kies hieronder een gemarkeerd vlak of tik zelf een plek aan op uw foto.',
  },
  {
    key: 'detecting',
    title: 'Diepte & voorgrond maskeren',
    detail: 'Tafelvlak en objecten ervoor pixel-nauwkeurig scheiden',
    activeNote: 'We bepalen exact het oppervlak en eventuele objecten op de voorgrond.',
  },
  {
    key: 'rendering',
    title: 'Fotorealistisch renderen',
    detail: 'Compositie op ware schaal met natuurlijk kamerlicht',
    activeNote: 'Uw gekozen compositie wordt op ware grootte en met bijpassende schaduwen gerenderd.',
  },
  {
    key: 'compositing',
    title: 'Pixel lock & lichtverfijning',
    detail: 'Originele kamer terugzetten, schaduw en filmkorrel matchen',
    activeNote: 'Alle pixels buiten het plaatsingsvlak blijven origineel; schaduw en korrel worden verfijnd.',
  },
  {
    key: 'done',
    title: 'Klaar in uw interieur',
    detail: 'Uw voorbeeld is gereed om te vergelijken',
    activeNote: 'Uw fotorealistische voorbeeld staat klaar. Gebruik de schaal- en vergelijkfunctie.',
  },
];

function resolveActiveStepKey(
  uploadStatus: 'idle' | 'uploading' | 'ready' | 'error',
  jobState?: string | null,
  currentStep?: string | null,
): JourneyStepKey {
  if (!jobState) {
    if (uploadStatus === 'uploading') return 'upload';
    return 'upload';
  }

  const raw = (currentStep || jobState).toLowerCase();
  if (raw === 'upload') return 'upload';
  if (raw === 'queued' || raw === 'analysing' || raw === 'geometry') return 'analysing';
  if (raw === 'awaiting_choice') return 'awaiting_choice';
  if (raw === 'detecting') return 'detecting';
  if (raw === 'rendering') return 'rendering';
  if (raw === 'compositing' || raw === 'verifying') return 'compositing';
  if (raw === 'done') return 'done';
  return 'analysing';
}

function formatKelvin(kelvin?: number): string | null {
  if (!kelvin || !Number.isFinite(kelvin)) return null;
  const rounded = Math.round(kelvin / 100) * 100;
  if (rounded <= 3300) return `${rounded}K warm licht`;
  if (rounded <= 4600) return `${rounded}K neutraal licht`;
  return `${rounded}K daglicht`;
}

function SpinnerRing({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="animate-spin"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="2.2"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Flagship A-tot-Z live pipeline-voortgangscomponent.
 * Toont helder: (1) wat er is gebeurd, (2) wat de tool nu doet met live loader + timer,
 * en (3) wat de volgende stap is. Klapt compact in zodra het resultaat klaar is.
 */
export function ProgressStages({
  uploadStatus,
  state,
  currentStep,
  statusLabel,
  progress,
  stepMeta,
  surfacesCount,
  keyKelvin,
  roomType,
  productName,
}: {
  uploadStatus: 'idle' | 'uploading' | 'ready' | 'error';
  state?: string | null;
  currentStep?: string | null;
  statusLabel?: string | null;
  progress?: number;
  stepMeta?: StepMetaLike | null;
  surfacesCount?: number;
  keyKelvin?: number;
  roomType?: string;
  productName?: string;
}) {
  const activeKey = resolveActiveStepKey(uploadStatus, state, currentStep);
  const activeIdx = JOURNEY_STEPS.findIndex((s) => s.key === activeKey);
  const isDone = activeKey === 'done';
  const isWaitingForUser = activeKey === 'awaiting_choice' || (!state && uploadStatus === 'ready');
  const isActivelyWorking =
    uploadStatus === 'uploading' ||
    (Boolean(state) && !isDone && activeKey !== 'awaiting_choice' && state !== 'failed');

  const [expandedWhenDone, setExpandedWhenDone] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Live secondenteller zolang er actief gewerkt wordt
  useEffect(() => {
    if (!isActivelyWorking) return;
    const interval = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isActivelyWorking]);

  // Reset teller bij een nieuwe foto of nieuwe start
  useEffect(() => {
    if (uploadStatus === 'uploading' && !state) {
      setElapsedSec(0);
      setExpandedWhenDone(false);
    }
  }, [uploadStatus, state]);

  const effectiveSurfaces = stepMeta?.surfaces_count ?? surfacesCount;
  const effectiveKelvin = stepMeta?.key_kelvin ?? keyKelvin;
  const effectiveRoom = stepMeta?.room_type ?? roomType;
  const effectiveConfidence = stepMeta?.confidence;
  const effectiveProduct = stepMeta?.product_name ?? productName;
  const effectiveElapsed =
    typeof stepMeta?.elapsed_s === 'number' && stepMeta.elapsed_s > 0
      ? Math.round(stepMeta.elapsed_s)
      : elapsedSec;

  const getStepChips = (key: JourneyStepKey, completed: boolean, current: boolean): string[] => {
    const chips: string[] = [];
    if (key === 'upload' && completed) {
      chips.push('EXIF gewist');
    }
    if (key === 'analysing' && (completed || current)) {
      if (effectiveRoom) chips.push(effectiveRoom);
      const kLabel = formatKelvin(effectiveKelvin);
      if (kLabel) chips.push(kLabel);
      if (typeof effectiveSurfaces === 'number' && effectiveSurfaces > 0) {
        chips.push(
          `${effectiveSurfaces} ${effectiveSurfaces === 1 ? 'vlak' : 'vlakken'} gevonden`,
        );
      }
    }
    if (key === 'detecting' && completed && typeof effectiveConfidence === 'number') {
      const pct = effectiveConfidence <= 1 ? Math.round(effectiveConfidence * 100) : Math.round(effectiveConfidence);
      if (pct > 0) chips.push(`${pct}% masker-zekerheid`);
    }
    if (key === 'rendering' && (completed || current) && effectiveProduct) {
      chips.push(effectiveProduct);
    }
    if (key === 'done' && isDone && effectiveElapsed > 0) {
      chips.push(`Gereed in ${effectiveElapsed}s`);
    }
    return chips;
  };

  // Compacte samenvatting zodra alle stappen zijn voltooid (zodat het resultaat direct schittert)
  if (isDone && !expandedWhenDone) {
    return (
      <div className="border border-line bg-surface px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-[var(--btn-bg)] text-[var(--btn-fg)]">
              <Icon name="check" size={15} />
            </span>
            <div>
              <p className="text-[14px] font-medium text-fg">
                Alle 7 stappen voltooid · Uw voorbeeld is gereed
              </p>
              <div className="mt-0.5 flex flex-wrap gap-2 text-[12px] text-muted">
                {effectiveElapsed > 0 && <span>Doorlooptijd: {effectiveElapsed}s</span>}
                {formatKelvin(effectiveKelvin) && <span>· {formatKelvin(effectiveKelvin)}</span>}
                <span>· Pixel lock toegepast</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExpandedWhenDone(true)}
            className="text-link text-muted"
          >
            Bekijk processtappen
          </button>
        </div>
      </div>
    );
  }

  const activeStep = JOURNEY_STEPS[Math.max(0, activeIdx)];
  const barPercent =
    isDone
      ? 100
      : typeof progress === 'number' && progress > 0
        ? Math.min(96, Math.max(8, progress))
        : Math.round(((activeIdx + 0.5) / JOURNEY_STEPS.length) * 100);

  return (
    <section
      className="border border-line bg-surface p-5 sm:p-6"
      role="status"
      aria-live="polite"
      aria-label={statusLabel || activeStep.title}
    >
      {/* Header met live status & timer */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="label text-accent">
              {isDone
                ? 'Voltooid · Stap 7 van 7'
                : `Proces · Stap ${Math.max(1, activeIdx + 1)} van ${JOURNEY_STEPS.length}`}
            </span>
            {isActivelyWorking && (
              <span className="inline-flex items-center gap-1.5 border border-accent/40 bg-bg px-2 py-0.5 text-[11px] font-medium uppercase tracking-[.12em] text-accent">
                <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                Nu bezig
              </span>
            )}
            {activeKey === 'awaiting_choice' && (
              <span className="inline-flex items-center gap-1.5 border border-outline bg-bg px-2 py-0.5 text-[11px] font-medium uppercase tracking-[.12em] text-fg">
                Uw keuze
              </span>
            )}
          </div>
          <h3 className="font-display text-[24px] leading-tight text-fg">
            {statusLabel || activeStep.title}
          </h3>
        </div>

        <div className="flex items-center gap-3">
          {isActivelyWorking && (
            <span className="price border border-line bg-bg px-3 py-1.5 text-[12px] text-fg2">
              {elapsedSec}s bezig…
            </span>
          )}
          {isDone && (
            <button
              type="button"
              onClick={() => setExpandedWhenDone(false)}
              className="text-link text-muted"
            >
              Inklappen
            </button>
          )}
        </div>
      </div>

      {/* Vloeiende voortgangsbalk met subtiele shimmer tijdens verwerking */}
      <div className="relative mt-4 h-[3px] w-full overflow-hidden bg-line">
        <div
          className="h-full bg-[var(--btn-bg)] transition-all duration-700 ease-out"
          style={{ width: `${barPercent}%` }}
        />
        {isActivelyWorking && (
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[var(--frame)] to-transparent animate-pulse"
            style={{ left: `${Math.max(0, barPercent - 20)}%` }}
          />
        )}
      </div>

      {/* Volledige A-tot-Z tijdlijn */}
      <ol className="mt-5 flex flex-col gap-2">
        {JOURNEY_STEPS.map((step, idx) => {
          const isReadyBeforeJob = !state && uploadStatus === 'ready';
          const completed =
            isDone ||
            idx < activeIdx ||
            (isReadyBeforeJob && step.key === 'upload');
          const current =
            !isDone &&
            !isReadyBeforeJob &&
            idx === activeIdx;
          const isNext =
            !isDone &&
            ((isReadyBeforeJob && idx === 1) || (!isReadyBeforeJob && idx === activeIdx + 1));

          const chips = getStepChips(step.key, completed, current);

          return (
            <li
              key={step.key}
              aria-current={current ? 'step' : undefined}
              className={`border px-3.5 py-3 transition-colors ${
                current
                  ? 'border-outline bg-bg shadow-[0_8px_24px_-18px_rgba(43,29,36,0.35)]'
                  : completed
                    ? 'border-line/80 bg-bg/50'
                    : isNext
                      ? 'border-line bg-transparent'
                      : 'border-line/50 bg-transparent opacity-65'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Status-icoon */}
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border text-[11px] font-medium ${
                    completed
                      ? 'border-[var(--btn-bg)] bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                      : current
                        ? 'border-outline bg-surface text-fg'
                        : 'border-line bg-surface/60 text-muted'
                  }`}
                >
                  {completed ? (
                    <Icon name="check" size={14} />
                  ) : current && !isWaitingForUser ? (
                    <SpinnerRing size={15} />
                  ) : (
                    idx + 1
                  )}
                </span>

                {/* Tekst + statusbadge + live metadata chips */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p
                      className={`text-[14px] leading-snug ${
                        current || completed ? 'font-medium text-fg' : 'text-fg2'
                      }`}
                    >
                      {step.title}
                    </p>

                    <span
                      className={`text-[10px] font-medium uppercase tracking-[.14em] ${
                        current
                          ? 'text-accent'
                          : completed
                            ? 'text-muted'
                            : isNext
                              ? 'text-fg2'
                              : 'text-faint'
                      }`}
                    >
                      {completed
                        ? 'Afgerond'
                        : current
                          ? step.key === 'awaiting_choice'
                            ? 'Uw keuze'
                            : 'Nu bezig'
                          : isNext
                            ? 'Volgende stap'
                            : 'Hierna'}
                    </span>
                  </div>

                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                    {current ? step.activeNote : step.detail}
                  </p>

                  {chips.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {chips.map((chip) => (
                        <span
                          key={chip}
                          className="inline-flex items-center border border-line bg-surface px-2 py-0.5 text-[11px] text-fg2"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
