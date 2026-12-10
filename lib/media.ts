/**
 * Centrale media-resolver.
 *
 * Alle zware beeld- en videobestanden staan in de publieke Google Cloud
 * Storage-bucket `vera-valeur-media` (project MNRV, europe-west4) in plaats van
 * in `public/`. Daardoor blijft de Vercel-build klein en kost het uitleveren
 * van beeld geen Vercel Image Optimization-quota.
 *
 * `mediaUrl()` is idempotent: absolute URL's, data:-/blob:-URI's en paden die
 * al naar de bucket wijzen worden onveranderd teruggegeven.
 */

const DEFAULT_MEDIA_BASE = 'https://storage.googleapis.com/vera-valeur-media';

/** Basis-URL van de media-bucket, zonder sluitende slash. */
export const MEDIA_BASE_URL = (
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim() || DEFAULT_MEDIA_BASE
).replace(/\/+$/, '');

/** Mappen die naar de bucket zijn verhuisd. `public/` houdt alleen icon.svg. */
const MEDIA_PREFIXES = ['/images/', '/heroes/', '/corporate/', '/video/'] as const;

/**
 * Codeert spaties en andere onveilige tekens in een pad. Paden die al een
 * procent-escape bevatten worden overgeslagen om dubbele codering te voorkomen.
 */
function encodePath(path: string): string {
  if (path.includes('%')) return path;
  return encodeURI(path);
}

/**
 * Zet een pad onder `public/` om naar de publieke bucket-URL.
 * Geeft `null` terug voor een leeg of ontbrekend pad.
 */
export function mediaUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;

  // Al absoluut, een data:/blob:-URI of een protocol-relatieve URL: laat staan.
  if (/^(https?:)?\/\//i.test(trimmed) || /^(data|blob):/i.test(trimmed)) {
    return trimmed;
  }

  const prefix = MEDIA_PREFIXES.find((p) => trimmed.startsWith(p));
  if (!prefix) return trimmed;

  return `${MEDIA_BASE_URL}${encodePath(trimmed)}`;
}

/** Variant van `mediaUrl` die een leeg pad als lege string teruggeeft. */
export function mediaUrlOrEmpty(src: string | null | undefined): string {
  return mediaUrl(src) ?? '';
}

/** Mapt een lijst paden naar bucket-URL's en laat lege waarden vallen. */
export function mediaUrlList(sources: readonly (string | null | undefined)[] | null | undefined): string[] {
  if (!Array.isArray(sources)) return [];
  const out: string[] = [];
  for (const raw of sources) {
    const url = mediaUrl(raw);
    if (url) out.push(url);
  }
  return out;
}

/** True als de URL naar de media-bucket wijst. */
export function isMediaUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.startsWith(MEDIA_BASE_URL));
}
