/* Lê a clínica do Controle Único e devolve no formato do Easy Psico.
   Roda DENTRO da página clinica.html do Controle Único e usa as funções de lá: as sessões, quem pagou e o texto do
   prontuário saem das mesmas contas do app. Só lê, não grava nada. Duas formas de uso:
   - js/ligacao.js abre a clinica.html escondida, põe este arquivo nela e chama EasyPsicoLe() a cada mudança;
   - à mão: pôr este arquivo na página e chamar EasyPsicoLe(true), que baixa "ostinato-meus-dados.json".
   O que vai: pacientes da agenda (ativos e com ficha encerrada) e os que saíram antes do app (sem sessões), cada sessão
   desde o início do paciente até 90 dias à frente, se foi paga, os registros aprovados lá, celular, CPF e e-mail, os horários divulgados e os
   compromissos de 4 semanas atrás a 13 à frente. O que não vai: o texto dos prontuários antigos, que está no Word (essas
   sessões entram marcadas como registradas no Word), o endereço e o contato de emergência. */
window.EasyPsicoLe=function(BAIXAR){
  /* de quem é cada hora de cada dia se pergunta milhares de vezes numa leitura: aqui a resposta fica guardada até o fim dela */
  var dono = pacienteEm, sabe = new Map();
  pacienteEm = function(dia, hora, data){ var k = data.getTime() + hora * 60000 + dia, r = sabe.get(k); if(r === undefined){ r = dono(dia, hora, data) || null; sabe.set(k, r); } return r; };
  try { return ler(BAIXAR); } finally { pacienteEm = dono; }
function ler(BAIXAR){
  var pad = function(n){ return String(n).padStart(2, "0"); };
  var hoje = hoje0(), H = chaveData(hoje), fim = somaDias(hoje, 90), desde = mesDesde();
  /* como o Easy Psico escreve: 000.000.000-00 e (00) 00000-0000; número de outro tamanho vai como está */
  var cpfB = function(v){ var d = String(v).replace(/\D/g, ""); return d.length === 11 ? d.replace(/(...)(...)(...)(..)/, "$1.$2.$3-$4") : String(v).trim(); };
  var telB = function(v){ var d = String(v).replace(/\D/g, ""); if(/^55\d{10,11}$/.test(d)) d = d.slice(2);
    return d.length === 11 || d.length === 10 ? "(" + d.slice(0, 2) + ") " + d.slice(2, -4) + "-" + d.slice(-4) : String(v).trim(); };
  var ST = {realizada:"realizada", cortesia:"realizada", falta:"falta", remarcada:"cancelada", cancelada:"cancelada"};
  var NO_WORD = "Registro no prontuário em Word, de antes do Controle Único.";
  var pac = [], sess = [], comp = [], nP = 1, nS = 1, nC = 1, regs = dados.registros || {};
  var conta = {aprovados:0, word:0, pendentes:0, devendo:0, dividaSemSessao:0};

  dados.pacientes.forEach(function(p){
    var cad = cadastroDe(p.codigo) || {}, nasc = cad.nascimento || "", ida = nasc ? idadeDe(nasc) : null;
    var tipo = ida != null && ida < 12 ? "Criança" : (ida != null && ida < 18 ? "Adolescente" : "Individual");
    /* em triagem também está na agenda (29/12/2026) */
    var ativo = /^(ativo|triagem)/i.test(p.status || "Ativo.") && !encerradoEm(p, H) && !foraDaGrade(p);
    var g = String(p.genero || "").trim().toUpperCase().charAt(0);
    var id = nP++;
    pac.push({id:id, nome:nomeDoPaciente(p), tipo:tipo, valor:valorSessaoEm(p, H) || Number(p.valor) || 0,
      dow:Number(p.dia), hora:pad(p.hora) + ":00", freq:p.freq === "quinzenal" ? 14 : 7, mod:"Online", ativo:ativo,
      resp:tipo !== "Individual" ? (cad.pagadorNome || "") : "", genero:g === "F" || g === "M" ? g : "",
      nasc:nasc, meet:p.meet || "", cod:p.codigo || "", cu:p.id});
    var eu = pac[pac.length - 1];
    if(cad.cpf) eu.cpf = cpfB(cad.cpf);
    if(cad.celular) eu.tel = telB(cad.celular);
    if(cad.email) eu.email = String(cad.email).trim();

    var hist = (p.historico && p.historico.sessoes) || [], de = deISO(p.inicio || H);
    hist.forEach(function(x){ if(x.data && deISO(x.data) < de) de = deISO(x.data); });
    var visto = {};
    sessoesDoPaciente(p, de, fim).forEach(function(st){
      var iso = chaveData(st.data), est = st.estado, cobra = cobraSessao(est);
      /* sem marca e antes do "Contando desde" da agenda: o próprio Controle Único ignora (eram 211 "Dizer se aconteceu") */
      if(est === "sessao" && st.data < desde && jaPassou(st.data, st.hora)) return;
      var pg = cobra ? pagamentoDaSessao(p, st.data, st.hora, est) : "";
      var pago = cobra && (pg === "paga" || (pg === "" && !devidoDe(p) && jaCobrou(st.data, st.hora, est)));
      var r = regs[chaveRegistro(st.data, st.hora, p)], nota = "";
      if(r && (r.estado === "aprovado" || r.estado === "feito")){
        try { nota = textoDoRegistro(r, st, p).texto || ""; conta.aprovados++; } catch(e){}
      }
      if(!nota && (est === "realizada" || est === "falta" || est === "cortesia") && iso < PRONT_DESDE){ nota = NO_WORD; conta.word++; }
      if(!nota && ST[est] && ST[est] !== "cancelada") conta.pendentes++;
      sess.push({id:nS++, pid:id, date:iso, hora:pad(st.hora) + ":00", valor:est === "cortesia" ? 0 : valorSessaoEm(p, iso),
        status:ST[est] || "agendada", cobrar:est === "falta", pago:pago, forma:pago ? "Pix" : "", nota:nota, recibo:false});
      if(est === "cortesia") sess[sess.length - 1].cortesia = true;
      visto[iso] = true;
    });
    /* sessões do prontuário que a agenda não mostra (antes do horário que o app conhece) */
    hist.forEach(function(x){
      if(!x.data || visto[x.data]) return;
      var t = (typeof SITUACAO_DO_PRONT !== "undefined" && SITUACAO_DO_PRONT[x.situacao]) || "realizada";
      var h = horarioEm(p, x.data);
      sess.push({id:nS++, pid:id, date:x.data, hora:pad(h.hora != null ? h.hora : p.hora) + ":00", valor:valorSessaoEm(p, x.data),
        status:ST[t] || "realizada", cobrar:t === "falta", pago:true, forma:"", nota:ST[t] === "cancelada" ? "" : NO_WORD, recibo:false});
      conta.word++;
    });

    /* para a volta (js/volta.js): sobra que não chega a pagar uma sessão, e se o app de lá tem a conta deste paciente */
    var dc = devidoDe(p), vs = eu.valor;
    if(!dc) eu.semConta = 1;
    else if(dc.exato < -0.005){
      var cr = -dc.exato; sess.forEach(function(s){ if(s.pid === id && s.pago && s.status === "agendada") cr -= s.valor; });
      cr = Math.round(cr * 100) / 100; if(cr > 0.005 && (!ativo || cr < vs)) eu.cred = cr;
    }

    /* quem saiu devendo (29/12/2026): a dívida do Controle Único é um total; aqui ela cai nas últimas sessões que cobram,
       porque lá o dinheiro paga sempre da mais antiga para a mais nova */
    var dv = devidoDe(p), falta = dv && dv.saiu ? Number(dv.exato) || 0 : 0;
    if(falta > 0) sess.filter(function(s){ return s.pid === id; }).sort(function(a, b){ return a.date < b.date ? 1 : -1; }).forEach(function(s){
      if(!s.pago || !(s.valor > 0) || s.valor > falta + 0.005 || !(s.status === "realizada" || (s.status === "falta" && s.cobrar))) return;
      s.pago = false; s.forma = ""; falta -= s.valor; conta.devendo += s.valor;
    });
    if(falta > 0.005) conta.dividaSemSessao += falta;
  });

  /* quem saiu antes do app: só o nome e o valor, sem sessões */
  (dados.arquivados || []).forEach(function(a){
    var w = String(a.nome || "").trim().split(/\s+/), nome = w.length > 1 ? w[0] + " " + w[w.length - 1] : w[0] || "";
    pac.push({id:nP++, nome:nome, tipo:"Individual", valor:Number(a.valor) || 0, dow:1, hora:"09:00", freq:7, mod:"Online",
      ativo:false, resp:"", genero:"", nasc:"", meet:"", cod:a.codigo || ""});
  });

  for(var d = somaDias(hoje, -28); d <= fim; d = somaDias(d, 1)){
    var iso = chaveData(d), l = [];
    try { l = compromissosDoDia(iso); } catch(e){}
    l.forEach(function(c){
      var fm = cpFimMin(c);
      comp.push({id:nC++, tit:c.titulo, date:iso, ini:c.ini, fim:c.fim || (pad(Math.floor(fm / 60)) + ":" + pad(fm % 60)),
        rep:"nao", onde:(c.ev && c.ev.local) || "", nota:"", ex:{}});
      if(c.origem === "meu"){ var cc = comp[comp.length - 1]; cc.cu = c.id; cc.cuo = c.orig; if(cpRepete(c.ev)) cc.cur = 1; }
    });
  }

  /* horários da semana (29/12/2026): divulgado, não divulgado e sem atendimento, no formato do Easy Psico
     (padrão de lá: segunda a sábado, 7h às 20h; exp só guarda o que foge do padrão) */
  var hr = {disp:{}, exp:{}}, B = dados.blocos || {}, dePac = {};
  pac.forEach(function(p){ if(p.ativo) dePac[p.dow + "-" + Number(p.hora.slice(0, 2))] = 1; });
  for(var w = 0; w < 7; w++) for(var x = 0; x < 24; x++){
    var k = w + "-" + x, padrao = w > 0 && x >= 7 && x < 20, atende = B[k] === "divulgado" || B[k] === "reservado" || !!dePac[k];
    if(B[k] === "divulgado") hr.disp[k] = 1;
    if(atende !== padrao) hr.exp[k] = atende ? 1 : 0;
  }

  /* valores e chave da mensagem de divulgação de lá (30/12/2026) */
  var cfgL = dados.config || {};
  hr.msg = {av:Number(cfgL.avulsa) || 0, me:Number(cfgL.mensal) || 0, pix:String(cfgL.pixCnpj || "")};

  /* de onde veio e para onde foi cada sessão remarcada, e os encaixes: só para a semana mostrar como lá (30/12/2026).
     código|data|hora -> [foi, veio ou enc, data, hora] */
  hr.tr = {};
  var cedo = chaveData(somaDias(hoje, -60));
  Object.keys(dados.excecoes || {}).forEach(function(k){
    var q = k.split("|"), h = Number(q[1]), ex = dados.excecoes[k]; if(!ex || q[0] < cedo) return;
    var o = function(x){ return x && x.data ? [x.data, pad(x.hora) + ":00"] : ["", ""]; }, dt = deISO(q[0]);
    var fx = ex.tipo === "remarcada" ? pacienteEm(dt.getDay(), h, dt) : null, en = entradaDa(ex), pe = en ? acharPaciente(en.pacienteId) : null;
    if(fx && fx.codigo) hr.tr[fx.codigo + "|" + q[0] + "|" + pad(h) + ":00"] = ["foi"].concat(o(ex.para));
    if(pe && pe.codigo) hr.tr[pe.codigo + "|" + q[0] + "|" + pad(h) + ":00"] = [en.de && en.de.data ? "veio" : "enc"].concat(o(en.de));
  });

  var out = {fonte:"controle-unico", versao:1, em:new Date().toISOString(), pac:pac, sess:sess, comp:comp, hr:hr};
  var json = JSON.stringify(out);
  var resumo = {pacientes:pac.length, ativos:pac.filter(function(p){ return p.ativo; }).length, sessoes:sess.length,
    compromissos:comp.length, divulgados:Object.keys(hr.disp).length, registrosAprovados:conta.aprovados, noWord:conta.word, porRegistrar:conta.pendentes, devendo:conta.devendo, dividaSemSessao:conta.dividaSemSessao, kb:Math.round(json.length / 1024)};
  if(BAIXAR){
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([json], {type:"application/json"}));
    a.download = "ostinato-meus-dados.json";
    document.body.appendChild(a); a.click(); a.remove();
  }
  window.__ostinato = json;
  return {dados:out, resumo:resumo};
}
};
