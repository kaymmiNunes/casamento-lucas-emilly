import { db,mp,env,reply,hex,equal } from '../_shared/infra.ts';
// Nunca confia no status recebido do navegador ou no corpo do webhook.
Deno.serve(async req=>{try{
 if(req.method!=='POST')return reply({},405);
 const url=new URL(req.url),id=url.searchParams.get('data.id')||'',rid=req.headers.get('x-request-id')||'';
 const signature=Object.fromEntries((req.headers.get('x-signature')||'').split(',').map(s=>s.trim().split('=')));
 if(!/^\d+$/.test(id)||!rid||!/^\d+$/.test(signature.ts||'')||!signature.v1)return reply({},401);
 const manifest=`id:${id.toLowerCase()};request-id:${rid};ts:${signature.ts};`;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env('MP_WEBHOOK_SECRET')),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(manifest)));if(!equal(mac,signature.v1.toLowerCase()))return reply({},401);
 const p=await mp('/v1/payments/'+id);if(!/^[0-9a-f-]{36}$/i.test(p.external_reference||''))return reply({},200);
 const [o]=await db(`wedding_orders?id=eq.${p.external_reference}&select=*`);if(!o||o.method!=='online'||p.currency_id!=='BRL'||Math.round(Number(p.transaction_amount)*100)!==Math.round(Number(o.total)*100)||String(p.collector_id)!==env('MP_COLLECTOR_ID')||p.live_mode!==(env('MP_SANDBOX')!=='true'))return reply({},409);
 if(o.payment_id&&o.payment_id!==String(p.id))return reply({},409);
 const status=({approved:'approved',pending:'pending',in_process:'pending',authorized:'pending',rejected:'rejected',cancelled:'cancelled',refunded:'refunded',charged_back:'charged_back'} as Record<string,string>)[p.status];if(!status)return reply({},200);
 const stamp=Date.parse(p.date_last_updated);if(!Number.isFinite(stamp))return reply({},409);if(o.provider_updated_at&&stamp<=Date.parse(o.provider_updated_at))return reply({},200);
 // Atualização condicional: concorrência e reenvios não sobrescrevem uma versão mais recente.
 const condition=o.provider_updated_at?`&provider_updated_at=eq.${encodeURIComponent(o.provider_updated_at)}`:'&provider_updated_at=is.null';
 await db(`wedding_orders?id=eq.${o.id}${condition}`,{method:'PATCH',body:JSON.stringify({status,payment_id:String(p.id),provider_updated_at:new Date(stamp).toISOString()})});return reply({},200);
 }catch{return reply({},503);}});
