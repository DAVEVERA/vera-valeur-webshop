import Link from 'next/link';
import { CategoryCard, ProductCard } from '@/components/cards';
import { FooterFull } from '@/components/Footer';
import { Icon } from '@/components/Icon';
import { ImageBox } from '@/components/ImageBox';
import { getCategories, getCategoryCounts, getProducts } from '@/lib/data';

export const revalidate = 60;

export default async function Home() {
  const [categories, counts, products] = await Promise.all([getCategories(), getCategoryCounts(), getProducts()]);
  const seasonal = products
    .filter((p) => p.category === 'seizoenscollectie' || p.collection === 'herfst-mmxxvi')
    .slice(0, 4);
  const featured = products.slice(0, 8);

  return (
    <>
      {/* Hero · gesplitst (5f-05) */}
      <section className="wrap grid items-end gap-10 pb-20 pt-8 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] md:gap-[72px] md:pb-24 md:pt-12">
        <div className="frame-lg h-[380px] sm:h-[460px] md:h-[720px]">
          <ImageBox
            src="/heroes/hero-sculpturale-vaas-protea-orchidee.png"
            alt="Campagnebeeld herfst MMXXVI — sculpturale vaas met zijden protea en orchideeën"
            caption="campagnebeeld — herfst MMXXVI, sculpturale vaas met zijden bloemen in daglicht"
            className="flex-1 !p-[18px] !text-[12px]"
            sizes="(max-width: 899px) 100vw, 60vw"
            priority
            placeholderIndex={5}
          />
        </div>
        <div className="flex flex-col gap-7 md:pb-5">
          <div className="brandline">Herfst — Winter MMXXVI</div>
          <h1 className="display">Bloei die <i>blijft</i>.</h1>
          <p className="body-lg max-w-[420px] text-fg2 text-pretty">
            Een nieuwe collectie zijden bloemen en duurzame botanicals, gecomponeerd met mondgeblazen glas en handgevormde keramiek.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/collectie" className="btn btn-primary">Ontdek de collectie</Link>
            <Link href="/atelier" className="btn btn-secondary">Atelier op afspraak</Link>
          </div>
        </div>
      </section>

      {/* Assortiment */}
      <section className="wrap flex flex-col gap-10 pb-24 md:pb-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className="label text-muted">Ontdek · {counts.all ?? products.length} stukken</div>
            <h2 className="h3">Het <i>assortiment</i></h2>
          </div>
          <Link href="/collectie" className="text-link">Alle stukken →</Link>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 md:gap-6 lg:grid-cols-5">
          {categories.map((c) => <CategoryCard key={c.slug} category={c} count={counts[c.slug] ?? 0} />)}
        </div>
      </section>

      {/* Seizoenscollectie */}
      <section className="wrap flex flex-col gap-10 bg-surface py-20 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className="label text-accent">Seizoen · Lente, Herfst &amp; Kerst</div>
            <h2 className="h3">De <i>seizoens</i>collectie</h2>
          </div>
          <Link href="/collectie/seizoenscollectie" className="text-link">Alle seizoensstukken →</Link>
        </div>
        <div className="grid grid-cols-1 gap-y-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7 xl:gap-8">
          {seasonal.slice(0, 3).map((p) => <ProductCard key={p.slug} product={p} surface />)}
        </div>
      </section>

      {/* Uitgelicht uit de volledige collectie */}
      <section className="wrap flex flex-col gap-10 pt-24 md:pt-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-3">
            <div className="label text-muted">Boeketten, vazen &amp; schalen</div>
            <h2 className="h3">Uitgelichte <i>composities</i></h2>
          </div>
          <Link href="/collectie" className="text-link">Bekijk alle {counts.all ?? products.length} stukken →</Link>
        </div>
        <div className="grid grid-cols-1 gap-y-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7 xl:gap-8">
          {featured.slice(0, 6).map((p) => <ProductCard key={p.slug} product={p} />)}
        </div>
      </section>

      {/* Atelier */}
      <section className="wrap grid items-center gap-12 py-24 md:grid-cols-2 md:gap-24 md:py-28">
        <ImageBox alt="Zijden bloemcompositie met de hand gevormd in het Amsterdamse atelier" caption="atelierbeeld — handen die een zijden blad vormen" className="aspect-square !p-[18px] !text-[12px]" sizes="(max-width: 899px) 100vw, 50vw" placeholderIndex={0} />
        <div className="flex max-w-[500px] flex-col gap-7">
          <div className="brandline">Het atelier</div>
          <h2 className="h2">Gemaakt om <i>te blijven</i>.</h2>
          <p className="body-lg text-fg2 text-pretty">
            Elke steel wordt in Amsterdam gevormd, geverfd en gecomponeerd. Geen water, geen verwelking — een compositie die seizoenen lang precies blijft zoals bedoeld.
          </p>
          <Link href="/over-ons" className="text-link self-start">Lees ons verhaal →</Link>
        </div>
      </section>

      {/* USP · drie kolommen (5f-08) */}
      <section className="wrap grid gap-10 pb-24 md:grid-cols-3 md:gap-12 md:pb-28">
        {[
          ['leaf', 'Handgemaakt', 'Elk stuk afgewerkt in ons Amsterdamse atelier.'],
          ['check', 'Seizoenen lang mooi', 'Kleurvaste zijde, geen onderhoud, geen verwelking.'],
          ['calendar', 'Persoonlijk stijladvies', 'Compositie op maat voor uw interieur, op afspraak.'],
        ].map(([icon, title, text]) => (
          <div key={title} className="flex flex-col gap-[10px] border-t border-outline pt-6">
            <span className="text-accent"><Icon name={icon as 'leaf'} size={28} /></span>
            <h3 className="font-display text-[26px]">{title}</h3>
            <p className="body-sm text-fg2">{text}</p>
          </div>
        ))}
      </section>

      <FooterFull />
    </>
  );
}
