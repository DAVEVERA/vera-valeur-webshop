'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { mediaUrlOrEmpty } from '@/lib/media';
import { placeholderSequence } from '@/lib/placeholder-images';
import { Icon } from './Icon';
import { ImageBox } from './ImageBox';
import { VisualizerImageBanner } from './visualizer/VisualizerCta';

export function Gallery({ images, caption, name, badge, productSlug }: { images: string[]; caption: string; name: string; badge?: React.ReactNode; productSlug?: string }) {
  const validImages = images.map((src) => src.trim()).filter((src) => Boolean(src) && !src.startsWith('/src/'));
  const slides = (validImages.length ? validImages : placeholderSequence(name, 4)).map((src) => ({ src: mediaUrlOrEmpty(src), label: '' }));
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    if (!zoom) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(false);
      if (e.key === 'ArrowRight') setI((x) => (x + 1) % slides.length);
      if (e.key === 'ArrowLeft') setI((x) => (x - 1 + slides.length) % slides.length);
    };
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [zoom, slides.length]);

  const cur = slides[i];
  return (
    <div className="grid gap-5 md:grid-cols-[96px_minmax(0,1fr)]">
      <div className="order-2 flex gap-3 overflow-x-auto no-scrollbar md:order-1 md:flex-col md:overflow-visible">
        {slides.map((s, n) => (
          <button key={n} type="button" onClick={() => setI(n)} aria-label={`Beeld ${n + 1}`} aria-current={i === n}
            className={`relative aspect-[3/4] w-[72px] shrink-0 md:w-auto border ${i === n ? 'border-outline' : 'border-transparent'}`}>
            <ImageBox src={s.src} alt="" caption={s.label} className="absolute inset-0 !p-[6px] !text-[9px]" sizes="96px" />
          </button>
        ))}
      </div>
      <div className="frame-lg relative order-1 aspect-[4/5] md:order-2">
        <ImageBox src={cur.src} alt={name} caption={caption} className="flex-1 !p-[18px] !pr-20 !text-[12px]" priority sizes="(max-width: 899px) 100vw, 50vw" />
        {badge && <div className="absolute left-9 top-9 z-10">{badge}</div>}
        {productSlug && (
          <div className="absolute right-9 top-9 z-10">
            <VisualizerImageBanner slug={productSlug} size="gallery" />
          </div>
        )}
        <button type="button" onClick={() => setZoom(true)} aria-label="Inzoomen" className="absolute bottom-9 right-9 flex h-11 w-11 items-center justify-center bg-bg hover:text-accent">
          <Icon name="zoom" />
        </button>
      </div>

      {zoom && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-bg fade-in" role="dialog" aria-modal="true" aria-label={`${name} — beelden`}>
          <div className="wrap flex items-center justify-between py-5">
            <span className="label text-muted">{i + 1} / {slides.length}</span>
            <button onClick={() => setZoom(false)} aria-label="Sluiten" className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--btn-bg)] text-[var(--btn-fg)]"><Icon name="close" size={18} /></button>
          </div>
          <div className="wrap relative flex flex-1 items-center justify-center pb-10">
            <div className="relative h-full w-full max-w-[900px]">
              {cur.src && !cur.src.startsWith('/src/') ? <Image src={cur.src} alt={name} fill className="object-contain" sizes="100vw" /> : <ImageBox alt={name} caption={caption} className="absolute inset-0 !text-[12px]" sizes="100vw" />}
            </div>
            <button onClick={() => setI((x) => (x - 1 + slides.length) % slides.length)} aria-label="Vorige" className="absolute left-[var(--gutter)] flex h-11 w-11 items-center justify-center border border-line bg-bg"><Icon name="prev" size={18} /></button>
            <button onClick={() => setI((x) => (x + 1) % slides.length)} aria-label="Volgende" className="absolute right-[var(--gutter)] flex h-11 w-11 items-center justify-center border border-outline bg-bg"><Icon name="next" size={18} /></button>
          </div>
        </div>
      )}
    </div>
  );
}
