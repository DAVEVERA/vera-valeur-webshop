import Link from 'next/link';
import { Suspense } from 'react';
import { getCategories, getCategoryCounts, getProducts } from '@/lib/data';
import { Collection } from './Collection';
import { FooterCompact } from './Footer';

export const collectionMeta: Record<string, { title: string; heading: string; intro: string }> = {
  all: { title: 'Alle stukken', heading: 'Alle *stukken*', intro: 'Zijden bloemen, duurzame botanicals en de vazen, schalen en displays die ze verdienen. Elk stuk met de hand afgewerkt in ons atelier.' },
  'zijden-bloemen': { title: 'Zijden bloemen', heading: 'Zijden *bloemen*', intro: 'Blad voor blad gevormd uit zijde en met de hand geverfd in Amsterdam. Kleurvast, zonder water, seizoenen lang in bloei.' },
  botanicals: { title: 'Botanicals', heading: '*Botanicals*', intro: 'Geconserveerde en gedroogde takken, varens en mossen: de lucht en beweging in elke compositie.' },
  vazen: { title: 'Vazen', heading: '*Vazen*', intro: 'Mondgeblazen glas, rookglas en travertin, in kleine oplagen gemaakt door de makers met wie wij werken.' },
  'schalen-displays': { title: 'Schalen & displays', heading: 'Schalen &amp; *displays*', intro: 'Handgevormde keramiek, travertin en messing — om een compositie te dragen of als stuk op zichzelf.' },
  seizoenscollectie: { title: 'Seizoenscollectie', heading: 'Seizoens*collectie*', intro: 'Tijdelijke composities voor lente, herfst en kerst. Kleurvast, vol warmte en met zorg samengesteld voor elk moment van het jaar.' },
  'herfst-mmxxvi': { title: 'Herfst MMXXVI', heading: 'Herfst *MMXXVI*', intro: 'Rozen, rook en travertin. Een gelimiteerde editie van 120 composities voor het seizoen.' },
};

function Heading({ text }: { text: string }) {
  const html = text.replace('&amp;', '&').split(/(\*[^*]+\*)/g);
  return <>{html.map((p, i) => (p.startsWith('*') ? <i key={i}>{p.slice(1, -1)}</i> : <span key={i}>{p}</span>))}</>;
}

export async function CollectionPage({ slug }: { slug: string }) {
  const [products, categories, counts] = await Promise.all([getProducts(), getCategories(), getCategoryCounts()]);
  const meta = collectionMeta[slug] ?? collectionMeta.all;
  const list =
    slug === 'all' ? products
      : slug === 'herfst-mmxxvi' ? products.filter((p) => p.collection === 'herfst-mmxxvi')
        : products.filter((p) => p.category === slug);

  const tabs = [
    { href: '/collectie', label: 'Alle stukken', count: counts.all, on: slug === 'all' },
    ...categories.map((c) => ({ href: `/collectie/${c.slug}`, label: c.name, count: counts[c.slug] ?? 0, on: slug === c.slug })),
  ];

  return (
    <>
      {/* Hero · paginatitel (5f-07) */}
      <section className="wrap grid items-end gap-6 pb-12 pt-10 md:grid-cols-2 md:gap-16">
        <div className="flex flex-col gap-5">
          <nav aria-label="Kruimelpad" className="flex gap-[10px] text-[13px] text-muted">
            <Link href="/" className="hover:text-fg">Home</Link><span>/</span>
            <Link href="/collectie" className="hover:text-fg">Collecties</Link><span>/</span>
            <span className="text-fg">{meta.title}</span>
          </nav>
          <div className="flex flex-wrap items-baseline gap-4">
            <h1 className="h1"><Heading text={meta.heading} /></h1>
            <span className="tag tag-soft">{list.length} {list.length === 1 ? 'stuk' : 'stukken'}</span>
          </div>
        </div>
        <p className="body-lg max-w-[520px] text-fg2 text-pretty md:justify-self-end">{meta.intro}</p>
      </section>

      {/* Alleen op het overzicht (/collectie). Op een categoriepagina herhaalde
          deze balk de dropdown in de header; die draagt nu de aantallen. Hier
          blijft hij staan als volledige index — ook voor de collecties die
          (nog) geen plek in het hoofdmenu hebben. */}
      {slug === 'all' && (
        <nav aria-label="Categorieën" className="wrap no-scrollbar flex gap-9 overflow-x-auto whitespace-nowrap border-b border-line nav-link">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} aria-current={t.on ? 'page' : undefined} className={`-mb-px py-4 ${t.on ? 'border-b-2 border-fg font-medium' : 'hover:text-accent'}`}>
              {t.label} <span className="font-normal text-muted">{t.count}</span>
            </Link>
          ))}
          <Link href="/collectie/herfst-mmxxvi" className="-mb-px py-4 text-accent">Herfst MMXXVI</Link>
        </nav>
      )}

      <Suspense>
        <Collection products={list} total={list.length} />
      </Suspense>
      <FooterCompact />
    </>
  );
}
