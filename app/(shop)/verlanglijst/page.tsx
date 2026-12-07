import type { Metadata } from 'next';
import { FooterCompact } from '@/components/Footer';
import { getProducts } from '@/lib/data';
import { Wishlist } from './Wishlist';

export const revalidate = 60;
export const metadata: Metadata = { title: 'Verlanglijst', robots: { index: false } };

export default async function Page() {
  const products = await getProducts();
  return (
    <>
      <div className="wrap pb-10 pt-16"><h1 className="h1">Uw <i>verlanglijst</i></h1></div>
      <Wishlist products={products} />
      <FooterCompact />
    </>
  );
}
