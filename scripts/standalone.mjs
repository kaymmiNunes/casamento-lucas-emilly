// Gera prévias HTML offline, com dados fictícios locais. Não é o pacote de produção.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const esbuild=await import('esbuild').catch(()=>null);
// TypeScript global é um fallback para ambientes de desenvolvimento sem npm install.
const ts=esbuild?null:await import(process.env.TYPESCRIPT_MODULE||'typescript').then(m=>m.default||m);
const read=p=>readFile(join(root,p),'utf8');
const uri=async(p,type)=>`data:${type};base64,${(await readFile(join(root,p))).toString('base64')}`;
const [audio,mono,seal,favicon,forms,gifts,icons,botanicals]=await Promise.all([uri('assets/audio/cant-help-falling-in-love.mp3','audio/mpeg').catch(e=>{if(e.code==='ENOENT')return null;throw e;}),uri('assets/images/monogram-el-hires.png','image/png'),uri('assets/images/seal-carta-custom.png','image/png'),uri('assets/icons/favicon.png','image/png'),read('data/google-forms.json'),read('data/gifts.json'),read('assets/icons/icons.svg'),read('assets/illustrations/botanicals.svg')]);
const sprite=(svg)=>svg.replace(/<\?xml[^>]*\?>/g,'').replace(/<svg\b[^>]*>/,'<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true">');
async function allJS(dir){let arr=[];for(const e of await readdir(join(root,dir),{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())arr.push(...await allJS(p));else if(e.name.endsWith('.js'))arr.push(p);}return arr;}
const paths=await allJS('src');
async function bundle(entry,admin){const modules=[];for(const p of paths){let s=await read(p);
 if(p==='src/modules/google-forms/gift-photos.js'){for(const name of await readdir(join(root,'assets/images/presentes'))){if(name.endsWith('.webp')){const path='assets/images/presentes/'+name;s=s.replaceAll(JSON.stringify(path),JSON.stringify(await uri(path,'image/webp')));}}}
 if(p==='src/config/app.config.js')s=s.replace('enabled: false','enabled: true');
 if(p==='src/config/wedding.config.js'){s=s.replace("'assets/audio/cant-help-falling-in-love.mp3'",JSON.stringify(audio));s=s.replace("'assets/audio/cant-help-falling-in-love-15pct.mp3'",JSON.stringify(await uri('assets/audio/cant-help-falling-in-love-15pct.mp3','audio/mpeg')));}
 if(p==='src/modules/wedding-v8/api.js')s=s.replace(/app\.demo\.enabled && \(location\.protocol === 'file:' \|\| \['localhost','127\.0\.0\.1','\[::1\]'\]\.includes\(location\.hostname\)\)/,'app.demo.enabled');
 if(p==='src/utils/dom.js')s=s.replace('`${assetBase()}assets/icons/icons.svg#${id}`','`#${id}`');
 if(p==='src/modules/google-forms/config.js')s=s.replace(/const response = await fetch[\s\S]*?const c = await response\.json\(\);/,`const c = ${forms};`);
 if(p==='src/services/data-source.js')s=s.replace(/const res = await fetch\(basePath \+ wedding\.gifts\.catalogUrl,[\s\S]*?const json = await res\.json\(\);/,`const json = ${gifts};`);
 if(p==='src/modules/admin/admin-app.js')s=s.replaceAll('`${assetBase()}index.html`','"Lucas-e-Emilly-v8.32.html"');
 if(p==='src/admin-main.js')s=s.replace("'../index.html'","'Lucas-e-Emilly-v8.32.html'");
 if(p==='src/modules/content/content.js')s=s.replace(/assets\/illustrations\/botanicals\.svg#/g,'#');
 let code=esbuild?(await esbuild.transform(s,{loader:'js',format:'cjs',target:'es2022'})).code:ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 code=code.replace(/require\(["'](\.[^"']+)["']\)/g,(_,specifier)=>`require(${JSON.stringify(relative(root,resolve(root,dirname(p),specifier)).replaceAll('\\','/'))})`);
 modules.push(`${JSON.stringify(p)}:function(require,exports,module){\n${code}\n}`);}
 return `(function(){const modules={${modules.join(',\n')}};const cache={};function require(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;modules[id](require,m.exports,m);return m.exports;}require(${JSON.stringify(entry)});})();`.replace(/<\/script/gi,'<\\/script');}
async function page(path,entry,filename,admin){let html=await read(path);const dir=dirname(path);let cssBlock=html.match(/<!-- build:css[^>]*-->([\s\S]*?)<!-- endbuild -->/);const hrefs=[...cssBlock[1].matchAll(/href="([^"]+)"/g)].map(m=>m[1]);let css=(await Promise.all(hrefs.map(h=>read(relative(root,resolve(root,dir,h)))))).join('\n');css=css.replace(/url\(["']?\.\.\/\.\.\/assets\/images\/monogram-el-hires\.png["']?\)/g,`url(${mono})`);html=html.replace(cssBlock[0],()=>`<style>${css}</style>`);html=html.replace(/<script src="[^\"]*compat\.js"><\/script>/,()=>`<script>${''}</script>`);const compat=(await read('src/compat.js')).replace("if (location.protocol === 'file:') {", 'if (false) {');html=html.replace('<script></script>',()=>`<script>${compat}</script>`);html=html.replace(/<script type="module" src="[^"]+"><\/script>/,'');html=html.replace(/href="(?:\.\.\/)?assets\/icons\/favicon\.png(?:\?v=8\.14)?"/g,`href="${favicon}"`);html=html.replace(/href="(?:\.\.\/)?assets\/images\/seal-carta-custom\.png"/g,`href="${seal}"`);html=html.replace(/href="(?:\.\.\/)?assets\/(?:icons\/icons|illustrations\/botanicals)\.svg#/g,'href="#');html=html.replace(/(<body[^>]*>)/,m=>m+sprite(icons)+sprite(botanicals));for(const name of await readdir(join(root,'assets/illustrations/florais'))){if(!name.endsWith('.webp'))continue;const data=await uri('assets/illustrations/florais/'+name,'image/webp');html=html.replaceAll('assets/illustrations/florais/'+name,data);}html=html.replace('</body>',()=>`<script>${''}</script></body>`);const js=await bundle(entry,admin);html=html.replace('<script></script></body>',()=>`<script>${js}</script></body>`);await writeFile(filename,html);}
const out=process.argv[2]||root;await page('index.html','src/main.js',join(out,'Lucas-e-Emilly-v8.32.html'),false);await page('pages/admin.html','src/admin-main.js',join(out,'Painel-Lucas-e-Emilly-v8.32.html'),true);
