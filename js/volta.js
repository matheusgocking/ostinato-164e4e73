/* A volta: o que muda aqui vai para o Controle Único (30/12/2026).
   js/ligacao.js lê o Controle Único e junta aqui (a ida). Este arquivo faz o caminho contrário: compara os dados daqui com a
   última leitura (C.soAqui, em js/copia.js), traduz cada diferença numa mudança e entrega a js/no-controle-unico.js, que mexe
   lá do jeito que os botões de lá mexem. Regras:
   - só vai o que foi mudado apenas aqui; mudou dos dois lados, não vai (fica em "Ver diferenças");
   - vão: situação e remarcação das sessões, sessão marcada à parte, dia e hora fixos, valor, nome, contatos, link, encerrar e
     retomar, paciente novo, recebimento, horários divulgados e compromissos. O resto (registros, caderno, tags) fica aqui;
   - na primeira vez, e quando forem mais de 20 de uma vez, espera a pessoa conferir a lista;
   - o que o Controle Único não aceita fica na lista "Não foram", com o motivo, e só se tenta de novo quando mudar. */
(function(){
"use strict";
var C=window.RastroCopia, R=null, K='ostinato-manda', K_NAO='ostinato-nao-foram', MUITAS=20;
var F=null, NAO=null, LISTA=null, V={};
function ls(k){try{return localStorage.getItem(k)}catch(e){return null}}
function poe(k,v){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}
V.ligada=function(){return ls(K)==='1'};
function nao(){if(!NAO){try{NAO=JSON.parse(ls(K_NAO))||{}}catch(e){NAO={}}} return NAO}
function guardaNao(){poe(K_NAO,Object.keys(nao()).length?JSON.stringify(NAO):null)}
function r2(v){return Math.round(v*100)/100}
function mais(d,n){return R.iso(R.addDays(R.parse(d),n))}
function marcada(s){return s.status==='agendada'||s.status==='confirmada'}
/* a situação numa palavra; falta sem cobrança é, lá, a que avisou: não acontece e não cobra */
function sit(s){return marcada(s)?'agendada':s.status==='realizada'?(s.cortesia?'cortesia':'realizada'):s.status==='falta'&&s.cobrar?'falta':'cancelada'}
var SITX={agendada:'volta a marcada',realizada:'realizada',cortesia:'cortesia',falta:'falta cobrada',cancelada:'não haverá (não cobra)'};
function h0(h){return Number(String(h).slice(0,2))}
function sigCp(c){return JSON.stringify([c.tit,c.date,c.ini,c.fim,c.rep,c.onde||'',c.rep==='nao'?0:c.ex||{}])}

/* ---------- a lista de mudanças ---------- */
/* cada uma: {o:o que se manda, tx:como se lê, d:o que anotar depois de gravar}. Devolve as desta rodada; as que dependem de
   outra (sessões de quem mudou de horário, dinheiro de quem mudou a agenda) vêm na rodada seguinte. */
function monta(){ var A=C.soAqui(F); if(!A)return null;
  var S=R.dados(), l=[], T=R.TODAY, FIM=mais(T,90), porS={}, porP={}, parP={}, parS={}, cedo={}; S.sess.forEach(function(s){porS[s.id]=s}); S.pac.forEach(function(p){porP[p.id]=p});
  A.par.pac.forEach(function(x){parP[x[0]]=x[1]}); A.par.sess.forEach(function(x){parS[x[0]]=x[1]});
  var poeL=function(o,tx,d){l.push({o:o,tx:tx,d:d||{}})}, dn=function(d){return R.dm(d)};
  /* paciente. Quem muda de horário, encerra ou retoma vai primeiro, e o resto da pessoa na rodada seguinte; recusado, o resto segue */
  var hor={}, sai={}, segura=function(id){if(!nao()[JSON.stringify(l[l.length-1].o)])cedo[id]=1};
  A.so.forEach(function(x){ if(x.k!=='pac')return; var p=porP[x.l], f=x.f, n=p.nome; if(!f.cu)return;
    if(x.g==='dow'){ if(!p.ativo)return; hor[p.id]=1; var mv=[], ini='';
      A.par.sess.forEach(function(y){var s=porS[y[0]], g=y[1]; if(!s||s.pid!==p.id||g.date<T||sit(g)!=='agendada'||s.de||s.extra||!marcada(s))return; if(R.parse(s.date).getDay()===p.dow%7&&s.hora===p.hora){mv.push([s,g]); if(!ini||s.date<ini)ini=s.date}});
      if(!ini){ini=T;while(R.parse(ini).getDay()!==p.dow%7)ini=mais(ini,1)}
      var ate=mv.reduce(function(m,y){return y[1].date<m?y[1].date:m},ini); if(ate<T)ate=T;
      poeL({t:'hor',cu:f.cu,de:[f.dow,f.hora,f.freq],dow:p.dow%7,nhora:p.hora,freq:p.freq,ini:ini,ate:ate},n+': horário fixo passa para '+R.DOW[p.dow%7]+', '+p.hora+(p.freq===14?', a cada 15 dias':'')+', a partir de '+dn(ini),{hor:p.id,ate:ate}); segura(p.id) }
    else if(x.g==='valor')poeL({t:'valor',cu:f.cu,de:f.valor,para:p.valor},n+': valor da sessão, de '+R.brl(f.valor)+' para '+R.brl(p.valor),{pac:p.id,g:['valor']});
    else if(x.g==='ativo'){ if(p.ativo)poeL({t:'volta',cu:f.cu},n+': atendimento retomado',{pac:p.id,g:['ativo'],tudo:1});
      else {var ult=S.sess.some(function(s){return s.pid===p.id&&s.date===T&&(s.status==='realizada'||s.status==='falta')}); sai[p.id]=1; poeL({t:'fim',cu:f.cu,data:ult?T:mais(T,-1)},n+': atendimento encerrado',{pac:p.id,g:['ativo']})} segura(p.id) }
    else if(/^(nome|nasc|meet|cpf|tel|email|genero)$/.test(x.g)){ var v=p[x.g]||''; if(x.g==='genero'&&!/^[MF]$/.test(v))return; if(x.g==='nome'&&!v.trim())return;
      poeL({t:'dado',cu:f.cu,c:x.g,para:v},n+': '+{nome:'nome',nasc:'nascimento',meet:'link do Meet',cpf:'CPF',tel:'celular',email:'e-mail',genero:'gênero'}[x.g]+(v?'':' apagado'),{pac:p.id,g:[x.g]}) } });
  /* paciente novo */
  S.pac.forEach(function(p){ if(parP[p.id]||p.cu||p.cod||!p.ativo)return; cedo[p.id]=1; var ds=S.sess.filter(function(s){return s.pid===p.id&&s.status!=='cancelada'}).map(function(s){return s.date}).sort(), ini=ds[0]&&ds[0]<T?ds[0]:T;
    if(ds.length&&ds[0]>T)ini=ds[0]; poeL({t:'pac',nome:p.nome,valor:p.valor,dow:p.dow%7,hora:p.hora,freq:p.freq,meet:p.meet||'',genero:p.genero||'',inicio:ini},p.nome+': paciente novo, '+R.DOW[p.dow%7]+', '+p.hora+', '+R.brl(p.valor),{novo:p.id}) });
  /* sessões que existem dos dois lados */
  A.so.forEach(function(x){ if(x.k!=='sess')return; var s=porS[x.l], f=x.f, p=s&&porP[s.pid], fp=p&&parP[p.id]; if(!fp||!fp.cu||cedo[p.id])return; var b={cu:fp.cu,data:f.date,hora:f.hora};
    if(x.g==='date'){ if(s.status==='cancelada'||s.date>FIM||(hor[p.id]&&!s.de))return; poeL(Object.assign({t:'rem',ndata:s.date,nhora:s.hora},b),p.nome+': sessão de '+dn(f.date)+', '+f.hora+', passa para '+dn(s.date)+', '+s.hora,{s:s.id,rem:1}) }
    else if(x.g==='status'){ var a=sit(f), n=sit(s); if(a===n||(s.enc&&!p.ativo)||s.date!==f.date||s.hora!==f.hora)return; poeL(Object.assign({t:'sit',de:a,para:n},b),p.nome+': sessão de '+dn(s.date)+', '+SITX[n],{s:s.id,g:['status','cobrar','cortesia']}) }
    /* lá o preço é do paciente, não da sessão */
    else if(x.g==='valor'&&!s.cortesia&&s.status!=='cancelada'&&p.valor===fp.valor&&s.date===f.date){poeL(Object.assign({t:'preco',v:s.valor},b),p.nome+': sessão de '+dn(s.date)+' por '+R.brl(s.valor)); l[l.length-1].antes='lá o valor é um só por paciente'} });
  /* marcadas aqui à parte */
  A.sess.forEach(function(id){ var s=porS[id], p=s&&porP[s.pid], fp=p&&parP[p.id]; if(!fp||!fp.cu||cedo[p.id]||s.auto||s.status==='cancelada'||s.date>FIM)return;
    poeL({t:'nova',cu:fp.cu,data:s.date,hora:s.hora,para:sit(s)},p.nome+': sessão marcada em '+dn(s.date)+', '+s.hora,{s:s.id}) });
  /* dinheiro: o recebido aqui que o Controle Único ainda não sabe */
  var tot=C.dinheiro(S), pos={}, novo0=false; A.so.forEach(function(x){ if(x.k!=='sess'||x.g!=='pago')return; var s=porS[x.l]; if(!s||!!s.pago===!!x.f.pago)return; var d=pos[s.pid]=pos[s.pid]||{v:0,f:''}; d.v+=s.pago?s.valor:-x.f.valor; if(s.pago&&s.forma)d.f=s.forma });
  S.pac.forEach(function(p){ var fp=parP[p.id], d=pos[p.id]; if(!fp||!fp.cu)return; if(p.pgCu===undefined){p.pgCu=r2((tot[p.id]||0)-(d?d.v:0)-((p.cred||0)-(p.credCu||0)));novo0=true}
    var v=r2((tot[p.id]||0)-p.pgCu); if(!v||cedo[p.id])return;
    poeL({t:'pag',cu:fp.cu,valor:v,meio:{'Pix':'pix','Transferência':'transferencia','Dinheiro':'dinheiro','Cartão':'cartao'}[d&&d.f||p.credF]||'pix',pg:p.pgCu},p.nome+': '+(v>0?'recebido '+R.brl(v):'recebimento de '+R.brl(-v)+' desfeito'),{din:p.id}) });
  if(novo0)C.anota([]);
  /* horários da semana */
  if(F.hr&&S.cfg&&S.cfg.hrVeio){ var L=S.cfg, d0=L.disp||{}, e0=L.exp||{}, d1=F.hr.disp, e1=F.hr.exp, cel=[], dono={}; S.pac.forEach(function(p){if(p.ativo)dono[p.dow%7+'-'+h0(p.hora)]=1}); F.pac.forEach(function(p){if(p.ativo)dono[p.dow+'-'+h0(p.hora)]=1});
    for(var w=0;w<7;w++)for(var x=0;x<24;x++){var k=w+'-'+x, pd=w>0&&x>=7&&x<20, at=function(e,d){return d[k]?1:k in e?(e[k]?1:0):pd?1:0}; if(dono[k])continue;
      if(!!d0[k]!==!!d1[k]||at(e0,d0)!==at(e1,d1))cel.push([k,d0[k]?'divulgado':at(e0,d0)?'reservado':''])}
    if(cel.length&&V.hrMexeu())poeL({t:'hr',cel:cel},'Horários da semana: '+cel.slice(0,4).map(function(c){return R.DOW[Number(c[0].charAt(0))]+', '+c[0].slice(2)+'h, '+({divulgado:'divulgado',reservado:'não divulgado'}[c[1]]||'sem atendimento')}).join('; ')+(cel.length>4?' e mais '+(cel.length-4):''),{hr:1}) }
  /* compromissos */
  var M=S.cuCp||{}, dados=function(c){return {tit:c.tit,date:c.date,ini:c.ini,fim:c.fim,rep:c.rep,onde:c.onde||'',nota:c.nota||'',ex:c.ex||{}}}, vivos={}, porC={}; S.comp.forEach(function(c){porC[c.id]=c; if(c.cu)vivos[c.cu]=1});
  A.comp.forEach(function(id){var c=porC[id]; if(!c||c.cu)return; poeL(Object.assign({t:'cpn'},dados(c)),'Compromisso novo: '+c.tit+', '+dn(c.date)+', '+c.ini+(c.rep==='nao'?'':c.rep==='semana'?', toda semana':', todo mês'),{cp:id})});
  S.comp.forEach(function(c){ if(c.cu&&M[c.cu]&&c.rep!=='nao'&&M[c.cu]!==sigCp(c))poeL(Object.assign({t:'cps',cu:c.cu},dados(c)),'Compromisso mudado: '+c.tit,{cp:c.id})});
  var jaC={}; A.so.forEach(function(x){ if(x.k!=='comp'||jaC[x.l])return; var c=porC[x.l], f=x.f; if(!c||x.g==='nota'||(c.cu&&M[c.cu]&&c.rep!=='nao'))return; jaC[x.l]=1;
    poeL({t:'cpe',cu:f.cu||'',orig:f.cuo||f.date,tit:c.tit,date:c.date,ini:c.ini,fim:c.fim,onde:c.onde||''},'Compromisso mudado: '+c.tit+', '+dn(c.date)+', '+c.ini,{cp:c.id}) });
  Object.keys(M).forEach(function(k){if(!vivos[k])poeL({t:'cpd',cu:k},'Compromisso apagado: '+(JSON.parse(M[k])[0]),{cpx:k})});
  A.apag.forEach(function(f){ if(f.cu&&M[f.cu])return; poeL({t:'cpd',cu:f.cu||'',orig:f.cur?f.cuo||f.date:''},'Compromisso apagado: '+f.tit+', '+dn(f.date),{}) });
  l.forEach(function(x){ x.sig=JSON.stringify(x.o); if(/^cp/.test(x.o.t)&&x.o.t!=='cpn'&&!x.o.cu)x.antes='é do Lastro: mude no site de lá' });
  return l}
/* mexeu nos horários daqui depois da última vez que vieram de lá */
V.hrMexeu=function(){var c=R.dados().cfg, l=function(o){var r={}; Object.keys(o||{}).sort().forEach(function(k){if(/^[0-6]-([0-9]|1\d|2[0-3])$/.test(k))r[k]=o[k]?1:0}); return r}; return JSON.stringify([l(c.disp),l(c.exp)])!==c.hrVeio};

/* ---------- gravar lá e anotar aqui ---------- */
function anota(G,l,res){ var S=R.dados(), lin=[], som=[], chS={}, pc={}; G.pac.forEach(function(p){if(p.cu)pc[p.cu]=p}); G.sess.forEach(function(s){chS[s.pid+'|'+s.date+'|'+s.hora]=s});
  var fDe=function(s){var p=S.pac.filter(function(x){return x.id===s.pid})[0], f=p&&pc[p.cu]; return f?chS[f.id+'|'+s.date+'|'+s.hora]:null}, sess=function(id){return S.sess.filter(function(s){return s.id===id})[0]};
  /* todas as sessões daqui que batem com uma de lá passam a ter base certa */
  var todas=function(pid,de){S.sess.forEach(function(s){if(s.pid!==pid||s.date<de)return; var f=fDe(s); if(f){lin.push({k:'sess',l:s.id,f:f,pid:pid}); if(marcada(s))preco(s,f)} else if(marcada(s))lin.push({k:'sess',l:s.id,f:null})})};
  var alinha={}, din={}, tot, mudouLugar=false;
  /* a sessão que mudou de dia ou entrou à parte fica com o preço que tem lá */
  var preco=function(s,f){ if(s.cortesia||f.valor===s.valor)return; var p=S.pac.filter(function(y){return y.id===s.pid})[0]; if(s.pago&&p)p.pgCu=r2((p.pgCu||0)+f.valor-s.valor); s.valor=f.valor };
  l.forEach(function(x,i){ var d=x.d, r=res[i]; if(!r||!r.ok)return; if(d.din){alinha[d.din]=1;din[d.din]=x.o.meio}
    var quem=d.novo||d.hor||(d.g&&d.g[0]==='ativo'&&d.pac)||(d.s&&(sess(d.s)||{}).pid); if(quem)alinha[quem]=1;
    if(d.novo){var p=S.pac.filter(function(q){return q.id===d.novo})[0]; p.cu=r.id; p.pgCu=0; if(pc[r.id]){lin.push({k:'pac',l:p.id,f:pc[r.id]}); S.sess.forEach(function(s){if(s.pid===p.id&&s.auto)delete s.auto}); todas(p.id,'')}}
    if(d.pac&&pc[x.o.cu])lin.push({k:'pac',l:d.pac,f:pc[x.o.cu],g:d.g}); if(d.tudo)todas(d.pac,R.TODAY);
    if(d.hor){if(pc[x.o.cu])lin.push({k:'pac',l:d.hor,f:pc[x.o.cu],g:['dow','hora','freq']}); todas(d.hor,d.ate)}
    if(d.s){var s=sess(d.s), f=s&&fDe(s); if(f){lin.push({k:'sess',l:s.id,f:f,pid:s.pid,g:d.g}); if(!d.g)preco(s,f)}
      if(d.rem){var gp=pc[x.o.cu], v=gp&&chS[gp.id+'|'+x.o.data+'|'+x.o.hora]; if(v&&v.status==='cancelada')som.push({f:v,pid:s.pid}); som.push({f:{date:s.date,hora:s.hora},pid:s.pid,tira:1})}}
    if(d.hr&&G.hr){R.dados().cfg.hrVeio=JSON.stringify([ord(G.hr.disp),ord(G.hr.exp)])}
    if(d.cp){var c=S.comp.filter(function(y){return y.id===d.cp})[0]; if(c){if(r.id)c.cu=r.id; if(x.o.t!=='cpe'){S.cuCp=S.cuCp||{};S.cuCp[c.cu]=sigCp(c)} var fc=G.comp.filter(function(y){return y.cu===c.cu&&y.date===c.date&&y.ini===c.ini})[0]; if(fc&&c.rep==='nao')lin.push({k:'comp',l:c.id,f:fc})}}
    if(d.cpx&&S.cuCp){delete S.cuCp[d.cpx]} });
  /* o dinheiro lá paga da sessão mais antiga para a mais nova: as marcas daqui acompanham, se não sobrou nada por mandar */
  tot=C.dinheiro(S);
  Object.keys(alinha).forEach(function(id){ id=Number(id); var p=S.pac.filter(function(y){return y.id===id})[0], g=p&&pc[p.cu]; if(!g||(!din[id]&&r2((tot[id]||0)-(p.pgCu||0))))return;
    S.sess.forEach(function(s){if(s.pid!==id)return; var f=fDe(s); if(!f)return; if(!!s.pago!==!!f.pago){mudouLugar=true; s.pago=f.pago; if(f.pago)s.forma=s.forma||{pix:'Pix',transferencia:'Transferência',dinheiro:'Dinheiro',cartao:'Cartão'}[din[id]]||'Pix'; else {s.forma='';s.recibo=false;delete s.cred;delete s.pct}} lin.push({k:'sess',l:s.id,f:f,pid:id,g:['pago','forma','recibo']})});
    if(g.cred)p.cred=p.credCu=g.cred; else {delete p.cred;delete p.credCu;delete p.credF} p.pgCu=C.dinheiro(S)[id]||0 });
  if(mudouLugar){C.zera(); if(Object.keys(din).length)R.toast("No Controle Único o dinheiro paga primeiro a sessão mais antiga em aberto. A marca de pago passou para ela.")}
  /* a mesma sessão pode vir em mais de uma anotação: a linha inteira primeiro, os campos depois */
  return C.anota(lin.sort(function(a,b){return (a.g?1:0)-(b.g?1:0)}),som)}
function ord(o){var r={}; Object.keys(o||{}).sort().forEach(function(k){r[k]=o[k]?1:0}); return r}

V.leu=function(G){F=G};
V.pendentes=function(){ if(!F||!R)return []; var l=monta(); return l?l.filter(function(x){return x.tx&&!x.antes&&!nao()[x.sig]}):[]};
/* W: a página do Controle Único. junta(G): a ida, com a leitura nova. Devolve quantas foram. */
V.manda=function(W,junta,conferido){ var n=0, volta=0, falhas=0;
  if(!F)return Promise.resolve({n:0}); LISTA=null;
  var roda=function(){ var l=monta(); if(!l)return Promise.resolve(); var vale={}; l.forEach(function(x){vale[x.sig]=1; if(x.antes&&!nao()[x.sig]){nao()[x.sig]={m:x.antes,t:x.tx};falhas++}});
    if(volta===0){Object.keys(nao()).forEach(function(k){if(!vale[k])delete NAO[k]}); guardaNao()}
    l=l.filter(function(x){return !nao()[x.sig]}); if(!l.length||volta>=6){guardaNao(); return Promise.resolve()}
    if(volta===0&&!conferido&&l.filter(function(x){return x.tx}).length>MUITAS){LISTA=l; return Promise.resolve()}
    volta++; var res=JSON.parse(JSON.stringify(W.EasyPsicoEscreve(JSON.parse(JSON.stringify(l.map(function(x){return x.o})))))), G=JSON.parse(JSON.stringify(W.EasyPsicoLe().dados));
    l.forEach(function(x,i){ if(res[i].ok){if(x.tx)n++} else {nao()[x.sig]={m:res[i].nao,t:x.tx||'Recebimento'};falhas++} }); guardaNao();
    if(!anota(G,l,res))return Promise.reject(new Error('Não coube na memória deste navegador.'));
    return junta(G).then(function(){F=G; return roda()}) };
  return roda().then(function(){return {n:n,falhas:falhas,lista:LISTA}})};
/* faz de conta: o que iria e o que não seria aceito, sem gravar */
V.ensaia=function(W){ var l=V.pendentes(); if(!l.length)return []; var r=W.EasyPsicoEscreve(JSON.parse(JSON.stringify(l.map(function(x){return x.o}))),true); return l.map(function(x,i){return {t:x.tx,nao:r[i].nao||''}})};
V.naoForam=function(){var o=nao(); return Object.keys(o).map(function(k){return o[k]})};
V.liga=function(s){poe(K,s?'1':null)};
V.esperando=function(){return LISTA?LISTA.length:0};
addEventListener('storage',function(e){if(e.key===K_NAO)NAO=null});
function pronto(){R=window.Rastro}
if(document.readyState==='complete')pronto(); else addEventListener('load',pronto);
window.RastroVolta=V;
})();
