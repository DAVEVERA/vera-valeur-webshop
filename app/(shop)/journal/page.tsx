import type { Metadata } from 'next';
import Link from 'next/link';
import { StoryCard } from '@/components/cards';
import { FooterCompact } from '@/components/Footer';
import { ImageBox } from '@/components/ImageBox';
import { Newsletter } from '@/components/Newsletter';
import { Rich } from '@/components/Rich';
import { getJournal } from '@/lib/data';
import { placeholderIndexForKey } from '@/lib/placeholder-images';

export const revalidate = 60;
export const metadata: Metadata = { title: 'Journal', description: 'Verhalen over bloei, ambacht en interieur. Uit het atelier, van onze makers en uit de huizen waar onze composities staan.' };

const cats = ['Interieur', 'Ambacht', 'Seizoen', 'Verzorging', 'Zakelijk', 'Makers'];

export default async function Page({ searchParams }: { searchParams: { categorie?: string } }) {
  const posts = await getJournal();
  const active = cats.find((c) => c.toLowerCase() === searchParams.categorie);
  const featured = !active ? posts.find((p) => p.featured) ?? posts[0] : null;
  const rest = posts.filter((p) => p !== featured && (!active || p.category === active));

  return (
    <>
      <section className="wrap grid items-end gap-6 pb-12 pt-16 md:grid-cols-2 md:gap-16 md:pt-20">
        <h1 className="display-xl italic">Journal</h1>
        <p className="body-lg max-w-[460px] text-fg2 text-pretty md:justify-self-end">Verhalen over bloei, ambacht en interieur. Uit het atelier, van onze makers en uit de huizen waar onze composities staan.</p>
      </section>
      <nav aria-label="Categorieën" className="wrap no-scrollbar flex gap-9 overflow-x-auto whitespace-nowrap border-b border-line nav-link">
        <Link href="/journal" className={`-mb-px py-4 ${!active ? 'border-b-2 border-fg font-medium' : 'hover:text-accent'}`}>Alle verhalen</Link>
        {cats.map((c) => (
          <Link key={c} href={`/journal?categorie=${c.toLowerCase()}`} className={`-mb-px py-4 ${active === c ? 'border-b-2 border-fg font-medium' : 'hover:text-accent'}`}>{c}</Link>
        ))}
      </nav>

      {featured && (
        <section className="wrap grid items-center gap-10 pb-24 pt-16 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-16">
          <Link href={`/journal/${featured.slug}`} className="frame-lg aspect-[4/3]">
            <ImageBox src={featured.cover_url} alt={featured.title.replace(/\*/g, '')} caption={featured.cover_caption} className="relative flex-1 !p-[18px] !text-[12px]" sizes="(max-width: 899px) 100vw, 58vw" priority placeholderIndex={placeholderIndexForKey(featured.slug)} />
          </Link>
          <div className="flex flex-col gap-6">
            <div className="label text-accent">{featured.category}{featured.read_minutes ? ` · ${featured.read_minutes} min lezen` : ''}</div>
            <h2 className="font-display text-[clamp(40px,3.9vw,56px)] leading-[1.02]"><Link href={`/journal/${featured.slug}`} className="hover:text-accent"><Rich text={featured.title} /></Link></h2>
            <p className="body-lg text-fg2 text-pretty">{featured.excerpt}</p>
            <Link href={`/journal/${featured.slug}`} className="text-link self-start">Lees het verhaal →</Link>
          </div>
        </section>
      )}

      <section className={`wrap grid gap-x-8 gap-y-16 pb-24 sm:grid-cols-2 md:grid-cols-3 md:pb-28 ${featured ? '' : 'pt-16'}`}>
        {rest.map((p) => <StoryCard key={p.slug} post={p} />)}
        {rest.length === 0 && <p className="body-lg text-fg2">Nog geen verhalen in deze categorie.</p>}
      </section>

      <section className="wrap grid items-center gap-10 bg-surface py-20 md:grid-cols-2 md:gap-16 md:py-24">
        <h2 className="font-display text-[clamp(36px,3.6vw,52px)] leading-[1.05]">Het <i>Seizoensbericht</i>, vier keer per jaar.</h2>
        <Newsletter tone="page" source="journal" />
      </section>
      <FooterCompact />
    </>
  );
}
