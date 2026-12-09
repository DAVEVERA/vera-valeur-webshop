'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { euro } from '@/lib/format';
import {
  VISUALIZER_CATEGORIES,
  getVisualizerProductsByCategory,
  getVisualizerVariant,
} from '@/lib/visualizer/catalog';
import type {
  LightingPreset,
  SceneJson,
  SceneSurface,
  VisualizerCategory,
} from '@/lib/visualizer/types';
import { SurfaceSelectorOverlay } from './SurfaceSelectorOverlay';

const LIGHTING_OPTIONS: { id: LightingPreset; label: string; hint: string }[] = [
  { id: 'auto', label: 'Automatisch kamerlicht', hint: 'Zoals op uw foto' },
  { id: 'warm_evening', label: 'Warm avondlicht', hint: 'Zachte warme gloed' },
  { id: 'soft_daylight', label: 'Zacht daglicht', hint: 'Natuurlijk en helder' },
  { id: 'bright_morning', label: 'Helder ochtendlicht', hint: 'Fris en contrastrijk' },
];

function polygonCentroid(polygon: [number, number][]): [number, number] {
  if (!polygon.length) return [0.5, 0.6];
  const sum = polygon.reduce(
    (acc, [x, y]) => [acc[0] + x, acc[1] + y] as [number, number],
    [0, 0] as [number, number],
  );
  return [sum[0] / polygon.length, sum[1] / polygon.length];
}

function formatLightSummary(scene?: SceneJson): string {
  if (!scene?.lighting) return 'Natuurlijk kamerlicht';
  const k = Math.round(scene.lighting.key_kelvin / 100) * 100;
  const tone = k <= 3300 ? 'Warm licht' : k <= 4600 ? 'Neutraal licht' : 'Daglicht';
  return `${tone} (${k}K)`;
}

export function ResultConfigurator({
  roomImageUrl,
  scene,
  surfaces,
  selectedSurfaceId,
  selectedAnchor,
  lightingOverride,
  selectedSkus,
  regenerating,
  onRegenerate,
}: {
  roomImageUrl: string;
  scene?: SceneJson;
  surfaces: SceneSurface[];
  selectedSurfaceId?: string | null;
  selectedAnchor?: [number, number] | null;
  lightingOverride: LightingPreset;
  selectedSkus: string[];
  regenerating: boolean;
  onRegenerate: (opts: {
    surfaceId?: string;
    anchor?: [number, number];
    lightingOverride: LightingPreset;
    skus: string[];
  }) => void;
}) {
  const recommendedSurfaceId =
    scene?.placements?.[0]?.surface_id ?? surfaces[0]?.id ?? null;

  const [draftSurfaceId, setDraftSurfaceId] = useState<string | undefined>(
    selectedSurfaceId ?? recommendedSurfaceId ?? undefined,
  );
  const [draftAnchor, setDraftAnchor] = useState<[number, number] | undefined>(
    selectedAnchor ?? undefined,
  );
  const [draftLighting, setDraftLighting] = useState<LightingPreset>(lightingOverride);
  const [draftSkus, setDraftSkus] = useState<string[]>(
    selectedSkus.length > 0 ? selectedSkus : ['VV-VAAS-FACET-ROZ'],
  );
  const [activeCategory, setActiveCategory] = useState<VisualizerCategory>('boeketten');
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  const productsInCat = getVisualizerProductsByCategory(activeCategory);
  const activeSurface = surfaces.find((s) => s.id === (draftSurfaceId ?? selectedSurfaceId));
  const aiRationale = scene?.placements?.[0]?.rationale;

  const handleToggleSku = (sku: string) => {
    setDraftSkus((prev) => {
      if (prev.includes(sku)) {
        // Houd altijd minimaal 1 stuk geselecteerd
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== sku);
      }
      if (prev.length >= 3) {
        // Vervang het oudste stuk als er al 3 zijn gekozen
        return [...prev.slice(1), sku];
      }
      return [...prev, sku];
    });
  };

  const handleReplaceWithSingle = (sku: string) => {
    setDraftSkus([sku]);
  };

  const handleSubmit = () => {
    onRegenerate({
      surfaceId: draftSurfaceId,
      anchor: draftAnchor,
      lightingOverride: draftLighting,
      skus: draftSkus,
    });
  };

  return (
    <section
      aria-label="Interieur-configurator"
      className="flex flex-col gap-6 border border-outline bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <span className="label text-accent">Interieur-configurator</span>
        <h3 className="h5 text-fg">
          Verfijn plek, licht of <i>combinatie</i>
        </h3>
        <p className="body-sm text-fg2">
          Kies een andere herkende plek in uw ruimte, pas de belichting aan of combineer tot 3
          stukken in één compositie.
        </p>
      </div>

      {/* 1. Ruimte-analyse kaart */}
      <div className="border border-line bg-bg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="label text-muted">Ruimte-analyse</span>
          <span className="caption">
            {surfaces.length} {surfaces.length === 1 ? 'plek' : 'plekken'} herkend
          </span>
        </div>

        <dl className="mt-3 grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-3">
          <div>
            <dt className="text-muted">Ruimte</dt>
            <dd className="mt-0.5 font-medium text-fg">
              {scene?.room?.type || 'Interieur'}
              {scene?.room?.style ? ` · ${scene.room.style}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Licht &amp; sfeer</dt>
            <dd className="mt-0.5 font-medium text-fg">{formatLightSummary(scene)}</dd>
          </div>
          <div>
            <dt className="text-muted">Gekozen positie</dt>
            <dd className="mt-0.5 font-medium text-fg">
              {activeSurface?.label || (draftSurfaceId === 'manual' ? 'Eigen gekozen punt' : 'Automatisch')}
            </dd>
          </div>
        </dl>

        {aiRationale && (
          <p className="caption mt-3 border-t border-line pt-2.5 text-fg2">
            Keuze van de stylist: {aiRationale}
          </p>
        )}
      </div>

      {/* 2. Plaatsing kiezen (alle geëxtraheerde posities + eigen punt op foto) */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="label text-fg">1. Plaatsing in uw ruimte</span>
          <button
            type="button"
            onClick={() => setShowCustomPicker((v) => !v)}
            className="text-link text-muted"
          >
            {showCustomPicker ? 'Sluit fotokaart' : 'Zelf plek op foto aanwijzen'}
          </button>
        </div>

        {surfaces.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {surfaces.map((surface) => {
              const isSelected = draftSurfaceId === surface.id;
              const isRecommended = recommendedSurfaceId === surface.id;
              return (
                <button
                  key={surface.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setDraftSurfaceId(surface.id);
                    setDraftAnchor(polygonCentroid(surface.polygon));
                    setShowCustomPicker(false);
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-2 border px-3.5 py-2 text-[13px] transition-colors ${
                    isSelected
                      ? 'border-outline bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                      : 'border-line bg-bg text-fg hover:border-outline'
                  }`}
                >
                  <Icon name="pin" size={15} />
                  <span>{surface.label}</span>
                  {isRecommended && (
                    <span
                      className={`text-[10px] uppercase tracking-[.12em] ${
                        isSelected ? 'opacity-80' : 'text-accent'
                      }`}
                    >
                      · Aanbevolen
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {showCustomPicker && roomImageUrl && (
          <div className="mt-2">
            <SurfaceSelectorOverlay
              imageUrl={roomImageUrl}
              surfaces={surfaces}
              submitting={regenerating}
              onSelectSurface={(surface, anchor) => {
                setDraftSurfaceId(surface.id);
                setDraftAnchor(anchor);
                setShowCustomPicker(false);
              }}
              onSelectManualAnchor={(anchor) => {
                setDraftSurfaceId('manual');
                setDraftAnchor(anchor);
                setShowCustomPicker(false);
              }}
            />
          </div>
        )}
      </div>

      {/* 3. Belichting van de ruimte */}
      <div className="flex flex-col gap-3">
        <span className="label text-fg">2. Belichting van de ruimte</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {LIGHTING_OPTIONS.map((opt) => {
            const active = draftLighting === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setDraftLighting(opt.id)}
                className={`flex min-h-[52px] flex-col items-start justify-center border px-4 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-outline bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                    : 'border-line bg-bg text-fg hover:border-outline'
                }`}
              >
                <span className="text-[13px] font-medium leading-snug">{opt.label}</span>
                <span className={`text-[11px] ${active ? 'opacity-80' : 'text-muted'}`}>
                  {opt.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Producten wisselen of combineren (1 t/m 3 stukken) */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="label text-fg">3. Producten wisselen of combineren</span>
          <span className="caption">{draftSkus.length} van maximaal 3 gekozen</span>
        </div>

        {/* Geselecteerde stukken als verwijderbare chips */}
        <div className="flex flex-wrap gap-2">
          {draftSkus.map((sku) => {
            const match = getVisualizerVariant(sku);
            const label = match
              ? `${match.product.name} · ${match.variant.name}`
              : sku;
            return (
              <span
                key={sku}
                className="inline-flex min-h-[38px] items-center gap-2 border border-outline bg-bg px-3 py-1.5 text-[13px] text-fg"
              >
                {match && (
                  <span
                    className="swatch-sm border border-black/15"
                    style={{ backgroundColor: match.variant.colorHex }}
                    aria-hidden="true"
                  />
                )}
                <span>{label}</span>
                {draftSkus.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleToggleSku(sku)}
                    aria-label={`${label} verwijderen`}
                    className="ml-1 text-muted hover:text-fg"
                  >
                    <Icon name="close" size={14} />
                  </button>
                )}
              </span>
            );
          })}
        </div>

        {/* Categorie-tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          {VISUALIZER_CATEGORIES.map((cat) => {
            const active = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`choice min-h-[44px] ${
                  active ? 'border-[var(--btn-bg)] bg-[var(--btn-bg)] text-[var(--btn-fg)]' : ''
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Compacte productkaarten om te wisselen of te combineren */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {productsInCat.map((product) => {
            const defaultVariant = product.variants[0];
            const selectedVar =
              product.variants.find((v) => draftSkus.includes(v.sku)) ?? defaultVariant;
            const isIncluded = draftSkus.includes(selectedVar.sku);

            return (
              <div
                key={product.sku}
                className={`flex flex-col justify-between gap-2.5 border p-3 ${
                  isIncluded ? 'border-outline bg-bg' : 'border-line bg-bg/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="ph relative h-16 w-14 shrink-0 overflow-hidden">
                    <Image
                      src={selectedVar.imageUrl || product.imageUrl}
                      alt={`${product.name} — ${selectedVar.name}`}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-fg">{product.name}</p>
                    <p className="caption truncate">{selectedVar.name}</p>
                    <p className="price text-[12px] text-fg2">
                      {euro(selectedVar.priceEur * 100)}
                    </p>
                  </div>
                </div>

                {/* Variant-swatches */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {product.variants.map((v) => {
                    const active = draftSkus.includes(v.sku);
                    return (
                      <button
                        key={v.sku}
                        type="button"
                        title={v.name}
                        aria-label={`${product.name} in ${v.name}`}
                        aria-pressed={active}
                        onClick={() => {
                          if (draftSkus.length === 1 && !active) {
                            handleReplaceWithSingle(v.sku);
                          } else {
                            handleToggleSku(v.sku);
                          }
                        }}
                        className={`h-7 w-7 rounded-full border transition-transform ${
                          active
                            ? 'scale-105 border-outline ring-2 ring-[var(--fg)] ring-offset-1'
                            : 'border-line hover:scale-105'
                        }`}
                        style={{ backgroundColor: v.colorHex }}
                      />
                    );
                  })}
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleSku(selectedVar.sku)}
                    className={`min-h-[38px] flex-1 border px-2.5 text-[11px] font-medium uppercase tracking-[.12em] transition-colors ${
                      isIncluded
                        ? 'border-outline bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                        : 'border-line bg-surface text-fg hover:border-outline'
                    }`}
                  >
                    {isIncluded ? 'Gekozen' : '+ Combineren'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Primary Regenerate CTA */}
      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="caption">
          De ruimte-analyse wordt hergebruikt — opnieuw renderen gaat daardoor sneller.
        </p>
        <button
          type="button"
          disabled={regenerating || draftSkus.length === 0}
          onClick={handleSubmit}
          className="btn btn-primary btn-md w-full shrink-0 sm:w-auto"
        >
          {regenerating && (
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
          <span>{regenerating ? 'Bezig met opnieuw renderen…' : 'Opnieuw visualiseren'}</span>
        </button>
      </div>
    </section>
  );
}
