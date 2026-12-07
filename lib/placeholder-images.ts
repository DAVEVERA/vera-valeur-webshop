/**
 * Tijdelijke beeldset uit public/src. De tweede eucalyptus-file is bewust
 * uitgesloten: eucalyptus-hortensia-boeket-geribbelde-vaas.png is
 * byte-voor-byte gelijk aan eucalyptusboeke.png.
 */
export const placeholderImages = [
  '/src/eucalyptusboeke.png',
  '/src/Minimalcalla.png',
  '/src/Minimalkera.png',
  '/src/Minimallila.png',
  '/src/orchideekera.png',
  '/src/rozenautumn.png',
  '/src/Rozenautumn2.png',
  '/src/Smalltensia.png',
] as const;

const curatedIndexes: Record<string, number> = {
  'pivoine-sauvage': 0,
  'vase-ondine': 1,
  'coupe-lune': 2,
  'eucalyptus-argente': 3,
  'rose-de-mai': 4,
  'vase-colonne': 5,
  'orchidee-blanche': 6,
  'bol-ombre': 7,
  'hortensia-poudre': 0,
  'plateau-laiton': 1,
  'lys-martagon': 2,
  'branche-de-cerisier': 4,
  'renoncule-pale': 5,
  'fougere-argentee': 6,
  'mousse-coussin': 7,
  'avoine-sauvage': 0,
  'vase-fumee': 1,
  'coupe-travertin': 2,
  'zijden-bloemen': 0,
  botanicals: 1,
  vazen: 2,
  'schalen-displays': 3,
  'een-herfsttafel-aan-de-herengracht': 0,
  'zestig-bladen-voor-een-pioen': 1,
  'het-palet-van-de-herfst': 2,
  'zo-blijft-zijde-mooi': 3,
  'groen-zonder-gieter': 4,
  'bij-de-glasblazer-in-leerdam': 5,
  'een-vaas-drie-composities': 6,
};

export function placeholderImage(index: number) {
  const normalized = ((index % placeholderImages.length) + placeholderImages.length) % placeholderImages.length;
  return placeholderImages[normalized];
}

export function placeholderIndexForKey(key: string) {
  const curated = curatedIndexes[key];
  if (curated !== undefined) return curated;

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash % placeholderImages.length;
}

export function placeholderImageForKey(key: string) {
  return placeholderImage(placeholderIndexForKey(key));
}

export function placeholderSequence(key: string, count: number) {
  const start = placeholderIndexForKey(key);
  return Array.from({ length: count }, (_, index) => placeholderImage(start + index));
}
