import Link from 'next/link';
import { Icon } from './Icon';
import { Newsletter } from './Newsletter';
import { ThemeToggle } from './ThemeToggle';
import { Wordmark } from './Wordmark';

const cols = [
  { title: 'Winkel', links: [['Zijden bloemen', '/collectie/zijden-bloemen'], ['Botanicals', '/collectie/botanicals'], ['Vazen & Schalen', '/collectie/vazen'], ['Alle stukken', '/collectie']] },
  { title: 'Zakelijk', links: [['Botanische wanden', '/zakelijk#maken'], ['Hospitality', '/zakelijk#maken'], ['Seizoensabonnement', '/zakelijk#maken'], ['Offerte', '/zakelijk#offerte']] },
  { title: 'Huis', links: [['Het atelier', '/over-ons'], ['Journal', '/journal'], ['Interieurprojecten', '/zakelijk']] },
  { title: 'Service', links: [['Bezorging & retour', '/service/bezorging-retour'], ['Verzorging', '/service/verzorging'], ['Afspraak', '/atelier'], ['Contact', '/atelier#contact']] },
];

/** Footer · volledig (5f-11) */
export function FooterFull() {
  return (
    <footer className="band wrap flex flex-col gap-16 pb-10 pt-20 md:gap-20 md:pt-24" style={{ borderTop: '1px solid var(--band-line)' }}>
      <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))]">
        <div className="flex max-w-[440px] flex-col gap-5 md:col-span-2 lg:col-span-1">
          <h2 className="h4"><span>Het </span><i>Seizoensbericht</i></h2>
          <p className="body-sm text-band-muted">Vier keer per jaar: de nieuwe collectie, eerder dan iedereen.</p>
          <Newsletter tone="band" source="footer" />
        </div>
        {cols.map((c) => (
          <div key={c.title} className="flex flex-col gap-[14px] text-[15px]">
            <h3 className="label text-band-accent">{c.title}</h3>
            {c.links.map(([label, href]) => <Link key={label} href={href} className="hover:text-band-accent">{label}</Link>)}
          </div>
        ))}
      </div>
      <div className="flex flex-col justify-between gap-8 pt-8 md:flex-row md:items-end" style={{ borderTop: '1px solid var(--band-line)' }}>
        <Wordmark size={56} tracking=".06em" ampClass="text-band-accent" className="!text-[36px] sm:!text-[56px]" />
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4 text-[13px] text-band-muted">
          <span className="flex gap-4">
            <a href="https://instagram.com" aria-label="Instagram" className="hover:text-band-fg"><Icon name="instagram" /></a>
            <a href="mailto:atelier@veraetvaleur.nl" aria-label="E-mail" className="hover:text-band-fg"><Icon name="mail" /></a>
          </span>
          <span>© MMXXVI Vera &amp; Valeur</span>
          <span>Nederlands · EUR</span>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}

/** Footer · compact (5f-12) */
export function FooterCompact() {
  return (
    <footer className="band wrap flex flex-col justify-between gap-6 py-12 md:flex-row md:items-center" style={{ borderTop: '1px solid var(--band-line)' }}>
      <Link href="/" aria-label="Home"><Wordmark size={32} ampClass="text-band-accent" /></Link>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-[13px] text-band-muted">
        <Link href="/service/bezorging-retour" className="hover:text-band-fg">Bezorging &amp; retour</Link>
        <Link href="/service/verzorging" className="hover:text-band-fg">Verzorging</Link>
        <Link href="/zakelijk" className="hover:text-band-fg">Zakelijk</Link>
        <Link href="/atelier#contact" className="hover:text-band-fg">Contact</Link>
        <span>© MMXXVI Vera &amp; Valeur</span>
        <ThemeToggle />
      </div>
    </footer>
  );
}

/** Footer in het afrekenproces (3m) */
export function FooterCheckout() {
  return (
    <footer className="wrap flex flex-col justify-between gap-3 border-t border-line py-8 text-[13px] text-muted sm:flex-row">
      <span>© MMXXVI Vera &amp; Valeur</span>
      <span className="flex flex-wrap gap-x-8 gap-y-2">
        <Link href="/service/voorwaarden" className="hover:text-fg">Voorwaarden</Link>
        <Link href="/service/privacy" className="hover:text-fg">Privacy</Link>
        <a href="tel:+31200000000" className="hover:text-fg">Hulp nodig? +31 20 000 00 00</a>
      </span>
    </footer>
  );
}
