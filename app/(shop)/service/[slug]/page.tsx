import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FooterCompact } from '@/components/Footer';

type Page = { title: string; heading: string; intro: string; draft?: boolean; sections: { h: string; p: string[] }[] };

const pages: Record<string, Page> = {
  'bezorging-retour': {
    title: 'Bezorging & retour', heading: 'Bezorging &amp; <i>retour</i>',
    intro: 'Elk stuk wordt in het atelier met zorg verpakt in onze signatuurdoos en verzekerd verzonden.',
    sections: [
      { h: 'Bezorging', p: ['Standaard bezorging in Nederland en België is kosteloos vanaf € 250; daaronder rekenen wij € 9,95. Wij bezorgen binnen 2–3 werkdagen, ook op zaterdag.', 'Witte handschoen (€ 45): wij bezorgen op afspraak en plaatsen de compositie voor u. Ophalen in het atelier in Amsterdam is kosteloos en mogelijk vanaf de volgende werkdag.', 'Wij bezorgen ook in Luxemburg en Duitsland.'] },
      { h: 'Retour', p: ['U heeft 30 dagen bedenktijd na ontvangst. Meld uw retour via atelier@veraetvaleur.nl; u ontvangt een kosteloos retourlabel. Grote stukken halen wij zelf op.', 'Composities op maat en gepersonaliseerde stukken zijn uitgezonderd van retour.', 'Na ontvangst en controle betalen wij het aankoopbedrag binnen 14 dagen terug via de oorspronkelijke betaalmethode.'] },
    ],
  },
  verzorging: {
    title: 'Verzorging', heading: '<i>Verzorging</i>',
    intro: 'Drie handelingen per seizoen, meer is niet nodig.',
    sections: [
      { h: 'Zijde', p: ['Afstoffen met een zachte kwast of een föhn op de koude stand. Gebruik geen water of reinigingsmiddelen.', 'Plaats composities niet in de volle zon of direct boven een warmtebron. Onze zijde is kleurvast en UV-bestendig, maar blijft zo het langst als nieuw.', 'De stelen hebben een flexibele kern: buig ze gerust bij om de compositie te schikken.'] },
      { h: 'Botanicals & mos', p: ['Geconserveerde botanicals en mos hebben geen water of licht nodig. Niet besproeien en uit direct zonlicht houden.'] },
      { h: 'Glas, keramiek & travertin', p: ['Afnemen met een zachte, droge of licht vochtige doek. Niet in de vaatwasser. Gebruik op travertin geen zure reinigers.'] },
    ],
  },
  voorwaarden: {
    title: 'Algemene voorwaarden', heading: 'Algemene <i>voorwaarden</i>', draft: true,
    intro: 'Op alle bestellingen bij Vera & Valeur zijn deze voorwaarden van toepassing.',
    sections: [
      { h: 'Bestellen en betalen', p: ['Alle prijzen zijn in euro en inclusief 21% btw. Betalen kan met iDEAL, Bancontact, creditcard en Klarna via onze betaalpartner Stripe.', 'Een overeenkomst komt tot stand zodra wij uw betaling hebben ontvangen en de bestelling per e-mail hebben bevestigd.'] },
      { h: 'Herroepingsrecht', p: ['U heeft 30 dagen bedenktijd. Stukken op maat zijn uitgezonderd.'] },
      { h: 'Garantie en klachten', p: ['Heeft u een klacht? Neem binnen 14 dagen na ontvangst contact op via atelier@veraetvaleur.nl. Wij zoeken samen met u naar een passende oplossing.'] },
    ],
  },
  privacy: {
    title: 'Privacy', heading: '<i>Privacy</i>', draft: true,
    intro: 'Wij gaan zorgvuldig om met uw gegevens en gebruiken ze uitsluitend om uw bestelling of afspraak af te handelen.',
    sections: [
      { h: 'Welke gegevens', p: ['Naam, e-mailadres, telefoonnummer en adres voor bestellingen en afspraken. Betaalgegevens worden verwerkt door Stripe en niet door ons opgeslagen.'] },
      { h: 'Seizoensbericht', p: ['Als u zich inschrijft, gebruiken wij uw e-mailadres alleen voor het Seizoensbericht. Uitschrijven kan met één klik onderaan elk bericht.'] },
      { h: 'Uw rechten', p: ['U kunt uw gegevens altijd inzien, laten corrigeren of laten verwijderen via atelier@veraetvaleur.nl.'] },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const p = pages[params.slug];
  return p ? { title: p.title, description: p.intro } : {};
}

export default function Service({ params }: { params: { slug: string } }) {
  const page = pages[params.slug];
  if (!page) notFound();
  return (
    <>
      <section className="wrap grid items-end gap-6 pb-14 pt-16 md:grid-cols-2 md:gap-16 md:pt-20">
        <div className="flex flex-col gap-5">
          <div className="brandline">Service</div>
          <h1 className="h1" dangerouslySetInnerHTML={{ __html: page.heading }} />
        </div>
        <p className="body-lg max-w-[460px] text-fg2 md:justify-self-end">{page.intro}</p>
      </section>
      <section className="wrap grid gap-10 pb-24 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-16 md:pb-28">
        <aside className="flex flex-col gap-3 text-[14px]">
          {Object.entries(pages).map(([slug, p]) => (
            <Link key={slug} href={`/service/${slug}`} className={slug === params.slug ? 'text-fg' : 'text-muted hover:text-fg'}>{p.title}</Link>
          ))}
          <a href="mailto:atelier@veraetvaleur.nl" className="text-muted hover:text-fg">Contact</a>
        </aside>
        <div className="flex flex-col border-t border-outline">
          {page.draft && <p className="border-b border-line py-4 text-[13px] text-accent">Concepttekst — laat deze pagina juridisch controleren vóór livegang.</p>}
          {page.sections.map((s) => (
            <div key={s.h} className="flex flex-col gap-4 border-b border-line py-8">
              <h2 className="h5">{s.h}</h2>
              {s.p.map((t) => <p key={t} className="max-w-[680px] text-[16px] leading-[1.65] text-fg2">{t}</p>)}
            </div>
          ))}
        </div>
      </section>
      <FooterCompact />
    </>
  );
}
