import 'server-only';
import { supabasePublic } from './supabase/public';
import { normalizeImageList, normalizeImageUrl } from './placeholder-images';
import catalogHoverPairs from './catalog-hover-pairs.json';
import * as seed from './seed';
import type { Category, CategorySlug, JournalBlock, JournalPost, Product, SeasonSlug } from './types';

type CatalogHoverPair = {
  category: string;
  primary: string;
  hover: string;
  hover_label?: string;
  hover_vase_slug?: string;
  hover_vase_name?: string;
};

const hoverPairsMap = catalogHoverPairs as Record<string, CatalogHoverPair>;

/**
 * Catalogus- en journaldata. Leest uit Supabase wanneer gekoppeld,
 * en vult ontbrekende categorieën/producten naadloos aan vanuit lib/seed.ts
 * (Supabase blijft leidend voor bestaande slugs).
 */

const byFeatured = (a: Product, b: Product) => b.featured - a.featured || a.name.localeCompare(b.name);
const bySort = (a: Category, b: Category) => a.sort - b.sort || a.name.localeCompare(b.name);

const VALID_SEASONS = new Set<SeasonSlug>(['lente', 'zomer', 'herfst', 'winter', 'kerst']);
const seedCategoryBySlug = new Map(seed.categories.map((c) => [c.slug, c]));

function normalizeCategory(category: Category): Category {
  const seedFallback = seedCategoryBySlug.get(category.slug);
  const resolvedUrl =
    normalizeImageUrl(category.image_url, category.slug) ??
    normalizeImageUrl(seedFallback?.image_url, category.slug);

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
  const normalizedImages = normalizeImageList(product.images, product.slug);
  const pair = hoverPairsMap[product.slug];

  if (!pair) {
    return {
      ...product,
      season: resolveSeason(product),
      images: normalizedImages,
    };
  }

  const extras = normalizedImages.filter((img) => img !== pair.primary && img !== pair.hover);
  return {
    ...product,
    season: resolveSeason(product),
    images: [pair.primary, pair.hover, ...extras],
    hover_image: pair.hover,
    hover_label: pair.hover_label ?? null,
    hover_vase_slug: pair.hover_vase_slug ?? null,
    hover_vase_name: pair.hover_vase_name ?? null,
  };
}

function normalizeJournalBlock(block: JournalBlock, slug: string): JournalBlock {
  if (block.type !== 'images') return block;
  return {
    ...block,
    images: block.images.map((img) => ({
      ...img,
      url: normalizeImageUrl(img.url, slug),
    })),
  };
}

function normalizeJournalPost(post: JournalPost): JournalPost {
  return {
    ...post,
    cover_url: normalizeImageUrl(post.cover_url, post.slug),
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
  const localCategories = seed.categories.map(normalizeCategory);
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('categories').select('*').order('sort');
    if (!error && data) {
      const remoteCategories = (data as Category[]).map(normalizeCategory);
      return mergeBySlug(remoteCategories, localCategories).sort(bySort);
    }
    console.error('[data] categories', error?.message);
  }
  return localCategories.sort(bySort);
}

export async function getProducts(): Promise<Product[]> {
  const localProducts = seed.products.map(normalizeProduct);
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('products').select('*').eq('active', true);
    if (!error && data) {
      const remoteProducts = (data as Product[]).map(normalizeProduct);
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
    if (!error && data) return normalizeProduct(data as Product);
    if (error) console.error('[data] product', error.message);
  }
  const found = seed.products.find((p) => p.slug === slug);
  return found ? normalizeProduct(found) : null;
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
