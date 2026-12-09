'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Monogram, Wordmark } from './Wordmark';
import { useStore } from './StoreProvider';
import { ThemeToggle } from './ThemeToggle';
import { VisualizerNavLink } from './visualizer/VisualizerCta';

export const mainNav = [
  { href: '/collectie/zijden-bloemen', label: 'Zijden bloemen', short: 'Bloemen', match: ['/collectie/zijden-bloemen'] },
  { href: '/collectie/vazen', label: 'Vazen & Schalen', short: 'Vazen', match: ['/collectie/vazen', '/collectie/schalen-displays'] },
  { href: '/collectie/seizoenscollectie', label: 'Seizoen', short: 'Seizoen', match: ['/collectie/seizoenscollectie', '/collectie/herfst-mmxxvi'] },
  { href: '/collectie/botanicals', label: 'Botanicals', short: 'Botanicals', match: ['/collectie/botanicals'] },
  { href: '/zakelijk', label: 'Zakelijk', short: 'Zakelijk', match: ['/zakelijk'] },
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

export function Header({ variant = 'default' }: { variant?: 'default' | 'checkout' }) {
  const pathname = usePathname();
  const { count, wishlist } = useStore();
  const [compact, setCompact] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 260);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setMenu(false); }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = menu ? 'hidden' : '';
  }, [menu]);

  const active = (m: string[]) => m.some((p) => pathname.startsWith(p));

  if (variant === 'checkout') {
    return (
      <header className="wrap grid grid-cols-[1fr_auto_1fr] items-center gap-4 whitespace-nowrap border-b border-line py-5 md:py-7">
        <Link href="/winkelmand" className="nav-link"><span className="hidden sm:inline">← Terug naar collectie</span><span className="sm:hidden">←</span></Link>
        <Link href="/" aria-label="Vera & Valeur — home"><Wordmark size={32} className="hidden md:inline" /><Wordmark size={20} className="md:hidden" /></Link>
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

      {/* Header · standaard (5f-02/03) */}
      <header className="wrap hidden grid-cols-[1fr_auto_1fr] items-center gap-x-8 whitespace-nowrap border-b border-line py-7 lg:grid">
        <nav aria-label="Hoofdmenu" className="flex gap-6">
          {mainNav.map((n) => (
            <Link key={n.href} href={n.href} className={`nav-link pb-1 border-b ${active(n.match) ? 'border-fg' : 'border-transparent hover:border-line'}`}>
              {n.label}
            </Link>
          ))}
          <VisualizerNavLink active={pathname.startsWith('/visualizer')} variant="desktop" />
        </nav>
        <Link href="/" aria-label="Vera & Valeur — home"><Wordmark size={32} /></Link>
        <div className="flex justify-end gap-7 nav-link">
          <button onClick={() => setSearch(true)} className="hover:text-accent">Zoeken</button>
          <Link href="/account" className="hover:text-accent">Account</Link>
          <Link href="/verlanglijst" className="hover:text-accent">Verlanglijst{wishlist.length ? ` (${wishlist.length})` : ''}</Link>
          <Link href="/winkelmand" className="hover:text-accent">Collectie ({count})</Link>
        </div>
      </header>

      {/* Mobiel (5f-04 rechts) */}
      <header className="wrap grid h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-line lg:hidden">
        <div className="flex gap-4">
          <button aria-label="Menu" onClick={() => setMenu(true)}><Icon name="menu" size={24} /></button>
          <button aria-label="Zoeken" onClick={() => setSearch(true)}><Icon name="search" size={22} /></button>
        </div>
        <Link href="/" aria-label="Vera & Valeur — home"><Wordmark size={20} /></Link>
        <Link href="/winkelmand" aria-label={`Collectie, ${count} stukken`} className="flex items-center justify-end gap-[6px]">
          <Icon name="bag" size={24} />{count > 0 && <span className="text-[13px]">{count}</span>}
        </Link>
      </header>

      {/* Compact bij scrollen (5f-04 links) */}
      <div
        className={`fixed inset-x-0 top-0 z-50 hidden h-16 grid-cols-[1fr_auto_1fr] items-center bg-surface px-6 whitespace-nowrap shadow-[0_10px_30px_-20px_rgba(0,0,0,.4)] transition-transform duration-300 lg:grid ${compact ? 'translate-y-0' : '-translate-y-full'}`}
        aria-hidden={!compact}
      >
        <nav className="flex gap-6 text-[13px]">
          {mainNav.slice(0, 4).map((n) => <Link key={n.href} href={n.href} tabIndex={compact ? 0 : -1} className="hover:text-accent">{n.short}</Link>)}
          <VisualizerNavLink variant="compact" tabIndex={compact ? 0 : -1} />
        </nav>
        <Link href="/" aria-label="Home" tabIndex={compact ? 0 : -1}><Monogram size={22} /></Link>
        <div className="flex justify-end gap-5">
          <button aria-label="Zoeken" tabIndex={compact ? 0 : -1} onClick={() => setSearch(true)}><Icon name="search" /></button>
          <Link href="/account" aria-label="Account" tabIndex={compact ? 0 : -1}><Icon name="account" /></Link>
          <Link href="/winkelmand" aria-label="Collectie" tabIndex={compact ? 0 : -1} className="flex items-center gap-[6px]"><Icon name="bag" />{count > 0 && <span className="text-[13px]">{count}</span>}</Link>
        </div>
      </div>

      {/* Mobiel menu */}
      {menu && (
        <div className="fixed inset-0 z-[65] flex flex-col bg-bg fade-in lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="wrap grid h-16 grid-cols-[1fr_auto_1fr] items-center border-b border-line">
            <button aria-label="Sluiten" onClick={() => setMenu(false)}><Icon name="close" size={24} /></button>
            <Wordmark size={20} />
            <span />
          </div>
          <nav className="wrap flex flex-col py-6">
            {mainNav.map((n) => (
              <Link key={n.href} href={n.href} className="flex items-center justify-between border-b border-line py-5 font-display text-[30px]">
                {n.label}<Icon name="continue" />
              </Link>
            ))}
            <Link href="/collectie/schalen-displays" className="flex items-center justify-between border-b border-line py-5 font-display text-[30px]">Schalen &amp; displays<Icon name="continue" /></Link>
            <Link href="/collectie" className="flex items-center justify-between border-b border-line py-5 font-display text-[30px]">Alle stukken<Icon name="continue" /></Link>
            <Link href="/journal" className="flex items-center justify-between border-b border-line py-5 font-display text-[30px]">Journal<Icon name="continue" /></Link>
            <VisualizerNavLink variant="mobile" />
          </nav>
          <div className="wrap mt-auto flex flex-col gap-4 pb-10 text-[15px]">
            <Link href="/atelier" className="flex items-center gap-3"><Icon name="calendar" />Atelier op afspraak</Link>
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
