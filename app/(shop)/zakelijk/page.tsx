import type { Metadata } from 'next';
import { FooterCompact } from '@/components/Footer';
import { Icon, type IconName } from '@/components/Icon';
import { ImageBox } from '@/components/ImageBox';
import { QuoteForm } from './QuoteForm';

export const metadata: Metadata = {
  title: 'Zakelijk · Interieurprojecten',
  description: 'Mos- en plantenwanden, receptiecomposities en seizoensinrichting voor kantoren, hotels en boutiques. Zonder water of onderhoud.',
};

const make = [
  ['mos- en varenwand', 'Botanische wanden', 'Geconserveerd mos, varens en zijden accenten, op maat tot elke afmeting.'],
  ['receptiecompositie', 'Lobby & receptie', 'Statementcomposities in vaas of schaal, afgestemd op uw huisstijl.'],
  ['hotelsuite', 'Hospitality', 'Suites, restaurants en lounges, van één tafel tot het hele huis.'],
  ['seizoenswissel', 'Seizoensabonnement', 'Vier keer per jaar een nieuwe compositie, geplaatst door ons team.'],
];
const moss: [IconName, string][] = [
  ['leaf', 'Geen water, licht of onderhoud nodig'],
  ['check', 'Geluiddempend en prettig voor de akoestiek'],
  ['check', 'Brandvertragend behandeld op aanvraag'],
  ['grid', 'Op maat, in panelen of als één vlak'],
];
const steps = [
  ['01', 'Kennismaking', 'Op locatie of in het atelier: ruimte, sfeer en wensen.'],
  ['02', 'Ontwerp & voorstel', 'Moodboard, materiaalstalen en een heldere offerte.'],
  ['03', 'Atelier', 'Elk element met de hand gemaakt in Amsterdam.'],
  ['04', 'Plaatsing & nazorg', 'Installatie door ons team, inclusief periodieke controle.'],
];

export default function Page() {
  return (
    <>
      <section className="wrap grid items-end gap-10 pb-24 pt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-[72px] md:pb-28 md:pt-12">
        <div className="flex flex-col gap-7 md:pb-5">
          <div className="brandline">Zakelijk · Interieurprojecten</div>
          <h1 className="font-display text-[clamp(52px,5.83vw,84px)] leading-[.98] tracking-[-.015em]">Botanische <i>interieurs</i> die blijven.</h1>
          <p className="body-lg max-w-[440px] text-fg2 text-pretty">Mos- en plantenwanden, receptiecomposities en seizoensinrichting voor kantoren, hotels en boutiques. Ontworpen en gemaakt in ons atelier, zonder water of onderhoud.</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a href="#offerte" className="btn btn-primary">Vraag een voorstel aan</a>
            <a href="#projecten" className="btn btn-secondary">Bekijk projecten</a>
          </div>
        </div>
        <div className="frame-lg h-[360px] sm:h-[420px] md:h-[680px]">
          <ImageBox src="/corporate/corporate1.png" alt="Botanische moswand en zijden compositie in een zakelijke lobby" caption="projectbeeld — moswand in lobby, travertin balie, zijden orchideeën" className="flex-1 !p-[18px] !text-[12px]" sizes="(max-width: 899px) 100vw, 56vw" priority placeholderIndex={4} />
        </div>
      </section>

      <section id="maken" className="wrap flex scroll-mt-20 flex-col gap-12 bg-surface py-20 md:py-24">
        <h2 className="h3">Wat wij <i>maken</i></h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-6">
          {make.map(([cap, t, d], index) => (
            <div key={t} className="flex flex-col gap-4">
              <ImageBox alt={`${t} — zakelijke botanische inrichting van Vera & Valeur`} caption={cap} className="aspect-[4/5]" sizes="(max-width: 899px) 50vw, 25vw" placeholderIndex={index} />
              <h3 className="font-display text-[26px]">{t}</h3>
              <p className="body-sm text-fg2">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap grid items-center gap-12 py-24 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-24 md:py-28">
        <ImageBox src="/corporate/corporate2.png" alt="Detail van een handgemaakte moswand met kussenmos en rendiermos" caption="detail — moswand, structuur van kussenmos en rendiermos" className="aspect-[4/3] !p-[18px] !text-[12px]" sizes="(max-width: 899px) 100vw, 55vw" placeholderIndex={5} />
        <div className="flex flex-col gap-7">
          <div className="brandline">De mosswand</div>
          <h2 className="font-display text-[clamp(38px,3.6vw,52px)] leading-[1.05]">Levend van uiterlijk, <i>tijdloos</i> van aard.</h2>
          <ul className="flex flex-col border-t border-line">
            {moss.map(([i, t]) => <li key={t} className="flex items-center gap-4 border-b border-line py-4 text-[15px]"><Icon name={i} />{t}</li>)}
          </ul>
        </div>
      </section>

      <section className="wrap flex flex-col gap-10 pb-24 md:pb-28">
        <h2 className="h3">Werkwijze</h2>
        <ol className="grid gap-6 sm:grid-cols-2 md:grid-cols-4">
          {steps.map(([n, t, d]) => (
            <li key={n} className="flex flex-col gap-3 border-t border-outline pt-6">
              <div className="label text-accent">{n}</div>
              <h3 className="font-display text-[26px]">{t}</h3>
              <p className="body-sm text-fg2">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="projecten" className="wrap grid scroll-mt-20 gap-6 pb-24 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] md:pb-28">
        {[
          ['/corporate/corporate1.png', 'project — kantoor, mosswand 42 m²', 'Kantoor Zuidas', 'Botanische wand', 'aspect-[16/10]', '(max-width: 899px) 100vw, 50vw'],
          ['/corporate/corporate2.png', 'project — hotel', 'Boutique hotel', 'Hospitality', 'aspect-[16/10] md:aspect-auto md:flex-1', '(max-width: 899px) 100vw, 25vw'],
          ['/corporate/corporate3.png', 'project — boutique', 'Flagshipstore', 'Etalage', 'aspect-[16/10] md:aspect-auto md:flex-1', '(max-width: 899px) 100vw, 25vw'],
        ].map(([src, cap, t, k, cls, sizes], index) => (
          <div key={t} className="flex flex-col gap-[14px]">
            <ImageBox src={src} alt={`${t} — ${k.toLowerCase()} door Vera & Valeur`} caption={cap} className={cls} sizes={sizes} placeholderIndex={6 + index} />
            <div className="flex items-baseline justify-between text-[14px]">
              <span className="font-display text-[22px]">{t}</span><span className="text-muted">{k}</span>
            </div>
          </div>
        ))}
      </section>

      <section id="offerte" className="wrap scroll-mt-20 pb-24 md:pb-28">
        <div className="band grid gap-12 px-6 py-14 sm:px-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-20 md:px-16 md:py-[72px]">
          <div className="flex flex-col gap-6">
            <div className="brandline" style={{ color: 'var(--band-accent)' }}>Voorstel op maat</div>
            <h2 className="font-display text-[clamp(38px,3.6vw,52px)] leading-[1.05]">Vertel ons over <i>uw ruimte</i></h2>
            <p className="text-[16px] leading-[1.65] text-band-muted">Binnen twee werkdagen nemen wij persoonlijk contact op.</p>
          </div>
          <QuoteForm />
        </div>
      </section>
      <FooterCompact />
    </>
  );
}
