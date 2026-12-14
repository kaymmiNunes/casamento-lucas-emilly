// Servidor apenas. Segredos configurados em Supabase Functions Secrets.
export const env=(key:string)=>{const v=Deno.env.get(key);if(!v)throw new Error(`Configuração ausente: ${key}`);return v;};
export const origin=()=>env('WEDDING_SITE_ORIGIN');
export const cors=(req:Request)=>({'Access-Control-Allow-Origin':req.headers.get('origin')===origin()?origin():'null','Access-Control-Allow-Headers':'content-type, apikey, authorization','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'});
export const reply=(body:unknown,status=200,headers:HeadersInit={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json',...headers}});
export async function db(path:string,options:RequestInit={}){const key=env('SUPABASE_SERVICE_ROLE_KEY');const r=await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`,{...options,headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json',...options.headers}});if(!r.ok)throw new Error('Banco indisponível');return r.status===204?null:r.json();}
export async function mp(path:string,options:RequestInit={}){const r=await fetch('https://api.mercadopago.com'+path,{...options,headers:{Authorization:`Bearer ${env('MP_ACCESS_TOKEN')}`,'Content-Type':'application/json',...options.headers}});if(!r.ok)throw new Error('Gateway indisponível');return r.json();}
export const hex=(buf:ArrayBuffer)=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
export const sha=async(s:string)=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
export const equal=(a:string,b:string)=>{if(a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;};
