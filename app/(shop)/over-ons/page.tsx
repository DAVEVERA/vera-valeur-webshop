import type { Metadata } from 'next';
import Link from 'next/link';
import { FooterCompact } from '@/components/Footer';
import { ImageBox } from '@/components/ImageBox';
import { Medallion } from '@/components/Medallion';

export const metadata: Metadata = {
  title: 'Over ons',
  description: 'Echte planten waar ze kunnen groeien. Blijvende botanische composities voor kantoor en thuis, afgestemd op ruimte, seizoen en sfeer.',
};

const pillars = [
  ['I', 'Aandacht voor echt groen', 'Echte planten horen te groeien op een plek waar zij de aandacht, het licht en de verzorging krijgen die ze nodig hebben.'],
  ['II', 'Blijvende bloei', 'Kleurvaste zijde en botanicals gaan seizoenen lang mee, zonder water, uitval of steeds opnieuw vervangen.'],
  ['III', 'Vrijheid in sfeer', 'Elke compositie kan worden herschikt en afgestemd op de ruimte, het seizoen en een nieuwe kleurwens.'],
];
const steps = [
  ['01', 'Observeren', 'Elke compositie begint bij de vorm, bloei en beweging van echte planten en bloemen.'],
  ['02', 'Selecteren', 'We kiezen materialen op kwaliteit, kleurvastheid en een natuurgetrouwe uitstraling.'],
  ['03', 'Afstemmen', 'Kleur, bloei en desgewenst een botanische geur worden afgestemd op de ruimte en het seizoen.'],
  ['04', 'Componeren', 'Bloem, botanical en vaas worden samengebracht tot één geheel dat opnieuw geschikt kan worden.'],
];

export default function Page() {
  return (
    <>
      <section className="wrap flex flex-col items-center gap-7 pb-20 pt-24 text-center md:pt-28">
        <div className="brandline">Over ons · Sinds MMXXVI</div>
        {/* Het medaillon draagt hier het merk; de kop blijft als tekst bestaan
            voor schermlezers en zoekmachines. */}
        <h1 className="sr-only">Vera &amp; Valeur</h1>
        <Medallion min={120} vw={18} max={220} />
        <p className="font-display text-[clamp(28px,2.5vw,36px)] italic leading-[1.2]">Ruimte voor wat leeft. Bloei die blijft.</p>
      </section>
      <section className="wrap pb-24 md:pb-28">
        <div className="frame-lg h-[340px] sm:h-[380px] md:h-[640px]">
          <ImageBox src="/heroes/hero-vazen-collectie-boutique-window.png" alt="Atelier en werktafel met zijden bloemen, botanicals en vazen" caption="sfeerbeeld — werktafel met zijden bloemen, botanicals en vazen" className="flex-1 !p-[18px] !text-[12px]" priority sizes="100vw" placeholderIndex={4} />
        </div>
      </section>

      <section className="wrap grid gap-8 pb-24 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-16 md:pb-28">
        <h2 className="label pt-3 text-muted">Ons verhaal</h2>
        <div className="flex flex-col gap-10">
          <p className="font-display text-[clamp(32px,3.33vw,48px)] leading-[1.15] text-pretty">
            Echte planten verdienen een plek waar zij kunnen <i>groeien</i> — met de aandacht en liefde die daarvoor nodig zijn.
          </p>
          <div className="grid gap-10 text-[17px] leading-[1.7] text-fg2 md:grid-cols-2">
            <p>Op kantoor krijgen echte planten lang niet altijd de aandacht die ze verdienen. Zonder vaste verzorging is al snel een tuinman nodig om ze gezond, in vorm en in leven te houden. Wij vinden dat levende planten moeten staan waar zij werkelijk kunnen groeien.</p>
            <p>Daarom laten we je kennismaken met een blijvend botanisch alternatief voor kantoor en thuis. Hoogwaardige zijden bloemen en botanicals brengen kleur, bloei en sfeer, zonder dat daarvoor een plant hoeft te verwelken. De compositie kan bovendien steeds opnieuw worden geschikt en met de seizoenen meebewegen.</p>
          </div>
          <p className="max-w-[860px] text-[17px] leading-[1.7] text-fg2">
            Zo ontstaat meer vrijheid: voor levende planten, voor medewerkers die niet verantwoordelijk hoeven te zijn voor het onderhoud en voor iedereen die thuis wil variëren. Dat vraagt om kwaliteit en realisme in vorm, bloei en kleur — en desgewenst zelfs in geur. De vaas is daarbij geen bijzaak, maar het fundament dat de compositie afmaakt.
          </p>
        </div>
      </section>

      <section className="wrap grid gap-12 bg-surface py-20 md:grid-cols-3 md:py-24">
        {pillars.map(([n, t, d]) => (
          <div key={n} className="flex flex-col gap-4 border-t border-outline pt-7">
            <div className="font-display text-[56px] leading-none text-accent">{n}</div>
            <h3 className="h5">{t}</h3>
            <p className="text-[16px] leading-[1.65] text-fg2">{d}</p>
          </div>
        ))}
      </section>

      <section className="wrap grid items-center gap-12 py-24 md:grid-cols-2 md:gap-24 md:py-28">
        <ImageBox alt="Handen die een zijden pioen vormen in het atelier" caption="portret — handen die een zijden pioen vormen" className="aspect-[4/5] !p-[18px] !text-[12px]" sizes="(max-width: 899px) 100vw, 50vw" placeholderIndex={1} />
        <figure className="flex flex-col gap-8">
          <blockquote className="quote text-pretty">“Wat leeft, verdient aandacht. Wat blijft, verdient dezelfde zorg in vorm, kleur en compositie.”</blockquote>
          <figcaption className="label text-muted">— Het atelier</figcaption>
        </figure>
      </section>

      <section className="wrap flex flex-col gap-10 pb-24 md:pb-28">
        <h2 className="h3">Van <i>natuur</i> tot compositie</h2>
        <ol className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
          {steps.map(([n, t, d]) => (
            <li key={n} className="flex flex-col gap-3">
              <div className="text-[12px] font-medium tracking-[.16em] text-accent">{n}</div>
              <h3 className="font-display text-[26px]">{t}</h3>
              <p className="body-sm text-fg2">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap pb-24 md:pb-28">
        <div className="feature grid md:grid-cols-2">
          <div className="flex flex-col justify-center gap-6 px-8 py-14 md:px-16 md:py-[72px]">
            <div className="brandline" style={{ color: 'var(--feature-accent)' }}>Persoonlijk advies</div>
            <h2 className="font-display text-[clamp(38px,3.6vw,52px)] leading-[1.05]">Botanische sfeer, <i>op maat</i></h2>
            <p className="max-w-[420px] text-[16px] leading-[1.65]" style={{ color: 'var(--feature-muted)' }}>Voor kantoor of thuis: een compositie die past bij de ruimte en met de seizoenen kan meebewegen.</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a href="mailto:atelier@veraetvaleur.nl" className="btn btn-feature">Neem contact op</a>
              <Link href="/zakelijk" className="btn btn-feature-ghost">Interieurprojecten</Link>
            </div>
          </div>
          <ImageBox src="/heroes/hero-vazen-collectie-blush-podium.png" alt="De showroom van Vera & Valeur bij avondlicht" caption="sfeerbeeld — showroom, avondlicht" variant="feature" className="min-h-[320px] !p-[18px] !text-[12px] md:min-h-[480px]" sizes="(max-width: 899px) 100vw, 50vw" placeholderIndex={6} />
        </div>
      </section>
      <FooterCompact />
    </>
  );
}
