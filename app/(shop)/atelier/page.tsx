import type { Metadata } from 'next';
import { Accordion } from '@/components/Accordion';
import { FooterCompact } from '@/components/Footer';
import { Icon } from '@/components/Icon';
import { ImageBox } from '@/components/ImageBox';
import { Booking } from './Booking';

export const metadata: Metadata = { title: 'Atelier op afspraak', description: 'Persoonlijk stijladvies met de collectie op tafel, of een compositie op maat voor uw interieur.' };

const faq = [
  { title: 'Hoe lang blijven zijden bloemen mooi?', body: 'Jarenlang. Onze zijde is kleurvast en UV-bestendig; af en toe afstoffen is voldoende.' },
  { title: 'Kan ik een compositie op maat laten maken?', body: 'Zeker. In het atelier stellen wij samen met u een compositie samen, afgestemd op uw interieur, vaas en gewenste hoogte. Plan hiervoor een afspraak in het atelier of aan huis.' },
  { title: 'Bezorgen jullie ook buiten Nederland?', body: 'Wij bezorgen in Nederland, België, Luxemburg en Duitsland. In Nederland en België kosteloos vanaf € 250. Witte-handschoenbezorging is mogelijk in Nederland en België.' },
  { title: 'Hoe werkt retourneren?', body: 'U heeft 30 dagen bedenktijd. Meld uw retour via atelier@veraetvaleur.nl; wij sturen een retourlabel en halen grote stukken zelf op. Stukken op maat zijn uitgezonderd van retour.' },
];

export default function Page() {
  return (
    <>
      <section className="wrap grid items-end gap-6 pb-16 pt-20 md:grid-cols-2 md:gap-16">
        <div className="flex flex-col gap-5">
          <div className="brandline">Contact</div>
          <h1 className="font-display text-[clamp(52px,6.1vw,88px)] leading-[.95] tracking-[-.015em]">Atelier <i>op afspraak</i></h1>
        </div>
        <p className="body-lg max-w-[460px] text-fg2 md:justify-self-end">Persoonlijk stijladvies met de collectie op tafel, of een compositie op maat voor uw interieur.</p>
      </section>

      <section className="wrap grid items-start gap-12 pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-20 md:pb-28">
        <div id="contact" className="flex flex-col gap-10 scroll-mt-24">
          <ImageBox src="/heroes/hero-vazen-collectie-boogetalage.png" alt="De showroom van Vera & Valeur in ochtendlicht" caption="sfeerbeeld — de showroom, ochtendlicht" className="aspect-[4/5] !p-[18px] !text-[12px]" sizes="(max-width: 1199px) 100vw, 38vw" placeholderIndex={3} />
          <ul className="flex flex-col border-t border-line text-[15px] leading-[1.6]">
            <li className="flex gap-4 border-b border-line py-[18px]"><Icon name="pin" /><span>Keizersgracht 000<br />1016 Amsterdam</span></li>
            <li className="flex gap-4 border-b border-line py-[18px]"><Icon name="calendar" /><span>Di – za · 10.00 – 18.00<br /><span className="text-muted">Uitsluitend op afspraak</span></span></li>
            <li className="flex gap-4 border-b border-line py-[18px]"><Icon name="phone" /><a href="tel:+31200000000" className="hover:text-accent">+31 20 000 00 00</a></li>
            <li className="flex gap-4 border-b border-line py-[18px]"><Icon name="mail" /><a href="mailto:atelier@veraetvaleur.nl" className="hover:text-accent">atelier@veraetvaleur.nl</a></li>
          </ul>
        </div>
        <Booking />
      </section>

      <section className="wrap grid gap-10 pb-24 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-16 md:pb-28">
        <h2 className="h3">Veelgestelde <i>vragen</i></h2>
        <Accordion items={faq} serif topBorder="strong" />
      </section>
      <FooterCompact />
    </>
  );
}
