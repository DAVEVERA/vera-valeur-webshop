import type { MetadataRoute } from 'next';
import { collectionMeta } from '@/components/CollectionPage';
import { getJournal, getProducts } from '@/lib/data';
import { env } from '@/lib/env';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, posts] = await Promise.all([getProducts(), getJournal()]);
  const u = (p: string) => `${env.siteUrl}${p}`;
  return [
    ...['/', '/collectie', '/over-ons', '/atelier', '/zakelijk', '/journal', '/service/bezorging-retour', '/service/verzorging'].map((p) => ({ url: u(p) })),
    ...Object.keys(collectionMeta).filter((k) => k !== 'all').map((k) => ({ url: u(`/collectie/${k}`) })),
    ...products.map((p) => ({ url: u(`/product/${p.slug}`) })),
    ...posts.map((p) => ({ url: u(`/journal/${p.slug}`), lastModified: p.published_at })),
  ];
}
