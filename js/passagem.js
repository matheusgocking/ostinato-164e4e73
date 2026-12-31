/* Passagem dos dados do endereço antigo (arquivo) para o novo, 30/12/2026.
   O novo é o link público, onde a ligação com o Controle Único funciona. O endereço só deste computador (Abrir/easy-psico.py)
   serve igual: basta trocar a linha NOVO.
   Aberto como arquivo, qualquer outra página do disco lê e apaga o que está guardado; no endereço próprio, não.
   Este arquivo serve aos dois lados. O antigo lê tudo, manda peça por peça e confere a assinatura (SHA-256) do que o novo
   gravou e releu. Nada é apagado no antigo sem um pedido separado, depois da conferência. */
(function(){
"use strict";
var LINK=['https://matheusgocking.github.io','/ostinato-164e4e73/'], LOCAL=['http://127.0.0.1:47319','/'], PARA=LINK, NOVO=PARA[0], K_FOI='easy-psico-mudou', K_MEUS='ostinato-meus-dados-v1', PREF=/^(ostinato-|rastro-|easy-psico-)/;
/* as gavetas do app, com a versão e o desenho de cada uma (iguais aos de copia.js, gravacao.js, lousa.js e chamada-motor.js) */
var GAV={'easy-psico-copias':{c:{keyPath:'id',autoIncrement:true}},'easy-psico-gravacao':{g:{keyPath:'id'},a:{keyPath:'k',autoIncrement:true,ix:'g'},m:{keyPath:'u'}},'easy-psico-figuras':{f:{keyPath:'k'}},'easy-psico-salas':{k:{keyPath:'imp'}}};
function abreG(n){return new Promise(function(ok,no){var q=indexedDB.open(n,1);q.onupgradeneeded=function(){Object.keys(GAV[n]).forEach(function(s){var o=GAV[n][s],a={keyPath:o.keyPath};if(o.autoIncrement)a.autoIncrement=true;var l=q.result.createObjectStore(s,a);if(o.ix)l.createIndex(o.ix,o.ix)})};q.onsuccess=function(){ok(q.result)};q.onerror=function(){no(q.error)};q.onblocked=function(){no(new Error('Feche as outras abas do Easy Psico e tente de novo.'))}})}
function faz(n,s,modo,f){return abreG(n).then(function(d){return new Promise(function(ok,no){var t=d.transaction(s,modo),r=f(t.objectStore(s));t.oncomplete=function(){d.close();ok(r&&r.result)};t.onerror=t.onabort=function(){d.close();no(t.error||new Error('Não coube na memória do navegador.'))}})})}
function lojas(){var l=[];Object.keys(GAV).forEach(function(n){Object.keys(GAV[n]).forEach(function(s){l.push([n,s])})});return l}
function fila(l,f){return l.reduce(function(p,x){return p.then(function(){return f(x)})},Promise.resolve())}
/* a lista de tudo o que há para levar: [tipo, gaveta, loja, chave] */
function indice(){var l=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(PREF.test(k)&&k!==K_FOI)l.push(['ls','','',k])}l.sort(function(a,b){return a[3]<b[3]?-1:1});
  return fila(lojas(),function(x){return faz(x[0],x[1],'readonly',function(s){return s.getAllKeys()}).then(function(ks){ks.forEach(function(k){l.push(['g',x[0],x[1],k])})})}).then(function(){return l})}
function le(x){return x[0]==='ls'?Promise.resolve(localStorage.getItem(x[3])):faz(x[1],x[2],'readonly',function(s){return s.get(x[3])})}
function poe(x,v){if(x[0]==='ls'){if(!PREF.test(x[3])||typeof v!=='string')return Promise.reject(new Error('Veio um item que não é do Easy Psico.'));try{localStorage.setItem(x[3],v)}catch(e){return Promise.reject(new Error('Não coube na memória do navegador.'))}return Promise.resolve()}
  if(!GAV[x[1]]||!GAV[x[1]][x[2]])return Promise.reject(new Error('Veio um item que não é do Easy Psico.'));return faz(x[1],x[2],'readwrite',function(s){return s.put(v)})}
/* assinatura do conteúdo, igual dos dois lados: chaves em ordem, áudio pelos bytes, chave da sala pela parte pública e por um teste de uso */
function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return ('0'+x.toString(16)).slice(-2)}).join('')}
function sha(b){return crypto.subtle.digest('SHA-256',b).then(hex)}
function plano(v){
  if(v===undefined)return Promise.resolve('nada');if(v===null||typeof v==='string'||typeof v==='boolean')return Promise.resolve(JSON.stringify(v));if(typeof v==='number')return Promise.resolve('n'+String(v));
  if(v instanceof Date)return Promise.resolve('d'+v.getTime());
  if(v instanceof Blob)return v.arrayBuffer().then(sha).then(function(h){return 'b'+v.type+h});
  if(v instanceof ArrayBuffer||ArrayBuffer.isView(v))return sha(v).then(function(h){return 'a'+h});
  if(v instanceof CryptoKey)return v.type==='public'?crypto.subtle.exportKey('raw',v).then(function(r){return 'k'+hex(r)}):Promise.resolve('k'+v.type+JSON.stringify(v.algorithm)+v.usages.join());
  if(Array.isArray(v))return Promise.all(v.map(plano)).then(function(l){return '['+l.join(',')+']'});
  var ks=Object.keys(v).sort();return Promise.all(ks.map(function(k){return plano(v[k])})).then(function(l){return '{'+l.map(function(t,i){return JSON.stringify(ks[i])+':'+t}).join(',')+'}'})}
function assina(x){return le(x).then(function(v){var par=v&&v.s instanceof CryptoKey&&v.p instanceof CryptoKey,al=par&&{name:'ECDSA',hash:'SHA-256'},m=new TextEncoder().encode('prova');
  return (par?crypto.subtle.sign(al,v.s,m).then(function(a){return crypto.subtle.verify(al,v.p,a,m)}):Promise.resolve(true)).then(function(ok){return ok?plano(v):'chave que não funciona'})}).then(function(t){return sha(new TextEncoder().encode(t))})}
function limpa(){var l=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(PREF.test(k)&&k!==K_FOI)l.push(k)}l.forEach(function(k){localStorage.removeItem(k)});try{indexedDB.deleteDatabase('easy-psico-rede')}catch(e){}return fila(lojas(),function(x){return faz(x[0],x[1],'readwrite',function(s){return s.clear()})})}
function contaDe(t){var d=null;try{d=JSON.parse(t)}catch(e){}return d&&Array.isArray(d.pac)?[d.pac.length,d.sess.length]:[0,0]}
function plural(n,a,b){return n.toLocaleString('pt-BR')+' '+(n===1?a:b)}
function frase(c,n){return plural(c[0],'paciente','pacientes')+', '+plural(c[1],'sessão','sessões')+' e '+plural(n,'item guardado','itens guardados')}

/* ---------- lado novo: a página passagem.html ---------- */
var cx=document.getElementById('pas');
if(cx){(function(){
  var DE=window.opener,FASE='espera',TOT=0,VEIO=[],T=null,C0=null;
  function diz(t,sub,bt){cx.innerHTML='<h1></h1><p></p><div class="btnrow"></div>';cx.children[0].textContent=t;cx.children[1].textContent=sub;(bt||[]).forEach(function(b){var e=document.createElement('button');e.className='btn'+(b[2]?' pri':'');e.textContent=b[0];e.onclick=b[1];cx.children[2].appendChild(e)})}
  function manda(o){DE.postMessage(o,'*')} /* daqui só saem avisos e assinaturas, nunca dado de paciente */
  /* a janela de lá pode não ser o Easy Psico: os dados passam pela mesma conferência de uma cópia restaurada, que tira código escondido em texto */
  function dados(grava){[K_MEUS,'rastro-demo-v6'].forEach(function(k){var t=localStorage.getItem(k);if(!t)return;var d=window.RastroCopia.confere(JSON.parse(t));if(grava)localStorage.setItem(k,JSON.stringify(d))})}
  function vai(){location.replace('index.html')}
  function falha(m){if(FASE==='fim')return;var sujo=FASE==='traz';FASE='fim';clearTimeout(T);(sujo?limpa():Promise.resolve()).catch(function(){}).then(function(){diz('A passagem parou',m+' Nada mudou no endereço antigo.',[['Fechar',function(){window.close()}]]);manda({ep:'falha',m:m})})}
  function relogio(){clearTimeout(T);T=setTimeout(function(){falha('A outra janela parou de responder.')},60000)}
  if(!DE||location.origin!==LINK[0]&&location.origin!==LOCAL[0]){diz('Abra pelo endereço antigo','A passagem começa no Easy Psico que você já usa, em "Mudar para o endereço novo".',[['Abrir o Easy Psico',vai,1]]);return}
  if(localStorage.getItem(K_MEUS)){diz('Aqui já há dados','Este endereço já tem os seus dados, e a passagem não troca o que está aqui. Para trazer algo do antigo, use Guardar cópia lá e Restaurar cópia aqui.',[['Abrir o Easy Psico',vai,1]]);manda({ep:'falha',m:'O endereço novo já tem dados.'});return}
  addEventListener('message',function(ev){if(ev.source!==DE||ev.origin!=='null'&&ev.origin!=='file://'||!ev.data||FASE==='fim')return;var d=ev.data;
    if(d.ep==='inicio'&&FASE==='espera'){FASE='pergunta';TOT=d.n;C0=d.c;
      diz('Trazer os dados para cá?','A outra janela quer mandar '+frase(d.c,d.n)+'. Continue só se foi você que pediu a mudança.',[['Trazer para cá',function(){FASE='traz';relogio();diz('Trazendo os dados','Deixe as duas janelas abertas.');limpa().then(function(){manda({ep:'aceito'})},function(e){falha(e.message)})},1],['Cancelar',function(){falha('Você cancelou.')}]])}
    else if(d.ep==='item'&&FASE==='traz'){relogio();poe(d.x,d.v).then(function(){VEIO.push(d.x);manda({ep:'veio',i:d.i})},function(e){falha(e.message)})}
    else if(d.ep==='confere'&&FASE==='traz'){relogio();try{dados()}catch(e){falha('Os dados que chegaram estão estragados.');return}var h=[];indice().then(function(l){return fila(l,function(x){return assina(x).then(function(a){h.push([JSON.stringify(x),a])})})}).then(function(){manda({ep:'assinaturas',h:h})},function(e){falha(e.message)})}
    else if(d.ep==='certo'&&FASE==='traz'){try{dados(true)}catch(e){falha('Os dados que chegaram estão estragados.');return}FASE='fim';clearTimeout(T);diz('Tudo passou e foi conferido',frase(C0,TOT)+'. Daqui em diante, abra o Easy Psico por este endereço.',[['Abrir o Easy Psico',vai,1]])}
    else if(d.ep==='falha')falha(d.m)});
  diz('Esperando a outra janela','Deixe as duas abertas.');manda({ep:'pronto'})})();return}

/* ---------- lado antigo: dentro do app, aberto como arquivo ---------- */
var R=window.Rastro;if(!R||location.protocol!=='file:')return;
var ACT=R.ACT,J=null;
function foi(){try{return localStorage.getItem(K_FOI)}catch(e){return null}}
function jan(t,sub,corpo,preso){R.openModal({k:'pas',preso:!!preso,html:function(){return (preso?'<header><div><h3>'+t+'</h3>'+(sub?'<p>'+sub+'</p>':'')+'</div></header>':R.hdr(t,sub))+'<section>'+corpo+'</section>'}})}
function copiaDeHoje(){var c=localStorage.getItem('ostinato-copia-em');return !!c&&R.iso(new Date(c))===R.iso(new Date())}
function ocupado(){var G=window.RastroGravacao;return document.getElementById('ss')?'Saia da sessão aberta antes de mudar.':G&&G.estado&&G.estado()!=='fora'?'Pare a gravação antes de mudar.':''}
function pede(){var c=copiaDeHoje(),o=ocupado();
  jan('Mudar para o endereço novo','','<p>Aberto como arquivo, qualquer outra página deste computador consegue ler e apagar seus dados. No endereço novo, só o Easy Psico alcança.</p><p>Tudo vai junto: pacientes, prontuários, cadernos, cópias, gravações e ajustes. Cada item é conferido, e nada é apagado daqui.</p>'
    +(o?'<p class="err" role="alert">'+o+'</p>':c?'':'<p><b>Antes, guarde uma cópia de hoje.</b></p>')+'<p class="err" id="pas-e" role="alert" hidden></p><div class="btnrow">'+(o?'':c?'<button class="btn pri" data-act="pas-vai">Abrir o endereço novo</button>':'<button class="btn pri" data-act="cx-guardar">Guardar cópia</button>')+'<button class="btn" data-act="close">Agora não</button></div>')}
function erro(t){var e=document.getElementById('pas-e');if(e){e.textContent=t;e.hidden=false}else R.toast(t)}
function para(m){if(!J)return;var j=J;J=null;clearTimeout(j.t);removeEventListener('message',j.f);try{j.w.postMessage({ep:'falha',m:m},NOVO)}catch(e){}jan('A passagem parou','','<p>'+R.escH(m)+' Seus dados continuam aqui, como estavam.</p><div class="btnrow"><button class="btn pri" data-act="pas">Tentar de novo</button><button class="btn" data-act="close">Fechar</button></div>')}
function manda(o){J.w.postMessage(o,NOVO)}
function anda(){jan('Mudando de endereço','','<p id="pas-n" role="status">Continue na janela nova.</p>',true)}
ACT['pas']=pede;
ACT['pas-vai']=function(){if(ocupado())return pede();if(R.solta)R.solta();R.guarda();
  var w=window.open(NOVO+PARA[1]+'passagem.html','_blank');if(!w)return erro('O navegador não deixou abrir a janela. Permita e tente de novo.');
  var L=[],i=-1;function prox(){i++;var n=document.getElementById('pas-n');if(n)n.textContent=i<L.length?'Passando '+(i+1)+' de '+L.length+'.':'Conferindo item por item.';
    if(i>=L.length)return manda({ep:'confere'});le(L[i]).then(function(v){if(J)manda({ep:'item',i:i,x:L[i],v:v})}).catch(function(e){para('Um item não pôde ser lido.')})}
  J={w:w,t:setTimeout(function(){J=null;removeEventListener('message',ouve);erro('O endereço novo não respondeu. Confira a internet e tente de novo.')},6000),f:ouve};
  function ouve(ev){if(!J||ev.source!==w||ev.origin!==NOVO||!ev.data)return;var d=ev.data;
    if(d.ep==='pronto'){clearTimeout(J.t);anda();indice().then(function(l){L=l;manda({ep:'inicio',n:l.length,c:contaDe(localStorage.getItem(K_MEUS))})}).catch(function(e){para('Não consegui ler tudo o que está guardado.')})}
    else if(d.ep==='aceito'&&i<0)prox();
    else if(d.ep==='veio'&&d.i===i)prox();
    else if(d.ep==='falha')para(String(d.m||'A outra janela parou.').slice(0,200));
    else if(d.ep==='assinaturas'&&i>=L.length)confere(d.h,L)}
  addEventListener('message',ouve)};
/* relê o que está aqui e compara com o que o novo gravou: mesma lista, mesmas assinaturas */
function confere(h,L){var la={},dif=0;h.forEach(function(x){la[x[0]]=x[1]});
  indice().then(function(ag){if(JSON.stringify(ag)!==JSON.stringify(L)||h.length!==L.length)dif++;return fila(ag,function(x){return assina(x).then(function(a){if(la[JSON.stringify(x)]!==a)dif++})})}).then(function(){if(!J)return;
    if(dif)return para('A conferência achou diferença entre os dois lados.');
    var q=new Date().toISOString();try{localStorage.setItem(K_FOI,q)}catch(e){return para('Não consegui marcar a mudança aqui.')}
    manda({ep:'certo'});removeEventListener('message',J.f);J=null;mudou(L.length)}).catch(function(){para('Não consegui conferir tudo.')})}
function mudou(n){jan('Seus dados estão no endereço novo',n?plural(n,'item conferido','itens conferidos')+', todos iguais.':'Desde '+R.dmy(R.iso(new Date(foi())))+'.','<p>O que você escrever aqui não vai para lá. Use só o endereço novo.</p><p class="err" id="pas-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" data-act="pas-abre">Abrir o endereço novo</button><button class="btn" data-act="pas-apaga">Apagar os dados daqui</button><button class="btn" data-act="pas-fica">Voltar a usar este</button></div>',true)}
ACT['pas-abre']=function(){window.open(NOVO+PARA[1]+'index.html')};
ACT['pas-fica']=function(){localStorage.removeItem(K_FOI);location.reload()};
ACT['pas-apaga']=function(){jan('Apagar os dados deste endereço?','Não dá para desfazer.','<p>Antes, abra o endereço novo e veja se está tudo lá. Os dados de lá e as cópias que você baixou não mudam.</p><p class="err" id="pas-e" role="alert" hidden></p><div class="btnrow"><button class="btn danger" data-act="pas-apaga2">Já conferi, apagar daqui</button><button class="btn pri" data-act="pas-volta">Cancelar</button></div>',true)};
ACT['pas-volta']=function(){mudou(0)};
ACT['pas-apaga2']=function(){if(!foi())return;R.gravar=function(){};limpa().then(function(){location.reload()},function(e){erro('Não consegui apagar tudo. Feche as outras abas do Easy Psico e tente de novo.')})};
window.RastroPassagem={mudou:foi};
function menu(){var r=document.getElementById('cx-g');if(r&&R.modo()==='meus'&&!foi()&&!document.querySelector('.rail [data-act="pas"]'))r.insertAdjacentHTML('afterend','<button class="link" data-act="pas">Mudar para o endereço novo</button>')}
if(document.readyState==='complete')setTimeout(menu,0);else addEventListener('load',function(){setTimeout(menu,0)});
if(foi())mudou(0);
})();
