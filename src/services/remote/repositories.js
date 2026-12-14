import { normalizeGuest } from '../repositories/guest-repository.js';
import { normalizeGift } from '../repositories/gift-repository.js';
import { ValidationError } from '../repositories/collection.js';
import { nameKey } from '../../utils/text.js';
import { UnavailableError } from '../../modules/gifts/gift-rules.js';
const fields = { guests: ['name','type','members','seats','contact','notes'], rsvps: ['guestId'], gifts: ['name','description','type','category','price','quantity','image','icon','active','order'], gift_selections: ['status'] };
const snake = { guestId:'guest_id', image:'image_path', order:'sort_order' };
export function encode(table, value) { return Object.fromEntries(fields[table].filter(k => Object.hasOwn(value,k)).map(k => [snake[k] || k, value[k]])); }
export function decode(row) {
  const { edit_token_hash, cancel_token_hash, invite_code, ...safe } = row;
  const x = Object.fromEntries(Object.entries(safe).map(([k,v]) => [k.replace(/_([a-z])/g, (_,c) => c.toUpperCase()), v]));
  if ('imagePath' in x) x.image = x.imagePath;
  if ('sortOrder' in x) x.order = x.sortOrder;
  if ('members' in x) x.memberKeys = (x.members || []).map(nameKey);
  if ('giftId' in x) x.giftName = x.gifts?.name || x.giftName || 'Presente';
  if ('held' in x) x.active = true;
  delete x.gifts; return x;
}
const selects = { guests:'id,name,name_key,type,members,seats,contact,notes,created_at,updated_at', rsvps:'id,guest_id,name,name_key,attendance,type,members,party_size,contact,message,consent_at,source,created_at,updated_at,phone,email,adult_count,child_count', gifts:'*', gift_selections:'id,gift_id,kind,quantity,amount,guest_name,message,status,payment_reference,created_at,updated_at,gifts(name)' };
export class RemoteCollection {
  constructor(client, table, notify) { this.client=client; this.table=table; this.notify=notify; this.listeners=new Set(); }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) Promise.resolve().then(() => fn({ reason:'remote' })).catch(() => {}); }
  changed() { this.notify(); }
  async list() {
    const all=[];
    for (let offset=0;;offset+=500) {
      const rows=await this.client.rest(`${this.table}?select=${selects[this.table]}&order=id&limit=500&offset=${offset}`);
      all.push(...rows.map(decode)); if(rows.length<500) return all;
    }
  }
  async get(id) { return (await this.list()).find(r=>r.id===id) || null; }
  async write(method, value, id) {
    const path=`${this.table}?select=${selects[this.table]}`+(id?`&id=eq.${encodeURIComponent(id)}`:'');
    const rows=await this.client.rest(path,{method,body:encode(this.table,value),prefer:'return=representation'});
    if(!rows?.length) throw new ValidationError('Registro não encontrado ou acesso não autorizado.');
    this.changed(); return decode(rows[0]);
  }
  insert(v) { return this.write('POST',v); }
  update(id,v) { return this.write('PATCH',v,id); }
  async remove(id) {
    const rows=await this.client.rest(`${this.table}?id=eq.${encodeURIComponent(id)}`,{method:'DELETE',prefer:'return=representation'});
    if(!rows?.length) throw new ValidationError('Registro não encontrado ou acesso não autorizado.'); this.changed();
  }
  create(v) { return this.insert(this.table==='guests'?normalizeGuest(v):normalizeGift(v)); }
  edit(id,v) { return this.update(id,this.table==='guests'?normalizeGuest(v):normalizeGift(v)); }
  cancel(id) { return this.update(id,{status:'cancelled'}); }
  markReceived(id, received) { return this.update(id,{status:received?'received_manual':'pending_payment'}); }
}
export function publicRepositories(client, store, device) {
  const listeners=new Set(); const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
  const changed=()=>{for(const fn of listeners) Promise.resolve().then(fn).catch(()=>{});};
  let volatileTokens = null;
  const tokens=()=>volatileTokens || store.read('remote-tokens', {rsvp:{},selections:{}});
  const saveToken=(kind,id,token)=>{const t=tokens();t[kind][id]=token;volatileTokens=t;try { store.write('remote-tokens',t); } catch { /* receipt remains usable in this session */ }};
  const first=rows=>rows?.[0] ? decode(rows[0]) : null;
  const catalog=async()=> (await client.rest('gift_catalog?select=*&order=sort_order,id')).map(decode);
  const payload=v=>({p_name:v.name,p_attendance:v.attendance,p_type:v.type,p_members:v.members,p_contact:v.contact,p_message:v.message,p_consent:true});
  const getRsvp=async id=>{const token=tokens().rsvp[id];return token?first(await client.rpc('get_own_rsvp',{p_id:id,p_token:token})):null;};
  const rsvps={
    get:getRsvp,
    async create(v){
      try {const [r]=await client.rpc('submit_rsvp',payload(v));saveToken('rsvp',r.rsvp_id,r.edit_token);return r.receipt ? decode(r.receipt) : {...v,id:r.rsvp_id,updatedAt:new Date().toISOString()};}
      catch(e){if(e.message==='duplicate_name')throw new ValidationError('Já existe uma resposta com esse nome. Fale com os noivos para corrigi-la.');throw e;}
    },
    async replace(id,v){const token=tokens().rsvp[id];if(!token)throw new ValidationError('Não é possível alterar esta resposta.');const row=first(await client.rpc('update_own_rsvp',{...payload(v),p_id:id,p_token:token}));if(!row)throw new ValidationError('Não foi possível alterar a resposta.');return row;},
  };
  const gifts={list:catalog,subscribe};
  const selections={subscribe,
    async held(){return new Map((await catalog()).map(g=>[g.id,g.held]));},
    async list(){const t=tokens().selections;return (await Promise.all(Object.keys(t).slice(-50).map(async id=>first(await client.rpc('get_own_selection',{p_id:id,p_token:t[id]}))))).filter(Boolean);},
    async select(v){
      try{const [r]=await client.rpc('select_gift',{p_gift_id:v.giftId,p_guest_name:v.guestName,p_quantity:v.quantity??1,p_message:v.message??null});saveToken('selections',r.selection_id,r.cancel_token);const result=decode(r.receipt);try { device.addSelection(r.selection_id); } catch {};changed();return result;}
      catch(e){if(e.message==='gift_unavailable')throw new UnavailableError('Este presente não está mais disponível.');throw e;}
    },
    async cancel(id){const ok=await client.rpc('cancel_selection',{p_id:id,p_token:tokens().selections[id]});if(!ok)throw new ValidationError('Não foi possível cancelar a escolha.');changed();},
  };
  return {rsvps,gifts,selections};
}
