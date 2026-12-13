import 'server-only';
import { supabasePublic } from './supabase/public';
import { isMediaUrl, mediaUrlList, mediaUrlOrEmpty } from './media';
import { normalizeImageList, normalizeImageUrl, placeholderImageForKey, placeholderImages } from './placeholder-images';
import catalogHoverPairs from './catalog-hover-pairs.json';
import * as seed from './seed';
import type { Category, CategorySlug, JournalBlock, JournalPost, Product, SeasonSlug } from './types';

/**
 * Catalogus- en journaldata. Leest uit Supabase wanneer gekoppeld,
 * en vult ontbrekende categorieën/producten of verouderde lokale beeldpaden
 * naadloos aan vanuit lib/seed.ts (Supabase blijft leidend voor teksten/prijzen/voorraad).
 */

type CatalogHoverPair = {
  category: string;
  primary: string;
  hover: string;
  hover_label?: string;
  hover_vase_slug?: string;
  hover_vase_name?: string;
};

const hoverPairsMap = catalogHoverPairs as Record<string, CatalogHoverPair>;

const byFeatured = (a: Product, b: Product) => b.featured - a.featured || a.name.localeCompare(b.name);
const bySort = (a: Category, b: Category) => a.sort - b.sort || a.name.localeCompare(b.name);
const isHolidayThemeProduct = (product: Product) =>
  product.season === 'kerst' ||
  product.collection === 'kerst' ||
  /kerst/i.test(`${product.slug} ${product.name}`);

const VALID_SEASONS = new Set<SeasonSlug>(['lente', 'zomer', 'herfst', 'winter', 'kerst']);
const seedCategoryBySlug = new Map(seed.categories.map((c) => [c.slug, c]));
const seedProductBySlug = new Map(seed.products.map((p) => [p.slug, p]));
const seedJournalBySlug = new Map(seed.journal.map((j) => [j.slug, j]));

/**
 * Alle geverifieerde beeldpaden die daadwerkelijk in de media-bucket staan.
 * Voorkomt dat verouderde paden uit een bestaande Supabase-database een 404
 * opleveren: die vallen terug op een placeholder.
 */
const VALID_IMAGE_SOURCES = new Set<string>([
  ...placeholderImages,
  ...seed.categories.map((c) => c.image_url).filter((u): u is string => Boolean(u)),
  ...seed.products.flatMap((p) => p.images),
  ...Object.values(hoverPairsMap).flatMap((pair) => [pair.primary, pair.hover]),
  ...seed.journal.map((j) => j.cover_url).filter((u): u is string => Boolean(u)),
]);

/** Dezelfde set, omgezet naar de publieke bucket-URL's. */
const VALID_MEDIA_URLS = new Set<string>(
  [...VALID_IMAGE_SOURCES].map((src) => mediaUrlOrEmpty(src)).filter(Boolean),
);

function isUsableImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  if (isMediaUrl(url)) return VALID_MEDIA_URLS.has(url);
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return true;
  return VALID_IMAGE_SOURCES.has(url);
}

function normalizeCategory(category: Category): Category {
  const seedFallback = seedCategoryBySlug.get(category.slug);
  const candidate = normalizeImageUrl(category.image_url, category.slug);
  const fallbackCandidate = normalizeImageUrl(seedFallback?.image_url, category.slug);
  const resolvedUrl = isUsableImageUrl(candidate)
    ? candidate
    : isUsableImageUrl(fallbackCandidate)
      ? fallbackCandidate
      : placeholderImageForKey(category.slug);

  return {
    ...category,
    image_url: resolvedUrl,
  };
}

function resolveSeason(product: Product): SeasonSlug | null {
  if (product.season && VALID_SEASONS.has(product.season)) return product.season;
  if (product.collection && VALID_SEASONS.has(product.collection as SeasonSlug)) {
    return product.collection as SeasonSlug;
  }
  return null;
}

function normalizeProduct(product: Product): Product {
  const normalizedImages = normalizeImageList(product.images, product.slug).filter(isUsableImageUrl);
  const seedFallbackImages = mediaUrlList(seedProductBySlug.get(product.slug)?.images ?? []).filter(isUsableImageUrl);
  const baseImages = normalizedImages.length > 0 ? normalizedImages : seedFallbackImages;
  const pair = hoverPairsMap[product.slug];

  if (!pair) {
    return {
      ...product,
      season: resolveSeason(product),
      images: baseImages.length > 0 ? baseImages : [placeholderImageForKey(product.slug)],
    };
  }

  const pairPrimary = mediaUrlOrEmpty(pair.primary);
  const pairHover = mediaUrlOrEmpty(pair.hover);
  const extras = baseImages.filter((img) => img !== pairPrimary && img !== pairHover);
  return {
    ...product,
    season: resolveSeason(product),
    images: [pairPrimary, pairHover, ...extras],
    hover_image: pairHover,
    hover_label: pair.hover_label ?? null,
    hover_vase_slug: pair.hover_vase_slug ?? null,
    hover_vase_name: pair.hover_vase_name ?? null,
  };
}

function normalizeStorefrontProduct(product: Product): Product {
  const normalized = normalizeProduct(product);
  const seasonalCollection =
    normalized.collection === 'herfst-mmxxvi' ||
    (normalized.collection != null && VALID_SEASONS.has(normalized.collection as SeasonSlug));

  return {
    ...normalized,
    category: normalized.category === 'seizoenscollectie' ? 'zijden-bloemen' : normalized.category,
    collection: seasonalCollection ? null : normalized.collection,
    season: null,
  };
}

function normalizeJournalBlock(block: JournalBlock, slug: string): JournalBlock {
  if (block.type !== 'images') return block;
  return {
    ...block,
    images: block.images.map((img) => {
      const candidate = normalizeImageUrl(img.url, slug);
      return {
        ...img,
        url: isUsableImageUrl(candidate) ? candidate : null,
      };
    }),
  };
}

function normalizeJournalPost(post: JournalPost): JournalPost {
  const seedFallback = seedJournalBySlug.get(post.slug);
  const candidate = normalizeImageUrl(post.cover_url, post.slug);
  const fallbackCandidate = normalizeImageUrl(seedFallback?.cover_url, post.slug);
  const coverUrl = isUsableImageUrl(candidate)
    ? candidate
    : isUsableImageUrl(fallbackCandidate)
      ? fallbackCandidate
      : null;

  return {
    ...post,
    cover_url: coverUrl,
    body: Array.isArray(post.body)
      ? post.body.map((block) => normalizeJournalBlock(block, post.slug))
      : [],
  };
}

function mergeBySlug<T extends { slug: string }>(remote: T[], local: T[]): T[] {
  const merged = new Map<string, T>();
  for (const item of local) {
    merged.set(item.slug, item);
  }
  for (const item of remote) {
    merged.set(item.slug, item);
  }
  return Array.from(merged.values());
}

export async function getCategories(): Promise<Category[]> {
  const localCategories = seed.categories
    .filter((category) => category.slug !== 'seizoenscollectie')
    .map(normalizeCategory);
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('categories').select('*').order('sort');
    if (!error && data) {
      const remoteCategories = (data as Category[])
        .filter((category) => category.slug !== 'seizoenscollectie')
        .map(normalizeCategory);
      return mergeBySlug(remoteCategories, localCategories).sort(bySort);
    }
    console.error('[data] categories', error?.message);
  }
  return localCategories.sort(bySort);
}

export async function getProducts(): Promise<Product[]> {
  const localProducts = seed.products.filter((product) => !isHolidayThemeProduct(product)).map(normalizeStorefrontProduct);
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('products').select('*').eq('active', true);
    if (!error && data) {
      const remoteProducts = (data as Product[])
        .filter((product) => !isHolidayThemeProduct(product))
        .map(normalizeStorefrontProduct);
      return mergeBySlug(remoteProducts, localProducts).sort(byFeatured);
    }
    console.error('[data] products', error?.message);
  }
  return localProducts.sort(byFeatured);
}

export async function getProduct(slug: string): Promise<Product | null> {
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('products').select('*').eq('slug', slug).eq('active', true).maybeSingle();
    if (!error && data) {
      const product = data as Product;
      return isHolidayThemeProduct(product) ? null : normalizeStorefrontProduct(product);
    }
    if (error) console.error('[data] product', error.message);
  }
  const found = seed.products.find((p) => p.slug === slug);
  return found && !isHolidayThemeProduct(found) ? normalizeStorefrontProduct(found) : null;
}

export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  if (!slugs.length) return [];
  const all = await getProducts();
  return slugs.map((s) => all.find((p) => p.slug === s)).filter((p): p is Product => Boolean(p));
}

export async function getCategoryCounts(): Promise<Record<CategorySlug | 'all', number>> {
  const all = await getProducts();
  const counts = { all: all.length } as Record<CategorySlug | 'all', number>;
  for (const p of all) counts[p.category] = (counts[p.category] ?? 0) + 1;
  return counts;
}

export async function getJournal(): Promise<JournalPost[]> {
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('journal_posts').select('*').eq('published', true).order('published_at', { ascending: false });
    if (!error && data) return (data as JournalPost[]).map(normalizeJournalPost);
    console.error('[data] journal', error?.message);
  }
  return seed.journal.map(normalizeJournalPost).sort((a, b) => b.published_at.localeCompare(a.published_at));
}

export async function getPost(slug: string): Promise<JournalPost | null> {
  const posts = await getJournal();
  return posts.find((p) => p.slug === slug) ?? null;
}
