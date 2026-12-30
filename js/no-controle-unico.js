/* A volta: leva ao Controle Único o que foi mudado no Easy Psico (30/12/2026).
   Roda DENTRO da página clinica.html do Controle Único, posto por js/ligacao.js, e muda os dados do jeito que os botões de
   lá mudam. Recebe uma lista de mudanças e devolve, para cada uma, {ok:1} ou {nao:"motivo"}. Cada mudança diz o que esperava
   encontrar; se lá já está diferente, não mexe. Com ensaio=true faz tudo, anota o resultado e desfaz sem gravar.
   Pagamento lançado daqui tem o id começando por "gep": só esses podem ser desfeitos por aqui. */
window.EasyPsicoEscreve=function(ops, ensaio){
"use strict";
var hoje = hoje0(), H = chaveData(hoje), antes = JSON.stringify(dados), fez = 0;
var MULT = {mensal:4, quinzenal:2}, RAZ = {hora:"o Controle Único só tem hora cheia", fora:"fica fora do horário da agenda de lá", mudou:"mudou lá também"};
function limpa(){ atrasoCache = null; devidoCache = null; vencCache = null; cacheMes = {}; cacheNomes = null; saldoGradeCache = null; }
function horaDe(h){ var m = /^(\d\d):(\d\d)$/.exec(h || ""); if(!m || m[2] !== "00") throw RAZ.hora; h = Number(m[1]);
  if(h < dados.config.horaInicio || h > dados.config.horaFim) throw RAZ.fora; return h; }
function ficha(id){ var p = acharPaciente(id); if(!p) throw "a ficha não existe mais lá"; return p; }
/* a situação de uma sessão nas palavras daqui */
var SIT = {sessao:"agendada", realizada:"realizada", cortesia:"cortesia", falta:"falta", remarcada:"cancelada", cancelada:"cancelada"};
function situacao(p, iso, h){ var st = estadoSessaoDe(p, deISO(iso), h); return st ? {n:SIT[st.estado], o:st.origem, para:st.para} : null; }
/* quem ocupa a hora naquele dia: sessão que vai acontecer ou aconteceu */
function ocupa(iso, h, eu){ var l = sessoesDoDia(deISO(iso)).filter(function(s){ return s.hora === h && (s.estado === "sessao" || s.estado === "realizada" || s.estado === "cortesia") && s.paciente.id !== eu; }); return l.length ? nomeDoPaciente(l[0].paciente) : ""; }
function vaga(iso, h, eu){ var q = ocupa(iso, h, eu); if(q) throw "nesse horário lá está " + q; }
function marca(p, iso, h, para){
  var k = iso + "|" + h, s = situacao(p, iso, h), at = dados.excecoes[k];
  if(!s) throw "a sessão não está na agenda de lá";
  if(s.o === "extra"){
    if(para === "cancelada") tirarEntrada(k);
    else if(para === "cortesia") throw "lá, encaixe não tem cortesia";
    else marcarEntrada(k, para === "agendada" ? "" : para);
    return;
  }
  if(s.para) throw "lá esta sessão foi remarcada";
  if(para === "agendada"){ if(at && at.entra) throw "outra pessoa entrou nessa hora"; delete dados.excecoes[k]; }
  else { if(at && at.entra && para !== "falta" && para !== "cancelada") throw "outra pessoa entrou nessa hora"; marcarSaida(k, para); }
}
function primeiraDe(p, iso){ for(var i = 0; i < 28; i++){ var d = somaDias(deISO(iso), i); if(d.getDay() === p.dia && ehSemanaDo(p, d)) return d; } return null; }
/* outra pessoa com o mesmo horário fixo, nas próximas oito semanas */
function chocaFixo(p, iso){ var d = primeiraDe(p, iso), q = ""; for(var i = 0; d && i < 57 && !q; i += 7){ var x = somaDias(d, i); if(!ehSemanaDo(p, x)) continue;
    dados.pacientes.forEach(function(o){ if(o.id === p.id || q || encerradoEm(o, chaveData(x)) || (o.gradeDesde && chaveData(x) < o.gradeDesde)) return; var h = horarioEm(o, chaveData(x)); if(h.dia === p.dia && h.hora === p.hora && ehSemanaDo(h, x)) q = nomeDoPaciente(o); }); }
  if(q) throw "lá esse horário é de " + q; }
var FAZ = {
  /* situação de uma sessão */
  sit:function(o){ var p = ficha(o.cu), h = horaDe(o.hora), s = situacao(p, o.data, h);
    if(s && s.n === o.para) return; if(!s || s.n !== o.de) throw RAZ.mudou; marca(p, o.data, h, o.para); },
  /* remarcar só uma vez */
  rem:function(o){ var p = ficha(o.cu), h = horaDe(o.hora), h2 = horaDe(o.nhora), k = o.data + "|" + h, k2 = o.ndata + "|" + h2, s = situacao(p, o.data, h);
    if(!s || s.n !== "agendada") throw RAZ.mudou; if(s.para) throw "lá esta sessão já foi remarcada"; vaga(o.ndata, h2, p.id);
    var de = {data:o.data, hora:h}, en;
    if(s.o === "extra"){ en = entradaDa(dados.excecoes[k]); if(en && en.de) de = en.de; tirarEntrada(k); }
    var kd = de.data + "|" + de.hora, ex = dados.excecoes[kd];
    /* voltou ao dia e à hora de onde tinha saído */
    if(s.o === "extra" && kd === k2){ if(ex && ex.tipo === "remarcada" && !ex.entra) delete dados.excecoes[kd]; else throw "outra pessoa entrou nessa hora"; return; }
    var j = situacao(p, o.ndata, h2); if(j && j.n !== "cancelada") throw "lá já há uma sessão deste paciente nessa hora";
    if(s.o === "extra"){ if(ex && ex.para) ex.para = {data:o.ndata, hora:h2}; }
    else marcarSaida(k, "remarcada", {data:o.ndata, hora:h2});
    porEntrada(k2, s.o === "extra" && !(en && en.de) ? {pacienteId:p.id} : {pacienteId:p.id, remarcada:true, de:de}); },
  /* sessão marcada à parte */
  nova:function(o){ var p = ficha(o.cu), h = horaDe(o.hora), s = situacao(p, o.data, h);
    if(s && s.n !== "cancelada"){ if(s.n !== o.para) marca(p, o.data, h, o.para); return; }
    vaga(o.data, h, p.id);
    if(s && s.o === "fixo" && !s.para){ marca(p, o.data, h, o.para); return; }
    if(o.para === "cortesia") throw "lá, encaixe não tem cortesia";
    porEntrada(o.data + "|" + h, {pacienteId:p.id}); if(o.para !== "agendada") marcarEntrada(o.data + "|" + h, o.para); },
  /* dia, hora e frequência fixos, dali em diante */
  hor:function(o){ var p = ficha(o.cu), h = horaDe(o.nhora); if(p.dia !== o.de[0] || p.hora !== Number(o.de[1].slice(0, 2)) || (p.freq === "quinzenal" ? 14 : 7) !== o.de[2]) throw RAZ.mudou;
    var ate = o.ate; sessoesDoPaciente(p, deISO(ate), somaDias(hoje, 1)).forEach(function(s){ if(s.estado === "realizada" || s.estado === "falta" || s.estado === "cortesia") ate = chaveData(somaDias(s.data, 1)); });
    guardarHorario(p, ate); p.dia = o.dow; p.hora = h; p.freq = o.freq === 14 ? "quinzenal" : "semanal"; if(p.freq === "quinzenal") p.semanaRef = chaveData(isoSegunda(deISO(o.ini)));
    chocaFixo(p, ate); },
  /* valor da sessão: um ciclo novo que pega de hoje em diante (a conta de lá dá três dias de folga, por isso o +3) */
  valor:function(o){ var p = ficha(o.cu); if(Math.abs(valorSessaoEm(p, H) - o.de) > 0.005) throw RAZ.mudou;
    if(contaPelaPlanilha(p) && encerradoHoje(p)) throw "a ficha está encerrada lá"; abrirCiclo(p, chaveData(somaDias(hoje, 3)), p.cobranca, Math.round(o.para * (MULT[p.cobranca] || 1) * 100) / 100); },
  /* dados da ficha */
  dado:function(o){ var p = ficha(o.cu), v = String(o.para || "").trim();
    if(o.c === "nome"){ p.nomeTela = v; return; } if(o.c === "meet"){ p.meet = v; return; } if(o.c === "genero"){ if(v !== "M" && v !== "F") throw "lá só há masculino e feminino"; p.genero = v; return; }
    if(!p.codigo) throw "a ficha ainda não tem número de prontuário lá";
    if(!dados.cadastros) dados.cadastros = {}; var r = dados.cadastros[p.codigo] || (dados.cadastros[p.codigo] = {}), c = {nasc:"nascimento", tel:"celular", cpf:"cpf", email:"email"}[o.c];
    if(v) r[c] = v; else delete r[c]; if(!Object.keys(r).length) delete dados.cadastros[p.codigo]; },
  fim:function(o){ var p = ficha(o.cu), r = encerrarTratamento(p, o.data, "inativo", "app"); if(r.erro) throw r.erro; if(r.marcadas) throw "há sessão realizada ou falta depois dessa data"; r.aplicar(); },
  volta:function(o){ var p = ficha(o.cu), u = encerramentosDe(p).slice(-1)[0], e = "";
    /* encerrado ontem ou hoje e retomado em seguida: o encerramento é desfeito, em vez de virar uma volta no mesmo dia */
    if(u && !u.retorno && u.origem === "app" && u.data >= chaveData(somaDias(hoje, -1))) p.encerramentos = p.encerramentos.filter(function(x){ return x !== u; });
    else e = registrarRetorno(p, H);
    if(e) throw e;
    p.status = "Ativo."; chocaFixo(p, H); },
  pac:function(o){ var h = horaDe(o.hora), nm = o.nome.trim(); if(dados.pacientes.some(function(x){ return semAcento(nomeDoPaciente(x)) === semAcento(nm); })) throw "lá já há uma ficha com esse nome";
    var p = {id:novoId("p"), codigo:"", nome:nm.split(/\s+/)[0], nomeCompleto:nm, nomeTela:nm, freq:o.freq === 14 ? "quinzenal" : "semanal", cobranca:"avulsa", valor:o.valor, dia:o.dow, hora:h, meet:o.meet || "",
      status:"Ativo.", inicio:o.inicio, ciclos:[{inicio:o.inicio, cobranca:"avulsa", valor:o.valor}]};
    if(o.genero === "M" || o.genero === "F") p.genero = o.genero; if(p.freq === "quinzenal") p.semanaRef = chaveData(isoSegunda(deISO(o.inicio)));
    dados.pacientes.push(p); chocaFixo(p, o.inicio); return {id:p.id}; },
  /* dinheiro: lá se lança o que entrou, e ele paga da sessão mais antiga para a mais nova */
  pag:function(o){ var p = ficha(o.cu), v = Math.round(o.valor * 100) / 100; limpa(); if(!devidoDe(p)) throw "lá não há o começo da conta deste paciente";
    if(v > 0){ dados.pagamentos.push({id:novoId("gep"), pacienteId:p.id, nomePlanilha:"", data:H, valor:v, meio:o.meio || "pix", obs:"Lançado no Easy Psico.", receita:"Prática Clínica."}); return; }
    var l = dados.pagamentos.filter(function(g){ return g.pacienteId === p.id && String(g.id).indexOf("gep") === 0; }), t = -v;
    if(l.reduce(function(a, g){ return a + g.valor; }, 0) < t - 0.005) throw "este recebimento foi lançado no Controle Único; desfaça lá";
    while(t > 0.005){ var g = l.pop(); if(g.valor <= t + 0.005){ t -= g.valor; dados.pagamentos.splice(dados.pagamentos.indexOf(g), 1); } else { g.valor = Math.round((g.valor - t) * 100) / 100; t = 0; } } },
  /* horários da semana */
  hr:function(o){ o.cel.forEach(function(c){ if(c[1]) dados.blocos[c[0]] = c[1]; else delete dados.blocos[c[0]]; }); },
  /* compromissos */
  cpn:function(o){ if(!Array.isArray(dados.compromissos)) dados.compromissos = []; var e = {id:"cpep" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)}; poeCp(e, o); dados.compromissos.push(e); return {id:e.id}; },
  cps:function(o){ poeCp(cp(o.cu), o); },
  cpe:function(o){ var e = cp(o.cu); if(!cpRepete(e)){ e.titulo = o.tit; e.data = o.date; e.ini = o.ini; e.fim = o.fim; if(o.onde) e.local = o.onde; return; }
    if(o.tit !== e.titulo) throw "o nome de um compromisso que se repete se muda lá"; mc(e)[o.orig] = {st:"movido", data:o.date, ini:o.ini, fim:o.fim}; },
  cpd:function(o){ var e = cp(o.cu); if(cpRepete(e) && o.orig){ mc(e)[o.orig] = {st:"cancelado"}; return; } dados.compromissos = dados.compromissos.filter(function(x){ return x !== e; }); }
};
function cp(id){ var e = (dados.compromissos || []).filter(function(x){ return x.id === id; })[0]; if(!e) throw "o compromisso não existe mais lá"; return e; }
function mc(e){ if(!e.marcas || typeof e.marcas !== "object") e.marcas = {}; return e.marcas; }
function poeCp(e, o){ e.titulo = o.tit; e.data = o.date; e.ini = o.ini; e.fim = o.fim; e.semanal = o.rep === "semana"; e.mensal = o.rep === "mes" ? "dia" : ""; e.local = o.onde || ""; if(o.nota) e.desc = o.nota;
  var m = {}; Object.keys(o.ex || {}).forEach(function(k){ var x = o.ex[k]; m[k] = x === "x" ? {st:"cancelado"} : {st:"movido", data:x.date, ini:x.ini, fim:x.fim}; }); e.marcas = m; }
if(!dados.excecoes) dados.excecoes = {}; if(!dados.blocos || Array.isArray(dados.blocos)) dados.blocos = Object.assign({}, dados.blocos);
var out = ops.map(function(o){ var foto = JSON.stringify(dados);
  try { var r = FAZ[o.t](o) || {}; r.ok = 1; if(JSON.stringify(dados) !== foto) fez++; limpa(); return r; }
  catch(e){ dados = JSON.parse(foto); limpa(); return {nao:typeof e === "string" ? e : "não consegui fazer lá"}; } });
if(ensaio) dados = JSON.parse(antes);
limpa();
/* a página está escondida: em vez de desenhar tudo, só a conferência dos registros aprovados, que lá roda junto do desenho */
if(!ensaio && fez){ conferirAprovados(); salvar(); }
return out;
};
