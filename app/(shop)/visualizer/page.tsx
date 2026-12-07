import type { Metadata } from 'next';
import Link from 'next/link';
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

      <section className="wrap pb-8 pt-2 md:pb-10">
        <div className="max-w-[680px]">
          <div className="brandline">Interieurvoorbeeld</div>
          <h1 className="h2 mt-3 text-fg">
            Bekijk in jouw <i>interieur</i>
          </h1>
          <p className="body-lg mt-4 text-fg2 text-pretty">
            Upload een foto van uw tafel, dressoir of vensterbank en kies direct een vaas, schaal of
            zijden boeket op ware grootte.
          </p>
        </div>
      </section>

      <VisualizerStudio initialProductSlug={initialProductSlug} />

      <FooterCompact />
    </>
  );
}
