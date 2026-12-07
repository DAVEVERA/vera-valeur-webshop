import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CollectionPage, collectionMeta } from '@/components/CollectionPage';

export const revalidate = 60;

export function generateStaticParams() {
  return Object.keys(collectionMeta).filter((k) => k !== 'all').map((slug) => ({ slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const m = collectionMeta[params.slug];
  return m ? { title: m.title, description: m.intro } : {};
}

export default function Page({ params }: { params: { slug: string } }) {
  if (!collectionMeta[params.slug] || params.slug === 'all') notFound();
  return <CollectionPage slug={params.slug} />;
}
