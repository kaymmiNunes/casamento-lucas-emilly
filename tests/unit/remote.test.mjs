import test from 'node:test';
import assert from 'node:assert/strict';
import { RemoteClient, SupabaseAuth } from '../../src/services/remote/client.js';
import { RemoteCollection, publicRepositories, decode, encode } from '../../src/services/remote/repositories.js';
const cfg={url:'https://example.supabase.co',anonKey:'sb_publishable_test'};
const response=x=>new Response(JSON.stringify(x),{status:200});
const session={user:{id:'user-1',email:'test@example.com'},access_token:'ACCESS',refresh_token:'REFRESH',expires_at:Math.floor(Date.now()/1000)+3600};
test('login exige vínculo de administrador e usa token do usuário',async()=>{
 const seen=[];const c=new RemoteClient(cfg,{admin:true,storage:null,fetcher:async(url,opt)=>{seen.push([url,opt]);return response(url.includes('/token?')?session:[{display_name:'Lucas'}]);}});
 const a=new SupabaseAuth(c);await a.signIn('test@example.com','password');assert.equal(a.getSession().user.name,'Lucas');assert.equal(seen[1][1].headers.Authorization,'Bearer ACCESS');
});
test('conta não autorizada não abre painel',async()=>{
 const c=new RemoteClient(cfg,{admin:true,storage:null,fetcher:async url=>response(url.includes('/token?')?session:[])});const a=new SupabaseAuth(c);await assert.rejects(a.signIn('test@example.com','password'));assert.equal(a.getSession(),null);assert.equal(c.session,null);
});
test('mapeamento não escreve campos derivados e não retorna segredos',()=>{
 assert.deepEqual(encode('rsvps',{guestId:'x',attendance:'yes'}),{guest_id:'x'});assert.equal(decode({name:'A',name_key:'a',edit_token_hash:'secret'}).editTokenHash,undefined);assert.equal(decode({gift_id:'1',gifts:{name:'Prato'}}).giftName,'Prato');
});
test('catálogo público usa agregado e confirmação usa somente RPC',async()=>{
 const calls=[];const c={rest:async path=>{calls.push(path);return [{id:'g',name:'Item',held:2}]},rpc:async(name,p)=>{calls.push(name);return [{rsvp_id:'r',edit_token:'token',receipt:{id:'r',name:p.p_name,attendance:'yes',updated_at:'2026-12-14'}}]}};
 const memory=new Map();const store={read:(k,d)=>memory.get(k)||d,write:(k,v)=>memory.set(k,v)};const repos=publicRepositories(c,store,{});assert.equal((await repos.selections.held()).get('g'),2);assert.equal((await repos.rsvps.create({name:'Convidado',attendance:'yes',type:'individual',members:[]})).id,'r');assert.equal(memory.get('remote-tokens').rsvp.r,'token');assert.deepEqual(calls,['gift_catalog?select=*&order=sort_order,id','submit_rsvp']);
});
test('painel escreve apenas campos permitidos e notifica alterações',async()=>{
 let body,changes=0;const c={rest:async(p,o)=>{body=o.body;return [{id:'x',guest_id:'y'}]}};const r=new RemoteCollection(c,'rsvps',()=>changes++);await r.update('x',{guestId:'y',attendance:'no'});assert.deepEqual(body,{guest_id:'y'});assert.equal(changes,1);
});
test('sessão expirada é renovada antes de acessar registros',async()=>{
 const c=new RemoteClient(cfg,{admin:true,storage:null,fetcher:async(url,opt)=>{if(url.includes('refresh_token'))return response({...session,access_token:'NEW'});assert.equal(opt.headers.Authorization,'Bearer NEW');return response([])}});c.save({...session,expires_at:0});await c.rest('guests');assert.equal(c.session.access_token,'NEW');
});
