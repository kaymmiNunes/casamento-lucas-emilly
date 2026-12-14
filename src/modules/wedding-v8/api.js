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
export function createV8Api(app, services, admin=false) {
  const local=preview(app), remote=app.dataSource==='remote'&&!local;
  const store=local?(services?.store||new LocalStore({namespace:app.storage.namespace,schemaVersion:1})):null;
  /** @type {any} */
  const orders=local?new Collection(store,'orders-v8'):null;
  /** @type {any} */
  const messages=local?new Collection(store,'wall-v8'):null;
  const client=remote?(admin?services.auth.client:new RemoteClient(app.remote)):null;
  const rpc=(name,body)=>client.rpc(name,body);
  const need=()=>{if(!local&&!remote)throw new Error('O envio ainda não está disponível.');};
  const list=async(table)=>{const all=[];for(let i=0;;i+=500){const rows=await client.rest(`${table}?select=${table==='wedding_orders'?'id,name,phone,email,message,items,total,method,status,created_at':'*'}&order=created_at.desc&limit=500&offset=${i}`);all.push(...rows);if(rows.length<500)return all;}};
  return {
    local,remote,enabled:local||remote,payments:remote&&app.checkoutEnabled,
    async rsvp(v){need();if(local){return services.rsvps.create(v);}return rpc('submit_rsvp_v8',{p_name:v.name,p_attendance:v.attendance,p_adults:v.adultMembers,p_children:v.childMembers,p_phone:v.phone,p_email:v.email,p_message:v.message,p_consent:true});},
    async wall(){if(local)return (await messages.list()).filter(m=>m.status==='approved').map(({name,message})=>({name,message}));if(remote)return rpc('public_wall_v8',{});return [];},
    async message(v){need();if(local)return messages.insert({...v,status:'pending'});return rpc('submit_wall_v8',{p_name:v.name,p_email:v.email,p_message:v.message,p_consent:true});},
    async catalog(){if(remote)return (await client.rest('gift_catalog?select=*&order=sort_order,id')).map(g=>({...g,kind:g.type==='symbolic'?'Simbólico':'Físico',price:Number(g.price)}));return [];},
    async order(rows,person,method){need();if(local)return orders.insert({name:person.name,phone:person.phone,email:person.email,message:person.message,items:rows.map(g=>({id:g.id,name:g.name,quantity:g.quantity,price:g.price??null})),total:cartTotal(rows),method,status:'requested'});return rpc('create_order_v8',{p_items:rows.map(g=>({id:g.id,quantity:g.quantity})),p_name:person.name,p_phone:person.phone,p_email:person.email,p_message:person.message,p_method:method,p_consent:true});},
    async checkout(order){const r=await client.raw('/functions/v1/create-checkout',{method:'POST',body:{id:order.id,token:order.token}});const url=new URL(r.url);if(url.protocol!=='https:'||!['www.mercadopago.com.br','sandbox.mercadopago.com.br','www.mercadopago.com','sandbox.mercadopago.com'].includes(url.hostname))throw new Error('Endereço de pagamento inválido.');return url.href;},
    async orderStatus(id,token){return rpc('order_status_v8',{p_id:id,p_token:token});},
    async listOrders(){return local?orders.list():list('wedding_orders');},
    async listMessages(){return local?messages.list():list('wedding_wall');},
    async moderate(id,status){if(local)return messages.update(id,{status});return client.rest(`wedding_wall?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:{status}});},
    async deleteMessage(id){if(local)return messages.remove(id);return client.rest(`wedding_wall?id=eq.${encodeURIComponent(id)}`,{method:'DELETE'});},
  };
}
