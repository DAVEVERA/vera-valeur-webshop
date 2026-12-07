import Link from 'next/link';
import { FooterCompact } from '@/components/Footer';
import { Header } from '@/components/Header';

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="wrap flex min-h-[60vh] flex-col items-start justify-center gap-7 py-24">
        <div className="brandline">404</div>
        <h1 className="display">Deze bloem <i>bestaat niet</i>.</h1>
        <p className="body-lg max-w-[480px] text-fg2">De pagina die u zoekt is verplaatst of nooit gebloeid.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary">Naar de homepage</Link>
          <Link href="/collectie" className="btn btn-secondary">Alle stukken</Link>
        </div>
      </main>
      <FooterCompact />
    </>
  );
}
