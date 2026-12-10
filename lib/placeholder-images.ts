import imagePathAliases from './image-path-aliases.json';
import { mediaUrl } from './media';

/**
 * Gecureerde beeldset uit public/images/bloemstukken (exacte bestandsnamen,
 * hoofdlettergevoelig voor Linux/Vercel).
 */
export const placeholderImages = [
  '/images/bloemstukken/eucalyptus-sepia-portret.png',
  '/images/bloemstukken/calla-ivoire-portret-2.png',
  '/images/bloemstukken/tulipe-peche-portret-2.png',
  '/images/bloemstukken/anemone-lilas-portret-2.png',
  '/images/bloemstukken/orchidee-serein-portret-2.png',
  '/images/bloemstukken/roseraie-sepia-portret.png',
  '/images/bloemstukken/roseraie-sepia-portret-2.png',
  '/images/bloemstukken/aube-bleue-portret-2.png',
] as const;

const imagePathAliasMap = imagePathAliases as Record<string, string>;

const legacySrcMap: Record<string, string> = {
  'eucalyptusboeke.png': '/images/bloemstukken/eucalyptus-sepia-portret.png',
  'eucalyptus-hortensia-boeket-geribbelde-vaas.png': '/images/bloemstukken/eucalyptus-sepia-portret.png',
  'minimalcalla.png': '/images/bloemstukken/calla-ivoire-portret-2.png',
  'minimalkera.png': '/images/bloemstukken/tulipe-peche-portret-2.png',
  'minimallila.png': '/images/bloemstukken/anemone-lilas-portret-2.png',
  'orchideekera.png': '/images/bloemstukken/orchidee-serein-portret-2.png',
  'rozenautumn.png': '/images/bloemstukken/roseraie-sepia-portret.png',
  'rozenautumn2.png': '/images/bloemstukken/roseraie-sepia-portret-2.png',
  'rozenautumnchristmas.png': '/images/bloemstukken/roseraie-sepia-landschap.png',
  'rozenautumnontable.png': '/images/bloemstukken/roseraie-sepia-landschap-2.png',
  'smalltensia.png': '/images/bloemstukken/aube-bleue-portret-2.png',
  'lenteboeke.png': '/images/bloemstukken/prairie-celeste-portret.png',
};

const curatedIndexes: Record<string, number> = {
  'pivoine-sauvage': 0,
  'vase-ondine': 1,
  'coupe-lune': 2,
  'eucalyptus-argente': 3,
  'rose-de-mai': 4,
  'vase-colonne': 5,
  'orchidee-blanche': 6,
  'bol-ombre': 7,
  'hortensia-poudre': 0,
  'plateau-laiton': 1,
  'lys-martagon': 2,
  'branche-de-cerisier': 4,
  'renoncule-pale': 5,
  'fougere-argentee': 6,
  'mousse-coussin': 7,
  'avoine-sauvage': 0,
  'vase-fumee': 1,
  'coupe-travertin': 2,
  'zijden-bloemen': 0,
  botanicals: 1,
  vazen: 2,
  'schalen-displays': 3,
  'een-herfsttafel-aan-de-herengracht': 0,
  'zestig-bladen-voor-een-pioen': 1,
  'het-palet-van-de-herfst': 2,
  'zo-blijft-zijde-mooi': 3,
  'groen-zonder-gieter': 4,
  'bij-de-glasblazer-in-leerdam': 5,
  'een-vaas-drie-composities': 6,
};

export function placeholderImage(index: number) {
  const normalized = ((index % placeholderImages.length) + placeholderImages.length) % placeholderImages.length;
  return mediaUrl(placeholderImages[normalized]) as string;
}

export function placeholderIndexForKey(key: string) {
  const curated = curatedIndexes[key];
  if (curated !== undefined) return curated;

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash % placeholderImages.length;
}

export function placeholderImageForKey(key: string) {
  return placeholderImage(placeholderIndexForKey(key));
}

export function placeholderSequence(key: string, count: number) {
  const start = placeholderIndexForKey(key);
  return Array.from({ length: count }, (_, index) => placeholderImage(start + index));
}

/**
 * Normaliseert een afbeelding-URL zodat legacy src-paden (ook vanuit een
 * bestaande Supabase-database) altijd worden omgezet naar geldige,
 * hoofdlettergevoelige paden onder public/images.
 */
export function normalizeImageUrl(url: string | null | undefined, fallbackKey?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }

  if (trimmed.toLowerCase().startsWith('/src/')) {
    const filename = trimmed.slice(5).toLowerCase();
    const mapped = legacySrcMap[filename] ?? (fallbackKey ? placeholderImageForKey(fallbackKey) : placeholderImages[0]);
    return mediaUrl(mapped);
  }

  const match = trimmed.match(/^([^?#]+)(.*)$/);
  const pathname = match?.[1] ?? trimmed;
  const suffix = match?.[2] ?? '';
  const aliasedPath = imagePathAliasMap[pathname];
  if (aliasedPath) return `${mediaUrl(aliasedPath)}${suffix}`;

  return mediaUrl(trimmed);
}

export function normalizeImageList(urls: readonly string[] | null | undefined, fallbackKey?: string): string[] {
  if (!Array.isArray(urls) || urls.length === 0) return [];
  const out: string[] = [];
  for (const raw of urls) {
    const normalized = normalizeImageUrl(raw, fallbackKey);
    if (normalized) out.push(normalized);
  }
  return out;
}
