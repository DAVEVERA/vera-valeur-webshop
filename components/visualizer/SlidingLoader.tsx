'use client';

import Image from 'next/image';
import { mediaUrlOrEmpty } from '@/lib/media';
import { useEffect, useRef, useState } from 'react';
import { LOADER_SLIDES, type LoaderSlide } from '@/lib/visualizer/loader-slides';

const SLIDE_INTERVAL_MS = 4500;

function SpinnerRing({ size = 16 }: { size?: number }) {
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
 * 5-slides horizontale schuivende loader voor de Vera & Valeur Visualizer.
 * Schuift elke ~4,5s soepel door (en ondersteunt tikken/swipen), met een vaste
 * footer-strip onder het beeld zodat tekst nooit met het beeld overlapt.
 */
export function SlidingLoader({
  slides = LOADER_SLIDES,
  stepLabel,
  stepBadge,
  elapsedSec,
  progressPercent,
}: {
  slides?: LoaderSlide[];
  stepLabel: string;
  stepBadge: string;
  elapsedSec: number;
  progressPercent: number;
}) {
  const [active, setActive] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const count = slides.length;

  useEffect(() => {
    if (count <= 1) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [count]);

  const current = slides[active] ?? slides[0];
  if (!current) return null;

  return (
    <div className="overflow-hidden border border-line bg-bg">
      {/* Horizontale schuivende track (zonder overlappende tekst op het beeld) */}
      <div
        className="relative overflow-hidden bg-surface"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null || count <= 1) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(delta) < 40) return;
          setActive((prev) => (delta < 0 ? (prev + 1) % count : (prev - 1 + count) % count));
        }}
      >
        <div
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${active * 100}%)` }}
        >
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="relative aspect-[16/10] w-full shrink-0 sm:aspect-[16/9]"
              aria-hidden={idx !== active}
            >
              <Image
                src={mediaUrlOrEmpty(slide.imageUrl)}
                alt={slide.title}
                fill
                sizes="(max-width: 899px) 100vw, 720px"
                priority={idx === 0}
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Vaste redactionele footer-strip onder het beeld */}
      <div className="flex flex-col gap-3.5 border-t border-line bg-surface p-4 sm:p-5">
        {/* Slide-tekst + 5 tikbare indicatoren */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="label text-accent">{current.eyebrow}</span>
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Loader slides">
              {slides.map((slide, idx) => {
                const isCurrent = idx === active;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Slide ${idx + 1}: ${slide.title}`}
                    onClick={() => setActive(idx)}
                    className="flex h-7 items-center px-0.5"
                  >
                    <span
                      className={`block h-[3px] transition-all duration-500 ${
                        isCurrent ? 'w-7 bg-[var(--btn-bg)]' : 'w-3 bg-line hover:bg-muted'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <p className="font-display text-[22px] leading-tight text-fg sm:text-[24px]">
            {current.title}
          </p>
          <p className="text-[13px] leading-relaxed text-fg2 text-pretty">{current.subtitle}</p>
        </div>

        {/* Live AI-stapstatus + loader ring + timer */}
        <div className="flex flex-col gap-2.5 border-t border-line pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-outline bg-bg text-fg">
                <SpinnerRing size={15} />
              </span>
              <div className="min-w-0">
                <span className="block text-[10px] font-medium uppercase tracking-[.14em] text-accent">
                  {stepBadge}
                </span>
                <span className="block truncate text-[14px] font-medium text-fg">
                  {stepLabel}
                </span>
              </div>
            </div>

            <span className="price shrink-0 border border-line bg-bg px-2.5 py-1 text-[12px] text-fg2">
              {elapsedSec}s bezig…
            </span>
          </div>

          <div className="relative h-[3px] w-full overflow-hidden bg-line">
            <div
              className="h-full bg-[var(--btn-bg)] transition-all duration-700 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
