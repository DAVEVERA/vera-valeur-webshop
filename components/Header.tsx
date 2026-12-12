'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Medallion } from './Medallion';
import { useStore } from './StoreProvider';
import { ThemeToggle } from './ThemeToggle';
import { VisualizerNavLink } from './visualizer/VisualizerCta';

export type CategoryCounts = Record<string, number>;

export type NavSubItem = {
  href: string;
  label: string;
  note?: string;
  /** Sleutel in de aantallen-tabel; toont het aantal stukken achter het label. */
  slug?: string;
};

export type NavItem = {
  href: string;
  label: string;
  /** Korte variant voor de compacte balk bij scrollen. */
  short: string;
  /** Padprefixen die deze hoofdcategorie als actief markeren. */
  match: string[];
  /** Subitems in het uitklapmenu. Leeg = geen dropdown. */
  items?: NavSubItem[];
};

/**
 * Hoofdcategorieën (nav-titel) met subitems in de dropdown eronder.
 *
 * De dropdown is op collectiepagina's de enige categorienavigatie — de
 * tabbalk daar is vervallen omdat hij dezelfde links herhaalde. Daarom staan
 * de aantallen nu hier.
 */
export const mainNav: NavItem[] = [
  {
    href: '/collectie/zijden-bloemen',
    label: 'Zijden bloemen',
    short: 'Bloemen',
    match: ['/collectie/zijden-bloemen', '/collectie/botanicals'],
    items: [
      { href: '/collectie/zijden-bloemen', label: 'Zijden bloemen', slug: 'zijden-bloemen', note: 'Met de hand geverfd in Amsterdam' },
      { href: '/collectie/botanicals', label: 'Botanicals', slug: 'botanicals', note: 'Geconserveerde takken, varens en mos' },
      { href: '/collectie', label: 'Alle stukken', slug: 'all' },
    ],
  },
  {
    href: '/collectie/vazen',
    label: 'Vazen & Schalen',
    short: 'Vazen',
    match: ['/collectie/vazen', '/collectie/schalen-displays'],
    items: [
      { href: '/collectie/vazen', label: 'Vazen', slug: 'vazen', note: 'Mondgeblazen glas, rookglas en travertin' },
      { href: '/collectie/schalen-displays', label: 'Schalen & displays', slug: 'schalen-displays', note: 'Handgevormde keramiek en messing' },
      { href: '/collectie', label: 'Alle stukken', slug: 'all' },
    ],
  },
  {
    href: '/zakelijk',
    label: 'Zakelijk',
    short: 'Zakelijk',
    match: ['/zakelijk'],
    items: [
      { href: '/zakelijk#maken', label: 'Botanische wanden' },
      { href: '/zakelijk#maken', label: 'Hospitality' },
      { href: '/zakelijk#maken', label: 'Seizoensabonnement' },
      { href: '/zakelijk#offerte', label: 'Offerte aanvragen' },
    ],
  },
];

function SearchOverlay({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] bg-bg fade-in" role="dialog" aria-modal="true" aria-label="Zoeken">
      <div className="wrap flex justify-end pt-7">
        <button onClick={onClose} aria-label="Sluiten" className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--btn-bg)] text-[var(--btn-fg)]">
          <Icon name="close" size={18} />
        </button>
      </div>
      <form
        className="wrap mx-auto mt-[12vh] max-w-[960px]"
        onSubmit={(e) => {
          e.preventDefault();
          const q = ref.current?.value.trim();
          if (q) { router.push(`/zoeken?q=${encodeURIComponent(q)}`); onClose(); }
        }}
      >
        <label className="label text-muted" htmlFor="q">Zoeken in de collectie</label>
        <div className="mt-4 flex items-center gap-4 border-b border-fg">
          <Icon name="search" size={28} />
          <input id="q" ref={ref} name="q" placeholder="Pioen, vaas, travertin…" className="h-20 w-full bg-transparent font-display text-[36px] outline-none placeholder:text-faint md:text-[48px]" />
        </div>
      </form>
    </div>
  );
}

/**
 * Zoeken, account, verlanglijst en winkelmand als iconenrij.
 * Bewust pictogrammen in plaats van tekst: dat scheelt ruim de helft aan
 * breedte, waardoor de navigatie gecentreerd onder het medaillon past zonder
 * ertegenaan te lopen. Elk doel is 44 x 44.
 */
function UtilityBar({
  onSearch,
  wishCount,
  cartCount,
  compact = false,
  tabIndex,
}: {
  onSearch: () => void;
  wishCount: number;
  cartCount: number;
  compact?: boolean;
  tabIndex?: number;
}) {
  const cls = 'relative flex h-11 w-11 items-center justify-center transition-colors hover:text-accent';
  const badge =
    'absolute right-[3px] top-[5px] min-w-[16px] rounded-full bg-[var(--btn-bg)] px-[4px] text-center text-[10px] font-medium leading-[16px] text-[var(--btn-fg)]';
  return (
    <div className={`flex items-center justify-end ${compact ? 'gap-0' : 'gap-1'}`}>
      <button type="button" aria-label="Zoeken" tabIndex={tabIndex} onClick={onSearch} className={cls}>
        <Icon name="search" size={20} weight="bold" />
      </button>
      <Link href="/account" aria-label="Account" tabIndex={tabIndex} className={cls}>
        <Icon name="account" size={20} weight="bold" />
      </Link>
      <Link
        href="/verlanglijst"
        aria-label={wishCount ? `Verlanglijst, ${wishCount} stuks` : 'Verlanglijst'}
        tabIndex={tabIndex}
        className={cls}
      >
        <Icon name="heart" size={20} weight="bold" />
        {wishCount > 0 && <span className={badge}>{wishCount}</span>}
      </Link>
      <Link
        href="/winkelmand"
        aria-label={`Collectie, ${cartCount} ${cartCount === 1 ? 'stuk' : 'stukken'}`}
        tabIndex={tabIndex}
        className={cls}
      >
        <Icon name="bag" size={20} weight="bold" />
        {cartCount > 0 && <span className={badge}>{cartCount}</span>}
      </Link>
    </div>
  );
}

/** Eén hoofdcategorie in de desktopbalk, met uitklappaneel voor de subitems. */
function NavCategory({
  item,
  active,
  open,
  counts,
  onOpen,
  onClose,
}: {
  item: NavItem;
  active: boolean;
  open: boolean;
  counts?: CategoryCounts;
  onOpen: () => void;
  onClose: () => void;
}) {
  const panelId = useId();
  const hasItems = !!item.items?.length;

  return (
    <li
      className="relative"
      onMouseEnter={hasItems ? onOpen : undefined}
      onMouseLeave={hasItems ? onClose : undefined}
      onFocus={hasItems ? onOpen : undefined}
      onBlur={hasItems ? (e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) onClose(); } : undefined}
    >
      <Link
        href={item.href}
        aria-current={active ? 'page' : undefined}
        aria-haspopup={hasItems || undefined}
        aria-expanded={hasItems ? open : undefined}
        aria-controls={hasItems ? panelId : undefined}
        className={`nav-link flex items-center gap-[6px] whitespace-nowrap border-b-2 py-[15px] transition-colors ${
          active ? 'border-fg' : 'border-transparent hover:text-accent'
        }`}
      >
        {item.label}
        {hasItems && (
          <Icon name="chevron" size={13} weight="bold" className={`mt-px transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        )}
      </Link>

      {hasItems && (
        <div
          id={panelId}
          hidden={!open}
          className="absolute left-1/2 top-full z-[60] w-max min-w-[260px] max-w-[360px] -translate-x-1/2 border border-line bg-surface p-2 shadow-[0_24px_48px_-32px_rgba(0,0,0,.45)] fade-in"
        >
          <ul className="flex flex-col">
            {item.items!.map((sub) => (
              <li key={`${sub.href}-${sub.label}`}>
                <Link
                  href={sub.href}
                  tabIndex={open ? 0 : -1}
                  className="flex flex-col gap-[2px] px-4 py-[11px] text-[14px] leading-[1.35] transition-colors hover:bg-bg hover:text-accent"
                >
                  <span>
                    {sub.label}
                    {sub.slug && counts?.[sub.slug] !== undefined && (
                      <span className="ml-[6px] text-muted">{counts[sub.slug]}</span>
                    )}
                  </span>
                  {sub.note && <span className="text-[12px] leading-[1.4] text-muted">{sub.note}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

export function Header({
  variant = 'default',
  counts,
}: {
  variant?: 'default' | 'checkout';
  /** Aantal stukken per categorie, voor de dropdown. Server-side opgehaald. */
  counts?: CategoryCounts;
}) {
  const pathname = usePathname();
  const { count, wishlist } = useStore();
  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();

  const openPanel = useCallback((href: string) => {
    clearTimeout(closeTimer.current);
    setOpen(href);
  }, []);
  const closePanel = useCallback(() => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(null), 120);
  }, []);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 260);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  useEffect(() => { setMenu(false); setOpen(null); }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = menu ? 'hidden' : '';
  }, [menu]);

  const active = (m: string[]) => m.some((p) => pathname.startsWith(p));

  if (variant === 'checkout') {
    return (
      <header className="wrap grid grid-cols-[1fr_auto_1fr] items-center gap-4 whitespace-nowrap border-b border-line py-5 md:py-7">
        <Link href="/winkelmand" className="nav-link"><span className="hidden sm:inline">← Terug naar collectie</span><span className="sm:hidden">←</span></Link>
        <Link href="/" aria-label="Vera & Valeur — home" className="justify-self-center"><Medallion min={44} vw={6} max={56} /></Link>
        <div className="flex items-center justify-end gap-[10px] text-[14px]"><Icon name="lock" size={18} /><span className="hidden sm:inline">Veilig afrekenen</span></div>
      </header>
    );
  }

  return (
    <>
      <div className="band wrap py-3 text-center label" style={{ color: 'var(--topbar-fg)', borderBottom: '1px solid var(--band-line)' }}>
        <span className="hidden md:inline">Kosteloze bezorging in Nederland &amp; België vanaf € 250 · Persoonlijk advies op afspraak</span>
        <span className="md:hidden">Kosteloze bezorging vanaf € 250</span>
      </div>

      {/* ───── Desktop · merkregel: het medaillon krijgt de rij voor zichzelf ─────
           Alle hulplinks zijn naar de navigatiebalk eronder verhuisd, zodat er
           niets naast het beeldmerk staat dat om aandacht vraagt. */}
      <div className="wrap hidden justify-center py-5 lg:flex">
        <Link href="/" aria-label="Vera & Valeur — home" className="block">
          <Medallion min={64} vw={6.6} max={92} />
        </Link>
      </div>

      {/* ───── Desktop · horizontale navigatiebalk met dropdowns ───── */}
      <div className="relative hidden border-b border-line lg:block">
        <div className="wrap grid grid-cols-[1fr_auto_1fr] items-center gap-x-6">
          <span />
          <nav aria-label="Hoofdmenu">
            <ul className="flex flex-wrap items-center justify-center gap-x-9 gap-y-0 xl:gap-x-12">
          {mainNav.map((n) => (
            <NavCategory
              key={n.href}
              item={n}
              active={active(n.match)}
              open={open === n.href}
              counts={counts}
              onOpen={() => openPanel(n.href)}
              onClose={closePanel}
            />
          ))}
          <li className="relative">
            <VisualizerNavLink
              active={pathname.startsWith('/visualizer')}
              variant="desktop"
              className={`nav-link flex items-center whitespace-nowrap border-b-2 py-[15px] transition-colors ${
                pathname.startsWith('/visualizer') ? 'border-fg' : 'border-transparent hover:text-accent'
              }`}
            />
              </li>
            </ul>
          </nav>
          <UtilityBar onSearch={() => setSearch(true)} wishCount={wishlist.length} cartCount={count} />
        </div>
      </div>

      {/* ───── Mobiel · gecentreerd logo, menu en winkelmand ───── */}
      {/* ───── Mobiel · één rij, medaillon in het midden ─────
           Menu en zoeken links, winkelmand rechts. De verlanglijst staat in het
           menu: vier iconen naast een 56 px-medaillon wordt te vol op 375 px. */}
      <header className="wrap grid min-h-[76px] grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-line py-2 lg:hidden">
        <div className="flex">
          <button aria-label="Menu" onClick={() => setMenu(true)} className="flex h-11 w-11 items-center justify-center"><Icon name="menu" size={24} weight="bold" /></button>
          <button aria-label="Zoeken" onClick={() => setSearch(true)} className="flex h-11 w-11 items-center justify-center"><Icon name="search" size={22} weight="bold" /></button>
        </div>
        <Link href="/" aria-label="Vera & Valeur — home" className="justify-self-center">
          <Medallion min={48} vw={13} max={60} />
        </Link>
        <Link href="/winkelmand" aria-label={`Collectie, ${count} ${count === 1 ? 'stuk' : 'stukken'}`} className="relative flex h-11 w-11 items-center justify-self-end items-center justify-center">
          <Icon name="bag" size={24} weight="bold" />
          {count > 0 && (
            <span className="absolute right-0 top-[4px] min-w-[16px] rounded-full bg-[var(--btn-bg)] px-[4px] text-center text-[10px] font-medium leading-[16px] text-[var(--btn-fg)]">{count}</span>
          )}
        </Link>
      </header>

      {/* ───── Compact bij scrollen ───── */}
      <div
        className={`fixed inset-x-0 top-0 z-50 hidden h-[68px] grid-cols-[1fr_auto_1fr] items-center bg-surface px-6 whitespace-nowrap shadow-[0_10px_30px_-20px_rgba(0,0,0,.4)] transition-transform duration-300 lg:grid ${compact ? 'translate-y-0' : '-translate-y-full'}`}
        aria-hidden={!compact}
      >
        <nav aria-label="Snelmenu" className="flex gap-6 text-[13px]">
          {mainNav.map((n) => <Link key={n.href} href={n.href} tabIndex={compact ? 0 : -1} className="hover:text-accent">{n.short}</Link>)}
          <VisualizerNavLink variant="compact" tabIndex={compact ? 0 : -1} />
        </nav>
        {/* 48 px is de ondergrens waarop het zegel nog als V&V leesbaar is. */}
        <Link href="/" aria-label="Home" tabIndex={compact ? 0 : -1} className="justify-self-center">
          <Medallion min={48} vw={3.4} max={48} />
        </Link>
        <UtilityBar
          onSearch={() => setSearch(true)}
          wishCount={wishlist.length}
          cartCount={count}
          compact
          tabIndex={compact ? 0 : -1}
        />
      </div>

      {/* ───── Mobiel menu ───── */}
      {menu && (
        <div className="fixed inset-0 z-[65] flex flex-col overflow-y-auto bg-bg fade-in lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="wrap grid min-h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-line py-3">
            <button aria-label="Sluiten" onClick={() => setMenu(false)}><Icon name="close" size={24} /></button>
            <Medallion min={44} vw={11} max={52} className="justify-self-center" />
            <span />
          </div>
          <nav aria-label="Hoofdmenu" className="wrap flex flex-col py-4">
            {mainNav.map((n) => {
              const isOpen = mobileOpen === n.href;
              const hasItems = !!n.items?.length;
              return (
                <div key={n.href} className="border-b border-line">
                  <div className="flex items-center justify-between gap-3">
                    <Link href={n.href} className="flex-1 py-5 font-display text-[30px] leading-none">{n.label}</Link>
                    {hasItems ? (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${n.label} — subcategorieën ${isOpen ? 'sluiten' : 'tonen'}`}
                        onClick={() => setMobileOpen(isOpen ? null : n.href)}
                        className="-mr-2 flex h-12 w-12 items-center justify-center"
                      >
                        <Icon name="chevron" size={22} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                    ) : (
                      <Icon name="continue" />
                    )}
                  </div>
                  {hasItems && isOpen && (
                    <ul className="flex flex-col gap-1 pb-5 pl-1">
                      {n.items!.map((sub) => (
                        <li key={`${sub.href}-${sub.label}`}>
                          <Link href={sub.href} className="block py-[10px] text-[16px] text-fg2">{sub.label}</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
            <Link href="/collectie" className="flex items-center justify-between border-b border-line py-5 font-display text-[30px]">Alle stukken<Icon name="continue" /></Link>
            <VisualizerNavLink variant="mobile" />
          </nav>
          <div className="wrap mt-auto flex flex-col gap-4 pb-10 pt-6 text-[15px]">
            <Link href="/account" className="flex items-center gap-3"><Icon name="account" />Account</Link>
            <Link href="/verlanglijst" className="flex items-center gap-3"><Icon name="heart" />Verlanglijst</Link>
            <ThemeToggle className="pt-2" />
          </div>
        </div>
      )}

      {search && <SearchOverlay onClose={() => setSearch(false)} />}
    </>
  );
}
