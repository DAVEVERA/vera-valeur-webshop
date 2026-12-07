import { Fragment } from 'react';

/** Zet *cursief* om naar <i>, zoals in de koppen van het ontwerp ("Bloei die *blijft*."). */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('*') && part.endsWith('*') ? (
          <i key={i} className="italic">{part.slice(1, -1)}</i>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

export const plain = (text: string) => text.replace(/\*/g, '');
