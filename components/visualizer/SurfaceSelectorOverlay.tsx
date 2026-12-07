'use client';

import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { SceneSurface } from '@/lib/visualizer/types';

function polygonCentroid(polygon: [number, number][]): [number, number] {
  if (!polygon.length) return [0.5, 0.6];
  const sum = polygon.reduce(
    (acc, [x, y]) => [acc[0] + x, acc[1] + y] as [number, number],
    [0, 0] as [number, number],
  );
  return [sum[0] / polygon.length, sum[1] / polygon.length];
}

export function SurfaceSelectorOverlay({
  imageUrl,
  surfaces,
  submitting,
  onSelectSurface,
  onSelectManualAnchor,
}: {
  imageUrl: string;
  surfaces: SceneSurface[];
  submitting: boolean;
  onSelectSurface: (surface: SceneSurface, anchor: [number, number]) => void;
  onSelectManualAnchor: (anchor: [number, number]) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(surfaces.length === 0);
  const [manualAnchor, setManualAnchor] = useState<[number, number]>([0.5, 0.62]);
  const [dragging, setDragging] = useState(false);

  const useManual = manualMode || surfaces.length === 0;

  const updateAnchorFromPointer = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(0.94, Math.max(0.06, (clientX - rect.left) / rect.width));
    const y = Math.min(0.94, Math.max(0.08, (clientY - rect.top) / rect.height));
    setManualAnchor([Number(x.toFixed(4)), Number(y.toFixed(4))]);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="label text-accent">Plaatsing kiezen</span>
          <p className="body-sm mt-1 text-fg2">
            {useManual
              ? 'Tik of sleep op de foto naar de plek waar u het stuk wilt zien.'
              : 'Tik op een gemarkeerd vlak in uw ruimte om het stuk daar te plaatsen.'}
          </p>
        </div>

        {surfaces.length > 0 && (
          <button
            type="button"
            onClick={() => setManualMode((v) => !v)}
            className="btn btn-secondary btn-sm min-h-[44px]"
          >
            {useManual ? 'Toon herkende vlakken' : 'Zelf een plek aanwijzen'}
          </button>
        )}
      </div>

      <div className="frame bg-surface">
        <div
          ref={containerRef}
          onPointerDown={
            useManual
              ? (e) => {
                  setDragging(true);
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateAnchorFromPointer(e.clientX, e.clientY);
                }
              : undefined
          }
          onPointerMove={
            useManual
              ? (e) => {
                  if (!dragging) return;
                  updateAnchorFromPointer(e.clientX, e.clientY);
                }
              : undefined
          }
          onPointerUp={useManual ? () => setDragging(false) : undefined}
          onPointerCancel={useManual ? () => setDragging(false) : undefined}
          className={`relative w-full overflow-hidden bg-bg select-none ${
            useManual ? 'cursor-crosshair touch-none' : ''
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="Geüploade interieurfoto voor plaatsingskeuze"
            className="block max-h-[620px] w-full object-contain"
            draggable={false}
          />

          {/* Interactieve oppervlakte-polygonen */}
          {!useManual && surfaces.length > 0 && (
            <>
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                {surfaces.map((surface) => {
                  const pts = surface.polygon
                    .map(([x, y]) => `${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`)
                    .join(' ');
                  const isHot = hoveredId === surface.id;
                  return (
                    <polygon
                      key={surface.id}
                      points={pts}
                      onClick={() => {
                        if (!submitting) {
                          onSelectSurface(surface, polygonCentroid(surface.polygon));
                        }
                      }}
                      onMouseEnter={() => setHoveredId(surface.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className="pointer-events-auto cursor-pointer transition-all"
                      fill={isHot ? 'rgba(142, 90, 100, 0.36)' : 'rgba(248, 242, 238, 0.30)'}
                      stroke={isHot ? '#2b1d24' : '#8e5a64'}
                      strokeWidth={isHot ? 0.8 : 0.55}
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
              </svg>

              {/* Toegankelijke klikbare labels per vlak */}
              {surfaces.map((surface) => {
                const [cx, cy] = polygonCentroid(surface.polygon);
                const isHot = hoveredId === surface.id;
                return (
                  <button
                    key={surface.id}
                    type="button"
                    disabled={submitting}
                    onMouseEnter={() => setHoveredId(surface.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(surface.id)}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => onSelectSurface(surface, [cx, cy])}
                    style={{
                      left: `${(cx * 100).toFixed(2)}%`,
                      top: `${(cy * 100).toFixed(2)}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] border px-3.5 py-2 text-[12px] font-medium uppercase tracking-[.12em] shadow-sm transition-colors ${
                      isHot
                        ? 'border-outline bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                        : 'border-outline bg-surface/95 text-fg hover:bg-[var(--btn-bg)] hover:text-[var(--btn-fg)]'
                    }`}
                  >
                    {surface.label}
                  </button>
                );
              })}
            </>
          )}

          {/* Handmatige pin / anker */}
          {useManual && (
            <div
              style={{
                left: `${(manualAnchor[0] * 100).toFixed(2)}%`,
                top: `${(manualAnchor[1] * 100).toFixed(2)}%`,
              }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-outline bg-surface/90 text-fg shadow-md">
                <Icon name="pin" size={18} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bevestigingsknop voor handmatige plaatsing */}
      {useManual ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface p-4">
          <span className="caption">
            Gekozen punt: {Math.round(manualAnchor[0] * 100)}% horizontaal ·{' '}
            {Math.round(manualAnchor[1] * 100)}% verticaal
          </span>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onSelectManualAnchor(manualAnchor)}
            className="btn btn-primary btn-md"
          >
            {submitting ? 'Bezig met plaatsen…' : 'Plaats op deze plek'}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {surfaces.map((surface) => {
            const centroid = polygonCentroid(surface.polygon);
            return (
              <button
                key={surface.id}
                type="button"
                disabled={submitting}
                onClick={() => onSelectSurface(surface, centroid)}
                className="chip min-h-[44px]"
              >
                <Icon name="pin" size={16} />
                <span>{surface.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
