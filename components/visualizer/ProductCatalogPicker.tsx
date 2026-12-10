'use client';

import Image from 'next/image';
import { mediaUrlOrEmpty } from '@/lib/media';
import { euro } from '@/lib/format';
import {
  VISUALIZER_CATEGORIES,
  getVisualizerProductsByCategory,
} from '@/lib/visualizer/catalog';
import type {
  VisualizerCategory,
  VisualizerProduct,
  VisualizerVariant,
} from '@/lib/visualizer/types';

export function ProductCatalogPicker({
  activeCategory,
  selectedProduct,
  selectedVariant,
  onSelectCategory,
  onSelectVariant,
}: {
  activeCategory: VisualizerCategory;
  selectedProduct: VisualizerProduct;
  selectedVariant: VisualizerVariant;
  onSelectCategory: (cat: VisualizerCategory) => void;
  onSelectVariant: (product: VisualizerProduct, variant: VisualizerVariant) => void;
}) {
  const products = getVisualizerProductsByCategory(activeCategory);

  return (
    <section aria-label="Kies een stuk uit de collectie" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <span className="label text-accent">Stap 2 · Collectie</span>
        <h2 className="h5 text-fg">
          Kies uw <i>compositie</i>
        </h2>
      </div>

      {/* 3 Categorieën */}
      <div
        role="tablist"
        aria-label="Productcategorieën"
        className="flex flex-wrap gap-2"
      >
        {VISUALIZER_CATEGORIES.map((cat) => {
          const active = cat.id === activeCategory;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectCategory(cat.id)}
              className={`choice min-h-[44px] ${
                active ? 'border-[var(--btn-bg)] bg-[var(--btn-bg)] text-[var(--btn-fg)]' : ''
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* 3 Producten in actieve categorie + 3 varianten per product */}
      <div className="flex flex-col gap-4">
        {products.map((product) => {
          const isSelectedProduct = product.sku === selectedProduct.sku;
          const activeVar = isSelectedProduct ? selectedVariant : product.variants[0];
          const heightCm = activeVar.height_cm ?? product.height_cm;

          return (
            <article
              key={product.sku}
              className={`border transition-colors ${
                isSelectedProduct
                  ? 'border-outline bg-surface'
                  : 'border-line bg-bg hover:border-frame'
              }`}
            >
              <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[112px_minmax(0,1fr)]">
                <button
                  type="button"
                  onClick={() => onSelectVariant(product, activeVar)}
                  className="ph relative aspect-[4/5] w-full overflow-hidden text-left"
                  aria-label={`Selecteer ${product.name}`}
                >
                  <Image
                    src={mediaUrlOrEmpty(activeVar.imageUrl || product.imageUrl)}
                    alt={`${product.name} — ${activeVar.name}`}
                    fill
                    sizes="(max-width: 639px) 96px, 112px"
                    className="object-cover"
                  />
                </button>

                <div className="flex min-w-0 flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectVariant(product, activeVar)}
                        className="text-left"
                      >
                        <h3 className="product-name text-fg">{product.name}</h3>
                      </button>
                      <span className="price shrink-0 text-[15px] text-fg">
                        {euro(activeVar.priceEur * 100)}
                      </span>
                    </div>
                    <p className="caption mt-1">
                      Werkelijke hoogte: {heightCm} cm · {activeVar.name}
                    </p>
                  </div>

                  {/* Varianten (3 per product) */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {product.variants.map((variant) => {
                      const active = selectedVariant.sku === variant.sku;
                      return (
                        <button
                          key={variant.sku}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelectVariant(product, variant)}
                          className={`inline-flex min-h-[44px] items-center gap-2 border px-3 py-1.5 text-[13px] transition-colors ${
                            active
                              ? 'border-outline bg-[var(--btn-bg)] text-[var(--btn-fg)]'
                              : 'border-line bg-bg text-fg hover:border-outline'
                          }`}
                        >
                          <span
                            className="swatch-sm shrink-0 border border-black/15"
                            style={{ backgroundColor: variant.colorHex }}
                            aria-hidden="true"
                          />
                          <span className="truncate max-w-[140px]">{variant.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
