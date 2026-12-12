'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';

type StatusSnapshot = {
  enabled: boolean;
  monthly_count?: number;
  monthly_limit?: number;
};

let cachedExplicitStatus: StatusSnapshot | null = null;
let inflightPromise: Promise<StatusSnapshot | null> | null = null;

export function fetchVisualizerStatus(): Promise<StatusSnapshot | null> {
  if (cachedExplicitStatus) {
    return Promise.resolve(cachedExplicitStatus);
  }
  if (!inflightPromise) {
    inflightPromise = fetch('/api/visualizer/status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as StatusSnapshot;
        if (typeof data?.enabled === 'boolean') {
          cachedExplicitStatus = data;
          return data;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

/**
 * Optimistisch `true` op eerste render zodat navigatie en banners altijd direct zichtbaar zijn.
 * Verbergt uitsluitend wanneer /api/visualizer/status expliciet HTTP 200 + { enabled: false } geeft.
 */
export function useVisualizerEnabled(): boolean {
  const [enabled, setEnabled] = useState<boolean>(() =>
    cachedExplicitStatus ? cachedExplicitStatus.enabled : true,
  );

  useEffect(() => {
    let active = true;
    fetchVisualizerStatus().then((data) => {
      if (!active || !data) return;
      if (data.enabled === false) {
        setEnabled(false);
      } else if (data.enabled === true) {
        setEnabled(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return enabled;
}

/**
 * Compacte luxe banner in de rechterbovenhoek van elke productafbeelding.
 * Kort op kaarten ("In je kamer") en verfijnd op de productpagina ("Bekijk in je kamer").
 */
export function VisualizerImageBanner({
  slug,
  size = 'card',
  className = '',
}: {
  slug: string;
  size?: 'card' | 'gallery';
  className?: string;
}) {
  const enabled = useVisualizerEnabled();
  if (!enabled) return null;

  const isGallery = size === 'gallery';
  const label = isGallery ? 'Bekijk in je kamer' : 'In je kamer';
  const sizeClasses = isGallery
    ? 'gap-1.5 px-2.5 py-1.5 text-[11px] tracking-[.12em]'
    : 'gap-1 px-2 py-1 text-[10px] tracking-[.1em]';

  return (
    <Link
      href={`/visualizer?product=${encodeURIComponent(slug)}`}
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center whitespace-nowrap border border-line/85 bg-surface/95 font-medium uppercase text-fg shadow-sm backdrop-blur-sm transition-colors hover:border-[var(--btn-bg)] hover:bg-[var(--btn-bg)] hover:text-[var(--btn-fg)] ${sizeClasses} ${className}`}
      aria-label="Bekijk in je kamer"
    >
      <Icon name="eye" size={isGallery ? 13 : 12} />
      <span>{label}</span>
    </Link>
  );
}

/**
 * Product-pagina CTA ("Bekijk in jouw interieur").
 * Verbergt zichzelf automatisch wanneer de maandlimiet (160 renders) is bereikt.
 */
export function VisualizerProductCta({ slug }: { slug: string }) {
  const enabled = useVisualizerEnabled();
  if (!enabled) return null;

  return (
    <div className="border border-line bg-surface p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <span className="label text-accent">Interieurvoorbeeld</span>
          <p className="text-[15px] leading-[1.5] text-fg2">
            Benieuwd hoe dit stuk staat op uw tafel of dressoir?
          </p>
        </div>
        <Link
          href={`/visualizer?product=${encodeURIComponent(slug)}`}
          className="btn btn-secondary btn-md shrink-0"
        >
          <Icon name="eye" size={18} />
          <span>Bekijk in jouw ruimte</span>
        </Link>
      </div>
    </div>
  );
}

/**
 * Header-navigatielink voor desktop en mobiel menu.
 * Verbergt zichzelf automatisch wanneer de visualizer uit staat.
 */
export function VisualizerNavLink({
  active = false,
  variant = 'desktop',
  tabIndex,
  className,
}: {
  active?: boolean;
  variant?: 'desktop' | 'compact' | 'mobile';
  tabIndex?: number;
  /** Vervangt de standaardklassen van de desktopvariant (bv. voor de navigatiebalk). */
  className?: string;
}) {
  const enabled = useVisualizerEnabled();
  if (!enabled) return null;

  if (variant === 'mobile') {
    return (
      <Link
        href="/visualizer"
        className="flex items-center justify-between border-b border-line py-5 font-display text-[30px]"
      >
        In jouw interieur
        <Icon name="continue" />
      </Link>
    );
  }

  if (variant === 'compact') {
    return (
      <Link href="/visualizer" tabIndex={tabIndex} className="hover:text-accent">
        Interieur
      </Link>
    );
  }

  return (
    <Link
      href="/visualizer"
      aria-current={active ? 'page' : undefined}
      className={
        className ??
        `nav-link pb-1 border-b ${active ? 'border-fg' : 'border-transparent hover:border-line'}`
      }
    >
      In jouw interieur
    </Link>
  );
}
