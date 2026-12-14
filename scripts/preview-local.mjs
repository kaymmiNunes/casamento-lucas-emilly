// Ambiente de avaliação isolado. Nunca envie a pasta gerada à hospedagem.
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const dir=await mkdtemp(join(tmpdir(),'convite-preview-'));
for(const f of ['index.html','pages','src','assets','data']) await cp(join(root,f),join(dir,f),{recursive:true});
const config=join(dir,'src/config/app.config.js');
await writeFile(config,(await readFile(config,'utf8')).replace('enabled: false','enabled: true'));
await writeFile(join(dir,'src/config/backend.config.js'),"export const backendConfig={url:'',anonKey:''};\n");
console.log('Avaliação local — use somente dados fictícios.\nConvite: http://127.0.0.1:8081/\nPainel: http://127.0.0.1:8081/pages/admin.html');
const proc=spawn(process.execPath,[join(root,'scripts/serve.mjs'),'8081',dir],{stdio:'inherit'});
for(const sig of ['SIGINT','SIGTERM']) process.on(sig,()=>proc.kill(sig));
proc.on('exit',async()=>{await rm(dir,{recursive:true,force:true});});
