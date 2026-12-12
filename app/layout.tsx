import type { Metadata, Viewport } from 'next';
import { Bodoni_Moda, Playfair_Display } from 'next/font/google';
import { StoreProvider } from '@/components/StoreProvider';
import { preloadedIcons, iconUrl } from '@/components/Icon';
import { themeScript } from '@/components/ThemeToggle';
import { env } from '@/lib/env';
import './globals.css';

const bodoni = Bodoni_Moda({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-bodoni',
  display: 'swap',
});
// Playfair Display staat naast Bodoni Moda: Bodoni voor de koppen, Playfair
// voor alle lopende tekst en interface.
const playfair = Playfair_Display({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  weight: ['400', '500', '600'],
  variable: '--font-playfair',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: 'Vera & Valeur — Zijden bloemen · Haute Botanique', template: '%s · Vera & Valeur' },
  description: 'Zijden bloemen en duurzame botanicals, met de hand afgewerkt in Amsterdam en gecomponeerd met mondgeblazen glas en handgevormde keramiek. Bloei die blijft.',
  openGraph: { siteName: 'Vera & Valeur', locale: 'nl_NL', type: 'website' },
  icons: { icon: '/icon.png' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F1E7E1' },
    { media: '(prefers-color-scheme: dark)', color: '#241821' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" className={`${bodoni.variable} ${playfair.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Iconen boven de vouw alvast ophalen: een maskerafbeelding die nog laadt
            zou het element even als gevuld blokje tonen. */}
        {preloadedIcons.map(([n, v, w]) => (
          <link key={`${n}-${v}-${w}`} rel="preload" as="image" type="image/svg+xml" href={iconUrl(n, v, w)} />
        ))}
      </head>
      <body>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
