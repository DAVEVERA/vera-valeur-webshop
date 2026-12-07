import type { Metadata } from 'next';
import { FooterCompact } from '@/components/Footer';
import { Cart } from './Cart';

export const metadata: Metadata = { title: 'Uw collectie', robots: { index: false } };

export default function Page() {
  return (
    <>
      <Cart />
      <FooterCompact />
    </>
  );
}
