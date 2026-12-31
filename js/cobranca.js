/* Cobrança do Easy Psico (24/12/2026): recebimento, crédito, pacote, falta, declaração, recibo e fechamento do mês.
   Campos opcionais que este arquivo grava (dado antigo, sem eles, continua abrindo):
   p.cred  = dinheiro já recebido que ainda não tem sessão, em reais; p.credF = a forma em que entrou. Só vira receita quando paga uma sessão.
   p.devol = [{em,v}], o que foi devolvido ao paciente.  p.pacotes = [{id,n,em,f}], recebimentos de várias sessões de uma vez.
   s.cred  = quanto desta sessão foi pago com crédito.  s.pct = o pacote de onde ela saiu.  s.aviso (true: 24 horas ou mais) e s.motivo = a falta.
   A receita de cada sessão entra no mês da sessão, também quando é paga antes. Tudo é anotação: nada aqui movimenta dinheiro. */
(function(){
"use strict";
var R=window.Rastro, ACT=R.ACT, escH=R.escH, brl=R.brl, dm=R.dm, dmy=R.dmy, plural=R.plural, TODAY=R.TODAY, pac=R.pac;
var FORMAS=['Pix','Transferência','Dinheiro','Cartão'], AVISO=24; /* AVISO: o prazo do contrato de exemplo (docTxt em app.js) */
function S(){return R.dados()}
function $(s){return document.querySelector(s)}
function r2(v){return Math.round(v*100)/100}
function rs(v){return String(brl(v)).replace(/,00$/,'')}
function soma(l){return r2(l.reduce(function(t,s){return t+s.valor},0))}
function porData(a,b){return a.date+a.hora<b.date+b.hora?-1:a.date+a.hora>b.date+b.hora?1:0}
function marcada(s){return s.status==='agendada'||s.status==='confirmada'}
function doPac(pid){return S().sess.filter(function(s){return s.pid===pid}).sort(porData)}
function devidas(pid){return doPac(pid).filter(function(s){return !s.pago&&R.due(s)>0})}
function futuras(pid){return doPac(pid).filter(function(s){return marcada(s)&&s.date>=TODAY&&!s.cortesia})}
function dias(d){return Math.round((R.parse(TODAY)-R.parse(d))/864e5)}
function ha(d){var n=dias(d);return n<=0?'hoje':n===1?'ontem':'há '+n+' dias'}
function lista(l){return l.length>1?l.slice(0,-1).join(', ')+' e '+l[l.length-1]:l[0]||''}
function mesDe(ym){return R.MES[Number(ym.slice(5))-1]}
function menor(p){return p.tipo==='Criança'||p.tipo==='Adolescente'}
function rosto(p,t){var P=window.RastroPersonagens;return P&&P.mini?P.mini(p,t):''}

/* ---------- valor digitado: 180 | 180,00 | 1.800 | 1800,5 | R$ 200 ---------- */
function valor(v){
  var t=String(v==null?'':v).replace(/[^\d.,-]/g,''); if(!/\d/.test(t)||t.indexOf('-')>=0)return 0;
  var i=Math.max(t.lastIndexOf(','),t.lastIndexOf('.')), dec=i>=0&&(t.charAt(i)===','||t.indexOf(',')>=0||(t.split('.').length===2&&t.length-i<=3));
  var n=dec?t.slice(0,i).replace(/\D/g,'')+'.'+t.slice(i+1).replace(/\D/g,''):t.replace(/\D/g,'');
  return r2(Number(n))||0 }
function escreve(v){return Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}
/* o campo só ganha forma ao sair dele, para não brigar com quem digita */
document.addEventListener('focusout',function(ev){var t=ev.target;if(!t.hasAttribute||!t.hasAttribute('data-money'))return;var v=valor(t.value);if(v)t.value=escreve(v)});

/* ---------- crédito e pacote ---------- */
function poeCred(p,v,f,em){if(em&&(!(p.cred>0)||(p.credEm||'').slice(0,7)===em.slice(0,7)))p.credEm=p.cred>0&&p.credEm>em?p.credEm:em;else delete p.credEm;p.cred=r2((p.cred||0)+v);if(f)p.credF=f}
function tiraCred(p,v){p.cred=r2((p.cred||0)-v);if(!(p.cred>0)){delete p.cred;delete p.credF;delete p.credEm}}
function ligadas(p,k){return S().sess.filter(function(s){return s.pid===p.id&&s.pct===k.id})}
function vaga(p){return (p.pacotes||[]).filter(function(k){return ligadas(p,k).length<k.n})[0]}
function pagaComCred(p,s){s.pago=true;s.forma=p.credF||'';s.recibo=false;s.cred=s.valor;if(p.credEm)s.pagoEm=p.credEm;else delete s.pagoEm;var k=vaga(p);if(k)s.pct=k.id;tiraCred(p,s.valor)}
function limpa(s){s.pago=false;s.forma='';s.recibo=false;delete s.cred;delete s.cF;delete s.cE;delete s.pct;delete s.pagoEm}
/* tira o dinheiro de uma sessão que não vai mais ser cobrada. Vai para a próxima não paga; sem próxima, para uma em
   aberto; se nenhuma couber no valor, fica de crédito. Não chama mark() nem save(): quem chama cuida disso. Devolve o texto. */
function mover(s,guardar){
  if(!s||!s.pago)return '';
  var p=pac(s.pid), v=s.valor; if(!p)return '';
  poeCred(p,v,s.forma,s.pagoEm); limpa(s);
  if(!guardar){
    var l=doPac(p.id).filter(function(x){return x!==s&&!x.pago&&!x.cortesia&&(marcada(x)||R.due(x)>0)}), ch=s.date+s.hora;
    var n=l.filter(function(x){return x.date+x.hora>ch})[0]||l.filter(function(x){return R.due(x)>0})[0];
    if(n&&p.cred>=n.valor){pagaComCred(p,n);
      return 'O pagamento de '+brl(v)+' passou para a sessão de '+dm(n.date)+(p.cred?', e '+brl(p.cred)+' ficaram de crédito':'')+'.'} }
  return brl(v)+' ficaram de crédito de '+p.nome+'.' }
/* a forma escolhida paga a lista inteira; o crédito que houver entra antes */
function receber(l,f,em){var p=pac(l[0].pid);
  l.forEach(function(s){var c=Math.min(p.cred||0,s.valor),cf=p.credF,ce=p.credEm;s.pago=true;if(c!==s.valor)s.pagoEm=em||TODAY;else if(ce)s.pagoEm=ce;else delete s.pagoEm;s.recibo=false;s.forma=c===s.valor?(cf||f||''):f;delete s.cred;delete s.cF;delete s.cE;if(c>0){s.cred=r2(c);if(c<s.valor){if(cf)s.cF=cf;if(ce)s.cE=ce}tiraCred(p,c)}
    if(s.cred===s.valor){var k=vaga(p);if(k)s.pct=k.id}})}
ACT['unpay']=function(){var m=R.UI.modal,s=R.sessById(m.id),p=pac(s.pid),c=s.cred||0,f=c===s.valor?s.forma:s.cF||s.forma,ce=c===s.valor?s.pagoEm:s.cE||'',k;R.mark();
  if(s.pct&&c<s.valor){k=(p.pacotes||[]).filter(function(x){return x.id===s.pct})[0];if(k){k.n--;if(k.n<2){p.pacotes=p.pacotes.filter(function(x){return x!==k});ligadas(p,k).forEach(function(x){delete x.pct})}}}
  limpa(s);if(c)poeCred(p,c,f,ce);m.recibo=false;
  R.changedU('Recebimento desfeito.'+(c?' '+brl(c)+' voltaram para o crédito.':''))};
/* o crédito paga sozinho a próxima sessão que for marcada, por qualquer caminho (marcar, retomar, voltar para a agenda) */
var VIVAS=null;
function fotoVivas(){VIVAS={};S().sess.forEach(function(s){if(marcada(s))VIVAS[s.id]=1})}
var REC_=''; function recado(){var t=REC_;REC_='';return t}
function usa(){var antes=VIVAS;fotoVivas();REC_='';if(!antes)return;var pg=[];
  S().sess.filter(function(s){return marcada(s)&&!antes[s.id]&&!s.pago&&!s.cortesia&&s.date>=TODAY}).sort(porData).forEach(function(s){var p=pac(s.pid);if(p&&p.cred>=s.valor){pagaComCred(p,s);pg.push(s)}});
  if(!pg.length)return;
  REC_=' '+(pg.length===1?'A sessão de '+dm(pg[0].date)+' já está paga':'As sessões de '+lista(pg.map(function(s){return dm(s.date)}))+' já estão pagas')+' com o crédito que havia.' }
function usaNovas(){usa();var t=recado();if(t){R.guarda();R.render();R.toast(t.trim())}}
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('[data-act]');if(b&&/^(undo|reset)$/.test(b.dataset.act))fotoVivas();else usaNovas()});
document.addEventListener('keydown',function(ev){if((ev.ctrlKey||ev.metaKey)&&/^z$/i.test(ev.key))setTimeout(fotoVivas,0)});

/* ---------- receber: as formas de pagamento, no Financeiro, na ficha e na janela da sessão ---------- */
var REC=null, ABERTO=null, VERTUDO=false, Q=''; /* REC: 'p'+paciente (tudo) ou 's'+sessão */
function daChave(k){return k.charAt(0)==='p'?devidas(Number(k.slice(1))):[R.sessById(Number(k.slice(1)))].filter(Boolean)}
function formasH(k){var l=daChave(k);if(!l.length)return '';var p=pac(l[0].pid),t=soma(l),c=Math.min(p.cred||0,t),falta=r2(t-c);if(!t)return '';
  return '<div class="cb-fm" role="group" aria-label="Como recebeu"><span>'+(falta?'Recebi '+rs(falta)+' por':'Há crédito para pagar')+(c&&falta?' <small>('+rs(c)+' saem do crédito)</small>':'')+'</span>'
    +(falta?FORMAS:['Crédito']).map(function(f){return '<button class="btn sm" type="button" data-act="cb-recf" data-k="'+k+'" data-f="'+f+'">'+(falta?f:'Usar '+rs(t)+' do crédito')+'</button>'}).join('')+(falta&&window.RastroAno?'<label class="cb-dia">Entrou em <input type="date" data-cbdia max="'+TODAY+'" value="'+TODAY+'"></label>':'')+'</div>' }
/* o dia escolhido ao lado das formas; em branco ou no futuro, hoje */
function diaDe(b){var c=b.closest('.cb-fm,#sheet'),i=c&&c.querySelector('[data-cbdia]');return i&&i.value>='2000'&&i.value<=TODAY?i.value:TODAY}
function botaoRec(k,rot,nome){var ab=REC===k;return '<button class="btn sm" type="button" data-act="cb-rec" data-k="'+k+'" aria-expanded="'+ab+'" aria-label="'+(ab?'Fechar':rot+' de '+escH(nome))+'">'+(ab?'Fechar':rot)+'</button>'}
function foca(s){var e=$(s);if(e)e.focus()}
ACT['cb-rec']=function(b){var k=b.dataset.k;REC=REC===k?null:k;R.render();foca(REC?'[data-act="cb-recf"]':'[data-act="cb-rec"][data-k="'+k+'"]')};
ACT['cb-recf']=function(b){var l=daChave(b.dataset.k).filter(function(s){return !s.pago});REC=null;if(!l.length)return;
  var p=pac(l[0].pid),t=soma(l),f=b.dataset.f,em=diaDe(b);R.mark();receber(l,f==='Crédito'?'':f,em);
  R.changedU((f==='Crédito'?'Crédito usado: ':'Recebido de ')+p.nome+', '+brl(t)+(f==='Crédito'?'':', por '+f)+(l.length>1?', '+l.length+' sessões':'')+'.')};

/* ---------- cobrança pronta para copiar ---------- */
function cobTxt(p){var l=devidas(p.id),t=soma(l),c=Math.min(p.cred||0,t),um=l.length===1;
  var quem=menor(p)&&p.resp?p.resp.split(' ')[0].replace(',',''):p.tipo==='Casal'?R.curto(p):p.nome.split(' ')[0];
  return 'Olá, '+quem+'! Tudo bem? Passando para lembrar '+(um?'da sessão':'das sessões')+(menor(p)?' de '+p.nome.split(' ')[0]:'')+' que '+(um?'ficou':'ficaram')+' em aberto:\n\n'
    +l.map(function(s){return dm(s.date)+(s.status==='falta'?' (falta)':'')+': '+brl(s.valor)}).join('\n')
    +(c?'\n\nCrédito que você já tem: '+brl(c):'')+'\n\nTotal: '+brl(r2(t-c))+'.\n\nSe já tiver feito o pagamento, me avise para eu acertar aqui. Um abraço!' }
ACT['cb-cob']=function(b){R.copy(cobTxt(pac(Number(b.dataset.id))),'Cobrança copiada. Cole na conversa com o paciente.')};

/* ---------- tela Financeiro ---------- */
var LUPA='<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5"/><path d="M12 12l3.5 3.5"/></svg>';
function liso(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function sitS(s){return (s.status==='falta'?'Falta cobrada, ':'')+ha(s.date)}
function dataH(s){var k='s'+s.id;
  return '<div class="cb-d"><button class="cb-dm" type="button" data-act="sess" data-id="'+s.id+'"><b>'+dm(s.date)+'</b><small'+(R.recState(s)==='atraso'?' class="w"':'')+'>'+R.cap(sitS(s))+'</small><span>'+rs(s.valor)+'</span></button>'+botaoRec(k,'Receber','sessão de '+dm(s.date))+(REC===k?formasH(k):'')+'</div>' }
function pessoaH(x){var p=x.p,k='p'+p.id,ab=ABERTO===p.id,n=x.l.length,v=x.l[0],at=R.recState(v)==='atraso';
  return '<div class="f2-r cb-p"><button class="f2-rm" type="button" data-act="cb-ab" data-id="'+p.id+'" aria-expanded="'+ab+'">'+rosto(p)+'<span class="f2-n"><b>'+escH(p.nome)+'</b><small'+(at?' class="w"':'')+'>'+(n===1?R.cap(sitS(v)):n+' sessões, a mais antiga '+ha(v.date))+'</small></span><span class="f2-v">'+rs(soma(x.l))+'</span></button>'
    +'<span class="cb-2"><button class="btn sm cb-cp" type="button" data-act="cb-cob" data-id="'+p.id+'" aria-label="Copiar a cobrança de '+escH(p.nome)+'">Cobrar</button>'+botaoRec(k,n>1?'Receber tudo':'Receber',p.nome)+'</span>'+(REC===k?formasH(k):'')
    +(ab?'<div class="cb-ds">'+(n>1?x.l.map(dataH).join(''):'')+'<p class="cb-ac"><button class="link" type="button" data-act="pac" data-tab="financeiro" data-id="'+p.id+'">Abrir a ficha</button></p></div>':'')+'</div>' }
function pagaH(x){var s=x.s,p=pac(s.pid);
  return '<div class="f2-r pg"><button class="f2-rm" type="button" data-act="sess" data-id="'+s.id+'"><span class="f2-n"><b>'+escH(p.nome)+'</b><small>'+dm(s.date)+(s.forma?', por '+escH(s.forma):'')+(marcada(s)&&s.date>=TODAY?', adiantada':'')+'</small></span><span class="f2-v">'+rs(x.valor)+'</span></button></div>' }
function tit(t,qt,v){return '<div class="i2-t"><h2>'+t+'</h2><span class="f2-tt">'+(qt?'<small>'+qt+'</small><b>'+rs(v)+'</b>':'')+'</span></div>'}
function secoes(ym,M){
  var q=liso(Q).trim(), casa=function(p){return p&&(!q||liso(p.nome).indexOf(q)>=0)}, cur=TODAY.slice(0,7);
  var dev=S().pac.filter(casa).map(function(p){return {p:p,l:devidas(p.id)}}).filter(function(x){return x.l.length}).sort(function(a,b){return porData(a.l[0],b.l[0])});
  var todas=[].concat.apply([],dev.map(function(x){return x.l})), t=soma(todas), antes=soma(todas.filter(function(s){return s.date.slice(0,7)<cur}));
  var pg=M.items.filter(function(x){return x.k==='recebido'&&casa(pac(x.s.pid))}), tudo=VERTUDO||q||pg.length<=5, cr=S().pac.filter(function(p){return p.cred>0&&casa(p)});
  var ninguem='Ninguém com esse nome.';
  return '<div class="f2-2" id="cb-secs"><section class="i2-p">'+tit('Falta receber',dev.length?plural(dev.length,'paciente','pacientes')+', '+plural(todas.length,'sessão','sessões'):'',t)
    +(dev.length&&antes?'<p class="cb-q">'+(antes===t?'Tudo de meses anteriores.':rs(r2(t-antes))+' de '+mesDe(cur)+' e '+rs(antes)+' de meses anteriores.')+'</p>':'')
    +(dev.length?dev.map(pessoaH).join(''):'<p class="hj-ok">'+(q?ninguem:'Tudo o que você já atendeu está pago.')+'</p>')+'</section>'
    +'<section class="i2-p">'+tit('Recebido',pg.length?plural(pg.length,'sessão','sessões'):'',r2(pg.reduce(function(a,x){return a+x.valor},0)))
    +(pg.length?(tudo?pg:pg.slice(0,5)).map(pagaH).join('')+(tudo?'':'<p class="f2-mais"><button class="link" type="button" data-act="cb-vertudo">Ver as '+pg.length+'</button></p>'):'<p class="hj-ok">'+(q?ninguem:'Nada recebido em '+mesDe(ym)+'.')+'</p>')
    +(cr.length?'<div class="cb-cr"><h3>Crédito guardado</h3>'+cr.map(function(p){return '<button type="button" data-act="pac" data-tab="financeiro" data-id="'+p.id+'"><span>'+escH(p.nome)+'</span><b>'+rs(p.cred)+'</b></button>'}).join('')+'</div>':'')+'</section></div>' }
function vista(){
  TODAY=R.TODAY;var U=R.UI, ym=U.finRef, M=R.monthData(ym), cur=TODAY.slice(0,7), ja=r2(M.arec+M.atr), prev=r2(M.rec+ja+M.prev);
  if(U.finBuscaMes!==ym){VERTUDO=false;U.finBuscaMes=ym} /* a busca não se apaga ao trocar de mês */
  var nav='<button data-act="fin-nav" data-n="-1" aria-label="Mês anterior">‹</button><span>'+mesDe(ym)+' de '+ym.slice(0,4)+'</span><button data-act="fin-nav" data-n="1" aria-label="Próximo mês">›</button>';
  var partes=[];if(ja)partes.push(rs(ja)+' já atendidos');var pc=soma(S().sess.filter(function(s){return s.date.slice(0,7)===ym&&!s.cortesia&&!s.pago&&R.estado(s)==='aconf'}));if(pc)partes.push(rs(pc)+' por confirmar');if(r2(M.prev-pc)>0)partes.push(rs(r2(M.prev-pc))+' por atender');
  return '<div class="f2-topo"><h1>Financeiro</h1><div class="pbusca">'+LUPA+'<input id="cb-busca" type="search" placeholder="Buscar paciente" aria-label="Buscar no financeiro pelo nome do paciente" autocomplete="off" value="'+escH(Q)+'"></div><span class="i2-mes">'+nav+'</span>'
    +'<details class="mais"><summary class="btn sm" aria-label="Mais opções">…</summary><div class="mais-m">'+(ym!==cur?'<button data-act="fin-nav" data-n="0">Voltar para '+mesDe(cur)+'</button>':'')+'<button data-act="cb-fec">Fechamento do mês</button>'+(window.RastroAno?'<button data-act="an-ano">Fechamento do ano</button>':'')+'<button data-act="decl">Declaração para reembolso</button></div></details></div>'
    +'<div class="f2-1"><section class="i2-p"><div class="i2-t"><h2>'+R.cap(mesDe(ym))+'</h2></div><dl class="i2-calc"><div><dt>Previsto</dt><dd>'+rs(prev)+'</dd></div><div><dt><i>−</i>Recebido</dt><dd>'+rs(M.rec)+'</dd></div><div class="tot"><dt>'+(ym<cur?'Não entrou':'Ainda pode entrar')+' em '+mesDe(ym)+'</dt><dd>'+rs(r2(prev-M.rec))+'</dd></div></dl>'+(partes.length?'<p class="cb-pt">'+lista(partes)+'</p>':'')+'</section>'
    +'<section class="i2-p"><div class="i2-t"><h2>Recebido por mês</h2></div>'+window.RastroFinanceiro.barras(ym)+'</section></div>'+secoes(ym,M) }
ACT['cb-ab']=function(b){var id=Number(b.dataset.id);ABERTO=ABERTO===id?null:id;if(REC&&REC.charAt(0)==='s')REC=null;R.render();foca('[data-act="cb-ab"][data-id="'+id+'"]')};
ACT['cb-vertudo']=function(){VERTUDO=true;R.render()};
document.addEventListener('input',function(ev){if(ev.target.id!=='cb-busca')return;Q=ev.target.value;var b=$('#cb-secs');if(b)b.outerHTML=secoes(R.UI.finRef,R.monthData(R.UI.finRef))});

/* ---------- Financeiro da ficha ---------- */
function usadas(p,k){return ligadas(p,k).filter(function(s){return R.due(s)>0}).length}
function pacoteT(p,k){return usadas(p,k)+' de '+k.n+' usadas'}
function linhaF(s){var fut=marcada(s),k='s'+s.id;
  return '<div class="cb-l"><button class="cb-lm" type="button" data-act="sess" data-id="'+s.id+'"><span class="t">'+dm(s.date)+'</span><span class="d">'+(fut?'Paga antes da sessão':s.status==='falta'?'Falta cobrada':'Realizada')+'<small>'+s.hora+(s.forma?', por '+escH(s.forma):'')+'</small></span><span class="v">'+rs(s.valor)+(s.pago?'':'<small class="'+(R.recState(s)==='atraso'?'c-bad':'muted')+'">'+(R.recState(s)==='atraso'?'Em atraso':'Falta receber')+'</small>')+'</span></button>'+(s.pago?'':botaoRec(k,'Receber','sessão de '+dm(s.date))+(REC===k?formasH(k):''))+'</div>' }
function ficha(p){
  var dev=devidas(p.id), todas=doPac(p.id), l=todas.filter(function(s){return R.due(s)>0||(s.pago&&marcada(s))}).reverse(), k='p'+p.id, fr=todas.filter(function(s){return s.pago&&marcada(s)}).length;
  var presas=todas.filter(function(s){return s.status==='cancelada'&&s.pago}), pk=(p.pacotes||[]).filter(function(x){return usadas(p,x)<x.n});
  var sub=[];if(fr)sub.push(plural(fr,'sessão paga','sessões pagas')+' pela frente');pk.forEach(function(x){sub.push('Pacote de '+x.n+' de '+dm(x.em)+': '+pacoteT(p,x))});
  var h='<div class="panel cb-f"><div class="cb-res"><div><p class="cb-sd'+(dev.length?' dv':'')+'">'+(dev.length?'Falta receber '+rs(soma(dev))+', de '+plural(dev.length,'sessão','sessões'):'Nada em aberto')+'</p>'+sub.map(function(t){return '<p class="cb-sb">'+t+'</p>'}).join('')+'</div>'
    +'<div class="btnrow">'+(dev.length?botaoRec(k,dev.length>1?'Receber tudo':'Receber',p.nome)+'<button class="btn sm" data-act="cb-cob" data-id="'+p.id+'">Copiar cobrança</button>':'')+(p.ativo?'<button class="btn sm" data-act="pac-adiant" data-id="'+p.id+'">Receber adiantado</button>':'')+'</div>'+(REC===k?formasH(k):'')+'</div>';
  if(p.cred>0)h+='<div class="cb-cred"><p><b>'+brl(p.cred)+' de crédito.</b> '+(p.cred>=(p.valor||0)?'Paga a próxima sessão que você marcar.':'Entra no próximo recebimento.')+'</p><button class="btn sm" data-act="cb-dev" data-id="'+p.id+'">Registrar devolução</button></div>';
  if(presas.length)h+='<div class="cb-cred"><p><b>'+brl(soma(presas))+' pagos</b> por '+plural(presas.length,'sessão que não vai acontecer','sessões que não vão acontecer')+'.</p><button class="btn sm" data-act="cb-presas" data-id="'+p.id+'">Guardar como crédito</button></div>';
  h+='<h3>'+plural(l.length,'sessão','sessões')+' <small>'+brl(soma(l))+' ao todo</small></h3><div class="rows">'+(l.length?l.map(linhaF).join(''):'<p class="empty">Nada cobrado ainda.</p>')
    +(p.devol||[]).slice().reverse().map(function(d){return '<div class="cb-l"><div class="cb-lm"><span class="t">'+dm(d.em)+'</span><span class="d">Devolvido ao paciente</span><span class="v">− '+rs(d.v)+'</span></div></div>'}).join('')+'</div>';
  return h+'<div class="inline"><button class="btn sm" data-act="decl" data-id="'+p.id+'">Declaração para reembolso</button></div></div>' }
ACT['cb-presas']=function(b){var p=pac(Number(b.dataset.id));R.mark();doPac(p.id).forEach(function(s){if(s.status==='cancelada'&&s.pago)mover(s,true)});R.changedU('Agora são '+brl(p.cred)+' de crédito de '+p.nome+'.')};

/* ---------- janelas próprias (R.UI.modal.k começa com cb-) ---------- */
var X_='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function hdr(t,sub){return '<header><div><h3>'+t+'</h3>'+(sub?'<p>'+sub+'</p>':'')+'</div><button class="icon" data-act="close" aria-label="Fechar">'+X_+'</button></header>'}
function janela(m){return m.k==='cb-adi'?adiH(m):m.k==='cb-dev'?devH(m):fecH(m)}

/* receber adiantado: N sessões de uma vez */
function adiN(m){return Math.max(1,Math.min(52,Math.round(Number(m.n))||1))}
function adiConta(m){var p=pac(m.pid),n=adiN(m),l=futuras(p.id).filter(function(s){return !s.pago}).slice(0,n),sem=n-l.length;return {p:p,n:n,l:l,sem:sem,resto:r2(sem*p.valor),t:r2(soma(l)+sem*p.valor)}}
function adiMeio(m){var c=adiConta(m),dv=devidas(c.p.id);
  return (c.l.length?'<p>'+(c.l.length===1?'Paga a sessão de ':'Paga as sessões de ')+lista(c.l.map(function(s){return dm(s.date)}))+'.</p>':'')
    +(c.sem?'<p>'+(c.sem===1?'Uma sessão ainda não está marcada: ':c.sem+' sessões ainda não estão marcadas: ')+brl(c.resto)+' ficam de crédito e pagam as próximas que você marcar.</p>':'')
    +(dv.length?'<p class="c-warn">Este paciente ainda deve '+brl(soma(dv))+' de '+plural(dv.length,'sessão já feita','sessões já feitas')+'. Este recebimento não cobre essa parte.</p>':'')
    +'<div class="btnrow"><button class="btn pri" data-act="cb-adi-ok">Receber '+rs(c.t)+'</button><button class="btn" data-act="close">Cancelar</button></div>' }
function adiH(m){var p=pac(m.pid);
  return hdr('Receber adiantado',escH(p.nome)+'. '+brl(p.valor)+' por sessão.')+'<section><div class="field cb-n"><label for="cb-adi-n">Quantas sessões</label><input id="cb-adi-n" type="number" inputmode="numeric" min="1" max="52" value="'+adiN(m)+'"></div><div class="field cb-n"><label for="cb-adi-em">Dia em que o dinheiro entrou</label><input id="cb-adi-em" type="date" data-cbdia max="'+TODAY+'" value="'+TODAY+'"></div>'
    +'<div class="field"><label id="cb-adi-l">Forma de pagamento</label><div class="cb-ops" role="group" aria-labelledby="cb-adi-l">'+FORMAS.map(function(f){return '<button class="btn sm" data-act="cb-adi-f" data-f="'+f+'" aria-pressed="'+(m.f===f)+'">'+f+'</button>'}).join('')+'</div></div><div id="cb-adi-r" class="cb-meio">'+adiMeio(m)+'</div></section>' }
ACT['pac-adiant']=function(b){R.openModal({k:'cb-adi',pid:Number(b.dataset.id),n:Number(b.dataset.n)||4,f:'Pix'});var i=$('#cb-adi-n');if(i){i.focus();i.select()}};
ACT['cb-adi-f']=function(b){R.UI.modal.f=b.dataset.f;Array.prototype.forEach.call(document.querySelectorAll('[data-act="cb-adi-f"]'),function(x){x.setAttribute('aria-pressed',String(x===b))})};
document.addEventListener('input',function(ev){if(ev.target.id!=='cb-adi-n')return;R.UI.modal.n=ev.target.value;$('#cb-adi-r').innerHTML=adiMeio(R.UI.modal)});
ACT['cb-adi-ok']=function(){var m=R.UI.modal,c=adiConta(m),p=c.p,k=null,de=$('#cb-adi-em'),em=de&&de.value>='2000'&&de.value<=TODAY?de.value:TODAY;R.mark();
  if(c.n>1){k={id:(p.pacotes||[]).reduce(function(x,y){return Math.max(x,y.id)},0)+1,n:c.n,em:TODAY,f:m.f};p.pacotes=(p.pacotes||[]).concat([k])}
  c.l.forEach(function(s){s.pago=true;s.pagoEm=em;s.forma=m.f;s.recibo=false;delete s.cred;if(k)s.pct=k.id});
  if(c.resto)poeCred(p,c.resto,m.f,em);
  R.UI.modal=null;R.changedU('Recebido de '+p.nome+': '+brl(c.t)+' por '+m.f+', '+plural(c.n,'sessão adiantada','sessões adiantadas')+'.')};

/* devolver crédito */
function devH(m){var p=pac(m.pid);
  return hdr('Registrar devolução',escH(p.nome)+' tem '+brl(p.cred||0)+' de crédito.')+'<section><div class="field cb-n"><label for="cb-dev-v">Quanto você devolveu (R$)</label><input id="cb-dev-v" data-money inputmode="decimal" autocomplete="off" value="'+escreve(p.cred||0)+'"></div><p class="muted">Aqui só fica anotado. A devolução você faz pelo seu banco.</p><p class="err" id="cb-dev-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" data-act="cb-dev-ok">Registrar devolução</button><button class="btn" data-act="close">Cancelar</button></div></section>' }
ACT['cb-dev']=function(b){R.openModal({k:'cb-dev',pid:Number(b.dataset.id)});foca('#cb-dev-v')};
ACT['cb-dev-ok']=function(){var p=pac(R.UI.modal.pid),v=valor($('#cb-dev-v').value),e=$('#cb-dev-e');
  if(!v||v>(p.cred||0)){e.textContent=v?'O crédito é de '+brl(p.cred||0)+'. Digite até esse valor.':'Digite quanto você devolveu, por exemplo 180,00.';e.hidden=false;foca('#cb-dev-v');return}
  R.mark();tiraCred(p,v);p.devol=(p.devol||[]).concat([{em:TODAY,v:v}]);
  /* o pacote perde as sessões que o dinheiro devolvido ia pagar */
  var resta=Math.floor((p.cred||0)/(p.valor||1));(p.pacotes||[]).forEach(function(k){var li=ligadas(p,k).length,livre=Math.min(k.n-li,resta);k.n=li+livre;resta-=livre});
  if(p.pacotes)p.pacotes=p.pacotes.filter(function(k){return k.n>0});
  R.UI.modal=null;R.changedU('Devolução de '+brl(v)+' anotada.')};

/* ---------- falta: avisou a tempo? ---------- */
var FA={id:null};
function faDe(s){if(FA.id!==s.id)FA={id:s.id,av:s.aviso,mot:s.motivo||''};return FA}
function faltaH(s,act){var f=faDe(s),b=function(v,t){return '<button class="btn sm" data-act="cb-av" data-id="'+s.id+'" data-para="'+act+'" data-v="'+(v?1:0)+'" aria-pressed="'+(f.av===v)+'">'+t+'</button>'},c=function(v,t){return '<button class="btn sm'+(f.av!==undefined&&f.av===!v?' pri':'')+'" data-act="'+act+'" data-c="'+(v?1:0)+'">'+t+'</button>'};
  return '<div id="cb-falta"><p>Avisou com '+AVISO+' horas ou mais?</p><div class="cb-ops pp-main" role="group" aria-label="Avisou com '+AVISO+' horas ou mais?">'+b(true,'Sim')+b(false,'Não')+'</div>'
    +'<p class="cb-sg" role="status">'+(f.av===undefined?'':f.av?'Pelo contrato, não se cobra.':'Pelo contrato, a falta é cobrada.')+'</p>'
    +'<input id="cb-mot" autocomplete="off" placeholder="Motivo (opcional)" aria-label="Motivo da falta, opcional" value="'+escH(f.mot)+'">'
    +'<div class="cb-ops">'+c(true,'Cobrar a falta')+c(false,'Não cobrar')+'</div>'+(s.pago?'<p class="muted">Já está paga. Sem cobrança, o dinheiro passa para a próxima sessão.</p>':'')+'</div>' }
ACT['cb-av']=function(b){var s=R.sessById(Number(b.dataset.id)),v=b.dataset.v==='1';faDe(s).av=v;$('#cb-falta').outerHTML=faltaH(s,b.dataset.para);foca('[data-act="cb-av"][data-v="'+b.dataset.v+'"]')};
document.addEventListener('input',function(ev){if(ev.target.id==='cb-mot')FA.mot=ev.target.value});
function faltaGuarda(s){var f=faDe(s),m=(f.mot||'').trim();if(f.av===undefined)delete s.aviso;else s.aviso=f.av;if(m)s.motivo=m;else delete s.motivo;FA={id:null}}
function avisoT(s){return [s.aviso===undefined?'':s.aviso?'Avisou com '+AVISO+' horas ou mais.':'Não avisou com '+AVISO+' horas.',s.motivo?'Motivo: '+s.motivo+(/[.!?]$/.test(s.motivo)?'':'.'):''].filter(Boolean).join(' ')}

/* ---------- parte do dinheiro na janela da sessão ---------- */
function sessFin(s,m){var p=pac(s.pid),h='',aberta=marcada(s)&&!s.cortesia,at=R.recState(s)==='atraso',k=s.pct&&(p.pacotes||[]).filter(function(x){return x.id===s.pct})[0];
  if(s.pago&&(aberta||R.due(s))){
    h+='<p class="big num">'+brl(s.valor)+' <span class="c-ok" style="font-weight:500">recebido'+(aberta?' antes da sessão':'')+(s.forma?', por '+escH(s.forma):'')+'.</span></p>'+(k?'<p class="muted">Pacote de '+k.n+': '+pacoteT(p,k)+'.</p>':'')+(window.RastroAno?window.RastroAno.dataH(s):'');
    h+=(m.recibo?faltaCpf(s)+'<div class="quote">'+escH(recibo(s))+'</div>':'')+'<div class="btnrow">'+(m.recibo?'<button class="btn sm" data-act="copy-recibo">Copiar recibo</button>':'<button class="btn sm" data-act="recibo">'+(s.recibo?'Ver recibo':'Emitir recibo')+'</button>')+'<button class="btn sm" data-act="unpay">Desfazer recebimento</button></div>' }
  else if(R.due(s)||aberta){
    h+='<p class="big num">'+brl(s.valor)+' <span class="'+(aberta?'muted':at?'c-bad':'c-warn')+'" style="font-weight:500">'+(aberta?'ainda não recebido.':at?'em atraso.':'falta receber.')+'</span></p>'+formasH('s'+s.id);
    if(aberta&&p.ativo)h+='<div><button class="link" data-act="pac-adiant" data-id="'+p.id+'">Receber várias sessões de uma vez</button></div>' }
  else h+='<p class="num">'+brl(s.valor)+'. <span class="muted">Não entra na conta.</span></p>';
  var av=s.status==='falta'?avisoT(s):'';return h+(av?'<p class="muted">'+escH(av)+'</p>':'') }

/* ---------- quem assina: nome, registro e cidade das Configurações ---------- */
var LINHA='______________________________';
function eu(){var C=R.folhaCfg(),D=R.FOLHA_DEF,v=function(k){var t=String(C[k]||'').trim();return t===D[k]?'':t};return {nome:v('nome'),crp:v('crp'),cid:v('cid'),prof:String(C.prof||'').trim()}}
function crpT(e){return e.crp?(/^crp/i.test(e.crp)?e.crp:'CRP '+e.crp):'CRP '+LINHA.slice(0,12)}
function assina(e){return (e.nome||LINHA)+'\n'+(e.prof&&e.nome?e.prof+', ':'')+crpT(e)}
function extenso(d){var x=R.parse(d);return x.getDate()+' de '+R.MES[x.getMonth()]+' de '+x.getFullYear()}
function cpfOk(p){var c=R.cpfDe(p);return String(c).replace(/\D/g,'').length===11?c:''}
/* recibo em nome de outra pessoa sem o CPF dela: avisa em cima do texto */
function faltaCpf(s){var p=pac(s.pid),A=window.RastroAno,g=A&&A.pagador(p);return g&&g.outro&&!g.c?'<p class="c-warn">Falta o CPF de '+escH(g.n||'quem paga')+'. <button class="link" data-act="an-pag" data-id="'+p.id+'">Pôr CPF</button></p>':''}
function recibo(s){var p=pac(s.pid),c=cpfOk(p),e=eu(),g=(p.pagN||menor(p)&&p.resp)&&window.RastroAno?window.RastroAno.pagador(p):null;if(g)c=g.c;
  return 'Recibo\n\nRecebi de '+(g?g.n:p.nome)+(c?', CPF '+(p.tipo==='Casal'&&!g?'de '+p.nome.split(' ')[0]+' ':'')+c:'')+', a quantia de '+brl(s.valor)+(s.pagoEm?', paga em '+dmy(s.pagoEm):'')+', referente '+(s.status==='falta'?'ao horário reservado para sessão de psicoterapia '+(g?'de '+p.nome+' ':'')+'em '+dmy(s.date)+', sem comparecimento':'à sessão de psicoterapia '+(g?'de '+p.nome+', ':'')+(marcada(s)?'marcada para ':g?'em ':'de ')+dmy(s.date))+'.\n\n'+(e.cid?e.cid+', ':'')+extenso(TODAY)+'.\n\n'+assina(e) }

/* ---------- declaração para reembolso: só sessão realizada e paga ---------- */
var PER=[['mes','Este mês'],['ant','Mês passado'],['tri','Últimos 3 meses'],['ano','Este ano'],['anp','Ano passado']];
function periodo(q){var y=Number(TODAY.slice(0,4)),c=TODAY.slice(0,7),a=c,b=c;
  if(q==='ant')a=b=R.ymAdd(c,-1);else if(q==='tri')a=R.ymAdd(c,-2);else if(q==='ano'||q==='anp'){if(q==='anp')y--;a=y+'-01';b=y+'-12'}
  var A=a.slice(0,4),B=b.slice(0,4);
  return {a:a,b:b,lab:a===b?'em '+mesDe(a)+' de '+A:q==='tri'?'de '+mesDe(a)+(A===B?'':' de '+A)+' a '+mesDe(b)+' de '+B:'em '+A} }
function decl(pid,q,semHora){
  var p=pac(pid), P=periodo(q||'tri'), e=eu(), c=cpfOk(p), nome1=p.tipo==='Casal'?p.nome.split(' ')[0]:'';
  var l=doPac(pid).filter(function(s){return s.status==='realizada'&&s.pago&&!s.cortesia&&s.date.slice(0,7)>=P.a&&s.date.slice(0,7)<=P.b}), tot=soma(l), um=l.length===1;
  if(!l.length)return {txt:'Nenhuma sessão realizada e paga de '+p.nome+' '+P.lab+'. Escolha outro período.',n:0,tot:0,l:l,falta:[]};
  var intro='Declaro, para fins de reembolso, que '+p.nome+(menor(p)&&p.resp?' (responsável: '+p.resp.split(',')[0]+')':'')+', CPF '+(nome1?'de '+nome1+' ':'')+(c||LINHA)+', realizou '+plural(l.length,'sessão','sessões')+' de psicoterapia comigo '+P.lab+', na modalidade '+String(p.mod||'Online').toLowerCase()+(semHora?'':', com '+R.DUR+' minutos'+(um?'':' cada'))+(um?', já paga:':', todas pagas:');
  var lin=l.map(function(s){return [dmy(s.date),semHora?'':s.hora,brl(s.valor)]}), emis=(e.cid||LINHA)+', '+extenso(TODAY)+'.';
  var falta=[];if(!c)falta.push('cpf');if(!e.nome)falta.push('nome');if(!e.crp)falta.push('crp');if(!e.cid)falta.push('cid');
  return {txt:'Declaração\n\n'+intro+'\n\n'+lin.map(function(x){return x[0]+(x[1]?', às '+x[1]:'')+': '+x[2]}).join('\n')+'\n\nTotal: '+brl(tot)+'.\n\n'+emis+'\n\n'+assina(e),n:l.length,tot:tot,l:l,falta:falta,intro:intro,lin:lin,emis:emis,e:e,p:p} }
function declH(m){
  var ps=S().pac.slice().sort(function(a,b){return (b.ativo?1:0)-(a.ativo?1:0)||a.nome.localeCompare(b.nome)}); if(!m.pid)m.pid=(ps[0]||{}).id; if(!m.q)m.q='tri';
  if(!m.pid)return hdr('Declaração para reembolso')+'<section><p>Cadastre um paciente para emitir a declaração.</p></section>';
  var r=decl(m.pid,m.q,m.semHora), N={nome:'seu nome',crp:'seu CRP',cid:'sua cidade'}, cfg=r.falta.filter(function(x){return x!=='cpf'}).map(function(x){return N[x]});
  return hdr('Declaração para reembolso','Entram só as sessões realizadas e pagas. A declaração não cita sintoma nem diagnóstico.')+'<section><div class="grid2"><div class="field"><label for="cb-dp">Paciente</label><select id="cb-dp" data-cbd>'+ps.map(function(p){return '<option value="'+p.id+'"'+(p.id===m.pid?' selected':'')+'>'+escH(p.nome)+(p.ativo?'':' (encerrado)')+'</option>'}).join('')+'</select></div><div class="field"><label for="cb-dq">Período</label><select id="cb-dq" data-cbd>'+PER.map(function(x){return '<option value="'+x[0]+'"'+(x[0]===m.q?' selected':'')+'>'+x[1]+'</option>'}).join('')+'</select></div></div>'
    +'<label class="check"><input type="checkbox" id="cb-dh" data-cbd'+(m.semHora?'':' checked')+'> Incluir horário e duração</label>'
    +(r.falta.indexOf('cpf')>=0?'<div class="cb-falta"><p>Falta o CPF na ficha.</p><button class="btn sm" data-act="cb-cpf">Preencher o CPF</button></div>':'')
    +(cfg.length?'<div class="cb-falta"><p>Falta '+lista(cfg)+' nas Configurações.</p><button class="btn sm" data-act="cb-cfg">Preencher meus dados</button></div>':'')
    +'<div class="quote cb-dt">'+escH(r.txt)+'</div>'+(r.n?'<div class="btnrow"><button class="btn pri sm" data-act="cb-print">Imprimir ou salvar em PDF</button><button class="btn sm" data-act="copy-decl">Copiar texto</button><span class="muted">'+plural(r.n,'sessão','sessões')+', '+brl(r.tot)+'.</span></div>':'')+'</section>' }
document.addEventListener('change',function(ev){var t=ev.target,m=R.UI.modal;if(!t.hasAttribute||!t.hasAttribute('data-cbd')||!m||m.k!=='decl')return;
  m.pid=Number($('#cb-dp').value);m.q=$('#cb-dq').value;m.semHora=!$('#cb-dh').checked;R.renderModal();foca('#'+t.id)});
/* o histórico de documentos emitidos é do js/folha.js, que carrega depois deste */
function registra(r){if(window.RastroFolha&&window.RastroFolha.registra)window.RastroFolha.registra(r.p.id,'Declaração para reembolso',{fin:'Reembolso',quem:menor(r.p)&&r.p.resp?r.p.resp.split(',')[0]:r.p.nome,txt:r.txt})}
ACT['copy-decl']=function(){var m=R.UI.modal,r=decl(m.pid,m.q,m.semHora);if(!r.n)return;R.copy(r.txt,'Declaração copiada.');registra(r)};
ACT['cb-cpf']=function(){var id=R.UI.modal.pid;ACT['pac']({dataset:{id:String(id),tab:'resumo'}});var i=$('#main [data-cad="cpf"]');if(i){i.scrollIntoView({block:'center'});i.focus()}};
ACT['cb-cfg']=function(){R.UI.modal=null;R.renderModal();window.RastroConfig.abre('folha');var i=$('#main [data-fo="i"][data-k="nome"]');if(i){i.scrollIntoView({block:'center'});i.focus()}};
/* imprime só a declaração: a classe imprime-decl no <html> esconde o resto (css/cobranca.css) */
ACT['cb-print']=function(){var m=R.UI.modal,r=decl(m.pid,m.q,m.semHora);if(!r.n)return;
  var d=$('#cb-decl')||document.body.appendChild(document.createElement('div')),H=document.documentElement,tt=document.title,hora=!m.semHora;d.id='cb-decl';
  d.innerHTML='<h1>Declaração</h1><p>'+escH(r.intro)+'</p><table><thead><tr><th>Data</th>'+(hora?'<th>Horário</th><th>Duração</th>':'')+'<th>Valor</th></tr></thead><tbody>'+r.lin.map(function(x){return '<tr><td>'+x[0]+'</td>'+(hora?'<td>'+escH(x[1])+'</td><td>'+R.DUR+' minutos</td>':'')+'<td>'+x[2]+'</td></tr>'}).join('')+'</tbody></table><p class="tot">Total: '+brl(r.tot)+'</p><div class="fim"><p>'+escH(r.emis)+'</p><div class="ass"><b>'+(escH(r.e.nome)||'&nbsp;')+'</b><br>'+escH((r.e.prof&&r.e.nome?r.e.prof+', ':'')+crpT(r.e))+'</div></div>';
  var fim=function(){H.classList.remove('imprime-decl');document.title=tt;d.innerHTML='';removeEventListener('afterprint',fim)};
  addEventListener('afterprint',fim);H.classList.add('imprime-decl');document.title='Declaração para reembolso, '+r.p.nome;registra(r);R.render();window.print()};

/* ---------- fechamento do mês ---------- */
function fecha(ym){var l=S().sess.filter(function(s){return s.date.slice(0,7)===ym&&pac(s.pid)}).sort(porData),M=R.monthData(ym),n=function(f){return l.filter(f).length};
  return {l:l,L:[['Sessões feitas',n(function(s){return s.status==='realizada'})],['Faltas cobradas',n(function(s){return s.status==='falta'&&s.cobrar})],['Faltas não cobradas',n(function(s){return s.status==='falta'&&!s.cobrar})],['Não haverá',n(function(s){return s.status==='cancelada'})],['Por confirmar',n(function(s){return R.estado(s)==='aconf'})],['Por atender',n(function(s){return marcada(s)&&R.estado(s)!=='aconf'})]],
    V:[['Recebido',r2(M.rec)],['A receber do que já foi atendido',r2(M.arec+M.atr)]]} }
function fecH(m){var F=fecha(m.ym),t=mesDe(m.ym)+' de '+m.ym.slice(0,4);
  return hdr('Fechamento do mês')+'<section><span class="i2-mes cb-mes"><button data-act="cb-fec-nav" data-n="-1" aria-label="Mês anterior">‹</button><span aria-live="polite">'+t+'</span><button data-act="cb-fec-nav" data-n="1" aria-label="Próximo mês">›</button></span>'
    +'<dl class="cb-fec">'+F.L.map(function(x){return '<div><dt>'+x[0]+'</dt><dd>'+x[1]+'</dd></div>'}).join('')+F.V.map(function(x){return '<div class="v"><dt>'+x[0]+'</dt><dd>'+brl(x[1])+'</dd></div>'}).join('')+'</dl>'
    +(F.l.length?'<div class="btnrow"><button class="btn pri sm" data-act="cb-fec-csv">Baixar para o Excel</button><button class="btn sm" data-act="cb-fec-copia">Copiar resumo</button></div>':'<p class="muted">Nenhuma sessão neste mês.</p>')+'</section>' }
ACT['cb-fec']=function(){R.openModal({k:'cb-fec',ym:R.UI.finRef||TODAY.slice(0,7)})};
ACT['cb-fec-nav']=function(b){var m=R.UI.modal;m.ym=R.ymAdd(m.ym,Number(b.dataset.n));R.renderModal();foca('[data-act="cb-fec-nav"][data-n="'+b.dataset.n+'"]')};
ACT['cb-fec-copia']=function(){var ym=R.UI.modal.ym,F=fecha(ym);R.copy('Fechamento de '+mesDe(ym)+' de '+ym.slice(0,4)+'\n\n'+F.L.map(function(x){return x[0]+': '+x[1]}).join('\n')+'\n\n'+F.V.map(function(x){return x[0]+': '+brl(x[1])}).join('\n'),'Resumo copiado.')};
/* Excel brasileiro: ponto e vírgula, vírgula decimal, BOM; texto que começa como fórmula ganha um apóstrofo */
function cel(v){if(typeof v==='number')return v.toFixed(2).replace('.',',');v=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[;"\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csv(ym){var F=fecha(ym),T=[['Data','Hora','Paciente','Situação','Valor','Recebido','A receber','Forma','Motivo da falta']];
  F.l.forEach(function(s){var c=R.due(s)>0||(marcada(s)&&!s.cortesia),pg=c&&s.pago;
    T.push([dmy(s.date),s.hora,pac(s.pid).nome,s.cortesia?'Cortesia':s.status==='falta'?(s.cobrar?'Falta cobrada':'Falta não cobrada'):s.status==='cancelada'?'Não haverá':marcada(s)?(R.estado(s)==='aconf'?'Por confirmar':'Marcada'):'Realizada',c?s.valor:0,pg?s.valor:0,R.due(s)&&!pg?s.valor:0,pg?s.forma:'',s.status==='falta'?s.motivo:''])});
  T.push([]);F.L.forEach(function(x){T.push([x[0],String(x[1])])});F.V.forEach(function(x){T.push([x[0],x[1]])});
  return '\ufeff'+T.map(function(l){return l.map(cel).join(';')}).join('\r\n')+'\r\n' }
ACT['cb-fec-csv']=function(){var ym=R.UI.modal.ym,a=document.createElement('a'),u=URL.createObjectURL(new Blob([csv(ym)],{type:'text/csv;charset=utf-8'}));a.href=u;a.download='fechamento-'+ym+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);R.toast('Planilha de '+mesDe(ym)+' baixada.')};

document.addEventListener('click',function(){TODAY=R.TODAY},true);
window.RastroCobranca={usa:usa,foto:fotoVivas,recado:recado,mover:mover,valor:valor,recibo:recibo,decl:decl,declH:declH,sessFin:sessFin,ficha:ficha,faltaH:faltaH,faltaGuarda:faltaGuarda,janela:janela,cobTxt:cobTxt,csv:csv,cel:cel};
window.RastroFinanceiro.vista=vista;
fotoVivas(); if(R.novasDe)Object.keys(VIVAS).forEach(function(i){if(Number(i)>=R.novasDe)delete VIVAS[i]});
usaNovas();
R.render(); /* o app desenha antes deste arquivo chegar: redesenha */
})();
