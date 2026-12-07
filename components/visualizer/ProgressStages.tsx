'use client';

import { Icon } from '@/components/Icon';

export type ProgressPhase = 'reading' | 'surfaces' | 'placing' | 'done';

const STEPS: { key: Exclude<ProgressPhase, 'done'>; label: string; detail: string }[] = [
  { key: 'reading', label: 'Ruimte lezen', detail: 'Licht, schaduw en perspectief herkennen' },
  { key: 'surfaces', label: 'Vlakken zoeken', detail: 'Geschikte tafels en dressoirs bepalen' },
  { key: 'placing', label: 'Compositie plaatsen', detail: 'Op ware schaal en met natuurlijk licht' },
];

function stateToPhase(state: string): ProgressPhase {
  switch (state) {
    case 'queued':
    case 'analysing':
      return 'reading';
    case 'awaiting_choice':
    case 'detecting':
      return 'surfaces';
    case 'rendering':
      return 'placing';
    case 'done':
      return 'done';
    default:
      return 'reading';
  }
}

function stepIndex(phase: ProgressPhase): number {
  if (phase === 'reading') return 0;
  if (phase === 'surfaces') return 1;
  if (phase === 'placing') return 2;
  return 3;
}

/**
 * Woordgebaseerde voortgangsindicator ("Ruimte lezen" → "Vlakken zoeken" → "Compositie plaatsen").
 * Gebruikt nooit een kale percentage-spinner.
 */
export function ProgressStages({
  state,
  statusLabel,
}: {
  state: string;
  statusLabel?: string;
}) {
  const phase = stateToPhase(state);
  const activeIdx = stepIndex(phase);
  const currentStep = STEPS[Math.min(activeIdx, STEPS.length - 1)];

  return (
    <div
      className="border border-line bg-surface p-5 sm:p-6"
      role="status"
      aria-live="polite"
      aria-label={statusLabel || currentStep.label}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="label text-accent">Bezig met uw voorbeeld</span>
        <span className="font-display text-[22px] leading-tight text-fg">
          {statusLabel || currentStep.label}
        </span>
      </div>

      <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {STEPS.map((step, idx) => {
          const completed = idx < activeIdx;
          const current = idx === activeIdx;
          return (
            <li
              key={step.key}
              aria-current={current ? 'step' : undefined}
              className={`flex items-start gap-3 border p-3.5 transition-colors ${
                current
                  ? 'border-outline bg-bg'
                  : completed
                    ? 'border-line bg-bg/60'
                    : 'border-line/70 bg-transparent opacity-65'
              }`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border text-[11px] font-medium ${
                  completed
                    ? 'border-[var(--btn-bg)] bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                    : current
                      ? 'border-accent text-accent'
                      : 'border-line text-muted'
                }`}
              >
                {completed ? <Icon name="check" size={14} /> : idx + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-medium leading-snug text-fg">{step.label}</p>
                <p className="mt-0.5 text-[12px] leading-snug text-muted">{step.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
