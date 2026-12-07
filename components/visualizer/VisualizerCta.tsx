'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';

type StatusSnapshot = {
  enabled: boolean;
  monthly_count?: number;
  monthly_limit?: number;
};

let statusPromise: Promise<StatusSnapshot | null> | null = null;

export function fetchVisualizerStatus(): Promise<StatusSnapshot | null> {
  if (!statusPromise) {
    statusPromise = fetch('/api/visualizer/status', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<StatusSnapshot>) : null))
      .catch(() => null);
  }
  return statusPromise;
}

export function useVisualizerEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    fetchVisualizerStatus().then((data) => {
      if (!active) return;
      setEnabled(Boolean(data?.enabled));
    });
    return () => {
      active = false;
    };
  }, []);

  return enabled;
}

/**
 * Product-pagina CTA ("Bekijk in jouw interieur").
 * Verbergt zichzelf automatisch wanneer de maandlimiet (160 renders) is bereikt.
 */
export function VisualizerProductCta({ slug }: { slug: string }) {
  const enabled = useVisualizerEnabled();
  if (enabled !== true) return null;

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
          <span>Bekijk in jouw interieur</span>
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
}: {
  active?: boolean;
  variant?: 'desktop' | 'compact' | 'mobile';
  tabIndex?: number;
}) {
  const enabled = useVisualizerEnabled();
  if (enabled !== true) return null;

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
      className={`nav-link pb-1 border-b ${
        active ? 'border-fg' : 'border-transparent hover:border-line'
      }`}
    >
      In jouw interieur
    </Link>
  );
}
