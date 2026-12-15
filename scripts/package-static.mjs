import { cp, mkdir, rm, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { wedding } from '../src/config/wedding.config.js';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,'publicacao');
// Não publique uma versão silenciosa por ausência da trilha configurada.
if (wedding.music.src) {
  const audio = await stat(join(root, wedding.music.src)).catch(() => null);
  if (!audio?.isFile() || audio.size === 0) {
    throw new Error(`Trilha sonora ausente: ${wedding.music.src}. Inclua uma gravação autorizada no Git antes de publicar (git add -f ${wedding.music.src}).`);
  }
}
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const f of ['index.html','_headers','robots.txt','pages','src','assets','data']) await cp(join(root,f),join(out,f),{recursive:true,filter:p=>!p.endsWith('.md')&&!p.endsWith('.gitkeep')&&!p.endsWith('.d.ts')});
console.log('Pasta publicacao/ criada. Publique via Cloudflare Pages com integração Git e functions/ na raiz do repositório.');
