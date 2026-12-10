import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductCard, StoryCard } from '@/components/cards';
import { FooterCompact } from '@/components/Footer';
import { getJournal, getProducts } from '@/lib/data';

export const metadata: Metadata = { title: 'Zoeken', robots: { index: false } };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export default async function Page({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? '').trim().slice(0, 80);
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const [products, posts] = await Promise.all([getProducts(), getJournal()]);
  const match = (hay: string) => terms.length > 0 && terms.every((t) => norm(hay).includes(t));
  const hits = products.filter((p) => match([p.name, p.material_label, p.material_type, p.description, p.colors.map((c) => c.name).join(' ')].join(' ')));
  const stories = posts.filter((p) => match([p.title, p.excerpt, p.category].join(' ')));

  return (
    <>
      <section className="wrap flex flex-col gap-6 pb-10 pt-16">
        <div className="label text-muted">Zoeken</div>
        <h1 className="h1">{q ? <>“<i>{q}</i>”</> : 'Zoek in de collectie'}</h1>
        <form action="/zoeken" className="flex max-w-[640px] items-center gap-3 border-b border-fg">
          <label htmlFor="zq" className="sr-only">Zoekterm</label>
          <input id="zq" name="q" defaultValue={q} placeholder="Pioen, vaas, travertin…" className="h-14 flex-1 bg-transparent text-[18px] outline-none placeholder:text-muted" />
          <button className="label">Zoeken →</button>
        </form>
        {q && <p className="text-[13px] text-muted">{hits.length} {hits.length === 1 ? 'stuk' : 'stukken'} · {stories.length} {stories.length === 1 ? 'verhaal' : 'verhalen'}</p>}
      </section>
      {hits.length > 0 && (
        <section className="wrap grid grid-cols-1 gap-y-10 pb-20 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7 xl:gap-8">
          {hits.map((p) => <ProductCard key={p.slug} product={p} />)}
        </section>
      )}
      {stories.length > 0 && (
        <section className="wrap flex flex-col gap-10 pb-24">
          <h2 className="h4">Uit het <i>Journal</i></h2>
          <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 md:grid-cols-3">{stories.map((p) => <StoryCard key={p.slug} post={p} />)}</div>
        </section>
      )}
      {q && !hits.length && !stories.length && (
        <section className="wrap flex flex-col items-start gap-6 pb-28">
          <p className="body-lg text-fg2">Niets gevonden. Probeer een ander woord, of bekijk alle stukken.</p>
          <Link href="/collectie" className="btn btn-secondary">Alle stukken</Link>
        </section>
      )}
      <FooterCompact />
    </>
  );
}
