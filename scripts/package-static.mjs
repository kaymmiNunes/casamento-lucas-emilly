import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,'publicacao');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const f of ['index.html','_headers','robots.txt','pages','src','assets','data']) await cp(join(root,f),join(out,f),{recursive:true,filter:p=>!p.endsWith('.md')&&!p.endsWith('.gitkeep')&&!p.endsWith('.d.ts')});
console.log('Pasta publicacao/ criada. Publique via Cloudflare Pages com integração Git e functions/ na raiz do repositório.');
