import Image from 'next/image';
import { placeholderImage, placeholderIndexForKey } from '@/lib/placeholder-images';

/** Beeldvlak met een projectspecifieke placeholder zolang `src` ontbreekt. */
export function ImageBox({
  src,
  alt,
  caption,
  className = '',
  variant = 'default',
  center = false,
  sizes = '(max-width: 900px) 100vw, 50vw',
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
  const imageSrc = src ?? placeholderImage(placeholderIndex ?? placeholderIndexForKey(alt || caption || 'vera-valeur'));
  const imageAlt = src ? alt : 'Tijdelijk sfeerbeeld met een botanische compositie';
  return (
    <div className={`${ph} ${center ? 'items-center justify-center text-center' : ''} ${className}`}>
      <Image src={imageSrc} alt={imageAlt} fill sizes={sizes} priority={priority} className="object-cover" />
      {children}
    </div>
  );
}
