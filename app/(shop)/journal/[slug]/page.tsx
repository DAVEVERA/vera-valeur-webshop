import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductCard, StoryCard } from '@/components/cards';
import { FooterCompact } from '@/components/Footer';
import { ImageBox } from '@/components/ImageBox';
import { Rich, plain } from '@/components/Rich';
import { ShareLinks } from './ShareLinks';
import { getJournal, getPost, getProductsBySlugs } from '@/lib/data';
import { dateRoman } from '@/lib/format';
import { placeholderIndexForKey } from '@/lib/placeholder-images';

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getJournal()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const p = await getPost(params.slug);
  return p ? { title: plain(p.title), description: p.excerpt, openGraph: { type: 'article', images: p.cover_url ? [p.cover_url] : [] } } : {};
}

export default async function Page({ params }: { params: { slug: string } }) {
  const post = await getPost(params.slug);
  if (!post) notFound();
  const [shop, all] = await Promise.all([getProductsBySlugs(post.shop_slugs), getJournal()]);
  const more = all.filter((p) => p.slug !== post.slug).slice(0, 3);
  const coverPlaceholderIndex = placeholderIndexForKey(post.slug);

  return (
    <>
      <article>
        <header className="wrap flex flex-col items-center gap-7 pb-14 pt-16 text-center md:pt-20">
          <nav aria-label="Kruimelpad" className="flex gap-[10px] text-[13px] text-muted">
            <Link href="/journal" className="hover:text-fg">Journal</Link><span>/</span>
            <Link href={`/journal?categorie=${post.category.toLowerCase()}`} className="text-accent">{post.category}</Link>
          </nav>
          <h1 className="max-w-[1000px] font-display text-[clamp(46px,6.1vw,88px)] leading-[.98] tracking-[-.015em]"><Rich text={post.title} /></h1>
          <p className="lead max-w-[640px] text-fg2 text-pretty">{post.intro}</p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 label text-muted">
            <span>Tekst: {post.author}</span>
            <time dateTime={post.published_at}>{dateRoman(post.published_at)}</time>
            {post.read_minutes && <span>{post.read_minutes} min lezen</span>}
          </div>
        </header>
        <div className="wrap pb-20 md:pb-24">
          <ImageBox src={post.cover_url} alt={plain(post.title)} caption={post.cover_caption} className="h-[360px] !p-[18px] !text-[12px] md:h-[720px]" priority sizes="100vw" placeholderIndex={coverPlaceholderIndex} />
        </div>

        <div className="wrap grid gap-10 pb-24 lg:grid-cols-[minmax(0,1fr)_720px_minmax(0,1fr)] lg:gap-12">
          <ShareLinks title={plain(post.title)} />
          <div className="flex flex-col gap-7 text-[18px] leading-[1.75] text-fg2">
            {post.body.map((b, i) => {
              if (b.type === 'p') {
                return b.dropcap ? (
                  <p key={i} className="text-pretty">
                    <span className="float-left pr-3 pt-2 font-display text-[88px] leading-[.8] text-fg">{b.text.charAt(0)}</span>{b.text.slice(1)}
                  </p>
                ) : <p key={i} className="text-pretty">{b.text}</p>;
              }
              if (b.type === 'h') return <h2 key={i} className="font-display text-[36px] leading-[1.15] text-fg">{b.text}</h2>;
              if (b.type === 'quote') return <blockquote key={i} className="my-6 border-y border-outline py-10 text-center font-display text-[clamp(30px,2.8vw,40px)] italic leading-[1.2] text-fg">{b.text}</blockquote>;
              return (
                <div key={i} className="grid gap-4 sm:grid-cols-2">
                  {b.images.map((im, imageIndex) => (
                    <figure key={im.label} className="flex flex-col gap-[10px]">
                      <ImageBox src={im.url} alt={im.caption} caption={im.label} className="aspect-[3/4]" sizes="(max-width: 639px) 100vw, 360px" placeholderIndex={coverPlaceholderIndex + imageIndex + 1} />
                      <figcaption className="caption">{im.caption}</figcaption>
                    </figure>
                  ))}
                </div>
              );
            })}
          </div>
          <div />
        </div>
      </article>

      {shop.length > 0 && (
        <section className="wrap flex flex-col gap-10 bg-surface py-20 md:py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="h3">Shop dit <i>interieur</i></h2>
            <Link href="/collectie" className="text-link">Alle stukken →</Link>
          </div>
          <div className="grid grid-cols-1 gap-y-10 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7 xl:gap-8">
            {shop.slice(0, 3).map((p) => <ProductCard key={p.slug} product={p} surface />)}
          </div>
        </section>
      )}

      <section className="wrap flex flex-col gap-10 py-24 md:py-28">
        <h2 className="h3">Verder <i>lezen</i></h2>
        <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 md:grid-cols-3">
          {more.map((p) => <StoryCard key={p.slug} post={p} />)}
        </div>
      </section>
      <FooterCompact />
    </>
  );
}
