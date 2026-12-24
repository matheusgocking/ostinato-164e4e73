/* Tela de Pacientes do Rastro (14/11/2026), do desenho de Matheus:
   busca em cima; cabeçalho "≡ Nome … +" como o Explorer ou o Excel (≡ classifica e agrupa, + põe colunas);
   uma pessoa por linha, separadas por um fio; etiqueta = selinho na foto com símbolo
   (✓ em dia, $ pagamento em aberto, ! sem próxima sessão, + novo). O casal fica por último.
   Lê os dados pela ponte window.Rastro, que o app (js/app.js) abre no fim do arquivo. */
(function(){
"use strict";
var R=function(){return window.Rastro};
/* ordem padrão por status (Matheus aprovou os cinco status em 16/11/2026); a chave nova do navegador faz quem já usava começar nela */
var VIS={ord:'status',grp:'',cols:['hor','prox'],mostrar:'ativos',modo:'mapa'}; /* modo: 'mapa' (visão geral, js/mapa.js) ou 'lista' */
try{var sv=JSON.parse(localStorage.getItem('rastro-pac-vis3')||'null');if(sv)for(var k in VIS)if(sv[k]!==undefined)VIS[k]=sv[k]}catch(e){}
function guarda(){try{localStorage.setItem('rastro-pac-vis3',JSON.stringify(VIS))}catch(e){}}

var COR={verde:'#2FA86A',amarelo:'#E0A91B',vermelho:'#DD4B4B',cinza:'#9AA3B4',fim:'#6E7687'};
var SIG={verde:'Em dia',amarelo:'Pagamento em aberto',vermelho:'Sem próxima sessão',cinza:'Novo, ainda sem sessão',fim:'Encerrado'};
var ORD={verde:0,amarelo:1,vermelho:2,cinza:3,fim:4};
var ICO={
 verde:'<path d="M2.5 6.2l2.3 2.3 4.7-5"/>',
 amarelo:'<path d="M8 3.8c-.4-.6-1.1-.9-1.9-.9-1 0-1.8.5-1.8 1.3 0 1.8 3.8 1 3.8 2.8 0 .8-.8 1.3-1.9 1.3-.9 0-1.6-.3-2-.9M6 1.5v9"/>',
 vermelho:'<path d="M6 2.5v4.2M6 9.3v.1"/>',
 cinza:'<path d="M6 2.5v7M2.5 6h7"/>',
 fim:'<path d="M3 6h6"/>'
};
/* Status do atendimento, calculado sozinho (pedido de Matheus, 16/11/2026): fala só de como o atendimento anda;
   dinheiro fica na coluna Em aberto e no selinho. Ordem de prioridade: encerrado, novo, faltando, sem sessão, em atendimento. */
var ST={
 novo:{t:'Novo',d:'Ainda não teve a primeira sessão'},
 atend:{t:'Em atendimento',d:'Já atendido e com a próxima sessão marcada'},
 semsess:{t:'Sem sessão marcada',d:'Já atendido, mas nada marcado daqui para a frente'},
 faltando:{t:'Faltando',d:'Faltou às duas últimas sessões'},
 enc:{t:'Encerrado',d:'Atendimento encerrado'}
};
var ST_ORD={faltando:0,semsess:1,novo:2,atend:3,enc:4};
function status(p){
  if(!p.ativo) return 'enc';
  if(!realizadas(p)) return 'novo';
  var ult=R().sessDe(p.id).filter(function(s){return s.pid===p.id&&(s.status==='realizada'||s.status==='falta')})
    .sort(function(a,b){return a.date+a.hora<b.date+b.hora?1:-1}).slice(0,2);
  if(ult.length===2&&ult.every(function(s){return s.status==='falta'})) return 'faltando';
  if(!R().proxima(p.id)) return 'semsess';
  return 'atend';
}
function stH(p){var k=status(p);return '<span class="pst st-'+k+'" title="'+ST[k].d+'">'+ST[k].t+'</span>'}
function realizadas(p){return R().sessDe(p.id).filter(function(s){return s.pid===p.id&&s.status==='realizada'}).length}
function etiqueta(p){
  if(!p.ativo) return 'fim';
  if(!realizadas(p)&&!R().proxima(p.id)) return 'cinza';
  if(!R().proxima(p.id)) return 'vermelho';
  return R().saldo(p.id)?'amarelo':'verde';
}
function selo(c){return '<span class="selo" style="--c:'+COR[c]+'" title="'+SIG[c]+'" role="img" aria-label="'+SIG[c]+'"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="'+(c==='amarelo'?1.8:2)+'" stroke-linecap="round" stroke-linejoin="round">'+ICO[c]+'</svg></span>'}
function dias(p){var nx=R().proxima(p.id);if(!nx)return null;return Math.round((new Date(nx.date+'T12:00')-new Date(R().TODAY+'T12:00'))/864e5)}
function rel(n){return n===0?'hoje':n===1?'amanhã':'em '+n+' dias'}
function casal(p){return p.tipo==='Casal'}
/* cada pessoa do atendimento, para o avatar (js/personagens.js); cfg = ajuste feito no editor da ficha (p.av) */
function pessoas(p){
  var aj=Array.isArray(p.av)?p.av:[];
  if(!casal(p)){var a=p.tipo==='Criança'?9:p.tipo==='Adolescente'?15:25+window.RastroPersonagens.hash(p.nome)%35;
    return [{n:p.nome,g:p.genero==='M'?'m':'f',a:a,cfg:aj[0]}]}
  var src=(p.resp||p.nome).split(',')[0].split(' e ');
  var sob=p.nome.split(' ').pop();
  return src.slice(0,2).map(function(n,i){n=n.trim();if(n.indexOf(' ')<0)n+=' '+sob;return {n:n,g:/a$/i.test(n.split(' ')[0])?'f':'m',a:30+window.RastroPersonagens.hash(n)%25,cfg:aj[i]}});
}
function fotos(p){var P=pessoas(p);return P.length>1?'<span class="duo">'+P.map(window.RastroPersonagens.av).join('')+'</span>':window.RastroPersonagens.av(P[0])}
function sub(p){
  var c=etiqueta(p), n=dias(p), sd=R().saldo(p.id);
  if(c==='fim') return 'Encerrado';
  if(c==='cinza') return 'Ainda sem sessão';
  var t=(casal(p)?'Casal · ':'');
  if(c==='vermelho') return t+'<span class="c-bad">Sem próxima sessão</span>'+(sd?' · <span class="c-warn">'+R().brl(sd)+' em aberto</span>':'');
  return t+'Próxima sessão '+rel(n)+(sd?' · <span class="c-warn">'+R().brl(sd)+' em aberto</span>':'');
}
var COLS={
 tipo:{t:'Tipo',v:function(p){return casal(p)?'Casal':'Individual'}},
 hor:{t:'Horário',v:function(p){return p.ativo?R().cap(R().DOWL[p.dow%7])+' às '+p.hora+(p.freq===14?' <i>quinzenal</i>':''):'<i>Nenhum</i>'}},
 prox:{t:'Próxima sessão',v:function(p){var nx=R().proxima(p.id);return nx?R().cap(rel(dias(p)))+' <i>'+R().dm(nx.date)+'</i>':'<i>Nenhuma marcada</i>'}},
 saldo:{t:'Em aberto',v:function(p){var s=R().saldo(p.id);return s?R().brl(s):'<i>Em dia</i>'}},
 mod:{t:'Modalidade',v:function(p){return p.mod}}
};
var KEYS={
 status:function(p){var n=dias(p), nx=R().proxima(p.id);return ST_ORD[status(p)]*1000+(n===null?999:n)+(nx?R().minOf(nx.hora)/1440:0)},
 etiqueta:function(p){return (casal(p)?9:ORD[etiqueta(p)])+p.nome},
 nome:function(p){return p.nome},
 prox:function(p){var n=dias(p);return n===null?999:n},
 hor:function(p){return ((p.dow+6)%7)*10000+Number(p.hora.replace(':',''))},
 saldo:function(p){return -R().saldo(p.id)}
};
var I={
 menu:'<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 5h12M3 9h12M3 13h12"/></svg>',
 mais:'<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 3v12M3 9h12"/></svg>',
 vai:'<svg class="pvai" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg>',
 lupa:'<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5"/><path d="M12 12l3.5 3.5"/></svg>'
};
/* a frase embaixo do titulo: quantos em cada situacao, sem numero solto */
function resumo(l){
  var n={};l.forEach(function(p){var k=status(p);n[k]=(n[k]||0)+1});
  var f=[];
  if(n.atend)f.push(n.atend+' em atendimento');
  if(n.semsess)f.push(n.semsess+' sem sessão marcada');
  if(n.faltando)f.push(R().plural(n.faltando,'faltando','faltando'));
  if(n.novo)f.push(R().plural(n.novo,'novo','novos'));
  if(n.enc)f.push(R().plural(n.enc,'encerrado','encerrados'));
  if(!f.length)return 'Nenhum paciente ainda.';
  return f.length>1?f.slice(0,-1).join(', ')+' e '+f[f.length-1]+'.':f[0]+'.';
}
function linha(p){
  var c=etiqueta(p);
  return '<button class="prow" data-act="pac" data-id="'+p.id+'" data-nome="'+R().escH(p.nome.toLowerCase())+'">'
    +'<span class="pav">'+fotos(p)+selo(c)+'</span>'
    +'<span class="ptx"><span class="pnm">'+R().escH(p.nome)+'</span><span class="psub">'+(status(p)==='atend'?COLS.hor.v(p):'<b class="st-'+status(p)+'">'+ST[status(p)].t+'</b>')+'</span></span>'
    +VIS.cols.map(function(k){return '<span class="pcol">'+COLS[k].v(p)+'</span>'}).join('')
    +'<span class="pstc">'+stH(p)+'</span>'+I.vai
    +'</button>';
}
function vista(){
  var S=R().dados();
  var l=S.pac.filter(function(p){return VIS.mostrar==='todos'?true:VIS.mostrar==='ativos'?p.ativo:!p.ativo});
  l.sort(function(a,b){var x=KEYS[VIS.ord](a),y=KEYS[VIS.ord](b);return typeof x==='number'?x-y:String(x).localeCompare(String(y),'pt-BR')});
  var h='<div class="head hg"><h1>Pacientes</h1><span class="sp"></span><button class="btn pri sm" data-act="pac-new">Novo paciente</button><p>'+resumo(l)+'</p></div>';
  h+='<div class="pbusca">'+I.lupa+'<input id="pbusca" type="search" placeholder="Buscar pelo nome…" aria-label="Buscar paciente pelo nome" autocomplete="off"></div>';
  h+='<div class="ptab"><div class="phead">'
    +'<button class="ib" type="button" data-pm="menu" aria-label="Classificar, agrupar e escolher quem aparece" aria-expanded="false">'+I.menu+'</button>'
    +'<button class="pth ptx'+(VIS.ord==='nome'?' on':'')+'" type="button" data-pm="ord" data-v="nome">Nome'+(VIS.ord==='nome'?' ↓':'')+'</button>'
    +VIS.cols.map(function(k){return '<button class="pth pcol'+(VIS.ord===k?' on':'')+'" type="button" data-pm="ord" data-v="'+(KEYS[k]?k:'nome')+'">'+COLS[k].t+(VIS.ord===k?' ↓':'')+'</button>'}).join('')
    +'<button class="pth pstc'+(VIS.ord==='status'?' on':'')+'" type="button" data-pm="ord" data-v="status">Status'+(VIS.ord==='status'?' ↓':'')+'</button>'
    +'<button class="ib" type="button" data-pm="cols" aria-label="Pôr ou tirar colunas" aria-expanded="false">'+I.mais+'</button></div>';
  h+='<div class="plist" id="plist">';
  if(!l.length) h+='<p class="empty">Nenhum paciente aqui.</p>';
  else if(VIS.grp==='etiqueta'){
    ['verde','amarelo','vermelho','cinza','fim'].forEach(function(c){var g=l.filter(function(p){return etiqueta(p)===c});if(!g.length)return;
      h+='<div class="pgrp">'+selo(c)+SIG[c]+' <span>'+g.length+'</span></div>'+g.map(linha).join('')});
  } else if(VIS.grp==='status'){
    ['faltando','semsess','novo','atend','enc'].forEach(function(k){var g=l.filter(function(p){return status(p)===k});if(!g.length)return;
      h+='<div class="pgrp">'+ST[k].t+' <span>'+g.length+'</span></div>'+g.map(linha).join('')});
  } else h+=l.map(linha).join('');
  return h+'</div></div>';
}
/* Pacientes no jeito do Humantrack (11/12/2026, aprovado em foto): trilha e chave dos rostos no alto,
   título com Importar dados e Novo paciente, busca e filtros em lista suspensa (Situação, Tipo, Tags, Dia da semana),
   colunas Status, Saldo de sessões (a etiqueta da agenda do Controle Único, com bolinha e cor), Tags que o consultório
   cria (grupos Transtorno e Outras) e Última sessão, e o menu "…" em cada linha. Quem pede atenção continua no alto, em âmbar. */
var FIL='ativos', F2={tipo:'',tag:'',dia:''};
function temHoje(p){var Q=R();return Q.sessOn(Q.TODAY).filter(Q.viva).some(function(s){return s.pid===p.id})}
var ST3={novo:['Novo','novo'],atend:['Ativo','ok'],semsess:['Sem sessão marcada','at'],faltando:['Faltando','at'],enc:['Encerrado','fim']};
function stPil(p){var k=status(p);return '<span class="p3-st '+ST3[k][1]+'" title="'+ST[k].d+'">'+ST3[k][0]+'</span>'}
/* saldo em sessões: o que deve (sessões feitas e não pagas) ou quantas sessões marcadas já estão pagas pela frente */
function futuras(p){return R().sessDe(p.id).filter(function(s){return s.pid===p.id&&s.date>=R().TODAY&&(s.status==='agendada'||s.status==='confirmada')}).sort(function(a,b){return a.date+a.hora<b.date+b.hora?-1:1})}
function adiant(p){var f=futuras(p),n=0;while(n<f.length&&f[n].pago)n++;return {n:n,venc:f[n]}}
function sessoes(n){return n+(n===1?' sessão':' sessões')}
function saldo3(p){var v=R().saldo(p.id), nd=Math.round(v/(p.valor||1)), a=adiant(p);
  if(v>0)return {c:'deve',t:'deve '+(nd>0&&Math.abs(nd*p.valor-v)<=0.5?sessoes(nd):R().brl(v)),d:'Deve '+R().brl(v)+' de sessões feitas',k:-v};
  if(p.cred>0&&!a.n)return {c:'ok',t:'crédito '+R().brl(p.cred),d:R().brl(p.cred)+' de crédito guardado',k:1};
  if(!p.ativo)return {c:'fim',t:'encerrado',d:'Atendimento encerrado, nada em aberto',k:900};
  if(!a.n)return {c:'sem',t:'sem saldo',d:a.venc?'A próxima sessão ('+R().dm(a.venc.date)+') não está paga':'Nenhuma sessão paga pela frente',k:0};
  return {c:'ok',t:'saldo '+sessoes(a.n),d:sessoes(a.n)+' paga'+(a.n>1?'s':'')+' pela frente'+(a.venc?', vence na sessão de '+R().dm(a.venc.date):''),k:a.n};
}
function saldoH(p){var s=saldo3(p);return '<span class="p3-sd '+s.c+'" title="'+R().escH(s.d)+'">'+s.t+'</span>'}
function ultimaS(p){return R().sessDe(p.id).filter(function(s){return s.pid===p.id&&(s.status==='realizada'||s.status==='falta')}).sort(function(a,b){return a.date<b.date?1:-1})[0]}
function ultimaH(p){var s=ultimaS(p);if(!s)return '<small>Nenhuma</small>';var n=Math.round((new Date(R().TODAY+'T12:00')-new Date(s.date+'T12:00'))/864e5);
  return '<b>'+R().dm(s.date)+'</b><small>'+(s.status==='falta'?'faltou, ':'')+(n===0?'hoje':n===1?'ontem':'há '+n+' dias')+'</small>'}
KEYS.saldo3=function(p){return saldo3(p).k};
/* dados de cadastro na lista, como no SpacePsi (16/12/2026): nascimento com a idade, dia e horário fixo com a modalidade, valor por sessão */
function nascH(p){var n=R().nascDe(p);if(!n)return '<small>Não informado</small>';return '<b>'+R().dmy(n)+'</b><small>'+R().idadeDe(n)+' anos'+(p.tipo==='Casal'?', '+R().escH(p.nome.split(' e ')[0].split(' ')[0]):'')+'</small>'}
function horaH(p){if(!p.ativo||!p.hora)return '<small>Sem horário fixo</small>';return '<b>'+R().cap(R().DOWL[p.dow%7]).replace(/-feira$/,'')+', '+R().escH(p.hora)+'</b><small>'+R().escH(p.mod||'')+'</small>'}
function contH(p){var t=R().telDe(p),c=R().cpfDe(p);if(!t&&!c)return '<small>Não informado</small>';return (t?'<b>'+R().escH(t)+'</b>':'<small>Sem telefone</small>')+'<small>'+(c?'CPF '+R().escH(c):'Sem CPF')+'</small>'}
function valorH(p){return p.valor?'<b>'+R().brl(p.valor)+'</b><small>por sessão</small>':'<small>Não definido</small>'}
KEYS.nasc=function(p){var n=R().nascDe(p);return n?n.slice(5):'99'};
KEYS.hora=function(p){return p.ativo&&p.hora?((p.dow%7||7)*10000+Number(p.hora.replace(':',''))):999999};
KEYS.valor=function(p){return -(p.valor||0)};
KEYS.ult=function(p){var s=ultimaS(p);return s?-Number(s.date.replace(/-/g,'')):0};
/* tags: a lista é do consultório (dados.tags), cada paciente guarda os nomes das suas (p.tags) */
var CORES=['#5B5FC7','#2F8F6B','#C2410C','#B4237A','#0E7490','#8A6D1D'];
function TL(){var S=R().dados();if(!S.tags)S.tags=R().TAGS_EX.map(function(t){return {n:t[0],c:t[1],g:t[2]}});return S.tags}
function tagItem(n){return TL().filter(function(x){return x.n===n})[0]}
function tagsDe(p){var l=(p.tags||[]).filter(tagItem);return l.sort(function(a,b){return (tagItem(a).g==='tr'?0:1)-(tagItem(b).g==='tr'?0:1)})}
function chip(n){var t=tagItem(n);return '<em class="tg'+(t&&t.g==='tr'?' tr':'')+'" style="--t:'+CORES[t?t.c:0]+'">'+R().escH(n)+'</em>'}
function tagsH(p){var l=tagsDe(p);
  return '<span class="tg-c" role="button" tabindex="0" data-tg="'+p.id+'" aria-label="Tags de '+R().escH(p.nome)+(l.length?': '+R().escH(l.join(', ')):', nenhuma')+'. Pôr ou tirar">'+l.slice(0,1).map(chip).join('')
    +(l.length>1?'<em class="tg mais" title="'+R().escH(l.slice(1).join(', '))+'">+'+(l.length-1)+'</em>':'')+'<i class="tg-add" aria-hidden="true">+</i></span>'}
var DOTS='<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3.5" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="12.5" cy="8" r="1.4"/></svg>';
function linha3(p){var k=status(p), al=k==='semsess'||k==='faltando';
  return '<div class="p2-r p3-r'+(al?' al':'')+'" data-act="pac" data-id="'+p.id+'" data-nome="'+R().escH(p.nome.toLowerCase())+'">'
    +'<button class="p3-q" type="button" data-act="pac" data-id="'+p.id+'"><span class="pav">'+fotos(p)+'</span><span class="p2-n"><b>'+R().escH(p.nome)+'</b><small>'+(k==='faltando'?'Faltou às duas últimas sessões':R().escH(p.tipo||'Individual'))+'</small></span></button>'
    +'<span class="p3-c">'+stPil(p)+'</span><span class="p3-c">'+saldoH(p)+'</span><span class="p3-c p3-ca p3-ct">'+contH(p)+'</span><span class="p3-c p3-ca p3-ns">'+nascH(p)+'</span><span class="p3-c p3-ca p3-hr">'+horaH(p)+'</span><span class="p3-c p3-ca p3-vl">'+valorH(p)+'</span><span class="p3-c p3-tg">'+tagsH(p)+'</span><span class="p3-c p3-ul">'+ultimaH(p)+'</span>'
    +'<span class="p3-ac">'+acoes(p)+'<button class="p3-dots" type="button" data-p3="menu" data-id="'+p.id+'" aria-label="Mais ações para '+R().escH(p.nome)+'" aria-haspopup="menu">'+DOTS+'</button></span>'+(window.RastroAgenda?window.RastroAgenda.encL(p):'')+'</div>' }
/* botões de ação à mostra em cada linha, como no SpacePsi (16/12/2026): prontuário, editar a ficha, encerrar (abre a ficha pedindo a confirmação) e o "…" */
var IC_PR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></svg>',
    IC_ED='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 5.5l3 3L8 19H5v-3z"/><path d="M13.5 7.5l3 3"/></svg>',
    IC_EN='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 3v8"/><path d="M7 6.5a7 7 0 1 0 10 0"/></svg>';
function acoes(p){var n=R().escH(p.nome);
  return '<button class="p3-ab pr" type="button" data-act="pac" data-tab="prontuario" data-id="'+p.id+'" aria-label="Prontuário de '+n+'" title="Prontuário">'+IC_PR+'</button>'
    +'<button class="p3-ab ed" type="button" data-act="pac-edit" data-id="'+p.id+'" aria-label="Editar a ficha de '+n+'" title="Editar a ficha">'+IC_ED+'</button>'
    +(p.ativo?'<button class="p3-ab en" type="button" data-act="pac-enc-l" data-id="'+p.id+'" aria-label="Encerrar o atendimento de '+n+'" title="Encerrar atendimento (pede confirmação)">'+IC_EN+'</button>':'<span class="p3-ab vz" aria-hidden="true"></span>')}
var SETA='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>';
var IMP='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 15V4M7 9l5-5 5 5M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"/></svg>';
var ADD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 20c0-3.5 3-5.5 7-5.5M18 14v6M15 17h6"/></svg>';
var SITS={ativos:'Ativos',hoje:'Com sessão hoje',semsess:'Sem sessão marcada',enc:'Encerrados'};
function grupos(){var S=R().dados(),at=S.pac.filter(function(p){return p.ativo});return {ativos:at,hoje:at.filter(temHoje),semsess:at.filter(function(p){return !R().proxima(p.id)}),enc:S.pac.filter(function(p){return !p.ativo})}}
function dd(k,nome,val){return '<div class="p3-dd"><button type="button" data-p3="dd" data-k="'+k+'" aria-haspopup="menu" aria-expanded="false"'+(val?' class="on"':'')+'>'+nome+(val?': <b>'+R().escH(val)+'</b>':'')+SETA+'</button></div>'}
function vista2(){
  var G=grupos(); if(!G[FIL])FIL='ativos';
  var l=G[FIL].filter(function(p){return (!F2.tipo||(p.tipo||'Individual')===F2.tipo)&&(!F2.tag||(p.tags||[]).indexOf(F2.tag)>=0)&&(F2.dia===''||String(p.dow%7)===F2.dia)});
  var ord=KEYS[VIS.ord]?VIS.ord:'status';
  l.sort(function(a,b){var x=KEYS[ord](a),y=KEYS[ord](b);return typeof x==='number'?x-y:String(x).localeCompare(String(y),'pt-BR')});
  var th=function(k,t){return '<button class="pth'+(ord===k?' on':'')+'" type="button" data-pm="ord" data-v="'+k+'">'+t+(ord===k?' ↓':'')+'</button>'};
  var oculto=false; try{oculto=localStorage.getItem('ostinato-sem-rostos')==='1'}catch(e){}
  var h='<div class="p3-bar"><nav class="p3-trilha" aria-label="Onde você está"><button type="button" data-act="nav" data-to="app-hoje">Início</button><i aria-hidden="true">›</i><b>Pacientes</b></nav><span class="sp"></span>'
    +'<button class="p3-rostos" type="button" data-avx="rostos" role="switch" aria-checked="'+(!oculto)+'"><s aria-hidden="true"></s>Rostos dos pacientes</button></div>'
    +'<div class="p3-tit"><h1>Pacientes</h1><button class="btn" type="button" data-act="meus-abre" title="Trazer os pacientes do Controle Único">'+IMP+'Importar dados</button><button class="btn pri" type="button" data-act="pac-new">'+ADD+'Novo paciente</button></div>'
    +'<div class="p3-fil"><div class="pbusca">'+I.lupa+'<input id="pbusca" type="search" placeholder="Buscar paciente" aria-label="Buscar paciente pelo nome" autocomplete="off"></div>'
    +dd('sit','Situação',SITS[FIL])+dd('tipo','Tipo',F2.tipo)+dd('tag','Tags',F2.tag)+dd('dia','Dia da semana',F2.dia===''?'':R().cap(R().DOWL[Number(F2.dia)]))+'</div>';
  h+='<div class="p2-pn"><div class="p2-h p3-h">'+th('nome','Paciente')+th('status','Status')+th('saldo3','Saldo de sessões')+'<span class="pth p3-ct">Contato</span>'+th('nasc','Nascimento').replace('class="pth','class="pth p3-ns')+th('hora','Horário').replace('class="pth','class="pth p3-hr')+th('valor','Valor').replace('class="pth','class="pth p3-vl')+'<span class="pth p3-tg">Tags</span>'+th('ult','Última sessão').replace('class="pth','class="pth p3-ul')+'<span class="pth p3-ach">Ações</span></div><div id="plist">'
    +(l.length?l.map(linha3).join(''):'<p class="empty">Nenhum paciente aqui.</p>')+'</div></div>';
  return h }
/* menus suspensos: filtros, "…" da linha e a caixinha de tags */
var m3=null;
function fecha3(){if(m3){if(m3.b)m3.b.setAttribute('aria-expanded','false');m3.el.remove();m3=null}}
function poe3(b,html,cls,dentro){fecha3();var el=document.createElement('div');el.className=cls;el.innerHTML=html;
  (dentro||b.parentNode).appendChild(el);m3={el:el,b:b};b.setAttribute&&b.setAttribute('aria-expanded','true');return el}
function opc(k,v,t,n){var on=k==='sit'?FIL===v:F2[k]===v;return '<button type="button" role="menuitemradio" data-p3="f" data-k="'+k+'" data-v="'+R().escH(v)+'" aria-checked="'+on+'">'+t+(n!==undefined?'<small>'+n+'</small>':'')+'</button>'}
function menuF(k){var S=R().dados(),G=grupos();
  if(k==='sit')return Object.keys(SITS).map(function(x){return opc('sit',x,SITS[x],G[x].length)}).join('');
  if(k==='tipo'){var t=[];S.pac.forEach(function(p){var x=p.tipo||'Individual';if(t.indexOf(x)<0)t.push(x)});return opc('tipo','','Todos')+t.map(function(x){return opc('tipo',x,x)}).join('')}
  if(k==='tag'){var L=TL(),g=function(tr){return L.filter(function(x){return (x.g==='tr')===tr}).map(function(x){return opc('tag',x.n,chip(x.n),S.pac.filter(function(p){return (p.tags||[]).indexOf(x.n)>=0}).length)}).join('')};
    return opc('tag','','Todas')+'<h4>Transtorno</h4>'+g(true)+'<h4>Outras</h4>'+g(false)}
  if(k==='dia'){var d=[];S.pac.forEach(function(p){if(p.ativo&&d.indexOf(p.dow%7)<0)d.push(p.dow%7)});d.sort();return opc('dia','','Todos')+d.map(function(x){return opc('dia',String(x),R().cap(R().DOWL[x]))}).join('')}
}
function menuL(id){var p=R().pac(id);return '<button type="button" role="menuitem" data-act="pac" data-id="'+id+'">Abrir ficha</button>'
  +'<button type="button" role="menuitem" data-act="pac-edit" data-id="'+id+'">Editar cadastro</button>'
  +(p.ativo?'<button type="button" role="menuitem" data-act="sess-new" data-pid="'+id+'">Marcar sessão</button>':'')
  +'<button type="button" role="menuitem" data-act="pac" data-tab="prontuario" data-id="'+id+'">Prontuário</button>'
  +(p.ativo?'<button type="button" role="menuitem" data-act="pac-adiant" data-id="'+id+'">Receber sessão adiantada</button><hr><button type="button" role="menuitem" class="c-bad" data-act="pac-enc-l" data-id="'+id+'">Encerrar atendimento</button>':'')}
function menuT(id){var p=R().pac(id),meu=p.tags||[],L=TL(),lin=function(x){return '<label><input type="checkbox" data-p3="tc" data-id="'+id+'" value="'+R().escH(x.n)+'"'+(meu.indexOf(x.n)>=0?' checked':'')+'>'+chip(x.n)+'</label>'};
  return '<h4>Transtorno</h4>'+L.filter(function(x){return x.g==='tr'}).map(lin).join('')+'<h4>Outras</h4>'+L.filter(function(x){return x.g!=='tr'}).map(lin).join('')
   +'<hr><div class="tg-nova"><input id="tg-nome" placeholder="Criar tag" maxlength="24" aria-label="Nome da tag nova"><div class="tg-tipo" role="group" aria-label="Grupo da tag"><button type="button" data-p3="tg-g" data-g="tr" aria-pressed="false">Transtorno</button><button type="button" data-p3="tg-g" data-g="" aria-pressed="true">Outra</button></div>'
   +'<div class="tg-cores" role="group" aria-label="Cor da tag">'+CORES.map(function(c,i){return '<button type="button" data-p3="tg-c" data-c="'+i+'" style="--t:'+c+'" aria-label="Cor '+(i+1)+'" aria-pressed="'+(i===0)+'"></button>'}).join('')+'</div><button type="button" class="btn sm pri" data-p3="tg-novo" data-id="'+id+'">Criar</button></div>'}
function abreT(id){var c=document.querySelector('[data-tg="'+id+'"]');if(!c)return;var row=c.closest('.p2-r');
  var el=poe3(c,menuT(id),'tg-pop',row),a=c.getBoundingClientRect(),b=row.getBoundingClientRect();
  el.style.left=(a.left-b.left-8)+'px';el.style.top=(a.bottom-b.top+6)+'px';el.setAttribute('role','dialog');el.setAttribute('aria-label','Tags');m3.tg=id}
function refazT(id){var c=document.querySelector('[data-tg="'+id+'"]');if(c)c.outerHTML=tagsH(R().pac(id))}
document.addEventListener('click',function(ev){
  var t=ev.target.closest&&ev.target.closest('[data-p3],[data-tg]');
  var da=ev.target.closest&&ev.target.closest('[data-act]');
  if(m3&&m3.el.contains(ev.target)&&!(t&&t.dataset.p3==='f')&&!(da&&m3.el.contains(da))){ev.stopPropagation();
    if(t&&t.dataset.p3==='tg-g'){m3.g=t.dataset.g;m3.el.querySelectorAll('[data-p3="tg-g"]').forEach(function(o){o.setAttribute('aria-pressed',o===t)})}
    if(t&&t.dataset.p3==='tg-c'){m3.c=Number(t.dataset.c);m3.el.querySelectorAll('[data-p3="tg-c"]').forEach(function(o){o.setAttribute('aria-pressed',o===t)})}
    if(t&&t.dataset.p3==='tg-novo'){var n=(document.getElementById('tg-nome').value||'').trim(),id=Number(t.dataset.id),p=R().pac(id);if(!n)return;
      if(!tagItem(n))TL().push({n:n,c:m3.c||0,g:m3.g||''});p.tags=(p.tags||[]).filter(function(x){return x!==n}).concat([n]);R().guarda();refazT(id);abreT(id)}
    return}
  if(!t){fecha3();return}
  if(t.dataset.tg){ev.stopPropagation();ev.preventDefault();var id=Number(t.dataset.tg);if(m3&&m3.tg===id){fecha3();return}abreT(id);return}
  var k=t.dataset.p3;
  if(k==='dd'){ev.stopPropagation();if(m3&&m3.b===t){fecha3();return}poe3(t,menuF(t.dataset.k),'p3-menu').setAttribute('role','menu');return}
  if(k==='menu'){ev.stopPropagation();if(m3&&m3.b===t){fecha3();return}poe3(t,menuL(Number(t.dataset.id)),'p3-menu p3-lm').setAttribute('role','menu');return}
  if(k==='f'){ev.stopPropagation();if(t.dataset.k==='sit')FIL=t.dataset.v;else F2[t.dataset.k]=t.dataset.v;fecha3();R().render();return}
},true);
document.addEventListener('change',function(ev){var x=ev.target;if(!x.dataset||x.dataset.p3!=='tc')return;var id=Number(x.dataset.id),p=R().pac(id);
  p.tags=(p.tags||[]).filter(function(n){return n!==x.value});if(x.checked)p.tags.push(x.value);R().guarda();refazT(id)});
document.addEventListener('keydown',function(ev){if(ev.key==='Escape')fecha3();
  var c=ev.target.closest&&ev.target.closest('[data-tg]');if(c&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();abreT(Number(c.dataset.tg))}});
window.addEventListener('hashchange',fecha3);
/* menus do cabeçalho */
var pop=null,pb=null;
function fecha(){if(pop){pop.remove();pop=null}if(pb){pb.setAttribute('aria-expanded','false');pb=null}}
function o(g,v,t){return '<button class="o" type="button" data-pg="'+g+'" data-v="'+v+'" aria-checked="'+(VIS[g]===v)+'">'+t+'</button>'}
function menuM(){return '<h3>Classificar por</h3>'+o('ord','status','Status')+o('ord','etiqueta','Etiqueta')+o('ord','nome','Nome')+o('ord','prox','Próxima sessão')+o('ord','saldo','Valor em aberto')
  +'<hr><h3>Agrupar por</h3>'+o('grp','','Nada')+o('grp','status','Status')+o('grp','etiqueta','Etiqueta')
  +'<hr><h3>Mostrar</h3>'+o('mostrar','ativos','Em atendimento')+o('mostrar','encerrados','Encerrados')+o('mostrar','todos','Todos')}
function menuC(){return '<h3>Colunas</h3>'+Object.keys(COLS).map(function(k){return '<label class="sw">'+COLS[k].t+'<input type="checkbox" data-pc="'+k+'"'+(VIS.cols.indexOf(k)>=0?' checked':'')+'></label>'}).join('')}
function abre(qual){
  var b=document.querySelector('[data-pm="'+qual+'"]');if(!b)return;
  fecha();pb=b;b.setAttribute('aria-expanded','true');
  pop=document.createElement('div');pop.className='ppop';pop.innerHTML=qual==='menu'?menuM():menuC();document.body.appendChild(pop);
  var r=b.getBoundingClientRect(), left=qual==='cols'?r.right+scrollX-pop.offsetWidth:r.left+scrollX;
  pop.style.top=(r.bottom+scrollY+8)+'px';pop.style.left=Math.max(8,Math.min(left,innerWidth-pop.offsetWidth-8))+'px';
  pop.addEventListener('click',function(ev){ev.stopPropagation();var x=ev.target.closest('[data-pg]');if(x){VIS[x.dataset.pg]=x.dataset.v;guarda();R().render();abre('menu')}});
  pop.addEventListener('change',function(ev){var x=ev.target.closest('[data-pc]');if(!x)return;var k=x.dataset.pc;
    VIS.cols=x.checked?Object.keys(COLS).filter(function(y){return y===k||VIS.cols.indexOf(y)>=0}):VIS.cols.filter(function(y){return y!==k});guarda();R().render();abre('cols')});
}
document.addEventListener('click',function(ev){
  var b=ev.target.closest('[data-pm]');
  if(!b){if(pop&&!ev.target.closest('.ppop'))fecha();return}
  ev.stopPropagation();
  if(b.dataset.pm==='ord'){VIS.ord=b.dataset.v;guarda();fecha();R().render();return}
  if(pb===b){fecha();return}
  abre(b.dataset.pm);
},true);
document.addEventListener('keydown',function(ev){if(ev.key==='Escape')fecha()});
window.addEventListener('hashchange',fecha);
window.RastroPacientes={vista:vista2,saldo:saldo3,stPil:stPil,stTxt:function(p){return ST3[status(p)][0]},tagsDe:tagsDe,chip:chip,lista1:vista,fotos:fotos,pessoas:pessoas,status:status,linha:linha3,modo:function(v){VIS.modo=v;guarda()}};
})();
