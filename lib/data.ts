import 'server-only';
import { supabasePublic } from './supabase/public';
import { normalizeImageList, normalizeImageUrl } from './placeholder-images';
import * as seed from './seed';
import type { Category, CategorySlug, JournalBlock, JournalPost, Product, SeasonSlug } from './types';

/**
 * Catalogus- en journaldata. Leest uit Supabase wanneer gekoppeld,
 * anders uit de lokale startcatalogus (lib/seed.ts).
 */

const byFeatured = (a: Product, b: Product) => b.featured - a.featured || a.name.localeCompare(b.name);

function normalizeCategory(category: Category): Category {
  return {
    ...category,
    image_url: normalizeImageUrl(category.image_url, category.slug),
  };
}

const VALID_SEASONS = new Set<SeasonSlug>(['lente', 'zomer', 'herfst', 'winter', 'kerst']);

function resolveSeason(product: Product): SeasonSlug | null {
  if (product.season && VALID_SEASONS.has(product.season)) return product.season;
  if (product.collection && VALID_SEASONS.has(product.collection as SeasonSlug)) {
    return product.collection as SeasonSlug;
  }
  return null;
}

function normalizeProduct(product: Product): Product {
  return {
    ...product,
    season: resolveSeason(product),
    images: normalizeImageList(product.images, product.slug),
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

export async function getCategories(): Promise<Category[]> {
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('categories').select('*').order('sort');
    if (!error && data) return (data as Category[]).map(normalizeCategory);
    console.error('[data] categories', error?.message);
  }
  return seed.categories.map(normalizeCategory);
}

export async function getProducts(): Promise<Product[]> {
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('products').select('*').eq('active', true);
    if (!error && data) return (data as Product[]).map(normalizeProduct).sort(byFeatured);
    console.error('[data] products', error?.message);
  }
  return seed.products.map(normalizeProduct).sort(byFeatured);
}

export async function getProduct(slug: string): Promise<Product | null> {
  const db = supabasePublic();
  if (db) {
    const { data, error } = await db.from('products').select('*').eq('slug', slug).eq('active', true).maybeSingle();
    if (!error) return data ? normalizeProduct(data as Product) : null;
    console.error('[data] product', error.message);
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
