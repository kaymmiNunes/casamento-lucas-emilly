#!/usr/bin/env node
/**
 * Build de produção (opcional): gera dist/ com JS e CSS empacotados, minificados
 * e com hash no nome (cache de longo prazo). O projeto também funciona sem build.
 *
 *   npm run build      → dist/
 *   npm run preview    → serve dist/ em http://localhost:4173
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const esbuild = await import('esbuild').catch(() => import(process.env.ESBUILD_MODULE ?? 'esbuild'));

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

async function bundleJs(entry, name) {
  const res = await esbuild.build({
    entryPoints: [join(root, entry)], bundle: true, format: 'esm', minify: true, write: false,
    target: ['es2022', 'safari16'], sourcemap: 'external', legalComments: 'none', outdir: 'out',
  });
  const js = res.outputFiles.find((f) => f.path.endsWith('.js')).text;
  const map = res.outputFiles.find((f) => f.path.endsWith('.map')).text;
  const file = `build/${name}.${hash(js)}.js`;
  await writeFile(join(dist, file), `${js}\n//# sourceMappingURL=${file.split('/').pop()}.map\n`);
  await writeFile(join(dist, `${file}.map`), map);
  return file;
}

/** Concatena os CSS do bloco <!-- build:css --> na ordem e minifica. */
async function bundleCss(htmlPath, html, name) {
  const block = html.match(/<!-- build:css [^>]*-->([\s\S]*?)<!-- endbuild -->/);
  if (!block) return { html, file: null };
  const hrefs = [...block[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  const sources = await Promise.all(hrefs.map((h) => readFile(join(dirname(htmlPath), h), 'utf8')));
  const { code } = await esbuild.transform(sources.join('\n'), { loader: 'css', minify: true, target: ['chrome100', 'safari16', 'firefox110'] });
  const file = `build/${name}.${hash(code)}.css`;
  await writeFile(join(dist, file), code);
  return { block: block[0], file };
}

async function page(src, out, jsEntry, name) {
  const htmlPath = join(root, src);
  let html = await readFile(htmlPath, 'utf8');
  const rel = (f) => relative(dirname(join(dist, out)), join(dist, f)).replaceAll('\\', '/');
  const css = await bundleCss(htmlPath, html, name);
  if (css.file) html = html.replace(css.block, `<link rel="stylesheet" href="${rel(css.file)}">`);
  const js = await bundleJs(jsEntry, name);
  html = html.replace(/<script type="module" src="[^"]+"><\/script>/, `<link rel="modulepreload" href="${rel(js)}">\n  <script type="module" src="${rel(js)}"></script>`);
  html = html.replace(/<script src="[^"]*compat\.js"><\/script>/, `<script src="${rel(compatFile)}"></script>`);
  await mkdir(dirname(join(dist, out)), { recursive: true });
  await writeFile(join(dist, out), html);
  return [css.file, js];
}

await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, 'build'), { recursive: true });
for (const dir of ['assets', 'data']) await cp(join(root, dir), join(dist, dir), { recursive: true });
for (const f of ['_headers', 'robots.txt']) await cp(join(root, f), join(dist, f)).catch(() => {});

const compat = (await esbuild.transform(await readFile(join(root, 'src/compat.js'), 'utf8'), { minify: true, target: 'es2015' })).code;
const compatFile = `build/compat.${hash(compat)}.js`;
await writeFile(join(dist, compatFile), compat);

const files = [
  ...(await page('index.html', 'index.html', 'src/main.js', 'app')),
  ...(await page('pages/admin.html', 'pages/admin.html', 'src/admin-main.js', 'admin')),
  compatFile,
];
const sizes = await Promise.all(files.filter(Boolean).map(async (f) => `${f}  ${((await readFile(join(dist, f))).length / 1024).toFixed(1)} kB`));
console.log(`Build concluído em dist/\n  ${sizes.join('\n  ')}`);
