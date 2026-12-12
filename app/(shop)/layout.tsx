import { Header } from '@/components/Header';
import { getCategoryCounts } from '@/lib/data';

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  // De dropdown is sinds het vervallen van de tabbalk de enige plek waar de
  // aantallen per categorie staan; daarom hier ophalen en meegeven.
  const counts = await getCategoryCounts();
  return (
    <>
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:bg-surface focus:px-4 focus:py-2">Naar de inhoud</a>
      <Header counts={counts} />
      <main id="inhoud">{children}</main>
    </>
  );
}
