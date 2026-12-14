import { db,mp,env,origin,cors,reply,sha,equal } from '../_shared/infra.ts';
// Ambiente inicialmente DESLIGADO. Habilitar em sandbox após homologação.
Deno.serve(async req=>{let headers:HeadersInit={};try{
 headers=cors(req);if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST'||req.headers.get('origin')!==origin())return reply({message:'Acesso inválido'},403,headers);
 if(env('MP_CHECKOUT_ENABLED')!=='true')return reply({message:'Pagamento ainda indisponível'},503,headers);
 const {id,token}=await req.json();if(!/^[0-9a-f-]{36}$/i.test(id)||!/^[a-f0-9]{64}$/i.test(token))return reply({message:'Pedido inválido'},400,headers);
 const [order]=await db(`wedding_orders?id=eq.${id}&select=*`);if(!order||!equal(order.token_hash,await sha(token))||order.method!=='online'||order.status!=='pending')return reply({message:'Pedido inválido'},404,headers);
 if(order.checkout_url)return reply({url:order.checkout_url},200,headers);
 // Reserva exclusiva da criação: evita duas preferências para o mesmo pedido.
 const lock='creating:'+crypto.randomUUID();const claimed=await db(`wedding_orders?id=eq.${id}&preference_id=is.null`,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({preference_id:lock})});
 if(!claimed.length)return reply({message:'A criação está em andamento; consulte o responsável se persistir.'},409,headers);
 const sandbox=env('MP_SANDBOX')==='true';
 const pref=await mp('/checkout/preferences',{method:'POST',body:JSON.stringify({items:order.items.map((g:{id:string;name:string;quantity:number;price:number})=>({id:g.id,title:g.name,quantity:g.quantity,unit_price:Number(g.price),currency_id:'BRL'})),external_reference:id,notification_url:env('SUPABASE_URL')+'/functions/v1/payment-webhook?source_news=webhooks',back_urls:{success:origin()+'/#presentes',pending:origin()+'/#presentes',failure:origin()+'/#presentes'},auto_return:'approved',...(order.email?{payer:{email:order.email}}:{})})});
 const url=sandbox?pref.sandbox_init_point:pref.init_point;if(!url||!pref.id)throw new Error('Preferência incompleta');
 await db(`wedding_orders?id=eq.${id}&preference_id=eq.${encodeURIComponent(lock)}`,{method:'PATCH',body:JSON.stringify({preference_id:pref.id,checkout_url:url})});return reply({url},200,headers);
 }catch{ return reply({message:'Não foi possível iniciar o pagamento. Pedido permanece pendente para conferência.'},503,headers);}});
