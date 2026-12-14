/** Portal v8: dados compartilhados pelo Supabase; prévia isolada no navegador. */
import { RemoteClient } from '../../services/remote/client.js';
import { Collection } from '../../services/repositories/collection.js';
import { LocalStore } from '../../services/storage/local-store.js';
import { cleanText, isEmail, isPhoneBR, nameKey } from '../../utils/text.js';
import { validateRsvp } from '../rsvp/rsvp-rules.js';

export const preview = (app) => app.demo.enabled && (location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname));
export function contactData(value) {
  const name=cleanText(value.name,{max:100}), phone=cleanText(value.phone,{max:30}), email=cleanText(value.email,{max:120});
  if(name.length<3 || !isPhoneBR(phone) || (email && !isEmail(email))) throw new Error('Confira nome, telefone com DDD e e-mail.');
  if(!value.consent) throw new Error('Autorize o uso dos dados para a organização do casamento.');
  return {name,phone,email:email||null,message:cleanText(value.message,{max:500,multiline:true}),consent:true};
}
export function normalizeAttendance(value, max=10) {
  const c=contactData(value);
  const going=value.attendance==='yes';
  const group=going&&value.type==='family';
  const adults=group?value.adults.map(x=>cleanText(x,{max:100})):[];
  const children=group?value.children.map(x=>cleanText(x,{max:100})):[];
  const members=[...adults,...children];
  if(members.some(x=>x.length<2)||new Set([nameKey(c.name),...members.map(nameKey)]).size!==members.length+1) throw new Error('Informe nomes distintos para todos os acompanhantes.');
  const result=validateRsvp({...c,contact:c.phone,attendance:value.attendance,type:group?'family':'individual',members}, {maxFamilyMembers:max});
  if(result.ok===false) throw new Error(Object.values(result.errors).join(' '));
  return {...result.value,phone:c.phone,email:c.email,adultCount:going?1+adults.length:0,childCount:children.length,adultMembers:adults,childMembers:children};
}
export function cartRows(cart,catalog) { return [...cart.entries()].map(([id,quantity])=>({...catalog.find(g=>g.id===id),id,quantity})).filter(g=>g.name); }
export function cartTotal(rows) { return rows.every(r=>Number.isFinite(r.price)&&r.price>0)?rows.reduce((s,r)=>s+Math.round(r.price*100)*r.quantity,0)/100:null; }
/** Google is the only production data source. Browser requests go through the same-origin proxy. */
export async function googleRequest(endpoint, action, data = {}, fetcher = fetch) {
  const response = await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,data}),cache:'no-store',signal:AbortSignal.timeout(12000)});
  const result = await response.json().catch(()=>null);
  if (!response.ok || !result?.ok) throw new Error(result?.error || 'Não foi possível conectar. Tente novamente mais tarde.');
  return result.data;
}
export function createV8Api(app, services, admin=false) {
  const local=preview(app), remote=!local;
  const store=local?(services?.store||new LocalStore({namespace:app.storage.namespace,schemaVersion:1})):null;
  /** @type {any} */
  const orders=local?new Collection(store,'orders-v8'):null;
  /** @type {any} */
  const messages=local?new Collection(store,'wall-v8'):null;
  const call=(action,data={})=>googleRequest(app.googleEndpoint,action,data);
  return {
    local,remote,enabled:local,
    async connect(){if(local)return true;try{return !!(await call('health')).ready;}catch{return false;}},
    async rsvp(v){if(local)return services.rsvps.create(v);return call('confirmacao',{...v,consent:true});},
    async wall(){if(local)return (await messages.list()).filter(m=>m.status==='approved').map(({name,message})=>({name,message}));return call('mural');},
    async message(v){if(local)return messages.insert({...v,status:'pending'});return call('mensagem',{...v,consent:true});},
    async catalog(){return [];},
    async order(rows,person,requestId){const items=rows.map(g=>({id:g.id,name:g.name,quantity:g.quantity}));if(local){const old=(await orders.list()).find(o=>o.requestId===requestId);return old||orders.insert({...person,items,requestId,status:'requested'});}return call('intencao',{...person,items:items.map(({id,quantity})=>({id,quantity})),requestId});},
    async listOrders(){return local?orders.list():[];},
    async listMessages(){return local?messages.list():[];},
    async moderate(id,status){if(local)return messages.update(id,{status});},
    async deleteMessage(id){if(local)return messages.remove(id);},
  };
}
