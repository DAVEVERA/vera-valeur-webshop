import { products as shopProducts } from '../seed';
import { placeholderImageForKey } from '../placeholder-images';
import type { Product } from '../types';
import type {
  VisualizerCategory,
  VisualizerCategoryMeta,
  VisualizerProduct,
  VisualizerVariant,
} from './types';

export const VISUALIZER_CATEGORIES: VisualizerCategoryMeta[] = [
  {
    id: 'vazen',
    label: 'Vazen',
    description: 'Sculpturale keramieken en gefacetteerde vazen voor tafel, dressoir of vensterbank.',
  },
  {
    id: 'schalen',
    label: 'Schalen',
    description: 'Geometrische schalen, voetschalen en plateaus voor rust en balans in huis.',
  },
  {
    id: 'boeketten',
    label: 'Boeketten in vaas',
    description: 'Kant-en-klare zijden bloemcomposities in perfect passende vazen.',
  },
];

/**
 * 9 producten en 27 varianten in 3 categorieën voor de Vera & Valeur Visualizer.
 * Alle imageUrl-paden verwijzen naar echte assets in /public/.
 */
export const VISUALIZER_PRODUCTS: VisualizerProduct[] = [
  // ── 1. VAZEN ───────────────────────────────────────────────────────────────
  {
    sku: 'VV-VAAS-FACET',
    name: 'Facetvaas',
    category: 'vazen',
    description: 'Geometrische facetvaas met zachte matte glazuurlaag in drie pasteltinten.',
    height_cm: 34,
    width_cm: 13,
    priceEur: 149,
    webshopSlug: 'vase-ondine',
    imageUrl: '/images/vazen/lege-geometrische-facetvaas-pastel-1.png',
    referenceImageStatus: 'partial',
    variants: [
      {
        sku: 'VV-VAAS-FACET-ROZ',
        name: 'Roze',
        colorHex: '#E6B5AE',
        imageUrl: '/images/vazen/lege-geometrische-facetvaas-pastel-1.png',
        webshopSlug: 'vase-ondine',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 149,
      },
      {
        sku: 'VV-VAAS-FACET-SAL',
        name: 'Saliegroen',
        colorHex: '#B6C3AC',
        imageUrl: '/images/vazen/lege-geometrische-facetvaas-pastel-2.png',
        webshopSlug: 'vase-ondine',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 149,
      },
      {
        sku: 'VV-VAAS-FACET-TER',
        name: 'Terracotta',
        colorHex: '#D89B7C',
        imageUrl: '/images/vazen/lege-geometrische-facetvaas-pastel-4.png',
        webshopSlug: 'vase-ondine',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 149,
      },
    ],
  },
  {
    sku: 'VV-VAAS-GEDRAAID',
    name: 'Gedraaide keramiekvaas',
    category: 'vazen',
    description: 'Organisch gedraaide keramiekvaas met subtiele vloeiende ribbels.',
    height_cm: 30,
    width_cm: 15,
    priceEur: 129,
    webshopSlug: 'vase-colonne',
    imageUrl: '/images/bloemstukken/terracotta-vaas-met-perzik-ranonkels-en-tulpen.png',
    referenceImageStatus: 'partial',
    variants: [
      {
        sku: 'VV-VAAS-GEDRAAID-TER',
        name: 'Terracotta',
        colorHex: '#C98B66',
        imageUrl: '/images/bloemstukken/terracotta-vaas-met-perzik-ranonkels-en-tulpen.png',
        webshopSlug: 'vase-colonne',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 129,
      },
      {
        sku: 'VV-VAAS-GEDRAAID-LIL',
        name: 'Lila',
        colorHex: '#C6B8D6',
        imageUrl: '/images/bloemstukken/lila-vaas-met-anemonen-lathyrus-en-lisianthus.png',
        webshopSlug: 'vase-colonne',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 129,
      },
      {
        sku: 'VV-VAAS-GEDRAAID-DEL',
        name: 'Delfts blauw',
        colorHex: '#3C5A86',
        imageUrl: '/images/bloemstukken/delfts-blauw-vaas-met-ridderspoor-en-witte-ranonkels.png',
        webshopSlug: 'vase-colonne',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 129,
      },
    ],
  },
  {
    sku: 'VV-VAAS-GERIBBELD',
    name: 'Geribbelde crèmevaas',
    category: 'vazen',
    description: 'Tijdloze geribbelde keramiekvaas in warme lichte natuurtinten.',
    height_cm: 28,
    width_cm: 14,
    priceEur: 119,
    webshopSlug: 'bol-ombre',
    imageUrl: '/images/bloemstukken/eucalyptus-hortensia-boeket-geribbelde-vaas.png',
    referenceImageStatus: 'partial',
    variants: [
      {
        sku: 'VV-VAAS-GERIBBELD-CRE',
        name: 'Crème',
        colorHex: '#EDE3D6',
        imageUrl: '/images/bloemstukken/eucalyptus-hortensia-boeket-geribbelde-vaas.png',
        webshopSlug: 'bol-ombre',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 119,
      },
      {
        sku: 'VV-VAAS-GERIBBELD-ZAN',
        name: 'Zand',
        colorHex: '#D8C7B2',
        imageUrl: '/images/bloemstukken/travertijnvaas-met-luchtig-boeket-2.png',
        webshopSlug: 'bol-ombre',
        referenceImageStatus: 'pending_shoot',
        referenceCount: 1,
        priceEur: 119,
      },
      {
        sku: 'VV-VAAS-GERIBBELD-IVO',
        name: 'Ivoor',
        colorHex: '#F5EFE6',
        imageUrl: '/images/bloemstukken/creme-bolvaas-met-witte-callas-en-bloesemtak.png',
        webshopSlug: 'bol-ombre',
        referenceImageStatus: 'pending_shoot',
        referenceCount: 1,
        priceEur: 119,
      },
    ],
  },

  // ── 2. SCHALEN ─────────────────────────────────────────────────────────────
  {
    sku: 'VV-SCHAAL-GEOMETRISCH',
    name: 'Geometrische schaal',
    category: 'schalen',
    description: 'Strak gevormde keramieken schaal met verfijnde lijnen en gouden accenten.',
    height_cm: 9,
    width_cm: 28,
    priceEur: 98,
    webshopSlug: 'coupe-lune',
    imageUrl: '/images/schalen/lila-geometrische-keramiek-schaal.png',
    referenceImageStatus: 'partial',
    variants: [
      {
        sku: 'VV-SCHAAL-GEO-LIL',
        name: 'Lila',
        colorHex: '#C6B8D6',
        imageUrl: '/images/schalen/lila-geometrische-keramiek-schaal.png',
        webshopSlug: 'coupe-lune',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 98,
      },
      {
        sku: 'VV-SCHAAL-GEO-ROZ',
        name: 'Roze',
        colorHex: '#E3B4AC',
        imageUrl: '/images/schalen/roze-geometrische-schaal-met-gouden-details.png',
        webshopSlug: 'coupe-lune',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 98,
      },
      {
        sku: 'VV-SCHAAL-GEO-GRO',
        name: 'Groen met goudlijn',
        colorHex: '#A8B79A',
        imageUrl: '/images/schalen/groene-geometrische-langwerpige-schaal-met-goudlijn.png',
        webshopSlug: 'coupe-lune',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 98,
      },
    ],
  },
  {
    sku: 'VV-SCHAAL-VOET',
    name: 'Voetschaal',
    category: 'schalen',
    description: 'Verhoogde schaal op voet in terracotta met messing, travertijn of warm klei.',
    height_cm: 16,
    width_cm: 26,
    priceEur: 165,
    webshopSlug: 'coupe-travertin',
    imageUrl: '/images/schalen/terracotta-voetschaal-met-messing-voet.png',
    referenceImageStatus: 'partial',
    variants: [
      {
        sku: 'VV-SCHAAL-VOET-TER',
        name: 'Terracotta met messing voet',
        colorHex: '#C98B66',
        imageUrl: '/images/schalen/terracotta-voetschaal-met-messing-voet.png',
        webshopSlug: 'coupe-travertin',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 165,
      },
      {
        sku: 'VV-SCHAAL-VOET-TRA',
        name: 'Beige travertijn',
        colorHex: '#D9CBB4',
        imageUrl: '/images/schalen/beige-travertijn-ronde-schaal-met-facetrand.png',
        webshopSlug: 'coupe-travertin',
        referenceImageStatus: 'partial',
        referenceCount: 2,
        priceEur: 165,
      },
      {
        sku: 'VV-SCHAAL-VOET-KLE',
        name: 'Warm klei',
        colorHex: '#B8896D',
        imageUrl: '/images/bloemstukken/bloemstuk-protea-helleborus-allium-voetschaal.png',
        webshopSlug: 'coupe-travertin',
        referenceImageStatus: 'pending_shoot',
        referenceCount: 1,
        priceEur: 165,
      },
    ],
  },
  {
    sku: 'VV-SCHAAL-PLATEAU',
    name: 'Plateau',
    category: 'schalen',
    description: 'Laag decoratief plateau voor eettafel, salontafel of dressoir.',
    height_cm: 5,
    width_cm: 34,
    priceEur: 89,
    webshopSlug: 'plateau-laiton',
    imageUrl: '/heroes/hero-roze-keramieken-schaal.png',
    referenceImageStatus: 'partial',
    variants: [
      {
        sku: 'VV-SCHAAL-PLATEAU-ROZ',
        name: 'Roze',
        colorHex: '#E3B4AC',
        imageUrl: '/heroes/hero-roze-keramieken-schaal.png',
        webshopSlug: 'plateau-laiton',
        referenceImageStatus: 'partial',
        referenceCount: 1,
        priceEur: 89,
      },
      {
        sku: 'VV-SCHAAL-PLATEAU-TER',
        name: 'Terracotta',
        colorHex: '#C98B66',
        imageUrl: '/images/vazen/terracotta-plateau-kaarsen-droogbloemen.jpg',
        webshopSlug: 'plateau-laiton',
        referenceImageStatus: 'partial',
        referenceCount: 1,
        priceEur: 89,
      },
      {
        sku: 'VV-SCHAAL-PLATEAU-CRE',
        name: 'Crème',
        colorHex: '#EDE3D6',
        imageUrl: '/images/bloemstukken/witte-voetschaal-met-roze-rozen-en-kersenbloesem.png',
        webshopSlug: 'plateau-laiton',
        referenceImageStatus: 'pending_shoot',
        referenceCount: 1,
        priceEur: 89,
      },
    ],
  },

  // ── 3. BOEKETTEN IN VAAS ───────────────────────────────────────────────────
  {
    sku: 'VV-BOEKET-PIOENEN',
    name: 'Pioenen in vaas',
    category: 'boeketten',
    description: 'Volle zijden pioenrozen gecombineerd met anemonen en lisianthus in een bijpassende vaas.',
    height_cm: 62,
    width_cm: 46,
    priceEur: 1240,
    webshopSlug: 'pivoine-sauvage',
    imageUrl: '/images/bloemstukken/roze-geometrische-facetvaas-met-pioenrozen-en-anemonen.png',
    referenceImageStatus: 'ready',
    variants: [
      {
        sku: 'VV-BOEKET-PIOENEN-ROZ',
        name: 'Roze facetvaas',
        colorHex: '#E6B5AE',
        imageUrl: '/images/bloemstukken/roze-geometrische-facetvaas-met-pioenrozen-en-anemonen.png',
        webshopSlug: 'pivoine-sauvage',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 1240,
      },
      {
        sku: 'VV-BOEKET-PIOENEN-SAL',
        name: 'Saliegroen facetvaas',
        colorHex: '#B6C3AC',
        imageUrl: '/images/bloemstukken/saliegroene-geometrische-facetvaas-met-witte-pioenen-en-lisianthus.png',
        webshopSlug: 'pivoine-sauvage',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 1240,
      },
      {
        sku: 'VV-BOEKET-PIOENEN-GED',
        name: 'Saliegroene gedraaide vaas',
        colorHex: '#A8B79A',
        imageUrl: '/images/bloemstukken/saliegroene-vaas-met-pioenrozen-en-scabiosa.png',
        webshopSlug: 'pivoine-sauvage',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 1240,
      },
    ],
  },
  {
    sku: 'VV-BOEKET-KLAPROOS',
    name: 'Klaprozen en ranonkels',
    category: 'boeketten',
    description: 'Luchtige compositie van zijden klaprozen, ranonkels en perziktinten in keramiek.',
    height_cm: 58,
    width_cm: 44,
    priceEur: 980,
    webshopSlug: 'renoncule-pale',
    imageUrl: '/images/bloemstukken/terracotta-geometrische-facetvaas-met-klaprozen-en-ranonkels.png',
    referenceImageStatus: 'ready',
    variants: [
      {
        sku: 'VV-BOEKET-KLAPROOS-FAC',
        name: 'Terracotta facetvaas',
        colorHex: '#D89B7C',
        imageUrl: '/images/bloemstukken/terracotta-geometrische-facetvaas-met-klaprozen-en-ranonkels.png',
        webshopSlug: 'renoncule-pale',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 980,
      },
      {
        sku: 'VV-BOEKET-KLAPROOS-GED',
        name: 'Terracotta gedraaide vaas',
        colorHex: '#C98B66',
        imageUrl: '/images/bloemstukken/terracotta-vaas-met-perzik-ranonkels-en-tulpen.png',
        webshopSlug: 'renoncule-pale',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 980,
      },
      {
        sku: 'VV-BOEKET-KLAPROOS-CRE',
        name: 'Crème vaas',
        colorHex: '#EDE3D6',
        imageUrl: '/images/bloemstukken/bloemstuk-gloriosa-ranonkel-creme-vaas.png',
        webshopSlug: 'renoncule-pale',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 980,
      },
    ],
  },
  {
    sku: 'VV-BOEKET-ORCHIDEE',
    name: 'Orchidee in vaas',
    category: 'boeketten',
    description: 'Verfijnde zijden orchidee-compositie met lisianthus of protea, klaar om neer te zetten.',
    height_cm: 55,
    width_cm: 40,
    priceEur: 760,
    webshopSlug: 'orchidee-blanche',
    imageUrl: '/images/bloemstukken/boeket-orchidee-lisianthus-hazenstaartgras-creme-vaas.png',
    referenceImageStatus: 'ready',
    variants: [
      {
        sku: 'VV-BOEKET-ORCHIDEE-CRE',
        name: 'Crème vaas',
        colorHex: '#EDE3D6',
        imageUrl: '/images/bloemstukken/boeket-orchidee-lisianthus-hazenstaartgras-creme-vaas.png',
        webshopSlug: 'orchidee-blanche',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 760,
      },
      {
        sku: 'VV-BOEKET-ORCHIDEE-GLA',
        name: 'Glazen vaas',
        colorHex: '#D7DDE0',
        imageUrl: '/images/bloemstukken/boeket-orchidee-protea-anthurium-glazen-vaas.png',
        webshopSlug: 'orchidee-blanche',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 760,
      },
      {
        sku: 'VV-BOEKET-ORCHIDEE-KER',
        name: 'Keramiek',
        colorHex: '#E2D5C4',
        imageUrl: '/images/bloemstukken/orchideekera.png',
        webshopSlug: 'orchidee-blanche',
        referenceImageStatus: 'ready',
        referenceCount: 3,
        priceEur: 760,
      },
    ],
  },
];

function mapShopCategory(category: Product['category']): VisualizerCategory {
  if (category === 'vazen') return 'vazen';
  if (category === 'schalen-displays') return 'schalen';
  return 'boeketten';
}

function shopProductToVisualizerProduct(item: Product): VisualizerProduct {
  const category = mapShopCategory(item.category);
  const heightCm = item.height_cm || (category === 'vazen' ? 32 : category === 'schalen' ? 12 : 54);
  const widthCm =
    category === 'vazen'
      ? Math.max(12, Math.round(heightCm * 0.45))
      : category === 'schalen'
        ? 28
        : Math.max(24, Math.round(heightCm * 0.72));
  const priceEur = Math.round(item.price / 100);
  const imageUrl = item.images[0] || item.hover_image || placeholderImageForKey(item.slug);
  const primaryColor = item.colors?.[0];

  const variant: VisualizerVariant = {
    sku: item.slug,
    name: primaryColor?.name || item.material_label || 'Standaard',
    colorHex: primaryColor?.hex || '#D8C8B4',
    imageUrl,
    webshopSlug: item.slug,
    referenceImageStatus: 'ready',
    referenceCount: Math.max(1, item.images.length),
    priceEur,
    height_cm: heightCm,
    width_cm: widthCm,
  };

  return {
    sku: item.slug,
    name: item.name,
    category,
    description: item.description,
    height_cm: heightCm,
    width_cm: widthCm,
    priceEur,
    webshopSlug: item.slug,
    imageUrl,
    referenceImageStatus: 'ready',
    variants: [variant],
  };
}

export const SHOP_VISUALIZER_PRODUCTS: VisualizerProduct[] = shopProducts.map(
  shopProductToVisualizerProduct,
);

export const ALL_VISUALIZER_PRODUCTS: VisualizerProduct[] = [
  ...VISUALIZER_PRODUCTS,
  ...SHOP_VISUALIZER_PRODUCTS,
];

export function getVisualizerProductsByCategory(category: VisualizerCategory): VisualizerProduct[] {
  return VISUALIZER_PRODUCTS.filter((p) => p.category === category);
}

export function getVisualizerProduct(sku: string): VisualizerProduct | undefined {
  const norm = sku.trim().toLowerCase();
  return (
    VISUALIZER_PRODUCTS.find(
      (p) =>
        p.sku.toLowerCase() === norm ||
        p.variants.some((v) => v.sku.toLowerCase() === norm),
    ) ??
    SHOP_VISUALIZER_PRODUCTS.find(
      (p) =>
        p.sku.toLowerCase() === norm ||
        p.webshopSlug.toLowerCase() === norm,
    )
  );
}

export function getVisualizerVariant(
  variantSku: string,
): { product: VisualizerProduct; variant: VisualizerVariant } | undefined {
  const norm = variantSku.trim().toLowerCase();
  for (const product of VISUALIZER_PRODUCTS) {
    const variant = product.variants.find((v) => v.sku.toLowerCase() === norm);
    if (variant) {
      return { product, variant };
    }
  }
  for (const product of SHOP_VISUALIZER_PRODUCTS) {
    const variant = product.variants.find((v) => v.sku.toLowerCase() === norm);
    if (variant) {
      return { product, variant };
    }
  }
  return undefined;
}

export function findVisualizerProductByWebshopSlug(slug: string): VisualizerProduct | undefined {
  const norm = slug.trim().toLowerCase();
  return (
    VISUALIZER_PRODUCTS.find(
      (p) =>
        p.webshopSlug.toLowerCase() === norm ||
        p.sku.toLowerCase() === norm ||
        p.variants.some(
          (v) => v.webshopSlug.toLowerCase() === norm || v.sku.toLowerCase() === norm,
        ),
    ) ??
    SHOP_VISUALIZER_PRODUCTS.find(
      (p) =>
        p.webshopSlug.toLowerCase() === norm ||
        p.sku.toLowerCase() === norm,
    )
  );
}

export function isValidVisualizerSku(sku: string): boolean {
  return Boolean(getVisualizerVariant(sku) || getVisualizerProduct(sku));
}
