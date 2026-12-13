/**
 * Beeldmerk van Vera & Valeur.
 *
 * Het eerdere tekstwoordmerk en tekstmonogram zijn vervallen: het medaillon
 * draagt het merk nu overal. Zie git voor die oude varianten.
 */
/**
 * Medaillon-beeldmerk. Twee uitvoeringen van dezelfde tekening:
 * massief goud voor de lichte modus, opengewerkt voor de donkere — daar vormt
 * de achtergrond zelf het negatief. Het wisselen gebeurt in CSS (`.vv-mark`),
 * zodat de browser alleen de variant ophaalt die hij nodig heeft.
 */
export function Medallion({
  min = 44,
  vw = 4.4,
  max = 64,
  className = '',
}: {
  min?: number;
  vw?: number;
  max?: number;
  className?: string;
}) {
  const size = `clamp(${min}px, ${vw}vw, ${max}px)`;
  // Boven 128 px CSS schiet de 384 px-versie tekort op een 3x-scherm; dan de
  // 768 px-variant. Automatisch, zodat een grotere `max` nooit stilletjes een
  // wazig merk oplevert.
  const xl = max > 128;
  return (
    <span
      aria-hidden="true"
      className={`vv-mark${xl ? ' vv-mark--xl' : ''} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
