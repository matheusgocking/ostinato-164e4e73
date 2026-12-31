/* Acompanhar o Controle Único (30/12/2026).
   Os dois apps ficam no mesmo endereço (…github.io), então este abre a página da Clínica do Controle Único escondida,
   do jeito que ela é: ela mesma entra no Drive, traz o que mudou no celular ou em outra aba e faz as contas. Daqui só se
   lê, com js/do-controle-unico.js posto dentro dela; quem junta é C.acompanha (js/copia.js), pela regra de sempre: o que
   foi mudado aqui fica. O caminho contrário, quando ligado, é de js/volta.js.
   Só liga quando a pessoa pede, em Configurações, e só em endereço de internet (aberto como arquivo, não aparece).
   Com o app aberto em várias abas, uma só acompanha; as outras recebem pelo navegador. */
(function(){
"use strict";
var C=window.RastroCopia, R=null, PODE=/^https?:$/.test(location.protocol), RAIZ=location.origin+'/controle-unico/';
var K_LIG='ostinato-acompanha', T='controle-unico-token', JA='controle-unico-ja-entrou', CONTA='controle-unico-conta', NAO='controle-unico-renovar-falhou';
var CLIENTE='185782688251-p74qi2gguclcosk33f8p653dmb1dtt2a.apps.googleusercontent.com', ESCOPO='https://www.googleapis.com/auth/drive.file';
var AQUI=document.currentScript.src, LE=AQUI.replace('ligacao.js','do-controle-unico.js'), POE=AQUI.replace('ligacao.js','no-controle-unico.js');
var O=window.RastroVolta, REV='ostinato-meus-dados-v1-rev', revVista='', revEm=0, revFeita=null, ENS=null, ultMandou=0;
var CALMA=6000, EST='', HORA='', Q=null, W=null, desde=0, visto=null, vezH='', confEm=0, ocupado=false, solta=null, espera=false;
function ls(k){try{return localStorage.getItem(k)}catch(e){return null}}
function poe(k,v){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}
function ligado(){return PODE&&ls(K_LIG)==='1'}
function chave(){try{var s=JSON.parse(ls(T)); return s&&s.t&&s.e>Date.now()+60000?s:null}catch(e){return null}}
function agora(){var d=new Date(); return R.pad(d.getHours())+':'+R.pad(d.getMinutes())}

/* ---------- entrar no Google, com a mesma chave do Controle Único ---------- */
var renova=null;
/* sem tela: uma moldura vai ao Google e volta pela página inicial do Controle Único, que entrega a chave por mensagem */
function renovar(){ if(renova||chave()||!ligado())return; if(!ls(JA)||Date.now()-Number(ls(NAO)||0)<18e5){estado('entrar');return}
  var p={client_id:CLIENTE,redirect_uri:RAIZ,response_type:'token',scope:ESCOPO,state:'e'+Math.random().toString(36).slice(2)+Date.now().toString(36),prompt:'none',include_granted_scopes:'true'}; if(ls(CONTA))p.login_hint=ls(CONTA);
  var f=document.createElement('iframe'); f.hidden=true; f.title='Entrada no Google'; f.src='https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams(p); document.body.appendChild(f);
  renova={f:f,st:p.state,t:setTimeout(function(){fimRenova(null)},12000)}; estado('abrindo')}
function fimRenova(p){ if(!renova)return; clearTimeout(renova.t); renova.f.remove(); renova=null;
  if(!p){poe(NAO,String(Date.now()));estado('entrar');return} poe(NAO,null); recebe(p.get('access_token'),Date.now()+(Number(p.get('expires_in'))||3600)*1000,true)}
addEventListener('message',function(e){ if(e.origin!==location.origin||!renova||e.source!==renova.f.contentWindow||!e.data||typeof e.data.cuOAuth!=='string')return;
  var p=new URLSearchParams(e.data.cuOAuth); fimRenova(p.get('state')===renova.st&&p.get('access_token')?p:null)});
function recebe(t,e,guarda){ if(guarda)poe(T,JSON.stringify({t:t,e:e})); if(W&&W.Nuvem&&W.Nuvem.receberToken){if(EST==='entrar')estado('abrindo'); W.Nuvem.receberToken(t,e)} else abre()}
/* com tela: a janela do Google, só pelo toque da pessoa */
var gsi=null, cli=null;
function google(){ if(!gsi)gsi=new Promise(function(ok,no){ if(window.google&&google.accounts){ok();return} var s=document.createElement('script'); s.src='https://accounts.google.com/gsi/client'; s.onload=ok; s.onerror=function(){gsi=null;s.remove();no()}; document.head.appendChild(s)}); return gsi}
function entrar(){ var w=window.google&&window.google.accounts&&window.google.accounts.oauth2;
  if(!w){google().then(function(){R.toast('Pronto. Toque de novo para entrar.')},function(){R.toast('Não consegui falar com o Google. Confira a internet.')});return}
  if(!cli)cli=w.initTokenClient({client_id:CLIENTE,scope:ESCOPO,callback:function(r){ if(r.error){R.toast('O Google recusou a entrada.');return} poe(JA,'1'); poe(NAO,null); recebe(r.access_token,Date.now()+(Number(r.expires_in)||3600)*1000,true)},error_callback:function(){R.toast('A janela do Google foi fechada.')}});
  var o=ls(JA)?{prompt:''}:{}; if(ls(CONTA))o.hint=ls(CONTA); cli.requestAccessToken(o)}
/* a página escondida pede a renovação a quem está por fora, como pede à página inicial do Controle Único */
if(PODE)window.Nuvem={renovar:renovar,renovando:function(){return !!renova},redesenhar:function(){},receberToken:function(){}};

/* ---------- a página escondida ---------- */
function abre(){ if(Q||!ligado())return; if(!chave()){renovar();return} estado('abrindo'); desde=Date.now(); visto=null;
  Q=document.createElement('iframe'); Q.title='Controle Único'; Q.setAttribute('aria-hidden','true'); Q.tabIndex=-1; Q.inert=true; Q.style.cssText='position:fixed;left:-3000px;top:0;width:1200px;height:800px;border:0;visibility:hidden';
  Q.onload=function(){ try{W=Q.contentWindow; if(!W.cadernoClinica)throw 0; var s=W.document.createElement('script'); s.src=LE; W.document.body.appendChild(s); var g=W.document.createElement('script'); g.src=POE; W.document.body.appendChild(g)}catch(e){W=null;estado('erro')} };
  Q.src=RAIZ+'clinica.html'; document.body.appendChild(Q)}
function fecha(){ if(Q)Q.remove(); Q=W=null; visto=null}
function passo(){ if(!ligado()||!Q)return;
  if(!W||!W.EasyPsicoLe||!W.Nuvem){ if(EST==='abrindo'&&Date.now()-desde>30000)estado('erro'); return}
  if(!W.Nuvem.conectado()){ var c=chave(); if(c)recebe(c.t,c.e); else if(EST!=='entrar')renovar(); return}
  var p=W.Nuvem.pior(), t=Date.now();
  if(p&&p.tipo==='erro'){ if(EST!=='erro'){estado('erro');confEm=t} else if(t-confEm>60000&&!document.hidden){confEm=t;W.cadernoClinica.conectar()} return}
  /* só lê depois de a página ter conferido com o Drive, e com nada lá pela metade */
  if(!p||p.tipo!=='ok'||!W.cadernoClinica.conferido()||W.Nuvem.algumPendente()){ if(EST!=='ok'&&EST!=='abrindo')estado('abrindo'); return}
  if(t-confEm>60000&&!document.hidden){ if(confEm&&EST==='ok')marca(); confEm=t; W.Nuvem.aoMostrar()}
  var h=R.TODAY+agora().slice(0,2); if(W.instantaneo===visto&&h===vezH&&EST==='ok'){volta(t);return} le(W.instantaneo,h)}
/* manda o que mudou aqui: depois de uns segundos sem mudança nenhuma, uma vez por gravação */
function volta(t,conferido){ if(ocupado){if(conferido)O.conferiu=true;return} if(!O.ligada()||ocupado||!W.EasyPsicoEscreve)return; if(O.conferiu){conferido=true;O.conferiu=false} var r=ls(REV)||''; if(r!==revVista){revVista=r;revEm=t}
  if(!conferido&&(r===revFeita||t-revEm<CALMA||O.esperando()&&r===revFeita))return; var a=document.activeElement; if(!conferido&&a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.closest('#sheet,#pop')&&!document.hidden)return;
  /* antes de escrever, confere com o Drive agora: outro aparelho pode ter gravado, ou a internet pode ter caído. Mudou lá, primeiro lê */
  ocupado=true; var w0=W; W.cadernoClinica.conectar().then(function(){ if(W!==w0||!W)return 'depois'; var q=W.Nuvem.pior();
    if(!q||q.tipo!=='ok'||W.Nuvem.algumPendente()||W.instantaneo!==visto)return 'depois'; confEm=Date.now(); return 'vai'}).catch(function(){return 'depois'}).then(function(x){ if(x==='depois'||!O.ligada()){ocupado=false;if(conferido&&O.ligada())O.conferiu=true;return} mandaJa(conferido) }) }
function mandaJa(conferido){ O.manda(W,function(G){visto=W.instantaneo; return C.acompanha(G)},conferido).then(function(x){ visto=W.instantaneo; if(x.n){ultMandou=x.n; marca()} if(x.falhas)R.toast(R.plural(x.falhas,'mudança não foi','mudanças não foram')+' para o Controle Único. Veja o motivo em Configurações.'); if(x.lista)R.toast('São '+x.lista.length+' mudanças para mandar ao Controle Único. Confira a lista em Configurações.')},function(e){R.toast(e.message)}).then(function(){revFeita=ls(REV)||''; revVista=revFeita; ocupado=false; ENS=null; config(); desenha()}) }
/* a sessão passa, o dia vira: a mesma ficha se lê diferente, por isso também lê de novo a cada hora */
function le(foto,h){ if(ocupado)return; ocupado=true; var F;
  try{F=JSON.parse(JSON.stringify(W.EasyPsicoLe().dados))}catch(e){ocupado=false; visto=foto; vezH=h; estado('erro'); return}
  C.acompanha(F).then(function(){O.leu(F); revFeita=null; visto=foto; vezH=h; marca(); estado('ok')},function(e){visto=foto; vezH=h; estado('erro'); R.toast(e.message)}).then(function(){ocupado=false})}
function marca(){HORA=agora(); if(EST==='ok')desenha()}

/* ---------- o que aparece ---------- */
var TX={abrindo:['Abrindo o Controle Único',''],ok:['Controle Único em dia','às '],entrar:['Entrar no Google','para acompanhar o Controle Único'],erro:['Controle Único sem resposta','Tentar de novo'],outra:['Controle Único em dia','por outra aba']};
function estado(e){ if(EST===e)return; EST=e; if(e==='entrar')google().catch(function(){}); desenha()}
function txt(){var t=TX[EST]||TX.abrindo; return [t[0],EST==='ok'?t[1]+HORA:t[1]]}
function desenha(){ if(!R)return; var b=document.getElementById('lig'), l=ligado()&&(R.modo()==='meus'||EST);
  if(!l){if(b)b.remove()} else { if(!b){b=document.createElement('button');b.type='button';b.id='lig';b.dataset.lig='toca'; var a=document.querySelector('.rail .rail-aj'); if(a)a.parentNode.insertBefore(b,a)}
    var t=txt(); b.className='lig-'+(EST||'abrindo'); b.title=(EST==='ok'||EST==='outra')&&!O.ligada()?'O que você mudar aqui ainda não vai para o Controle Único.':''; b.innerHTML='<i aria-hidden="true"></i><span><b>'+t[0]+'</b>'+(t[1]?'<small>'+t[1]+'</small>':'')+'</span>' }
  config(true)}
function corpo(){ if(!ligado())return '<p>O Easy Psico busca sozinho o que mudar no Controle Único: pacientes, agenda, pagamentos e registros. O que você mudar aqui ainda não vai para lá.</p><div class="btnrow"><button class="btn sm" data-lig="liga">Acompanhar o Controle Único</button></div>';
  var t=txt(); return '<p role="status">'+(EST==='ok'||EST==='outra'?'Em dia '+t[1]:t[0]+(EST==='entrar'?' '+t[1]:''))+'. '+(O.ligada()?'O que você mudar aqui também vai para lá, em poucos segundos.':'O que você mudar aqui ainda não vai para lá.')+'</p>'+doVolta()+'<div class="btnrow">'+(EST==='entrar'?'<button class="btn sm pri" data-lig="toca">Entrar no Google</button>':EST==='erro'?'<button class="btn sm pri" data-lig="toca">Tentar de novo</button>':'')+''+(EST==='ok'&&!ENS?(O.ligada()?'<button class="btn sm" data-lig="nmanda">Parar de mandar para lá</button>':'<button class="btn sm" data-lig="ensaia">Mandar também para lá</button>'):'')+'<button class="btn sm" data-lig="desliga">Parar de acompanhar</button></div>'}
/* a lista antes de ligar, a que espera conferência e o que o Controle Único não aceitou */
function lista(l){return '<ul class="lig-ul">'+l.slice(0,40).map(function(x){return '<li>'+R.escH(x.t)+(x.nao||x.m?'<small>Não vai: '+R.escH(x.nao||x.m)+'.</small>':'')+'</li>'}).join('')+(l.length>40?'<li>e mais '+(l.length-40)+'</li>':'')+'</ul>'}
function doVolta(){ if(EST!=='ok')return ''; var h='';
  if(ENS){ var v=ENS.filter(function(x){return !x.nao}).length, liga=!O.ligada();
    return '<div class="lig-ens">'+(ENS.length?'<p>'+(liga?'Isto você já mudou aqui e vai para o Controle Único assim que ligar:':'Isto vai para o Controle Único:')+'</p>'+lista(ENS):'<p>Nada diferente agora. Daqui em diante, o que você mudar aqui vai para lá.</p>')
      +'<div class="btnrow"><button class="btn sm pri" data-lig="manda">'+(v?'Mandar '+R.plural(v,'mudança','mudanças'):'Ligar')+'</button><button class="btn sm" data-lig="ens-nao">Agora não</button></div></div>'}
  if(O.ligada()&&O.esperando())h+='<p>'+R.plural(O.esperando(),'mudança espera','mudanças esperam')+' a sua conferência.</p><div class="btnrow lig-br"><button class="btn sm pri" data-lig="ensaia">Ver a lista</button></div>';
  var n=O.ligada()?O.naoForam():[]; if(n.length)h+='<p>Não foram para o Controle Único:</p>'+lista(n);
  return h}
function config(so){ var m=document.getElementById('main'), s=document.getElementById('lig-cfg'); if(!m||R.UI.route!=='app-config'||!(ligado()||ls(JA)||R.modo()==='meus'))return;
  if(!s){ if(so&&!document.getElementById('cx-cfg'))return; s=document.createElement('section'); s.id='lig-cfg'; var c=document.getElementById('cx-cfg'); m.insertBefore(s,c||null)}
  var h='<h2>Controle Único</h2>'+corpo(); if(s._h!==h){s._h=h;s.innerHTML=h}}
function liga(){ poe(K_LIG,'1'); comeca(); if(!chave()&&!ls(JA)){estado('entrar')}}
function desliga(){ poe(K_LIG,null); para(); EST=''; desenha(); R.toast('O Easy Psico parou de acompanhar. Seus dados continuam aqui.')}
function para(){ fecha(); if(renova){clearTimeout(renova.t);renova.f.remove();renova=null} if(solta){solta();solta=null}}
/* uma aba só acompanha */
function comeca(){ if(!ligado()||solta||espera)return; estado('outra'); espera=true;
  var vai=function(){espera=false; if(!ligado())return; EST=''; estado('abrindo'); abre()};
  if(!navigator.locks){solta=function(){};vai();return}
  navigator.locks.request('easy-psico-acompanha',function(){ return new Promise(function(ok){solta=ok; vai(); if(!ligado()){solta=null;ok()}})}).catch(function(){espera=false})}
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('[data-lig]'); if(!b)return; var a=b.dataset.lig;
  if(a==='ensaia'){ if(W&&W.EasyPsicoEscreve&&!ocupado){ENS=O.ensaia(W);config()} }
  else if(a==='ens-nao'){ENS=null;config()}
  else if(a==='nmanda'){O.liga(false);ENS=null;config();desenha();R.toast('O que você mudar aqui não vai mais para o Controle Único.')}
  else if(a==='manda'){O.liga(true);ENS=null;volta(Date.now(),true);config();desenha()}
  else if(a==='liga')liga(); else if(a==='desliga')desliga();
  else if(EST==='entrar')entrar();
  else if(EST==='erro'){poe(NAO,null); estado('abrindo'); confEm=0; if(W&&W.cadernoClinica&&W.EasyPsicoLe){visto=null; if(W.Nuvem.conectado())W.cadernoClinica.conectar()} else {fecha(); abre()}}
  else if(EST==='ok'&&W){confEm=Date.now(); W.Nuvem.aoMostrar(); R.toast('Conferindo o Controle Único.')} });
addEventListener('online',function(){if(EST==='erro')confEm=0});
addEventListener('storage',function(e){ if(e.key===T&&ligado()&&solta){var c=chave(); if(c)recebe(c.t,c.e)}
  if(e.key===K_LIG){ if(ligado())comeca(); else {para(); EST=''; desenha()} } });

function pronto(){ R=window.Rastro; if(!R||!PODE)return;
  var d=C.depoisDesenho; C.depoisDesenho=function(f){d(f); config()}; setInterval(passo,1500); comeca(); config(); desenha()}
if(document.readyState==='complete')pronto(); else addEventListener('load',pronto);
window.RastroLigacao={estado:function(){return EST},janela:function(){return W}};
})();
