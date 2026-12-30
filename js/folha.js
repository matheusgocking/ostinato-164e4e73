/* Folha do prontuário (24/12/2026): o texto que entra e sai da folha, o teclado dentro dela, a impressão em A4,
   os documentos emitidos de cada paciente, o Relembrar do modo sessão e a volta à sessão depois de recarregar.
   O desenho da folha e o rascunho continuam em js/app.js (vCaderno, folhaH, cadRasc). Onde cada coisa é guardada:
   - p.docs: documentos emitidos [{id,tipo,data,fin,quem,txt,ref}], com a cópia do texto quando há;
   - p.fixo: o lembrete fixo do paciente, que aparece no Relembrar;
   - s.rasc e s.rascs: um rascunho por situação; s.rascFix (e p.secs.*.rascFix): o rascunho da correção. */
(function(){
  "use strict";
  var R=window.Rastro, UI=R.UI, ACT=R.ACT, CAD=R.CAD, escH=R.escH;
  var id=function(x){return document.getElementById(x)};
  var todos=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var visivel=function(e){return !!(e&&e.offsetParent!==null&&e.getClientRects().length)};

  /* ---------- da folha para o texto ----------
     Lê todos os blocos (parágrafo, item de lista, título, linha quebrada), não só <p>: nada escrito some ao aprovar. */
  var BLOCO=/^(P|DIV|LI|UL|OL|H[1-6]|BLOCKQUOTE|TR|TABLE|TBODY|THEAD|SECTION|ARTICLE|HEADER|FOOTER|DL|DT|DD|PRE|HR)$/;
  function linhas(raiz){
    var out=[], cur='';
    function quebra(){var t=cur.replace(/\s+/g,' ').trim(); cur=''; if(t&&!/^(- ?|\d+\. ?)$/.test(t))out.push(t.charAt(0)==='§'?'\u200B'+t:t)}
    function anda(n){
      if(n.nodeType===3){cur+=n.textContent;return}
      if(n.nodeType!==1||/^(SCRIPT|STYLE|TITLE|META|LINK|TEMPLATE)$/.test(n.tagName))return;
      if(n.tagName==='BR'){quebra();return}
      if(n.dataset&&n.dataset.sx){quebra();var t=n.textContent.replace(/\s+/g,' ').trim().replace(/:$/,'');if(t)out.push('§'+t);return}
      if(n.tagName==='PRE'){quebra();n.textContent.split(/\r?\n/).forEach(function(l){cur=l;quebra()});return}
      var b=BLOCO.test(n.tagName); if(b)quebra();
      if(n.tagName==='LI'){var pai=n.parentNode;cur=pai&&pai.tagName==='OL'?(Array.prototype.filter.call(pai.children,function(x){return x.tagName==='LI'}).indexOf(n)+1)+'. ':'- '}
      if(n.tagName==='TD'||n.tagName==='TH')cur+=' ';
      Array.prototype.forEach.call(n.childNodes,anda);
      if(b)quebra() }
    Array.prototype.forEach.call(raiz.childNodes,anda); quebra(); return out }
  function dataBr(v){return v?R.dmy(v):''}
  function texto(doc){ if(!doc)return ''; var d=doc.cloneNode(true);
    todos('.cd-pick',d).forEach(function(x){var b=x.querySelector('button[aria-pressed="true"]')||x.querySelector('button');x.replaceWith(document.createTextNode(b?b.textContent:''))});
    todos('.cd-dt',d).forEach(function(x){var i=x.querySelector('input');x.replaceWith(document.createTextNode(dataBr(i&&i.getAttribute('value'))))});
    return linhas(d).join('\n') }

  /* ---------- colar ---------- sempre texto simples, em parágrafos; item de lista vira "- item" */
  function doHtml(h){ var d=new DOMParser().parseFromString(h,'text/html');
    /* copiado da própria folha: o campo em vermelho continua campo */
    todos('.lac',d).forEach(function(x){x.textContent='⟦'+(x.dataset.l||x.textContent)+'⟧'});
    todos('.cd-pick',d).forEach(function(x){var b=x.querySelector('button[aria-pressed="true"]');x.replaceWith(d.createTextNode(b?b.textContent:'⟦'+x.dataset.l+'⟧'))});
    todos('.cd-dt',d).forEach(function(x){var i=x.querySelector('input'),v=i&&i.getAttribute('value');x.replaceWith(d.createTextNode(v?dataBr(v):'⟦'+x.dataset.l+'⟧'))});
    /* listas do Word chegam como parágrafos com o marcador dentro de um span */
    todos('[style*="mso-list"]',d).forEach(function(x){if(!/mso-list:\s*Ignore/i.test(x.getAttribute('style')))return;var t=x.textContent.replace(/\s+/g,' ').trim();x.replaceWith(d.createTextNode(/^(\d+|[a-zA-Z]{1,4})[.)]$/.test(t)?t+' ':'- '))});
    return linhas(d.body) }
  function limpa(l){return l.replace(/\u200B/g,'').replace(/^\s*[\u2022\u00B7\u25AA\u25CF\u25E6\uF0B7*]\s+/,'- ').replace(/\s+/g,' ').trim()}
  function escreve(doc,ls){ var ex=function(c,v){return document.execCommand(c,false,v)};
    ex('defaultParagraphSeparator','p');
    ls.forEach(function(l,i){if(i)ex('insertParagraph');if(l)ex('insertText',l)});
    if(ls.join('').indexOf('⟦')>=0){ var w=document.createTreeWalker(doc,NodeFilter.SHOW_TEXT), ns=[], n; while((n=w.nextNode()))if(/⟦[^⟧]+⟧/.test(n.textContent))ns.push(n);
      ns.forEach(function(t){var s=document.createElement('span');s.innerHTML=escH(t.textContent).replace(/⟦([^⟧]+)⟧/g,function(_,l){return '<span class="lac" data-l="'+l+'">'+l+'</span>'});t.replaceWith.apply(t,Array.prototype.slice.call(s.childNodes))});
      doc.dispatchEvent(new Event('input',{bubbles:true})) } }
  function daTransf(dt){ var h=dt.getData('text/html'), t=dt.getData('text/plain'), ls=h?doHtml(h):[]; if(!ls.length)ls=t.split(/\r?\n/); return ls.map(limpa).filter(Boolean) }
  function folhaDe(t){var d=t&&t.closest&&t.closest('#cd-doc,#ss-doc');return d&&d.isContentEditable&&!/^(INPUT|SELECT)$/.test(t.tagName)?d:null}
  document.addEventListener('paste',function(ev){ var d=folhaDe(ev.target.nodeType===1?ev.target:ev.target.parentElement); if(!d||!ev.clipboardData)return; ev.preventDefault();
    var ls=daTransf(ev.clipboardData); if(!ls.length){R.toast(ev.clipboardData.files.length?'A folha guarda só texto. A imagem não foi colada.':'Nada para colar.');return} escreve(d,ls)});
  var DENTRO=null;
  document.addEventListener('dragstart',function(ev){DENTRO=folhaDe(ev.target.nodeType===1?ev.target:ev.target.parentElement)});
  document.addEventListener('dragend',function(){DENTRO=null});
  document.addEventListener('drop',function(ev){ var d=folhaDe(ev.target.nodeType===1?ev.target:ev.target.parentElement); if(!d||DENTRO===d)return; ev.preventDefault();
    var ls=daTransf(ev.dataTransfer), r=document.caretRangeFromPoint&&document.caretRangeFromPoint(ev.clientX,ev.clientY); if(!ls.length)return; d.focus(); if(r){var s=getSelection();s.removeAllRanges();s.addRange(r)} escreve(d,ls)});
  /* a data escolhida vai para o atributo, que o rascunho guarda */
  document.addEventListener('input',function(ev){var t=ev.target;if(!t.closest||!t.closest('.cd-dt'))return;t.setAttribute('value',t.value);var d=t.closest('#cd-doc,#ss-doc');if(d)d.dispatchEvent(new Event('input',{bubbles:true}))});

  /* o combinado depois de uma correção: o mesmo trecho da frase, no texto novo; se a frase saiu, o combinado sai junto */
  function ativNova(velho,novo,ativ){
    var L=(velho||'').split('\n').filter(function(x){return x.indexOf(ativ)>=0})[0], N=(novo||'').split('\n'); if(!L)return ativ;
    var i=L.lastIndexOf(ativ), pre=L.slice(0,i), pos=L.slice(i+ativ.length);
    if(pre.trim()){var m=N.filter(function(x){return x.indexOf(pre)===0})[0]; if(m){var r=m.slice(pre.length); if(pos&&r.slice(-pos.length)===pos)r=r.slice(0,-pos.length); return r.trim().replace(/\.$/,'')}}
    return (novo||'').indexOf(ativ)>=0?ativ:'' }

  /* ---------- teclado ---------- */
  function vazios(doc){return todos('.lac,.cd-pick,.cd-dt',doc).filter(function(x){return x.classList.contains('lac')||(x.classList.contains('cd-pick')?R.pickVazio(x):!x.firstChild.value)})}
  function foca(doc,g){ if(!g.classList.contains('lac')){g.querySelector('button,input').focus();return}
    R.lacArruma.l=g.dataset.l; doc.focus(); g.scrollIntoView({block:'nearest',behavior:'instant'}); var r=document.createRange(), s=getSelection(); r.selectNodeContents(g); s.removeAllRanges(); s.addRange(r) }
  function botaoOk(){return todos('#cd [data-cd="ok"]').filter(visivel)[0]}
  /* Tab: o próximo campo vazio depois do cursor; acabou, segue para Aprovar. Devolve true quando moveu o foco. */
  function tab(doc,ev){ if(!doc||ev.target.tagName==='INPUT')return false;
    var a=getSelection().anchorNode, cur=ev.target.closest('.cd-pick')||(a&&doc.contains(a)?((a.nodeType===1?a:a.parentElement).closest('.lac')||a):doc), v=vazios(doc).filter(function(x){return x!==cur}), g;
    if(ev.shiftKey){g=v.filter(function(x){return cur.compareDocumentPosition(x)&2}).pop();if(!g)return false;foca(doc,g);return true}
    g=v.filter(function(x){return cur.compareDocumentPosition(x)&4})[0]; if(g){foca(doc,g);return true}
    var b=doc.id==='cd-doc'&&botaoOk(); if(b){b.focus();return true} return false }
  /* a tecla / abre as Frases só no começo da linha ou depois de um espaço: "10/12" e "e/ou" continuam texto */
  var BARRA=null;
  function podeBarra(doc){ var s=getSelection(); if(!doc.isContentEditable||!s.rangeCount)return false; var r=s.getRangeAt(0), n=r.startContainer, b=n;
    if(!doc.contains(n))return false; while(b!==doc&&b.parentNode!==doc)b=b.parentNode;
    var x=document.createRange(); x.setStart(b,0); x.setEnd(n,r.startOffset); var t=x.toString(), ok=!t||/\s$/.test(t); if(ok)BARRA=doc; return ok }
  function voltaAoTexto(doc){ var u=R.ultimoCursor(); doc.focus(); if(u&&u.doc===doc){var s=getSelection();s.removeAllRanges();s.addRange(u.r)} }
  function frasesMob(abre){ var c=id('cd'), m=c&&c.querySelector('.mar'); if(!m)return; c.classList.toggle('mar-on',abre); var b=c.querySelector('.cd-mfr'); if(b)b.setAttribute('aria-expanded',String(abre)); var f=m.querySelector('.fr-blk'); if(f&&abre)f.open=true }
  document.addEventListener('keydown',function(ev){ var t=ev.target; if(!t.closest)return;
    /* começou a escrever depois da /: não era uma frase, a barra e a letra voltam para o texto */
    var fb=t.closest('.fr-l button,#ss-fr button');
    if(fb&&BARRA&&BARRA.isConnected&&ev.key.length===1&&ev.key!==' '&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey){ev.preventDefault();var bd=BARRA;BARRA=null;frasesMob(false);if(id('ss-fr'))id('ss-fr').hidden=true;voltaAoTexto(bd);document.execCommand('insertText',false,'/'+ev.key);return}
    if(!t.closest('#cd'))return; var doc=id('cd-doc'), ed=doc&&doc.isContentEditable;
    if(ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey)&&botaoOk()){ev.preventDefault();R.cadOk();return}
    if(ev.key==='Escape'&&id('cd').classList.contains('mar-on')){frasesMob(false);return}
    if(!ed||!doc.contains(t))return;
    if(ev.key==='Escape'){ev.preventDefault();var b=botaoOk();if(b)b.focus();else doc.blur();return}
    if(ev.key==='Tab'&&tab(doc,ev)){ev.preventDefault();return}
    if(ev.key==='/'&&t===doc&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&podeBarra(doc)){ var f=document.querySelector('#cd .fr-blk'), p=document.querySelector('#cd .fr-l button'); if(!p)return; ev.preventDefault(); f.open=true; if(!visivel(p))frasesMob(true); p.focus(); R.toast('Escolha a frase com Tab e Enter. Esc volta ao texto.') } });
  document.addEventListener('click',function(ev){ var t=ev.target; if(!t.closest)return;
    if(t.closest('[data-cd="mfr"]')){frasesMob(!id('cd').classList.contains('mar-on'));return}
    if(document.querySelector('#cd.mar-on')&&(t.closest('[data-fr]')||!t.closest('.mar')))frasesMob(false);
    if(t.closest('[data-cd="imp"]'))R.openModal({k:'doc',doc:'prt',que:'sessao'}) });

  /* nada espera para ser gravado quando a página some */
  function solta(){R.cadSolta();if(window.RastroSessao)window.RastroSessao.solta();if(window.RastroCaderno)window.RastroCaderno.solta();if(window.RastroLousa)window.RastroLousa.solta()}
  addEventListener('pagehide',solta);
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')solta()});

  /* ---------- pendências do caso ---------- */
  ACT['pr-caso']=function(b){var pid=Number(b.dataset.pid)||UI.pid;R.abreCad(pid,b.dataset.k);UI.ptab='prontuario';id('toast').hidden=true;R.go('app-prontuario',true)};
  var encOk=ACT['pac-enc-ok'];
  ACT['pac-enc-ok']=function(b){ var pid=Number(b&&b.dataset.id)||UI.pid, p=R.pac(pid); encOk(b); if(!p||p.ativo||(R.secReg(p,'enc')||{}).t)return;
    var e=id('toast'); if(e.hidden)return; e.insertAdjacentHTML('beforeend',' <button data-act="pr-caso" data-k="enc" data-pid="'+pid+'">Escrever o encerramento</button>'); clearTimeout(R.toast.t); R.toast.t=setTimeout(function(){e.hidden=true},10000) };
  ACT['pp-ini']=function(b){R.popClose();ACT['ss-abre'](b)};

  /* ---------- relembrar, no modo sessão ---------- */
  function relembrar(p,s){ var l=R.cadList(p.id).filter(function(x){return x.nota&&x.id!==s.id&&x.date<=s.date}), u=l[l.length-1], d=(R.secReg(p,'dem')||{}).t;
    return '<div class="ss-lemb"><label for="ss-fixo">Lembrete fixo</label><textarea id="ss-fixo" rows="2" placeholder="Ex.: chamar pelo apelido">'+escH(p.fixo||'')+'</textarea>'
      +'<h3>Último registro'+(u?'<small>'+R.dmy(u.date)+(u.status==='falta'?', falta':'')+'</small>':'')+'</h3>'+(u?R.paras(u.nota):'<p class="ss-vazio">Nenhum registro aprovado ainda.</p>')
      +'<h3>Demanda e objetivos</h3>'+(d?R.paras(d):'<p class="ss-vazio">Ainda por escrever.</p>')+(window.RastroCaso?window.RastroCaso.lembra(p,s):'')+'</div>' }
  document.addEventListener('input',function(ev){ if(ev.target.id!=='ss-fixo')return; var o=JSON.parse(localStorage.getItem(window.RastroSessao.KS)||'null'), s=o&&R.sessById(o.sid), p=s&&R.pac(s.pid); if(!p)return; p.fixo=ev.target.value; if(!R.guarda())R.toast('O lembrete não foi salvo: a memória do navegador está cheia.')});

  /* recarregou no meio da sessão: oferece voltar */
  function ofereceVolta(){ var o; try{o=JSON.parse(localStorage.getItem(window.RastroSessao.KS)||'null')}catch(e){} var s=o&&o.em===R.TODAY&&o.modo===R.modo()&&R.sessById(o.sid);
    if(!s||s.nota||s.status==='cancelada'){try{localStorage.removeItem(window.RastroSessao.KS)}catch(e){}return}
    var e=document.createElement('div'); e.id='ss-volta'; e.setAttribute('role','status');
    e.innerHTML='<span>A sessão com '+escH(R.curto(R.pac(s.pid)))+' ficou aberta.</span><button class="btn pri sm" data-act="ss-abre" data-id="'+s.id+'">Voltar à sessão</button><button class="btn sm" data-act="ss-volta-x">Agora não</button>';
    document.body.appendChild(e) }
  ACT['ss-volta-x']=function(){var e=id('ss-volta');if(e)e.remove();try{localStorage.removeItem(window.RastroSessao.KS)}catch(x){}};

  /* ---------- documentos emitidos ---------- */
  function docsDe(p){return p.docs||(p.docs=[])}
  function registra(pid,tipo,o){ var p=R.pac(pid); if(!p)return null; o=o||{}; var l=docsDe(p), x=l.filter(function(d){return d.data===R.TODAY&&d.tipo===tipo&&(d.txt||'')===(o.txt||'')&&(d.ref||'')===(o.ref||'')})[0];
    if(!x){x={id:l.reduce(function(m,d){return Math.max(m,d.id)},0)+1,tipo:tipo,data:R.TODAY,txt:o.txt||'',ref:o.ref||''};l.push(x)}
    x.fin=o.fin||x.fin||''; x.quem=o.quem||x.quem||''; R.guarda(); return x }
  function emitidos(p){ var l=(p.docs||[]).slice().sort(function(a,b){return a.data<b.data?1:a.data>b.data?-1:b.id-a.id});
    return '<div class="panel fd-emit"><h3>Documentos emitidos</h3>'+(l.length?'<div class="rows">'+l.map(function(d){return '<button class="row" data-act="fd-ed" data-id="'+d.id+'"><span class="t num">'+R.dm(d.data)+'</span><span class="d">'+escH(d.tipo)+'<small>'+escH([d.fin,d.quem&&'Para '+d.quem,d.ent&&'Entregue em '+R.dm(d.ent)].filter(Boolean).join('. ')||'Sem finalidade nem destinatário.')+'</small></span><span class="v c-acc">Abrir</span></button>'}).join('')+'</div>':'<p class="empty">O que você imprimir ou copiar daqui fica anotado nesta lista.</p>')
      +'<button class="link" data-act="fd-novo">Anotar um documento feito fora daqui</button></div>' }
  ACT['fd-ed']=function(b){R.openModal({k:'doc',doc:'emit',id:Number(b.dataset.id)})};
  ACT['fd-novo']=function(){R.openModal({k:'doc',doc:'emit'})};
  ACT['fd-ok']=function(){ var m=UI.modal, p=R.pac(UI.pid), v=function(k){return id('fd-'+k).value.trim()}, e=id('fd-e'); if(!v('tipo')||!v('data')){e.textContent='Escreva o tipo e a data do documento.';e.hidden=false;id(v('tipo')?'fd-data':'fd-tipo').focus();return}
    R.mark(); var l=docsDe(p), x=l.filter(function(d){return d.id===m.id})[0]; if(!x){x={id:l.reduce(function(a,d){return Math.max(a,d.id)},0)+1,txt:'',ref:''};l.push(x)}
    x.tipo=v('tipo');x.data=v('data');x.fin=v('fin');x.quem=v('quem');['ent','rec'].forEach(function(k){if(v(k))x[k]=v(k);else delete x[k]});UI.modal=null;R.changedU('Documento guardado no histórico.')};
  ACT['fd-rm']=function(){var m=UI.modal,p=R.pac(UI.pid);R.mark();p.docs=docsDe(p).filter(function(d){return d.id!==m.id});UI.modal=null;R.changedU('Documento tirado do histórico.')};

  /* ---------- janelas: contrato e termo, imprimir, documento emitido ---------- */
  var NOME={contrato:'Contrato de atendimento',termo:'Termo de consentimento'};
  function campo(k,rot,v,ph,tipo){return '<div class="field"><label for="fd-'+k+'">'+rot+'</label><input id="fd-'+k+'"'+(tipo?' type="'+tipo+'"':' autocomplete="off"')+(ph?' placeholder="'+ph+'"':'')+' value="'+escH(v||'')+'"></div>'}
  function menor(p){return p.tipo==='Criança'||p.tipo==='Adolescente'}
  function quemRecebe(p){return menor(p)&&p.resp?p.resp.split(',')[0]:p.nome}
  function semNome(){var C=R.FC(),D=R.FOLHA_DEF;return !C.nome||C.nome===D.nome||!C.crp||C.crp===D.crp}
  /* a assinatura sai das Configurações; se ainda estão no modelo, pergunta aqui mesmo */
  function assinaH(){ if(!semNome())return ''; var C=R.FC(),D=R.FOLHA_DEF; return '<div class="grid2">'+campo('nome','Seu nome, para a assinatura',C.nome===D.nome?'':C.nome,'Nome completo')+campo('crp','Seu CRP',C.crp===D.crp?'':C.crp,'00/00000')+'</div>' }
  function assinaLe(){ var n=id('fd-nome'); if(!n)return true; var c=id('fd-crp'), C=R.FC(), vn=n.value.trim(), vc=c.value.trim(), e=id('fd-e');
    if(R.modo()==='meus'&&(!vn||!vc)){e.textContent='Escreva seu nome e CRP: eles vão na assinatura.';e.hidden=false;(vn?c:n).focus();return false}
    if(vn)C.nome=vn; if(vc)C.crp=/^crp/i.test(vc)?vc:'CRP '+vc; if(vn||vc)R.guarda(); return true }
  function destino(p,m){return '<div class="grid2">'+campo('fin','Finalidade',m.fin,m.doc==='prt'?'Ex.: pedido do paciente':'Ex.: início do atendimento')+campo('quem','Para quem',m.quem===undefined?quemRecebe(p):m.quem)+'</div>'}
  function pendentes(p){return R.cadList(p.id).filter(function(s){return !R.isFut(s)&&s.status!=='cancelada'&&!s.nota})}
  /* o que a folha aberta tem para imprimir: {t: rótulo, ok: já aprovada} */
  function aberta(p){ var k=CAD.sid; if(CAD.pid!==p.id)return null; if(k==='dem'||k==='enc')return {t:R.SEC_TIT[k],ok:!!(R.secReg(p,k)||{}).t};
    var s=R.cadList(p.id).filter(function(x){return x.id===k})[0]; if(!s)return null; return {s:s,t:s._n?'Sessão '+R.pad(s._n)+', '+R.dm(s.date):'Sessão que não houve, '+R.dm(s.date),ok:s.status==='cancelada'?!!s.comp:!!s.nota&&!R.isFut(s)} }
  function janela(m){ var p=R.pac(UI.pid), h; if(!p)return '';
    if(m.doc==='emit'){ var d=(p.docs||[]).filter(function(x){return x.id===m.id})[0]||{data:R.TODAY};
      return R.hdr(m.id?'Documento emitido':'Anotar documento',escH(p.nome)+'.')+'<section><div class="grid2">'+campo('tipo','Tipo',d.tipo,'Ex.: relatório')+campo('data','Data',d.data,'','date')+campo('fin','Finalidade',d.fin)+campo('quem','Para quem',d.quem)+campo('ent','Entregue em',d.ent,'','date')+campo('rec','Quem recebeu',d.rec)+'</div>'+(d.ref?'<p class="muted">'+escH(d.ref)+'</p>':'')+(d.txt?'<details class="fd-copia"><summary>Ver a cópia do texto</summary><div class="quote">'+escH(d.txt)+'</div></details>':'')
        +'<p class="err" id="fd-e" hidden></p><div class="btnrow"><button class="btn pri" data-act="fd-ok">Salvar</button>'+(m.id?'<button class="btn" data-act="fd-rm">Tirar do histórico</button>':'<button class="btn" data-act="close">Cancelar</button>')+'</div></section>' }
    if(m.doc==='prt'){ var a=aberta(p), pend=pendentes(p), n=R.cadList(p.id).filter(function(s){return s.nota}).length, dem=(R.secReg(p,'dem')||{}).t;
      if(!a||!a.ok)m.que='tudo';
      h=R.hdr('Imprimir ou salvar em PDF',escH(p.nome)+'.')+'<section><div class="fd-que" role="radiogroup" aria-label="O que imprimir">'+(a?'<label class="check"><input type="radio" name="fd-que" value="sessao"'+(m.que==='sessao'?' checked':'')+(a.ok?'':' disabled')+'><span>'+escH(a.t)+(a.ok?'':'<small>Aprove o registro para imprimir.</small>')+'</span></label>':'')
        +'<label class="check"><input type="radio" name="fd-que" value="tudo"'+(m.que==='tudo'?' checked':'')+'><span>Prontuário inteiro<small>Demanda, '+R.plural(n,'sessão aprovada','sessões aprovadas')+' e encerramento.'+(pend.length?' '+R.plural(pend.length,'sessão sem registro aprovado entra','sessões sem registro aprovado entram')+' só com a data.':'')+(dem?'':' A demanda ainda não foi escrita.')+'</small></span></label></div>';
      if(window.RastroCaso)h=h.replace(/<\/div>$/,window.RastroCaso.copiaH(p,m)+'</div>');
      return h+destino(p,m)+assinaH()+'<p class="err" id="fd-e" hidden></p><div class="btnrow"><button class="btn pri" data-act="fd-imp">Imprimir ou salvar em PDF</button><button class="btn" data-act="close">Cancelar</button></div></section>' }
    return R.hdr(NOME[m.doc],escH(p.nome)+'. Gerado do cadastro. É um modelo de exemplo: revise e mude o que precisar.')+'<section><textarea id="doc-txt" rows="12" aria-label="Texto do documento">'+escH(m.txt===undefined?R.docTxt(m.doc,p):m.txt)+'</textarea>'+destino(p,m)+assinaH()+'<p class="err" id="fd-e" hidden></p><div class="btnrow"><button class="btn pri sm" data-act="fd-imp">Imprimir ou salvar em PDF</button><button class="btn sm" data-act="copy-doc">Copiar texto</button></div></section>' }
  /* o que foi escrito na janela sobrevive a um redesenho */
  document.addEventListener('input',function(ev){var m=UI.modal,t=ev.target;if(!m||m.k!=='doc')return;if(t.id==='doc-txt')m.txt=t.value;else if(t.id==='fd-fin'&&m.doc!=='emit')m.fin=t.value;else if(t.id==='fd-quem'&&m.doc!=='emit')m.quem=t.value;else if(t.name==='fd-que')m.que=t.value});
  function lePara(){return {fin:id('fd-fin').value.trim(),quem:id('fd-quem').value.trim()}}
  ACT['copy-doc']=function(){ var m=UI.modal, o=lePara(); o.txt=id('doc-txt').value; if(!o.txt.trim()){R.toast('O documento está vazio.');return} R.copy(o.txt,'Texto copiado e anotado em Documentos emitidos.'); registra(UI.pid,NOME[m.doc],o); R.render() };
  ACT['fd-imp']=function(){ var m=UI.modal, p=R.pac(UI.pid), o=lePara(), a;
    if(m.doc!=='prt'){o.txt=id('doc-txt').value; if(!o.txt.trim()){id('fd-e').textContent='O documento está vazio.';id('fd-e').hidden=false;return}}
    if(!assinaLe())return;
    if(m.doc!=='prt'){monta(NOME[m.doc]+' - '+p.nome,corpoDoc(p,m.doc,o.txt),p,false);registra(p.id,NOME[m.doc],o)}
    else if(m.que==='sessao'&&(a=aberta(p))&&a.ok){monta('Prontuário - '+p.nome+' - '+a.t.replace(/\//g,'-'),corpoUm(p,a),p,true);o.ref=a.t+'.';registra(p.id,'Registro do prontuário',o)}
    else{var cop=m.que==='copia'&&window.RastroCaso, l=R.cadList(p.id).filter(function(s){return s.nota}),u=l[l.length-1];monta((cop?'Cópia do prontuário - ':'Prontuário - ')+p.nome,corpoTudo(p)+(cop?window.RastroCaso.anexosH(p,sec,o.quem):''),p,true);o.ref=R.plural(l.length,'sessão aprovada','sessões aprovadas')+(u?', até '+R.dmy(u.date):'')+'.';registra(p.id,cop?'Cópia do prontuário para o paciente':'Prontuário completo',o)}
    UI.modal=null;R.renderModal();R.render();window.print() };

  /* ---------- impressão ----------
     Uma área própria (#imprime), só com a folha. O <html> ganha a classe imprime-folha, e css/folha.css esconde o resto.
     A página (A4, margens, borda, número e nome do paciente) é a regra @page "folha", escrita aqui porque leva o nome. */
  function cssTxt(t){return '"'+String(t).replace(/[\\"]/g,'\\$&').replace(/[\n\r<>]/g,' ')+'"'}
  function sec(t){var C=R.FC();return '<p class="f-sec'+(C.sub?' u':'')+(C.cor?' c':'')+'">'+escH(t)+(C.sub?':':'')+'</p>'}
  function idsH(p,s){ var C=R.FC(), n=R.nascDe(p), I=[['pront','Prontuário','P'+String(p.id).padStart(3,'0')],['nome','Nome Completo',p.nome],['nasc','Data de Nascimento',n?R.dmy(n):'não informada'],['resp','Responsável',menor(p)?p.resp||'não informado':''],['cpf','CPF',R.cpfDe(p)||'não informado'],['tel','Telefone',R.telDe(p)||'não informado']];
    if(s)I.push(['data','Data',R.dmy(s.date)],['hora','Horário',s.hora||''],['sessao','Sessão',s._n?R.pad(s._n):'']);
    I=I.filter(function(x){return R.idOn(x[0])&&x[2]});
    return C.idsRow?'<div class="f-ids row">'+I.map(function(x){return '<span>'+x[1]+' <b>'+escH(x[2])+'</b></span>'}).join('')+'</div>':'<div class="f-ids'+(C.idsBold?' bold':'')+'">'+I.map(function(x){return '<p><b>'+x[1]+':</b> '+escH(x[2])+'</p>'}).join('')+'</div>' }
  function altoH(){ var C=R.FC(); return (C.lh?'<div class="f-lh"><i>'+escH(C.nome.split(' ').filter(Boolean).slice(0,2).map(function(w){return w[0]}).join('').toUpperCase())+'</i><div><b>'+escH(C.nome)+'</b><span>'+escH(C.prof)+', '+escH(C.crp)+'</span></div></div>':'')+(C.titulo?'<p class="f-tit">PRONTUÁRIO PSICOLÓGICO</p>':'') }
  function pontoH(){var C=R.FC();return '<div class="ln"></div><b>'+escH(C.nome)+'</b><span>'+escH(C.prof)+' | '+escH(C.crp)+'</span>'}
  /* fecho: assinatura sempre (é documento emitido); contato só com o que foi preenchido */
  function pontaH(){ var C=R.FC(), D=R.FOLHA_DEF, ct=[C.cid!==D.cid&&C.cid,C.mail!==D.mail&&C.mail&&'E-mail: '+C.mail].filter(Boolean);
    return '<div class="f-pf"><div class="f-sign">'+pontoH()+'</div>'+(C.rod&&ct.length?'<div class="f-foot"><b>'+escH(C.nome)+'</b> | '+escH(C.prof)+' '+escH(C.crp)+'. '+escH(ct.join('. '))+'</div>':'')+'</div>' }
  function docH(t){return '<div class="f-doc">'+R.paras(t)+'</div>'}
  function corpoUm(p,a){ var k=CAD.sid, r=!a.s&&R.secReg(p,k), h=altoH();
    if(r)return h+idsH(p,{date:r.aprov.slice(0,10)})+sec(R.secNome(k))+docH(r.t)+pontaH();
    h+=idsH(p,a.s); if(a.s.comp)h+=sec(R.secNome('comp'))+docH(a.s.comp); if(a.s.nota&&a.s.status!=='cancelada')h+=sec(R.secNome('evol'))+docH(a.s.nota); return h+pontaH() }
  function corpoTudo(p){ var d=R.secReg(p,'dem')||{}, e=R.secReg(p,'enc')||{}, l=R.cadList(p.id).filter(function(s){return !R.isFut(s)||s.comp}), h=altoH()+idsH(p);
    if(d.t)h+=sec(R.secNome('dem'))+docH(d.t);
    if(window.RastroCaso)h+=window.RastroCaso.objImp(p,d.t?'':sec(R.secNome('dem')));
    if(l.length)h+=sec(R.secNome('evol'))+l.map(function(s){ var fut=R.isFut(s), c=s.status==='cancelada';
      return '<p class="i-sess">'+(s._n?'Sessão '+R.pad(s._n)+', ':'')+R.dmy(s.date)+', às '+escH(s.hora)+(c?'. Não houve':fut?'. Ainda não aconteceu':s.status==='falta'?'. Falta':'')+'.</p>'
        +(s.comp?'<p class="i-comp">'+escH(R.secNome('comp'))+'</p>'+docH(s.comp):'')+(c||fut?'':s.nota?docH(s.nota):'<div class="f-doc"><p>Registro ainda não aprovado nesta data.</p></div>') }).join('');
    if(e.t)h+=sec(R.secNome('enc'))+docH(e.t);
    return h+pontaH() }
  function corpoDoc(p,k,t){ var L=t.split('\n'), i=0, C=R.FC(), D=R.FOLHA_DEF; while(i<L.length&&!L[i].trim())i++; var n=new Date();
    var ass=p.tipo==='Casal'?p.nome.split(' e '):[quemRecebe(p)];
    return '<p class="i-tit">'+escH(L[i])+'</p><div class="f-doc i-doc">'+L.slice(i+1).filter(function(x){return x.trim()}).map(function(x){return '<p>'+escH(x)+'</p>'}).join('')+'</div>'
      +'<div class="f-pf"><p class="i-data">'+(C.cid&&C.cid!==D.cid?escH(C.cid)+', ':'')+n.getDate()+' de '+R.MES[n.getMonth()]+' de '+n.getFullYear()+'.</p><div class="i-ass">'+ass.map(function(x){return '<div class="f-sign"><div class="ln"></div><b>'+escH(x.trim())+'</b><span>'+(menor(p)?'Responsável':'Paciente')+'</span></div>'}).join('')+'<div class="f-sign">'+pontoH()+'</div></div></div>' }
  var TIT=null;
  function limpaImp(){ document.documentElement.classList.remove('imprime-folha'); ['imprime','imprime-css'].forEach(function(x){var e=id(x);if(e)e.remove()}); if(TIT!==null){document.title=TIT;TIT=null} }
  function monta(tit,corpo,p,pront){ limpaImp(); var C=R.FC(), e=document.createElement('div'), st=document.createElement('style'), bd=pront&&C.borda!=='nenhuma';
    e.id='imprime'; e.lang='pt-BR'; e.className='e-'+C.esp+' f-'+C.fonte+(C.just?' just':''); e.style.setProperty('--ft',C.tam+'pt'); e.style.setProperty('--tc',C.tc); e.innerHTML=corpo;
    var fam=C.fonte==='arial'?'Arial,sans-serif':'"Times New Roman",serif', mg='font:9pt '+fam+';color:#444;';
    st.id='imprime-css'; st.textContent='@page folha{size:A4;'+(bd?'margin:13mm 11mm 15mm;border:'+(C.borda==='dupla'?'3px double':'1px solid')+' #333;padding:12mm 14mm 10mm 19mm;':'margin:25mm 25mm 22mm 30mm;')
      +'@bottom-right{'+mg+'content:"Página " counter(page) " de " counter(pages)}'+(pront?'@bottom-left{'+mg+'content:'+cssTxt(p.nome)+'}':'')+'}';
    document.body.appendChild(e); document.head.appendChild(st); document.documentElement.classList.add('imprime-folha'); TIT=document.title; document.title=tit.replace(/[\\/:*?"<>|]/g,'-') }
  /* a área sai no próximo toque ou tecla (no celular, "terminou de imprimir" chega antes da hora) */
  document.addEventListener('pointerdown',limpaImp,true); document.addEventListener('keydown',limpaImp,true);

  /* ---------- celular: teclado aberto ----------
     Com um campo em foco e a tela encolhida, a barra de baixo some e a de aprovar encosta no teclado. */
  var ALT={w:0,h:0};
  function teclado(){ var vv=window.visualViewport, h=vv?vv.height:innerHeight, r=document.documentElement, a=document.activeElement;
    if(ALT.w!==innerWidth)ALT={w:innerWidth,h:0}; ALT.h=Math.max(ALT.h,h);
    var c=a&&a.matches&&a.matches('input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable="true"]'), on=!!(c&&innerWidth<=900&&ALT.h-h>120), antes=r.classList.contains('teclado');
    r.classList.toggle('teclado',on); r.style.setProperty('--tec',on&&vv?Math.max(0,innerHeight-vv.height-vv.offsetTop)+'px':'0px');
    if(on&&!antes)setTimeout(function(){var b=a.getBoundingClientRect();if(a.id!=='cd-doc'&&a.id!=='ss-doc'&&(b.bottom>h-70||b.top<0))a.scrollIntoView({block:'center',behavior:'instant'})},60) }
  if(window.visualViewport){visualViewport.addEventListener('resize',teclado);visualViewport.addEventListener('scroll',teclado)}
  addEventListener('resize',teclado); document.addEventListener('focusin',function(){setTimeout(teclado,50)}); document.addEventListener('focusout',function(){setTimeout(teclado,50)}); teclado();

  window.RastroFolha={texto:texto,ativNova:ativNova,tab:tab,podeBarra:podeBarra,relembrar:relembrar,emitidos:emitidos,registra:registra,janela:janela};
  ofereceVolta(); if(/^app-/.test(UI.route))R.render();
})();
