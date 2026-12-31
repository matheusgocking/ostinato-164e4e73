/* Guardar, juntar, desfazer e voltar (24/12/2026).
   Carregado antes do app.js. O app chama window.RastroCopia para ler e gravar; a tela (aviso, janelas, foco) só entra
   em liga(), quando tudo já carregou.
   Onde cada coisa fica, tudo só neste navegador:
   - localStorage: os dados (a chave do modo aberto), "<chave>-rev" (qual aba gravou por último) e BASE (o que veio na
     última importação do Controle Único, resumido, para saber depois o que foi mudado aqui);
   - IndexedDB "easy-psico-copias" (a gaveta maior do navegador): os estados de antes de juntar, de restaurar e os
     textos estragados, mais uma cópia por dia dos dados próprios;
   - IndexedDB "easy-psico-rede": a última gravação, para quando o navegador fecha de repente (ver "a rede"). */
(function(){
"use strict";
var K_MEUS='ostinato-meus-dados-v1', K_EX='rastro-demo-v6', K_PRONT='rastro-demo-v6-pront', K_BASE='ostinato-base-importada-v1', K_MODO='ostinato-modo', K_FEITA='ostinato-copia-em';
var LISTAS=['pac','sess','comp','desp'];
var PROX={pac:'nextP',sess:'nextS',comp:'nextC',desp:'nextD'};
var R=null, C={};

/* ---------- ler e escrever na memória do navegador, sem nunca derrubar a tela ---------- */
function ls(k){try{return localStorage.getItem(k)}catch(e){return null}}
function poe(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
function tira(k){try{localStorage.removeItem(k)}catch(e){}}
/* devolve {ok:dados}, {mau:texto estragado} ou {} (nada guardado) */
function le(k){var t=ls(k); if(!t)return {}; try{var d=JSON.parse(t); if(d&&Array.isArray(d.pac)&&Array.isArray(d.sess))return {ok:d}}catch(e){} return {mau:t}}

/* ---------- fotografia dos dados e diferença entre duas ----------
   Serve ao Desfazer (devolver só o que a ação mudou) e às duas abas (levar só o que esta aba mudou). */
function val(v){return v!==null&&typeof v==='object'?'\u0002'+JSON.stringify(v):v}
function desval(v){return typeof v==='string'&&v.charAt(0)==='\u0002'?JSON.parse(v.slice(1)):v}
function fora(k){return k.charAt(0)==='_'}
function fobj(o){var r={}; for(var k in o)if(!fora(k)&&o[k]!==undefined)r[k]=val(o[k]); return r}
function ehLista(v){return Array.isArray(v)&&v.every(function(x){return x&&typeof x==='object'&&x.id!=null})}
function foto(S){var f={t:{},l:{}}; for(var k in S){ if(k==='week'||k==='intocado'||/^next[A-Z]/.test(k)||S[k]===undefined)continue;
    if(LISTAS.indexOf(k)>=0||(Array.isArray(S[k])&&S[k].length&&ehLista(S[k]))){var m=new Map(); S[k].forEach(function(o){m.set(o.id,fobj(o))}); f.l[k]=m}
    else f.t[k]=val(S[k])} return f}
function difObj(a,b,poeD){var k; for(k in a)if(a[k]!==b[k])poeD(k,a[k],b[k]); for(k in b)if(!(k in a))poeD(k,undefined,b[k])}
function dif(a,b){var d={t:[],l:{},n:0};
  difObj(a.t,b.t,function(k,x,y){ if((k in a.l)||(k in b.l))return; d.t.push([k,x,y]);d.n++});
  var ks={}; Object.keys(a.l).concat(Object.keys(b.l)).forEach(function(k){ks[k]=1});
  Object.keys(ks).forEach(function(k){var x=a.l[k]||new Map(), y=b.l[k]||new Map(), o={mud:[],mais:[],menos:[]}, i=0;
    x.forEach(function(v,id){var w=y.get(id); if(!w)o.menos.push([id,v,i]); else difObj(v,w,function(c,p,q){o.mud.push([id,c,p,q])}); i++});
    y.forEach(function(w,id){if(!x.has(id))o.mais.push([id,w])});
    if(o.mud.length||o.mais.length||o.menos.length){d.l[k]=o;d.n+=o.mud.length+o.mais.length+o.menos.length}});
  return d}
function monta(f){var o={}; for(var k in f)o[k]=desval(f[k]); return o}
function porId(l){var m=new Map(); (l||[]).forEach(function(o){m.set(o.id,o)}); return m}
function igualF(o,f){var a=fobj(o),k; for(k in a)if(a[k]!==f[k])return false; for(k in f)if(!(k in a))return false; return true}
/* volta a ação: só mexe no que ainda está como a ação deixou; o que foi escrito depois fica. Devolve quantos ficaram. */
function volta(S,d){var ficou=0;
  d.t.forEach(function(x){ if(val(S[x[0]])!==x[2]){ficou++;return} if(x[1]===undefined)delete S[x[0]]; else S[x[0]]=desval(x[1])});
  Object.keys(d.l).forEach(function(k){var o=d.l[k]; if(!S[k])S[k]=[]; var m=porId(S[k]);
    o.mud.forEach(function(x){var e=m.get(x[0]); if(!e)return; if(val(e[x[1]])!==x[3]){ficou++;return} if(x[2]===undefined)delete e[x[1]]; else e[x[1]]=desval(x[2])});
    var sai={}; o.mais.forEach(function(x){var e=m.get(x[0]); if(e&&igualF(e,x[1]))sai[x[0]]=1; else if(e)ficou++});
    S[k]=S[k].filter(function(e){return !sai[e.id]});
    o.menos.forEach(function(x){if(!m.has(x[0]))S[k].splice(Math.min(x[2],S[k].length),0,monta(x[1]))}) });
  return ficou}
/* leva para N (o que a outra aba gravou) o que mudou só aqui */
/* os dois lados escreveram no mesmo lugar no mesmo instante (31/12/2026): vale o daqui, e o texto do outro não some.
   Nota e caderno: versões guardadas. Registro: a correção por terminar ou, se já houver uma, as versões da nota. */
var VERS={cad:['cadHist'],obs:['obsHist'],t:['vs']}, ESCRITO=['nota','comp','obs','rasc','rascs','rascFix','cad','secs','t','d','lousa'];
function hoje(){var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function semTag(h){return String(h||'').replace(/<\/(p|div|li)>|<br[^>]*>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').trim()}
function empilha(o,c,t){if(!String(t||'').trim())return; var h=(Array.isArray(o[c])?o[c]:[]).slice(); if(h.some(function(x){return x.t===t}))return; h.push({em:hoje(),t:t}); o[c]=h}
function objPuro(v){return !!v&&typeof v==='object'&&!Array.isArray(v)}
function encontro(e,c,era,meu,dele){ /* devolve o valor que fica */
  if(VERS[c]&&typeof dele==='string'){ if(dele!==era)empilha(e,VERS[c][0],dele); return meu}
  if(c==='rasc'&&dele&&dele.h&&(!meu||dele.h!==meu.h)){ if(!e.rascFix)e.rascFix={h:dele.h,em:dele.em,mot:''}; else empilha(e,'obsHist','Registro escrito em outra aba:\n'+semTag(dele.h)); return meu}
  if(c==='rascFix'&&dele&&dele.h&&(!meu||dele.h!==meu.h)){empilha(e,'obsHist','Correção escrita em outra aba:\n'+semTag(dele.h)); return meu}
  if(Array.isArray(meu)&&Array.isArray(dele)&&(era===undefined||Array.isArray(era))){ var b=(era||[]).map(function(x){return JSON.stringify(x)}), m=meu.map(function(x){return JSON.stringify(x)}); return meu.concat(dele.filter(function(x){x=JSON.stringify(x); return b.indexOf(x)<0&&m.indexOf(x)<0}))}
  if((c==='secs'||c==='dem'||c==='enc'||c==='rascs'||c==='pgv')&&objPuro(meu)&&objPuro(dele)){ var o=Object.assign({},dele), z=objPuro(era)?era:{}, k={}; Object.keys(meu).concat(Object.keys(z)).forEach(function(x){k[x]=1});
    Object.keys(k).forEach(function(x){var a=JSON.stringify(z[x]), q=JSON.stringify(meu[x]), w=JSON.stringify(dele[x]); if(q===a)return; if(w===a||w===q||meu[x]===undefined||dele[x]===undefined){ if(meu[x]===undefined){if(w===a)delete o[x]} else o[x]=meu[x]; return} o[x]=encontro(o,x,z[x],meu[x],dele[x])}); return o}
  return meu }
/* mexido com texto: um item assim não some porque o outro lado o tirou */
function comTexto(l){return l.some(function(x){return ESCRITO.indexOf(x[1])>=0&&!vazio(desval(x[3]))})}
function leva(N,d,F){
  d.t.forEach(function(x){if(x[2]===undefined)delete N[x[0]]; else N[x[0]]=desval(x[2])});
  var novoP={};
  Object.keys(d.l).sort(function(a,b){return a==='pac'?-1:b==='pac'?1:0}).forEach(function(k){var o=d.l[k]; if(!N[k])N[k]=[]; var m=porId(N[k]);
    var some={}; o.mud.forEach(function(x){var e=m.get(x[0]); if(!e){(some[x[0]]=some[x[0]]||[]).push(x);return} var q=val(e[x[1]]);
      if(q!==x[2]&&q!==x[3]&&q!==undefined&&x[3]!==undefined){e[x[1]]=encontro(e,x[1],desval(x[2]),desval(x[3]),desval(q));return}
      if(x[3]===undefined)delete e[x[1]]; else e[x[1]]=desval(x[3])});
    /* a outra aba tirou o item enquanto se escrevia nele aqui: ele volta, com o texto */
    Object.keys(some).forEach(function(i){var id=some[i][0][0], v=F&&F.l[k]&&F.l[k].get(id); if(v&&comTexto(some[i])){var n=monta(v); N[k].push(n); m.set(id,n)}});
    var sai={}; o.menos.forEach(function(x){var e=m.get(x[0]); if(e&&ESCRITO.some(function(c){var a=val(e[c]); return a!==x[1][c]&&!vazio(e[c])}))return; sai[x[0]]=1}); if(o.menos.length)N[k]=N[k].filter(function(e){return !sai[e.id]});
    o.mais.forEach(function(x){var e=m.get(x[0]), n=monta(x[1]); if(e&&igualF(e,x[1]))return;
      if((k==='sess'||k==='pag')&&novoP[n.pid])n.pid=novoP[n.pid];
      if(k==='sess'&&n.auto&&N.sess.some(function(s){return s.pid===n.pid&&s.date===n.date&&s.hora===n.hora}))return;
      if(e){var id=proxId(N,k); if(k==='pac')novoP[n.id]=id; n.id=id}
      N[k].push(n); m.set(n.id,n); if(PROX[k])N[PROX[k]]=Math.max(N[PROX[k]]||1,n.id+1)}) })}
function proxId(S,k){var n=(S[k]||[]).reduce(function(m,x){return Math.max(m,Number(x.id)||0)},0)+1; if(PROX[k]){n=Math.max(n,S[PROX[k]]||1);S[PROX[k]]=n+1} return n}
/* S passa a ser igual a N sem trocar os objetos que a tela já segura */
function deita(S,N){Object.keys(S).forEach(function(k){if(!(k in N))delete S[k]});
  Object.keys(N).forEach(function(k){ if(LISTAS.indexOf(k)<0||!S[k]){S[k]=N[k];return} var m=porId(S[k]);
    S[k]=N[k].map(function(n){var e=m.get(n.id); if(!e)return n; Object.keys(e).forEach(function(c){if(!(c in n)&&!fora(c))delete e[c]}); return Object.assign(e,n)}) })}

/* ---------- gravar ---------- */
var FOTO=null, REV=null, CHAVE=null, FALHA=false, PRESO=false;
C.le=le; C.ls=ls;
C.vigia=function(chave,S){CHAVE=chave;REV=ls(chave+'-rev');FOTO=foto(S);INI={rev:REV,foto:FOTO,pront:ls(K_PRONT)}; if(REV)MINHAS=[{rev:REV,foto:FOTO}]};
C.falhou=function(){return FALHA};
C.grava=function(chave,S){
  if(PRESO){calaToast();return false}
  if(chave===CHAVE&&FOTO&&ls(chave+'-rev')!==REV)outraAba(S);
  delete S.intocado;
  var ok=poe(chave,JSON.stringify(S)); 
  if(ok){REV=novaRev(chave,''); CHAVE=chave; FOTO=foto(S); poeFila(chave,REV,FOTO); poe(chave+'-rev',REV); rede()}
  resultado(ok); return ok};
C.gravaPront=function(v){if(PRESO)return false; var ok=poe(K_PRONT,JSON.stringify(v)); if(ok&&CHAVE&&ls(CHAVE+'-rev')===REV){REV=novaRev(CHAVE,'');poeFila(CHAVE,REV,FOTO);poe(CHAVE+'-rev',REV);rede()} resultado(ok); return ok};

/* ---------- a rede (31/12/2026) ----------
   O Chrome deixa o que está no localStorage esperando na memória antes de passar para o disco. Se o navegador trava ou a
   luz cai nesse meio tempo, os últimos segundos voltam atrás (medido: some 8 s depois de salvar, não some 60 s depois). Por isso cada gravação vai também, na hora, para a gaveta
   "easy-psico-rede", que o navegador passa logo para o disco. Ao abrir, se a rede tem gravação mais nova que o
   localStorage, é porque isso aconteceu: o que falta entra, junto com o que já se tiver escrito desde que a tela abriu. */
var INI=null, RD=null, REDE={pronta:false,pede:false,voa:false,p:null};
function horaRev(r){return Number(String(r||'').replace(/^\D/,'').split('-')[0])||0}
/* sempre maior que a anterior, mesmo que o relógio do computador ande para trás */
function novaRev(chave,p){return p+Math.max(Date.now(),horaRev(ls(chave+'-rev'))+1)+'-'+Math.random().toString(36).slice(2,7)}
function redeDb(){ if(RD)return RD; RD=new Promise(function(ok,no){ if(!window.indexedDB){no(new Error('sem gaveta'));return} var q=indexedDB.open('easy-psico-rede',1); q.onupgradeneeded=function(){q.result.createObjectStore('r',{keyPath:'k'})}; q.onsuccess=function(){q.result.onversionchange=function(){q.result.close();RD=null}; ok(q.result)}; q.onerror=function(){no(q.error)}; q.onblocked=function(){no(new Error('ocupada'))}}); RD.catch(function(){RD=null}); return RD}
function rede(){ REDE.pede=true; if(!REDE.pronta||REDE.voa||PRESO)return; REDE.voa=true; REDE.pede=false; var k=CHAVE, fim=function(){REDE.voa=false; if(REDE.pede)rede()};
  redeDb().then(function(d){return new Promise(function(ok,no){ var o={k:k,rev:ls(k+'-rev'),em:Date.now(),texto:ls(k),pront:ls(K_PRONT),base:k===K_MEUS?ls(K_BASE):null}; if(!o.texto||!o.rev){ok();return}
    var t; try{t=d.transaction('r','readwrite',{durability:'strict'})}catch(e){no(e);return} var s=t.objectStore('r'), g=s.get(k); g.onsuccess=function(){if(!g.result||horaRev(g.result.rev)<=horaRev(o.rev))s.put(o)}; t.oncomplete=ok; t.onerror=t.onabort=function(){no(t.error)} })}).then(fim,function(){REDE.voa=false}) }
/* uma vez, ao abrir. Sem resposta em 4 segundos, o app segue sem a rede */
function redeAbre(){ if(REDE.p)return REDE.p; if(PRESO||!CHAVE||!INI)return REDE.p=Promise.resolve();
  var le1=redeDb().then(function(d){return new Promise(function(ok,no){var t=d.transaction('r','readonly'), g=t.objectStore('r').get(CHAVE); t.oncomplete=function(){ok(g.result)}; t.onerror=t.onabort=function(){no(t.error)}})});
  return REDE.p=Promise.race([le1,new Promise(function(ok,no){setTimeout(function(){no(new Error('demorou'))},4000)})]).then(function(x){ var volta0=null;
    if(!PRESO&&x&&INI.rev&&horaRev(x.rev)>horaRev(INI.rev)&&ls(CHAVE+'-rev')===REV)volta0=recupera(x);
    INI.foto=null; REDE.pronta=true; rede(); return volta0}).catch(function(){}) }
function recupera(x){ var o; try{o=JSON.parse(x.texto)}catch(e){return null} if(!o||!Array.isArray(o.pac)||!Array.isArray(o.sess))return null;
  var S=R.dados(), eu=foto(S), d=dif(INI.foto,eu); if(d.n)leva(o,d,eu); deita(S,o);
  if(x.base)poe(K_BASE,x.base); if(x.pront&&ls(K_PRONT)===INI.pront){poe(K_PRONT,x.pront);R.relePront()}
  if(!C.grava(CHAVE,S))return null; C.zera(); PEND=true; redesenha(); try{dispatchEvent(new StorageEvent('storage',{key:CHAVE+'-rev',newValue:REV}))}catch(e){}
  return quandoT(x.em) }
/* o exemplo recém restaurado continua "intocado": pode recomeçar na semana seguinte */
C.intocado=function(chave,S){if(FALHA)return; S.intocado=1; poe(chave,JSON.stringify(S))};
function resultado(ok){ FALHA=!ok; if(!ok)calaToast(); faixa()}
/* outra aba gravou: esta fica com o que a outra gravou, mais o que só foi mudado aqui */
/* a fila das últimas gravações: se a minha não está nela, a outra aba gravou no mesmo instante, sem ver a minha.
   Aí o que eu mudei conta desde a última gravação que as duas conheciam, e a tela que juntou grava de novo. */
var MINHAS=[], JUNTOU=false;
function fila(k){var l; try{l=JSON.parse(ls(k+'-fila'))}catch(e){} return Array.isArray(l)?l:[]}
function poeFila(k,rev,f){var l=fila(k); l.push(rev); poe(k+'-fila',JSON.stringify(l.slice(-40))); MINHAS.push({rev:rev,foto:f}); if(MINHAS.length>6)MINHAS.shift()}
function comum(){ var l=fila(CHAVE), at=ls(CHAVE+'-rev'); if(l[l.length-1]!==at||l.indexOf(REV)>=0||!MINHAS.length||MINHAS[MINHAS.length-1].rev!==REV)return null;
  for(var i=MINHAS.length-2;i>=0;i--)if(l.indexOf(MINHAS[i].rev)>=0)return MINHAS[i].foto; return null}
function outraAba(S){var o=le(CHAVE).ok; if(!o)return false; var cm=comum(), eu=foto(S), d=dif(cm||FOTO,eu); JUNTOU=!!cm&&d.n>0; var f=foto(o); if(d.n)leva(o,d,eu); deita(S,o); FOTO=f; REV=ls(CHAVE+'-rev'); MINHAS.push({rev:REV,foto:FOTO}); if(MINHAS.length>6)MINHAS.shift(); return true}
/* não deu para salvar: a mensagem de "salvo" do mesmo toque some, e o aviso fixo fala por ela */
function calaToast(){ if(typeof document==='undefined')return; setTimeout(function(){var t=document.getElementById('toast'); if(t)t.hidden=true; naoSalvo()},0)}
function naoSalvo(){ if(!FALHA)return; Array.prototype.forEach.call(document.querySelectorAll('.cd-rasc:not([hidden]),#ss-rasc,.cdn-salvo:not([hidden])'),function(e){e.textContent='Ainda não foi salvo.'})}

/* ---------- desfazer: até 60 passos, cada um só com o que a ação mudou ---------- */
var PASSOS=[], ANTES=null;
C.marca=function(S){fecha(S); ANTES=foto(S); setTimeout(function(){fecha(S)},0)};
function fecha(S){if(!ANTES)return; var d=dif(ANTES,foto(S)); ANTES=null; C.vazio=!d.n; if(d.n){PASSOS.push(d); if(PASSOS.length>60)PASSOS.shift()}}
C.fecha=fecha;
C.zera=function(){PASSOS.length=0;ANTES=null};
/* false: nada para desfazer; senão, quantas coisas ficaram porque mudaram depois */
C.desfaz=function(S){fecha(S); var d=PASSOS.pop(); return d?{ficou:volta(S,d),n:d.n}:false};

/* ---------- juntar o arquivo do Controle Único ----------
   Os ids do arquivo são contados de novo a cada exportação: nunca servem para reconhecer ninguém. Paciente se reconhece
   pelo código (cod) ou por nome e nascimento; sessão, por paciente, data e hora; compromisso, por título, data e início.
   O id daqui nunca muda, então nada que aponta para ele se perde.
   Para cada informação comparam-se três valores: o daqui, o que veio da última vez (base) e o do arquivo novo.
   Mudou só no arquivo: entra. Mudou aqui: fica o daqui. Sem base: só preenche o que está em branco aqui. */
var PH=/^Registro no prontuário em Word, de antes do Controle Único\.?$/;
var DUV='?'; /* na base: não se sabe o que veio antes */
function limpo(v){ if(v===undefined||v===null||v===''||v===false)return ''; if(typeof v!=='object')return v;
  if(Array.isArray(v)){var l=v.map(limpo).filter(function(x){return x!==''}); return l.length?l:''}
  var o={},n=0; Object.keys(v).sort().forEach(function(k){if(fora(k))return; var x=limpo(v[k]); if(x!==''){o[k]=x;n++}}); return n?o:''}
function digest(t){var a=5381,b=52711,i; for(i=0;i<t.length;i++){var c=t.charCodeAt(i); a=(a*33)^c; b=(b*31)^c; a|=0;b|=0} return (a>>>0).toString(36)+(b>>>0).toString(36)+t.length.toString(36)}
/* valor curto fica como é; texto comprido vira uma marca pequena, só para comparar */
function marcaV(v){v=limpo(v); if(typeof v==='object')v='\u0001'+digest(JSON.stringify(v)); else if(typeof v==='string'&&v.length>24)v='\u0001'+digest(v); else if(v===DUV)v='\u0001?'; return v}
function vazio(v){return limpo(v)===''}
function semAc(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim()}
var CAMPOS={
  pac:['cod','nome','tipo','valor','dow','hora','freq','mod','ativo','resp','genero','nasc','meet','tags','secs','cpf','tel','email'],
  sess:['date','hora','valor','status','cobrar','cortesia','pago','forma','recibo','nota','word','aprov','versoes','comp','ativ','meet'],
  comp:['tit','date','ini','fim','rep','onde','nota','ex'], desp:['date','desc','cat','valor']};
var GRUPOS={pac:[['dow','hora','freq']],sess:[['date','hora'],['status','cobrar','cortesia'],['pago','forma','recibo'],['nota','word','aprov','versoes']],comp:[['date','ini','fim','rep','ex']],desp:[]};
function gruposDe(k){var g=GRUPOS[k].slice(), ja={}; g.forEach(function(x){x.forEach(function(c){ja[c]=1})}); CAMPOS[k].forEach(function(c){if(!ja[c])g.push([c])}); return g}
function indef(s){return s.status==='agendada'||s.status==='confirmada'}
function temRasc(s){return !vazio(s.rasc)||!vazio(s.rascs)||!vazio(s.rascFix)}
/* tem coisa dele nesta sessão: anotação, link, gravação, ditado, objetivo marcado ou chamada feita */
function escrito(s){return temRasc(s)||['obs','obsHist','meet','sala','gr','dit','objs','cham'].some(function(c){return !vazio(s[c])})||(!vazio(s.nota)&&!PH.test(s.nota))||!vazio(s.comp)}
function dataN(d){var a=String(d).split('-').map(Number); return Math.round(Date.UTC(a[0],a[1]-1,a[2])/864e5)}
function semana(d){return Math.floor((dataN(d)+3)/7)} /* segunda a domingo */
/* a linha da base: [id daqui, valores na ordem de CAMPOS] */
function linha(k,lid,o,pid){var l=[lid]; if(k==='sess')l.push(pid); CAMPOS[k].forEach(function(c){l.push(marcaV(o[c]))}); while(l.length>1&&l[l.length-1]==='')l.pop(); return l}
function dalinha(k,l){var o={_l:l[0]}, j=1; if(k==='sess')o._p=l[j++]; CAMPOS[k].forEach(function(c){o[c]=l[j]===undefined?'':l[j]; j++}); return o}
function baseNova(em){return {v:1,em:em,campos:CAMPOS,pac:[],sess:[],comp:[],desp:[]}}
function abreBase(B,em){ if(!B||B.v!==1||String(B.em)!==String(em)||JSON.stringify(B.campos)!==JSON.stringify(CAMPOS))return null;
  var o={}; LISTAS.forEach(function(k){o[k]=(B[k]||[]).map(function(l){return dalinha(k,l)})}); return o}
/* base de uma primeira importação, ou do mesmo arquivo que já tinha entrado (aí os ids são os mesmos) */
function baseDe(F,L){var b=baseNova(F.em); LISTAS.forEach(function(k){var m=L?porId(L[k]):null; (F[k]||[]).forEach(function(f){var o=f, e=m&&m.get(f.id);
    if(m){ if(!e||(k==='sess'&&e.pid!==f.pid))return; o=Object.assign({},f); CAMPOS[k].forEach(function(c){if(vazio(e[c])&&!vazio(f[c]))o[c]=undefined}) }
    b[k].push(linha(k,f.id,o,f.pid)) })}); return b}

function casaPac(L,F,B){ /* devolve um Map: paciente do arquivo -> daqui (ou null, sobra repetida que se ignora) */
  var r=new Map(), usado={}, nome=function(p){return semAc(p.nome)}, bp={}; (B||[]).forEach(function(b){bp[b._l]=b});
  var temS={}; F.sess.forEach(function(s){temS[s.pid]=1}); var temL={}; L.sess.forEach(function(s){temL[s.pid]=1});
  var liga=function(f,l){r.set(f,l); usado[l.id]=1};
  var hs=function(D,id){return D.sess.filter(function(s){return s.pid===id}).map(function(s){return s.date+s.hora})}, junto=function(f,l){var a=hs(L,l.id); return hs(F,f.id).some(function(x){return a.indexOf(x)>=0})};
  var mesmo=function(f,l,so){var b=bp[l.id]; if(l.nasc&&f.nasc)return l.nasc===f.nasc; return nome(l)===nome(f)||!!(b&&b.nome===marcaV(f.nome))||!!(so&&nome(l).split(' ')[0]===nome(f).split(' ')[0])};
  /* 0. a ficha de lá já conhecida (js/volta.js) */
  F.pac.forEach(function(f){var l=f.cu&&L.pac.filter(function(p){return p.cu===f.cu&&!usado[p.id]})[0]; if(l)liga(f,l)});
  /* 1. código: quem saiu e voltou aparece duas vezes com o mesmo; o que tem sessão casa com o que tem sessão */
  var cods={}; F.pac.forEach(function(f){if(!vazio(f.cod))(cods[f.cod]=cods[f.cod]||[]).push(f)});
  F.pac=F.pac.slice(); Object.keys(cods).forEach(function(c){cods[c]=cods[c].filter(function(f){return !r.has(f)}); var peso=function(tem){return function(a,b){return (tem[b.id]?2:0)+(b.ativo?1:0)-(tem[a.id]?2:0)-(a.ativo?1:0)}};
    var lf=cods[c].sort(peso(temS)), ll=L.pac.filter(function(p){return String(p.cod||'')===c}).sort(peso(temL)); if(!ll.length)return;
    lf.forEach(function(f){var c2=ll.filter(function(l){return !usado[l.id]&&mesmo(f,l,lf.length===1&&ll.length===1)}), l=c2.filter(function(l){return junto(f,l)})[0]||c2[0]; if(l)liga(f,l); else if(!temS[f.id]&&ll.some(function(l){return mesmo(f,l)}))r.set(f,null)}) });
  /* 2. sem código em um dos lados: nome e nascimento iguais, sem outro igual por perto */
  var chaveN=function(f){return nome(f)+'|'+(f.nasc||'')};
  F.pac.forEach(function(f){ if(r.has(f))return;
    var cand=L.pac.filter(function(p){return !usado[p.id]&&!(p.cod&&f.cod)&&(nome(p)===nome(f)||(bp[p.id]&&typeof bp[p.id].nome==='string'&&semAc(bp[p.id].nome)===nome(f)))});
    var mesmos=F.pac.filter(function(g){return nome(g)===nome(f)});
    var certos=cand.filter(function(p){return p.nasc&&f.nasc&&p.nasc===f.nasc});
    if(certos.length===1&&mesmos.filter(function(g){return chaveN(g)===chaveN(f)}).length===1){liga(f,certos[0]);return}
    /* sem nascimento dos dois lados para conferir, só junta nome completo e único, e com sessão em comum quando os dois têm sessão: duplicar se conserta, misturar não */
    if(cand.length===1&&mesmos.length===1&&!(cand[0].nasc&&f.nasc)&&nome(f).indexOf(' ')>0&&(!temS[f.id]||!temL[cand[0].id]||junto(f,cand[0]))){liga(f,cand[0]);return}
    var v=cand.filter(function(p){return !(p.nasc&&f.nasc)&&junto(f,p)}); if(v.length===1&&mesmos.filter(function(g){return junto(g,v[0])}).length===1)liga(f,v[0]) });
  return r}

/* quanto está recebido aqui, por paciente: sessões pagas mais crédito. p.pgCu é quanto disso o Controle Único já sabe;
   o que a ida traz soma nos dois, então a diferença é só o que foi recebido (ou desfeito) aqui. */
function r2(v){return Math.round(v*100)/100}
function dinheiro(S){var t={}; S.pac.forEach(function(p){if(p.cred)t[p.id]=p.cred}); S.sess.forEach(function(s){if(s.pago)t[s.pid]=(t[s.pid]||0)+(Number(s.valor)||0)}); return t}
C.dinheiro=dinheiro;
function junta(L,Bcru,F,hoje){
  var B=abreBase(Bcru,L.meus&&L.meus.em), res={pac:0,sess:0,comp:0,mudou:0,ficou:0,saiu:0,espera:0,dif:[]}, so={so:[],par:{sess:[],pac:[],comp:[]},apag:[],sess:[],comp:[]}, nb=baseNova(F.em);
  L=JSON.parse(JSON.stringify(L)); LISTAS.forEach(function(k){if(!L[k])L[k]=[]}); var din0=dinheiro(L), junto={}; /* recebido dos dois lados sem um saber do outro: já é sabido lá */
  if(!L.cfg)L.cfg={ini:7,fim:20,dias:[1,2,3,4,5,6],disp:{}}; if(horarios(L.cfg,F.hr))res.hr=1;
  F={em:F.em,pac:F.pac||[],sess:F.sess||[],comp:F.comp||[],desp:F.desp||[],tags:F.tags};
  LISTAS.forEach(function(k){L[PROX[k]]=Math.max(L[PROX[k]]||1,L[k].reduce(function(m,x){return Math.max(m,x.id)},0)+1)});
  var bm={}; LISTAS.forEach(function(k){bm[k]={}; (B?B[k]:[]).forEach(function(b){bm[k][b._l]=b})});

  /* junta um registro que existe dos dois lados e guarda a linha da base nova */
  function um(k,l,f,pid){ so.par[k]&&so.par[k].push([l.id,f]); if(f.cu)l.cu=f.cu; if(k==='pac')credito(l,f); var b=bm[k][l.id]||null; if(k==='sess'&&b&&b.pago!==DUV&&!!l.pago===!!f.pago&&(b.pago===marcaV(true))!==!!l.pago)junto[l.pid]=(junto[l.pid]||0)+(l.pago?1:-1)*l.valor; var mexeu=false, antes={}, livre=k==='sess'&&l.auto===1&&l.status==='agendada'&&!l.de&&!escrito(l)&&!l.pago;
    CAMPOS[k].forEach(function(c){antes[c]=l[c]});
    var poeG=function(g){g.forEach(function(c){ if(c in f)l[c]=f[c]; else if(!vazio(l[c]))delete l[c]}); mexeu=true};
    gruposDe(k).forEach(function(g){
      var igual=g.every(function(c){return marcaV(l[c])===marcaV(f[c])}); if(igual)return;
      var tem=g.some(function(c){return c in f}); if(!tem)return;
      var duv=!b||g.some(function(c){return b[c]===DUV}), vaz=g.every(function(c){return vazio(l[c])}), fvaz=g.every(function(c){return vazio(f[c])});
      var mudA=duv||g.some(function(c){return marcaV(l[c])!==b[c]}), mudF=duv||g.some(function(c){return (c in f)&&marcaV(f[c])!==b[c]});
      if(livre){poeG(g);return}
      if(g[0]==='nota'){
        var lr=!vazio(l.nota)&&!PH.test(l.nota), fr=!vazio(f.nota)&&!PH.test(f.nota);
        if(fr&&!lr){ if(temRasc(l)){res.espera++;return} if(vazio(l.nota)&&!duv&&!vazio(b.nota)&&!mudF)return; poeG(g);return}
        if(lr&&!fr)return;
        if(!lr&&!fr){ if(vazio(l.nota)&&!vazio(f.nota)&&!temRasc(l)&&(duv||mudF))poeG(g); return}
      }
      if(g[0]==='status'&&indef(l)&&!indef(f)&&(duv||mudF)){poeG(g);return}   /* aqui ainda sem dizer se aconteceu; lá já se sabe */
      if(g[0]==='pago'&&duv&&!l.pago&&f.pago&&!l.cortesia){poeG(g);return}
      if(g[0]==='date'&&k==='sess'&&duv&&indef(l)&&!indef(f)&&!l.de&&!escrito(l)&&!l.pago){poeG(g);return}
      if(g[0]==='status'&&duv&&indef(l)&&indef(f))return;
      if(duv){ if(vaz&&!fvaz)poeG(g); else if(!fvaz||k==='pac'){res.ficou++; dife(k,l,f,g)} return}
      if(!mudF){so.so.push({k:k,l:l.id,f:f,g:g[0]});return}
      if(!mudA){poeG(g);return}
      res.ficou++; dife(k,l,f,g) });
    /* pagamento em sessão que não cobra: volta à situação daqui, para o dinheiro não sumir */
    if(k==='sess'&&l.pago&&(l.cortesia||l.status==='cancelada'||(l.status==='falta'&&!l.cobrar))&&!(f.pago&&marcaV(f.status)===marcaV(l.status))&&antes.pago&&antes.status!==l.status){['status','cobrar','cortesia'].forEach(function(c){if(antes[c]===undefined)delete l[c]; else l[c]=antes[c]})}
    if(livre)delete l.auto;
    if(mexeu&&CAMPOS[k].some(function(c){return marcaV(l[c])!==marcaV(antes[c])}))res.mudou++;
    var o=[l.id]; if(k==='sess')o.push(pid);
    CAMPOS[k].forEach(function(c){o.push(marcaV(l[c])===marcaV(f[c])||(k==='sess'&&(c==='date'||c==='hora'))?marcaV(f[c]):b?b[c]:DUV)}); while(o.length>1&&o[o.length-1]==='')o.pop();
    nb[k].push(o) }
  /* a sobra de lá aparece aqui enquanto o crédito daqui for o que veio de lá */
  function credito(l,f){var a=l.cred||0, v=l.credCu||0; if(Math.abs(a-v)>.005||a===(f.cred||0))return; if(f.cred){l.cred=l.credCu=f.cred} else {delete l.cred;delete l.credCu}}
  function dife(k,l,f,g){ if(res.dif.length>=60)return; var n={ativo:'situação',valor:'valor',nome:'nome',dow:'dia e hora',mod:'modalidade',nasc:'nascimento',resp:'responsável',tipo:'tipo',date:'data e hora',status:'situação',pago:'pagamento',nota:'registro',comp:'registro complementar',tags:'tags',tit:'título',fim:'horário',genero:'gênero'}[g[0]]; if(!n||(k!=='pac'&&k!=='sess'))return;
    var p=k==='pac'?l:porP.get(l.pid); if(!p)return; res.dif.push({p:p.nome,d:k==='sess'?l.date:'',q:n}) }
  function novo(k,f,pid){var o=JSON.parse(JSON.stringify(f)); o.id=L[PROX[k]]++; if(k==='sess')o.pid=pid; L[k].push(o); nb[k].push(linha(k,o.id,f,pid)); res[k]=(res[k]||0)+1; return o}

  /* pacientes */
  var casa=casaPac(L,F,B&&B.pac), porP=porId(L.pac), quem={}, visto={}, trocou={}; /* trocou: mudou o horário fixo lá, então é esperado que sessões dele sumam */
  F.pac.forEach(function(f){ var l=casa.has(f)?casa.get(f):undefined; if(l===null)return;
    if(!l){l=novo('pac',f); porP.set(l.id,l)} else {var bp=bm.pac[l.id]; if(bp&&['dow','hora','freq'].some(function(c){return bp[c]!==DUV&&bp[c]!==undefined&&marcaV(f[c])!==bp[c]}))trocou[l.id]=1; um('pac',l,f)} quem[f.id]=l.id; visto[l.id]=1 });

  /* sessões, paciente por paciente */
  var fS={}; F.sess.forEach(function(s){var p=quem[s.pid]; if(p)(fS[p]=fS[p]||[]).push(s)});
  var lS={}; L.sess.forEach(function(s){(lS[s.pid]=lS[s.pid]||[]).push(s)});
  var bS={}; (B?B.sess:[]).forEach(function(b){(bS[b._p]=bS[b._p]||[]).push(b)});
  var maxF=F.sess.reduce(function(m,s){return s.date>m?s.date:m},'');
  var fora_={}, tiraveis=[];
  /* veio do Controle Único, não vem mais e ninguém mexeu nele aqui: saiu de lá. Vira encerrado e perde o que ainda ia acontecer;
     o resto da ficha fica. Se faltar muita gente de uma vez, o arquivo está pela metade e ninguém sai. */
  var intacto=function(k,o,b){return !!b&&CAMPOS[k].every(function(c){return b[c]!==DUV&&marcaV(o[c])===b[c]})};
  var foram=L.pac.filter(function(p){return p.ativo&&p.cod&&!visto[p.id]&&intacto('pac',p,bm.pac[p.id])});
  if(foram.length&&foram.length<=Math.max(3,(B?B.pac.length:0)*.1))foram.forEach(function(p){ p.ativo=false; res.foi=(res.foi||0)+1; nb.pac.push(linha('pac',p.id,p));
    (lS[p.id]||[]).forEach(function(e){if(indef(e)&&!escrito(e)&&!e.pago&&!e.de&&intacto('sess',e,bm.sess[e.id]))tiraveis.push(e.id)}) });
  Object.keys(quem).map(function(x){return quem[x]}).filter(function(x,i,a){return a.indexOf(x)===i}).forEach(function(pid){
    var f=(fS[pid]||[]).slice(), l=(lS[pid]||[]).slice(), lm=porId(l), par=[], uL={}, p=porP.get(pid);
    var ch=function(o){return o.date+' '+o.hora};
    var passa=function(acha){f=f.filter(function(s){var e=acha(s); if(!e)return true; if(e!=='apagada'){uL[e.id]=1; par.push([s,e])} else fora_.n=(fora_.n||0)+1; return false})};
    var livres=function(){return l.filter(function(e){return !uL[e.id]})};
    /* a mesma data e hora da última importação; se aqui não existe mais, foi apagada aqui e não volta */
    var bk={}; (bS[pid]||[]).forEach(function(b){if(b.date!==DUV&&b.hora!==DUV)(bk[ch(b)]=bk[ch(b)]||[]).push(b)});
    passa(function(s){var c=bk[ch(s)]; if(!c||!c.length)return null; var b=c.shift(), e=lm.get(b._l); if(!e&&b._l===0&&s.status!=='cancelada')return null; if(!e){nb.sess.push(linha('sess',b._l,s,pid));return 'apagada'} return uL[e.id]?null:e});
    passa(function(s){return livres().filter(function(e){return ch(e)===ch(s)})[0]});
    passa(function(s){return livres().filter(function(e){return e.de&&ch({date:e.de.date,hora:e.de.hora})===ch(s)})[0]});
    /* sobrou uma só de cada lado no mesmo dia, ou na mesma semana sem ter acontecido aqui: é a mesma, em outro horário */
    var unica=function(chv,serve){ passa(function(s){ var k=chv(s.date), a=livres().filter(function(e){return chv(e.date)===k&&serve(e)}), bb=f.filter(function(x){return chv(x.date)===k}); return a.length===1&&bb.length===1?a[0]:null }) };
    unica(String,function(){return true}); unica(semana,function(e){return indef(e)&&(!B||!!bm.sess[e.id])});
    par.forEach(function(x){um('sess',x[1],x[0],pid)});
    f.forEach(function(s){var o=novo('sess',s,pid); if(!p.ativo&&s.date>=hoje&&indef(o)&&F.pac.some(function(g){return quem[g.id]===pid&&g.ativo})){o.enc=o.status;o.status='cancelada'}}); /* encerrado aqui: a sessão entra sem voltar para a agenda */
    livres().forEach(function(e){if(!bm.sess[e.id])so.sess.push(e.id)});
    /* veio antes, não vem mais, ninguém tocou nela aqui e ainda não tinha acontecido */
    livres().forEach(function(e){var b=bm.sess[e.id]; if(b&&indef(e)&&!escrito(e)&&!e.pago&&!e.de&&e.date<=maxF&&CAMPOS.sess.every(function(c){return b[c]!==DUV&&marcaV(e[c])===b[c]}))tiraveis.push(e.id)}) });
  /* arquivo pela metade: se some muita coisa de uma vez, não tira nada */
  var dono={}; L.sess.forEach(function(s){dono[s.id]=s.pid}); var semMotivo=tiraveis.filter(function(i){return !trocou[dono[i]]}).length;
  if(semMotivo>Math.max(5,(B?B.sess.length:0)*.1))tiraveis=tiraveis.filter(function(i){return trocou[dono[i]]});
  if(tiraveis.length){var tm={}; tiraveis.forEach(function(i){tm[i]=1}); L.sess=L.sess.filter(function(s){return !tm[s.id]}); res.saiu=tiraveis.length}

  /* compromissos: só vêm de 4 semanas atrás a 13 à frente, então faltar no arquivo só conta dentro dessa janela */
  [['comp',function(o){return semAc(o.tit)+'|'+o.date+'|'+o.ini},'tit'],['desp',function(o){return semAc(o.desc)+'|'+o.date+'|'+o.valor},'desc']].forEach(function(q){
    var k=q[0], ch=q[1], tt=q[2], f=F[k].slice(), l=L[k].slice(), lm=porId(l), uL={}, par=[], bk={}, longo=function(b){return typeof b[tt]==='string'&&b[tt].charAt(0)==='\u0001'};
    var chB=function(o){return marcaV(o[tt])+'|'+o.date+'|'+(k==='comp'?o.ini:o.valor)};
    (B?B[k]:[]).forEach(function(b){bk[b[tt]+'|'+b.date+'|'+(k==='comp'?b.ini:b.valor)]=b});
    f=f.filter(function(s){var b=bk[chB(s)]; if(!b)return true; var e=lm.get(b._l); if(!e){nb[k].push(linha(k,b._l,s));if(k==='comp')so.apag.push(s);return false} if(uL[e.id])return true; uL[e.id]=1; par.push([s,e]); return false});
    f=f.filter(function(s){var e=l.filter(function(x){return !uL[x.id]&&ch(x)===ch(s)})[0]; if(!e)return true; uL[e.id]=1; par.push([s,e]); return false});
    if(k==='comp')f=f.filter(function(s,i,a){var mesma=function(x){return semAc(x.tit)===semAc(s.tit)&&semana(x.date)===semana(s.date)}, c=l.filter(function(x){return !uL[x.id]&&x.rep==='nao'&&mesma(x)}); if(c.length!==1||a.filter(mesma).length!==1)return true; uL[c[0].id]=1; par.push([s,c[0]]); return false});
    /* o que se repete aqui já cobre a ocorrência avulsa do arquivo */
    if(k==='comp')f=f.filter(function(s){return !l.some(function(c){if(c.rep==='nao'||semAc(c.tit)!==semAc(s.tit)||s.date<c.date||c.ini!==s.ini)return false; return c.rep==='semana'?(dataN(s.date)-dataN(c.date))%7===0:c.date.slice(8)===s.date.slice(8)})});
    if(k==='comp')l.forEach(function(e){if(!uL[e.id]&&!bm.comp[e.id])so.comp.push(e.id)});
    par.forEach(function(x){um(k,x[1],x[0])}); f.forEach(function(s){novo(k,s)});
    if(k==='comp'&&F.comp.length){var em=String(F.em||'').slice(0,10), t=/^\d{4}-\d\d-\d\d$/.test(em)?dataN(em):null, sai={};
      if(t!==null)l.forEach(function(e){var b=bm.comp[e.id], n=dataN(e.date); if(uL[e.id]||!b||n<=t||n>t+84||e.date<hoje)return; if(CAMPOS.comp.every(function(c){return b[c]!==DUV&&marcaV(e[c])===b[c]}))sai[e.id]=1});
      L.comp=L.comp.filter(function(e){return !sai[e.id]})} });

  if(Array.isArray(F.tags)&&Array.isArray(L.tags))F.tags.forEach(function(t){if(!L.tags.some(function(x){return x.n===t.n}))L.tags.push(t)});
  L.meus={em:F.em,pacientes:F.pac.length,sessoes:F.sess.length};
  var din1=dinheiro(L); L.pac.forEach(function(p){if(p.pgCu!==undefined){var fv=r2((din0[p.id]||0)-p.pgCu),jt=junto[p.id]||0; /* só conta como sabido lá o que ainda estava por mandar */ jt=fv>0?Math.min(Math.max(jt,0),fv):fv<0?Math.max(Math.min(jt,0),fv):0; p.pgCu=r2(p.pgCu+(din1[p.id]||0)-(din0[p.id]||0)+jt)}});
  return {dados:L,base:nb,res:res,so:so,temBase:!!B}}

/* ---------- conferir o que vem de um arquivo ---------- */
var OKTAG={P:1,DIV:1,SPAN:1,BR:1,B:1,I:1,U:1,STRONG:1,EM:1,BUTTON:1,FONT:1,UL:1,OL:1,LI:1,H1:1,H2:1,H3:1,H4:1,SMALL:1,INPUT:1};
function limpaH(h){var d=new DOMParser().parseFromString('<body>'+h,'text/html'); Array.prototype.slice.call(d.body.querySelectorAll('*')).forEach(function(e){
    if(!OKTAG[e.tagName]){ if(/^(SCRIPT|STYLE|IFRAME|OBJECT|TEMPLATE|SVG|MATH)$/i.test(e.tagName))e.remove(); else e.replaceWith.apply(e,Array.prototype.slice.call(e.childNodes)); return}
    if(e.tagName==='INPUT'&&!(e.getAttribute('type')==='date'&&e.closest('.cd-dt'))){e.remove();return}
    Array.prototype.slice.call(e.attributes).forEach(function(a){if(!/^(class|contenteditable|aria-pressed|type|color|value|title|aria-label|data-(?!act$)[a-z0-9-]+)$/i.test(a.name))e.removeAttribute(a.name)})}); return d.body.innerHTML}
function anda(o){ if(!o||typeof o!=='object')return; Object.keys(o).forEach(function(k){var v=o[k]; if(typeof v==='string'){ if((k==='h'||k==='html')&&v.indexOf('<')>=0)o[k]=limpaH(v)} else anda(v)})}
var D_=/^\d{4}-\d\d-\d\d$/, H_=/^\d\d:\d\d$/, hora=function(h){h=String(h==null?'':h); return H_.test(h)?h:/^\d:\d\d$/.test(h)?'0'+h:''}, INC='O arquivo está incompleto ou estragado. Nada foi mudado.';
/* caderno, fio do caso, gravação e chamada: o que não tem o tipo certo sai ou é acertado, o resto fica. Nunca barra a cópia. */
var COD_=/^[A-Za-z0-9_-]{1,60}$/;
function campos(d){
  var ob=function(x){return !!x&&typeof x==='object'&&!Array.isArray(x)}, dia=function(v){return v===''||D_.test(typeof v==='string'?v:'x')},
    lst=function(o,c,f){if(!(c in o))return; if(!Array.isArray(o[c])){delete o[c];return} o[c]=o[c].filter(f)},
    so=function(o,c,f){if(c in o&&!f(o[c]))delete o[c]}, tx=function(v){return typeof v==='string'}, nu=function(v){return typeof v==='number'&&isFinite(v)}, ix=function(v){return Number.isSafeInteger(v)&&v>0},
    dias=function(o,l){l.forEach(function(c){so(o,c,dia)})}, txs=function(o,l){l.forEach(function(c){so(o,c,tx)})},
    hist=function(o,c){lst(o,c,function(v){if(!ob(v)||!(tx(v.t)||tx(v.d)))return false; dias(v,['em']); txs(v,['t','d']); return true})},
    /* número repetido ou que não é número: ganha outro, para o texto não se perder */
    numera=function(l){var ja={}, m=l.reduce(function(a,x){return ix(x.id)?Math.max(a,x.id):a},0); l.forEach(function(x){if(!ix(x.id)||ja[x.id])x.id=++m; ja[x.id]=1})};
  lst(d,'pag',function(g){ if(!ob(g)||!ix(g.pid))return false; if(g.tp!=='t'&&g.tp!=='d')g.tp=tx(g.d)?'d':'t'; if(!tx(g.n)||!g.n.trim())g.n='Página'; if(!nu(g.o))g.o=0; txs(g,['t','d','m']); dias(g,['em','mx']); if('tira' in g&&!dia(g.tira))g.tira=D_.test(g.mx||'')?g.mx:'2000-01-01'; hist(g,'vs'); return true}); if(d.pag)numera(d.pag);
  if('salaUrl' in d&&!(tx(d.salaUrl)&&/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1|\[::1\])[:/])[^\s<>"'`]*$/.test(d.salaUrl)))delete d.salaUrl;
  d.pac.forEach(function(p){
    lst(p,'obj',function(o){ if(!ob(o)||!tx(o.t))return false; if('st' in o&&!/^(and|alc|rev)$/.test(o.st))o.st='and'; dias(o,['em','ate']); so(o,'de',ix); lst(o,'hist',function(h){if(!ob(h)||!tx(h.t))return false; txs(h,['st']); dias(h,['em']); return true}); return true}); if(p.obj)numera(p.obj);
    lst(p,'cg',function(c){ if(!ob(c))return false; if(!COD_.test(tx(c.id)?c.id:''))c.id=''; if(!/^(casal|menor|adulto)$/.test(c.tp))c.tp=''; lst(c,'quem',function(q){if(!ob(q)||!tx(q.n))return false; if(!tx(q.r))q.r=''; return true});
      dias(c,['em']); txs(c,['fim','guarda','onde','reg']); so(c,'men',function(v){return v===null||typeof v==='boolean'}); if(!c.ret)delete c.ret; else if(!tx(c.ret)||!D_.test(c.ret.slice(0,10)))c.ret='2000-01-01'; return true});
    hist(p,'cadHist'); dias(p,['cadEm','credEm']); txs(p,['pagN','pagC']); so(p,'urg',ob); if(p.urg)txs(p.urg,['n','v','t','l','s']); if(Array.isArray(p.docs))p.docs.forEach(function(x){if(ob(x)){dias(x,['ent']);txs(x,['rec'])}}); so(p,'pgv',ob); if(p.pgv)Object.keys(p.pgv).forEach(function(k){var v=p.pgv[k]; if(!ob(v)){delete p.pgv[k];return} txs(v,['n']); so(v,'o',nu); dias(v,['mx']); hist(v,'vs')}) });
  d.sess.forEach(function(s){ lst(s,'objs',ix); lst(s,'gr',function(x){return tx(x)&&COD_.test(x)}); so(s,'dit',function(x){return ob(x)&&tx(x.t)}); if(s.dit)txs(s.dit,['em']);
    so(s,'sala',function(x){return tx(x)&&/^[A-Za-z0-9]{24,80}$/.test(x)}); so(s,'cham',function(x){return ob(x)&&tx(x.i)&&H_.test(x.i)}); if(s.cham){so(s.cham,'f',function(x){return tx(x)&&H_.test(x)}); so(s.cham,'m',nu)}
    hist(s,'obsHist'); dias(s,['obsEm','pagoEm','lemb','tarEm','cE']); txs(s,['cF']); lst(s,'urgAc',function(x){return tx(x)&&H_.test(x)}) }) }
/* brando (arquivo do Controle Único): a sessão sem data fica de fora em vez de barrar o arquivo todo */
function confere(d,brando){ if(!d||!Array.isArray(d.pac)||!Array.isArray(d.sess))throw new Error(INC);
  var ids={}, reto=function(o,ks){ks.forEach(function(c){if(typeof o[c]==='string')o[c]=o[c].replace(/[<>"]/g,'')})}, num=function(o,ks){ks.forEach(function(c){if(c in o)o[c]=Number(o[c])||0})};
  d.pac.forEach(function(p){if(!p||!Number.isInteger(p.id)||ids[p.id]||typeof p.nome!=='string'||!p.nome.trim())throw new Error(INC); ids[p.id]=1; num(p,['valor','dow','freq']); if(!p.freq)p.freq=7; p.hora=hora(p.hora); reto(p,['tipo','mod','genero']); if(!p.mod)p.mod='Online'; if(p.resp==null)p.resp=''; if(p.meet&&!/^https:\/\//.test(p.meet))delete p.meet});
  if(brando)d.sess=d.sess.filter(function(s){return s&&ids[s.pid]&&D_.test(s.date||'')});
  var is={}; d.sess.forEach(function(s){if(!s||!Number.isInteger(s.id)||is[s.id]||!ids[s.pid]||!D_.test(s.date||''))throw new Error(INC); is[s.id]=1; s.hora=hora(s.hora); if(!/^(agendada|confirmada|realizada|falta|cancelada)$/.test(s.status))s.status='agendada'; num(s,['valor']); reto(s,['forma']); if(s.de&&!(D_.test(s.de.date||'')&&H_.test(s.de.hora||'')))delete s.de; if(s.meet&&!/^https:\/\//.test(s.meet))delete s.meet});
  ['comp','desp'].forEach(function(k){if(d[k]!=null&&!Array.isArray(d[k]))throw new Error(INC); d[k]=d[k]||[]; d[k].forEach(function(c){if(!c||!Number.isInteger(c.id)||!D_.test(c.date||'')||(k==='comp'&&!(hora(c.ini)&&hora(c.fim))))throw new Error(INC); if('valor' in c)num(c,['valor'])})});
  if(d.folha)reto(d.folha,['tc','esp','borda','fonte','preset','tam']); campos(d); anda(d); return d}

/* ---------- a gaveta maior: estados guardados ---------- */
var DB=null;
function db(){ if(DB)return DB; DB=new Promise(function(ok,no){ if(!window.indexedDB){no(new Error('sem gaveta'));return} var q=indexedDB.open('easy-psico-copias',1); q.onupgradeneeded=function(){q.result.createObjectStore('c',{keyPath:'id',autoIncrement:true})}; q.onsuccess=function(){ok(q.result)}; q.onerror=function(){no(q.error)}; q.onblocked=function(){no(new Error('ocupada'))}}); DB.catch(function(){DB=null}); return DB}
function gaveta(modo,f){return db().then(function(d){return new Promise(function(ok,no){var t=d.transaction('c',modo), r=f(t.objectStore('c')); t.oncomplete=function(){ok(r&&r.result)}; t.onerror=t.onabort=function(){no(t.error||new Error('gaveta cheia'))}})})}
function todas(){return gaveta('readonly',function(s){return s.getAll()}).then(function(l){return (l||[]).sort(function(a,b){return b.em<a.em?-1:1})})}
function conta(d){return d?plural(d.pac.length,'paciente','pacientes')+' e '+plural(d.sess.length,'sessão','sessões'):''}
function plural(n,a,b){return n.toLocaleString('pt-BR')+' '+(n===1?a:b)}
/* motivo: 'juntar', 'restaurar', 'estragado' ou 'dia' */
function guarda(motivo,chave,texto,S){var o={em:new Date().toISOString(),motivo:motivo,modo:chave===K_MEUS?'meus':'exemplo',texto:texto,pront:ls(K_PRONT),base:chave===K_MEUS?ls(K_BASE):null,n:S?conta(S):''};
  return gaveta('readwrite',function(s){return s.add(o)}).then(function(id){poda().catch(function(){}); return id})}
function poda(){return todas().then(function(l){var n={}, lim={dia:5,juntar:6,restaurar:6,estragado:4}, sai=l.filter(function(x){n[x.motivo]=(n[x.motivo]||0)+1; return n[x.motivo]>(lim[x.motivo]||4)}); if(sai.length)return gaveta('readwrite',function(s){sai.forEach(function(x){s.delete(x.id)})})})}

/* ---------- entrada do arquivo do Controle Único ---------- */
var ARQ=null;
/* horários da semana (hr: divulgado e atende ou não). Entram se aqui ninguém marcou nenhum, ou se os daqui ainda são os que
   vieram da última vez; mexeu aqui, ficam os daqui. Devolve se mudou. */
function horarios(cfg,hr){ var ob=function(o){return !!o&&typeof o==='object'&&!Array.isArray(o)}, l=function(o){var r={}; Object.keys(ob(o)?o:{}).sort().forEach(function(k){if(/^[0-6]-([0-9]|1\d|2[0-3])$/.test(k))r[k]=o[k]?1:0}); return r};
  if(!cfg||!ob(hr))return false; var mg=ob(hr.msg)?{av:Number(hr.msg.av)||0,me:Number(hr.msg.me)||0,pix:String(hr.msg.pix||'').slice(0,40)}:null, mm=!!mg&&JSON.stringify(mg)!==JSON.stringify(cfg.divCU); if(mm)cfg.divCU=mg; if(ob(hr.tr)){var tc={};Object.keys(hr.tr).sort().forEach(function(k){var v=hr.tr[k],q=k.split('|');if(q.length===3&&D_.test(q[1])&&H_.test(q[2])&&Array.isArray(v)&&/^(foi|veio|enc)$/.test(v[0]))tc[k]=[v[0],D_.test(v[1])?v[1]:'',H_.test(v[2])?v[2]:'']}); if(JSON.stringify(tc)!==JSON.stringify(cfg.trCU||{})){cfg.trCU=tc;mm=true}} var at=JSON.stringify([l(cfg.disp),l(cfg.exp)]), nv=JSON.stringify([l(hr.disp),l(hr.exp)]);
  var b=null; try{b=JSON.parse(cfg.hrVeio||'null')}catch(e){}
  if(!b||!ob(b[0])||!ob(b[1])){ if(at!=='[{},{}]'&&at!==cfg.hrVeio)return mm; cfg.disp=l(hr.disp); cfg.exp=l(hr.exp); cfg.hrVeio=nv; return mm||at!==nv }
  var A=JSON.parse(at), N=JSON.parse(nv), ks={}, ce=function(o,k){return o[0][k]+'/'+o[1][k]}, rd={}, re={}; [A,N,b].forEach(function(o){[0,1].forEach(function(i){Object.keys(o[i]).forEach(function(k){ks[k]=1})})});
  Object.keys(ks).forEach(function(k){var o=ce(A,k)===ce(b,k)?N:A; if(k in o[0])rd[k]=o[0][k]; if(k in o[1])re[k]=o[1][k]}); cfg.disp=l(rd); cfg.exp=l(re); cfg.hrVeio=nv; return mm||JSON.stringify([cfg.disp,cfg.exp])!==at }
C.primeira=function(F,semanaDe){ confere(F,true); var mx=function(l){return (l||[]).reduce(function(m,x){return Math.max(m,x.id||0)},0)+1};
  var cfg={ini:7,fim:20,dias:[1,2,3,4,5,6],disp:{}}; horarios(cfg,F.hr);
  return {week:semanaDe,pac:F.pac,sess:F.sess,desp:F.desp||[],comp:F.comp||[],cfg:cfg,nextS:mx(F.sess),nextP:mx(F.pac),nextD:mx(F.desp),nextC:mx(F.comp),meus:{em:F.em,pacientes:F.pac.length,sessoes:F.sess.length}} };
function maisNovo(a,b){var x=Date.parse(a), y=Date.parse(b); return isNaN(x)||isNaN(y)?a!==b:x>y}
/* chamado antes de a tela existir (link fixo). Devolve true quando o app deve abrir nos dados próprios. */
C.doArquivo=function(F,semanaDe){ var l=le(K_MEUS); if(l.mau)return false;
  if(!l.ok){ var n; try{n=C.primeira(F,semanaDe)}catch(e){return false} poe(K_BASE,JSON.stringify(baseDe(F))); if(!poe(K_MEUS,JSON.stringify(n))){C.memoria=n;FALHA=true} poe(K_MODO,'meus'); return true}
  var em=l.ok.meus&&l.ok.meus.em;
  if(em===F.em){ if(!abreBase(jparse(ls(K_BASE)),em)&&Array.isArray(F.pac)&&Array.isArray(F.sess))poe(K_BASE,JSON.stringify(baseDe(F,l.ok))); return false}
  if(em&&!maisNovo(F.em,em))return false;
  ARQ=F; poe(K_MODO,'meus'); return true};
function jparse(t){try{return JSON.parse(t||'null')}catch(e){return null}}
/* junta F ao que está guardado; antes, guarda o estado atual. Devolve uma promessa com o resumo. */
/* leve (js/ligacao.js, de tempos em tempos): sem novidade, só anota que conferiu; com novidade, guarda o estado de antes no máximo a cada 3 horas */
function importa(F,leve){ var aberto=R.modo()==='meus', S=aberto?R.dados():le(K_MEUS).ok; F=confere(JSON.parse(JSON.stringify(F)),true);
  if(aberto)R.guarda();
  if(!S){ var n=C.primeira(F,''); if(!poe(K_BASE,JSON.stringify(baseDe(F)))||!poe(K_MEUS,JSON.stringify(n))){tira(K_BASE);return Promise.reject(new Error('Não coube na memória deste navegador. Nada foi mudado.'))} poe(K_MODO,'meus'); recarrega(); return Promise.resolve(null)}
  if(leve&&aberto){ var bl=ls(K_BASE), jl=junta(S,jparse(bl),F,R.iso(new Date())), fa=foto(S), fb=foto(jl.dados); fa.t.meus=fb.t.meus;
    if(!dif(fa,fb).n){ if(!poe(K_BASE,JSON.stringify(jl.base)))return Promise.reject(new Error('Não coube na memória deste navegador. Nada foi mudado.')); var ma=S.meus, pa=S.pac.map(function(p){return p.pgCu}), pn={}; jl.dados.pac.forEach(function(p){pn[p.id]=p.pgCu}); S.meus=jl.dados.meus; S.pac.forEach(function(p){if(pn[p.id]!==undefined)p.pgCu=pn[p.id]}); if(!C.grava(K_MEUS,S)){S.meus=ma; S.pac.forEach(function(p,i){if(pa[i]===undefined)delete p.pgCu; else p.pgCu=pa[i]}); if(bl===null)tira(K_BASE); else poe(K_BASE,bl)} return Promise.resolve({nada:true})} }
  return (leve?todas().then(function(l){var u=l.filter(function(x){return x.motivo==='juntar'})[0]; return u&&Date.now()-Date.parse(u.em)<108e5?u.id:guarda('juntar',K_MEUS,JSON.stringify(S),S)}):guarda('juntar',K_MEUS,JSON.stringify(S),S)).catch(function(){throw new Error('Não consegui guardar o estado de antes, então não juntei nada. Guarde uma cópia e tente de novo.')}).then(function(id){
    /* o que foi escrito enquanto a gaveta guardava entra na conta */
    if(aberto)S=R.dados(); var bv=ls(K_BASE), j=junta(S,jparse(bv),F,R.iso(new Date()));
    if(!poe(K_BASE,JSON.stringify(j.base)))throw new Error('Não coube na memória deste navegador. Nada foi mudado.');
    var ok; if(aberto){ok=C.grava(K_MEUS,j.dados); if(ok)deita(S,j.dados)} else ok=poe(K_MEUS,JSON.stringify(j.dados))&&poe(K_MEUS+'-rev',novaRev(K_MEUS,'i'));
    if(!ok){if(bv===null)tira(K_BASE); else poe(K_BASE,bv); throw new Error('Não coube na memória deste navegador. Nada foi mudado.')}
    C.zera(); j.res.copia=id; if(aberto){if(window.RastroGravacao&&window.RastroGravacao.reaplica)window.RastroGravacao.reaplica(); redesenha()} return j.res }) }
function resumo(r){var p=[]; if(r.pac)p.push(plural(r.pac,'paciente novo','pacientes novos')); if(r.sess)p.push(plural(r.sess,'sessão nova','sessões novas')); if(r.comp)p.push(plural(r.comp,'compromisso novo','compromissos novos')); if(r.mudou)p.push(plural(r.mudou,'item atualizado','itens atualizados')); if(r.saiu)p.push(plural(r.saiu,'sessão desmarcada','sessões desmarcadas')); if(r.foi)p.push(plural(r.foi,'paciente encerrado','pacientes encerrados')); if(r.hr)p.push('horários da semana');
  return p.length?(p.length>1?p.slice(0,-1).join(', ')+' e '+p[p.length-1]:p[0]):''}
function contaImporta(r){ if(!r)return; ULT=r; var t=resumo(r);
  aviso('Dados do Controle Único juntados: '+(t||'nada novo')+'. O que você mudou aqui ficou.',(r.dif.length?'<button data-cx="dif">Ver diferenças</button> ':'')+'<button data-cx="volta" data-id="'+r.copia+'">Voltar como estava</button>',15000)}
var ULT=null;

/* ---------- copiar para um arquivo e trazer de volta ---------- */
function pacote(){return {app:'easy-psico',versao:1,em:new Date().toISOString(),modo:R.modo(),dados:R.dados(),modelos:R.PR(),base:R.modo()==='meus'?jparse(ls(K_BASE)):null}}
function baixa(nome,texto){var u=URL.createObjectURL(new Blob([texto],{type:'application/json'})), a=document.createElement('a'); a.href=u; a.download=nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(u)},20000)}
function salvaCopia(fechado){ if(R.solta)R.solta(); baixa('easy-psico-'+R.iso(new Date())+(fechado?'-com-senha':'')+'.json',fechado||JSON.stringify(pacote())); poe(K_FEITA+(R.modo()==='meus'?'':'-ex'),new Date().toISOString()); rotulo(); aviso(fechado?'Cópia com senha baixada. Guarde a senha: sem ela o arquivo não abre.':'Cópia baixada. O arquivo tem dado de saúde e não tem senha: guarde onde só você abre.','',9000)}
function leCopia(t){var o; try{o=JSON.parse(t)}catch(e){throw new Error('Este arquivo não abre: está estragado ou não é uma cópia do Easy Psico.')}
  if(!o||o.app!=='easy-psico')throw new Error(o&&o.fonte==='controle-unico'?'Este arquivo é do Controle Único. Use "Atualizar meus dados".':'Este arquivo não é uma cópia do Easy Psico.');
  if(!(o.versao<=1))throw new Error('Esta cópia é de uma versão mais nova do Easy Psico. Atualize a página e tente de novo.');
  confere(o.dados); if(o.modelos&&(typeof o.modelos!=='object'||!o.modelos.mod))o.modelos=null; return o}
/* troca os dados do modo da cópia pelos dela; o que estava aberto vai antes para a gaveta */
function restaura(o){ var ch=o.modo==='meus'?K_MEUS:K_EX, mesmo=ch===R.chave(), at=mesmo?JSON.stringify(R.dados()):ls(ch), pr=ls(K_PRONT), bs=ls(K_BASE), rv=ls(ch);
  if(mesmo&&PRESO)at=null; /* dado estragado: já foi guardado à parte */
  var S=at?jparse(at):null, G=window.RastroGravacao; if(G&&G.naCopia)G.naCopia(ch,S,o.dados); /* consentimento de gravação já retirado não volta com a cópia */
  return (at?guarda('restaurar',ch,at,S):Promise.resolve()).catch(function(){throw new Error('Não consegui guardar o estado de antes, então não troquei nada. Baixe uma cópia do que está aberto e tente de novo.')}).then(function(){
    var ok=poe(ch,JSON.stringify(o.dados)); if(ok&&o.modelos)ok=poe(K_PRONT,JSON.stringify(o.modelos)); if(ok&&ch===K_MEUS){if(o.base)ok=poe(K_BASE,JSON.stringify(o.base)); else tira(K_BASE)}
    if(!ok){[[ch,rv],[K_PRONT,pr],[K_BASE,bs]].forEach(function(x){if(x[1]===null)tira(x[0]); else poe(x[0],x[1])}); throw new Error('A cópia não coube na memória deste navegador. Nada foi mudado.')}
    poe(ch+'-rev',novaRev(ch,'r')); poe(K_MODO,o.modo==='meus'?'meus':'exemplo');
    try{sessionStorage.setItem('easy-psico-recado','Cópia restaurada: '+conta(o.dados)+'. O que estava antes ficou guardado em "Restaurar cópia".')}catch(e){}
    recarrega() }) }
function recarrega(){PRESO=true; location.reload()}

/* ---------- janelas desta parte ---------- */
function esc(t){return R.escH(t)}
function quandoT(em){var d=new Date(em); return R.dm(R.iso(d))+' às '+R.pad(d.getHours())+':'+R.pad(d.getMinutes())}
function dias(em){return em?Math.max(0,dataN(R.iso(new Date()))-dataN(R.iso(new Date(em)))):null}
function ultima(){return ls(K_FEITA+(R.modo()==='meus'?'':'-ex'))}
function ultimaT(){var n=dias(ultima()); return n===null?'Você ainda não guardou nenhuma cópia.':n===0?'A última cópia é de hoje.':n===1?'A última cópia é de ontem.':'A última cópia tem '+n+' dias.'}
function jan(t,sub,corpo,preso){R.openModal({k:'cx',preso:!!preso,html:function(){return (preso?'<header><div><h3>'+t+'</h3>'+(sub?'<p>'+sub+'</p>':'')+'</div></header>':R.hdr(t,sub))+corpo}})}
var MOT={juntar:'Antes de juntar o Controle Único',restaurar:'Antes de restaurar uma cópia',dia:'Cópia do dia',estragado:'Texto que não abriu'};
function mGuardar(){jan('Guardar cópia',esc(conta(R.dados()))+', com registros, cadernos e modelos.','<section><p>O arquivo tem dado de saúde: guarde onde só você abre.</p>'+(window.RastroSeguro?window.RastroSeguro.campoH():'')+'<p class="muted">'+ultimaT()+'</p><div class="btnrow"><button class="btn pri" data-cx="baixa">Baixar a cópia</button><button class="btn" data-act="close">Cancelar</button></div></section>')}
function mRestaurar(){jan('Restaurar cópia','Troca o que está aberto pelo que está na cópia.','<section><div class="btnrow"><button class="btn pri" data-cx="arquivo">Escolher o arquivo</button></div><p class="err" id="cx-e" role="alert" hidden></p></section><section id="cx-l"><h4>Guardadas neste navegador</h4><p class="muted">Procurando.</p></section>'); listaG()}
function listaG(){ todas().then(function(l){var e=document.getElementById('cx-l'); if(!e)return; e.innerHTML='<h4>Guardadas neste navegador</h4>'+(l.length?'<ul class="cx-ul">'+l.map(function(x){return '<li><span><b>'+MOT[x.motivo]+'</b><small>'+quandoT(x.em)+(x.n?', '+esc(x.n):'')+(x.modo==='exemplo'?', exemplo':'')+'</small></span>'+(x.motivo==='estragado'?'<button class="btn sm" data-cx="mau" data-id="'+x.id+'">Baixar o texto</button>':'<button class="btn sm" data-cx="volta" data-id="'+x.id+'">Voltar a esta</button>')+'</li>'}).join('')+'</ul>':'<p class="muted">Nenhuma ainda.</p>')}).catch(function(){var e=document.getElementById('cx-l'); if(e)e.remove()})}
var ESPERA=null;
function mConfirma(o,de){ESPERA=o; jan('Trocar pelos dados desta cópia?','Cópia de '+quandoT(o.em)+(o.modo==='exemplo'?', do consultório de exemplo':'')+'.','<section><dl class="cx-dl"><dt>Na cópia</dt><dd>'+conta(o.dados)+'</dd><dt>Aberto agora</dt><dd>'+(PRESO?'dados que não abriram':conta(R.dados()))+'</dd></dl><p>O que está aberto agora fica guardado neste navegador, e você pode voltar.</p><p class="err" id="cx-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" data-cx="troca">Trocar pelos da cópia</button>'+(PRESO?'<button class="btn" data-cx="mau-abre">Cancelar</button>':'<button class="btn" data-act="close">Cancelar</button>')+'</div></section>',PRESO)}
function mDif(){var r=ULT; if(!r)return; jan('Ficou o que está aqui','Estes pontos estão diferentes no Controle Único. Nada foi trocado.','<section><ul class="cx-ul">'+r.dif.map(function(x){return '<li><span><b>'+esc(x.p)+'</b><small>'+(x.d?'sessão de '+R.dm(x.d)+', ':'')+x.q+'</small></span></li>'}).join('')+'</ul><div class="btnrow"><button class="btn pri" data-act="close">Entendi</button><button class="btn" data-cx="volta" data-id="'+r.copia+'">Voltar como estava</button></div></section>')}
function erro(m){var e=document.getElementById('cx-e'); if(e){e.textContent=m;e.hidden=false} else aviso(m,'',9000)}
function pega(id){return todas().then(function(l){var x=l.filter(function(y){return y.id===id})[0]; if(!x)throw new Error('Esta cópia não existe mais neste navegador.'); return x})}
function daGaveta(x){var d=confere(JSON.parse(x.texto)); return {app:'easy-psico',versao:1,em:x.em,modo:x.modo,dados:d,modelos:jparse(x.pront),base:jparse(x.base)}}

/* ---------- dado guardado que não abre ---------- */
var MAU=null;
C.estragou=function(chave,texto){MAU={chave:chave,texto:texto};PRESO=true};
function mEstragado(){ var meus=MAU.chave===K_MEUS;
  jan('Não consegui abrir os dados guardados','O texto guardado neste navegador está estragado. Nada foi apagado.','<section><p id="cx-s">'+(MAU.ok?'Ele está guardado à parte.':'Guardando esse texto à parte.')+'</p><div class="btnrow cx-col" id="cx-b"><button class="btn" data-cx="arquivo">Restaurar de um arquivo</button>'
    +(window.OSTINATO_DADOS&&meus?'<button class="btn" data-cx="refaz">Trazer de novo do Controle Único</button>':'')+'<button class="btn" data-cx="mau-baixa">Baixar o texto estragado</button>'+(meus?'<button class="btn" data-act="meus-ex">Abrir o exemplo</button>':'<button class="btn" data-cx="ex-novo">Recomeçar o exemplo</button>')+'</div><p class="err" id="cx-e" role="alert" hidden></p></section>',true);
  todas().then(function(l){var x=l.filter(function(y){return y.motivo!=='estragado'&&y.modo===(meus?'meus':'exemplo')})[0], b=document.getElementById('cx-b'); if(x&&b)b.insertAdjacentHTML('afterbegin','<button class="btn pri" data-cx="volta" data-id="'+x.id+'">Voltar à cópia de '+quandoT(x.em)+'</button>')}).catch(function(){}) }
function guardaMau(){ if(MAU.ok)return Promise.resolve(); return guarda('estragado',MAU.chave,MAU.texto).then(function(){MAU.ok=true; var e=document.getElementById('cx-s'); if(e)e.textContent='Ele está guardado à parte.'})}

/* ---------- aviso fixo e recados ---------- */
function faixa(){ if(typeof document==='undefined'||!document.body)return; var e=document.getElementById('faixa'), r=document.documentElement;
  if(!FALHA||!R){if(e){e.remove();r.classList.remove('com-faixa');r.style.removeProperty('--faixa')}return}
  if(!e){e=document.createElement('div');e.id='faixa';e.setAttribute('role','alert');e.innerHTML='<p><b>Não foi possível salvar.</b> <span>A memória deste navegador está cheia ou bloqueada. O que você fizer agora some ao fechar a página.</span></p><div><button class="btn sm pri" data-cx="baixa">Guardar cópia agora</button><button class="btn sm" data-cx="tenta">Tentar de novo</button></div>';document.body.appendChild(e)}
  r.classList.add('com-faixa'); r.style.setProperty('--faixa',e.offsetHeight+'px'); naoSalvo()}
function aviso(t,bot,ms){var e=document.getElementById('toast'); e.innerHTML=esc(t)+(bot?' '+bot:''); e.hidden=false; clearTimeout(R.toast.t); R.toast.t=setTimeout(function(){e.hidden=true},ms||6000)}
function rotulo(){ if(!R)return; var a=document.getElementById('cx-g'); if(!a)return; var n=dias(ultima()), velha=vence(); a.innerHTML='Guardar cópia'+(n===null?'':' <small>'+(n===0?'hoje':n===1?'ontem':'há '+n+' dias')+'</small>');
  var s=document.querySelector('.rail-aj'); if(s){s.classList.toggle('cx-pt',velha); var sm=s.querySelector('summary'); if(velha)sm.title=ultimaT(); else sm.removeAttribute('title')} }
/* venceu: dados próprios e nenhuma cópia nos últimos 7 dias */
function vence(){var n=dias(ultima()); return R.modo()==='meus'&&!PRESO&&(n===null||n>7)}
function lembra(){ if(!vence())return; var h=R.iso(new Date()); if(ls(K_FEITA+'-lembrou')===h)return; poe(K_FEITA+'-lembrou',h); var t=document.getElementById('toast'); if(t&&!t.hidden)return; aviso(ultimaT(),'<button data-cx="guardar">Guardar cópia</button>',10000)}

/* ---------- redesenhar sem atropelar quem está escrevendo ---------- */
var PEND=false;
function editando(){var a=document.activeElement; if(document.getElementById('ss')||R.UI.modal||R.popAberto()||R.corrigindo()||document.getElementById('busca'))return true;
  return !!(a&&a!==document.body&&(a.isContentEditable||(a.matches&&a.matches('textarea,select,input:not([type=checkbox]):not([type=radio]):not([type=button])')&&a.id!=='pbusca')))}
function redesenha(){ if(editando()){PEND=true;return} PEND=false; R.render(); rotulo()}
C.dia=function(){PEND=true;redesenha()};

/* ---------- foco: o teclado não se perde quando a tela se refaz ---------- */
function ident(e,raiz){ if(!e||!raiz||!raiz.contains(e)||e===raiz)return null; if(e.isContentEditable)return null;
  var s=e.id?'#'+CSS.escape(e.id):e.tagName.toLowerCase()+Array.prototype.filter.call(e.attributes,function(a){return /^data-/.test(a.name)}).map(function(a){return '['+a.name+'="'+CSS.escape(a.value)+'"]'}).join('');
  if(!e.id&&s.indexOf('[')<0)return null; var l=raiz.querySelectorAll(s), i=Array.prototype.indexOf.call(l,e), t=null; try{t=e.selectionStart==null?null:[e.selectionStart,e.selectionEnd]}catch(_){} return {s:s,i:Math.max(0,i),t:t}}
function acha(d,raiz){ if(!d||!raiz)return null; var l=raiz.querySelectorAll(d.s); return l[d.i]||l[0]||null}
function foca(e,d){ if(!e)return false; try{e.focus({preventScroll:true}); if(d&&d.t&&e.setSelectionRange)e.setSelectionRange(d.t[0],d.t[1])}catch(_){} return document.activeElement===e}
function perdido(){var a=document.activeElement; return !a||a===document.body||!a.isConnected}
function $(i){return document.getElementById(i)}
C.antesDesenho=function(){var a=document.activeElement, m=$('main'); return m&&m.contains(a)?{d:ident(a,m)}:null};
C.depoisDesenho=function(f){ naoSalvo(); if(!R)return; marcaUrl(); config(); if(!f||!perdido()||R.UI.modal||R.popAberto())return; var m=$('main');
  var e=acha(f.d,m); if(!(e&&foca(e,f.d)))focaT()};
function focaT(){var h=document.querySelector('#main h1'); if(h){h.setAttribute('tabindex','-1');foca(h)}}
/* janela: entra, fica dentro e, ao fechar, volta para o botão que abriu */
var JAN={aberta:false,volta:null,d:null};
C.antesJanela=function(m){var b=$('modal'), s=$('sheet'), a=document.activeElement; if(m&&!JAN.aberta){JAN.volta=perdido()?POPV.e:a; JAN.d=perdido()?POPV.d:ident(a,$('main'))} return m&&!b.hidden?ident(a,s):null};
C.janela=function(m,f){ var s=$('sheet'), app=$('app'), site=$('site'), top=$('top');
  if(!m){ if(!JAN.aberta)return; JAN.aberta=false; var ss=!!document.getElementById('ss'); app.inert=ss; site.inert=top.inert=false; s.innerHTML=''; var v=JAN.volta; if(v&&v.isConnected&&!v.closest('[hidden]'))foca(v); else if(!foca(acha(JAN.d,$('main'))))focaT(); return}
  if(m.html)s.innerHTML=m.html(m);
  var h=s.querySelector('header h3'); if(h){h.id='sheet-t';h.setAttribute('tabindex','-1');s.setAttribute('aria-labelledby','sheet-t')}
  app.inert=site.inert=top.inert=true;
  if(!JAN.aberta){JAN.aberta=true; var c=s.querySelector('section input:not([type=checkbox]):not([type=radio]):not([hidden]),section select,section textarea'); if(!c||innerWidth<700||!/^(np|ns|cp|dp)$/.test(m.k))c=h; foca(c||s)}
  else { var e=acha(f,s); if(!(e&&foca(e,f))&&perdido())foca(h) } };
/* fechar com algo escrito pergunta antes; X e Cancelar fecham direto */
C.podeFechar=function(){var m=R.UI.modal; if(!m)return true; if(m.preso)return false; if(!m.sujo)return true; var s=$('sheet'), q=$('cx-q'); if(q){q.remove();return false}
  q=document.createElement('div'); q.id='cx-q'; q.setAttribute('role','alertdialog'); q.setAttribute('aria-label','Descartar o que você escreveu?'); q.innerHTML='<p>Descartar o que você escreveu?</p><div class="btnrow"><button class="btn sm pri" data-cx="fica">Continuar escrevendo</button><button class="btn sm danger" data-act="close">Descartar</button></div>'; s.appendChild(q); JAN.campo=ident(document.activeElement,s); q.querySelector('button').focus(); q.scrollIntoView({block:'nearest'}); return false};
/* menu da sessão na agenda */
var POPV={e:null,d:null,on:false};
C.popAntes=function(){var a=document.activeElement, p=$('pop'); if(!POPV.on&&!(p&&p.contains(a))){POPV.e=perdido()?null:a; POPV.d=ident(a,$('main'))} return ident(a,p)};
C.popNovo=function(){POPV.on=false};
C.popFoco=function(f){var p=$('pop'); POPV.on=true; var e=(f&&acha(f,p))||p.querySelector('input,.pp-main .btn,.pp-ops button,button:not(.pp-x)'); foca(e)};
C.popVolta=function(){ if(!POPV.on)return; POPV.on=false; var p=$('pop'); if(!perdido()&&!p.contains(document.activeElement))return; setTimeout(function(){ if(POPV.on||!perdido()||R.UI.modal)return; if(POPV.e&&POPV.e.isConnected)foca(POPV.e); else if(!foca(acha(POPV.d,$('main'))))focaT() },0)};

/* ---------- endereço: voltar do navegador anda entre telas e ficha ---------- */
var URLON=false, ONDE=null;
function hashDe(){var U=R.UI, r=U.route, h=r==='inicio'?'':'#'+r; if((r==='app-pacientes'||r==='app-prontuario')&&U.pid&&R.pac(U.pid)){h+='/'+U.pid; if(r==='app-pacientes'&&U.ptab&&U.ptab!=='resumo')h+='/'+U.ptab} return h}
/* o endereço já é o da tela aberta? */
C.aqui=function(){return URLON&&location.hash===hashDe()};
C.lugar=function(){var a=(location.hash||'').slice(1).split('/'), T=['resumo','prontuario','caderno','financeiro','documentos']; return {r:a[0],pid:/^\d+$/.test(a[1]||'')?Number(a[1]):null,tab:T.indexOf(a[2])>=0?a[2]:'resumo',sid:history.state&&history.state.sid||null}};
function marcaUrl(){ if(!URLON)return; var h=hashDe(), at=location.hash, st={sid:R.UI.pid?R.sidAberta():null}, chave=h.split('/').slice(0,2).join('/');
  try{ if(h!==at&&chave!==ONDE&&ONDE!==null)history.pushState(st,'',h||location.pathname+location.search); else history.replaceState(st,'',h||location.pathname+location.search) }catch(e){} ONDE=chave }
function voltou(){ if(!PRESO)R.solta(); var m=R.UI.modal, l=document.getElementById('ss');
  /* com janela ou sessão aberta, Voltar fecha essa camada e fica na tela */
  if(m||l||R.popAberto()){ try{history.pushState(null,'',hashDe()||location.pathname+location.search)}catch(e){} if(l){if(window.RastroSessao)window.RastroSessao.sai()} else if(R.popAberto())R.popClose(); else if(C.podeFechar())R.ACT.close(); return}
  URLON=false; try{R.route()}finally{URLON=true} ONDE=hashDe().split('/').slice(0,2).join('/'); marcaUrl(); window.scrollTo(0,0) }

/* Configurações: a mesma coisa para quem está no celular, onde o pé do menu não aparece */
function config(){ if(R.UI.route!=='app-config'||$('cx-cfg'))return; var m=$('main'); if(!m)return; var d=document.createElement('section'); d.id='cx-cfg'; d.innerHTML='<h2>Cópia de segurança</h2><p>Seus dados ficam só neste navegador. '+ultimaT()+'</p><div class="btnrow"><button class="btn sm" data-cx="guardar">Guardar cópia</button><button class="btn sm" data-cx="restaurar">Restaurar cópia</button></div>'; m.appendChild(d)}

/* ---------- ligar tudo, depois que os outros arquivos carregaram ---------- */
function liga(){
  R=window.Rastro; if(!R)return;
  var r=document.getElementById('resetbtn'); if(r)r.insertAdjacentHTML('afterend','<button class="link" data-cx="guardar" id="cx-g">Guardar cópia</button><button class="link" data-cx="restaurar">Restaurar cópia</button>');
  var f=document.createElement('input'); f.type='file'; f.id='cx-f'; f.hidden=true; f.accept='.json,application/json'; document.body.appendChild(f);
  R.ACT['cx-guardar']=mGuardar; R.ACT['cx-restaurar']=mRestaurar;
  URLON=true; marcaUrl(); config(); rotulo(); faixa();
  addEventListener('popstate',voltou);
  /* pede ao navegador para não apagar os dados quando faltar espaço no computador; ele pode negar, e a cópia de segurança continua necessária */
  if(R.modo()==='meus'&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
  document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('[data-cx]'); if(!b)return; var a=b.dataset.cx, id=Number(b.dataset.id);
    if(a==='guardar')mGuardar();
    else if(a==='restaurar')mRestaurar();
    else if(a==='baixa'){var sg=window.RastroSeguro&&window.RastroSeguro.fecho(function(){if(R.solta)R.solta();return JSON.stringify(pacote())}); if(sg===false)return;
      if(sg){b.disabled=true; sg.then(function(t){salvaCopia(t); if(R.UI.modal&&R.UI.modal.k==='cx')R.ACT.close()}).catch(function(){b.disabled=false; aviso('Não consegui pôr a senha. Nada foi baixado.','',6000)}); return}
      salvaCopia(); if(R.UI.modal&&R.UI.modal.k==='cx')R.ACT.close()}
    else if(a==='tenta'){ if(R.guarda()){if(R.prSave)R.prSave(); aviso('Agora foi salvo.')} else aviso('Ainda não coube. Guarde uma cópia agora.','',5000)}
    else if(a==='arquivo'){f.value='';f.click()}
    else if(a==='volta'){pega(id).then(function(x){mConfirma(daGaveta(x))}).catch(function(e){erro(e.message)})}
    else if(a==='troca'){b.disabled=true; (MAU?guardaMau():Promise.resolve()).then(function(){return restaura(ESPERA)}).catch(function(e){b.disabled=false;erro(e.message)})}
    else if(a==='dif')mDif();
    else if(a==='fica'){var q=$('cx-q'); if(q)q.remove(); foca(acha(JAN.campo,$('sheet')))}
    else if(a==='mau'){pega(id).then(function(x){baixa('easy-psico-texto-estragado.txt',x.texto)}).catch(function(e){erro(e.message)})}
    else if(a==='mau-baixa')baixa('easy-psico-texto-estragado.txt',MAU.texto);
    else if(a==='mau-abre')mEstragado();
    else if(a==='ex-novo'||a==='refaz'){guardaMau().then(function(){tira(MAU.chave);tira(MAU.chave+'-rev');if(a==='refaz')tira(K_BASE);recarrega()}).catch(function(){erro('Não consegui guardar o texto estragado. Baixe o texto antes de recomeçar.'); MAU.ok=true})}
    else if(a==='antigo'){R.ACT.close(); entra(ESPERA)} });
  f.addEventListener('change',function(){var x=f.files[0]; if(!x)return; x.text().then(function(t){return window.RastroSeguro?window.RastroSeguro.abre(t,PRESO):t}).then(function(t){mConfirma(leCopia(t))}).catch(function(e){erro(e.message)})});
  document.addEventListener('input',function(ev){var m=R.UI.modal, t=ev.target; if(t.id==='cd-doc')t._mexido=1; if(m&&t.closest&&t.closest('#sheet')&&!(t.dataset&&t.dataset.dc!=null))m.sujo=true});
  /* Tab roda dentro da janela e do menu aberto */
  document.addEventListener('keydown',function(ev){ if(ev.key!=='Tab')return; var c=R.UI.modal?$('sheet'):R.popAberto()?$('pop'):null; if(!c||!c.contains(document.activeElement))return;
    var l=Array.prototype.filter.call(c.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]'),function(e){return !e.disabled&&e.offsetParent!==null}); if(!l.length)return; var a=document.activeElement, i=l.indexOf(a);
    if(ev.shiftKey&&i<=0){ev.preventDefault();l[l.length-1].focus()} else if(!ev.shiftKey&&i===l.length-1){ev.preventDefault();l[0].focus()} });
  /* duas abas */
  addEventListener('storage',function(ev){ if(PRESO)return;
    if(ev.key===K_PRONT){R.relePront(); if(R.UI.route!=='app-config')redesenha(); else PEND=true; return}
    if(ev.key!==R.chave()+'-rev'||ev.newValue===REV||ev.newValue===null)return; if(ls(ev.key)===REV)return; var S=R.dados(); if(outraAba(S)){if(JUNTOU)C.grava(CHAVE,S); C.zera(); redesenha(); if(PEND)aviso('Os dados mudaram em outra aba. A tela se atualiza quando você terminar aqui.','',5000)} });
  /* o que ficou para gravar ou redesenhar */
  var solta=function(){ if(PRESO||!FOTO)return; if(R.solta)R.solta(); var l=dif(FOTO,foto(R.dados())).l; if((l.pac&&l.pac.mud.length)||(l.sess&&l.sess.mud.length))R.guarda() };
  addEventListener('beforeunload',function(ev){var m=R.UI.modal; if(!PRESO&&m&&m.sujo&&document.getElementById('sheet').querySelector('input,textarea,select')){ev.preventDefault();ev.returnValue=''}});
  addEventListener('pagehide',solta); document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')solta(); else R.viraDia()});
  addEventListener('focus',function(){R.viraDia()}); setInterval(function(){R.viraDia(); if(PEND)redesenha()},15000);
  document.addEventListener('focusout',function(){if(PEND)setTimeout(function(){if(PEND)redesenha()},1000)});
  if(MAU){mEstragado(); guardaMau().catch(function(){MAU.ok=false; erro('Não consegui guardar o texto à parte. Baixe o texto estragado antes de continuar.')}); return}
  var rec=null; try{rec=sessionStorage.getItem('easy-psico-recado');sessionStorage.removeItem('easy-psico-recado')}catch(e){} if(rec)aviso(rec,'',9000);
  redeAbre().then(function(q){ if(q)aviso('O navegador fechou de repente da última vez. Recuperei o que você tinha feito até '+q+'.','',15000);
  if(ARQ){var F=ARQ;ARQ=null; importa(F).then(contaImporta).catch(function(e){aviso(e.message,'<button data-cx="guardar">Guardar cópia</button>',12000)})}
  else if(R.modo()==='meus'){ todas().then(function(l){var h=R.iso(new Date()); if(!l.some(function(x){return x.motivo==='dia'&&R.iso(new Date(x.em))===h}))return guarda('dia',K_MEUS,JSON.stringify(R.dados()),R.dados())}).catch(function(){}); if(/^app-/.test(R.UI.route))setTimeout(lembra,1500)} })
}
/* arquivo escolhido à mão */
function entra(F){return importa(F).then(function(r){ if(!r)return; if(R.modo()==='meus')contaImporta(r); else{try{sessionStorage.setItem('easy-psico-recado','Dados do Controle Único juntados: '+(resumo(r)||'nada novo')+'.')}catch(e){} poe(K_MODO,'meus');recarrega()}}).catch(function(e){aviso(e.message,'',9000)})}
/* ---------- a volta (js/volta.js) ----------
   o que foi mudado só aqui desde a última leitura F; null sem base de confiança (aí nada se manda) */
C.soAqui=function(F){ if(PRESO||MAU||FALHA||R.modo()!=='meus')return null; R.guarda(); var j=junta(R.dados(),jparse(ls(K_BASE)),confere(JSON.parse(JSON.stringify(F)),true),R.iso(new Date())); return j.temBase?j.so:null};
/* depois de gravar lá: a base passa a dizer o que F (a leitura nova) diz. linhas: {l:id daqui, k, f:registro de F ou null (tira a linha), g:só estes campos};
   somem: sessões de F que aqui já são outra (a de onde a remarcada saiu): [{f,pid}] */
C.anota=function(linhas,somem){ var B=jparse(ls(K_BASE)); if(!B||B.v!==1)return false; var idx={};
  LISTAS.forEach(function(k){idx[k]={}; (B[k]||[]).forEach(function(l){if(l[0])idx[k][l[0]]=l})});
  linhas.forEach(function(x){ var v=idx[x.k][x.l], n;
    if(x.f){ n=linha(x.k,x.l,x.f,x.pid); if(v&&x.g){ var a=dalinha(x.k,v), d=dalinha(x.k,n); x.g.forEach(function(c){a[c]=d[c]}); n=[x.l]; if(x.k==='sess')n.push(a._p); CAMPOS[x.k].forEach(function(c){n.push(a[c])}); while(n.length>1&&n[n.length-1]==='')n.pop() } }
    if(v)B[x.k].splice(B[x.k].indexOf(v),1); delete idx[x.k][x.l]; if(n){B[x.k].push(n); idx[x.k][x.l]=n} });
  (somem||[]).forEach(function(x){ B.sess=B.sess.filter(function(l){return l[0]!==0||l[1]!==x.pid||l[2]!==x.f.date||l[3]!==x.f.hora}); if(!x.tira)B.sess.push(linha('sess',0,x.f,x.pid)) });
  return poe(K_BASE,JSON.stringify(B))&&C.grava(K_MEUS,R.dados())};
C.redesenha=function(){redesenha()};
C.acompanha=function(F){ return redeAbre().then(function(){return acompanha(F)}) };
function acompanha(F){ if(PRESO||MAU||FALHA)return Promise.reject(new Error('Não juntei o Controle Único: os dados daqui não estão sendo salvos.')); if(R.modo()!=='meus')return entra(F);
  return importa(F,true).then(function(r){ if(!r||r.nada)return r; ULT=r; var t=resumo(r); if(t&&!editando())aviso('Do Controle Único: '+t+'.',r.dif.length?'<button data-cx="dif">Ver diferenças</button>':'',6000); return r})};
C.escolhido=function(texto){var F; try{F=JSON.parse(texto)}catch(e){aviso('Não consegui ler o arquivo. Baixe o arquivo de novo no Controle Único e escolha outra vez.','',6000);return}
  if(F&&F.app==='easy-psico'){aviso('Esta é uma cópia do Easy Psico. Use "Restaurar cópia".','<button data-cx="restaurar">Restaurar cópia</button>',9000);return}
  if(!F||F.fonte!=='controle-unico'){aviso('Este arquivo não veio do Controle Único. Escolha o que foi baixado de lá.','',6000);return}
  var at=R.modo()==='meus'?R.dados():le(K_MEUS).ok, em=at&&at.meus&&at.meus.em;
  if(em&&maisNovo(em,F.em)){ESPERA=F; jan('Este arquivo é mais antigo','Ele é de '+quandoT(F.em)+'. O último que entrou é de '+quandoT(em)+'.','<section><p>Juntar pode trazer de volta informação que já mudou.</p><div class="btnrow"><button class="btn pri" data-act="close">Não juntar</button><button class="btn" data-cx="antigo">Juntar mesmo assim</button></div></section>');return}
  entra(F)};
C.junta=junta; C.baseDe=baseDe; C.confere=confere; C.leCopia=leCopia; C.dif=dif; C.foto=foto; C.volta=volta; C.leva=leva;
window.RastroCopia=C;
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',liga); else setTimeout(liga,0)}
})();
