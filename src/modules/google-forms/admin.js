import { h } from '../../utils/dom.js';
import { loadForms } from './config.js';
import { buildXlsx } from '../../utils/xlsx.js';
import { downloadFile, fileStamp } from '../../utils/download.js';
const labels={guests:'Convidados',confirmations:'Confirmações',gifts:'Intenções de presentes',messages:'Mensagens'};
const cols={guests:['Protocolo','Data','Nome','WhatsApp','E-mail','Grupo/Família','Observações'],confirmations:['Protocolo','Data','Nome','Presença','Modalidade','Adultos','Crianças','Total','Adultos acompanhantes','Crianças acompanhantes','WhatsApp','E-mail','Mensagem'],gifts:['Protocolo','Data','Nome','WhatsApp','E-mail','Presentes','Quantidade total','Mensagem','Situação'],messages:['Protocolo','Data','Nome','E-mail','Mensagem','Situação']};
const statusLists={gifts:['Aguardando contato','Concluída','Cancelada'],messages:['Pendente','Aprovada','Oculta']};
const date=v=>{const d=new Date(v);return v&&!isNaN(d.getTime())?d.toLocaleString('pt-BR',{timeZone:'America/Fortaleza'}):String(v||'');};
const val=(r,i)=>i===1?date(r[i]):String(r[i]??'');
const norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/** @param {string} action @param {any} [data] */
async function api(action,data={}){
  const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,data}),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(30000)});
  const b=await r.json().catch(()=>null);if(!r.ok||!b?.ok){const e=Object.assign(new Error(b?.error||'Não foi possível acessar o painel.'),{status:r.status});throw e;}return b.data;
}
const button=(text,fn,primary=false)=>h('button',{type:'button',class:'ga-btn'+(primary?' ga-primary':''),onclick:fn},text);
const link=(text,url,primary=false)=>h('a',{href:url,class:'ga-btn'+(primary?' ga-primary':''),...(url.startsWith('https:')?{target:'_blank',rel:'noopener noreferrer'}:{})},text);
/** @param {HTMLElement} root @param {boolean} [_hasNativePanel] */
export async function renderGoogleAdmin(root,_hasNativePanel=false){
  const config=await loadForms('../').catch(()=>null),sheet=config?.sheet;
  const sheetLink=()=>sheet?link('Abrir planilha privada',sheet):null;
  const main=h('main',{class:'ga-page',id:'admin-main'});root.replaceChildren(main);
  function login(error=''){
    main.replaceChildren(h('div',{class:'ga-login'},h('span',{class:'monogram',role:'img','aria-label':'Monograma Emilly e Lucas'}),h('p',{class:'ga-kicker'},'LUCAS & EMILLY'),h('h1',null,'Área dos noivos'),h('p',null,'Entre com a conta Google autorizada para gerenciar o casamento.'),error?h('p',{class:'ga-error',role:'alert'},error):null,link('Entrar com Google','/api/admin?action=login',true),sheetLink(),link('Voltar ao convite','../index.html')));
  }
  const errorCode=new URLSearchParams(location.search).get('login');
  const loginErrors={config:'O login Google ainda precisa ser configurado.',negado:'Esta conta não está autorizada. Use uma conta Google dos noivos.',cancelado:'Login cancelado ou expirado. Tente novamente.',falha:'Não foi possível concluir o login. Tente novamente.'};
  main.append(h('p',{class:'ga-loading'},'Verificando acesso…'));
  let user;try{user=await api('session');}catch(e){login(loginErrors[errorCode]||(e.status===503?'O login Google ainda precisa ser configurado.':e.status===401?'':e.message));return;}
  history.replaceState(null,'',location.pathname);
  let data=null,tab='overview',query='',filter='',busy=false,updated='',mobileOpen=false;
  const nav=h('nav',{class:'ga-nav','aria-label':'Menu administrativo'}),body=h('section',{class:'ga-content'}),notice=h('p',{class:'ga-notice',role:'status'}),menu=button('Menu',()=>{mobileOpen=!mobileOpen;nav.classList.toggle('ga-open',mobileOpen);menu.setAttribute('aria-expanded',String(mobileOpen));});menu.classList.add('ga-menu');menu.setAttribute('aria-expanded','false');
  const refresh=button('Atualizar dados',()=>load(),true);
  const header=h('header',{class:'ga-header'},h('div',{class:'ga-brand'},h('span',{class:'monogram','aria-hidden':'true'}),h('div',null,h('p',{class:'ga-kicker'},'LUCAS & EMILLY'),h('h1',null,'Área dos noivos'))),h('div',{class:'ga-actions'},menu,refresh,button('Sair',async()=>{try{await api('logout');location.reload();}catch(e){notice.textContent=e.message;}})));
  const names={overview:'Visão geral',...labels,reports:'Relatórios',settings:'Configurações'};
  main.replaceChildren(header,h('p',{class:'ga-account'},user.email),notice,h('div',{class:'ga-layout'},nav,body));
  function setTab(t){tab=t;query='';filter='';mobileOpen=false;nav.classList.remove('ga-open');menu.setAttribute('aria-expanded','false');render();}
  function navRender(){nav.replaceChildren(...Object.entries(names).map(([k,n])=>h('button',{type:'button',class:'ga-tab'+(tab===k?' ga-active':''),'aria-current':tab===k?'page':null,onclick:()=>setTab(k)},n)),sheetLink());}
  function stats(){const c=data.confirmations,g=data.gifts,m=data.messages,yes=c.filter(r=>r[3]==='Sim');const total=i=>yes.reduce((n,r)=>n+(Number(r[i])||0),0);return [['Convidados previstos',100],['Convidados cadastrados',data.guests.length],['Pessoas confirmadas',total(7)],['Adultos confirmados',total(5)],['Crianças confirmadas',total(6)],['Respostas de ausência',c.filter(r=>r[3]==='Não').length],['Intenções de presentes',g.length],['Mensagens pendentes',m.filter(r=>r[5]==='Pendente').length]];}
  function overview(){body.append(h('h2',null,'Visão geral'),h('p',{class:'ga-muted'},'Dados compartilhados pela planilha Google. Atualize para consultar os registros mais recentes.'),h('div',{class:'ga-stats'},...stats().map(([l,v])=>h('article',{class:'ga-stat'},h('span',null,l),h('strong',null,v)))),h('div',{class:'ga-box'},h('h3',null,'Organização do casamento'),h('p',null,'O cadastro de convidados é uma lista de planejamento independente das confirmações recebidas. Não há correspondência automática por nome.'),h('div',{class:'ga-actions'},button('Gerenciar convidados',()=>setTab('guests'),true),button('Ver confirmações',()=>setTab('confirmations')))));}
  function field(label,key,value='',type='text'){const inp=type==='textarea'?h('textarea',{name:key,rows:3},value):h('input',{name:key,type,value,maxlength:type==='email'?120:100});return h('label',{class:'ga-field'},label,inp);}
  function edit(table,r=null){
    const dialog=h('dialog',{class:'ga-dialog'}),f=h('form',{class:'ga-form'}),err=h('p',{class:'ga-error',role:'alert'});const name=r?.[2]||'';
    if(table==='guests')f.append(field('Nome completo','name',name),field('WhatsApp','phone',r?.[3]||'','tel'),field('E-mail','email',r?.[4]||'','email'),field('Grupo / família','group',r?.[5]||''),field('Observações','notes',r?.[6]||'','textarea'));
    else if(table==='confirmations'){
      const sel=h('select',{name:'attendance'},...['Sim','Não'].map(v=>h('option',{value:v,selected:r[3]===v},v)));
      f.append(field('Nome completo','name',name),h('label',{class:'ga-field'},'Presença',sel),field('Adultos acompanhantes (um por linha)','adults',String(r[8]||'').split('; ').join('\n'),'textarea'),field('Crianças acompanhantes (uma por linha)','children',String(r[9]||'').split('; ').join('\n'),'textarea'),field('WhatsApp','phone',r[10],'tel'),field('E-mail','email',r[11],'email'),field('Mensagem','message',r[12],'textarea'));
    }else{const i=table==='messages'?5:8;f.append(h('label',{class:'ga-field'},'Situação',h('select',{name:'status'},...statusLists[table].map(v=>h('option',{value:v,selected:r[i]===v},v)))));}
    const save=h('button',{type:'submit',class:'ga-btn ga-primary'},'Salvar');f.append(err,h('div',{class:'ga-actions'},button('Cancelar',()=>dialog.close()),save));
    f.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;err.textContent='Salvando…';try{const values=/** @type {Record<string,any>} */ (Object.fromEntries(new FormData(f)));if(table==='confirmations'){for(const k of ['adults','children'])values[k]=String(values[k]||'').split(/\n/).map(x=>x.trim()).filter(Boolean);}await api(r?'admin_update':'admin_guest_add',{table,id:r?.[0],original:r,...values});dialog.close();await load();}catch(e){err.textContent=e.message;if(e.status===401){dialog.close();login(e.message);}}finally{save.disabled=false;}});
    dialog.append(h('h2',null,r?'Editar registro':'Novo convidado'),f);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
  }
  async function remove(table,r){if(!window.confirm(`Excluir definitivamente o registro de ${r[2]}?`))return;try{await api('admin_delete',{table,id:r[0],original:r});await load();}catch(e){if(e.status===401)login(e.message);else notice.textContent=e.message;}}
  function records(){const table=tab,rows=data[table];body.append(h('h2',null,labels[table]));const search=h('input',{type:'search',placeholder:'Buscar por nome ou conteúdo','aria-label':'Buscar registros',value:query});const list=h('div',{class:'ga-records'}),count=h('p',{class:'ga-muted'});
    const statuses=table==='confirmations'?['Sim','Não']:statusLists[table]||[];const select=h('select',{'aria-label':'Filtrar situação'},h('option',{value:''},'Todas as situações'),...statuses.map(s=>h('option',{value:s,selected:filter===s},s)));
    function draw(){const idx=table==='confirmations'?3:table==='gifts'?8:5;const found=rows.filter(r=>(!filter||r[idx]===filter)&&norm(r.join(' ')).includes(norm(query)));count.textContent=`${found.length} de ${rows.length} registros`;list.replaceChildren(...(found.length?found.map(r=>h('article',{class:'ga-record'},h('div',{class:'ga-record-head'},h('h3',null,r[2]),h('small',null,date(r[1]))),h('dl',null,...cols[table].slice(3).map((l,i)=>[h('dt',null,l),h('dd',null,val(r,i+3)||'—')])),h('div',{class:'ga-actions'},button(table==='messages'?'Moderar':table==='gifts'?'Alterar situação':'Editar',()=>edit(table,r),true),button('Excluir',()=>remove(table,r))))):[h('p',{class:'ga-box'},'Nenhum registro encontrado.')]));}
    search.addEventListener('input',()=>{query=search.value;draw();});select.addEventListener('change',()=>{filter=select.value;draw();});body.append(h('div',{class:'ga-filters'},search,statuses.length?select:null,table==='guests'?button('Novo convidado',()=>edit(table),true):null),count,list);draw();
  }
  function reports(){body.append(h('h2',null,'Relatórios'),h('div',{class:'ga-box'},h('h3',null,'Exportar Excel'),h('p',null,'O arquivo contém dados pessoais. Guarde-o em local privado e compartilhe somente com pessoas autorizadas.'),button('Baixar relatório completo (.xlsx)',()=>{const sheets=Object.keys(labels).map(k=>({name:labels[k],columns:cols[k].map((l,i)=>({label:l,width:i===2?30:24,value:r=>val(r,i)})),rows:data[k]}));downloadFile('Casamento-'+fileStamp()+'.xlsx',buildXlsx(sheets),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');},true)));}
  function render(){navRender();body.replaceChildren();if(!data){body.append(h('div',{class:'ga-box'},'Os dados ainda não foram carregados.',h('div',{class:'ga-actions'},button('Tentar novamente',()=>load(),true),sheetLink())));return;}if(tab==='overview')overview();else if(tab==='reports')reports();else if(tab==='settings')body.append(h('h2',null,'Configurações'),h('div',{class:'ga-box'},h('p',null,'Conta autorizada: '+user.email),h('p',null,'As permissões são definidas no servidor. Os dados ficam na planilha privada.'),sheetLink()));else records();}
  async function load(){if(busy)return;busy=true;refresh.disabled=true;notice.textContent='Sincronizando com Google Sheets…';try{const next=await api('admin_list');if(!next||!Object.keys(labels).every(k=>Array.isArray(next[k])))throw new Error('Atualize a implantação do Apps Script.');data=next;updated=new Date().toLocaleTimeString('pt-BR');notice.textContent='Última atualização: '+updated;render();}catch(e){data=null;render();if(e.status===401)login(e.message);else notice.textContent=e.message;}finally{busy=false;refresh.disabled=false;}}
  render();await load();
}
