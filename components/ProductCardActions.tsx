'use client';

import { itemKey, unitPrice } from '@/lib/pricing';
import type { Product } from '@/lib/types';
import { Icon } from './Icon';
import { useStore } from './StoreProvider';

export const CTA = 'Toevoegen aan collectie';

export function defaultSelection(p: Product) {
  return {
    color: p.colors[0]?.name ?? null,
    stems: p.stem_options?.find((o) => o.price === p.price)?.label ?? p.stem_options?.[0]?.label ?? null,
    vase: null as string | null,
  };
}

export function QuickAdd({ product }: { product: Product }) {
  const { add, notify } = useStore();
  return (
    <button
      type="button"
      onClick={() => {
        const sel = defaultSelection(product);
        add({
          key: itemKey(product.slug, sel),
          slug: product.slug,
          name: product.name,
          material_label: product.material_label,
          ...sel,
          variant: sel.color ?? '',
          unit_price: unitPrice(product, sel),
          image: product.images[0] ?? null,
          image_caption: product.image_caption,
        });
        notify('Toegevoegd aan uw collectie', '/winkelmand');
      }}
      className="btn btn-primary mt-3 hidden h-12 w-full group-hover:flex group-focus-within:flex"
    >
      {CTA}
    </button>
  );
}

export function WishButton({ slug, className = '', boxed = false }: { slug: string; className?: string; boxed?: boolean }) {
  const { wishlist, toggleWish, notify } = useStore();
  const on = wishlist.includes(slug);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? 'Verwijder van verlanglijst' : 'Bewaar op verlanglijst'}
      onClick={() => {
        toggleWish(slug);
        if (!on) notify('Bewaard op uw verlanglijst', '/verlanglijst');
      }}
      className={`${boxed ? 'flex h-14 w-14 items-center justify-center border border-outline text-outline hover:bg-[var(--outline)] hover:text-[var(--btn-fg)] transition-colors' : 'hover:text-accent'} ${className}`}
    >
      <Icon name="heart" size={20} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
