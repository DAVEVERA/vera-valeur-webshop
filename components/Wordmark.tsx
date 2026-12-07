/** Woordmerk (5a): Bodoni Moda 400, .08em, ampersand cursief in accent. */
export function Wordmark({
  size = 32,
  tracking = '.08em',
  ampClass = 'text-accent',
  className = '',
}: {
  size?: number;
  tracking?: string;
  ampClass?: string;
  className?: string;
}) {
  return (
    <span
      className={`font-display uppercase leading-none whitespace-nowrap ${className}`}
      style={{ fontSize: size, letterSpacing: tracking }}
    >
      Vera <i className={`normal-case ${ampClass}`}>&amp;</i> Valeur
    </span>
  );
}

export function Monogram({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`font-display uppercase leading-none ${className}`} style={{ fontSize: size, letterSpacing: '.08em' }}>
      V<i className="normal-case text-accent">&amp;</i>V
    </span>
  );
}
