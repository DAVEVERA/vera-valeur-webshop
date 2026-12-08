'use client';

import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { ImageBox } from '@/components/ImageBox';
import { Stepper } from '@/components/ProductBuy';
import { useStore } from '@/components/StoreProvider';
import { euro } from '@/lib/format';
import { FREE_SHIPPING_FROM, STANDARD_SHIPPING } from '@/lib/shipping';

export function Cart() {
  const { ready, items, count, subtotal, setQty, remove, toggleWish, wishlist, giftWrap, setGiftWrap, giftMessage, setGiftMessage, notify } = useStore();
  const shipping = subtotal >= FREE_SHIPPING_FROM ? 0 : STANDARD_SHIPPING;
  const total = subtotal + shipping;

  if (!ready) return <div className="wrap min-h-[50vh]" aria-busy />;

  return (
    <>
      <div className="wrap flex items-end justify-between gap-6 pb-10 pt-16">
        <h1 className="h1">Uw <i>collectie</i></h1>
        <span className="text-[14px] text-muted">{count} {count === 1 ? 'stuk' : 'stukken'}</span>
      </div>

      {items.length === 0 ? (
        <div className="wrap flex flex-col items-start gap-8 border-t border-outline pb-28 pt-12">
          <p className="body-lg max-w-[520px] text-fg2">Uw collectie is nog leeg. Ontdek de zijden bloemen, botanicals en vazen van dit seizoen.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/collectie" className="btn btn-primary">Ontdek de collectie</Link>
            {wishlist.length > 0 && <Link href="/verlanglijst" className="btn btn-secondary">Naar verlanglijst</Link>}
          </div>
        </div>
      ) : (
        <div className="wrap grid items-start gap-12 pb-28 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-20">
          <div className="flex flex-col border-t border-outline">
            {items.map((it) => (
              <div key={it.key} className="grid grid-cols-[96px_minmax(0,1fr)] gap-5 border-b border-line py-8 sm:grid-cols-[140px_minmax(0,1fr)_auto] sm:gap-8">
                <Link href={`/product/${it.slug}`} className="relative aspect-[3/4]">
                  <ImageBox src={it.image} alt={it.name} caption={it.slug.split('-')[0]} className="absolute inset-0 !p-2 !text-[10px]" sizes="(max-width: 639px) 96px, 140px" />
                </Link>
                <div className="flex flex-col gap-2">
                  <div className="label text-muted">{it.material_label}</div>
                  <Link href={`/product/${it.slug}`} className="font-display text-[clamp(24px,2.1vw,30px)] leading-[1.1] hover:text-accent">{it.name}</Link>
                  {it.variant && <div className="text-[14px] text-fg2">{it.variant}</div>}
                  <div className="text-[17px] price sm:hidden">{euro(it.unit_price * it.quantity)}</div>
                  <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-3">
                    <Stepper value={it.quantity} onChange={(n) => setQty(it.key, n)} className="h-11 w-28 px-3" />
                    <button type="button" className="u-link text-[13px]" onClick={() => remove(it.key)}>Verwijderen</button>
                    <button
                      type="button"
                      className="u-link text-[13px]"
                      onClick={() => {
                        if (!wishlist.includes(it.slug)) toggleWish(it.slug);
                        remove(it.key);
                        notify('Verplaatst naar uw verlanglijst', '/verlanglijst');
                      }}
                    >
                      Naar verlanglijst
                    </button>
                  </div>
                </div>
                <div className="hidden text-[17px] price sm:block">{euro(it.unit_price * it.quantity)}</div>
              </div>
            ))}
            <div className="grid gap-6 py-8 md:grid-cols-2">
              <button type="button" onClick={() => setGiftWrap(!giftWrap)} className="flex items-start gap-[14px] text-left" role="checkbox" aria-checked={giftWrap}>
                <span className="check" data-on={giftWrap}>{giftWrap && <Icon name="check" size={16} />}</span>
                <span className="flex flex-col gap-1">
                  <span className="text-[15px]">Verpakt als geschenk</span>
                  <span className="text-[13px] text-muted">Signatuurdoos met zijden lint · kosteloos</span>
                </span>
              </button>
              <label className="flex flex-col gap-2">
                <span className="field-label">Persoonlijke boodschap</span>
                <textarea
                  className="field"
                  maxLength={240}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="Uw boodschap, handgeschreven op onze kaart"
                />
              </label>
            </div>
          </div>

          <aside className="flex flex-col gap-5 bg-surface p-8 md:p-10 lg:sticky lg:top-24">
            <h2 className="label">Overzicht</h2>
            <div className="flex justify-between text-[15px]"><span>Subtotaal</span><span className="price">{euro(subtotal)}</span></div>
            <div className="flex justify-between text-[15px]"><span>Bezorging</span><span>{shipping ? euro(shipping) : 'Kosteloos'}</span></div>
            {giftWrap && <div className="flex justify-between text-[15px]"><span>Geschenkverpakking</span><span>Kosteloos</span></div>}
            {shipping > 0 && <p className="-mt-2 text-[13px] text-muted">Nog {euro(FREE_SHIPPING_FROM - subtotal)} tot kosteloze bezorging.</p>}
            <div className="flex items-baseline justify-between border-t border-outline pt-5">
              <span className="font-display text-[28px]">Totaal</span><span className="text-[22px] price">{euro(total)}</span>
            </div>
            <div className="-mt-3 text-[13px] text-muted">Inclusief 21% btw</div>
            <Link href="/afrekenen" className="btn btn-primary">Afrekenen</Link>
            <Link href="/collectie" className="btn btn-secondary">Verder winkelen</Link>
            <div className="flex flex-col gap-3 pt-2 text-[13px] text-fg2">
              <div className="flex items-center gap-[10px]"><Icon name="lock" size={18} />Veilig betalen · iDEAL, Visa, Mastercard, Amex, Klarna</div>
              <div className="flex items-center gap-[10px]"><Icon name="return" size={18} />30 dagen bedenktijd, kosteloos retour</div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
