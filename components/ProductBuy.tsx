'use client';

import { useState } from 'react';
import { euro } from '@/lib/format';
import { itemKey, unitPrice } from '@/lib/pricing';
import type { Product } from '@/lib/types';
import { Icon } from './Icon';
import { CTA, defaultSelection, WishButton } from './ProductCardActions';
import { useStore } from './StoreProvider';

export function Stepper({ value, onChange, className = 'h-14 w-[120px]' }: { value: number; onChange: (n: number) => void; className?: string }) {
  return (
    <div className={`flex items-center justify-between border border-line px-[14px] ${className}`}>
      <button type="button" aria-label="Eén minder" onClick={() => onChange(Math.max(1, value - 1))} className="hover:text-accent"><Icon name="minus" /></button>
      <span className="text-[15px] price" aria-live="polite">{value}</span>
      <button type="button" aria-label="Eén meer" onClick={() => onChange(Math.min(20, value + 1))} className="hover:text-accent"><Icon name="plus" /></button>
    </div>
  );
}

export function ProductBuy({ product, vases }: { product: Product; vases: Product[] }) {
  const { add, notify } = useStore();
  const def = defaultSelection(product);
  const [color, setColor] = useState(def.color);
  const [stems, setStems] = useState(def.stems);
  const [vase, setVase] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const soldOut = product.stock <= 0;

  const vaseProduct = vases.find((v) => v.slug === vase) ?? null;
  const price = unitPrice(product, { stems }, vaseProduct);
  const base = unitPrice(product, { stems });

  const submit = () => {
    const sel = { color, stems, vase };
    add({
      key: itemKey(product.slug, sel),
      slug: product.slug,
      name: product.name,
      material_label: stems && product.material_label.includes('stelen') ? product.material_label.replace(/\d+ stelen/, stems) : product.material_label,
      ...sel,
      variant: [color, vaseProduct ? `met ${vaseProduct.name}` : null].filter(Boolean).join(' · '),
      unit_price: price,
      image: product.images[0] ?? null,
      image_caption: product.image_caption,
    }, qty);
    notify('Toegevoegd aan uw collectie', '/winkelmand');
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="text-[22px] price" aria-live="polite">
        {euro(base)} <span className="text-[13px] text-muted">incl. btw</span>
      </div>
      <p className="text-[16px] leading-[1.65] text-fg2 text-pretty -mt-4">{product.description}</p>

      {product.colors.length > 0 && (
        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-3">Kleur — <span className="text-muted">{color}</span></legend>
          <div className="flex gap-3">
            {product.colors.map((c) => (
              <button key={c.name} type="button" title={c.name} aria-label={c.name} aria-pressed={color === c.name} onClick={() => setColor(c.name)} className="swatch" style={{ background: c.hex, borderColor: 'var(--line)' }} />
            ))}
          </div>
        </fieldset>
      )}

      {product.stem_options && (
        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-3">Aantal stelen</legend>
          <div className="flex flex-wrap gap-2">
            {product.stem_options.map((o) => (
              <button key={o.label} type="button" disabled={!o.available} aria-pressed={stems === o.label} onClick={() => setStems(o.label)} className="choice">{o.label}</button>
            ))}
          </div>
        </fieldset>
      )}

      {vases.length > 0 && (
        <fieldset className="flex flex-col gap-3">
          <legend className="label mb-3">Compleet met vaas</legend>
          <div className="grid grid-cols-3 gap-2">
            {[{ slug: null as string | null, name: 'Zonder vaas', price: 0, stock: 1 }, ...vases].map((v) => (
              <button
                key={v.slug ?? 'none'}
                type="button"
                disabled={v.stock <= 0}
                aria-pressed={vase === v.slug}
                onClick={() => setVase(v.slug)}
                className={`flex flex-col gap-1 border p-[14px] text-left text-[14px] transition-colors disabled:opacity-50 ${vase === v.slug ? 'border-outline' : 'border-line hover:border-outline'}`}
              >
                <span>{v.name}</span>
                <span className="text-[13px] text-muted">{v.slug ? `+ ${euro(v.price)}` : '—'}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid grid-cols-[120px_minmax(0,1fr)_56px] gap-2">
        <Stepper value={qty} onChange={setQty} />
        <button type="button" disabled={soldOut} onClick={submit} className="btn btn-primary min-w-0 px-4">
          {soldOut ? 'Uitverkocht' : <><span className="truncate">{CTA}</span><span className="hidden sm:inline">· {euro(price * qty)}</span></>}
        </button>
        <WishButton slug={product.slug} boxed />
      </div>

      {product.edition_size && product.stock > 0 && product.stock <= 3 && (
        <div className="flex items-center gap-[14px] border border-line px-5 py-[18px] text-[15px] text-fg2">
          <Icon name="info" /><span>Nog {product.stock} {product.stock === 1 ? 'stuk' : 'stuks'} beschikbaar in deze editie.</span>
        </div>
      )}

      <ul className="flex flex-col gap-3 text-[14px] text-fg2">
        <li className="flex items-center gap-3"><Icon name="check" />{soldOut ? <span><b className="font-medium text-fg">Binnenkort weer</b> · laat het ons weten via het atelier</span> : <span><b className="font-medium text-fg">Direct leverbaar</b> · bezorgd in 2–3 werkdagen</span>}</li>
        <li className="flex items-center gap-3"><Icon name="truck" />Kosteloze bezorging vanaf € 250, verpakt in onze signatuurdoos</li>
        <li className="flex items-center gap-3"><Icon name="calendar" />Persoonlijk stijladvies in het atelier, op afspraak</li>
      </ul>
    </div>
  );
}
