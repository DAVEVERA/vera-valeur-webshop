#!/usr/bin/env node
/**
 * Synchroniseert statische storefront-media (`public/images/`, `public/heroes/`,
 * `public/corporate/`) naar de publieke Supabase Storage bucket `product-media`.
 *
 * Standaard draait dit script in dry-run modus (geen uploads).
 * Gebruik `node scripts/sync-media-to-supabase.mjs --upload` om daadwerkelijk
 * te uploaden met lange CDN-cache headers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'product-media';
const MEDIA_DIRS = ['images', 'heroes', 'corporate'];
const ALLOWED_EXTS = new Set(['.webp', '.png', '.jpg', '.jpeg', '.svg']);
const MIME_BY_EXT = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const doUpload = process.argv.includes('--upload');
const repoRoot = process.cwd();
const publicRoot = path.join(repoRoot, 'public');

function loadEnvFile(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === '_runtime') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_EXTS.has(ext)) {
        const stat = fs.statSync(full);
        const rel = path.relative(publicRoot, full).replace(/\\/g, '/');
        out.push({ full, rel, ext, size: stat.size });
      }
    }
  }
  return out;
}

const files = MEDIA_DIRS.flatMap((d) => collectFiles(path.join(publicRoot, d)));
const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);

const envLocal = {
  ...loadEnvFile(path.join(repoRoot, 'visualizer-service', '.env')),
  ...loadEnvFile(path.join(repoRoot, '.env.local')),
  ...process.env,
};

const supabaseUrl = envLocal.NEXT_PUBLIC_SUPABASE_URL || envLocal.SUPABASE_URL;
const serviceKey = envLocal.SUPABASE_SERVICE_ROLE_KEY || envLocal.SUPABASE_SERVICE_ROLE;

console.log(`[sync-media] Gevonden: ${files.length} bestanden (${totalMb} MB) in public/{${MEDIA_DIRS.join(',')}}`);
console.log(`[sync-media] Modus: ${doUpload ? 'UPLOAD' : 'DRY-RUN (gebruik --upload om te synchroniseren)'}`);

if (!doUpload) {
  const basePreview = supabaseUrl
    ? `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/${BUCKET}`
    : `https://<project>.supabase.co/storage/v1/object/public/${BUCKET}`;
  console.log(`[sync-media] Voorbeeld publieke URL's:`);
  for (const f of files.slice(0, 5)) {
    console.log(`  /${f.rel} -> ${basePreview}/${f.rel}`);
  }
  process.exit(0);
}

if (!supabaseUrl || !serviceKey) {
  console.error('[sync-media] Ontbrekende NEXT_PUBLIC_SUPABASE_URL of SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
if (listErr) {
  console.error('[sync-media] Kon buckets niet ophalen:', listErr.message);
  process.exit(1);
}

if (!buckets.some((b) => b.name === BUCKET)) {
  const { error: createErr } = await supabase.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: 15 * 1024 * 1024,
  });
  if (createErr) {
    console.error('[sync-media] Kon bucket niet aanmaken:', createErr.message);
    process.exit(1);
  }
  console.log(`[sync-media] Publieke bucket "${BUCKET}" aangemaakt.`);
}

let uploaded = 0;
let failed = 0;

for (const file of files) {
  const body = fs.readFileSync(file.full);
  const { error } = await supabase.storage.from(BUCKET).upload(file.rel, body, {
    contentType: MIME_BY_EXT[file.ext] || 'application/octet-stream',
    cacheControl: '31536000',
    upsert: true,
  });
  if (error) {
    failed += 1;
    console.error(`[sync-media] Fout bij ${file.rel}: ${error.message}`);
  } else {
    uploaded += 1;
    if (uploaded % 50 === 0 || uploaded === files.length) {
      console.log(`[sync-media] Voortgang: ${uploaded}/${files.length} geüpload`);
    }
  }
}

console.log(`[sync-media] Klaar: ${uploaded} geüpload, ${failed} mislukt.`);
if (failed > 0) process.exit(1);
