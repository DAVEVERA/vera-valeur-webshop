import type { Metadata, Viewport } from 'next';
import { Bodoni_Moda, Jost } from 'next/font/google';
import { StoreProvider } from '@/components/StoreProvider';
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
const jost = Jost({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-jost', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: 'Vera & Valeur — Zijden bloemen · Haute Botanique', template: '%s · Vera & Valeur' },
  description: 'Zijden bloemen en duurzame botanicals, met de hand afgewerkt in Amsterdam en gecomponeerd met mondgeblazen glas en handgevormde keramiek. Bloei die blijft.',
  openGraph: { siteName: 'Vera & Valeur', locale: 'nl_NL', type: 'website' },
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F1E7E1' },
    { media: '(prefers-color-scheme: dark)', color: '#241821' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" className={`${bodoni.variable} ${jost.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
