'use client';

import Link from 'next/link';
import { useState } from 'react';
import { euro } from '@/lib/format';
import { placeholderIndexForKey } from '@/lib/placeholder-images';
import type { Category, JournalPost, Product } from '@/lib/types';
import { Icon } from './Icon';
import { ImageBox } from './ImageBox';
import { Rich } from './Rich';
import { QuickAdd, WishButton } from './ProductCardActions';
import { VisualizerImageBanner } from './visualizer/VisualizerCta';

export function ProductBadge({ product, className = '' }: { product: Product; className?: string }) {
  if (product.stock <= 0) return <span className={`tag tag-soldout ${className}`}>Uitverkocht</span>;
  if (product.badge === 'nieuw') return <span className={`tag tag-new ${className}`}>Nieuw</span>;
  if (product.badge === 'gelimiteerd') return <span className={`tag tag-limited ${className}`}>Gelimiteerd</span>;
  return null;
}

function getHoverLabels(product: Product): { desktopPill: string; mobileToggle: string } {
  if (product.category === 'vazen') {
    const label = product.hover_label || 'Met boeket';
    return { desktopPill: label, mobileToggle: label };
  }
  if (product.category === 'zijden-bloemen') {
    const desktopPill = product.hover_vase_name
      ? `In ${product.hover_vase_name}`
      : product.hover_label || 'In catalogusvaas';
    return { desktopPill, mobileToggle: product.hover_label || 'In vaas' };
  }
  if (product.category === 'schalen-displays') {
    const label = product.hover_label || 'Gestyled';
    return { desktopPill: label, mobileToggle: label };
  }
  const fallback = product.hover_label || 'Gestyled';
  return { desktopPill: fallback, mobileToggle: fallback };
}

/** Productkaart (5e-02): passe-partout, 500ms hover cross-fade + mobiele toggle, CTA en verlanglijst. */
export function ProductCard({ product, surface = false, interactive = true, priority = false }: { product: Product; surface?: boolean; interactive?: boolean; priority?: boolean }) {
  const soldOut = product.stock <= 0;
  const [showStyled, setShowStyled] = useState(false);

  const primarySrc = product.images[0] ?? null;
  const candidateHover = product.hover_image || product.images[1] || null;
  const hoverSrc = candidateHover && candidateHover !== primarySrc ? candidateHover : null;
  const { desktopPill, mobileToggle } = getHoverLabels(product);

  return (
    <article className={`group relative flex flex-col ${soldOut ? 'opacity-60' : ''}`}>
      <div className="relative flex aspect-[4/5] flex-col border border-frame p-3 transition-colors group-hover:border-outline group-hover:bg-surface sm:p-[14px]">
        <Link href={`/product/${product.slug}`} className="relative flex-1 overflow-hidden" aria-label={product.name}>
          <ImageBox
            src={primarySrc}
            alt={product.name}
            caption={product.image_caption}
            variant={surface ? 'surface' : 'default'}
            className="absolute inset-0 group-hover:items-center group-hover:justify-center"
            sizes="(max-width: 639px) 100vw, (max-width: 1199px) 50vw, 33vw"
            priority={priority}
            placeholderIndex={placeholderIndexForKey(product.slug)}
          />
          {hoverSrc && (
            <>
              <ImageBox
                src={hoverSrc}
                alt={`${product.name} — ${desktopPill.toLowerCase()}`}
                caption={product.image_caption}
                variant={surface ? 'surface' : 'default'}
                className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out ${
                  showStyled
                    ? 'opacity-100'
                    : 'opacity-0 [@media(hover:hover)]:group-hover:opacity-100'
                }`}
                sizes="(max-width: 639px) 100vw, (max-width: 1199px) 50vw, 33vw"
                placeholderIndex={placeholderIndexForKey(product.slug)}
              />
              <span
                className={`pointer-events-none absolute bottom-3 left-3 z-10 hidden max-w-[calc(100%-24px)] truncate border border-line/90 bg-surface/95 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[.12em] text-fg transition-opacity duration-300 lg:inline-block ${
                  showStyled
                    ? 'opacity-100'
                    : 'opacity-0 [@media(hover:hover)]:group-hover:opacity-100'
                }`}
              >
                {desktopPill}
              </span>
            </>
          )}
        </Link>

        {hoverSrc && (
          <button
            type="button"
            aria-pressed={showStyled}
            aria-label={showStyled ? `Toon solo foto van ${product.name}` : `Toon ${mobileToggle.toLowerCase()} van ${product.name}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowStyled((prev) => !prev);
            }}
            className={`absolute bottom-5 right-5 z-20 inline-flex h-[38px] items-center gap-1.5 border px-2.5 text-[10px] font-medium uppercase tracking-[.11em] shadow-sm transition-colors lg:hidden ${
              showStyled
                ? 'border-outline bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                : 'border-outline/70 bg-surface/95 text-fg'
            }`}
          >
            <Icon name="eye" size={14} />
            <span>{showStyled ? 'Solo' : mobileToggle}</span>
          </button>
        )}

        <ProductBadge product={product} className="absolute left-4 top-4 z-10 sm:left-5 sm:top-5" />
        <div className="absolute right-4 top-4 z-20 sm:right-5 sm:top-5">
          <VisualizerImageBanner slug={product.slug} size="card" />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="label min-w-0 truncate text-muted">{product.material_label}</div>
          {interactive && <WishButton slug={product.slug} className="shrink-0" />}
        </div>
        <h3 className="line-clamp-2 font-display text-[18px] leading-snug text-fg sm:text-[19px]">
          <Link href={`/product/${product.slug}`} className="hover:text-accent">
            {product.name}
          </Link>
        </h3>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span className="price text-[15px] text-fg">{soldOut ? 'Binnenkort weer' : euro(product.price)}</span>
          {product.colors.length > 1 && (
            <span className="flex shrink-0 gap-[6px]">
              {product.colors.map((c) => (
                <span key={c.name} title={c.name} className="swatch-sm" style={{ background: c.hex, boxShadow: 'inset 0 0 0 1px var(--line)' }} />
              ))}
            </span>
          )}
        </div>
        {interactive && !soldOut && (
          <div className="mt-auto pt-1">
            <QuickAdd product={product} />
          </div>
        )}
      </div>
    </article>
  );
}

/** Categoriekaart (5e-03) */
export function CategoryCard({ category, count }: { category: Category; count: number }) {
  return (
    <Link href={`/collectie/${category.slug}`} className="group flex flex-col gap-4">
      <div className="relative aspect-[3/4] overflow-hidden">
        <ImageBox
          src={category.image_url}
          alt={category.name}
          caption={category.image_caption}
          className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.02]"
          sizes="(max-width: 639px) 50vw, (max-width: 1199px) 33vw, 20vw"
          placeholderIndex={placeholderIndexForKey(category.slug)}
        />
      </div>
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[28px] leading-tight group-hover:text-accent">{category.name}</span>
        <span className="text-[12px] font-medium tracking-[.16em] text-muted">{count}</span>
      </div>
    </Link>
  );
}

/** Verhaalkaart (5e-03) */
export function StoryCard({ post }: { post: JournalPost }) {
  return (
    <Link href={`/journal/${post.slug}`} className="group flex flex-col gap-[18px]">
      <div className="relative aspect-[4/5] overflow-hidden">
        <ImageBox src={post.cover_url} alt={post.title.replace(/\*/g, '')} caption={post.cover_caption} className="absolute inset-0 transition-transform duration-700 group-hover:scale-[1.02]" sizes="(max-width: 639px) 100vw, (max-width: 899px) 50vw, 33vw" placeholderIndex={placeholderIndexForKey(post.slug)} />
      </div>
      <div className="flex flex-col gap-[10px]">
        <div className="label text-accent">{post.category}{post.read_minutes ? ` · ${post.read_minutes} min` : ''}</div>
        <h3 className="font-display text-[30px] leading-[1.1] group-hover:text-accent"><Rich text={post.title} /></h3>
        <p className="body-sm text-fg2">{post.excerpt}</p>
      </div>
    </Link>
  );
}

/** Campagnekaart (5e-03) — donker vlak in raster */
export function CampaignTile({ className = '' }: { className?: string }) {
  return (
    <div className={`band grid sm:grid-cols-2 ${className}`} style={{ border: '1px solid var(--band-line)' }}>
      <ImageBox alt="Campagnebeeld herfstcollectie — rozen, rookglas en travertin" caption="campagnebeeld — herfst" variant="band" className="min-h-[280px]" sizes="(max-width: 639px) 100vw, 50vw" placeholderIndex={5} />
      <div className="flex flex-col justify-end gap-5 px-9 py-10">
        <div className="brandline" style={{ color: 'var(--band-accent)' }}>Herfst MMXXVI</div>
        <div className="font-display text-[clamp(34px,3vw,44px)] leading-[1.02]">Rozen, <i>rook</i> &amp; travertin</div>
        <p className="body-sm text-band-muted">Een gelimiteerde editie van 120 composities.</p>
        <Link href="/collectie/herfst-mmxxvi" className="text-link self-start">Bekijk de editie →</Link>
      </div>
    </div>
  );
}
