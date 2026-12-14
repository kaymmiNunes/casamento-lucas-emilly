// OAuth 2.0 server-side; no Google credentials or guest data in the public bundle.
const PANEL='/pages/admin.html', PATH='/api/admin', SESSION='__Host-wedding-admin', STATE='__Host-wedding-state';
const enc=new TextEncoder(), dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const rand=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const headers=()=>new Headers({'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
const json=(data,status=200)=>{const h=headers();h.set('Content-Type','application/json; charset=utf-8');return new Response(JSON.stringify(data),{status,headers:h});};
const fail=(error,status)=>json({ok:false,error},status);
const cookie=(name,value,age)=>`${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const getCookie=(r,n)=>r.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(n+'='))?.slice(n.length+1)||'';
const redirect=(url,cookies=[])=>{const h=headers();h.set('Location',url);for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:303,headers:h});};
const emails=e=>String(e.ADMIN_ALLOWED_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
const configured=(env,url)=>Boolean(env.GOOGLE_OAUTH_CLIENT_ID&&env.GOOGLE_OAUTH_CLIENT_SECRET&&String(env.ADMIN_SESSION_SECRET||'').length>=32&&emails(env).length&&env.ADMIN_ORIGIN===url.origin&&url.protocol==='https:');
const key=env=>crypto.subtle.importKey('raw',enc.encode(env.ADMIN_SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
async function seal(env,payload){const data=b64(enc.encode(JSON.stringify(payload)));return data+'.'+b64(await crypto.subtle.sign('HMAC',await key(env),enc.encode(data)));}
async function read(env,value,kind){try{if(value.length>4096)return null;const parts=value.split('.');if(parts.length!==2)return null;const [data,sig]=parts;if(!await crypto.subtle.verify('HMAC',await key(env),un64(sig),enc.encode(data)))return null;const v=JSON.parse(dec.decode(un64(data)));return v.kind===kind&&v.exp>Date.now()?v:null;}catch{return null;}}
async function session(request,env){const v=await read(env,getCookie(request,SESSION),'session');return v&&emails(env).includes(v.email)?v:null;}
const callback=url=>url.origin+PATH;
const problem=(code,cookies=[])=>redirect(PANEL+'?login='+code,cookies);
export async function onRequestGet({request,env}){
  const url=new URL(request.url),action=url.searchParams.get('action');
  if(!configured(env,url))return problem('config');
  if(action==='login'){
    const state=rand(),verifier=rand(),challenge=b64(await crypto.subtle.digest('SHA-256',enc.encode(verifier)));
    const token=await seal(env,{kind:'state',state,verifier,exp:Date.now()+600000});
    const q=new URLSearchParams({client_id:env.GOOGLE_OAUTH_CLIENT_ID,redirect_uri:callback(url),response_type:'code',scope:'openid email',state,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'});
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+q,[cookie(STATE,token,600)]);
  }
  if(!url.searchParams.has('state'))return fail('Operação inválida.',400);
  const clear=[cookie(STATE,'',0),cookie(SESSION,'',0)];
  try{
    const s=await read(env,getCookie(request,STATE),'state');const code=url.searchParams.get('code');
    if(!s||s.state!==url.searchParams.get('state')||!code||url.searchParams.has('error'))return problem('cancelado',clear);
    const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({code,client_id:env.GOOGLE_OAUTH_CLIENT_ID,client_secret:env.GOOGLE_OAUTH_CLIENT_SECRET,redirect_uri:callback(url),grant_type:'authorization_code',code_verifier:s.verifier}),signal:AbortSignal.timeout(12000)});
    const t=await r.json();if(!r.ok||typeof t.access_token!=='string')return problem('falha',clear);
    const u=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+t.access_token},signal:AbortSignal.timeout(12000)});
    const p=await u.json(),email=String(p.email||'').toLowerCase();
    // Google must be authoritative for the email (Gmail or managed Workspace).
    if(!u.ok||p.email_verified!==true||!p.sub||(!email.endsWith('@gmail.com')&&!p.hd)||!emails(env).includes(email))return problem('negado',clear);
    const token=await seal(env,{kind:'session',email,sub:String(p.sub),exp:Date.now()+8*3600000});
    return redirect(PANEL,[cookie(STATE,'',0),cookie(SESSION,token,28800)]);
  }catch{return problem('falha',clear);}
}
export async function onRequestPost({request,env}){
  const url=new URL(request.url);
  if(request.headers.get('Origin')!==url.origin)return fail('Origem inválida.',403);
  if(!configured(env,url))return fail('Login Google ainda não configurado.',503);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('Formato inválido.',415);
  let b;try{if(Number(request.headers.get('Content-Length')||0)>20000)return fail('Solicitação muito grande.',413);const raw=await request.text();if(raw.length>20000)return fail('Solicitação muito grande.',413);b=JSON.parse(raw);}catch{return fail('Solicitação inválida.',400);}
  if(!b||typeof b!=='object')return fail('Solicitação inválida.',400);
  if(b.action==='logout'){const h=headers();h.set('Content-Type','application/json');h.append('Set-Cookie',cookie(SESSION,'',0));h.append('Set-Cookie',cookie(STATE,'',0));return new Response('{"ok":true}',{headers:h});}
  const s=await session(request,env);if(!s)return fail('Entre com uma conta Google autorizada.',401);
  if(b.action==='session')return json({ok:true,data:{email:s.email}});
  if(!['admin_list','admin_update','admin_delete','admin_guest_add'].includes(b.action))return fail('Operação inválida.',400);
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env.GOOGLE_SCRIPT_URL||'')||!env.GOOGLE_SYNC_SECRET)return fail('Integração Google indisponível.',503);
  try{
    const r=await fetch(env.GOOGLE_SCRIPT_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:b.action,data:b.data||{},secret:env.GOOGLE_SYNC_SECRET}),redirect:'follow',signal:AbortSignal.timeout(25000)});
    const out=await r.json();if(!r.ok||typeof out.ok!=='boolean')return fail('Google indisponível.',502);
    if(!out.ok)return fail(typeof out.error==='string'?out.error:'Operação não concluída.',400);
    return json({ok:true,data:out.data});
  }catch{return fail('Não foi possível conectar à planilha.',502);}
}
