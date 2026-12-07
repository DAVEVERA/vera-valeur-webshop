'use client';

import Link from 'next/link';
import { ProductCard } from '@/components/cards';
import { useStore } from '@/components/StoreProvider';
import type { Product } from '@/lib/types';

export function Wishlist({ products }: { products: Product[] }) {
  const { ready, wishlist } = useStore();
  if (!ready) return <div className="wrap min-h-[40vh]" aria-busy />;
  const list = wishlist.map((s) => products.find((p) => p.slug === s)).filter((p): p is Product => Boolean(p));
  if (!list.length) {
    return (
      <div className="wrap flex flex-col items-start gap-8 border-t border-outline pb-28 pt-12">
        <p className="body-lg max-w-[520px] text-fg2">Uw verlanglijst is nog leeg. Bewaar stukken met het hartje om ze later terug te vinden.</p>
        <Link href="/collectie" className="btn btn-primary">Ontdek de collectie</Link>
      </div>
    );
  }
  return (
    <div className="wrap grid grid-cols-2 gap-x-4 gap-y-12 pb-28 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
      {list.map((p) => <ProductCard key={p.slug} product={p} />)}
    </div>
  );
}
