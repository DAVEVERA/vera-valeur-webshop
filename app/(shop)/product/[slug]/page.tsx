import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Accordion } from '@/components/Accordion';
import { ProductBadge, ProductCard } from '@/components/cards';
import { FooterCompact } from '@/components/Footer';
import { Gallery } from '@/components/Gallery';
import { ImageBox } from '@/components/ImageBox';
import { ProductBuy } from '@/components/ProductBuy';
import { Rich } from '@/components/Rich';
import { VisualizerProductCta } from '@/components/visualizer/VisualizerCta';
import { getCategories, getProduct, getProducts, getProductsBySlugs } from '@/lib/data';
import { env } from '@/lib/env';
import { roman } from '@/lib/format';

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const p = await getProduct(params.slug);
  if (!p) return {};
  return { title: p.name, description: p.description, openGraph: { images: p.images.slice(0, 1) } };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await getProduct(params.slug);
  if (!product) notFound();
  const [vases, all, categories] = await Promise.all([getProductsBySlugs(product.pairs_with), getProducts(), getCategories()]);
  const cat = categories.find((c) => c.slug === product.category);

  const complete = all
    .filter((p) => p.slug !== product.slug && p.stock > 0 && (product.category === 'zijden-bloemen' || product.category === 'botanicals' ? ['vazen', 'schalen-displays', 'botanicals'].includes(p.category) : ['zijden-bloemen', 'botanicals'].includes(p.category)))
    .sort((a, b) => Number(product.pairs_with.includes(b.slug)) - Number(product.pairs_with.includes(a.slug)) || b.featured - a.featured)
    .slice(0, 4);

  const [first, ...rest] = product.name.split(' ');
  const year = roman(2026);
  const edition = product.edition_size ? `Gelimiteerd · ${product.edition_size}` : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images,
    brand: { '@type': 'Brand', name: 'Vera & Valeur' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'EUR',
      price: (product.price / 100).toFixed(2),
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${env.siteUrl}/product/${product.slug}`,
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="Kruimelpad" className="wrap flex gap-[10px] py-6 text-[13px] text-muted">
        <Link href="/" className="hover:text-fg">Home</Link><span>/</span>
        <Link href={`/collectie/${product.category}`} className="hover:text-fg">{cat?.name ?? 'Collectie'}</Link><span>/</span>
        <span className="text-fg">{product.name}</span>
      </nav>

      <section className="wrap grid items-start gap-12 pb-24 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-20 md:pb-28">
        <Gallery
          images={product.images}
          caption={product.image_caption}
          name={product.name}
          productSlug={product.slug}
          badge={edition ? <span className="tag tag-new">{edition}</span> : <ProductBadge product={product} />}
        />
        <div className="flex flex-col gap-8 md:sticky md:top-24">
          <div className="flex flex-col gap-[14px]">
            <div className="label text-accent">{product.material_label}{product.collection === 'herfst-mmxxvi' ? ` · Herfst ${year}` : ''}</div>
            <h1 className="font-display text-[clamp(44px,4.45vw,64px)] leading-none tracking-[-.01em]">
              {first} {rest.length > 0 && <i>{rest.join(' ')}</i>}
            </h1>
            {product.category === 'zijden-bloemen' && product.hover_vase_slug && product.hover_vase_name && (
              <Link
                href={`/product/${product.hover_vase_slug}`}
                className="mt-1 inline-flex min-h-[40px] w-fit items-center gap-2 border border-line bg-surface px-3.5 py-2 text-[13px] text-fg2 transition-colors hover:border-outline hover:text-fg"
              >
                <span className="text-muted">Getoond in catalogusvaas:</span>
                <span className="font-medium text-fg">{product.hover_vase_name} →</span>
              </Link>
            )}
          </div>
          <ProductBuy product={product} vases={vases} />
          <VisualizerProductCta slug={product.slug} />
          <Accordion
            items={[
              { title: 'Beschrijving', body: 'Elke steel heeft een flexibele kern, zodat u de compositie zelf kunt schikken. Kleurvast en UV-bestendig; blijft seizoenen lang precies zoals bedoeld.' },
              { title: 'Materiaal & afmetingen', body: product.details.materiaal ?? `Hoogte circa ${product.height_cm} cm.` },
              { title: 'Verzorging', body: product.details.verzorging ?? 'Af en toe afstoffen is voldoende.' },
              { title: 'Bezorging & retour', body: <>Kosteloos bezorgd in Nederland en België vanaf € 250, verpakt in onze signatuurdoos. Witte-handschoenbezorging en ophalen in het atelier zijn mogelijk. 30 dagen bedenktijd. <Link href="/service/bezorging-retour" className="u-link">Meer informatie</Link></> },
            ]}
          />
        </div>
      </section>

      {product.craft_title && (
        <section className="wrap grid items-center gap-12 bg-surface py-20 md:grid-cols-2 md:gap-24 md:py-24">
          <ImageBox alt={`Detail van het ambacht — ${product.name}`} caption="detailbeeld — zijden bloemblad, nerven en verftextuur, macro" className="aspect-[16/10] !p-[18px] !text-[12px]" sizes="(max-width: 899px) 100vw, 50vw" placeholderIndex={7} />
          <div className="flex max-w-[480px] flex-col gap-6">
            <div className="brandline">Het ambacht</div>
            <h2 className="h3"><Rich text={product.craft_title} /></h2>
            <p className="text-[16px] leading-[1.65] text-fg2">{product.craft_body}</p>
          </div>
        </section>
      )}

      {complete.length > 0 && (
        <section className="wrap flex flex-col gap-10 py-24 md:py-28">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="h3">Compleet de <i>compositie</i></h2>
            <Link href="/collectie/vazen" className="text-link">Alle vazen →</Link>
          </div>
          <div className="grid grid-cols-1 gap-y-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7 xl:gap-8">
            {complete.slice(0, 3).map((p) => <ProductCard key={p.slug} product={p} />)}
          </div>
        </section>
      )}
      <FooterCompact />
    </>
  );
}
