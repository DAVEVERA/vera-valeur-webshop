import { FooterCheckout } from '@/components/Footer';
import { Header } from '@/components/Header';

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header variant="checkout" />
      <main id="inhoud">{children}</main>
      <FooterCheckout />
    </>
  );
}
