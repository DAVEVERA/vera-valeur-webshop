import type { Metadata } from 'next';
import Link from 'next/link';
import { Medallion } from '@/components/Medallion';
import { FooterCompact } from '@/components/Footer';
import { VisualizerStudio } from '@/components/visualizer/VisualizerStudio';

export const metadata: Metadata = {
  title: 'Bekijk in jouw interieur',
  description:
    'Upload een foto van uw ruimte en bekijk zijden bloemen, vazen en schalen van Vera & Valeur op ware schaal in uw eigen interieur.',
};

export default function VisualizerPage({
  searchParams,
}: {
  searchParams?: { product?: string };
}) {
  const initialProductSlug =
    typeof searchParams?.product === 'string' ? searchParams.product : undefined;

  return (
    <>
      <nav
        aria-label="Kruimelpad"
        className="wrap flex gap-[10px] py-6 text-[13px] text-muted"
      >
        <Link href="/" className="hover:text-fg">
          Home
        </Link>
        <span>/</span>
        <span className="text-fg">Bekijk in jouw interieur</span>
      </nav>

      {/* Kop uit het ontwerp (Figma 4:5). Gecentreerd, want de keuzekaarten
          eronder staan dat ook — anders krijg je twee concurrerende koppen. */}
      <section className="wrap pb-10 pt-2 text-center md:pb-12">
        {/* Eén beeldmerk op de hele site; het losse Figma-medaillon dat hier
            stond is vervallen. */}
        <Medallion min={72} vw={9} max={104} className="mx-auto mb-7" />
        <h1 className="h2 mx-auto max-w-[760px] text-fg text-pretty">
          Ervaar de sfeer van <i>zijden bloemen</i> in uw ruimte.
        </h1>
      </section>

      <VisualizerStudio initialProductSlug={initialProductSlug} />

      <FooterCompact />
    </>
  );
}
