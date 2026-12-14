// Cloudflare Pages Function. Segredo e URL configurados apenas no ambiente do servidor.
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const fail=(error,status=400)=>json({ok:false,error},status);
export async function onRequestPost({request,env}){
  const origin=request.headers.get('Origin');
  if(origin&&origin!==new URL(request.url).origin)return fail('Origem inválida.',403);
  if(!env.GOOGLE_SCRIPT_URL||!env.GOOGLE_SYNC_SECRET)return fail('Integração ainda não ativada.',503);
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env.GOOGLE_SCRIPT_URL))return fail('Integração indisponível.',503);
  try{
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('Formato inválido.',415);
    if(Number(request.headers.get('Content-Length')||0)>20000)return fail('Solicitação muito grande.',413);
    const raw=await request.text();if(raw.length>20000)return fail('Solicitação muito grande.',413);
    const body=JSON.parse(raw);if(!['health','confirmacao','intencao','mensagem','mural'].includes(body.action))return fail('Operação inválida.');
    const r=await fetch(env.GOOGLE_SCRIPT_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:body.action,data:body.data||{},secret:env.GOOGLE_SYNC_SECRET}),redirect:'follow'});
    const out=await r.json();if(!r.ok||typeof out.ok!=='boolean')return fail('Google indisponível.',502);
    // Apenas os resultados expressamente previstos são retornados ao navegador.
    if(!out.ok)return fail(typeof out.error==='string'?out.error:'Não foi possível registrar.',400);
    if(body.action==='health')return json({ok:true,data:{ready:out.data?.ready===true}});
    if(body.action==='mural')return json({ok:true,data:Array.isArray(out.data)?out.data.map(x=>({name:String(x.name),message:String(x.message)})):[]});
    return json({ok:true,data:{id:String(out.data?.id||'')}});
  }catch{return fail('Não foi possível conectar ao Google. Tente novamente.',502);}
}
