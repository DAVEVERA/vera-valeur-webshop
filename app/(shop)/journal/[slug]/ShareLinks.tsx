'use client';

import { useState } from 'react';
import { Icon } from '@/components/Icon';

export function ShareLinks({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); return; } catch { /* geannuleerd */ } }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex flex-col gap-3 text-[13px] text-muted lg:sticky lg:top-24 lg:self-start">
      <div className="label text-fg">Delen</div>
      <div className="flex gap-4 text-fg">
        <button type="button" onClick={share} aria-label="Delen of link kopiëren" className="hover:text-accent"><Icon name="share" /></button>
        <a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent('Gelezen in het Journal van Vera & Valeur')}`} aria-label="Delen per e-mail" className="hover:text-accent"><Icon name="mail" /></a>
        <a href="https://instagram.com" aria-label="Instagram" className="hover:text-accent"><Icon name="instagram" /></a>
      </div>
      {copied && <span>Link gekopieerd</span>}
    </div>
  );
}
