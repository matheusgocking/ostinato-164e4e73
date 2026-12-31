/* Gravação, ditado e transcrição (24/12/2026).
   Regra de tudo aqui: o áudio nunca sai deste computador, e nada entra sozinho no prontuário.
   Onde cada coisa fica:
   - IndexedDB "easy-psico-gravacao" (a gaveta maior do navegador): 'a' o áudio em pedaços de 3 segundos, 'g' a ficha de
     cada gravação com a transcrição, 'm' os arquivos do programa que transcreve. Nada disso vai na cópia em .json;
   - S (vai na cópia): p.cg, os consentimentos do paciente; s.gr, os códigos das gravações da sessão; s.dit, o texto ditado.
   Gravar a sessão exige consentimento por escrito (Res. CFP 13/2022, art. 11). O ditado é só a voz do psicólogo.
   Se o aviso de "gravando" sair da tela, a gravação para.
   O que foi retirado fica anotado também fora de S (chave dos dados + "-ret"): restaurar uma cópia de antes, juntar ou
   ter outra janela aberta não traz de volta um consentimento retirado. */
(function(){
"use strict";
var R=window.Rastro; if(!R)return; var ACT=R.ACT, escH=R.escH, dm=R.dm, dmy=R.dmy, pad=R.pad;
var DIA=864e5, PARTE=5*60, PEDACO=3000, K_MOD='ostinato-grav-modelo', K_VEL='ostinato-grav-vel';
var CACHE=new Map(), OUV=[], REC=null, TR=null, BX=null, TOCA=null;
function ls(k){try{return localStorage.getItem(k)}catch(e){return null}}
function poeLs(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
function mm(s){s=Math.max(0,Math.round(s)); var h=Math.floor(s/3600), m=Math.floor(s/60)%60; return (h?h+':'+pad(m):String(m))+':'+pad(s%60)}
function mb(b){return b<1e5?'menos de 1 MB':(b<1e7?(b/1e6).toFixed(1).replace('.',','):String(Math.round(b/1e6)))+' MB'}
function dur(s){return s<60?R.plural(Math.max(1,Math.round(s)),'segundo','segundos'):R.plural(Math.round(s/60),'minuto','minutos')}
function hojeISO(){return R.iso(new Date())}
function primeiro(p){return p.tipo==='Casal'?p.nome:p.nome.split(' ')[0]}
function id(i){return document.getElementById(i)}

/* ---------- a gaveta ---------- */
var DB=null;
function db(){ if(DB)return DB; DB=new Promise(function(ok,no){ if(!window.indexedDB){no(new Error('Este navegador não guarda áudio.'));return}
    var q=indexedDB.open('easy-psico-gravacao',1);
    q.onupgradeneeded=function(){var d=q.result; d.createObjectStore('g',{keyPath:'id'}); d.createObjectStore('a',{keyPath:'k',autoIncrement:true}).createIndex('g','g'); d.createObjectStore('m',{keyPath:'u'})};
    q.onsuccess=function(){q.result.onversionchange=function(){q.result.close();DB=null}; ok(q.result)}; q.onerror=function(){no(q.error)}}); DB.catch(function(){DB=null}); return DB}
function tx(l,modo,f){return db().then(function(d){return new Promise(function(ok,no){var t=d.transaction(l,modo), r=f(t.objectStore(l)); t.oncomplete=function(){ok(r&&r.result)}; t.onerror=t.onabort=function(){no(t.error||new Error('Não coube na memória do navegador.'))}})})}
/* gravação já apagada: nada que ainda estava a caminho (pedaço, transcrição) volta para a gaveta */
var MORTAS={};
function poeG(g){if(MORTAS[g.id])return Promise.resolve(); CACHE.set(g.id,g); return tx('g','readwrite',function(s){return s.put(g)})}
function pedacos(gid){return tx('a','readonly',function(s){return s.index('g').getAll(gid)})}
function tiraPedacos(gid){return tx('a','readwrite',function(s){var q=s.index('g').openKeyCursor(IDBKeyRange.only(gid)); q.onsuccess=function(){var c=q.result; if(c){s.delete(c.primaryKey);c.continue()}}})}
function leTudo(){return tx('g','readonly',function(s){return s.getAll()}).then(function(l){ var antes=CACHE; CACHE=new Map(); (l||[]).forEach(function(g){var v=antes.get(g.id); CACHE.set(g.id,(REC&&REC.g.id===g.id)||(TR&&TR.g.id===g.id)?v:g)}) })}
function gravando(){return !!(REC&&REC.t&&REC.g.tipo==='sessao')}
function estado(){return !REC||REC.g.tipo!=='sessao'?'fora':REC.t?'gravando':'pausada'}
/* o aviso na página do paciente: vai direto, sem depender do que a chamada lembra de ter mandado */
function dizCham(){var C=window.RastroChamada; try{if(C&&C.avisa)C.avisa({grava:gravando(),estado:estado()})}catch(e){}}
function avisa(sid){OUV.forEach(function(f){try{f(sid)}catch(e){}}); dizCham(); desenha()}

/* ---------- a gravação e a sessão ----------
   A sessão guarda o código sorteado da gravação (s.gr). O número da sessão não serve: depois de restaurar uma cópia
   antiga, o mesmo número pode virar a sessão de outra pessoa. */
function codigos(s){return s&&Array.isArray(s.gr)?s.gr:[]}
function daSessao(s,tipo){return codigos(s).map(function(x){return CACHE.get(x)}).filter(function(g){return g&&(!tipo||g.tipo===tipo)})}
/* a que ficou sem sessão é da pessoa pelo código do consentimento; o número do paciente sozinho pode ter mudado de dono */
function doPaciente(p){var ja={}, l=[], cs=consDe(p).map(function(c){return c.id}).filter(Boolean); R.sessDe(p.id).forEach(function(s){daSessao(s,'sessao').forEach(function(g){ja[g.id]=1;l.push(g)})});
  CACHE.forEach(function(g){if(!ja[g.id]&&g.tipo==='sessao'&&g.modo===R.modo()&&(cs.indexOf(g.cg)>=0||(g.pid===p.id&&(g.nome===p.nome||(!!g.cod&&g.cod===p.cod)))))l.push(g)}); return l.sort(function(a,b){return b.ini-a.ini})}
function sessDe(g){return R.dados().sess.filter(function(s){return codigos(s).indexOf(g.id)>=0})[0]}
function solta(g){var s=sessDe(g); if(s){s.gr=s.gr.filter(function(x){return x!==g.id}); if(!s.gr.length)delete s.gr; R.guarda()}}
function apagaSom(g){if(TOCA&&TOCA.gid===g.id)cala(); if(TR&&TR.g.id===g.id)paraTr(); ABERTAS=ABERTAS.filter(function(x){return x.g!==g.id}); return tiraPedacos(g.id).then(function(){g.som=false;g.bytes=0;g.apag=new Date().toISOString();return poeG(g)})}
function apagaTudo(g){MORTAS[g.id]=1; if(TOCA&&TOCA.gid===g.id)cala(); ABERTAS=ABERTAS.filter(function(x){return x.g!==g.id}); if(TR&&TR.g.id===g.id)paraTr();
  return tiraPedacos(g.id).then(function(){return tx('g','readwrite',function(s){return s.delete(g.id)})}).then(function(){CACHE.delete(g.id);solta(g);avisa(g.sid)})}
/* prazo vencido apaga o áudio; gravação cortada por recarregar a página fica marcada, com o que já estava guardado */
function varre(){var ag=Date.now(), n=0, l=[]; CACHE.forEach(function(g){ if(REC&&REC.g.id===g.id)return;
    if(g.est==='gravando'&&ag-g.bat>20000){g.est='interrompida';l.push(poeG(g))}
    if(g.som&&g.ate&&ag>g.ate&&g.est!=='gravando'){n++;l.push(apagaSom(g))}});
  return Promise.all(l).then(function(){if(n){R.toast(R.plural(n,'áudio venceu o prazo e foi apagado','áudios venceram o prazo e foram apagados')+'.')} if(l.length)avisa()})}

/* ---------- consentimento ----------
   p.cg guarda todos, na ordem; vale o último, se não foi retirado e se ainda serve para quem está em atendimento. */
var GUARDA=[['conf','Até eu conferir a transcrição, no máximo 30 dias',30],['30','30 dias',30],['90','90 dias',90],['5a','5 anos, o prazo do registro documental',1826]];
var FIM='Apoiar o registro da sessão no prontuário e a condução do atendimento.';
function guardaDe(k){return GUARDA.filter(function(x){return x[0]===k})[0]}
function tipoC(p){var i=R.idadeDe(R.nascDe(p)); if(p.tipo==='Casal')return 'casal';
  if(i!==''&&i>=0&&(p.tipo==='Adolescente'||p.tipo==='Criança'))return i<18?'menor':'adulto'; return p.tipo==='Adolescente'||p.tipo==='Criança'||(R.modo()==='meus'&&i!==''&&i<18)?'menor':'adulto'}
function quemDeve(p){var t=tipoC(p), r=String(p.resp||'').split(',')[0].trim();
  if(t==='casal'){var a=r.split(/\s+e\s+/); if(a.length!==2)a=p.nome.split(/\s+e\s+/); return [{r:'Primeira pessoa do casal',n:a[0]||''},{r:'Segunda pessoa do casal',n:a[1]||''}]}
  return t==='menor'?[{r:'Responsável por '+p.nome.split(' ')[0],n:r}]:[{r:'Quem consentiu',n:p.nome}]}
function consDe(p){return Array.isArray(p.cg)?p.cg.filter(function(c){return c&&typeof c==='object'}):[]}
/* as retiradas: {código do consentimento: quando}. RM é a mesma lista, só na memória, para quando o navegador não guarda */
var RT={k:null,t:null,m:{}}, RM=Object.create(null);
function kRet(){return R.chave()+'-ret'}
function retirados(){var k=kRet(), t=ls(k); if(t!==RT.t||k!==RT.k){var m=null; try{m=JSON.parse(t||'{}')}catch(e){} RT={k:k,t:t,m:Object.assign(Object.create(null),m&&typeof m==='object'?m:{})}} return RT.m}
function retDe(c){return String(c.ret||(c.id&&(retirados()[c.id]||RM[c.id]))||'')}
function retirado(cid){return !!cid&&!!(retirados()[cid]||RM[cid])}
/* anota os retirados destes pacientes e os anteriores a eles: senão, uma cópia mais antiga traria de volta o que veio antes.
   Devolve a lista toda, com .foi=false se ela não coube no navegador */
function anota(ps,k){var m; k=k||kRet(); try{m=JSON.parse(ls(k)||'{}')}catch(e){} m=Object.assign(Object.create(null),m&&typeof m==='object'?m:{}); var novo=false;
  ps.forEach(function(p){var l=consDe(p), n=-1; l.forEach(function(c,i){if(c.ret)n=i}); for(var i=0;i<=n;i++){var c=l[i]; if(c.id&&!m[c.id]){m[c.id]=String(c.ret||l[n].ret); if(k===kRet())RM[c.id]=m[c.id]; novo=true}}});
  return {m:m,foi:!novo||poeLs(k,JSON.stringify(m))}}
/* antes de restaurar: o que foi retirado até agora vale também para os dados da cópia */
function naCopia(chave,agora,copia){var m=anota(agora?agora.pac:[],chave+'-ret').m; copia.pac.forEach(function(p){consDe(p).forEach(function(c){if(!c.ret&&c.id&&m[c.id])c.ret=m[c.id]})})}
/* marca em S o que está na lista, para a gravação em curso e apaga o que sobrou dela e das outras */
function reaplica(){ var mud=false, ps=R.dados().pac; anota(ps); ps.forEach(function(p){consDe(p).forEach(function(c){if(!c.ret&&retirado(c.id)){c.ret=retDe(c);mud=true}})}); if(mud)R.guarda();
  return paraRetirada().then(leTudo).then(function(){var l=[]; CACHE.forEach(function(g){if(g.tipo==='sessao'&&g.modo===R.modo()&&retirado(g.cg)&&!(REC&&REC.g.id===g.id))l.push(g)}); return Promise.all(l.map(apagaTudo))}).then(desenha) }
function paraRetirada(){ if(!REC||REC.g.tipo!=='sessao'||!retirado(REC.g.cg))return Promise.resolve(); var sid=REC.g.sid, diz=function(t){naSessao.diz={sid:sid,t:t}; desenha()}; /* fica na barra: um recado que some poderia passar batido no meio da sessão */
  return para().then(function(g){return g&&apagaTudo(g)}).then(function(){diz('O consentimento foi retirado. A gravação parou e foi apagada.')},function(){diz('O consentimento foi retirado e a gravação parou, mas o áudio não foi apagado. Abra "Espaço usado", na ficha, e apague.')}) }
function ativo(p){var l=consDe(p), c=l[l.length-1]; return c&&c.id&&/^\d{4}-\d\d-\d\d$/.test(c.em)&&!retDe(c)&&Array.isArray(c.quem)&&c.quem.length&&guardaDe(c.guarda)?c:null}
/* {ok, c} ou {ok:false, pq: a explicação na tela} */
function vale(p){var c=ativo(p), t=tipoC(p), l=consDe(p), u=l[l.length-1];
  if(!c)return {ok:false,pq:u&&retDe(u)?'O consentimento foi retirado em '+dmy(retDe(u).slice(0,10))+'. Para voltar a gravar, é preciso um novo, por escrito.':'Para gravar a sessão é preciso antes o consentimento por escrito de '+(t==='casal'?'cada pessoa do casal':t==='menor'?'um responsável por '+primeiro(p):primeiro(p))+'.'};
  if(c.tp!==t)return {ok:false,pq:t==='adulto'?primeiro(p)+' já é maior de idade: agora o consentimento é da própria pessoa.':'O cadastro mudou depois do consentimento. Ele precisa ser refeito.'};
  if(t==='menor'&&c.men===false)return {ok:false,pq:'Falta a concordância de '+primeiro(p)+'. Sem ela, a sessão não é gravada.'};
  if(c.em>hojeISO())return {ok:false,pq:'O consentimento está com data futura.'};
  return {ok:true,c:c}}
function nomesDe(c){var l=c.quem.map(function(x){return x.n}); return l.length>1?l.slice(0,-1).join(', ')+' e '+l[l.length-1]:l[0]}
function termo(p,v){var t=tipoC(p), n=v.nomes.map(function(x){return x||'______________________________'}), g=guardaDe(v.guarda), eu=R.eu();
  var som=v.guarda==='conf'?'O áudio é apagado assim que a transcrição for conferida e, no máximo, 30 dias depois da sessão.':v.guarda==='5a'?'O áudio fica guardado por 5 anos, prazo de guarda do registro documental, e depois é apagado.':g?'O áudio é apagado '+g[1]+' depois da sessão.':'O áudio fica guardado por ______________.';
  return 'Termo de consentimento para gravação das sessões\n\n'+(t==='casal'?'Nós, '+n.join(' e ')+', autorizamos':'Eu, '+n[0]+', autorizo'+(t==='menor'?', como responsável por '+p.nome+',':''))+' a gravação do áudio das sessões de psicoterapia'+(eu?' com '+eu:'')+', a partir de '+dmy(v.em||hojeISO())+'.\n\nFinalidade: '+(v.fim||FIM)+' O uso é só do psicólogo.\n\nComo funciona: o áudio é gravado e transformado em texto no computador do psicólogo, sem ser enviado para a internet. '+som+' A transcrição conferida fica com os registros do psicólogo, sob sigilo.\n\n'
    +(t==='casal'?'Podemos':'Posso')+' recusar sem nenhum prejuízo para o atendimento, pedir para pausar a gravação a qualquer momento e retirar este consentimento quando '+(t==='casal'?'quisermos':'eu quiser')+', falando com o psicólogo. Ao retirar, o áudio e a transcrição são apagados. O que já estiver no prontuário continua, porque o registro do atendimento é obrigatório.'
    +(t==='menor'?'\n\n'+p.nome.split(' ')[0]+' também foi informado(a) sobre a gravação, em linguagem adequada à idade, e concordou.':'')+'\n\nData: ____/____/________\n\n'+n.map(function(x){return '______________________________\n'+x}).join('\n\n')}

/* ---------- gravar ---------- */
function temAviso(){var e=REC&&id(REC.g.tipo==='dit'?'gr-dit':'gr-vivo'); return !!(e&&e.getClientRects().length)}
function chamada(){var C=window.RastroChamada; try{return C&&C.estado&&C.estado()==='ligada'?C:null}catch(e){return null}}
function agoraS(){return REC?REC.ac+(REC.t?(performance.now()-REC.t)/1000:0):0}
function soAudio(st){var a=st&&st.getAudioTracks?st.getAudioTracks().filter(function(t){return t.readyState==='live'}):[]; return a.length?new MediaStream(a):null}
/* de onde vem o som: com a chamada ligada, uma faixa para cada lado; sem ela, só o microfone.
   As faixas da chamada são as mesmas da chamada: quem fica no mudo lá, fica no mudo aqui. */
async function fontes(tipo){ var C=tipo==='sessao'&&chamada(), l=[];
  if(C){var a=soAudio(C.local()), b=soAudio(C.remoto()); if(a)l.push({f:'psi',st:a}); if(b)l.push({f:'pac',st:b}); if(l.length)return l}
  var st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}); return [{f:tipo==='dit'?'psi':'mic',st:st,meu:true}] }
function erroMic(e){return e&&e.name==='NotAllowedError'?'O navegador não deixou usar o microfone. Libere no cadeado ao lado do endereço e tente de novo.':e&&e.name==='NotFoundError'?'Nenhum microfone encontrado neste computador.':'Não deu para começar a gravar. '+(e&&e.message||'')}
function mede(l){ try{ if(!REC.ax)REC.ax=new AudioContext(); if(REC.nos)REC.nos.forEach(function(n){n.s.disconnect()});
    REC.nos=l.map(function(x){var s=REC.ax.createMediaStreamSource(x.st), a=REC.ax.createAnalyser(); a.fftSize=1024; s.connect(a); return {f:x.f,s:s,a:a,b:new Float32Array(1024)}}) }catch(e){REC.nos=null} }
function nivel(){ if(!REC||!REC.nos)return null; var m=0; REC.nos.forEach(function(n){ n.a.getFloatTimeDomainData(n.b); var s=0; for(var i=0;i<n.b.length;i++)s+=n.b[i]*n.b[i]; var v=Math.sqrt(s/n.b.length); if(v>m)m=v; if(v>.0008)n.em=performance.now() }); return m }
/* cada parte (5 minutos) é um arquivo inteiro: se uma estragar, as outras abrem. A nova começa antes de a velha parar. */
function novaParte(l){ var n=REC.n++, t0=agoraS(), velhos=REC.mr, mt=['audio/webm;codecs=opus','audio/webm','audio/mp4'].filter(function(x){return MediaRecorder.isTypeSupported(x)})[0]; REC.l=l; REC.pt=t0;
  REC.mr=l.map(function(x){ var r=new MediaRecorder(x.st,{mimeType:mt,audioBitsPerSecond:32000}), g=REC.g, eu=REC, i=0; g.partes.push({f:x.f,n:n,t:t0,mt:mt});
    if(g.faixas.indexOf(x.f)<0)g.faixas.push(x.f);
    r.ondataavailable=function(ev){ if(!ev.data||!ev.data.size||MORTAS[g.id])return; g.bytes+=ev.data.size; var o={g:g.id,f:x.f,n:n,i:i++,b:ev.data};
      eu.esp.push(tx('a','readwrite',function(s){return s.add(o)}).catch(function(e){ if(!eu.falhou){eu.falhou=true; para(); R.toast('A memória do navegador encheu e a gravação parou. O que foi gravado até aqui está guardado.')} }));
      g.bat=Date.now(); g.dur=Math.max(g.dur,REC===eu?agoraS():g.dur); eu.esp.push(poeG(g).catch(function(){})) };
    r.fim=new Promise(function(ok){r.onstop=ok}); eu.fins.push(r.fim); r.start(PEDACO); if(!REC.t)r.pause();
    x.st.getAudioTracks().forEach(function(t){t.onended=function(){ if(REC===eu&&REC.l===l)caiu(x) }}); return r });
  (velhos||[]).forEach(function(r){if(r.state!=='inactive')r.stop()}); mede(l) }
/* só volta sozinha se estava gravando na hora da queda: quem pausou à mão continua em pausa */
function caiu(x){ if(!REC||REC.semFonte)return; REC.volta=!!REC.t; REC.semFonte=true; REC.aviso=x.meu?'O microfone parou. A gravação está em pausa.':'O som da chamada parou. A gravação está em pausa.'; if(REC.t)pausa(true); else desenha() }
async function comeca(s,tipo){ if(REC||comeca.ja)return false; comeca.ja=true; liga(); var p=R.pac(s.pid), l;
  try{ var v=vale(p); if(tipo==='sessao'&&!v.ok){abreConsent(p,s.id);return false}
    if(!window.MediaRecorder||!navigator.mediaDevices)throw new Error('Este navegador não grava áudio.');
    await db(); l=await fontes(tipo); if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
    if(tipo==='sessao'&&(v=vale(p),!v.ok)){larga(l);return false}
    var dias=tipo==='dit'?7:guardaDe(v.c.guarda)[2], g={id:'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,10),modo:R.modo(),tipo:tipo,sid:s.id,pid:p.id,cod:p.cod||'',nome:p.nome,data:s.date,hora:s.hora,ini:Date.now(),est:'gravando',faixas:[],partes:[],falas:[],dur:0,bytes:0,bat:Date.now(),som:true,tr:'nao',ate:Date.now()+dias*DIA,cg:tipo==='sessao'?v.c.id:null,guarda:tipo==='sessao'?v.c.guarda:null};
    REC={g:g,n:0,ac:0,t:performance.now(),mr:null,esp:[],fins:[],ini:performance.now()}; await poeG(g); naSessao.diz=null;
    s.gr=(s.gr||[]).concat(g.id); R.guarda(); novaParte(l); REC.tk=setInterval(tique,250); document.documentElement.classList.add('gr-on'); REC.tit=document.title; avisa(s.id); return true
  }catch(e){ if(l)larga(l); if(REC){clearInterval(REC.tk);var g0=REC.g;REC=null;document.documentElement.classList.remove('gr-on');avisa(s.id);apagaTudo(g0).catch(function(){})} R.toast(erroMic(e)); return false }
  finally{comeca.ja=false} }
function larga(l){(l||[]).forEach(function(x){if(x.meu)x.st.getTracks().forEach(function(t){t.onended=null;t.stop()})})}
function pausa(quer){ if(!REC)return; var on=!!REC.t; if(quer===!on)return; if(quer){REC.ac=agoraS();REC.t=0;REC.mr.forEach(function(r){if(r.state==='recording'){r.requestData();r.pause()}})}
  else{REC.t=performance.now();REC.aviso='';REC.mr.forEach(function(r){if(r.state==='paused')r.resume()});REC.nos&&REC.nos.forEach(function(n){n.em=0});REC.vol=performance.now()} avisa(REC.g.sid) }
async function volta(){ if(!REC)return; if(REC.semFonte){ try{var eu=REC, l=await fontes(REC.g.tipo); if(REC!==eu){larga(l);return} larga(REC.l); REC.semFonte=REC.volta=false; novaParte(l)}catch(e){R.toast(erroMic(e));return} } pausa(false) }
/* a chamada entrou, caiu ou voltou no meio da gravação */
function mudouChamada(){ if(!REC||REC.g.tipo!=='sessao')return; var C=chamada(), eu=REC, da=REC.l&&REC.l.some(function(x){return !x.meu});
  if(!C){if(da)caiu({});return}
  fontes('sessao').then(function(l){ if(REC!==eu){larga(l);return} var ig=l.length===REC.l.length&&l.every(function(x,i){return !x.meu&&!REC.l[i].meu&&x.f===REC.l[i].f&&x.st.getAudioTracks()[0]===REC.l[i].st.getAudioTracks()[0]}); if(ig&&!REC.semFonte){dizCham();return}
    var quer=REC.volta; larga(REC.l); REC.semFonte=REC.volta=false; REC.aviso=''; novaParte(l); if(quer&&!REC.t)pausa(false); else avisa(eu.g.sid) }).catch(function(){}) }
function para(){ if(!REC)return Promise.resolve(null); var eu=REC, g=eu.g; g.dur=agoraS(); REC=null; clearInterval(eu.tk); document.documentElement.classList.remove('gr-on'); if(eu.tit)document.title=eu.tit;
  eu.mr.forEach(function(r){if(r.state!=='inactive')r.stop()}); if(eu.ax)eu.ax.close().catch(function(){});
  avisa(g.sid);
  return (async function(){ await Promise.race([Promise.all(eu.fins),new Promise(function(ok){setTimeout(ok,4000)})]); larga(eu.l); for(var i=0;i<eu.esp.length;i++)await eu.esp[i];
    if(g.dur<1){await apagaTudo(g);retoma();return null} g.est='pronta'; await poeG(g); avisa(g.sid); if(g.tipo==='sessao')retoma(); return g })() }
function tique(){ if(!REC)return; if((REC.vez=(REC.vez||0)+1)%4===0&&REC.g.tipo==='sessao'&&retirado(REC.g.cg)){paraRetirada();return} var n=nivel(), ag=performance.now(), t=agoraS();
  REC.som=n; if(!REC.semFonte&&REC.l.some(function(x){return !x.meu})&&!chamada())caiu({}); if(!REC)return; if(REC.t&&t-REC.pt>=PARTE)novaParte(REC.l);
  if(!temAviso()){REC.sem=(REC.sem||0)+1; if(REC.sem>6){var tp=REC.g.tipo; para().then(function(g){if(tp==='dit'){if(g)depoisDoDitado(g); else retoma()}else R.toast('A gravação parou e está guardada.')});return}} else REC.sem=0;
  var mudo=REC.t&&REC.nos&&REC.nos.some(function(x){return x.f!=='pac'&&ag-Math.max(x.em||0,REC.vol||REC.ini)>9000}); if(mudo!==REC.mudo){REC.mudo=mudo;desenha()}
  document.title=(REC.t?'● Gravando ':'Em pausa ')+mm(t); flutua(); pinta() }
/* só o que muda a cada instante, sem redesenhar os botões */
function pinta(){ Array.prototype.forEach.call(document.querySelectorAll('[data-gr-t]'),function(e){e.textContent=mm(agoraS())});
  Array.prototype.forEach.call(document.querySelectorAll('.gr-niv'),function(e){e.style.setProperty('--n',String(REC&&REC.t?Math.min(1,Math.sqrt((REC.som||0)*6)):0))}) }
window.addEventListener('beforeunload',function(ev){if(REC){ev.preventDefault();ev.returnValue=''}});
/* ---------- o programa que transcreve (Whisper, da OpenAI, licença MIT) ----------
   Roda no próprio navegador pela biblioteca transformers.js 4.3.2 (Hugging Face, licença Apache 2.0).
   A internet só é usada em baixa(), que busca arquivos desta lista e confere a impressão digital de cada um.
   Depois disso a transcrição roda num ajudante (worker) que não tem acesso à rede: recebe os arquivos prontos,
   e qualquer pedido dele para fora é recusado. */
var CDN='https://cdn.jsdelivr.net/npm/', LIB=CDN+'@huggingface/transformers@4.3.2/dist/transformers.min.js', ORT=CDN+'onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort-wasm-simd-threaded.asyncify.';
var COMUNS=[[LIB,587917,'b64:i1oxcfiHa6srGCCn1l64dijj0wu16oW53TmOdus03ss='],[ORT+'mjs',53057,'b64:CWa2EFzZNnREmKpg33oiy9R68zdNvGSpq1YcCKceNhE='],[ORT+'wasm',26861777,'b64:SYcfWkQJUZeX4SdECGim0ZIzOdkYWQfzAaWyodkK8II=']];
var TOK=['tokenizer.json',2480466,'git:1e95340ff836fad1b5932e800fb7b8c5e6d78a74'], PRE=['preprocessor_config.json',339,'git:91876762a536a746d268353c5cba57286e76b058'];
/* cada modelo com a versão exata (rev) e a impressão digital de cada arquivo. 'gpu' usa a placa de vídeo, 'cpu' não. */
var MODELOS={
 tiny:{n:'Pequeno',repo:'onnx-community/whisper-tiny',rev:'ff4177021cc41f7db950912b73ea4fdf7d01d8e7',medido:true,
  base:[['config.json',2243,'git:4497848d6f637bd64ee2105fe92e67721e412c98'],['generation_config.json',3772,'git:3f732b9ea02e0199280d759824e51b6a150de9f9'],['tokenizer_config.json',282683,'git:d13b786c04765fb1a06492b53587752cd67665ea'],TOK,PRE],
  gpu:{e:'fp32',d:'q4',f:[['onnx/encoder_model.onnx',32904992,'6642befb640f950d4a8cbbd17834d59e7e75f575b81ccf213e06b050623ab1dd'],['onnx/decoder_model_merged_q4.onnx',86713702,'a7573efde84f7d018d59e50e7f860c03e26623d68e23eb6037b76135367e72eb']]},
  cpu:{e:'q8',d:'q8',f:[['onnx/encoder_model_quantized.onnx',10124990,'2af4a414ca47aa30f61246017e5fe82b0a8d229281d1255ba666a2a7f6b84d19'],['onnx/decoder_model_merged_quantized.onnx',30719241,'25e807a962b6349356d0ea5d0dfe530b7e5bf0e2a484aeca0359d03143faddd3']]}},
 base:{n:'Básico',repo:'onnx-community/whisper-base',rev:'27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c',
  base:[['config.json',2243,'git:ce7faf5d5e56e82d4800e55f524582a525639ff7'],['generation_config.json',3832,'git:a57cdbf036979f80bb7ff092a0fee6256a81d329'],['tokenizer_config.json',282682,'git:25be523be5ac50a7671a77f55acba082459d6314'],TOK,PRE],
  gpu:{e:'fp16',d:'q4',f:[['onnx/encoder_model_fp16.onnx',41332612,'ffba51b20185377c1b89362b1128148d0132de936a32b200af973da2a11a5369'],['onnx/decoder_model_merged_q4.onnx',123602419,'09f83b71ceedc97dab1d90b914715dc532a646a147abda11d83c64867b7c319c']]},
  cpu:{e:'q8',d:'q8',f:[['onnx/encoder_model_quantized.onnx',23201314,'5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46'],['onnx/decoder_model_merged_quantized.onnx',53693315,'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b']]}},
 small:{n:'Médio',repo:'onnx-community/whisper-small',rev:'36050c46d777d46dc4b5f43f6d90574fc38f8732',
  base:[['config.json',2227,'git:b0447377b1ade057f991a6a0870d2a91de762f7f'],['generation_config.json',3893,'git:703dc78ee83e87fca3ace72170253cdfe4cd2d13'],['tokenizer_config.json',282683,'git:d13b786c04765fb1a06492b53587752cd67665ea'],TOK,PRE],
  gpu:{e:'fp16',d:'q4',f:[['onnx/encoder_model_fp16.onnx',176607756,'5549cd8666ff4b694ceb128bfa48b95bdcceec29075cf2c2212f90002cc058de'],['onnx/decoder_model_merged_q4.onnx',233149327,'795c61b344576719c2b249cc9911c78b4cc552c8c6a5407be21a3380a0791b13']]},
  cpu:{e:'q8',d:'q8',f:[['onnx/encoder_model_quantized.onnx',92326160,'a43a83f3c5361cd591cfa7c36f14b43cf7cb22f47a415cc14a8d557be800fa92'],['onnx/decoder_model_merged_quantized.onnx',156750845,'ec07c3cbb64172c39791e26ee870a65ac22b458c36722bfe2776b3dbf741e0c9']]}},
 turbo:{n:'Grande',repo:'onnx-community/whisper-large-v3-turbo',rev:'360ebcde2559d60bb474678be3c1de9ef347d01a',
  base:[['config.json',1332,'git:075c98fd4c7f1fe14efa6004a965b3b06103fb3a'],['generation_config.json',3897,'git:570eaecb3faa7055f6c8365a7193c2e8704bc2f3'],['tokenizer_config.json',282843,'git:06ffdc8308eae6bb7bd1fdd81e94b0a881a539ab'],['tokenizer.json',2480617,'git:3a5e2ba63acdcac9a19ba56cf9bd27f185bfff61'],['preprocessor_config.json',340,'git:931c77a740890c46365c7ae0c9d350ba3cca908f']],
  gpu:{e:'q4f16',d:'q4f16',f:[['onnx/encoder_model_q4f16.onnx',369974078,'aafd3383f1aa372db0825a885730ebbbae7e34871ec0460428663c69641a63d0'],['onnx/decoder_model_merged_q4f16.onnx',193505017,'45981cdd958a4c8e1447839850d2e6e27e30974ccbe31b4a1e5ebe9ad8965a5f']]}}
};
function hex(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return (x<16?'0':'')+x.toString(16)}).join('')}
async function digital(buf,h){ /* sha256 em hexadecimal, em base64 (jsDelivr) ou o identificador do git (arquivos de texto da Hugging Face) */
  if(h.indexOf('git:')===0){var c=new TextEncoder().encode('blob '+buf.byteLength+'\0'), t=new Uint8Array(c.length+buf.byteLength); t.set(c); t.set(new Uint8Array(buf),c.length); return hex(await crypto.subtle.digest('SHA-1',t))===h.slice(4)}
  var d=await crypto.subtle.digest('SHA-256',buf); return h.indexOf('b64:')===0?btoa(String.fromCharCode.apply(null,new Uint8Array(d)))===h.slice(4):hex(d)===h}
function listaDe(k,dev){var m=MODELOS[k], raiz='https://huggingface.co/'+m.repo+'/resolve/'+m.rev+'/'; return COMUNS.concat(m.base.concat(m[dev].f).map(function(x){return [raiz+x[0],x[1],x[2]]}))}
/* o ajudante: tudo o que ele usa chega pronto; a rede é trocada por uma função que só entrega esses arquivos */
/* sem type:'module': aberto por arquivo (file:///), o Chrome recusa esse tipo de ajudante */
function ajudante(){
  var ASR=null, ARQ=null, REV='', fora=function(){throw new TypeError('Sem acesso à internet durante a transcrição.')};
  ['XMLHttpRequest','WebSocket','EventSource','WebTransport','importScripts'].forEach(function(k){try{Object.defineProperty(self,k,{value:undefined})}catch(e){}});
  var redeReal=self.fetch.bind(self);
  self.fetch=async function(u){u=String(u&&u.url||u); if(/^(blob|data):/.test(u))return redeReal(u); var b=ARQ&&ARQ.get(u.split('?')[0].replace('/resolve/main/','/resolve/'+REV+'/'));
    if(!b){self.postMessage({k:'barrado',u:u}); return new Response('',{status:404})}
    return new Response(b,{status:200,headers:{'content-length':String(b.size),'content-type':/\.json$/.test(u)?'application/json':'application/octet-stream'}})};
  self.onmessage=async function(ev){var m=ev.data; try{
    if(m.k==='abre'){ var t0=performance.now(); ARQ=m.arq; REV=m.rev; var url=function(u,t){return URL.createObjectURL(new Blob([ARQ.get(u)],{type:t}))};
      var T=await import(url(m.lib,'text/javascript')); var E=T.env;
      E.allowLocalModels=false; E.useBrowserCache=false; E.useFSCache=false; E.useWasmCache=false; if('fetch' in E)E.fetch=self.fetch;
      E.backends.onnx.wasm.wasmPaths={mjs:url(m.ort+'mjs','text/javascript'),wasm:url(m.ort+'wasm','application/wasm')}; E.backends.onnx.wasm.numThreads=self.crossOriginIsolated?Math.min(8,navigator.hardwareConcurrency||1):1; E.backends.onnx.wasm.proxy=false;
      ASR=await T.pipeline('automatic-speech-recognition',m.repo,{revision:m.rev,device:m.dev==='gpu'?'webgpu':'wasm',dtype:{encoder_model:m.e,decoder_model_merged:m.d}});
      await ASR(new Float32Array(16000),{language:'portuguese',task:'transcribe',max_new_tokens:4});
      self.postMessage({k:'pronto',ms:performance.now()-t0}) }
    else if(m.k==='fala'){ var t1=performance.now(), r=await ASR(m.pcm,{language:'portuguese',task:'transcribe'}); self.postMessage({k:'texto',id:m.id,x:String(r.text||'').trim(),ms:performance.now()-t1}) }
  }catch(e){self.postMessage({k:'erro',id:m.id,x:String(e&&e.message||e)})}};
}
/* os arquivos do programa: baixados uma vez, a pedido, e guardados na gaveta 'm' */
function modelos(){var t=ls('ostinato-grav-todos')==='1'; return Object.keys(MODELOS).filter(function(k){return MODELOS[k].medido||t})}
function modelo(){var k=ls(K_MOD); return k&&MODELOS[k]?k:modelos()[0]}
function devDe(k){var d=ls('ostinato-grav-dev')||MODELOS[k].usa; return MODELOS[k][d]?d:MODELOS[k].cpu?'cpu':'gpu'}
function tamDe(k){return listaDe(k,devDe(k)).reduce(function(s,x){return s+x[1]},0)}
async function temModelo(k){var u=await tx('m','readonly',function(s){return s.getAllKeys()}).catch(function(){return []}); return listaDe(k,devDe(k)).every(function(x){return u.indexOf(x[0])>=0})}
async function baixa(k){ if(BX)return false; var L=listaDe(k,devDe(k)), tot=tamDe(k), foi=0; BX={k:k,p:0,ab:new AbortController()}; desenha();
  try{ var u=await tx('m','readonly',function(s){return s.getAllKeys()});
    for(var i=0;i<L.length;i++){ var x=L[i]; if(u.indexOf(x[0])>=0){foi+=x[1];continue}
      var r=await fetch(x[0],{signal:BX.ab.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'}); if(!r.ok||!r.body)throw new Error('O endereço do programa não respondeu.');
      var rd=r.body.getReader(), pt=[], n=0, c; while(!(c=await rd.read()).done){pt.push(c.value);n+=c.value.length;BX.p=(foi+n)/tot;pintaBx()}
      var b=await new Blob(pt).arrayBuffer(); if(b.byteLength!==x[1]||!await digital(b,x[2]))throw new Error('Um arquivo veio diferente do esperado e foi recusado.');
      await tx('m','readwrite',function(s){return s.put({u:x[0],k:k,n:x[1],b:new Blob([b])})}); foi+=x[1] }
    poeLs(K_MOD,k); BX=null; desenha(); return true
  }catch(e){ var par=e.name==='AbortError'; BX=null; desenha(); R.toast(par?'Download parado. O que já veio fica guardado.':/fetch/i.test(e.message)?'Sem internet para baixar o programa. Tente de novo.':'O programa não foi baixado. '+e.message); return false } }
function pintaBx(){var e=id('gr-bx'); if(e&&BX){e.style.setProperty('--p',(BX.p*100).toFixed(1)+'%');e.setAttribute('aria-valuenow',Math.round(BX.p*100));var t=id('gr-bx-t');if(t)t.textContent='Baixando: '+Math.round(BX.p*100)+'% de '+mb(tamDe(BX.k))}}
/* ajudantes prontos: dois quando o computador aguenta e o modelo é leve. Ficam abertos por 3 minutos depois do último uso. */
var EQ=null, MOTOR={barrados:[],max:28,n:2};
function dispensa(){if(EQ){EQ.l.forEach(function(w){w.w.terminate()});EQ=null}}
async function equipe(){ var k=modelo(), dev=devDe(k), ch=k+dev; clearTimeout(equipe.t); if(EQ&&EQ.ch===ch)return EQ.pr; dispensa();
  var eq={ch:ch,l:[]}; EQ=eq; eq.pr=(async function(){ var L=listaDe(k,dev), arq=new Map(), m=MODELOS[k];
    for(var i=0;i<L.length;i++){var o=await tx('m','readonly',function(s){return s.get(L[i][0])}); if(!o)throw new Error('Falta baixar o programa que transcreve.'); arq.set(L[i][0],o.b)}
    var n=dev==='cpu'&&/^(tiny|base)$/.test(k)&&(navigator.hardwareConcurrency||1)>=8&&(navigator.deviceMemory||8)>=8?MOTOR.n:1, src=URL.createObjectURL(new Blob(['('+ajudante+')()'],{type:'text/javascript'}));
    for(i=0;i<n;i++){ var w={w:new Worker(src),esp:null}; eq.l.push(w); (function(w){
        w.w.onmessage=function(ev){ if(ev.data.k==='barrado'){MOTOR.barrados.push(ev.data.u);return} var f=w.esp; w.esp=null; if(f)f(ev.data)}; w.w.onerror=function(ev){var f=w.esp; w.esp=null; if(f)f({k:'erro',x:ev.message||'O programa que transcreve não abriu.'})};
        w.pede=function(o){return new Promise(function(ok,no){w.esp=function(d){d.k==='erro'?no(new Error(d.x)):ok(d)};w.w.postMessage(o)})} })(w) }
    await Promise.all(eq.l.map(function(w){return w.pede({k:'abre',arq:arq,lib:LIB,ort:ORT,repo:m.repo,rev:m.rev,dev:dev,e:m[dev].e,d:m[dev].d})})); return eq })();
  eq.pr.catch(function(){if(EQ===eq)dispensa()}); return eq.pr }

/* ---------- do áudio ao texto ---------- */
var ABERTAS=[];
async function abreParte(g,f,n){ var c=ABERTAS.filter(function(x){return x.g===g.id&&x.f===f&&x.n===n})[0]; if(c)return c.pcm;
  var l=(await pedacos(g.id)).filter(function(x){return x.f===f&&x.n===n}).sort(function(a,b){return a.i-b.i}); if(!l.length)return null;
  var b=await new Blob(l.map(function(x){return x.b})).arrayBuffer(), a=await new OfflineAudioContext(1,1,16000).decodeAudioData(b), pcm=a.getChannelData(0);
  ABERTAS.unshift({g:g.id,f:f,n:n,pcm:pcm}); ABERTAS.length=Math.min(ABERTAS.length,3); return pcm }
/* onde há fala: quadros de 30 ms acima do ruído de fundo, com folga nas pontas. Evita que o programa invente texto no silêncio. */
function trechos(pcm){ var q=480, n=Math.floor(pcm.length/q), v=new Float32Array(n), i, j; for(i=0;i<n;i++){var s=0;for(j=0;j<q;j++){var x=pcm[i*q+j];s+=x*x}v[i]=Math.sqrt(s/q)}
  var o=Array.from(v).sort(function(a,b){return a-b}), chao=o[Math.floor(n*.15)]||0, alto=o[Math.floor(n*.95)]||0, lim=Math.min(Math.max(chao*2.8,.0025),Math.max(.0025,alto*.35)), l=[], a=null, z=0;
  for(i=0;i<n;i++){ if(v[i]>lim){if(a===null)a=i;z=i} else if(a!==null&&i-z>12){l.push([a,z]);a=null} } if(a!==null)l.push([a,z]);
  l=l.filter(function(x){return x[1]-x[0]>=5}).map(function(x){return [Math.max(0,x[0]-7),Math.min(n,x[1]+9)]});
  var r=[]; l.forEach(function(x){ while(x[1]-x[0]>900){ var m=x[0]+600; for(j=x[0]+600;j<x[0]+900;j++)if(v[j]<v[m])m=j; r.push([x[0],m]); x=[m,x[1]] } r.push(x) }); return r.map(function(x){return [x[0]*.03,x[1]*.03]}) }
/* junta falas seguidas da mesma pessoa, sem passar de 28 segundos nem por cima do outro */
function junta(l,vao){ l.sort(function(a,b){return a.t-b.t}); var r=[]; l.forEach(function(x){var u=r[r.length-1]; if(u&&u.q===x.q&&u.n===x.n&&x.t-(u.t+u.d)<vao&&x.t+x.d-u.t<=MOTOR.max)u.d=x.t+x.d-u.t; else r.push(x)}); return r }
async function recorta(g){ var l=[]; g.falhou=0; for(var i=0;i<g.partes.length;i++){ var p=g.partes[i], pcm=null; try{pcm=await abreParte(g,p.f,p.n)}catch(e){g.falhou++} if(!pcm)continue;
    trechos(pcm).forEach(function(x){l.push({q:p.f==='mic'?'x':p.f,f:p.f,n:p.n,t:p.t+x[0],o:x[0],d:x[1]-x[0],x:null})}); await new Promise(function(ok){setTimeout(ok)}) }
  g.falas=junta(l,g.tipo==='dit'?3:g.faixas.indexOf('mic')>=0?.8:1.6); g.falas.forEach(function(x,i){x.i=i}) }
/* o que costuma ser invenção do programa: legenda de vídeo, a mesma palavra em roda, texto demais para pouco tempo */
function estranha(x,d){ if(/amara\.org|legenda(s|do)? (pela|por|em)|inscreva-se|obrigad[oa] por assistir/i.test(x)||x.length>d*32+20)return true;
  var p=x.toLowerCase().split(/\s+/), c={}, i; for(i=0;i+2<p.length;i++){var k=p[i]+' '+p[i+1]+' '+p[i+2]; c[k]=(c[k]||0)+1; if(c[k]>=4)return true} return false }
function vel(){var v=Number(ls(K_VEL+'-'+modelo())); return v>0?v:0}
function faltaFala(g){return g.falas.reduce(function(s,x){return s+(x.x===null?x.d:0)},0)}
async function transcreve(g){ if(TR||REC||!g||!g.som)return false; if(!await temModelo(modelo())){abreModelo(g.id);return false} if(TR||REC)return false;
  var eu=TR={g:g,feito:0,tot:1,ini:performance.now()}, sujo=0; g.tr='fazendo'; avisa(g.sid);
  try{ if(!g.falas.length){await recorta(g);await poeG(g)} if(eu.para)throw new Error('para');
    var fila=g.falas.filter(function(x){return x.x===null}); eu.tot=faltaFala(g)||1; desenha();
    if(fila.length){ var eq=await equipe(); if(eu.para)throw new Error('para'); eu.ini=performance.now();
      await Promise.all(eq.l.map(async function(w){ var x; while(!eu.para&&(x=fila.shift())){ var pcm=await abreParte(g,x.f,x.n), r=await w.pede({k:'fala',id:x.i,pcm:pcm.slice(Math.floor(x.o*16000),Math.ceil((x.o+x.d)*16000))});
          if(eu.para)return; x.x=r.x; if(estranha(r.x,x.d))x.dv=1; eu.feito+=x.d; if(++sujo%6===0)await poeG(g); poeFala(g,x); pintaTr() } })) }
    if(eu.para)throw new Error('para'); if(eu.feito>20)poeLs(K_VEL+'-'+modelo(),String(eu.feito/((performance.now()-eu.ini)/1000)));
    g.falas=g.falas.filter(function(x){return x.x}); g.falas.forEach(function(x,i){x.i=i}); g.tr='feita'; g.modelo=modelo()
  }catch(e){ if(eu.para)return false; g.tr=g.falas.some(function(x){return x.x!==null})?'parte':'nao'; dispensa(); R.toast('A transcrição parou. '+(/baixar/.test(e.message)?e.message:'O áudio continua guardado: tente de novo.')) }
  TR=null; clearTimeout(equipe.t); equipe.t=setTimeout(function(){if(!TR)dispensa()},18e4); if(CACHE.has(g.id))await poeG(g).catch(function(){}); avisa(g.sid); retoma(); return g.tr==='feita' }
/* gravar vem primeiro: a transcrição em curso cede o computador, entra na fila e volta sozinha quando a gravação acaba */
var FILA=[];
function cede(){ if(!TR)return false; var g=TR.g; paraTr(); if(FILA.indexOf(g.id)<0)FILA.unshift(g.id); return true}
function retoma(){ clearTimeout(retoma.t); if(FILA.length)retoma.t=setTimeout(function(){ if(REC||TR||comeca.ja){if(!TR)retoma();return} var g=CACHE.get(FILA.shift()); if(!g||!g.som||(g.tr==='feita'&&g.tipo!=='dit')){retoma();return} if(g.tipo==='dit')depoisDoDitado(g); else transcreve(g).then(function(ok){if(ok&&!aberta('ses'))R.toast('A transcrição que esperava ficou pronta.')}) },1200) }
/* parar: o que já virou texto fica, e dá para continuar depois */
function paraTr(){ if(!TR)return; var g=TR.g; TR.para=true; TR=null; dispensa(); if(CACHE.has(g.id)){g.tr=g.falas.some(function(x){return x.x!==null})?'parte':'nao'; poeG(g).catch(function(){})} avisa(g.sid) }
function textoDit(g){var r='', u=null; g.falas.forEach(function(x){r+=u===null?'':(x.t-u>2.2?'\n':' ');r+=x.x;u=x.t+x.d}); return r.trim()}
/* o ditado vira texto assim que ele para de falar, se o programa já foi baixado */
async function depoisDoDitado(g){ if(!await transcreve(g)){retoma();return} var s=sessDe(g); if(!s)return; var t=textoDit(g), era=s.dit; if(!t){R.toast('Não ouvi fala neste ditado. Confira o microfone.');return}
  s.dit={t:(s.dit&&s.dit.t?s.dit.t+'\n':'')+t,em:new Date().toISOString()};
  if(R.guarda()===false){if(era)s.dit=era; else delete s.dit; avisa(s.id); depois('O ditado virou texto, mas o texto não coube na memória do navegador. O áudio continua guardado. Libere espaço e toque em Transformar em texto.'); return}
  g.usado=1; await poeG(g); avisa(s.id); if(!aberta('dit'))R.toast('Ditado transformado em texto. Ele está no prontuário da sessão.') }
function quem(q,p){return q==='psi'?'Eu':q==='pac'?(p?primeiro(p):'Paciente'):'Quem?'}
function linhaT(x,p){return mm(x.t)+' '+(x.q==='x'?'':quem(x.q,p)+': ')+x.x}
function transc(s,so){var p=R.pac(s.pid); return daSessao(s,'sessao').filter(function(g){return g.falas.length}).map(function(g){return g.falas.filter(function(x){return x.x&&(!so||x.m)}).map(function(x){return linhaT(x,p)}).join('\n')}).filter(Boolean).join('\n\n')}
/* fala por fala, para o prontuário levar só o que foi dito e ainda mostrar de quem é: {h hora na gravação, q quem, t fala, m marcada} */
function falasDe(s,l){var p=R.pac(s.pid), o=[]; l.forEach(function(g){g.falas.forEach(function(x){if(x.x)o.push({h:mm(x.t),q:x.q==='x'?'':quem(x.q,p),t:x.x,m:!!x.m})})}); return o}
function fontesT(sid){var s=R.sessById(sid); if(!s)return {ditado:'',marcados:'',transcricao:'',falas:[],conferida:false}; var l=daSessao(s,'sessao').filter(function(g){return g.falas.length}); return {ditado:s.dit&&s.dit.t||'',marcados:transc(s,true),transcricao:transc(s),falas:falasDe(s,l),conferida:!!l.length&&l.every(function(g){return !!g.conf})}}
/* ouvir o trecho */
function cala(){if(TOCA){var t=TOCA; TOCA=null; try{t.s.stop()}catch(e){} t.ax.close().catch(function(){}); marcaToca()}}
function marcaToca(){Array.prototype.forEach.call(document.querySelectorAll('button.gr-oi'),function(b){b.setAttribute('aria-pressed',String(!!TOCA&&TOCA.gid===b.dataset.g&&TOCA.i===Number(b.dataset.i)))})}
async function ouve(g,x){ var era=TOCA&&TOCA.gid===g.id&&TOCA.i===x.i; cala(); if(era)return; var pcm=await abreParte(g,x.f,x.n); if(!pcm)return; var a=Math.floor(x.o*16000), b=Math.min(pcm.length,Math.ceil((x.o+x.d)*16000)), ax=new AudioContext(), bf=ax.createBuffer(1,Math.max(1,b-a),16000); bf.copyToChannel(pcm.slice(a,b),0);
  var s=ax.createBufferSource(); s.buffer=bf; s.connect(ax.destination); TOCA={gid:g.id,i:x.i,s:s,ax:ax}; var eu=TOCA; s.onended=function(){if(TOCA===eu)cala()}; s.start(); marcaToca() }
/* ---------- telas ---------- */
var I={mic:'<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>',
 play:'<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path class="p" d="M8 5l11 7-11 7z"/><path class="s" d="M7 6h10v12H7z"/></svg>',
 est:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>'};
function abre(m,html,auto){ m.k='gr'; m.html=html; if(auto)Object.defineProperty(m,'sujo',{get:function(){return false},set:function(){}}); R.openModal(m); id('sheet').classList.toggle('gr-larga',!!m.larga) }
function aberta(t){var m=R.UI.modal; return m&&m.k==='gr'&&m.tela===t?m:null}
function subS(s){var p=R.pac(s.pid); return escH(p.nome)+', '+dm(s.date)+' às '+s.hora}
/* redesenha só as partes desta tela, sem mexer no que está sendo escrito em volta */
function desenha(){ encaixe(); flutua(); var e=id('gr-cad'), s; if(e&&(s=R.sessById(Number(e.dataset.sid))))e.innerHTML=cadH(s); e=id('gr-ficha'); if(e&&(s=R.pac(Number(e.dataset.pid))))e.innerHTML=fichaH(s);
  var m=R.UI.modal, c=id('gr-corpo'), at=document.activeElement; if(m&&m.k==='gr'&&m.corpo&&c){ var den=at&&c.contains(at), sh=id('modal'), r=sh.scrollTop, ac=den&&at.dataset.act;
    if(den&&(at.isContentEditable||at.tagName==='TEXTAREA')&&!REC&&!TR)return; if(den&&at.isContentEditable)return;
    c.innerHTML=m.corpo(); sh.scrollTop=r; if(den){var n=ac&&c.querySelector('[data-act="'+ac+'"]')||c.querySelector('textarea,.btn.pri')||document.querySelector('#sheet h3'); if(n)n.focus({preventScroll:true})} pintaBx();pintaTr();marcaToca()} pinta() }

/* gravando: quem é, há quanto tempo, e os dois botões. Fica na barra do modo sessão */
function vivoH(){return '<span class="gr-lb" role="status"><i class="gr-pt" aria-hidden="true"></i><b>'+(REC.t?'Gravando':'Em pausa')+'</b></span><span class="num" data-gr-t></span><i class="gr-niv" aria-hidden="true"></i><button class="btn sm" data-act="'+(REC.t?'gr-pausa':'gr-volta')+'">'+(REC.t?'Pausar':'Continuar')+'</button><button class="btn sm" data-act="gr-para">Parar</button>'}
function vivoC(){return 'gr-vivo'+(REC.t?'':' pau')+(REC.mudo||REC.aviso?' alerta':'')}
function alertaH(){return REC.aviso||REC.mudo?'<p class="gr-al" role="alert">'+escH(REC.aviso||'O microfone não está ouvindo nada. Confira se ele está ligado.')+'</p>':''}
/* tela cheia, desenho por cima, página rolada: se a barra não está à vista, o mesmo aviso aparece solto por cima do que estiver na tela */
function aVista(e,fl){ if(!e)return false; return [e.querySelector('.gr-lb'),e.querySelector('[data-act="gr-para"]')].every(function(x){var r=x&&x.getBoundingClientRect(); if(!r||!r.width)return false;
    var t=document.elementsFromPoint(r.left+r.width/2,r.top+r.height/2).filter(function(y){return !fl||!fl.contains(y)})[0]; return !!t&&(x.contains(t)||t.contains(x)&&e.contains(t))}) }
function flutua(){ var e=id('gr-flut'), cheia=document.fullscreenElement; if(cheia===document.documentElement)cheia=null;
  if(!REC||REC.g.tipo!=='sessao'||!id('gr-vivo')||(R.UI.modal&&!cheia)||aVista(id('gr-vivo'),e)){if(e)e.remove();return}
  var h='<div class="'+vivoC()+'">'+vivoH()+'</div>'+alertaH(), onde=cheia||document.body; if(!e){e=document.createElement('div');e.id='gr-flut'} if(e.parentNode!==onde)onde.appendChild(e);
  if(e._h!==h){var f=e.contains(document.activeElement); e._h=h; e.innerHTML=h; if(f)e.querySelector('.btn').focus(); pinta()} }
document.addEventListener('fullscreenchange',flutua);
/* no celular, quanto da barra fica preso em cima: o vídeo da chamada para logo abaixo */
function alturas(){var ss=id('ss'), e=id('ss-grav'); if(!ss||!e)return; var b=e.parentNode, t=Math.max(0,e.offsetTop-6); ss.style.setProperty('--gr-top',-t+'px'); ss.style.setProperty('--gr-alt',(b.offsetHeight-t)+'px')}
window.addEventListener('resize',function(){if(REC)alturas()});

/* na barra do modo sessão */
function encaixe(){ var ss=id('ss'); if(!ss)return; var e=id('ss-grav'), b=ss.querySelector('.ss-bts'); if(!e){if(!b)return; e=document.createElement('div');e.id='ss-grav';b.parentNode.insertBefore(e,b)}
  var sid=naSessao.sid, s=R.sessById(sid), h; if(!s){e.innerHTML='';return} e.classList.add('gr-barra');
  if(REC&&REC.g.sid===sid&&REC.g.tipo==='sessao')h='<div id="gr-vivo" class="'+vivoC()+'">'+vivoH()+'</div>'+alertaH();
  else { var l=daSessao(s,'sessao').filter(function(g){return g.est!=='gravando'}), t=l.reduce(function(a,g){return a+g.dur},0), cort=l.length&&l[l.length-1].est==='interrompida';
    h=(l.length?'<button class="link" data-act="gr-abre" data-id="'+sid+'"'+(cort?' title="A página recarregou no meio da gravação. O que foi gravado antes está guardado."':'')+'>'+(cort?'Interrompida, '+dur(t)+' guardados':'Gravados '+dur(t))+'</button>':'')+'<button class="btn sm gr-ini" data-act="gr-grava" data-id="'+sid+'">'+I.mic+(l.length?'Continuar gravando':'Gravar')+'</button>'+(naSessao.diz&&naSessao.diz.sid===sid?'<p class="gr-al" role="alert">'+escH(naSessao.diz.t)+'</p>':'') }
  if(e._h!==h||!e.firstChild){e._h=h;var f=document.activeElement, a=f&&e.contains(f); e.innerHTML=h; if(a){var n=e.querySelector('.btn'); if(n)n.focus()} if(REC)alturas(); pinta()} flutua() }
function naSessao(sid){ naSessao.sid=sid; encaixe() }

/* no prontuário da sessão, em cima da folha */
/* o botão fala de todas as gravações da sessão, e a janela mostra uma embaixo da outra */
function gravadas(l){var n=l.length, g=l[0], f=l.filter(function(x){return x.tr==='feita'}).length, c=l.filter(function(x){return x.conf}).length; if(l.some(function(x){return TR&&TR.g.id===x.id}))return 'Transcrevendo';
  if(n===1)return f?(c?'Ver a transcrição':'Conferir a transcrição'):'Gravação de '+dur(g.dur); if(f===n)return (c===n?'Ver as ':'Conferir as ')+n+' transcrições';
  return n+' gravações, '+dur(l.reduce(function(a,x){return a+x.dur},0))+(f?', '+f+' em texto':'')}
function cadH(s){ var l=daSessao(s,'sessao').filter(function(g){return !(REC&&REC.g.id===g.id)}), h='<button class="btn sm" data-act="gr-dita" data-id="'+s.id+'">'+I.mic+(s.dit&&s.dit.t?'Ver o que ditei':'Ditar o que aconteceu')+'</button>';
  if(l.length)h+='<button class="btn sm" data-act="gr-abre" data-id="'+s.id+'">'+gravadas(l)+'</button>'; return h }
function noCad(s){ if(!s||R.isFut(s)||s.status==='cancelada')return ''; return '<div class="gr-cad" id="gr-cad" data-sid="'+s.id+'">'+cadH(s)+'</div>' }

/* na ficha, em Documentos */
function fichaH(p){ var c=ativo(p), v=vale(p), l=doPaciente(p), h='<h3>Gravação das sessões</h3>', gu=c&&guardaDe(c.guarda)[1];
  if(c)h+='<p>'+(c.quem.length>1?'Consentiram ':'Consentimento de ')+escH(nomesDe(c))+', por escrito, em '+dmy(c.em)+'. O áudio fica guardado: '+gu.charAt(0).toLowerCase()+gu.slice(1)+'.</p>';
  if(!v.ok)h+='<p>'+escH(v.pq)+'</p>';
  h+='<div class="btnrow">'+(v.ok?'<button class="btn sm" data-act="gr-termo" data-pid="'+p.id+'">Copiar o termo</button>':'')+'<button class="btn sm" data-act="gr-cons" data-pid="'+p.id+'">'+(c?'Refazer o consentimento':'Registrar o consentimento')+'</button>'+(c?'<button class="btn sm danger" data-act="gr-ret" data-pid="'+p.id+'">Retirar o consentimento</button>':'')+'</div>';
  if(l.length)h+='<div class="rows">'+l.map(function(g){var s=sessDe(g); return '<button class="row" data-act="'+(s?'gr-abre':'gr-espaco')+'" data-id="'+(s?s.id:'')+'"><span class="t num">'+dm(g.data)+'</span><span class="d">'+cap(dur(g.dur))+', '+estadoG(g)+'<small>'+(s?'':'A sessão desta gravação não existe mais. ')+somT(g)+'</small></span><span class="v c-acc">Abrir</span></button>'}).join('')+'</div>';
  return h+'<p><button class="link" data-act="gr-espaco">Espaço usado e programa de transcrição</button></p>' }
function cap(t){return t.charAt(0).toUpperCase()+t.slice(1)}
function estadoG(g){return TR&&TR.g.id===g.id?'transcrevendo':g.est==='gravando'?'gravando':g.tr==='feita'?(g.conf?'transcrição conferida':'transcrição por conferir'):g.tr==='parte'?'transcrita em parte':'sem transcrição'}
function somT(g){return g.som?'Áudio de '+mb(g.bytes)+', guardado até '+dmy(R.iso(new Date(g.ate)))+(g.guarda==='conf'?' ou até você conferir':'')+'.':'O áudio já foi apagado.'}
function ficha(p){return '<div class="panel gr-ficha" id="gr-ficha" data-pid="'+p.id+'">'+fichaH(p)+'</div>'}

/* consentimento */
function abreConsent(p,sid){ var c=ativo(p), q=quemDeve(p), t=tipoC(p), v=vale(p), nm=escH(p.nome.split(' ')[0]); if(c&&c.tp===t)q.forEach(function(x,i){if(c.quem[i])x.n=c.quem[i].n});
  abre({tela:'cons',pid:p.id,sid:sid},function(){
    return R.hdr('Consentimento para gravar',v.ok?'O novo registro passa a valer no lugar do atual.':escH(v.pq))+'<section class="gr-form">'
    +q.map(function(x,i){return '<div class="field"><label for="gr-q'+i+'">'+escH(x.r)+'</label><input id="gr-q'+i+'" autocomplete="off" value="'+escH(x.n)+'"></div>'}).join('')
    +'<div class="field"><label for="gr-em">Data em que consentiu</label><input id="gr-em" type="date" max="'+hojeISO()+'" value="'+hojeISO()+'"></div>'
    +'<div class="field"><label for="gr-fim">Para que a sessão é gravada</label><textarea id="gr-fim" rows="2">'+escH(c&&c.fim||FIM)+'</textarea></div>'
    +'<fieldset class="gr-op"><legend>Por quanto tempo o áudio fica guardado</legend>'+GUARDA.map(function(x){return '<label class="gr-ck"><input type="radio" name="gr-g" value="'+x[0]+'"'+(c&&c.guarda===x[0]?' checked':'')+'><span>'+x[1]+'</span></label>'}).join('')
    +'<p class="hint">O CFP trata a gravação como registro documental, que se guarda por 5 anos. Antes de escolher um prazo menor, confirme com o seu CRP.</p></fieldset>'
    +(t==='menor'?'<label class="gr-ck"><input type="checkbox" id="gr-men"><span>'+nm+' também foi informado(a) e concordou.</span></label>':'')
    +'<label class="gr-ck"><input type="checkbox" id="gr-esc"><span>Tenho o termo assinado '+(t==='casal'?'pelas duas pessoas':t==='menor'?'pelo responsável':'por '+nm)+'.</span></label>'
    +'<div class="field"><label for="gr-onde">Onde o termo assinado está guardado</label><input id="gr-onde" autocomplete="off" placeholder="Pasta do paciente, no computador" value="'+escH(c&&c.onde||'')+'"></div>'
    +'<p class="hint">Para retirar, basta o paciente dizer. Você registra na ficha, em Documentos, e o áudio e a transcrição são apagados.</p>'
    +'<p class="err" id="gr-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" data-act="gr-cons-ok">'+(sid?'Guardar e gravar':'Guardar consentimento')+'</button><button class="btn" data-act="gr-termo" data-pid="'+p.id+'">Copiar o termo para assinar</button></div></section>'}) }
function leCons(p){var g=document.querySelector('input[name="gr-g"]:checked'); return {nomes:quemDeve(p).map(function(x,i){return id('gr-q'+i).value.trim()}),em:id('gr-em').value,fim:id('gr-fim').value.trim(),guarda:g?g.value:'',esc:id('gr-esc').checked,men:id('gr-men')?id('gr-men').checked:null,onde:id('gr-onde').value.trim()}}
ACT['gr-cons']=function(b){var p=R.pac(Number(b.dataset.pid)); if(p)abreConsent(p)};
ACT['gr-termo']=function(b){var p=R.pac(Number(b.dataset.pid)), c=p&&ativo(p); if(!p)return; R.copy(termo(p,aberta('cons')?leCons(p):{nomes:c.quem.map(function(x){return x.n}),em:c.em,fim:c.fim,guarda:c.guarda}),'Termo copiado. Cole num documento para assinar.')};
ACT['gr-cons-ok']=function(){ var m=aberta('cons'), p=m&&R.pac(m.pid); if(!p)return; var v=leCons(p), e=id('gr-e'), er=function(t,f){e.textContent=t;e.hidden=false;var x=id(f)||document.querySelector(f);if(x)x.focus()}, i=v.nomes.findIndex(function(x){return !x});
  if(i>=0)return er('Escreva o nome de quem consentiu.','gr-q'+i); if(v.nomes.length>1&&v.nomes[0].toLowerCase()===v.nomes[1].toLowerCase())return er('As duas pessoas do casal precisam consentir. Os nomes estão iguais.','gr-q1');
  if(!/^\d{4}-\d\d-\d\d$/.test(v.em)||v.em>hojeISO())return er('Escolha a data em que consentiu, até hoje.','gr-em'); if(!v.fim)return er('Escreva para que a sessão é gravada.','gr-fim');
  if(!v.guarda)return er('Escolha por quanto tempo o áudio fica guardado.','input[name="gr-g"]'); if(!v.esc)return er('O CFP pede consentimento por escrito. Sem o termo assinado, a gravação não abre.','gr-esc');
  if(v.men===false)return er('Sem a concordância de quem é atendido, a gravação não abre, mesmo com o termo do responsável.','gr-men');
  p.cg=consDe(p).concat({id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),tp:tipoC(p),quem:quemDeve(p).map(function(x,j){return {n:v.nomes[j],r:x.r}}),em:v.em,fim:v.fim,guarda:v.guarda,men:v.men,onde:v.onde,reg:new Date().toISOString()});
  var ok=R.guarda(), sid=m.sid; ACT.close(); desenha(); if(ok===false)return; if(sid&&id('ss')){var s=R.sessById(sid); if(s)ACT['gr-grava']({dataset:{id:sid}})} else R.toast('Consentimento guardado.') };
ACT['gr-ret']=function(b){ var p=R.pac(Number(b.dataset.pid)); if(!p)return; var f=function(){ var l=doPaciente(p), t=l.filter(function(g){return g.falas.length}).length, som=l.reduce(function(a,g){return a+(g.som?g.bytes:0)},0);
  return '<section><p>'+(l.length?'Isto apaga '+R.plural(l.length,'gravação','gravações')+' ('+mb(som)+' de áudio)'+(t?' e '+R.plural(t,'transcrição','transcrições'):'')+'. Não dá para desfazer.':'Não há gravação guardada. As próximas sessões não poderão ser gravadas.')+'</p><p>O que você já escreveu no prontuário fica. O registro do consentimento também, com a data em que foi retirado.</p><div class="btnrow"><button class="btn danger" data-act="gr-ret-ok">'+(l.length?'Retirar e apagar':'Retirar')+'</button><button class="btn" data-act="close">Cancelar</button></div></section>'};
  abre({tela:'ret',pid:p.id,corpo:f},function(){return R.hdr('Retirar o consentimento?',escH(p.nome))+'<div id="gr-corpo">'+f()+'</div>'}); leTudo().then(desenha).catch(function(){}) /* outra janela pode ter gravado depois que esta abriu */ };
ACT['gr-ret-ok']=async function(){ var m=aberta('ret'), p=m&&R.pac(m.pid), c=p&&ativo(p); if(!c)return; c.ret=new Date().toISOString(); var ok=anota([p]).foi; if(R.guarda()===false)ok=false; ACT.close();
  try{ if(REC&&REC.g.pid===p.id&&REC.g.tipo==='sessao')await para(); await leTudo(); var l=doPaciente(p); for(var i=0;i<l.length;i++)await apagaTudo(l[i]); desenha(); R.toast(!ok?'Consentimento retirado'+(l.length?' e áudio apagado':'')+', mas a retirada não ficou guardada: a memória do navegador está cheia. Libere espaço e retire de novo.':l.length?'Consentimento retirado. Áudio e transcrição apagados.':'Consentimento retirado.') }
  catch(e){R.toast('O consentimento foi retirado, mas um áudio não foi apagado. Abra "Espaço usado" e apague de novo.')} };

/* a gravação da sessão e a transcrição */
var FIL='tudo';
function corpoG(s){ var p=R.pac(s.pid), l=daSessao(s,'sessao').filter(function(g){return !(REC&&REC.g.id===g.id)}); if(!l.length)return '<section><p>Nenhuma gravação guardada desta sessão.</p></section>';
  return l.map(function(g){ var h='<section data-g="'+g.id+'">', tr=TR&&TR.g.id===g.id, v=vel(), at=' data-g="'+g.id+'"', fs=g.falas.filter(function(x){return x.x});
    h+='<p>'+cap(dur(g.dur))+(g.faixas.indexOf('mic')>=0?', só pelo microfone: não separa quem falou':g.faixas.length>1?', com você e '+escH(primeiro(p))+' em faixas separadas':'')+'. '+somT(g)+(g.est==='interrompida'?' A página recarregou no meio: os últimos segundos podem faltar.':'')+(g.falhou?' '+R.plural(g.falhou,'parte do áudio não abriu','partes do áudio não abriram')+'.':'')+'</p>';
    if(tr)h+='<div class="gr-prog" id="gr-tr" role="progressbar" aria-label="Transcrição" aria-valuemin="0" aria-valuemax="100"></div><div class="btnrow"><span id="gr-tr-t">Preparando.</span><button class="btn sm" data-act="gr-tr-para">Parar</button></div>';
    else if(g.tr!=='feita'&&g.som)h+='<div class="btnrow"><button class="btn pri" data-act="gr-tr"'+at+(TR||REC?' disabled':'')+'>'+(fs.length?'Continuar a transcrição':'Transcrever neste computador')+'</button><button class="btn danger" data-act="gr-apaga"'+at+'>Apagar o áudio</button></div><p class="hint">'+(REC?'A transcrição espera a gravação terminar.':(v?'Leva até '+dur(g.dur*g.faixas.length/v)+'. ':'')+'Você pode usar o app enquanto isso.')+'</p>';
    if(fs.length){ var nm=fs.filter(function(x){return x.m}).length, nd=fs.filter(function(x){return x.dv}).length;
      h+='<p class="gr-cuid">O programa erra remédio, número e termo técnico, e às vezes troca o sentido da frase. '+(g.som?'Ouça o trecho':'Confira')+' antes de usar.</p>'
       +(g.tr==='feita'?'<div class="seg" role="group" aria-label="Quais trechos mostrar">'+[['tudo','Tudo'],['m','Marcados, '+nm],['dv','Suspeitos, '+nd]].filter(function(x){return x[0]!=='dv'||nd}).map(function(x){return '<button data-act="gr-fil" data-v="'+x[0]+'" aria-pressed="'+(FIL===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>':'')
       +'<ol class="gr-falas">'+fs.filter(function(x){return FIL==='tudo'||g.tr!=='feita'||(FIL==='m'?x.m:x.dv)}).map(function(x){return falaH(g,x,p)}).join('')+'</ol>' }
    else if(g.tr==='feita')h+='<p>O programa não encontrou fala neste áudio.</p>';
    if(g.tr==='feita')h+='<div class="btnrow">'+(g.conf?'<span>Conferida em '+dmy(g.conf.slice(0,10))+'.</span>':'<button class="btn pri" data-act="gr-conf"'+at+'>'+(g.guarda==='conf'&&g.som?'Transcrição conferida, apagar o áudio':'Transcrição conferida')+'</button>')
       +(fs.some(function(x){return x.m})?'<button class="btn" data-act="gr-copia"'+at+'>Copiar os marcados</button>':'')+(g.som&&!(g.guarda==='conf'&&!g.conf)?'<button class="btn danger" data-act="gr-apaga"'+at+'>Apagar o áudio</button>':'')+'<button class="btn danger" data-act="gr-tira"'+at+'>Apagar tudo</button></div><p class="hint">Nada daqui entra sozinho no prontuário.</p>';
    return h+'</section>' }).join('') }
function falaH(g,x,p){var at=' data-g="'+g.id+'" data-i="'+x.i+'"'; return '<li class="'+(x.m?'mar ':'')+(x.dv?'duv':'')+'"'+at+'>'+(g.som?'<button class="gr-oi num" data-act="gr-ouve"'+at+' aria-pressed="false" aria-label="Ouvir o trecho de '+mm(x.t)+'">'+I.play+mm(x.t)+'</button>':'<span class="gr-oi num">'+mm(x.t)+'</span>')
  +'<button class="gr-qm q-'+x.q+'" data-act="gr-quem"'+at+' title="Trocar quem falou">'+escH(quem(x.q,p))+'</button><div class="gr-tx" contenteditable="plaintext-only" role="textbox" aria-multiline="true" aria-label="Fala de '+mm(x.t)+'" spellcheck="true"'+at+'>'+escH(x.x)+'</div><button class="gr-es" data-act="gr-marca"'+at+' aria-pressed="'+!!x.m+'" aria-label="Marcar este trecho">'+I.est+'</button></li>'}
function poeFala(g,x){ if(!x.x)return; var m=aberta('ses'), s=m&&R.sessById(m.sid); if(!s||codigos(s).indexOf(g.id)<0)return; var ol=document.querySelector('#gr-corpo section[data-g="'+g.id+'"] .gr-falas'); if(!ol){desenha();return}
  if(ol.querySelector('li[data-i="'+x.i+'"]'))return; var t=document.createElement('ol'); t.innerHTML=falaH(g,x,R.pac(s.pid)); var dp=Array.prototype.filter.call(ol.children,function(y){return Number(y.dataset.i)>x.i})[0]; ol.insertBefore(t.firstChild,dp||null) }
function pintaTr(){ if(!TR)return; var e=id('gr-tr'), t=id('gr-tr-t'), pc=Math.min(1,TR.feito/TR.tot), sg=(performance.now()-TR.ini)/1000; if(e){e.style.setProperty('--p',(pc*100).toFixed(1)+'%');e.setAttribute('aria-valuenow',Math.round(pc*100))}
  if(t)t.textContent=TR.feito?'Transcrevendo: '+Math.round(pc*100)+'%, '+(pc<1?'falta cerca de '+dur(sg/pc*(1-pc)):'quase pronto')+'.':'Preparando.' }
function abreSessao(sid){var s=R.sessById(sid); if(!s)return; FIL='tudo'; var f=function(){return corpoG(s)}; abre({tela:'ses',sid:sid,larga:true,corpo:f},function(){return R.hdr('Gravação da sessão',subS(s))+'<div id="gr-corpo">'+f()+'</div>'},true);pintaTr()}
function gDe(b){return CACHE.get(b.dataset.g)}
function xDe(b){var g=gDe(b); return g&&g.falas.filter(function(x){return x.i===Number(b.dataset.i)})[0]}
ACT['gr-abre']=function(b){abreSessao(Number(b.dataset.id))};
ACT['gr-grava']=function(b){var s=R.sessById(Number(b.dataset.id)); if(!s)return; if(REC){R.toast('Já há uma gravação em andamento.');return} var ced=vale(R.pac(s.pid)).ok&&cede(); comeca(s,'sessao').then(function(ok){if(!ok){retoma();return} var t=[]; if(!chamada())t.push('Gravando só pelo microfone. De fone, a voz do paciente não entra.'); if(ced)t.push('A transcrição espera e continua sozinha depois.'); if(t.length)R.toast(t.join(' '))})};
ACT['gr-pausa']=function(){pausa(true)}; ACT['gr-volta']=function(){volta()};
ACT['gr-para']=function(){ if(!REC)return; var d=REC.g.tipo==='dit'; para().then(function(g){ if(!g){R.toast('Nada foi gravado.');return} if(d)depoisDoDitado(g); else R.toast('Gravação guardada neste computador.') }) };
ACT['gr-tr']=function(b){transcreve(gDe(b))}; ACT['gr-tr-para']=paraTr;
ACT['gr-fil']=function(b){FIL=b.dataset.v;desenha()};
ACT['gr-ouve']=function(b){var g=gDe(b), x=xDe(b); if(x)ouve(g,x).catch(function(){R.toast('Este trecho do áudio não abriu.')})};
ACT['gr-quem']=function(b){var g=gDe(b), x=xDe(b); if(!x)return; x.q={x:'psi',psi:'pac',pac:'x'}[x.q]; b.className='gr-qm q-'+x.q; b.textContent=quem(x.q,R.pac(sessDe(g).pid)); poeG(g); OUV.forEach(function(f){f(g.sid)})};
ACT['gr-marca']=function(b){var g=gDe(b), x=xDe(b); if(!x)return; if(x.m)delete x.m; else x.m=1; poeG(g).then(function(){avisa(g.sid)})};
ACT['gr-copia']=function(b){var g=gDe(b), p=R.pac(sessDe(g).pid); R.copy(g.falas.filter(function(x){return x.m}).map(function(x){return linhaT(x,p)}).join('\n'),'Trechos marcados copiados.')};
ACT['gr-conf']=function(b){var g=gDe(b); g.conf=new Date().toISOString(); poeG(g).catch(function(e){g.conf='';throw e}).then(function(){if(g.guarda==='conf'&&g.som)return apagaSom(g)}).then(function(){avisa(g.sid);R.toast('Transcrição conferida.'+(g.som?'':' O áudio foi apagado.'))}).catch(function(){R.toast('Não deu para guardar. Tente de novo.')})};
/* apagar pede um segundo toque no mesmo botão */
function duas(b,t,f){ if(b.dataset.sim){f();return} b.dataset.sim=1; var a=b.textContent; b.textContent=t; setTimeout(function(){if(b.isConnected){delete b.dataset.sim;b.textContent=a}},5000) }
ACT['gr-apaga']=function(b){var g=gDe(b); if(g)duas(b,g.tr==='feita'?'Apagar mesmo?':'Ainda sem transcrição. Apagar mesmo?',function(){apagaSom(g).then(function(){avisa(g.sid);R.toast('Áudio apagado.')})})};
ACT['gr-tira']=function(b){var g=gDe(b); if(g)duas(b,'Apagar áudio e texto?',function(){apagaTudo(g).then(function(){R.toast('Gravação apagada.');var m=aberta('ses');if(m&&!daSessao(R.sessById(m.sid),'sessao').length)ACT.close()})})};
var GT={};
document.addEventListener('input',function(ev){var t=ev.target; if(!t.classList)return; if(t.classList.contains('gr-tx')){var g=gDe(t), x=xDe(t); if(!x)return; x.x=t.textContent.trim(); delete x.dv; t.closest('li').classList.remove('duv'); clearTimeout(GT[g.id]); GT[g.id]=setTimeout(function(){delete GT[g.id];poeG(g);OUV.forEach(function(f){f(g.sid)})},400)}
  else if(t.id==='gr-dit-t'){var s=R.sessById(Number(t.dataset.sid)); if(s){s.dit={t:t.value,em:new Date().toISOString()}; clearTimeout(GT.d); GT.d=setTimeout(function(){R.guarda();OUV.forEach(function(f){f(s.id)})},400)}} });

function soltaGT(){Object.keys(GT).forEach(function(i){var g=i!=='d'&&CACHE.get(i)||CACHE.get(Number(i)); if(i==='d'||!g)return; clearTimeout(GT[i]); delete GT[i]; poeG(g).catch(function(){})})}
window.addEventListener('pagehide',soltaGT); document.addEventListener('visibilitychange',function(){if(document.hidden)soltaGT()});

/* ditado */
function corrige(s){return !id('ss')&&R.corrigindo()&&R.CAD.sid===s.id}
function corpoD(s){ var l=daSessao(s,'dit'), g=l.filter(function(x){return x.som&&(!x.usado||!s.dit)})[0], h='<section>', eu=REC&&REC.g.tipo==='dit'&&REC.g.sid===s.id, corr=!!s.nota&&corrige(s), pr=!s.nota||corr;
  if(eu)return h+'<div id="gr-dit" class="gr-dit'+(REC.t?'':' pau')+'"><span class="gr-lb" role="status"><i class="gr-pt" aria-hidden="true"></i><b>'+(REC.t?'Ouvindo você':'Em pausa')+'</b></span><span class="gr-rel num" data-gr-t></span><i class="gr-niv" aria-hidden="true"></i>'+(REC.aviso||REC.mudo?'<p class="gr-al" role="alert">'+escH(REC.aviso||'O microfone não está ouvindo nada. Confira se ele está ligado.')+'</p>':'')+'<div class="btnrow"><button class="btn pri" data-act="gr-para">Pronto</button><button class="btn" data-act="'+(REC.t?'gr-pausa':'gr-volta')+'">'+(REC.t?'Pausar':'Continuar')+'</button></div></div></section>';
  if(TR&&g&&TR.g.id===g.id)return h+'<div class="gr-prog" id="gr-tr" role="progressbar" aria-label="Transcrição" aria-valuemin="0" aria-valuemax="100"></div><p id="gr-tr-t">Preparando.</p></section>';
  if(g&&g.est!=='gravando')h+='<p>Há um ditado de '+dur(g.dur)+' que ainda não virou texto.</p><div class="btnrow"><button class="btn'+(s.dit?'':' pri')+'" data-act="gr-dit-tr" data-g="'+g.id+'"'+(TR?' disabled':'')+'>Transformar em texto</button><button class="btn danger" data-act="gr-tira" data-g="'+g.id+'">Apagar o ditado</button></div>';
  if(s.dit){ var us=l.filter(function(x){return x.usado&&x.som});
    h+='<div class="field"><label for="gr-dit-t">Confira o texto. O programa erra remédio, número e termo técnico.</label><textarea id="gr-dit-t" data-sid="'+s.id+'" rows="11">'+escH(s.dit.t)+'</textarea></div>'
     +(us.length?'<div class="gr-ouvir">'+us.map(function(g){return g.falas.map(function(x){return '<button class="gr-oi num" data-act="gr-ouve" data-g="'+g.id+'" data-i="'+x.i+'" aria-pressed="false" aria-label="Ouvir a partir de '+mm(x.t)+'">'+I.play+mm(x.t)+'</button>'}).join('')}).join('')+'<span>O áudio é apagado quando você usar ou copiar o texto.</span></div>':'')
     +'<div class="btnrow">'+(pr?'<button class="btn pri" data-act="gr-usa" data-id="'+s.id+'">'+(corr?'Pôr na correção':'Pôr no rascunho')+'</button>':'')+'<button class="btn" data-act="gr-dit-copia" data-id="'+s.id+'">Copiar</button><button class="btn" data-act="gr-dit-mais" data-id="'+s.id+'">Ditar mais</button></div><p class="hint">'+(corr?'Entra no fim do texto que você está corrigindo. Só vale depois de aprovado.':pr?'Entra no fim do rascunho, para você ajustar. Só vale depois de aprovado.':'O registro desta sessão já foi aprovado. Para mudar, use Corrigir.')+'</p>' }
  else if(!g)h+='<p>Conte em um ou dois minutos o que aconteceu, o que vocês trabalharam e o que ficou combinado. Só a sua voz é gravada, e ela não sai deste computador.</p><div class="btnrow"><button class="btn pri" data-act="gr-dit-mais" data-id="'+s.id+'">'+I.mic+'Começar a ditar</button></div>';
  return h+'</section>' }
function abreDitado(sid){var s=R.sessById(sid); if(!s)return; var f=function(){return corpoD(s)}; abre({tela:'dit',sid:sid,corpo:f},function(){return R.hdr('Ditar o que aconteceu',subS(s))+'<div id="gr-corpo">'+f()+'</div>'},true);pintaTr()}
ACT['gr-dita']=function(b){abreDitado(Number(b.dataset.id))};
ACT['gr-dit-mais']=function(b){ if(REC){R.toast('Já há uma gravação em andamento.');return} var s=R.sessById(Number(b.dataset.id)); if(!s)return; b.disabled=true; cede(); comeca(s,'dit').then(function(ok){if(!ok){retoma();desenha();return} temModelo(modelo()).then(function(t){if(t)equipe().catch(function(){})})}) };
ACT['gr-dit-tr']=function(b){depoisDoDitado(gDe(b))};
function limpaDit(s){return Promise.all(daSessao(s,'dit').filter(function(g){return g.usado}).map(apagaTudo)).catch(function(){})}
/* o áudio só sai depois de o texto estar mesmo guardado: lê de volta o que ficou na memória do navegador */
function depois(t){setTimeout(function(){R.toast(t)},80)} /* o app apaga o recado do mesmo toque quando não consegue salvar */
function guardada(s){ clearTimeout(GT.d); if(R.guarda()===false)return null; try{var d=JSON.parse(ls(R.chave())).sess.filter(function(x){return x.id===s.id})[0]; return d&&d.dit&&d.dit.t===s.dit.t?d:null}catch(e){return null} }
ACT['gr-dit-copia']=function(b){var s=R.sessById(Number(b.dataset.id)); R.copy(s.dit.t,'Texto copiado.'); if(guardada(s))limpaDit(s); else depois('Texto copiado, mas ele não ficou guardado aqui: a memória do navegador está cheia. O áudio continua guardado.')};
/* entra só pelo toque dele, no fim da folha aberta desta sessão */
ACT['gr-usa']=function(b){ var s=R.sessById(Number(b.dataset.id)); if(!s||!s.dit||!s.dit.t.trim())return; var ss=!!id('ss'); ACT.close(); if(!ss&&!(id('cd-doc')&&R.CAD.sid===s.id)){R.UI.ptab='prontuario';R.abreCad(s.pid,s.id);R.go('app-prontuario',true)}
  var d=id(ss?'ss-doc':'cd-doc'); if(!d||!d.isContentEditable){R.toast('A folha desta sessão não está aberta para escrever. O texto continua em Ver o que ditei.');return}
  var tira=function(h){return h.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'')}, ps=[]; /* igual ao que o rascunho faz ao guardar */
  s.dit.t.split('\n').forEach(function(x){if(x.trim()){var e=document.createElement('p');e.textContent=x.trim();d.appendChild(e);ps.push(tira(e.outerHTML))}}); d.dispatchEvent(new Event('input',{bubbles:true})); d.lastElementChild.scrollIntoView({block:'center',behavior:'instant'});
  if(ss)window.RastroSessao.solta(); else R.solta(); var v=guardada(s), hs=v?[v.rasc,v.rascFix].concat(Object.keys(v.rascs||{}).map(function(k){return v.rascs[k]})).map(function(r){return r&&r.h||''}).join('\n'):'';
  if(v&&ps.every(function(x){return hs.indexOf(x)>=0})){limpaDit(s); R.toast(corrige(s)?'Ditado no fim da correção. Confira antes de aprovar.':'Ditado no fim do rascunho. Confira antes de aprovar.')}
  else depois('O ditado está na folha, mas o rascunho não ficou guardado: a memória do navegador está cheia. O áudio continua guardado.') };

/* o programa que transcreve e o espaço usado */
function abreModelo(gid){ var f=function(){ if(BX)return '<section><p id="gr-bx-t">Baixando.</p><div class="gr-prog" id="gr-bx" role="progressbar" aria-label="Download" aria-valuemin="0" aria-valuemax="100"></div><div class="btnrow"><button class="btn" data-act="gr-bx-para">Parar</button></div></section>';
    return '<section><p>Para virar texto sem o áudio sair daqui, o Easy Psico usa o Whisper, um programa aberto que roda dentro do navegador. Ele é baixado uma vez só. Na hora de transcrever, ele fica sem acesso à internet.</p>'+modelos().map(function(k,i){return '<div class="btnrow"><button class="btn'+(i?'':' pri')+'" data-act="gr-baixa" data-k="'+k+'" data-g="'+(gid||'')+'">Baixar '+(modelos().length>1?MODELOS[k].n.toLowerCase()+', ':'')+mb(tamDe(k))+'</button></div>'}).join('')
     +'<p class="hint">Este modelo é o menor e erra bastante em remédio, número e termo técnico. Serve de rascunho, sempre com a sua conferência.</p></section>'};
  abre({tela:'mod',corpo:f},function(){return R.hdr('Programa de transcrição','Roda neste computador')+'<div id="gr-corpo">'+f()+'</div>'},true);pintaBx() }
ACT['gr-baixa']=function(b){var gid=b.dataset.g; baixa(b.dataset.k).then(function(ok){ if(!ok)return; var g=CACHE.get(gid), s=g&&sessDe(g); if(!aberta('mod')){R.toast('Programa de transcrição pronto.');return} if(!s){abreEspaco();return} if(g.tipo==='dit'){abreDitado(s.id);depoisDoDitado(g)} else{abreSessao(s.id);transcreve(g)} })};
ACT['gr-bx-para']=function(){if(BX)BX.ab.abort()};
function abreEspaco(){ var MD=null, f=function(){ var l=Array.from(CACHE.values()).filter(function(g){return g.modo===R.modo()}).sort(function(a,b){return b.ini-a.ini}), t=l.reduce(function(a,g){return a+(g.som?g.bytes:0)},0);
    return '<section><p>'+(l.length?'Áudio guardado: '+mb(t)+'. ':'Nenhum áudio guardado. ')+'Ele fica só neste navegador e não vai na cópia de segurança. O arquivo não tem senha própria: quem entrar neste computador com o seu usuário consegue ouvir.</p>'+(l.length?'<div class="rows">'+l.map(function(g){var s=sessDe(g); return '<div class="row gr-l"><span class="t num">'+dm(g.data)+'</span><span class="d">'+escH(g.nome)+'<small>'+(g.tipo==='dit'?'Ditado':'Sessão')+' de '+dur(g.dur)+'. '+somT(g)+(s?'':' A sessão não existe mais.')+'</small></span>'+(REC&&REC.g.id===g.id?'':'<button class="btn sm danger" data-act="gr-tira" data-g="'+g.id+'">Apagar</button>')+'</div>'}).join('')+'</div>':'')+'</section><section><h4>Programa de transcrição</h4>'
     +(MD===null?'<p>Conferindo.</p>':MD?'<p>Baixado, '+mb(MD)+'.</p><div class="btnrow"><button class="btn danger" data-act="gr-mod-tira">Apagar o programa</button></div>':'<p>Ainda não foi baixado.</p><div class="btnrow"><button class="btn" data-act="gr-mod">Baixar</button></div>')+'</section>'};
  abre({tela:'esp',corpo:f},function(){return R.hdr('Áudio e transcrição neste computador')+'<div id="gr-corpo">'+f()+'</div>'},true);
  tx('m','readonly',function(s){return s.getAll()}).then(function(a){MD=a.reduce(function(s,x){return s+x.n},0);desenha()}).catch(function(){MD=0;desenha()}) }
ACT['gr-espaco']=abreEspaco; ACT['gr-mod']=function(){abreModelo()};
ACT['gr-mod-tira']=function(b){duas(b,'Apagar mesmo?',function(){dispensa();tx('m','readwrite',function(s){return s.clear()}).then(abreEspaco)})};

/* Esc com uma destas janelas aberta por cima do modo sessão fecha a janela, não a sessão */
window.addEventListener('keydown',function(ev){var m=R.UI.modal; if(ev.key!=='Escape'||!m||(m.k!=='gr'&&m.k!=='urg')||!id('ss'))return; if(m.k==='urg'&&id('urg-f')&&[].some.call(id('urg-f').querySelectorAll('input'),function(i){return i.value!==i.defaultValue})){ev.preventDefault();ev.stopImmediatePropagation();return} /* texto digitado não se perde com Esc */ ev.preventDefault(); ev.stopImmediatePropagation(); ACT.close()},true);
document.addEventListener('click',function(){setTimeout(function(){if(TOCA&&!document.querySelector('.gr-oi'))cala()},0)});

window.RastroGravacao={ texto:function(sid){var f=fontesT(sid); return [f.ditado,f.transcricao].filter(Boolean).join('\n\n')}, fontes:fontesT, ao:function(f){OUV.push(f); return function(){OUV=OUV.filter(function(x){return x!==f})}}, gravando:gravando, estado:estado, naCopia:naCopia, reaplica:function(){return reaplica().catch(function(){})},
  naSessao:naSessao, sai:function(){if(REC&&REC.g.tipo==='sessao')para()}, noCad:noCad, ficha:ficha, vale:function(pid){var p=R.pac(pid); return p?vale(p):{ok:false,pq:''}},
  /* só para os testes */ _:{cache:function(){return CACHE},rec:function(){return REC},tr:function(){return TR},motor:MOTOR,pedacos:pedacos,tx:tx,varre:varre,trechos:trechos,transcreve:transcreve,modelos:MODELOS,novaParte:function(){novaParte(REC.l)},tamDe:tamDe,dispensa:dispensa} };
function liga(){var C=window.RastroChamada; if(C&&C.ao&&liga.c!==C){liga.c=C;C.ao(mudouChamada)}}
liga(); document.addEventListener('DOMContentLoaded',liga);
leTudo().then(reaplica).then(varre).then(desenha).catch(function(){});
/* outra janela retirou um consentimento */
window.addEventListener('storage',function(ev){if(ev.key===kRet())reaplica().catch(function(){})});
setInterval(function(){varre().catch(function(){})},36e5);
document.addEventListener('visibilitychange',function(){if(!document.hidden&&!REC&&!TR)leTudo().then(varre).then(desenha).catch(function(){})});
})();
