import type { Config } from 'tailwindcss';

const v = (name: string) => `var(--${name})`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '640px', md: '900px', lg: '1200px', xl: '1440px' },
    extend: {
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        fg: v('fg'),
        fg2: v('fg-2'),
        muted: v('muted'),
        faint: v('faint'),
        line: v('line'),
        frame: v('frame'),
        accent: v('accent'),
        outline: v('outline'),
        band: v('band-bg'),
        'band-fg': v('band-fg'),
        'band-muted': v('band-muted'),
        'band-accent': v('band-accent'),
        'band-line': v('band-line'),
        error: v('error'),
      },
      fontFamily: {
        display: ['var(--font-bodoni)', 'serif'],
        text: ['var(--font-playfair)', 'Georgia', 'serif'],
      },
      spacing: { gutter: 'var(--gutter)' },
    },
  },
  plugins: [],
};
export default config;
