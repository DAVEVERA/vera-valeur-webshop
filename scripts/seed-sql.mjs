// Genereert supabase/seed.sql uit lib/seed.ts  →  npm run seed:sql
import { readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

const catalogJson = readFileSync(new URL('../lib/bloominggood-catalog.json', import.meta.url), 'utf8');
const hoverPairsJson = readFileSync(new URL('../lib/catalog-hover-pairs.json', import.meta.url), 'utf8');
const rawSrc = readFileSync(new URL('../lib/seed.ts', import.meta.url), 'utf8');
const src = rawSrc
  .replace(
    /import\s+bloominggoodCatalog\s+from\s+['"]\.\/bloominggood-catalog\.json['"];?/,
    `const bloominggoodCatalog = ${catalogJson};`,
  )
  .replace(
    /import\s+catalogHoverPairs\s+from\s+['"]\.\/catalog-hover-pairs\.json['"];?/,
    `const catalogHoverPairs = ${hoverPairsJson};`,
  );
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

const TEXT_ARRAYS = ['pairs_with', 'images', 'shop_slugs'];
const EXCLUDED_COLS = {
  products: new Set(['season', 'hover_image', 'hover_label', 'hover_vase_slug', 'hover_vase_name']),
};

const str = (v) => `'${String(v).replace(/'/g, "''")}'`;
const q = (v, col) => v === null || v === undefined ? 'null'
  : TEXT_ARRAYS.includes(col) ? (v.length ? `array[${v.map(str).join(',')}]::text[]` : `'{}'::text[]`)
  : typeof v === 'number' || typeof v === 'boolean' ? String(v)
  : typeof v === 'object' ? `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`
  : str(v);

const rows = (table, list, conflict) => {
  const excluded = EXCLUDED_COLS[table] ?? new Set();
  const cols = Object.keys(list[0]).filter((c) => !excluded.has(c));
  const values = list.map((r) => `  (${cols.map((c) => q(r[c], c)).join(', ')})`).join(',\n');
  const upd = cols.filter((c) => c !== conflict).map((c) => `${c} = excluded.${c}`).join(', ');
  return `insert into public.${table} (${cols.join(', ')}) values\n${values}\non conflict (${conflict}) do update set ${upd};\n`;
};

const out = [
  '-- Gegenereerd door scripts/seed-sql.mjs — niet handmatig bewerken.',
  rows('categories', mod.categories, 'slug'),
  rows('products', mod.products, 'id'),
  rows('journal_posts', mod.journal, 'slug'),
].join('\n');
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), out);
console.log('supabase/seed.sql geschreven:', mod.products.length, 'producten,', mod.categories.length, 'categorieën,', mod.journal.length, 'verhalen');
