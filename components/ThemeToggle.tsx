'use client';

import { useEffect, useState } from 'react';

/** Schakelaar "Donkere modus" (5c-05). Keuze wordt per bezoeker onthouden. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark');
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try { localStorage.setItem('vv.theme', next ? 'dark' : 'light'); } catch { /* */ }
  };

  return (
    <button type="button" onClick={toggle} role="switch" aria-checked={dark} className={`flex items-center gap-3 text-[13px] ${className}`}>
      <span className="relative h-[22px] w-10 rounded-full border border-current transition-colors">
        <span
          className="absolute top-[2px] h-4 w-4 rounded-full bg-current transition-all"
          style={{ left: dark ? 20 : 2 }}
        />
      </span>
      Donkere modus
    </button>
  );
}

/** Script in <head>: zet het thema vóór de eerste paint (geen flits). */
export const themeScript = `(function(){try{var t=localStorage.getItem('vv.theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})();`;
