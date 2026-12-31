/* Agenda (24/12/2026): conflito por sobreposição, horário fixo que se renova, férias, lista de espera,
   encerrar e retomar, editar cadastro e reajuste, busca sem acento.
   Lê e escreve pela ponte window.Rastro; js/app.js chama window.RastroAgenda nos pontos da agenda e da ficha.
   Campos novos, todos opcionais:
   S.ferias [{id,de,ate,nome,pg}], S.espera [{id,pid,nome,contato,dias,per,desde}]
   paciente: fixa (repete sozinho; no exemplo vale sim, em "Meus dados" só com true), anc (a partir de quando vale o
     horário fixo; dá também a semana do quinzenal), reaj {de,valor}, encEm
   sessão: auto (criada pela renovação), lugar (a data do horário fixo que ela ocupa, quando não é a própria),
     enc (situação que tinha ao encerrar), fer (férias que a tiraram), ferSt (situação que tinha), virt (só existe por causa das férias) */
(function(){
"use strict";
var R=window.Rastro; if(!R)return;
var UI=R.UI, ACT=R.ACT, escH=R.escH, iso=R.iso, parse=R.parse, addDays=R.addDays, dm=R.dm, dmy=R.dmy, brl=R.brl,
    minOf=R.minOf, pad=R.pad, cap=R.cap, plural=R.plural, DOWL=R.DOWL, TODAY=R.TODAY, DUR=R.DUR, pac=R.pac;
var S=function(){return R.dados()};
var $=function(s){return document.querySelector(s)};
var SEMANAS=12;
var FIM=function(){return iso(addDays(R.NOW,SEMANAS*7))};
var dow=function(d){return parse(d).getDay()};
var mais=function(d,n){return iso(addDays(parse(d),n))};
var dias=function(a,b){return Math.round((parse(b)-parse(a))/864e5)};
var fut=function(s){return (s.status==='agendada'||s.status==='confirmada')&&!R.passou(s)};
var jaFoi=function(d,h){return d<TODAY||(d===TODAY&&minOf(h)<=R.nowMin())};
var asc=function(a,b){return a.date+a.hora<b.date+b.hora?-1:1};
function semAcento(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function e(l){return l.length<2?(l[0]||''):l.slice(0,-1).join(', ')+' e '+l[l.length-1]}
function toda(w){return (w===0||w===6?'todo ':'toda ')+DOWL[w]}
function poucos(l,n){return l.length>n?l.slice(0,n).join(', ')+' e mais '+(l.length-n):e(l)}
function primeiroNome(p){if(p.tipo==='Casal')return '';if((p.tipo==='Criança'||p.tipo==='Adolescente')&&p.resp)return p.resp.split(',')[0].trim().split(' ')[0];return p.nome.split(' ')[0]}

/* ---------- conflito ---------- */
function choqueS(d,ini,fim,except){
  return S().sess.find(function(x){if(x.date!==d||x.status==='cancelada')return false;
    if(except===x.id||(except&&except.indexOf&&except.indexOf(x.id)>=0))return false;
    var a=minOf(x.hora);return a<fim&&a+DUR>ini})}
function choqueC(d,ini,fim){return R.compsOn(d).find(function(o){return minOf(o.ini)<fim&&minOf(o.fim)>ini})}
/* devolve null, ou quem ocupa: {pid, nome, h, txt} */
function choque(d,h,except){
  var m=minOf(h), s=choqueS(d,m,m+DUR,except);
  if(s){var p=pac(s.pid),n=p?p.nome:'outra pessoa';return {pid:s.pid,nome:n,h:s.hora,txt:n+', '+dm(d)+' às '+s.hora}}
  var o=choqueC(d,m,m+DUR);
  return o?{nome:o.c.tit,h:o.ini,txt:'o compromisso '+o.c.tit+', '+dm(d)+', das '+o.ini+' às '+o.fim}:null}
/* a célula inteira da hora x (para "livre" e Divulgar) */
function ocupada(d,x){return !!(feriasEm(d)||choqueS(d,x*60,(x+1)*60)||choqueC(d,x*60,(x+1)*60))}
/* aviso para compromisso posto em cima de sessão */
function sobre(d,ini,fim){var s=choqueS(d,minOf(ini),minOf(fim));return s?' Atenção: nesse horário tem sessão com '+pac(s.pid).nome+', às '+s.hora+'.':''}

/* o que avisar, sem impedir, ao marcar num dia */
function avisos(l,h){var a=[], pas=l.filter(function(d){return jaFoi(d,h)}), fe=l.filter(function(d){return !!R.feriado(d)}), fr=l.filter(function(d){return !!feriasEm(d)});
  if(pas.length)a.push(pas[0]===TODAY?'Hoje às '+h+' já passou.':e(pas.map(dmy))+' já passou.');
  if(fe.length)a.push(fe.length===1?dm(fe[0])+' é feriado: '+R.feriado(fe[0])+'.':e(fe.map(function(d){return dm(d)+' ('+R.feriado(d)+')'}))+' são feriados.');
  if(fr.length)a.push(fr.length===1?dm(fr[0])+' está em '+feriasEm(fr[0]).nome.toLowerCase()+'.':e(fr.map(dm))+' estão em férias ou recesso.');
  return a}
/* pergunta na própria janela: o primeiro toque mostra o aviso e troca o rótulo; o segundo, sem mudar nada, confirma */
function pergunta(el,chave,txts,b,rot){
  if(!txts.length||el.dataset.ok===chave)return true;
  volta(el);el.dataset.ok=chave;el.textContent=txts.join(' ');el.classList.add('ax-aviso');el.hidden=false;
  if(b&&b.isConnected){el._b=b;el._t=b.textContent;b.textContent=rot} cabe(el);return false}
function cabe(el){if(el.closest('#pop'))R.popPlace()}
function volta(el){if(el._b&&el._b.isConnected)el._b.textContent=el._t;el._b=null;delete el.dataset.ok;el.classList.remove('ax-aviso')}
function erro(el,t,foco){volta(el);el.textContent=t;el.hidden=false;cabe(el);var f=foco&&$(foco);if(f)f.focus()}
['input','change'].forEach(function(k){document.addEventListener(k,function(ev){var c=ev.target.closest&&ev.target.closest('#sheet,#pop');if(!c)return;
  var el=c.querySelector('.ax-aviso');if(el){volta(el);el.hidden=true}})});

/* ---------- horário fixo que se renova ---------- */
function ligada(p){return p.fixa===true||(p.fixa!==false&&R.modo()!=='meus')}
function ativaFixa(p){return !!(p.ativo&&p.hora&&p.dow!=null&&ligada(p))}
function lugar(s){return s.lugar||(s.de?s.de.date:s.date)}
function primeiroDia(w,desde){var d=desde;while(dow(d)!==w)d=mais(d,1);return d}
/* a data de onde se conta o horário fixo; no quinzenal, diz qual é a semana dele */
function ancora(p){var w=p.dow%7;if(p.anc&&dow(p.anc)===w)return p.anc;
  var u='';S().sess.forEach(function(s){if(s.pid===p.id&&!s.extra){var d=lugar(s);if(dow(d)===w&&(s.de?s.de.hora:s.hora)===p.hora&&d>u)u=d}});
  return u||primeiroDia(w,TODAY)}
function datas(p,de,ate){var f=p.freq===14?14:7, d=ancora(p), a=p.anc&&p.anc>de?p.anc:de, l=[];
  if(d<a)d=mais(d,Math.ceil(dias(d,a)/f)*f); while(mais(d,-f)>=a)d=mais(d,-f);
  for(;d<ate;d=mais(d,f))l.push(d);return l}
function tem(p,d){return S().sess.some(function(s){return s.pid===p.id&&(s.date===d||lugar(s)===d)})}
function valorEm(p,d){return p.reaj&&d>=p.reaj.de?p.reaj.valor:p.valor}
function nova(p,d,h,extra){var s={id:S().nextS++,pid:p.id,date:d,hora:h,valor:valorEm(p,d),status:'agendada',cobrar:false,pago:false,forma:'',nota:'',recibo:false};if(extra)s.extra=true;S().sess.push(s);return s}
function porque(p,d){var f=R.feriado(d);if(f)return 'feriado';f=feriasEm(d);if(f)return f.nome.toLowerCase();var c=choque(d,p.hora);return c?c.nome:''}
function renova(p){var out={n:0,datas:[],fora:[]};
  datas(p,TODAY,FIM()).forEach(function(d){if(tem(p,d)||jaFoi(d,p.hora))return;var q=porque(p,d);if(q){out.fora.push({d:d,q:q});return}
    nova(p,d,p.hora).auto=1;out.n++;out.datas.push(d)});return out}
/* datas com o motivo entre parênteses; quando o motivo é o mesmo, ele aparece uma vez só */
function comMotivo(l){return l.length>1&&l.every(function(x){return x.q===l[0].q})?poucos(l.map(function(x){return dm(x.d)}),6)+' ('+l[0].q+')':poucos(l.map(function(x){return dm(x.d)+' ('+x.q+')'}),4)}
function foraTxt(l){return l.length?' '+(l.length===1?'Ficou de fora ':'Ficaram de fora ')+comMotivo(l)+'.':''}
var visto=null,vistoDia=null;
/* chamada antes de desenhar: só trabalha quando os dados são outros (abriu, desfez, recarregou). Não grava: vai junto na próxima gravação. */
function antes(){TODAY=R.TODAY;var s=S();if(UI.route!=='app-pacientes'){UI.encL=null;UI.fxQ=null}if(s===visto&&TODAY===vistoDia)return;visto=s;vistoDia=TODAY;
  s.pac.forEach(function(p){if(p.reaj&&p.reaj.de<=TODAY){p.valor=p.reaj.valor;delete p.reaj}});
  R.novasDe=s.nextS; /* daqui para cima, sessões que o horário fixo acabou de criar: o crédito pode pagar (js/cobranca.js) */
  s.pac.forEach(function(p){if(ativaFixa(p))renova(p)})}
/* a semana do quinzenal com menos choque: dois quinzenais dividem o mesmo horário */
function melhorAnc(p,base){base=base||primeiroDia(p.dow%7,TODAY);if(jaFoi(base,p.hora))base=mais(base,7);if(p.freq!==14)return base;
  var n=function(a){return planoDatas(p,a).filter(function(d){return choque(d,p.hora)}).length},b=mais(base,7);return n(b)<n(base)?b:base}
function planoDatas(p,anc){var l=[];for(var d=anc;d<FIM();d=mais(d,p.freq===14?14:7))l.push(d);return l}
var ultimo=null;
var pedido=null; /* a data que o paciente escolheu no link: a agenda dele começa nela */
function gera(p){if(!p.anc)p.anc=pedido||melhorAnc(p);ultimo=renova(p);return ultimo}

/* ---------- mudar o horário fixo ---------- */
/* moves: as sessões que andam; devolve o que dá para mover, o que bate em alguém e o que sobra ao virar quinzenal */
function plano(p,moves,delta,hr,freq,anc){var ids=moves.map(function(s){return s.id}),r={ok:[],presas:[],sobra:[],delta:delta,hr:hr,freq:freq,anc:anc};
  moves.forEach(function(s){var nd=mais(s.date,delta);
    if(freq===14&&Math.abs(dias(anc,nd))%14!==0){r.sobra.push(s);return}
    var c=choque(nd,hr,ids);(c?r.presas:r.ok).push({s:s,nd:nd,c:c})});return r}
function presasTxt(l){return comMotivo(l.map(function(x){return {d:x.nd,q:x.c.nome+', '+x.c.h}}))}
function aplica(p,r,desde){var mov=r.ok.concat(r.presas).map(function(x){return x.s}),foi=[],fica=0;
  S().sess.forEach(function(x){if(x.pid===p.id&&mov.indexOf(x)<0&&r.sobra.indexOf(x)<0&&!x.extra&&lugar(x)>=desde)x.lugar=mais(lugar(x),r.delta)});
  r.ok.forEach(function(x){x.s.date=x.nd;x.s.hora=r.hr;delete x.s.de;delete x.s.extra;delete x.s.lugar});
  r.presas.forEach(function(x){x.s.lugar=x.nd;x.s.extra=true});
  r.sobra.forEach(function(s){if(s.pago||temTexto(s)){s.extra=true;fica++}else foi.push(s)});
  if(foi.length)S().sess=S().sess.filter(function(s){return foi.indexOf(s)<0});
  p.dow=dow(r.anc);p.hora=r.hr;p.freq=r.freq;p.anc=r.anc;
  var nv=ativaFixa(p)?renova(p):{n:0,fora:[]};
  return (r.presas.length?' No horário antigo: '+presasTxt(r.presas)+'.':'')+(fica?' '+plural(fica,'sessão paga ou com registro ficou','sessões pagas ou com registro ficaram')+' na agenda.':'')+foraTxt(nv.fora)}
function temTexto(s){return ['nota','comp','rasc','rascs','rascFix','obs','dit','gr'].some(function(c){var v=s[c];return !!v&&(typeof v!=='object'||Object.keys(v).length>0)})}
/* sessão guardada (férias, encerramento) de um horário fixo que já mudou: não volta, o horário de agora cria a certa */
function velha(p,s){return ativaFixa(p)&&!s.extra&&!s.de&&!s.pago&&!temTexto(s)&&(dow(s.date)!==p.dow%7||s.hora!==p.hora||(p.freq===14&&Math.abs(dias(ancora(p),s.date))%14!==0))}
function fixasDe(p){return S().sess.filter(function(s){return s.pid===p.id&&fut(s)&&!s.de&&!s.extra&&dow(s.date)===p.dow%7&&s.hora===p.hora}).sort(asc)}

/* ---------- remarcar pelo menu ---------- */
ACT['pm-ok']=function(b){var P=R.POP(),s=R.sessById(P.id),d=$('#pm-d').value,hr=$('#pm-h').value,el=$('#pm-e'),fixo=b.dataset.m==='fixo',p=pac(s.pid);
  if(!d||!hr){erro(el,'Escolha o dia e a hora.');return}
  if((s.status==='realizada'||s.status==='falta')&&!jaFoi(d,hr)){erro(el,'Esta sessão já aconteceu e não vai para uma data futura. Para marcar outra, use Marcar sessão.');return}
  if(!fixo){
    if(d===s.date&&hr===s.hora){erro(el,'Este já é o dia e a hora da sessão.');return}
    var c=choque(d,hr,s.id);if(c){erro(el,'Horário ocupado: '+c.txt+'.');return}
    if(!pergunta(el,'um'+d+hr,avisos([d],hr),b,'Remarcar mesmo assim'))return;
    var m=R.remarcar(s,d,hr,false);R.popClose();UI.agRef=d;UI.agDay=d;R.changedU(m);return}
  if(!p.ativo){erro(el,'O atendimento está encerrado. Retome pela ficha antes de mudar o horário fixo.');return}
  if(jaFoi(d,hr)){erro(el,'O horário fixo novo começa de hoje em diante. Escolha outra data.');return}
  var de=s.date, l=[s].concat(S().sess.filter(function(x){return x.pid===p.id&&x!==s&&x.date>de&&(x.status==='agendada'||x.status==='confirmada')&&!x.de&&!x.extra}).sort(asc));
  var r=plano(p,l,dias(s.date,d),hr,p.freq===14?14:7,d);
  if(r.presas.some(function(x){return x.s===s})||r.presas.length===l.length){erro(el,'Horário ocupado: '+(r.presas.length>1?presasTxt(r.presas):r.presas[0].c.txt)+'. Escolha outro.');return}
  var av=avisos([d],hr);if(r.presas.length)av.unshift('Horário ocupado em '+presasTxt(r.presas)+'. '+(r.presas.length>1?'Essas sessões ficam':'Essa sessão fica')+' no dia e na hora de antes.');
  if(!pergunta(el,'fx'+d+hr,av,b,'Mudar mesmo assim'))return;
  R.mark();if(s.status==='confirmada')s.status='agendada';var t=aplica(p,r,de);R.popClose();UI.agRef=d;UI.agDay=d;
  R.changedU('Novo horário fixo de '+R.curto(p)+': '+DOWL[p.dow]+', '+hr+'.'+t)};
/* soltou a sessão arrastada: data passada pergunta no menu; feriado e férias só avisam */
function soltou(s,d,h,r){
  if(jaFoi(d,h)&&!jaFoi(s.date,s.hora)){R.popAbre({k:'mv',id:s.id,d:d,h:h,r:r});var b=$('#pop [data-act="pm-ok"]');if(b)ACT['pm-ok'](b);return true}
  var a=avisos([d],h).filter(function(t){return t.indexOf('já passou')<0});if(!a.length)return false;
  R.changedU(R.remarcar(s,d,h,false)+' '+a.join(' '));return true}

/* ---------- situação da sessão ---------- */
/* ao devolver sessões em lote só outra sessão impede; compromisso em cima aparece como conflito na agenda, como antes */
function outra(s){var m=minOf(s.hora),x=choqueS(s.date,m,m+DUR,s.id);return x?pac(x.pid).nome:''}
function devolve(s){delete s.enc;delete s.fer;delete s.ferSt;delete s.virt}
function reabre(s,orig,b){var c=s&&s.status==='cancelada'&&choque(s.date,s.hora,s.id);
  if(c){R.toast('Não dá para voltar: o horário agora é de '+c.txt+'.');return}
  orig(b)} /* a limpeza das marcas de férias é feita dentro da ação, para o Desfazer trazer tudo de volta */
/* tira a sessão da agenda; o pagamento segue o que moverPago decidir (js/cobranca.js) */
function cancela(s){var t='';if(s.pago){t=R.moverPago(s)||'';if(!t)t='O pagamento de '+brl(s.valor)+' continua guardado nesta sessão.'}s.status='cancelada';return t}
ACT['pp-nh']=function(){var s=R.sessById(R.POP().id);R.mark();var t=cancela(s);R.popClose();R.changedU('Não haverá a sessão de '+pac(s.pid).nome+' em '+dm(s.date)+'.'+(t?' '+t:''))};
(function(){var a=ACT['pp-st'],b=ACT['sess-st'];
  ACT['pp-st']=function(x){reabre(R.sessById(R.POP().id),a,x)};
  ACT['sess-st']=function(x){var s=R.sessById(UI.modal.id);
    if(x.dataset.st==='cancelada'){R.mark();var t=cancela(s);R.changedU('Sessão cancelada.'+(t?' '+t:''));return}
    reabre(s,b,x)}})();

/* ---------- marcar sessão ---------- */
function livreEm(d){for(var x=6;x<=22;x++){var h=pad(x)+':00';if(R.noExp(d,x)&&!jaFoi(d,h)&&!choque(d,h))return h}return ''}
ACT.slot=function(b){R.openModal({k:'ns',d:b.dataset.d,h:livreEm(b.dataset.d)||b.dataset.h,pid:null})};
ACT['sess-new']=function(b){var d=UI.route==='app-agenda'&&(UI.agMode==='mes'||innerWidth<700)?UI.agDay:TODAY,i=0;
  if(d===TODAY)while(i<14&&!livreEm(d))d=mais(TODAY,++i);
  R.openModal({k:'ns',d:d,h:livreEm(d)||'09:00',pid:Number(b.dataset.pid)||UI.pid})};
ACT['ns-save']=function(b){var p=pac(Number($('#ns-p').value)),d=$('#ns-d').value,h=$('#ns-h').value,el=$('#ns-e'),rep=$('#ns-r').checked,i;
  if(!p){erro(el,'Escolha o paciente.','#ns-p');return}
  if(!d||!h){erro(el,'Escolha o dia e a hora.');return}
  var c=choque(d,h);if(c){erro(el,'Horário ocupado: '+c.txt+'. Escolha outra hora.','#ns-h');return}
  var l=[],fora=[];for(i=0;i<(rep?8:1);i++){var x=mais(d,i*7),k=choque(x,h);if(k)fora.push({d:x,q:k.nome});else l.push(x)}
  var av=avisos(l,h);if(fora.length)av.unshift(foraTxt(fora).trim().replace(/^Fic(ou|aram)/,function(t){return t==='Ficou'?'Fica':'Ficam'}));
  if(!pergunta(el,p.id+d+h+rep,av,b,'Marcar mesmo assim'))return;
  R.mark();l.forEach(function(x){nova(p,x,h,dow(x)!==p.dow%7||h!==p.hora)});tiraEspera(UI.modal.esp);
  UI.modal=null;UI.agRef=d;UI.agDay=d;
  R.changedU(l.length===1?p.nome+': sessão marcada para '+R.longDate(l[0])+', às '+h+'.'+foraTxt(fora):p.nome+': '+l.length+' sessões, '+toda(dow(d))+' às '+h+', de '+dm(l[0])+' a '+dm(l[l.length-1])+'.'+foraTxt(fora))};

/* ---------- cadastro ---------- */
function cpfOk(v){var c=String(v||'').replace(/\D/g,'');if(!c)return true;if(c.length!==11||/^(\d)\1+$/.test(c))return false;
  var dg=function(n){var t=0;for(var i=0;i<n;i++)t+=Number(c[i])*(n+1-i);t=t*10%11;return t===10?0:t};return dg(9)===Number(c[9])&&dg(10)===Number(c[10])}
function homonimo(n,id){var k=semAcento(n).trim();return S().pac.find(function(p){return p.id!==id&&semAcento(p.nome).trim()===k})}
function npAvisos(nome){var g=function(i){var x=$('#'+i);return x?x.value:''},a=[],q;
  if(g('np-nasc')>TODAY||g('np-nasc2')>TODAY)a.push('A data de nascimento está no futuro.');
  if(!cpfOk(g('np-cpf')))a.push('O CPF não confere.');
  q=homonimo(nome);if(q)a.push('Já existe '+q.nome+(q.ativo?' na lista.':', com atendimento encerrado. Dá para retomar pela ficha.'));
  return a}
(function(){var orig=ACT['np-save'];ACT['np-save']=function(b){
  var g=function(i){var x=$('#'+i);return x?x.value.trim():''},el=$('#np-e'),k=UI.modal.tipo||'adulto',esp=UI.modal.esp;
  volta(el);if(!g('np-n')||(k==='casal'&&!g('np-n2'))||(k==='menor'&&!g('np-r'))||!R.money(g('np-v'))){orig(b);return}
  var ok=el.dataset.ok0||'', q={id:-1,dow:Number(g('np-w')),hora:g('np-h')||'15:00',freq:Number(g('np-f'))}, md=UI.modal.de, anc=md&&md>=TODAY&&R.parse(md).getDay()===q.dow%7&&q.hora===UI.modal.deH?md:null, l=planoDatas(q,anc||melhorAnc(q)), pr=[], liv=0;
  l.forEach(function(d){var c=choque(d,q.hora);if(c)pr.push({nd:d,c:c});else if(!R.feriado(d)&&!feriasEm(d))liv++});
  if(!liv&&pr.length){erro(el,cap(DOWL[q.dow%7])+' às '+q.hora+' já é de '+pr[0].c.nome+' (às '+pr[0].c.h+'). Escolha outro dia ou outra hora.','#np-h');return}
  var av=npAvisos(k==='casal'?g('np-n')+' e '+g('np-n2'):g('np-n'));
  if(pr.length)av.push('Horário ocupado em '+presasTxt(pr)+': '+(pr.length>1?'essas datas ficam':'essa data fica')+' de fora.');
  var ch=JSON.stringify([].map.call(document.querySelectorAll('#sheet input,#sheet select'),function(x){return x.value}));
  if(ok!==ch&&av.length){pergunta(el,ch,av,b,'Salvar mesmo assim');el.dataset.ok0=ch;return}
  var n0=S().nextP;ultimo=null;R.mark();pedido=anc;try{orig(b)}finally{pedido=null}if(S().nextP===n0||!ultimo)return;
  R.renderModal();var p=pac(n0),r=ultimo;if(esp){tiraEspera(esp);R.guarda()}
  R.toastU(p.nome+': '+(r.n?plural(r.n,'sessão','sessões')+', '+(p.freq===14?DOWL[p.dow%7]+' a cada 15 dias':toda(p.dow%7))+' às '+p.hora+', a partir de '+dm(r.datas[0])+'.':'cadastro salvo, sem sessão na agenda.')+foraTxt(r.fora))}})();
/* nascimento e CPF mudados na ficha: guarda e avisa */
document.addEventListener('change',function(ev){var t=ev.target;if(!t.dataset)return;
  if(t.dataset.nasc&&t.value>TODAY)R.toastU('Guardado, mas a data de nascimento está no futuro. Confira.');
  if(t.dataset.cad==='cpf'&&!cpfOk(t.value))R.toastU('Guardado, mas o CPF não confere. Confira os números.')});

/* editar cadastro: nome, responsável, valor com data, dia, hora, frequência e modalidade */
ACT['pac-edit']=function(b){var id=Number(b.dataset.id)||UI.pid;UI.modal=null;if(UI.pid!==id||UI.route!=='app-pacientes'){UI.ptab='resumo';UI.pid=id;R.go('app-pacientes',true)}
  R.openModal({k:'ep',pid:id,html:epH});var f=$('#ep-n');if(f)f.focus()};
function campo(id,rot,v,x){return '<div class="field"><label for="'+id+'">'+rot+'</label><input id="'+id+'" value="'+escH(v)+'" '+(x||'autocomplete="off"')+'></div>'}
function lista(id,rot,ops,v){return '<div class="field"><label for="'+id+'">'+rot+'</label><select id="'+id+'">'+ops.map(function(o){return '<option value="'+escH(o[0])+'"'+(String(o[0])===String(v)?' selected':'')+'>'+escH(o[1])+'</option>'}).join('')+'</select></div>'}
var din=function(v){return Number(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})};
function epH(m){var p=pac(m.pid),v=p.reaj?p.reaj.valor:p.valor;
  return R.hdr('Editar cadastro',escH(p.nome))+'<section>'+campo('ep-n','Nome',p.nome)
    +(p.resp||p.tipo!=='Individual'?campo('ep-r',p.tipo==='Casal'?'Parceiros':'Responsável',p.resp||''):'')
    +'<div class="grid2">'+campo('ep-v','Valor da sessão (R$)',din(v),'data-money inputmode="numeric"')
    +'<div class="field" id="ep-vw"'+(p.reaj?'':' hidden')+'><label for="ep-vd">Vale a partir de</label><input id="ep-vd" type="date" min="'+TODAY+'" value="'+(p.reaj?p.reaj.de:TODAY)+'"></div></div>'
    +'<div class="grid2">'+lista('ep-w','Dia da semana',[1,2,3,4,5,6,0].map(function(w){return [w,cap(DOWL[w])]}),p.dow%7)+campo('ep-h','Hora',p.hora||'','type="time" step="1800"')
    +lista('ep-f','Frequência',[[7,'Toda semana'],[14,'A cada 15 dias']],p.freq===14?14:7)+lista('ep-m','Modalidade',[['Online','Online'],['Presencial','Presencial']].concat(p.mod&&['Online','Presencial'].indexOf(p.mod)<0?[[p.mod,p.mod]]:[]),p.mod||'Online')+'</div>'
    +'<p class="err" id="ep-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" data-act="ep-save">Salvar cadastro</button><button class="btn" data-act="close">Cancelar</button></div></section>'}
document.addEventListener('input',function(ev){if(ev.target.id==='ep-v'){var w=$('#ep-vw'),p=pac(UI.modal.pid);w.hidden=!p.reaj&&R.money(ev.target.value)===p.valor}});
ACT['ep-save']=function(b){var p=pac(UI.modal.pid),el=$('#ep-e'),nome=$('#ep-n').value.trim(),v=R.money($('#ep-v').value),vd=$('#ep-vd').value,w=Number($('#ep-w').value),h=$('#ep-h').value,f=Number($('#ep-f').value),av=[],r=null,msg=[];
  if(!nome){erro(el,'Escreva o nome do paciente.','#ep-n');return}
  if(!v&&p.valor){erro(el,'Informe o valor da sessão.','#ep-v');return}
  var mv=v!==(p.reaj?p.reaj.valor:p.valor)||(p.reaj&&vd!==p.reaj.de);
  if(mv&&(!vd||vd<TODAY)){erro(el,'O valor novo vale de hoje em diante. Escolha outra data.','#ep-vd');return}
  var f0=p.freq===14?14:7,mh=w!==p.dow%7||h!==(p.hora||'')||f!==f0;
  if(mh&&!h){erro(el,'Escolha a hora.','#ep-h');return}
  var q=nome!==p.nome&&homonimo(nome,p.id);if(q)av.push('Já existe '+q.nome+(q.ativo?' na lista.':', encerrado.'));
  if(mh&&p.ativo){var l=fixasDe(p),delta=0,anc;
    if(l.length){delta=((w+6)%7)-((p.dow%7+6)%7);if(jaFoi(mais(l[0].date,delta),h))delta+=7;anc=mais(l[0].date,delta);
      r=plano(p,l,delta,h,f,anc);if(f===14&&f0===7){var r2=plano(p,l,delta,h,f,mais(anc,7));if(r2.presas.length<r.presas.length)r=r2}}
    else r=plano(p,[],0,h,f,melhorAnc({id:p.id,dow:w,hora:h,freq:f}));
    if(l.length&&!r.ok.length){erro(el,'Horário ocupado: '+presasTxt(r.presas)+'. Escolha outro.','#ep-h');return}
    if(!l.length&&ligada(p)){var dd=planoDatas({freq:f},r.anc);if(dd.every(function(d){return choque(d,h)})){erro(el,'Horário ocupado: '+choque(dd[0],h).txt+'. Escolha outro.','#ep-h');return}}
    if(r.presas.length)av.push('Horário ocupado em '+presasTxt(r.presas)+'. '+(r.presas.length>1?'Essas sessões ficam':'Essa sessão fica')+' no dia e na hora de antes.');
    var sai=r.sobra.filter(function(s){return !s.pago&&!temTexto(s)}).length,fq=r.sobra.length-sai;if(sai)av.push(plural(sai,'sessão sai','sessões saem')+' da agenda, porque passa a ser a cada 15 dias.');if(fq)av.push(plural(fq,'sessão paga ou com registro fica','sessões pagas ou com registro ficam')+' no dia de antes.')}
  if(!pergunta(el,[nome,v,vd,w,h,f].join('|'),av,b,'Salvar mesmo assim'))return;
  if(!mv&&!mh&&nome===p.nome&&$('#ep-m').value===(p.mod||'Online')&&(!$('#ep-r')||$('#ep-r').value.trim()===(p.resp||''))){UI.modal=null;R.renderModal();R.toast('Nada mudou no cadastro.');return}
  R.mark();p.nome=nome;p.mod=$('#ep-m').value;if($('#ep-r'))p.resp=$('#ep-r').value.trim();
  if(mh){if(r){var d0=r.ok.concat(r.presas).map(function(x){return x.s.date}).sort()[0]||TODAY;msg.push('Horário fixo: '+(f===14?DOWL[w]+' a cada 15 dias':toda(w))+' às '+h+'.'+aplica(p,r,d0))}
    else{p.dow=w;p.hora=h;p.freq=f;delete p.anc}}
  if(mv){var de0=p.reaj?p.reaj.de:null,pg=0,n=0;delete p.reaj;if(vd<=TODAY)p.valor=v;else if(v!==p.valor)p.reaj={de:vd,valor:v};
    S().sess.forEach(function(s){if(s.pid!==p.id)return;if(!fut(s)){if(s.status==='cancelada'&&(s.enc||s.fer)&&!s.pago&&!jaFoi(s.date,s.hora))s.valor=valorEm(p,s.date);return}if(s.date>=vd){if(s.pago)pg++;else{s.valor=v;n++}}else if(de0&&s.date>=de0&&!s.pago)s.valor=p.valor});
    msg.push(brl(v)+(vd<=TODAY?' a partir de hoje':' a partir de '+dmy(vd))+', em '+plural(n,'sessão marcada','sessões marcadas')+'.'+(pg?' '+plural(pg,'já paga não mudou','já pagas não mudaram')+'.':''))}
  UI.modal=null;R.changedU('Cadastro salvo. '+msg.join(' '))};
function editarH(p){return '<div class="inline ax-ed"><button class="btn sm" data-act="pac-edit" data-id="'+p.id+'">Editar cadastro</button>'+(window.RastroAno?window.RastroAno.botaoH(p):'')+'</div>'}
function reajH(p){return p.reaj?'<div class="ax-l">'+brl(p.reaj.valor)+' a partir de '+dmy(p.reaj.de)+'. <button class="link" data-act="reaj-copia" data-id="'+p.id+'">Copiar aviso</button></div>':''}
ACT['reaj-copia']=function(b){var p=pac(Number(b.dataset.id)),n=primeiroNome(p);R.copy('Olá'+(n?', '+n:'')+'! A partir de '+dmy(p.reaj.de)+', o valor da sessão passa a ser '+brl(p.reaj.valor)+'. As sessões já pagas não mudam. Se quiser conversar sobre isso, me chame.','Aviso copiado.')};

/* a linha da ficha: repete sozinho, até quando, e como parar */
function fixaH(p){if(!p.ativo||!p.hora)return '';var id=' data-id="'+p.id+'"';
  if(!ligada(p))return '<div class="ax-l">'+(R.modo()==='meus'&&p.fixa!==false?'As sessões vêm do Controle Único.':'Não se repete na agenda.')+' <button class="link" data-act="fx-liga"'+id+'>Repetir sozinho</button></div>';
  var l=fixasDe(p),u=l[l.length-1];
  if(UI.fxQ===p.id){var n=somem(p).length;return '<div class="ax-l">Parar de repetir. '+(n?'E as '+plural(n,'sessão já marcada','sessões já marcadas')+'?':'')+'</div><div class="btnrow ax-b">'+(n?'<button class="btn sm" data-act="fx-para" data-t="0"'+id+'>Deixar na agenda</button><button class="btn sm danger" data-act="fx-para" data-t="1"'+id+'>Tirar da agenda</button>':'<button class="btn sm" data-act="fx-para" data-t="0"'+id+'>Parar</button>')+'<button class="btn sm" data-act="fx-q">Voltar</button></div>'}
  var fora=datas(p,TODAY,FIM()).filter(function(d){return !tem(p,d)&&!jaFoi(d,p.hora)}).map(function(d){return {d:d,q:porque(p,d)||'sem sessão'}});
  return '<div class="ax-l">Repete sozinho'+(u?', já marcado até '+dm(u.date):'')+'.'+escH(foraTxt(fora))+' <button class="link" data-act="fx-q"'+id+'>Parar</button></div>'}
function somem(p){return fixasDe(p).filter(function(s){return !s.pago&&s.status==='agendada'&&!temTexto(s)})}
ACT['fx-q']=function(b){UI.fxQ=Number(b.dataset.id)||null;R.render()};
ACT['fx-para']=function(b){var p=pac(Number(b.dataset.id)),l=b.dataset.t==='1'?somem(p):[];R.mark();p.fixa=false;UI.fxQ=null;
  if(l.length)S().sess=S().sess.filter(function(s){return l.indexOf(s)<0});
  R.changedU(p.nome+' não se repete mais na agenda.'+(l.length?' '+plural(l.length,'sessão saiu','sessões saíram')+'.':''))};
ACT['fx-liga']=function(b){var p=pac(Number(b.dataset.id));R.mark();p.fixa=true;p.anc=null;var a=ancora(p),f=p.freq===14?14:7;while(a<TODAY)a=mais(a,f);p.anc=a;if(f===14&&!fixasDe(p).length)p.anc=melhorAnc(p,a);
  var r=renova(p);R.changedU(p.nome+' se repete sozinho na agenda. '+(r.n?plural(r.n,'sessão entrou','sessões entraram')+'.':'')+foraTxt(r.fora))};

/* ---------- encerrar e retomar ---------- */
function encTxt(p){var l=S().sess.filter(function(s){return s.pid===p.id&&fut(s)}),pg=l.filter(function(s){return s.pago}),
    dv=S().sess.filter(function(s){return s.pid===p.id&&!s.pago&&R.due(s)>0}),soma=function(a){return brl(a.reduce(function(t,s){return t+s.valor},0))};
  return 'Encerrar '+p.nome+'? '+(l.length?plural(l.length,'sessão futura sai','sessões futuras saem')+' da agenda.':'Não há sessão futura marcada.')
    +(dv.length?' Deve '+soma(dv)+' ('+plural(dv.length,'sessão','sessões')+'), que continua em aberto.':'')
    +(pg.length?' Tem '+soma(pg)+' de crédito, em '+plural(pg.length,'sessão paga','sessões pagas')+' adiantado.':'')
    +(p.cred>0?' Há '+brl(p.cred)+(pg.length?' a mais':'')+' de crédito guardado.':'')}
function encL(p){return UI.encL===p.id&&p.ativo?'<div class="ax-enc" data-act="nada" role="group" aria-label="Encerrar atendimento"><p>'+escH(encTxt(p))+'</p><button class="btn sm danger" type="button" data-act="pac-enc-ok" data-id="'+p.id+'">Encerrar</button><button class="btn sm" type="button" data-act="pac-enc-no">Manter</button></div>':''}
ACT.nada=function(){};
ACT['pac-enc-l']=function(b){var id=Number(b.dataset.id);if(UI.route!=='app-pacientes'||UI.pid){UI.pid=id;UI.ptab='resumo';R.go('app-pacientes',true);UI.confirmEnc=true;R.render();return}
  UI.encL=id;R.render();var x=$('.ax-enc .btn');if(x)x.focus()};
ACT['pac-enc-no']=function(){UI.confirmEnc=false;UI.encL=null;R.render()};
ACT['pac-enc-ok']=function(b){var p=pac(Number(b&&b.dataset.id)||UI.pid),n=0,pagas=[];R.mark();
  S().sess.forEach(function(s){if(s.pid===p.id&&fut(s)){s.enc=s.status;s.status='cancelada';n++;if(s.pago)pagas.push(s)}});
  /* o que foi pago adiantado paga o que ficou em aberto ou vira crédito; nunca fica preso numa sessão cancelada */
  var din=pagas.map(R.moverPago).filter(function(t){return /^O pagamento/.test(t)}).map(function(t){return t.replace(/, e .* ficaram de crédito\.$/,'.')}).join(' ');
  if(pagas.length&&p.cred>0)din+=(din?' ':'')+brl(p.cred)+' ficaram de crédito.';
  p.ativo=false;p.encEm=TODAY;UI.confirmEnc=false;UI.encL=null;
  R.changedU('Atendimento de '+p.nome+' encerrado.'+(n?' '+plural(n,'sessão saiu','sessões saíram')+' da agenda.':'')+(din?' '+din:''))};
ACT['pac-reativar']=function(b){var p=pac(Number(b&&b.dataset.id)||UI.pid),v=0,fora=[];R.mark();p.ativo=true;
  S().sess=S().sess.filter(function(s){return !(s.pid===p.id&&s.status==='cancelada'&&s.enc&&!s.fer&&!jaFoi(s.date,s.hora)&&velha(p,s))});
  S().sess.forEach(function(s){if(s.pid!==p.id||s.status!=='cancelada'||s.fer||jaFoi(s.date,s.hora)||!(s.enc||(!p.encEm&&!s.extra)))return;
    var q=feriasEm(s.date),c=outra(s);
    if(q){s.fer=q.id;s.ferSt=s.enc||'agendada';delete s.enc} /* volta quando as férias forem desmarcadas */
    if(q||c){fora.push({d:s.date,q:q?q.nome.toLowerCase():c});return}
    s.status=s.enc==='confirmada'?'confirmada':'agendada';devolve(s);v++});
  delete p.encEm;var r=ativaFixa(p)?renova(p):{n:0,fora:[]};
  fora=fora.concat(r.fora).sort(function(a,c){return a.d<c.d?-1:1});
  R.changedU('Atendimento de '+p.nome+' retomado.'+(v?' '+plural(v,'sessão voltou','sessões voltaram')+' à agenda.':'')+(r.n?' '+plural(r.n,'sessão nova entrou','sessões novas entraram')+'.':'')+(!v&&!r.n?' Marque a próxima sessão.':'')+foraTxt(fora))};

/* ---------- férias e recesso ---------- */
function feriasEm(d){return (S().ferias||[]).find(function(f){return d>=f.de&&d<=f.ate})}
function menuMais(){var n=(S().espera||[]).length;return '<button data-act="fer-abre">Férias e recesso<small>Tirar as sessões de um período</small></button><button data-act="esp-abre">Lista de espera<small>'+(n?plural(n,'pessoa aguarda','pessoas aguardam')+' horário':'Quem aguarda um horário')+'</small></button>'}
/* sessões que caem no período: as marcadas e, além das 12 semanas, as que o horário fixo ainda ia criar */
function noPeriodo(de,ate){var l=S().sess.filter(function(s){return s.date>=de&&s.date<=ate&&fut(s)}),v=[];
  if(ate>=FIM())S().pac.forEach(function(p){if(ativaFixa(p))datas(p,de>FIM()?de:FIM(),mais(ate,1)).forEach(function(d){if(!tem(p,d)&&!R.feriado(d)&&!feriasEm(d))v.push({pid:p.id,date:d,hora:p.hora})})});
  return {l:l,v:v,t:l.concat(v).sort(asc)}}
function ferResumo(de,ate){if(!de||!ate)return 'Escolha o primeiro e o último dia.';if(ate<de)return 'O último dia vem antes do primeiro.';
  var x=noPeriodo(de,ate),g={};x.t.forEach(function(s){(g[s.pid]=g[s.pid]||[]).push(dm(s.date))});var k=Object.keys(g),pg=x.l.filter(function(s){return s.pago}).length;
  if(!x.t.length)return 'Nenhuma sessão cai nesses dias.';
  return '<b>'+plural(x.t.length,'sessão','sessões')+' de '+plural(k.length,'paciente','pacientes')+'</b> '+(x.t.length>1?'caem':'cai')+' nesses dias'+(pg?', '+plural(pg,'já paga','já pagas'):'')+'.<details class="ax-det"><summary>Ver quem</summary><ul>'+k.map(function(id){return '<li>'+escH(pac(Number(id)).nome)+': '+g[id].join(', ')+'</li>'}).join('')+'</ul></details>'}
function ferBt(de,ate){var n=de&&ate&&ate>=de?noPeriodo(de,ate).t.length:0;return n?'Marcar e tirar '+plural(n,'sessão','sessões'):'Marcar na agenda'}
function periodo(f){return f.de===f.ate?dm(f.de):dm(f.de)+' a '+dm(f.ate)}
ACT['fer-abre']=function(){R.popClose();R.openModal({k:'fer',html:ferH})};
function ferH(m){if(m.ver)return ferMsgs(m);var de=m.de||'',ate=m.ate||'',l=(S().ferias||[]).filter(function(f){return f.ate>=TODAY}).sort(function(a,b){return a.de<b.de?-1:1});
  return R.hdr('Férias e recesso','As sessões do período ficam como Não haverá.')+'<section><div class="grid2">'+campo('fe-de','Primeiro dia',de,'type="date" min="'+TODAY+'"')+campo('fe-ate','Último dia',ate,'type="date" min="'+TODAY+'"')+'</div>'
    +lista('fe-n','Nome na agenda',[['Férias','Férias'],['Recesso','Recesso'],['Sem atendimento','Sem atendimento']],m.n||'Férias')
    +'<div id="fe-r" class="ax-r">'+ferResumo(de,ate)+'</div><p class="err" id="fe-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" data-act="fer-ok" id="fe-b">'+ferBt(de,ate)+'</button><button class="btn" data-act="close">Cancelar</button></div></section>'
    +(l.length?'<section><h4>Já marcados</h4>'+l.map(function(f){return '<div class="ax-li"><span><b>'+escH(f.nome)+'</b><small>'+periodo(f)+'</small></span><button class="btn sm" data-act="fer-msg" data-id="'+f.id+'">Mensagens</button><button class="btn sm danger" data-act="fer-x" data-id="'+f.id+'">Desmarcar</button></div>'}).join('')+'</section>':'')}
document.addEventListener('change',function(ev){if(!/^fe-(de|ate|n)$/.test(ev.target.id))return;var m=UI.modal,a=$('#fe-ate');m.de=$('#fe-de').value;m.n=$('#fe-n').value;
  if(ev.target.id==='fe-de'&&m.de){a.min=m.de;if(!a.value||a.value<m.de)a.value=m.de}m.ate=a.value;$('#fe-r').innerHTML=ferResumo(m.de,m.ate);$('#fe-b').textContent=ferBt(m.de,m.ate);$('#fe-e').hidden=true});
ACT['fer-ok']=function(){var m=UI.modal,de=$('#fe-de').value,ate=$('#fe-ate').value,el=$('#fe-e');
  if(!de||!ate){erro(el,'Escolha o primeiro e o último dia.');return}
  if(ate<de){erro(el,'O último dia vem antes do primeiro.');return}
  if(ate<TODAY){erro(el,'Esse período já passou.');return}
  R.mark();var D=S();if(!D.ferias)D.ferias=[];var id=D.ferias.reduce(function(x,f){return Math.max(x,f.id)},0)+1,x=noPeriodo(de,ate),f={id:id,de:de,ate:ate,nome:$('#fe-n').value,pg:{}};
  var tira=function(s){s.ferSt=s.status;s.fer=id;return cancela(s)};
  x.l.filter(function(s){return !s.pago}).forEach(tira);
  x.l.filter(function(s){return s.pago}).sort(asc).forEach(function(s){var t=tira(s);if(t)(f.pg[s.pid]=f.pg[s.pid]||[]).push(t)});
  x.v.forEach(function(o){var s=nova(pac(o.pid),o.date,o.hora);s.status='cancelada';s.fer=id;s.virt=1;s.auto=1});
  D.ferias.push(f);UI.agRef=de;UI.agDay=de;UI.modal=x.t.length?{k:'fer',ver:id,html:ferH}:null;
  R.changedU(f.nome+' de '+periodo(f)+' na agenda.'+(x.t.length?' '+plural(x.t.length,'sessão saiu','sessões saíram')+'.':''))};
function ferDe(id){return (S().ferias||[]).find(function(f){return f.id===id})}
function ferPor(f){var g={};S().sess.filter(function(s){return s.fer===f.id&&s.status==='cancelada'}).sort(asc).forEach(function(s){(g[s.pid]=g[s.pid]||[]).push(s)});
  return Object.keys(g).map(function(k){return {p:pac(Number(k)),l:g[k]}}).filter(function(x){return x.p&&x.p.ativo}).sort(function(a,b){return asc(a.l[0],b.l[0])})}
function ferMsg(f,x){var n=primeiroNome(x.p),v=S().sess.filter(function(s){return s.pid===x.p.id&&s.date>f.ate&&fut(s)}).sort(asc)[0],um=x.l.length===1,quais=um?R.longDate(x.l[0].date):e(x.l.map(function(s){return dm(s.date)}));
  return 'Olá'+(n?', '+n:'')+'! '+(f.de===f.ate?'No dia '+dm(f.de)+' não vou atender':'De '+dm(f.de)+' a '+dm(f.ate)+' não vou atender')+', então '+(um?'a sessão de '+quais+' não vai acontecer.':'as sessões de '+quais+' não vão acontecer.')
    +(v?' Voltamos '+(dow(v.date)===0||dow(v.date)===6?'no ':'na ')+R.longDate(v.date)+', às '+v.hora+'.':' Combinamos a volta por aqui.')}
function ferMsgs(m){var f=ferDe(m.ver);if(!f)return '';var l=ferPor(f);
  return R.hdr('Avisar os pacientes',escH(f.nome)+', '+periodo(f)+'. Copie e mande cada mensagem.')+'<section>'+(l.length?l.map(function(x){var pg=(f.pg||{})[x.p.id]||[];
    return '<div class="ax-msg"><div class="ax-li"><span><b>'+escH(x.p.nome)+'</b></span><button class="btn sm" data-act="fer-cp" data-id="'+f.id+'" data-pid="'+x.p.id+'" aria-label="Copiar a mensagem para '+escH(x.p.nome)+'">Copiar</button></div><div class="quote">'+escH(ferMsg(f,x))+'</div>'+(pg.length?'<p class="muted">'+escH(pg.join(' '))+'</p>':'')+'</div>'}).join(''):'<p>Nenhum paciente tinha sessão nesse período.</p>')
    +'<div class="btnrow"><button class="btn" data-act="close">Fechar</button></div></section>'}
ACT['fer-msg']=function(b){UI.modal={k:'fer',ver:Number(b.dataset.id),html:ferH};R.renderModal()};
ACT['fer-cp']=function(b){var f=ferDe(Number(b.dataset.id)),x=ferPor(f).filter(function(o){return o.p.id===Number(b.dataset.pid)})[0];R.copy(ferMsg(f,x),'Mensagem para '+x.p.nome+' copiada.');b.textContent='Copiada'};
ACT['fer-x']=function(b){var id=Number(b.dataset.id),f=ferDe(id),v=0,fora=[];R.mark();S().ferias=S().ferias.filter(function(x){return x!==f});
  S().sess=S().sess.filter(function(s){var p=pac(s.pid);return !(s.fer===id&&(s.virt||(s.status==='cancelada'&&p&&!jaFoi(s.date,s.hora)&&velha(p,s))))});
  S().sess.forEach(function(s){if(s.fer!==id||s.status!=='cancelada')return;var p=pac(s.pid);if(p&&!p.ativo){s.enc=s.ferSt||'agendada';delete s.fer;delete s.ferSt;return} /* encerrado: volta se for retomado */
    if(!p||jaFoi(s.date,s.hora))return;
    var c=outra(s);if(c){fora.push({d:s.date,q:c});return}s.status=s.ferSt==='confirmada'?'confirmada':'agendada';devolve(s);v++});
  S().pac.forEach(function(p){if(ativaFixa(p))v+=renova(p).n});
  UI.modal=null;R.changedU(f.nome+' de '+periodo(f)+' desmarcado.'+(v?' '+plural(v,'sessão voltou','sessões voltaram')+' à agenda.':'')+(Object.keys(f.pg||{}).length?' O pagamento que mudou de sessão continua onde está.':'')+foraTxt(fora))};

/* ---------- lista de espera ---------- */
var PER=[['m','Manhã'],['t','Tarde'],['n','Noite']];
function nomeE(x){var p=x.pid&&pac(x.pid);return p?p.nome:x.nome}
function podeE(x,d,h){var per=h<12?'m':h<18?'t':'n';return (!x.dias.length||x.dias.indexOf(dow(d))>=0)&&(!x.per.length||x.per.indexOf(per)>=0)}
function quandoE(x){return (x.dias.length?e(x.dias.map(function(w){return DOWL[w]})):'qualquer dia')+', '+(x.per.length?e(PER.filter(function(k){return x.per.indexOf(k[0])>=0}).map(function(k){return k[1].toLowerCase()})):'qualquer hora')}
function tiraEspera(id){if(id)S().espera=(S().espera||[]).filter(function(x){return x.id!==id})}
function vazioH(d,x){var h=pad(x)+':00',f=feriasEm(d),o='';
  if(f)o+='<p class="pp-hint">'+escH(f.nome)+' de '+periodo(f)+'. <button class="link" data-act="fer-abre">Ver</button></p>';
  if(f||jaFoi(d,h)||choque(d,h))return o;
  var l=(S().espera||[]).filter(function(y){return podeE(y,d,x)}).sort(function(a,b){return a.desde<b.desde?-1:1});if(!l.length)return o;
  return o+'<div class="ax-esp"><h5>Esperam por este horário</h5>'+l.slice(0,3).map(function(y){var at=' data-id="'+y.id+'" data-d="'+d+'" data-h="'+h+'"';
    return '<div class="ax-li"><span><b>'+escH(nomeE(y))+'</b><small>desde '+dm(y.desde)+'</small></span><button class="btn sm" data-act="esp-cv"'+at+' aria-label="Copiar convite para '+escH(nomeE(y))+'">Copiar convite</button><button class="btn sm" data-act="esp-ms"'+at+' aria-label="Marcar '+escH(nomeE(y))+'">Marcar</button></div>'}).join('')
    +(l.length>3?'<button class="link" data-act="esp-abre">Ver mais '+(l.length-3)+'</button>':'')+'</div>'}
function espDe(b){return (S().espera||[]).find(function(x){return x.id===Number(b.dataset.id)})}
ACT['esp-cv']=function(b){var x=espDe(b),p=x.pid&&pac(x.pid),n=p?primeiroNome(p):x.nome.split(' ')[0],w=dow(b.dataset.d);R.copy('Olá'+(n?', '+n:'')+'! Abriu um horário '+(w===0||w===6?'no ':'na ')+DOWL[w]+', '+dm(b.dataset.d)+', às '+b.dataset.h+'. Fica bom para você?','Convite copiado.')};
ACT['esp-ms']=function(b){var x=espDe(b),d=b.dataset.d,h=b.dataset.h,p=x.pid&&pac(x.pid);R.popClose();
  if(p&&!p.ativo){ACT.pac({dataset:{id:String(p.id)}});R.toast('O atendimento de '+p.nome+' está encerrado. Retome pelo menu "…" da ficha.');return}
  if(p)R.openModal({k:'ns',d:d,h:h,pid:p.id,esp:x.id});
  else R.openModal({k:'np',esp:x.id,v:{'np-n':x.nome,'np-tel':/\d/.test(x.contato)&&x.contato.indexOf('@')<0?x.contato:'','np-w':dow(d),'np-h':h}})};
ACT['esp-abre']=function(){R.popClose();R.openModal({k:'esp',html:espH,novo:!(S().espera||[]).length})};
ACT['esp-pac']=function(){R.openModal({k:'esp',html:espH,novo:true,pid:UI.pid})};
ACT['esp-novo']=function(){UI.modal.novo=true;R.renderModal();var f=$('#es-n');if(f)f.focus()};
function espH(m){var l=(S().espera||[]).slice().sort(function(a,b){return a.desde<b.desde?-1:1}),p=m.pid&&pac(m.pid),chip=function(k,v,t){return '<button type="button" class="chip" data-act="esp-ch" data-'+k+'="'+v+'" aria-pressed="false">'+t+'</button>'};
  var h=R.hdr('Lista de espera',p?escH(p.nome):'Ao tocar num horário vazio, aparece quem espera por ele.');
  if(!p&&l.length)h+='<section>'+l.map(function(x){return '<div class="ax-li"><span><b>'+escH(nomeE(x))+'</b><small>'+escH(cap(quandoE(x)))+'. Desde '+dm(x.desde)+(x.contato?'. '+escH(x.contato):'')+'</small></span><button class="btn sm" data-act="esp-x" data-id="'+x.id+'" aria-label="Tirar '+escH(nomeE(x))+' da lista">Tirar</button></div>'}).join('')+'</section>';
  if(!m.novo)return h+'<section><div class="btnrow"><button class="btn pri" data-act="esp-novo">Pôr alguém na lista</button><button class="btn" data-act="close">Fechar</button></div></section>';
  return h+'<section>'+(p?'':'<div class="grid2">'+campo('es-n','Nome','')+campo('es-c','Contato','','autocomplete="off" placeholder="Telefone ou e-mail"')+'</div>')
    +'<div class="field"><span class="ax-rot">Dias que servem</span><div class="chips">'+[1,2,3,4,5,6,0].map(function(w){return chip('w',w,cap(DOWL[w]))}).join('')+'</div></div><div class="field"><span class="ax-rot">Períodos</span><div class="chips">'+PER.map(function(k){return chip('p',k[0],k[1])}).join('')+'</div></div><p class="muted">Sem marcar nada, serve qualquer um.</p>'
    +'<p class="err" id="es-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" data-act="esp-ok">Pôr na lista</button><button class="btn" data-act="close">Cancelar</button></div></section>'}
ACT['esp-ch']=function(b){b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true')};
ACT['esp-ok']=function(){var m=UI.modal,p=m.pid&&pac(m.pid),n=p?p.nome:$('#es-n').value.trim(),el=$('#es-e');if(!n){erro(el,'Escreva o nome.','#es-n');return}
  var on=function(k){return [].map.call(document.querySelectorAll('#sheet [data-'+k+'][aria-pressed="true"]'),function(x){return x.dataset[k]})},L=S().espera||[],ja=p&&L.find(function(x){return x.pid===p.id});
  R.mark();if(!S().espera)S().espera=[];L=S().espera;var x=ja||{id:L.reduce(function(a,y){return Math.max(a,y.id)},0)+1,desde:TODAY};
  if(p)x.pid=p.id;else{x.nome=n;x.contato=$('#es-c').value.trim()}x.dias=on('w').map(Number);x.per=on('p');if(!ja)L.push(x);
  UI.modal=null;R.changedU(n+' na lista de espera: '+quandoE(x)+'.')};
ACT['esp-x']=function(b){var x=espDe(b);R.mark();tiraEspera(x.id);UI.modal.novo=!S().espera.length;R.changedU(nomeE(x)+' saiu da lista de espera.')};

/* ---------- divulgar ---------- */
/* no celular, as horas vazias do dia aparecem a pedido e abrem o mesmo menu do computador */
function vazios(d){if(innerWidth>=700||feriasEm(d))return '';if(UI.agVz!==d)return '<button class="btn sm" data-act="vz-ver" data-d="'+d+'">Ver horários vazios</button>';
  var h=[],algum=false,x;for(x=7;x<=20;x++)if(R.noExp(d,x))algum=true;
  for(x=7;x<=20;x++)if((!algum||R.noExp(d,x))&&!ocupada(d,x)&&!jaFoi(d,pad(x)+':00'))h.push('<button class="livre" data-act="vz" data-d="'+d+'" data-h="'+x+'"><span class="h">'+pad(x)+':00</span><span>'+(R.noExp(d,x)&&R.isDisp(d,x)?'Vaga aberta':'Vazio')+'</span></button>');
  return '<div class="ax-vz">'+(h.join('')||'<p class="empty">Nenhum horário vazio neste dia.</p>')+'</div>'}
ACT['vz-ver']=function(b){UI.agVz=b.dataset.d;R.render()};
(function(){var orig=ACT['dv-dias'];ACT['dv-dias']=function(b){var t=$('#dv-t'),q=$('#dv-q');
  if(b.dataset.ok||!t||t.value===t.defaultValue){orig(b);return}
  if(q)q.remove();q=document.createElement('div');q.id='dv-q';q.className='ax-q';q.setAttribute('role','alert');
  q.innerHTML='<p>Essa troca refaz a mensagem e apaga o que você mudou nela.</p><div class="btnrow"><button class="btn sm" data-act="dv-dias" data-ok="1" data-n="'+b.dataset.n+'">Refazer a mensagem</button><button class="btn sm" data-act="dv-fica">Manter a minha</button></div>';
  b.closest('.seg').insertAdjacentElement('afterend',q);q.querySelector('button').focus()}})();
ACT['dv-fica']=function(){var q=$('#dv-q');if(q)q.remove()};

/* ---------- compromissos ---------- */
(function(){var sv=ACT['cp-save'],cm=ACT['cm-ok'];
  ACT['cp-save']=function(b){var m=UI.modal,t=$('#cp-t').value.trim(),d=$('#cp-d').value,i=$('#cp-i').value,f=$('#cp-f').value,r=$('#cp-r').value,el=$('#cp-e');
    if(t&&d&&i&&f&&f>i){var l=[d],c={date:d,rep:r},x;if(r!=='nao'&&!$('#cp-r').disabled){l=[];for(x=d;x<=FIM();x=mais(x,1))if(R.ocorre(c,x))l.push(x)}
      var q=l.map(function(x){return choqueS(x,minOf(i),minOf(f))}).filter(function(s){return s&&!jaFoi(s.date,s.hora)});
      if(!pergunta(el,[d,i,f,r].join(),q.length?['Nesse horário tem sessão: '+poucos(q.map(function(s){return pac(s.pid).nome+', '+dm(s.date)+' às '+s.hora}),4)+'.']:[],b,'Salvar mesmo assim'))return}
    sv(b)};
  ACT['cm-ok']=function(b){var P=R.POP(),c=R.compById(P.id),t=sobre(P.d,P.ini,P.fim);cm(b);if(t)R.toastU(c.tit+' mudou.'+t)}})();

/* ---------- grade: horas fora da faixa aparecem na hora certa ---------- */
function faixa(l){var a=7,b=20;l.forEach(function(d){var v=function(i,f){a=Math.min(a,Math.floor(i/60));b=Math.max(b,Math.ceil(Math.min(f,1440)/60)-1)};
  R.sessOn(d).forEach(function(s){var m=minOf(s.hora);v(m,m+DUR)});R.compsOn(d).forEach(function(o){v(minOf(o.ini),minOf(o.fim))})});
  S().sess.forEach(function(s){if(s.de&&s.status!=='cancelada'&&l.indexOf(s.de.date)>=0){var m=minOf(s.de.hora);a=Math.min(a,Math.floor(m/60));b=Math.max(b,Math.ceil(Math.min(m+DUR,1440)/60)-1)}});return [a,b]}

/* ---------- busca da lista ---------- */
function filtra(){var i=$('#pbusca');if(!i)return;var v=semAcento(i.value).trim(),dg=v.replace(/\D/g,''),pt=$('.pr-todos'),lst=$('#plist'),n=0,ids={};
  var bate=function(p){return semAcento(p.nome).indexOf(v)>=0||(dg.length>=4&&R.telDe(p).replace(/\D/g,'').indexOf(dg)>=0)};
  [].forEach.call(document.querySelectorAll('.ax-fora'),function(x){x.remove()});
  [].forEach.call(document.querySelectorAll('#plist [data-nome]'),function(r){var p=pac(Number(r.dataset.id)),ok=!v||(p?bate(p):semAcento(r.dataset.nome).indexOf(v)>=0);r.hidden=!ok;if(ok)n++;ids[r.dataset.id]=1});
  if(pt)pt.classList.toggle('buscando',!!v);if(!v||!lst)return;
  var fora=UI.route==='app-pacientes'?S().pac.filter(function(p){return !ids[p.id]&&bate(p)}):[],L=window.RastroPacientes.linha,h='';
  if(fora.length&&L)h='<p class="ax-fora ax-sep">'+(fora.every(function(p){return !p.ativo})?'Encerrados':'Fora do filtro')+'</p>'+fora.map(L).join('').replace(/class="p2-r/g,'class="ax-fora p2-r');
  if(!n&&!h)h='<div class="ax-fora ax-nada"><p>Nenhum paciente com “'+escH(i.value.trim())+'”.</p><button class="btn sm" type="button" data-act="pb-limpa">Limpar busca</button></div>';
  if(h)lst.insertAdjacentHTML('beforeend',h)}
ACT['pb-limpa']=function(){var i=$('#pbusca');i.value='';filtra();i.focus()};

window.RastroAgenda={devolve:devolve,choque:choque,ocupada:ocupada,sobre:sobre,soltou:soltou,antes:antes,gera:gera,renova:renova,feriasEm:feriasEm,faixa:faixa,menuMais:menuMais,vazioH:vazioH,vazios:vazios,fixaH:fixaH,reajH:reajH,editarH:editarH,encTxt:encTxt,encL:encL,filtra:filtra,cpfOk:cpfOk};
R.render();
})();

/* Marcar sessão: escolheu o paciente, vêm o próximo dia e a hora de sempre dele, se ninguém mexeu nesses campos (31/12/2026) */
(function(){var mexeu=false;
var velho=window.Rastro.ACT['sess-new']; window.Rastro.ACT['sess-new']=function(b){velho(b);var R=window.Rastro,m=R.UI.modal;if(!m||m.k!=='ns'||R.UI.route==='app-agenda'&&(R.UI.agMode==='mes'||innerWidth<700))return;m.livre=true;m.d0=m.d;m.h0=m.h;mexeu=false;var x=m.pid&&window.RastroProximo(R.dados().pac.filter(function(y){return y.id===m.pid})[0]);if(x){m.d=x.d;m.h=x.h;R.renderModal()}};
window.RastroProximo=function(p){ var R=window.Rastro, S=R.dados(); if(!p||!p.hora)return null; var x=R.parse(R.TODAY), n=0, ocup=function(k){return S.sess.some(function(s){return s.pid===p.id&&(s.date===k||(s.de&&s.de.date===k))})||!!R.feriado(k)||!!window.RastroAgenda.feriasEm(k)||!!window.RastroAgenda.choque(k,p.hora)};
  do{x=R.addDays(x,1);n++}while(n<36&&(x.getDay()!==p.dow%7||ocup(R.iso(x)))); mexeu=false; return n<36?{d:R.iso(x),h:p.hora}:null };
document.addEventListener('input',function(e){if(e.target.id==='ns-d'||e.target.id==='ns-h')mexeu=true});
document.addEventListener('change',function(e){ if(e.target.id!=='ns-p'||mexeu)return; var R=window.Rastro; if(!(R.UI.modal||{}).livre)return;
  var x=window.RastroProximo(R.dados().pac.filter(function(y){return y.id===Number(e.target.value)})[0]); var m=R.UI.modal;document.getElementById('ns-d').value=x?x.d:m.d0;document.getElementById('ns-h').value=x?x.h:m.h0 })})();
