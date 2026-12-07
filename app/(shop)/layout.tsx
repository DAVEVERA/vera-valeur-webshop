import { Header } from '@/components/Header';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:bg-surface focus:px-4 focus:py-2">Naar de inhoud</a>
      <Header />
      <main id="inhoud">{children}</main>
    </>
  );
}
