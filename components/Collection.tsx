'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { Product, SeasonSlug } from '@/lib/types';
import { CampaignTile, ProductCard } from './cards';
import { Icon } from './Icon';

const PAGE = 16;

type Filters = {
  seizoen: SeasonSlug[];
  kleur: string[];
  materiaal: string[];
  hoogte: string[];
  prijs: string[];
  direct: boolean;
};

const seasonLabels: Record<SeasonSlug, string> = {
  lente: 'Lente',
  zomer: 'Zomer',
  herfst: 'Herfst',
  winter: 'Winter',
  kerst: 'Kerst',
};

const seasonOrder: SeasonSlug[] = ['lente', 'zomer', 'herfst', 'winter', 'kerst'];

const heights = [
  { id: 'laag', label: 'Tot 30 cm', test: (h: number) => h < 30 },
  { id: 'middel', label: '30 – 60 cm', test: (h: number) => h >= 30 && h <= 60 },
  { id: 'hoog', label: 'Boven 60 cm', test: (h: number) => h > 60 },
];
const prices = [
  { id: 'tot-100', label: 'Tot € 100', test: (c: number) => c < 10000 },
  { id: '100-250', label: '€ 100 – € 250', test: (c: number) => c >= 10000 && c <= 25000 },
  { id: '250-500', label: '€ 250 – € 500', test: (c: number) => c > 25000 && c <= 50000 },
  { id: 'vanaf-500', label: 'Vanaf € 500', test: (c: number) => c > 50000 },
];
const sorts = [
  { id: 'uitgelicht', label: 'Uitgelicht' },
  { id: 'prijs-op', label: 'Prijs oplopend' },
  { id: 'prijs-af', label: 'Prijs aflopend' },
  { id: 'naam', label: 'Naam' },
];

function Dropdown({
  label,
  open,
  onToggle,
  active,
  children,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <button type="button" className="chip" aria-expanded={open} aria-pressed={active} onClick={onToggle}>
        {label} <Icon name="chevron" size={14} />
      </button>
      {open && (
        <div className="absolute left-0 top-[52px] z-30 max-h-[300px] min-w-[220px] overflow-y-auto border border-line bg-bg p-2 shadow-[0_20px_40px_-24px_rgba(0,0,0,.4)]">
          {children}
        </div>
      )}
    </div>
  );
}

function Option({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[44px] w-full items-center gap-3 px-3 py-2 text-left text-[14px] hover:bg-surface"
    >
      <span className="check" data-on={on}>
        {on && <Icon name="check" size={14} />}
      </span>
      {children}
    </button>
  );
}

export function Collection({ products, total }: { products: Product[]; total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const bar = useRef<HTMLDivElement>(null);

  const list = (k: string) => params.get(k)?.split(',').filter(Boolean) ?? [];
  const f: Filters = {
    seizoen: list('seizoen').filter((s): s is SeasonSlug => s in seasonLabels),
    kleur: list('kleur'),
    materiaal: list('materiaal'),
    hoogte: list('hoogte'),
    prijs: list('prijs'),
    direct: params.get('direct') === '1',
  };
  const sort = params.get('sorteer') ?? 'uitgelicht';

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!bar.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  useEffect(() => setShown(PAGE), [params]);

  const update = (k: string, v: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    const q = next.toString();
    router.replace(`${pathname}${q ? `?${q}` : ''}`, { scroll: false });
  };
  const toggle = (k: keyof Omit<Filters, 'direct'>, v: string) => {
    const cur = f[k] as string[];
    update(k, (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(',') || null);
  };

  const availableSeasons = useMemo(() => {
    const counts = new Map<SeasonSlug, number>();
    products.forEach((p) => {
      if (p.season && p.season in seasonLabels) {
        counts.set(p.season, (counts.get(p.season) ?? 0) + 1);
      }
    });
    return seasonOrder
      .filter((s) => (counts.get(s) ?? 0) > 0)
      .map((s) => ({ id: s, label: seasonLabels[s], count: counts.get(s) ?? 0 }));
  }, [products]);

  const colors = useMemo(() => {
    const m = new Map<string, string>();
    products.forEach((p) => p.colors.forEach((c) => m.set(c.name, c.hex)));
    return [...m];
  }, [products]);
  const materials = useMemo(() => [...new Set(products.map((p) => p.material_type))], [products]);

  const filtered = useMemo(() => {
    let r = products.filter(
      (p) =>
        (!f.seizoen.length || (p.season != null && f.seizoen.includes(p.season))) &&
        (!f.kleur.length || p.colors.some((c) => f.kleur.includes(c.name))) &&
        (!f.materiaal.length || f.materiaal.includes(p.material_type)) &&
        (!f.hoogte.length || heights.some((h) => f.hoogte.includes(h.id) && h.test(p.height_cm))) &&
        (!f.prijs.length || prices.some((x) => f.prijs.includes(x.id) && x.test(p.price))) &&
        (!f.direct || p.stock > 0),
    );
    if (sort === 'prijs-op') r = [...r].sort((a, b) => a.price - b.price);
    if (sort === 'prijs-af') r = [...r].sort((a, b) => b.price - a.price);
    if (sort === 'naam') r = [...r].sort((a, b) => a.name.localeCompare(b.name));
    // uitverkocht achteraan
    return [...r].sort((a, b) => Number(a.stock <= 0) - Number(b.stock <= 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, params]);

  const activeChips = [
    ...f.seizoen.map((v) => ({ k: 'seizoen' as const, v, label: seasonLabels[v] })),
    ...f.materiaal.map((v) => ({ k: 'materiaal' as const, v, label: v })),
    ...f.kleur.map((v) => ({ k: 'kleur' as const, v, label: v })),
    ...f.hoogte.map((v) => ({ k: 'hoogte' as const, v, label: heights.find((h) => h.id === v)?.label ?? v })),
    ...f.prijs.map((v) => ({ k: 'prijs' as const, v, label: prices.find((h) => h.id === v)?.label ?? v })),
  ];
  const visible = filtered.slice(0, shown);
  const tog = (id: string) => setOpen((o) => (o === id ? null : id));

  return (
    <>
      {/* Horizontaal scrollbare seizoens-pills op mobiel (zonder pagina-overflow) */}
      {availableSeasons.length > 0 && (
        <div
          role="group"
          aria-label="Filter op seizoen"
          className="wrap no-scrollbar flex items-center gap-2 overflow-x-auto whitespace-nowrap border-b border-line py-4"
        >
          <button
            type="button"
            aria-pressed={f.seizoen.length === 0}
            onClick={() => update('seizoen', null)}
            className="choice min-h-[44px] shrink-0"
          >
            Alle seizoenen
          </button>
          {availableSeasons.map((s) => {
            const on = f.seizoen.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle('seizoen', s.id)}
                className="choice min-h-[44px] shrink-0 gap-2"
              >
                <span>{s.label}</span>
                <span className={`text-[12px] ${on ? 'opacity-80' : 'text-muted'}`}>{s.count}</span>
              </button>
            );
          })}
        </div>
      )}

      <div ref={bar} className="wrap flex flex-col justify-between gap-5 py-5 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {colors.length > 0 && (
            <Dropdown label="Kleur" open={open === 'kleur'} onToggle={() => tog('kleur')} active={f.kleur.length > 0}>
              {colors.map(([name, hex]) => (
                <Option key={name} on={f.kleur.includes(name)} onClick={() => toggle('kleur', name)}>
                  <span
                    className="swatch-sm"
                    style={{ background: hex, boxShadow: 'inset 0 0 0 1px var(--line)' }}
                  />
                  {name}
                </Option>
              ))}
            </Dropdown>
          )}
          <Dropdown
            label="Materiaal"
            open={open === 'materiaal'}
            onToggle={() => tog('materiaal')}
            active={f.materiaal.length > 0}
          >
            {materials.map((m) => (
              <Option key={m} on={f.materiaal.includes(m)} onClick={() => toggle('materiaal', m)}>
                {m}
              </Option>
            ))}
          </Dropdown>
          <Dropdown
            label="Hoogte"
            open={open === 'hoogte'}
            onToggle={() => tog('hoogte')}
            active={f.hoogte.length > 0}
          >
            {heights.map((h) => (
              <Option key={h.id} on={f.hoogte.includes(h.id)} onClick={() => toggle('hoogte', h.id)}>
                {h.label}
              </Option>
            ))}
          </Dropdown>
          <Dropdown label="Prijs" open={open === 'prijs'} onToggle={() => tog('prijs')} active={f.prijs.length > 0}>
            {prices.map((h) => (
              <Option key={h.id} on={f.prijs.includes(h.id)} onClick={() => toggle('prijs', h.id)}>
                {h.label}
              </Option>
            ))}
          </Dropdown>
          <button
            type="button"
            className="chip"
            aria-pressed={f.direct}
            onClick={() => update('direct', f.direct ? null : '1')}
          >
            {f.direct && <Icon name="check" size={14} />}Direct leverbaar
          </button>
          {activeChips.length > 0 && (
            <>
              <span className="mx-2 hidden h-6 w-px bg-line sm:block" />
              {activeChips.map((c) => (
                <button
                  key={c.k + c.v}
                  type="button"
                  className="chip-on"
                  onClick={() => toggle(c.k, c.v)}
                  aria-label={`Filter ${c.label} verwijderen`}
                >
                  {c.label} <Icon name="close" size={14} />
                </button>
              ))}
              <button
                type="button"
                className="u-link ml-2 text-[13px]"
                onClick={() => router.replace(pathname, { scroll: false })}
              >
                Wis alles
              </button>
            </>
          )}
        </div>
        <div className="flex items-center justify-between gap-6 whitespace-nowrap text-[13px] lg:justify-end">
          <span className="tag tag-soft">
            {filtered.length} {filtered.length === 1 ? 'stuk' : 'stukken'}
          </span>
          <label className="relative flex min-h-[44px] items-center gap-1">
            Sorteer:
            <select
              value={sort}
              onChange={(e) => update('sorteer', e.target.value === 'uitgelicht' ? null : e.target.value)}
              className="cursor-pointer appearance-none bg-transparent pr-5 font-medium outline-none"
            >
              {sorts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <Icon name="chevron" size={14} className="pointer-events-none absolute right-0" />
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="wrap flex flex-col items-start gap-6 pb-28 pt-12">
          <p className="h5">Geen stukken gevonden met deze filters.</p>
          <p className="body-sm text-fg2">
            Pas uw selectie aan of bekijk alle {total} stukken in deze collectie.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => router.replace(pathname, { scroll: false })}
          >
            Wis alle filters
          </button>
        </div>
      ) : (
        <div className="wrap grid grid-cols-1 gap-y-10 pb-20 pt-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7 xl:gap-8">
          {visible.map((p, i) => (
            <Fragment key={p.slug}>
              <ProductCard product={p} priority={i < 3} />
              {i === 2 && filtered.length > 5 && <CampaignTile className="col-span-1 sm:col-span-2" />}
            </Fragment>
          ))}
        </div>
      )}

      {filtered.length > shown && (
        <div className="wrap flex flex-col items-center gap-5 pb-28">
          <div className="h-px w-60 bg-line">
            <div className="h-px bg-fg" style={{ width: `${(shown / filtered.length) * 100}%` }} />
          </div>
          <div className="text-[13px] text-muted">
            {shown} van {filtered.length} stukken
          </div>
          <button
            type="button"
            onClick={() => setShown((s) => s + PAGE)}
            className="btn btn-secondary px-10"
          >
            Toon meer stukken
          </button>
        </div>
      )}
      {filtered.length <= shown && filtered.length > 0 && <div className="pb-16" aria-hidden />}
      <span className="sr-only">{total} stukken in totaal</span>
    </>
  );
}
