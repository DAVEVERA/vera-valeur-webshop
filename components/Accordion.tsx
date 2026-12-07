'use client';

import { useId, useState } from 'react';
import { Icon } from './Icon';

/** Accordeon (5c-06). `serif` = FAQ-stijl met Bodoni-vraag. */
export function Accordion({
  items,
  defaultOpen = 0,
  serif = false,
  topBorder = 'line',
}: {
  items: { title: string; body: React.ReactNode }[];
  defaultOpen?: number | null;
  serif?: boolean;
  topBorder?: 'line' | 'strong';
}) {
  const [open, setOpen] = useState<number | null>(defaultOpen);
  const id = useId();
  return (
    <div className={`flex flex-col border-t ${topBorder === 'strong' ? 'border-outline' : 'border-line'}`}>
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div key={it.title} className={`border-b border-line ${serif ? 'py-6' : 'py-5'}`}>
            <h3>
              <button
                type="button"
                aria-expanded={on}
                aria-controls={`${id}-${i}`}
                onClick={() => setOpen(on ? null : i)}
                className={`flex w-full items-center justify-between gap-6 text-left ${serif ? 'font-display text-[24px] leading-tight' : 'label'}`}
              >
                {it.title}
                <Icon name={on ? 'minus' : 'plus'} />
              </button>
            </h3>
            <div id={`${id}-${i}`} hidden={!on} className={`pt-3 text-fg2 ${serif ? 'max-w-[640px] text-[16px] leading-[1.65]' : 'body-sm leading-[1.65]'}`}>
              {it.body}
            </div>
          </div>
        );
      })}
    </div>
  );
}
