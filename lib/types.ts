export type CategorySlug = 'zijden-bloemen' | 'botanicals' | 'vazen' | 'schalen-displays' | 'seizoenscollectie';

export type SeasonSlug = 'lente' | 'zomer' | 'herfst' | 'winter' | 'kerst';

export type Category = {
  slug: CategorySlug;
  name: string;
  /** Kleurvlak voor de categoriekaart: stripe = beeld, a = Sauge/Bordeaux, b = Rose/Champagne */
  tile: 'stripe' | 'a' | 'b';
  image_caption: string;
  image_url: string | null;
  sort: number;
};

export type ColorOption = { name: string; hex: string };

/** Variant (bv. aantal stelen) — prijs is de volledige stukprijs in centen */
export type StemOption = { label: string; price: number; available: boolean };

export type MaterialType = 'Zijde' | 'Botanical' | 'Glas' | 'Keramiek' | 'Travertin' | 'Messing';

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: CategorySlug;
  /** Regel boven de productnaam, bv. "Zijde · 7 stelen" */
  material_label: string;
  material_type: MaterialType;
  /** Basisprijs in centen (incl. btw) */
  price: number;
  description: string;
  details: { materiaal?: string; verzorging?: string };
  height_cm: number;
  badge: 'nieuw' | 'gelimiteerd' | null;
  edition_size: number | null;
  stock: number;
  colors: ColorOption[];
  stem_options: StemOption[] | null;
  /** Vazen/schalen die als "Compleet met vaas" gekozen kunnen worden */
  pairs_with: string[];
  collection: string | null;
  season?: SeasonSlug | null;
  featured: number;
  image_caption: string;
  images: string[];
  hover_image?: string | null;
  hover_label?: string | null;
  hover_vase_slug?: string | null;
  hover_vase_name?: string | null;
  craft_title: string | null;
  craft_body: string | null;
};

export type JournalBlock =
  | { type: 'p'; text: string; dropcap?: boolean }
  | { type: 'h'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'images'; images: { caption: string; label: string; url?: string | null }[] };

export type JournalPost = {
  slug: string;
  title: string;
  category: 'Interieur' | 'Ambacht' | 'Seizoen' | 'Verzorging' | 'Zakelijk' | 'Makers';
  read_minutes: number | null;
  excerpt: string;
  intro: string;
  author: string;
  cover_caption: string;
  cover_url: string | null;
  published_at: string;
  featured: boolean;
  body: JournalBlock[];
  shop_slugs: string[];
};

export type CartItem = {
  key: string;
  slug: string;
  name: string;
  material_label: string;
  color: string | null;
  stems: string | null;
  vase: string | null;
  /** Omschrijving van de keuze, bv. "Rose Ancien · met Vase Ondine" */
  variant: string;
  quantity: number;
  /** Stukprijs incl. gekozen opties (centen) — alleen voor weergave; server rekent opnieuw */
  unit_price: number;
  image: string | null;
  image_caption: string;
};

export type ShippingMethod = 'standaard' | 'witte-handschoen' | 'ophalen';
