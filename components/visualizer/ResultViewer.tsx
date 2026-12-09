'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useStore } from '@/components/StoreProvider';
import { euro } from '@/lib/format';
import type {
  RenderQuality,
  ShareResponse,
  VisualizerProduct,
  VisualizerVariant,
} from '@/lib/visualizer/types';

export function ResultViewer({
  jobId,
  beforeUrl,
  afterUrl,
  product,
  variant,
  quality,
  upgradingTo2K,
  onUpgrade2K,
  onTryAnotherPlacement,
}: {
  jobId: string;
  beforeUrl: string;
  afterUrl: string;
  product: VisualizerProduct;
  variant: VisualizerVariant;
  quality: RenderQuality;
  upgradingTo2K: boolean;
  onUpgrade2K: () => void;
  onTryAnotherPlacement: () => void;
}) {
  const { add, notify } = useStore();
  // Standaard op 'after' zodat het gerenderde product direct 100% zichtbaar is
  const [viewMode, setViewMode] = useState<'after' | 'compare' | 'before'>('after');
  const [splitPct, setSplitPct] = useState(50);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [scalePct, setScalePct] = useState(100);
  const compareBoxRef = useRef<HTMLDivElement>(null);

  const updateSplitFromPointer = (clientX: number) => {
    const el = compareBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    setSplitPct(Math.round(pct));
  };

  // Opt-in 30 dagen bewaren/delen
  const [shareOptIn, setShareOptIn] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareData, setShareData] = useState<ShareResponse | null>(null);
  const [shareDeleted, setShareDeleted] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const heightCm = variant.height_cm ?? product.height_cm;

  const handleAddToCart = () => {
    add(
      {
        key: `${variant.webshopSlug}::${variant.sku}`,
        slug: variant.webshopSlug,
        name: product.name,
        material_label: variant.name,
        color: variant.name,
        stems: null,
        vase: null,
        variant: variant.name,
        unit_price: variant.priceEur * 100,
        image: variant.imageUrl,
        image_caption: `${product.name} — ${variant.name}`,
      },
      1,
    );
    notify('Toegevoegd aan uw collectie', '/winkelmand');
  };

  const handleToggleShare = async (checked: boolean) => {
    setShareError(null);
    setShareDeleted(false);

    if (!checked) {
      if (shareData) {
        await handleDeleteShare();
      } else {
        setShareOptIn(false);
      }
      return;
    }

    setShareOptIn(true);
    setShareBusy(true);
    try {
      const res = await fetch(`/api/visualizer/jobs/${encodeURIComponent(jobId)}/share`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Kon deellink niet aanmaken');
      const data = (await res.json()) as ShareResponse;
      setShareData(data);
    } catch {
      setShareOptIn(false);
      setShareError('De deellink kon nu niet worden aangemaakt. Probeer het later opnieuw.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleDeleteShare = async () => {
    if (!shareData) return;
    setShareBusy(true);
    setShareError(null);
    try {
      const res = await fetch(
        `/api/visualizer/jobs/${encodeURIComponent(jobId)}/share/${encodeURIComponent(
          shareData.delete_token,
        )}`,
        { method: 'DELETE' },
      );
      if (!res.ok) throw new Error('Verwijderen mislukt');
      setShareData(null);
      setShareOptIn(false);
      setShareDeleted(true);
    } catch {
      setShareError('Het verwijderen van de deellink lukte niet. Probeer het opnieuw.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleCopyShare = async () => {
    if (!shareData) return;
    try {
      const fullUrl = shareData.share_url.startsWith('http')
        ? shareData.share_url
        : `${window.location.origin}${shareData.share_url}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* klembord niet beschikbaar */
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Voor / Vergelijk / Na + Desktop-only 2K knop */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Weergavemodus" className="flex flex-wrap gap-2">
          {(
            [
              ['after', 'Resultaat'],
              ['compare', 'Voor & na'],
              ['before', 'Origineel'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className="choice min-h-[44px]"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Desktop-only Scherper (2K) knop — verborgen op mobiel */}
          <button
            type="button"
            disabled={quality === '2K' || upgradingTo2K}
            onClick={onUpgrade2K}
            className="btn btn-secondary btn-sm hidden min-h-[44px] lg:inline-flex"
          >
            {quality === '2K'
              ? 'Scherper (2K) actief'
              : upgradingTo2K
                ? '2K wordt gemaakt…'
                : 'Scherper (2K)'}
          </button>

          <button
            type="button"
            onClick={onTryAnotherPlacement}
            className="btn btn-secondary btn-sm min-h-[44px]"
          >
            Andere plek
          </button>
        </div>
      </div>

      {/* Render-weergave met Voor/Na-vergelijking (direct sleepbaar op mobiel & desktop) */}
      <div className="frame bg-surface">
        <div
          ref={compareBoxRef}
          onPointerDown={
            viewMode === 'compare'
              ? (e) => {
                  setDraggingSplit(true);
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateSplitFromPointer(e.clientX);
                }
              : undefined
          }
          onPointerMove={
            viewMode === 'compare'
              ? (e) => {
                  if (!draggingSplit) return;
                  updateSplitFromPointer(e.clientX);
                }
              : undefined
          }
          onPointerUp={viewMode === 'compare' ? () => setDraggingSplit(false) : undefined}
          onPointerCancel={viewMode === 'compare' ? () => setDraggingSplit(false) : undefined}
          className={`relative w-full overflow-hidden bg-bg select-none ${
            viewMode === 'compare' ? 'cursor-ew-resize touch-none' : ''
          }`}
        >
          <div
            className="relative w-full overflow-hidden transition-transform duration-150"
            style={{
              transform: `scale(${(scalePct / 100).toFixed(2)})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Basisbeeld (Na of Voor) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewMode === 'before' ? beforeUrl : afterUrl}
              alt={
                viewMode === 'before'
                  ? 'Originele foto van uw ruimte'
                  : `${product.name} (${variant.name}) in uw interieur`
              }
              className="block max-h-[640px] w-full object-contain"
              draggable={false}
            />

            {/* Voor-laag in vergelijkingsmodus */}
            {viewMode === 'compare' && (
              <>
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={beforeUrl}
                    alt="Originele ruimte (voor)"
                    className="block h-full w-full object-contain"
                    draggable={false}
                  />
                </div>

                {/* Scheidingslijn */}
                <div
                  aria-hidden="true"
                  style={{ left: `${splitPct}%` }}
                  className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-surface shadow-[0_0_0_1px_rgba(43,29,36,0.35)]"
                >
                  <span className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-outline bg-surface text-fg shadow-md">
                    <span className="text-[12px] tracking-tighter">◀▶</span>
                  </span>
                </div>

                {/* Labels Voor / Na */}
                <span className="pointer-events-none absolute left-3 top-3 bg-surface/90 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[.14em] text-fg">
                  Voor
                </span>
                <span className="pointer-events-none absolute right-3 top-3 bg-surface/90 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[.14em] text-fg">
                  Na
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Toegankelijke slider voor Voor/Na */}
      {viewMode === 'compare' && (
        <div className="flex items-center gap-3 px-1">
          <label htmlFor="visualizer-compare-slider" className="caption shrink-0">
            Voor / na
          </label>
          <input
            id="visualizer-compare-slider"
            type="range"
            min={0}
            max={100}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            aria-label="Vergelijk voor en na"
            className="h-6 w-full cursor-pointer accent-[var(--accent)]"
          />
        </div>
      )}

      {/* VERPLICHTE Schaal-slider ("Kleiner / Groter") + werkelijke hoogte in cm */}
      <div className="flex flex-col gap-3 border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="visualizer-scale-slider" className="label text-fg">
              Kleiner / Groter
            </label>
            <span className="caption price">
              {scalePct === 100 ? 'Ware schaal (100%)' : `${scalePct}%`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="caption">Kleiner</span>
            <input
              id="visualizer-scale-slider"
              type="range"
              min={75}
              max={125}
              step={1}
              value={scalePct}
              onChange={(e) => setScalePct(Number(e.target.value))}
              aria-label="Schaal aanpassen: Kleiner of Groter"
              className="h-6 w-full cursor-pointer accent-[var(--accent)]"
            />
            <span className="caption">Groter</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
          <div className="text-[14px] text-fg">
            <span className="font-medium">Werkelijke hoogte: {heightCm} cm</span>
            <p className="caption">Breedte circa {variant.width_cm ?? product.width_cm} cm</p>
          </div>
          {scalePct !== 100 && (
            <button
              type="button"
              onClick={() => setScalePct(100)}
              className="text-link text-muted"
            >
              Herstel
            </button>
          )}
        </div>
      </div>

      {/* Verplichte kleine disclaimer onder elke render */}
      <p className="caption text-center">De render is een indruk, geen belofte.</p>

      {/* Conversie-CTA's terug naar webshop / winkelmand */}
      <div className="flex flex-col gap-3 border border-outline bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <span className="label text-accent">{variant.name}</span>
          <h3 className="product-name mt-0.5 text-fg">
            {product.name}{' '}
            <span className="price font-sans text-[17px] font-normal text-fg2">
              · {euro(variant.priceEur * 100)}
            </span>
          </h3>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleAddToCart}
            className="btn btn-primary btn-md w-full sm:w-auto"
          >
            In winkelmand
          </button>
          <Link
            href={`/product/${variant.webshopSlug}`}
            className="btn btn-secondary btn-md w-full sm:w-auto"
          >
            Bekijk product
          </Link>
        </div>
      </div>

      {/* Privacy & opt-in 30 dagen bewaren/delen met verwijderlink */}
      <div className="border border-line bg-bg p-4">
        <p className="caption flex items-start gap-2">
          <Icon name="lock" size={15} className="mt-0.5 text-muted" />
          <span>
            Uw foto en render worden standaard na 24 uur automatisch verwijderd (EXIF gewist, nooit
            gebruikt voor AI-training).
          </span>
        </p>

        <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-[14px] text-fg">
          <input
            type="checkbox"
            checked={shareOptIn}
            disabled={shareBusy}
            onChange={(e) => handleToggleShare(e.target.checked)}
            className="sr-only"
          />
          <span className="check" data-on={shareOptIn ? 'true' : 'false'} aria-hidden="true">
            {shareOptIn && <Icon name="check" size={14} />}
          </span>
          <span>Bewaar en deel deze render 30 dagen (opt-in)</span>
        </label>

        {shareData && (
          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3 text-[13px]">
            <div className="flex flex-wrap items-center gap-2">
              <code className="flex-1 truncate border border-line bg-surface px-3 py-2 text-[12px] text-fg2">
                {shareData.share_url}
              </code>
              <button
                type="button"
                onClick={handleCopyShare}
                className="btn btn-secondary btn-sm min-h-[44px]"
              >
                <Icon name="share" size={15} />
                <span>{copied ? 'Gekopieerd' : 'Kopieer link'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-muted">
              <span>Vervalt automatisch na 30 dagen.</span>
              <button
                type="button"
                disabled={shareBusy}
                onClick={handleDeleteShare}
                className="u-link text-error"
              >
                Direct verwijderen
              </button>
            </div>
          </div>
        )}

        {shareDeleted && (
          <p className="mt-2 text-[13px] text-fg2">
            De opgeslagen deellink is direct verwijderd.
          </p>
        )}

        {shareError && (
          <p role="alert" className="mt-2 text-[13px] text-error">
            {shareError}
          </p>
        )}
      </div>
    </div>
  );
}
