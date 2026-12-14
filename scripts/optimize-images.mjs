#!/usr/bin/env node
/**
 * Otimiza as fotografias do casal para a galeria.
 *   1. Coloque os originais (JPG/PNG) em assets/images/originals/
 *   2. npm run images        (requer: npm i -D sharp)
 *   3. Copie o trecho impresso para `gallery.photos` em src/config/wedding.config.js
 *
 * Gera, para cada foto, versões AVIF, WebP e JPEG (até 1600px no maior lado),
 * removendo metadados (EXIF/GPS) — importante para a privacidade do casal.
 */
import { mkdir, readdir } from 'node:fs/promises';
import { extname, basename, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const input = join(root, process.argv[2] ?? 'assets/images/originals');
const output = join(root, process.argv[3] ?? 'assets/images/gallery');
const MAX = 1600;

const sharp = (await import('sharp').catch(() => import(process.env.SHARP_MODULE ?? 'sharp'))).default;
await mkdir(output, { recursive: true });

const files = (await readdir(input).catch(() => [])).filter((f) => /\.(jpe?g|png|webp|tiff?)$/i.test(f)).sort();
if (!files.length) { console.log(`Nenhuma imagem encontrada em ${input}`); process.exit(0); }

const entries = [];
for (const [i, f] of files.entries()) {
  const name = String(i + 1).padStart(2, '0') + '-' + basename(f, extname(f)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const img = sharp(join(input, f)).rotate().resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true });
  const meta = await img.clone().jpeg().toBuffer({ resolveWithObject: true });
  await img.clone().avif({ quality: 52, effort: 4 }).toFile(join(output, `${name}.avif`));
  await img.clone().webp({ quality: 74 }).toFile(join(output, `${name}.webp`));
  await img.clone().jpeg({ quality: 80, mozjpeg: true, progressive: true }).toFile(join(output, `${name}.jpg`));
  const rel = `assets/images/gallery/${name}`;
  entries.push({ src: `${rel}.jpg`, avif: `${rel}.avif`, webp: `${rel}.webp`, width: meta.info.width, height: meta.info.height, alt: 'DESCREVA A FOTO AQUI' });
  console.log(`✔ ${f} → ${name} (${meta.info.width}×${meta.info.height})`);
}
console.log('\nCole em gallery.photos (wedding.config.js) e descreva cada foto no campo alt:\n');
console.log(JSON.stringify(entries, null, 2));
