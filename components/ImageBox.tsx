import Image from 'next/image';
import { mediaUrlOrEmpty } from '@/lib/media';
import { placeholderImage, placeholderIndexForKey } from '@/lib/placeholder-images';

function sanitizeImageSrc(src?: string | null): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed || trimmed.startsWith('/src/')) return null;
  return mediaUrlOrEmpty(trimmed) || null;
}

/** Beeldvlak met een projectspecifieke placeholder zolang `src` ontbreekt of ongeldig is. */
export function ImageBox({
  src,
  alt,
  caption,
  className = '',
  variant = 'default',
  center = false,
  sizes = '(max-width: 639px) 100vw, (max-width: 1199px) 50vw, 33vw',
  priority = false,
  placeholderIndex,
  children,
}: {
  src?: string | null;
  alt: string;
  caption?: string;
  className?: string;
  variant?: 'default' | 'surface' | 'feature' | 'band';
  center?: boolean;
  sizes?: string;
  priority?: boolean;
  placeholderIndex?: number;
  children?: React.ReactNode;
}) {
  const ph = variant === 'surface' ? 'ph ph-surface' : variant === 'feature' ? 'ph ph-feature' : variant === 'band' ? 'ph ph-band' : 'ph';
  const safeSrc = sanitizeImageSrc(src);
  const imageSrc = safeSrc ?? mediaUrlOrEmpty(placeholderImage(placeholderIndex ?? placeholderIndexForKey(alt || caption || 'vera-valeur')));
  const imageAlt = alt.trim() || 'Botanische compositie van Vera & Valeur';
  return (
    <div className={`${ph} ${center ? 'items-center justify-center text-center' : ''} ${className}`}>
      <Image src={imageSrc} alt={imageAlt} fill sizes={sizes} priority={priority} className="object-cover" />
      {children}
    </div>
  );
}
