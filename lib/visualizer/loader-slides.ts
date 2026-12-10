export interface LoaderSlide {
  id: string;
  imageUrl: string;
  eyebrow: string;
  title: string;
  subtitle: string;
}

/**
 * 5 slides voor de schuivende Visualizer-loader.
 * Vervang eenvoudig de `imageUrl`-paden door 5 eigen afbeeldingen onder
 * `public/images/visualizer-loader/` zodra deze gereed zijn.
 */
export const LOADER_SLIDES: LoaderSlide[] = [
  {
    id: 'slide-1',
    imageUrl: '/heroes/hero-sculpturale-vaas-protea-orchidee.png',
    eyebrow: 'Haute Botanique',
    title: 'Met de hand samengesteld in Amsterdam',
    subtitle: 'Elke zijden bloem wordt blad voor blad gevormd en op kleur geselecteerd voor blijvende diepte.',
  },
  {
    id: 'slide-2',
    imageUrl: '/heroes/hero-vazen-collectie-boogetalage.png',
    eyebrow: 'Vorm & materiaal',
    title: 'Mondgeblazen glas en handgevormd keramiek',
    subtitle: 'Onze vazen en schalen worden in kleine oplage gekozen op glazuur, textuur en balans.',
  },
  {
    id: 'slide-3',
    imageUrl: '/heroes/hero-vazen-collectie-blush-podium.png',
    eyebrow: 'Ware schaal',
    title: 'Afgestemd op het licht in uw ruimte',
    subtitle: 'We lezen kleurtemperatuur, schaduwrichting en perspectief zodat het stuk natuurlijk opgaat in uw interieur.',
  },
  {
    id: 'slide-4',
    imageUrl: '/heroes/hero-stenen-voetschaal-bloemstuk.png',
    eyebrow: 'Bloei die blijft',
    title: 'Seizoenen lang zonder onderhoud',
    subtitle: 'Geen water, geen uitval — alleen rust, ritme en verfijning op tafel, dressoir of schouw.',
  },
  {
    id: 'slide-5',
    imageUrl: '/heroes/hero-vazen-collectie-boutique-window.png',
    eyebrow: 'Persoonlijk te verfijnen',
    title: 'Wissel zo van plek, licht en combinatie',
    subtitle: 'Zodra uw voorbeeld klaar is, probeert u direct andere posities, sferen en combinaties uit.',
  },
];
