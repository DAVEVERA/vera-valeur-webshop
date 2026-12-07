'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/Icon';
import { ImageBox } from '@/components/ImageBox';
import { useStore } from '@/components/StoreProvider';
import { addWorkdays, dateLong, euro } from '@/lib/format';
import { shippingMethods } from '@/lib/shipping';
import type { ShippingMethod } from '@/lib/types';

type Form = {
  email: string; phone: string; newsletter: boolean;
  first_name: string; last_name: string; street: string; postal_code: string; city: string; country: string;
  shipping: ShippingMethod;
};

const countries = [
  { code: 'NL', name: 'Nederland' },
  { code: 'BE', name: 'België' },
  { code: 'LU', name: 'Luxemburg' },
  { code: 'DE', name: 'Duitsland' },
];

const postal: Record<string, RegExp> = { NL: /^\d{4}\s?[A-Za-z]{2}$/, BE: /^\d{4}$/, LU: /^(L-)?\d{4}$/i, DE: /^\d{5}$/ };
const STORAGE = 'vv.checkout.v1';

function Field({ label, error, span = false, ...rest }: { label: string; error?: string; span?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`flex flex-col gap-2 ${span ? 'sm:col-span-2' : ''}`}>
      <span className={`field-label ${error ? '!text-error' : ''}`}>{label}</span>
      <input className="field" aria-invalid={Boolean(error)} {...rest} />
      {error && <span className="text-[13px] text-error">{error}</span>}
    </label>
  );
}

export function Checkout({ cancelled }: { cancelled: boolean }) {
  const { ready, items, subtotal, giftWrap, giftMessage } = useStore();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [f, setF] = useState<Form>({ email: '', phone: '', newsletter: false, first_name: '', last_name: '', street: '', postal_code: '', city: '', country: 'NL', shipping: 'standaard' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [code, setCode] = useState('');
  const [promo, setPromo] = useState<{ id: string; label: string; discount: number } | null>(null);
  const [promoMsg, setPromoMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState(cancelled ? 'De betaling is afgebroken. U kunt het opnieuw proberen.' : '');

  useEffect(() => {
    try { const s = sessionStorage.getItem(STORAGE); if (s) setF((x) => ({ ...x, ...JSON.parse(s) })); } catch { /* */ }
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(STORAGE, JSON.stringify(f)); } catch { /* */ }
  }, [f]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));
  const method = shippingMethods.find((m) => m.id === f.shipping)!;
  const shipping = method.price(subtotal);
  const discount = promo ? Math.min(promo.discount, subtotal) : 0;
  const total = subtotal - discount + shipping;
  const deliveryDate = useMemo(() => dateLong(addWorkdays(new Date(), 3)), []);

  function validate(s: number) {
    const e: Record<string, string> = {};
    if (s === 1) {
      if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Vul een geldig e-mailadres in';
      if (f.phone && !/^[+\d\s()-]{8,}$/.test(f.phone)) e.phone = 'Vul een geldig telefoonnummer in';
    }
    if (s === 2) {
      if (!f.first_name.trim()) e.first_name = 'Vul uw voornaam in';
      if (!f.last_name.trim()) e.last_name = 'Vul uw achternaam in';
      if (f.shipping !== 'ophalen') {
        if (!/\d/.test(f.street)) e.street = 'Vul straat en huisnummer in';
        if (!postal[f.country]?.test(f.postal_code.trim())) e.postal_code = 'Vul een geldige postcode in';
        if (!f.city.trim()) e.city = 'Vul uw plaats in';
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const next = (s: 1 | 2) => { if (validate(s)) { setStep((s + 1) as 2 | 3); window.scrollTo({ top: 0, behavior: 'smooth' }); } };

  async function applyCode() {
    setPromoMsg('');
    if (!code.trim()) return;
    const r = await fetch('/api/promo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, subtotal }) });
    const j = await r.json();
    if (j.ok) { setPromo({ id: j.id, label: j.label, discount: j.discount }); setPromoMsg(''); }
    else { setPromo(null); setPromoMsg(j.message ?? 'Deze code is niet geldig'); }
  }

  async function pay() {
    setBusy(true); setPayError('');
    try {
      const r = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ slug: i.slug, color: i.color, stems: i.stems, vase: i.vase, quantity: i.quantity })),
          customer: f,
          gift: { wrap: giftWrap, message: giftMessage },
          promotion_code: promo?.id ?? null,
        }),
      });
      const j = await r.json();
      if (j.url) { window.location.href = j.url; return; }
      setPayError(j.message ?? 'Er ging iets mis bij het starten van de betaling.');
    } catch {
      setPayError('Geen verbinding. Controleer uw internet en probeer het opnieuw.');
    }
    setBusy(false);
  }

  if (!ready) return <div className="wrap min-h-[60vh]" aria-busy />;
  if (items.length === 0) {
    return (
      <div className="wrap flex min-h-[50vh] flex-col items-start justify-center gap-6 py-20">
        <h1 className="h3">Uw collectie is leeg</h1>
        <Link href="/collectie" className="btn btn-primary">Ontdek de collectie</Link>
      </div>
    );
  }

  const steps = ['Gegevens', 'Bezorging', 'Betaling'];

  return (
    <div className="wrap grid items-start gap-12 pb-28 pt-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-20 lg:pt-12">
      <div className="flex flex-col gap-12">
        <ol className="flex flex-wrap gap-x-10 gap-y-3 label">
          {steps.map((s, n) => {
            const idx = n + 1;
            const done = idx < step;
            const cur = idx === step;
            return (
              <li key={s}>
                <button type="button" disabled={!done} onClick={() => setStep(idx as 1 | 2 | 3)} className={`flex items-center gap-[10px] ${cur ? '' : 'text-muted'}`} aria-current={cur ? 'step' : undefined}>
                  <span className={`flex h-6 w-6 items-center justify-center ${cur ? 'bg-[var(--btn-bg)] text-[var(--btn-fg)]' : done ? 'border border-muted' : 'border border-line'}`}>
                    {done ? <Icon name="check" size={14} /> : idx}
                  </span>
                  {s}
                </button>
              </li>
            );
          })}
        </ol>

        {step === 1 && (
          <section className="flex flex-col gap-5">
            <h1 className="h4">Uw gegevens</h1>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="E-mailadres" type="email" autoComplete="email" value={f.email} onChange={set('email')} error={errors.email} span />
              <Field label="Telefoon (voor de bezorger)" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} error={errors.phone} span />
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" className="sr-only" checked={f.newsletter} onChange={set('newsletter')} />
              <span className="check" data-on={f.newsletter}>{f.newsletter && <Icon name="check" size={16} />}</span>
              Inschrijven voor het Seizoensbericht
            </label>
            <div className="flex justify-end pt-4">
              <button type="button" className="btn btn-primary px-12" onClick={() => next(1)}>Door naar bezorging</button>
            </div>
          </section>
        )}

        {step === 2 && (
          <>
            <section className="flex flex-col gap-5">
              <h1 className="h4">{f.shipping === 'ophalen' ? 'Uw naam' : 'Bezorgadres'}</h1>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Voornaam" autoComplete="given-name" value={f.first_name} onChange={set('first_name')} error={errors.first_name} />
                <Field label="Achternaam" autoComplete="family-name" value={f.last_name} onChange={set('last_name')} error={errors.last_name} />
                {f.shipping !== 'ophalen' && (
                  <>
                    <Field label="Straat en huisnummer" autoComplete="street-address" value={f.street} onChange={set('street')} error={errors.street} span />
                    <Field label="Postcode" autoComplete="postal-code" value={f.postal_code} onChange={set('postal_code')} error={errors.postal_code} />
                    <Field label="Plaats" autoComplete="address-level2" value={f.city} onChange={set('city')} error={errors.city} />
                    <label className="flex flex-col gap-2 sm:col-span-2">
                      <span className="field-label">Land</span>
                      <span className="relative">
                        <select className="field pr-10" value={f.country} onChange={set('country')} autoComplete="country">
                          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                        </select>
                        <Icon name="chevron" className="pointer-events-none absolute right-4 top-4" />
                      </span>
                    </label>
                  </>
                )}
              </div>
            </section>
            <section className="flex flex-col gap-5">
              <h2 className="h4">Bezorgmoment</h2>
              <div className="flex flex-col gap-2" role="radiogroup">
                {shippingMethods.map((m) => {
                  const on = f.shipping === m.id;
                  const price = m.price(subtotal);
                  return (
                    <button key={m.id} type="button" role="radio" aria-checked={on} onClick={() => setF((x) => ({ ...x, shipping: m.id }))}
                      className={`grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-4 border px-6 py-5 text-left transition-colors ${on ? 'border-outline' : 'border-line hover:border-outline'}`}>
                      <span className="radio" data-on={on} />
                      <span className="flex flex-col gap-1">
                        <span className="text-[15px]">{m.name}</span>
                        <span className="text-[13px] text-muted">{m.id === 'standaard' ? `${deliveryDate} · ${m.note}` : m.note}</span>
                      </span>
                      <span className="text-[15px]">{price ? euro(price) : 'Kosteloos'}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <button type="button" className="u-link text-[13px]" onClick={() => setStep(1)}>← Terug naar gegevens</button>
              <button type="button" className="btn btn-primary px-12" onClick={() => next(2)}>Door naar betaling</button>
            </div>
          </>
        )}

        {step === 3 && (
          <section className="flex flex-col gap-8">
            <h1 className="h4">Betaling</h1>
            <dl className="grid gap-6 border-t border-line pt-6 text-[15px] sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <dt className="label text-muted">Contact</dt>
                <dd>{f.email}{f.phone && <><br />{f.phone}</>}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="label text-muted">{f.shipping === 'ophalen' ? 'Ophalen' : 'Bezorgen'}</dt>
                <dd>
                  {f.first_name} {f.last_name}<br />
                  {f.shipping === 'ophalen' ? 'Atelier Amsterdam · vanaf morgen' : <>{f.street}<br />{f.postal_code} {f.city}, {countries.find((c) => c.code === f.country)?.name}</>}
                  <br /><span className="text-muted">{method.name}</span>
                </dd>
              </div>
            </dl>
            <div className="flex flex-col gap-3 bg-surface p-6 text-[14px] text-fg2">
              <div className="flex items-center gap-3"><Icon name="lock" />U rondt de betaling af in de beveiligde omgeving van Stripe.</div>
              <div className="pl-8">iDEAL, Bancontact, Visa, Mastercard, American Express en Klarna.</div>
            </div>
            {payError && <p role="alert" className="text-[14px] text-error">{payError}</p>}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <button type="button" className="u-link text-[13px]" onClick={() => setStep(2)}>← Terug naar bezorging</button>
              <button type="button" className="btn btn-primary px-12" disabled={busy} onClick={pay}>
                {busy ? 'Even geduld…' : `Betaal ${euro(total)}`}
              </button>
            </div>
          </section>
        )}
      </div>

      <aside className="flex flex-col gap-6 bg-surface p-8 md:p-10 lg:sticky lg:top-10">
        <h2 className="label">Uw bestelling · {items.reduce((n, i) => n + i.quantity, 0)}</h2>
        {items.map((it) => (
          <div key={it.key} className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-4">
            <div className="relative aspect-[3/4]"><ImageBox src={it.image} alt={it.name} className="absolute inset-0" variant="surface" sizes="72px" /></div>
            <div className="flex flex-col gap-1">
              <span className="font-display text-[20px] leading-tight">{it.name}{it.quantity > 1 ? ` × ${it.quantity}` : ''}</span>
              <span className="text-[13px] text-muted">{it.variant || it.material_label}</span>
            </div>
            <span className="text-[15px] price">{euro(it.unit_price * it.quantity)}</span>
          </div>
        ))}
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <label htmlFor="code" className="sr-only">Cadeaukaart of code</label>
            <input id="code" className="field flex-1" placeholder="Cadeaukaart of code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && applyCode()} />
            <button type="button" onClick={applyCode} className="btn btn-secondary h-[52px] px-5">Toepassen</button>
          </div>
          {promoMsg && <span className="text-[13px] text-error">{promoMsg}</span>}
        </div>
        <div className="flex flex-col gap-3 border-t border-line pt-5 text-[15px]">
          <div className="flex justify-between"><span>Subtotaal</span><span className="price">{euro(subtotal)}</span></div>
          {promo && (
            <div className="flex justify-between">
              <span className="flex items-center gap-2">{promo.label}<button type="button" aria-label="Code verwijderen" onClick={() => { setPromo(null); setCode(''); }}><Icon name="close" size={14} /></button></span>
              <span className="price">− {euro(discount)}</span>
            </div>
          )}
          <div className="flex justify-between"><span>Bezorging</span><span>{shipping ? euro(shipping) : 'Kosteloos'}</span></div>
          {giftWrap && <div className="flex justify-between"><span>Geschenkverpakking</span><span>Kosteloos</span></div>}
        </div>
        <div className="flex items-baseline justify-between border-t border-outline pt-5">
          <span className="font-display text-[28px]">Totaal</span><span className="text-[22px] price">{euro(total)}</span>
        </div>
        <span className="-mt-4 text-[13px] text-muted">Inclusief 21% btw</span>
      </aside>
    </div>
  );
}
