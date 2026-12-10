import bloominggoodCatalog from './bloominggood-catalog.json';
import catalogHoverPairs from './catalog-hover-pairs.json';
import type { Category, CategorySlug, ColorOption, JournalPost, MaterialType, Product, SeasonSlug, StemOption } from './types';

/**
 * Startcatalogus. Wordt gebruikt zolang Supabase niet is gekoppeld,
 * en als bron voor supabase/seed.sql (npm run seed:sql).
 */

export const categories: Category[] = [
  { slug: 'zijden-bloemen', name: 'Zijden bloemen', tile: 'stripe', image_caption: 'categorie — zijden bloemen', image_url: '/images/bloominggood/jardin-exotique-studio-compositie.webp', sort: 1 },
  { slug: 'vazen', name: 'Vazen', tile: 'b', image_caption: 'categorie — vazen', image_url: '/images/bloominggood/vase-plisse-vrijstaand.webp', sort: 2 },
  { slug: 'seizoenscollectie', name: 'Seizoenscollectie', tile: 'a', image_caption: 'categorie — seizoenscollectie', image_url: '/images/bloominggood/couronne-pinede-vrijstaand.webp', sort: 3 },
  { slug: 'botanicals', name: 'Botanicals', tile: 'a', image_caption: 'categorie — botanicals', image_url: '/images/bloemstukken/eucalyptus-sepia-portret.png', sort: 4 },
  { slug: 'schalen-displays', name: 'Schalen & displays', tile: 'stripe', image_caption: 'categorie — schalen & displays', image_url: '/images/schalen/plateau-terracotta-vrijstaand.png', sort: 5 },
];

const roseColors = [
  { name: 'Rose Ancien', hex: '#C99A9E' },
  { name: 'Poudre', hex: '#F1E7E1' },
  { name: 'Bordeaux', hex: '#5E3440' },
];

const care = 'Af en toe afstoffen met een zachte kwast of koude föhn. Niet in direct zonlicht boven een warmtebron plaatsen. Geen water nodig.';
const careGlass = 'Afnemen met een zachte, droge doek. Niet geschikt voor de vaatwasser. Vermijd grote temperatuurverschillen.';

const p = (x: Partial<Product> & Pick<Product, 'slug' | 'name' | 'category' | 'material_label' | 'material_type' | 'price' | 'description' | 'image_caption'>): Product => ({
  id: x.slug,
  details: {},
  height_cm: 40,
  badge: null,
  edition_size: null,
  stock: 10,
  colors: [],
  stem_options: null,
  pairs_with: [],
  collection: null,
  featured: 0,
  images: [],
  craft_title: null,
  craft_body: null,
  ...x,
});

export const curatedProducts: Product[] = [
  p({
    slug: 'pivoine-sauvage', name: 'Pivoine Sauvage', category: 'zijden-bloemen', material_label: 'Zijde · 7 stelen', material_type: 'Zijde',
    price: 124000, height_cm: 62, badge: 'nieuw', edition_size: 120, stock: 14, collection: 'herfst-mmxxvi', featured: 100,
    description: 'Zeven pioenen in verschillende stadia van bloei, blad voor blad gevormd uit zijde en met de hand geverfd in oud-roze en poeder. Hoogte circa 62 cm.',
    details: {
      materiaal: 'Zijde met flexibele kern van verzinkt staal. Hoogte circa 62 cm, doorsnede boeket circa 45 cm. Bloemdiameter 11–15 cm.',
      verzorging: care,
    },
    colors: roseColors,
    stem_options: [
      { label: '5 stelen', price: 94000, available: true },
      { label: '7 stelen', price: 124000, available: true },
      { label: '9 stelen', price: 154000, available: true },
    ],
    pairs_with: ['vase-ondine', 'coupe-lune'],
    image_caption: 'productfoto — Pivoine Sauvage in Vase Facette Poudre',
    craft_title: 'Blad voor blad *gevormd*',
    craft_body: 'Voor één Pivoine Sauvage worden ruim zestig bloembladen gesneden, gestoomd en in lagen geverfd. Zo ontstaat de diepte van een echte pioen in volle bloei.',
  }),
  p({
    slug: 'vase-ondine', name: 'Vase Facette Poudre', category: 'vazen', material_label: 'Keramiek · Facetreliëf', material_type: 'Keramiek',
    price: 89000, height_cm: 40, stock: 8, collection: 'herfst-mmxxvi', featured: 90,
    description: 'Hoge keramieken vaas in poederroze met een scherp gesneden facetstructuur en matte, steenachtige huid. De smalle opening ondersteunt lange boeketten.',
    details: { materiaal: 'Keramiek met mat facetoppervlak. Hoogte circa 40 cm.', verzorging: careGlass },
    image_caption: 'productfoto — Vase Facette Poudre',
  }),
  p({
    slug: 'coupe-lune', name: 'Coupe Lune', category: 'schalen-displays', material_label: 'Keramiek · Handgevormd', material_type: 'Keramiek',
    price: 64000, height_cm: 14, stock: 10, collection: 'herfst-mmxxvi', featured: 80,
    description: 'Lage schaal op voet, handgevormd en mat geglazuurd. Voor een liggende compositie of als stuk op zichzelf.',
    details: { materiaal: 'Steengoed, mat glazuur. Doorsnede 34 cm, hoogte 14 cm.', verzorging: careGlass },
    image_caption: 'productfoto — schaal Coupe Lune',
  }),
  p({
    slug: 'eucalyptus-argente', name: 'Eucalyptus Argenté', category: 'botanicals', material_label: 'Botanical · 5 takken', material_type: 'Botanical',
    price: 32000, height_cm: 70, stock: 30, collection: 'herfst-mmxxvi', featured: 70,
    description: 'Vijf takken zilvergroene eucalyptus, geconserveerd en met de hand bijgekleurd. Zacht van blad, seizoenen lang mooi.',
    details: { materiaal: 'Geconserveerde eucalyptus. Lengte circa 70 cm.', verzorging: care },
    colors: [{ name: 'Zilvergroen', hex: '#9AA79A' }],
    image_caption: 'productfoto — eucalyptus',
  }),
  p({
    slug: 'rose-de-mai', name: 'Rose de Mai', category: 'zijden-bloemen', material_label: 'Zijde · 12 stelen', material_type: 'Zijde',
    price: 98000, height_cm: 48, badge: 'gelimiteerd', edition_size: 120, stock: 6, collection: 'herfst-mmxxvi', featured: 60,
    description: 'Twaalf tuinrozen in volle bloei, elk blad apart geverfd in drie lagen. Een compositie die de geur bijna laat raden.',
    details: { materiaal: 'Zijde met flexibele kern. Hoogte circa 48 cm.', verzorging: care },
    colors: roseColors,
    pairs_with: ['vase-ondine', 'bol-ombre'],
    image_caption: 'productfoto — roos',
  }),
  p({
    slug: 'vase-colonne', name: 'Coupe Colonne', category: 'schalen-displays', material_label: 'Travertin · Voetschaal', material_type: 'Travertin',
    price: 168000, height_cm: 22, stock: 4, featured: 50,
    description: 'Royale voetschaal van licht travertin met een brede, lage kom. Ontworpen voor een liggende botanische compositie of als sculpturaal object.',
    details: { materiaal: 'Licht travertin met zichtbare poriën. Brede kom op korte cilindrische voet.', verzorging: 'Afnemen met een vochtige doek. Geen zure reinigers gebruiken.' },
    image_caption: 'productfoto — Coupe Colonne',
  }),
  p({
    slug: 'orchidee-blanche', name: 'Orchidée Poudrée', category: 'zijden-bloemen', material_label: 'Zijde · Ateliercompositie', material_type: 'Zijde',
    price: 76000, height_cm: 58, stock: 9, featured: 40,
    description: 'Luchtige compositie met roze orchideeën, lisianthus, ridderspoor en fijne bloemtakken. De poedertinten worden verdiept met donkerpaarse accenten.',
    details: { materiaal: 'Zijde met flexibele stelen. Hoogte circa 58 cm.', verzorging: care },
    image_caption: 'productfoto — Orchidée Poudrée',
  }),
  p({
    slug: 'bol-ombre', name: 'Vase Facette Sauge', category: 'vazen', material_label: 'Keramiek · Facetreliëf', material_type: 'Keramiek',
    price: 54000, height_cm: 40, stock: 12, featured: 35,
    description: 'Hoge keramieken vaas in saliegroen met een geometrische facetstructuur en matte afwerking. Het koele groen vormt een rustige basis voor lichte bloemen.',
    details: { materiaal: 'Keramiek met mat facetoppervlak. Hoogte circa 40 cm.', verzorging: careGlass },
    image_caption: 'productfoto — Vase Facette Sauge',
  }),
  p({
    slug: 'hortensia-poudre', name: 'Aube Bleue', category: 'zijden-bloemen', material_label: 'Zijde · Ateliercompositie', material_type: 'Zijde',
    price: 69000, height_cm: 50, stock: 0, featured: 30,
    description: 'Luchtig boeket met perzikkleurige dahlia, blauwe ridderspoor, witte hortensia en eucalyptus. De zachte basis krijgt hoogte door de helderblauwe bloemtakken.',
    details: { materiaal: 'Zijde met flexibele kern. Hoogte circa 50 cm.', verzorging: care },
    colors: [{ name: 'Pêche', hex: '#E8B09B' }, { name: 'Bleu ciel', hex: '#9AB6D8' }],
    image_caption: 'productfoto — Aube Bleue',
  }),
  p({
    slug: 'plateau-laiton', name: 'Plateau Terracotta', category: 'schalen-displays', material_label: 'Keramiek · Messing voet', material_type: 'Keramiek',
    price: 115000, height_cm: 6, stock: 5, featured: 25,
    description: 'Rond terracottakleurig plateau op een lage voet van geborsteld messing. Voor kaarsen, kleine vazen of een compacte botanische opstelling.',
    details: { materiaal: 'Keramieken blad met lage messing voet. Doorsnede circa 48 cm.', verzorging: 'Afnemen met een zachte, droge doek.' },
    image_caption: 'productfoto — Plateau Terracotta',
  }),
  p({
    slug: 'lys-martagon', name: 'Lys Martagon', category: 'zijden-bloemen', material_label: 'Zijde · 5 stelen', material_type: 'Zijde',
    price: 58000, height_cm: 74, badge: 'nieuw', stock: 11, featured: 20,
    description: 'Turkse lelies met teruggebogen bloemblaadjes en gespikkeld hart. Hoog en luchtig.',
    details: { materiaal: 'Zijde met flexibele kern. Hoogte circa 74 cm.', verzorging: care },
    colors: [{ name: 'Rose Ancien', hex: '#C99A9E' }, { name: 'Poudre', hex: '#F1E7E1' }],
    image_caption: 'productfoto — lelie',
  }),
  p({
    slug: 'branche-de-cerisier', name: 'Calla Ivoire', category: 'zijden-bloemen', material_label: 'Zijde · 3 stelen', material_type: 'Zijde',
    price: 42000, height_cm: 58, stock: 15, collection: 'herfst-mmxxvi', featured: 18,
    description: 'Minimalistische compositie van ivoorwitte calla’s en een fijne bloesemtak. De lange stelen en beperkte bezetting geven het stuk een heldere lijn.',
    details: { materiaal: 'Zijde met flexibele kern. Hoogte circa 58 cm.', verzorging: care },
    image_caption: 'productfoto — Calla Ivoire',
  }),
  p({
    slug: 'renoncule-pale', name: 'Renoncule Pâle', category: 'zijden-bloemen', material_label: 'Zijde · 9 stelen', material_type: 'Zijde',
    price: 64000, height_cm: 42, stock: 7, collection: 'herfst-mmxxvi', featured: 16,
    description: 'Negen ranonkels met papierdunne bloembladen in lagen, van crème tot zacht abrikoos.',
    details: { materiaal: 'Zijde met flexibele kern. Hoogte circa 42 cm.', verzorging: care },
    colors: [{ name: 'Poudre', hex: '#F1E7E1' }, { name: 'Rose Ancien', hex: '#C99A9E' }],
    image_caption: 'productfoto — ranonkel',
  }),
  p({
    slug: 'fougere-argentee', name: 'Fougère Argentée', category: 'botanicals', material_label: 'Botanical · Geconserveerd', material_type: 'Botanical',
    price: 18000, height_cm: 55, stock: 25, featured: 14,
    description: 'Bundel geconserveerde varens met zilveren gloed. Geeft elke compositie lucht en beweging.',
    details: { materiaal: 'Geconserveerde varen. Lengte circa 55 cm.', verzorging: care },
    image_caption: 'productfoto — varen',
  }),
  p({
    slug: 'mousse-coussin', name: 'Mousse Coussin', category: 'botanicals', material_label: 'Geconserveerd mos · Schaal', material_type: 'Botanical',
    price: 26000, height_cm: 12, stock: 18, featured: 12,
    description: 'Kussenmos en rendiermos in een lage schaal: een stukje bos op tafel, zonder water of licht.',
    details: { materiaal: 'Geconserveerd mos in keramiek schaal. Doorsnede 26 cm.', verzorging: 'Niet besproeien. Uit direct zonlicht houden.' },
    image_caption: 'productfoto — mosschaal',
  }),
  p({
    slug: 'avoine-sauvage', name: 'Avoine Sauvage', category: 'botanicals', material_label: 'Gedroogd · Bundel', material_type: 'Botanical',
    price: 9500, height_cm: 80, stock: 40, featured: 10,
    description: 'Bundel wilde haver, gedroogd en licht gebleekt. Als accent of in een hoge vaas op zichzelf.',
    details: { materiaal: 'Gedroogde haver. Lengte circa 80 cm.', verzorging: care },
    image_caption: 'productfoto — wilde haver',
  }),
  p({
    slug: 'vase-fumee', name: 'Vase Facette Terracotta', category: 'vazen', material_label: 'Keramiek · Facetreliëf', material_type: 'Keramiek',
    price: 72000, height_cm: 40, stock: 6, featured: 8,
    description: 'Hoge keramieken vaas in warme terracotta met een geometrische facetstructuur en matte huid. De smalle opening houdt lange stelen compact bijeen.',
    details: { materiaal: 'Keramiek met mat facetoppervlak. Hoogte circa 40 cm.', verzorging: careGlass },
    image_caption: 'productfoto — Vase Facette Terracotta',
  }),
  p({
    slug: 'coupe-travertin', name: 'Coupe Travertin', category: 'schalen-displays', material_label: 'Travertin', material_type: 'Travertin',
    price: 94000, height_cm: 10, stock: 3, badge: 'gelimiteerd', edition_size: 40, featured: 6,
    description: 'Ondiepe schaal uit één stuk travertin, met de natuurlijke poriën zichtbaar gelaten.',
    details: { materiaal: 'Travertin, ongevuld. Doorsnede 40 cm.', verzorging: 'Afnemen met een vochtige doek.' },
    image_caption: 'productfoto — schaal travertin',
  }),
];

type SupplierCatalogItem = {
  slug: string;
  name: string;
  category: CategorySlug;
  season: SeasonSlug | null;
  price: number;
  height_cm: number;
  material_label: string;
  material_type: MaterialType;
  description: string;
  images: string[];
  variants?: { title: string; price: number; sku?: string; available: boolean }[];
  colors?: ColorOption[];
  tags?: string[];
  bestseller?: boolean;
};

function cleanCustomerText(text: string): string {
  return text
    .replace(/blooming\s*good/gi, 'Vera & Valeur')
    .replace(/\bGood\s+Vase\.?\s*/gi, 'Vaas ')
    .replace(/\bGood\s+Bag\b/gi, 'Atelier Tas')
    .replace(/^Good\s+/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function mapSupplierProducts(items: SupplierCatalogItem[]): Product[] {
  const categoryCounters: Record<string, number> = {};

  return items.map((item) => {
    const idx = categoryCounters[item.category] ?? 0;
    categoryCounters[item.category] = idx + 1;

    const cleanName = cleanCustomerText(item.name);
    const cleanDescription = cleanCustomerText(item.description);
    const meaningfulVariants: StemOption[] | null =
      item.variants && item.variants.length > 1
        ? item.variants.map((v) => ({
            label: cleanCustomerText(v.title),
            price: v.price,
            available: v.available,
          }))
        : null;

    // Gebalanceerde featured-score zodat homepage boeketten, vazen en seizoensstukken toont
    let featured = 0;
    if (item.bestseller) {
      featured = 95 - idx;
    } else if (idx < 3) {
      featured = item.category === 'vazen' ? 88 - idx * 2 : item.category === 'seizoenscollectie' ? 86 - idx * 2 : 84 - idx * 2;
    } else {
      featured = Math.max(1, 30 - idx);
    }

    const isGlassOrCeramic = item.material_type === 'Glas' || item.material_type === 'Keramiek';

    return p({
      slug: item.slug,
      name: cleanName,
      category: item.category,
      material_label: item.material_label,
      material_type: item.material_type,
      price: item.price,
      height_cm: item.height_cm,
      badge: item.season === 'kerst' || item.season === 'lente' ? 'nieuw' : null,
      stock: 12,
      description: cleanDescription,
      details: {
        materiaal: `${item.material_label}. Hoogte circa ${item.height_cm} cm.`,
        verzorging: isGlassOrCeramic ? careGlass : care,
      },
      colors: item.colors ?? [],
      stem_options: meaningfulVariants,
      collection: item.season ?? null,
      season: item.season ?? null,
      featured,
      image_caption: `productfoto — ${cleanName}`,
      images: item.images,
    });
  });
}

type CatalogHoverPair = {
  category: string;
  primary: string;
  hover: string;
  hover_label?: string;
  hover_vase_slug?: string;
  hover_vase_name?: string;
};

const hoverPairsMap = catalogHoverPairs as Record<string, CatalogHoverPair>;

function applyHoverPair(product: Product): Product {
  const pair = hoverPairsMap[product.slug];
  if (!pair) return product;
  const extras = (product.images ?? []).filter((img) => img && img !== pair.primary && img !== pair.hover);
  return {
    ...product,
    images: [pair.primary, pair.hover, ...extras],
    hover_image: pair.hover,
    hover_label: pair.hover_label ?? null,
    hover_vase_slug: pair.hover_vase_slug ?? null,
    hover_vase_name: pair.hover_vase_name ?? null,
  };
}

const supplierProducts = mapSupplierProducts(bloominggoodCatalog as SupplierCatalogItem[]);
const seenSlugs = new Set(curatedProducts.map((item) => item.slug));

export const products: Product[] = [
  ...curatedProducts,
  ...supplierProducts.filter((item) => {
    if (seenSlugs.has(item.slug)) return false;
    seenSlugs.add(item.slug);
    return true;
  }),
].map(applyHoverPair);

export const journal: JournalPost[] = [
  {
    slug: 'een-herfsttafel-aan-de-herengracht',
    title: 'Een herfsttafel aan de *Herengracht*',
    category: 'Interieur', read_minutes: 6, featured: true,
    excerpt: 'Hoe interieurontwerper Lotte de Wit een zeventiende-eeuwse eetkamer liet bloeien met zijden pioenen, rookglas en travertin.',
    intro: 'Hoe interieurontwerper Lotte de Wit een zeventiende-eeuwse eetkamer liet bloeien met zijden pioenen, rookglas en travertin.',
    author: 'Het atelier', cover_caption: 'artikelbeeld — grachtenpand, eettafel met Pivoine Sauvage', cover_url: null,
    published_at: '2026-10-12',
    body: [
      { type: 'p', dropcap: true, text: 'De eetkamer aan de Herengracht heeft plafonds van bijna vijf meter. Wie daar een tafel aankleedt, merkt al snel dat een klein boeket verdwijnt. Lotte koos daarom voor hoogte: drie composities in oplopende maat, verbonden door één kleur.' },
      { type: 'p', text: 'Het hart vormt de Pivoine Sauvage in Rose Ancien, in vaas Ondine. Daaromheen eucalyptus en een enkele tak zijden kersenbloesem, net buiten het seizoen — een knipoog die alleen zijde toestaat.' },
      { type: 'quote', text: '“Je componeert niet voor één avond, maar voor elk seizoen dat volgt.”' },
      { type: 'images', images: [
        { label: 'detail — tafel', caption: 'Vase Ondine, mondgeblazen in Leerdam.' },
        { label: 'detail — schouw', caption: 'Coupe Lune op de schouw, met eucalyptus.' },
      ] },
      { type: 'h', text: 'Eén kleur, drie hoogtes' },
      { type: 'p', text: 'Door de kleur vast te houden en de hoogte te variëren, blijft de tafel rustig, ook met kaarslicht en volle borden. In het voorjaar wisselt Lotte alleen de botanicals; de pioenen blijven staan.' },
    ],
    shop_slugs: ['pivoine-sauvage', 'vase-ondine', 'eucalyptus-argente', 'coupe-lune'],
  },
  {
    slug: 'zestig-bladen-voor-een-pioen', title: 'Zestig bladen voor één pioen', category: 'Ambacht', read_minutes: 4, featured: false,
    excerpt: 'Een dag aan de werktafel, van zijdebaal tot bloem in volle bloei.',
    intro: 'Een dag aan de werktafel, van zijdebaal tot bloem in volle bloei.',
    author: 'Het atelier', cover_caption: 'artikelbeeld — handen die een blad verven', cover_url: null, published_at: '2026-10-02',
    body: [
      { type: 'p', dropcap: true, text: 'Het begint met een baal ongeverfde zijde en een echte pioen op de werktafel. Elk blad wordt overgetrokken, gesneden en met een verwarmd ijzer in vorm gebracht.' },
      { type: 'p', text: 'Daarna volgt de kleur: in lagen, van de rand naar het hart, tot de nerven en tinten kloppen. Pas als zestig bladen klaar zijn, wordt de bloem opgebouwd — van binnen naar buiten.' },
      { type: 'h', text: 'Geen twee gelijk' },
      { type: 'p', text: 'Omdat elk blad met de hand wordt geverfd, is geen pioen gelijk aan de vorige. Dat is precies de bedoeling.' },
    ],
    shop_slugs: ['pivoine-sauvage', 'rose-de-mai', 'renoncule-pale', 'lys-martagon'],
  },
  {
    slug: 'het-palet-van-de-herfst', title: 'Het palet van de herfst', category: 'Seizoen', read_minutes: null, featured: false,
    excerpt: 'Roest, rook en oud-roze: de tinten waarmee wij dit seizoen componeren.',
    intro: 'Roest, rook en oud-roze: de tinten waarmee wij dit seizoen componeren.',
    author: 'Het atelier', cover_caption: 'artikelbeeld — bundel droogbloemen', cover_url: null, published_at: '2026-09-24',
    body: [
      { type: 'p', dropcap: true, text: 'Elk seizoen begint in het atelier met een tafel vol stalen. Dit najaar kozen we voor roest, rook en oud-roze — tinten die warmte geven zonder zwaar te worden.' },
      { type: 'p', text: 'Rookglas en travertin vormen de basis; zijde in Rose Ancien en Bordeaux brengt de diepte.' },
    ],
    shop_slugs: ['bol-ombre', 'vase-colonne', 'rose-de-mai', 'avoine-sauvage'],
  },
  {
    slug: 'zo-blijft-zijde-mooi', title: 'Zo blijft zijde mooi', category: 'Verzorging', read_minutes: 3, featured: false,
    excerpt: 'Drie handelingen per seizoen, meer is niet nodig.',
    intro: 'Drie handelingen per seizoen, meer is niet nodig.',
    author: 'Het atelier', cover_caption: 'artikelbeeld — afstoffen met kwast', cover_url: null, published_at: '2026-09-10',
    body: [
      { type: 'p', dropcap: true, text: 'Zijden bloemen vragen weinig. Afstoffen met een zachte kwast of een koude föhn houdt ze helder.' },
      { type: 'h', text: 'Drie vuistregels' },
      { type: 'p', text: 'Niet in de volle zon boven een radiator, eens per seizoen afstoffen, en buig de stelen gerust bij: de flexibele kern is daarvoor gemaakt.' },
    ],
    shop_slugs: ['pivoine-sauvage', 'orchidee-blanche', 'hortensia-poudre', 'lys-martagon'],
  },
  {
    slug: 'groen-zonder-gieter', title: 'Groen zonder gieter', category: 'Zakelijk', read_minutes: 5, featured: false,
    excerpt: 'Waarom steeds meer kantoren kiezen voor geconserveerd mos.',
    intro: 'Waarom steeds meer kantoren kiezen voor geconserveerd mos.',
    author: 'Het atelier', cover_caption: 'artikelbeeld — mosswand kantoor', cover_url: null, published_at: '2026-08-28',
    body: [
      { type: 'p', dropcap: true, text: 'Een mosswand heeft geen water, licht of onderhoud nodig — en dempt bovendien geluid. Voor kantoren en hotels een groene keuze die blijft.' },
      { type: 'p', text: 'Wij maken elke wand op maat, in panelen of als één vlak, en plaatsen hem met ons eigen team.' },
    ],
    shop_slugs: ['mousse-coussin', 'fougere-argentee', 'eucalyptus-argente', 'plateau-laiton'],
  },
  {
    slug: 'bij-de-glasblazer-in-leerdam', title: 'Bij de glasblazer in Leerdam', category: 'Makers', read_minutes: 7, featured: false,
    excerpt: 'Het verhaal achter vaas Ondine, mondgeblazen in kleine oplage.',
    intro: 'Het verhaal achter vaas Ondine, mondgeblazen in kleine oplage.',
    author: 'Het atelier', cover_caption: 'artikelbeeld — glasblazer aan het werk', cover_url: null, published_at: '2026-08-14',
    body: [
      { type: 'p', dropcap: true, text: 'In Leerdam staat de oven al om zes uur ’s ochtends op temperatuur. Voor vaas Ondine is vakmanschap nodig dat je niet uit een boek leert.' },
      { type: 'p', text: 'Elke vaas krijgt zijn golf door een draaiende beweging in de laatste seconden voor het glas stolt. Geen twee zijn gelijk.' },
    ],
    shop_slugs: ['vase-ondine', 'bol-ombre', 'vase-fumee', 'pivoine-sauvage'],
  },
  {
    slug: 'een-vaas-drie-composities', title: 'Eén vaas, drie composities', category: 'Interieur', read_minutes: 4, featured: false,
    excerpt: 'Hoe u met de seizoenen meebeweegt zonder alles te vervangen.',
    intro: 'Hoe u met de seizoenen meebeweegt zonder alles te vervangen.',
    author: 'Het atelier', cover_caption: 'artikelbeeld — vaas op schouw', cover_url: null, published_at: '2026-07-30',
    body: [
      { type: 'p', dropcap: true, text: 'Een goede vaas gaat jaren mee. Door alleen de botanicals te wisselen, beweegt een compositie mee met het seizoen.' },
      { type: 'p', text: 'In de herfst eucalyptus en haver, in de winter varen en mos, in het voorjaar bloesem.' },
    ],
    shop_slugs: ['vase-colonne', 'eucalyptus-argente', 'branche-de-cerisier', 'avoine-sauvage'],
  },
];
