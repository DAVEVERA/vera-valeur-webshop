import type { Product } from './types';

export type Selection = { color?: string | null; stems?: string | null; vase?: string | null };

/** Stukprijs incl. opties. `vaseProduct` is het gekozen vaasproduct (indien gekozen). */
export function unitPrice(product: Product, sel: Selection, vaseProduct?: Product | null): number {
  let price = product.price;
  if (product.stem_options && sel.stems) {
    const opt = product.stem_options.find((o) => o.label === sel.stems);
    if (opt) price = opt.price;
  }
  if (vaseProduct) price += vaseProduct.price;
  return price;
}

export function itemKey(slug: string, sel: Selection): string {
  return [slug, sel.color ?? '', sel.stems ?? '', sel.vase ?? ''].join('|');
}
