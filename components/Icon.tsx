import type { CSSProperties, HTMLAttributes } from 'react';

/**
 * UI-iconen (5d) in twee lagen.
 *
 * - `botanical` — de getekende huisbibliotheek. Rijk aan detail, bedoeld om
 *   groot te staan. Onder ~18 px loopt die detaillering dicht.
 * - `flat` — strakke 24 × 24-glyphs, lijn 1.25. Leesbaar tot in de kleinste maten.
 *
 * Zonder `variant` kiest het icoon zelf: botanisch vanaf 18 px, daaronder vlak.
 * Geef `variant` mee om die keuze te overrulen.
 *
 * Beide lagen staan als losse SVG in `public/icons/ui/` en worden als CSS-masker
 * geladen (zie `.vv-icon` in globals.css), niet als `<img>`. Daardoor neemt het
 * icoon de tekstkleur over en werkt één bestand in zowel de lichte als de
 * donkere modus. De bestanden blijven buiten de JS-bundle.
 */
const names = [
  'search', 'account', 'heart', 'bag', 'menu', 'close', 'next', 'prev', 'chevron', 'continue',
  'plus', 'minus', 'filter', 'check', 'truck', 'return', 'calendar', 'pin', 'phone', 'mail',
  'lock', 'gift', 'leaf', 'info', 'zoom', 'share', 'video', 'globe', 'instagram', 'trash',
  'grid', 'eye', 'moon',
] as const;

export type IconName = (typeof names)[number];
export type IconVariant = 'botanical' | 'flat';
/** Lijndikte. `bold` is ~55% zwaarder; gebruikt in de navigatiebalk, waar de
 *  normale lijn bij 13-20 px wegvalt tegen de tekst ernaast. */
export type IconWeight = 'regular' | 'bold';

/** Onder deze maat wordt de botanische tekening modderig; dan de vlakke glyph. */
export const BOTANICAL_MIN_SIZE = 18;

export const iconUrl = (name: IconName, variant: IconVariant, weight: IconWeight = 'regular') => {
  const dir =
    variant === 'flat'
      ? weight === 'bold' ? 'flat-bold' : 'flat'
      : weight === 'bold' ? 'bold' : '';
  return dir ? `/icons/ui/${dir}/${name}.svg` : `/icons/ui/${name}.svg`;
};

/** Iconen boven de vouw; worden in de layout voorgeladen. Gewicht meetellen,
 *  anders laadt de browser straks alsnog het verkeerde bestand. */
export const preloadedIcons: [IconName, IconVariant, IconWeight][] = [
  ['search', 'botanical', 'bold'], ['menu', 'botanical', 'bold'], ['bag', 'botanical', 'bold'],
  ['account', 'botanical', 'bold'], ['heart', 'botanical', 'bold'], ['chevron', 'flat', 'bold'],
];

export function Icon({
  name,
  size = 20,
  variant,
  weight = 'regular',
  style,
  className = '',
  ...rest
}: {
  name: IconName;
  size?: number;
  variant?: IconVariant;
  weight?: IconWeight;
} & HTMLAttributes<HTMLSpanElement>) {
  const layer: IconVariant = variant ?? (size >= BOTANICAL_MIN_SIZE ? 'botanical' : 'flat');
  return (
    <span
      aria-hidden="true"
      className={`vv-icon ${className}`}
      style={{ width: size, height: size, '--vv-icon': `url(${iconUrl(name, layer, weight)})`, ...style } as CSSProperties}
      {...rest}
    />
  );
}
