/* Busca única (18/11/2026): Ctrl+K, o botão Buscar do menu ou a lupa no celular abrem uma caixa que acha
   qualquer paciente ou tela. Setas escolhem, Enter abre, Esc fecha. Só dentro do app (a demonstração).
   Lê a ponte window.Rastro; não guarda nada. Modelo: a busca por comando de Linear e Twenty, reduzida a
   duas coisas (ir para uma tela, abrir um paciente). */
(function(){
  var R=window.Rastro, UI=R.UI, ACT=R.ACT, go=R.go, escH=R.escH;
  var TELAS=[['app-hoje','Início'],['app-agenda','Agenda'],['app-pacientes','Pacientes'],['app-prontuario','Prontuário'],['app-financeiro','Financeiro']];
  /* ações (24/12/2026): o que se faz mais, sem sair da busca */
  var ACOES=[['sess-new','Marcar sessão','+','agendar nova consulta horario'],['pac-new','Novo paciente','+','cadastrar'],['cp-new','Novo compromisso','+','agenda'],['receber','Receber pagamento','R$','cobrar pix financeiro'],['cx-guardar','Guardar cópia','↓','backup seguranca baixar'],['cx-restaurar','Restaurar cópia','↑','backup voltar seguranca'],['an-ano','Fechamento do ano','R$','imposto de renda planilha excel cpf declaracao recebido'],['theme','Trocar claro ou escuro','◐','tema'],['atalhos','Atalhos do teclado','?','ajuda']];
  var el=null, itens=[], ix=0, antes=null;
  function semAcento(t){return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}
  function noApp(){return /^app-/.test(UI.route||'')}
  function lista(q){ q=semAcento(q).trim(); var S=R.dados(), out=[];
    S.pac.slice().sort(function(a,b){return a.ativo===b.ativo?a.nome.localeCompare(b.nome):(a.ativo?-1:1)}).forEach(function(p){
      if(!q||semAcento(p.nome).indexOf(q)>=0)out.push({k:'p',p:p}) });
    var t=TELAS.filter(function(x){return !q||semAcento(x[1]).indexOf(q)>=0}).map(function(x){return {k:'t',r:x[0],n:x[1]}});
    /* sem texto digitado, as telas vêm primeiro e só os pacientes em atendimento aparecem */
    var a=ACOES.filter(function(x){return q&&semAcento(x[1]+' '+x[3]).indexOf(q)>=0}).map(function(x){return {k:'a',a:x}});
    if(q)return out.concat(a,t);
    return ACOES.slice(0,2).map(function(x){return {k:'a',a:x}}).concat(t,out.filter(function(x){return x.p.ativo})) }
  /* cada tela com o ícone do menu; o Prontuário não está no menu, então o dele vem daqui (telas, 24/12/2026) */
  function icone(r){var s=document.querySelector('.rail [data-to="'+r+'"] svg'); return s?s.outerHTML:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/></svg>'}
  function linhaH(x,i){ var sel=i===ix?' aria-selected="true"':'';
    if(x.k==='a')return '<button class="bq-l" role="option" id="bq-'+i+'" tabindex="-1" data-bq="'+i+'"'+sel+'><span class="bq-i" aria-hidden="true">'+x.a[2]+'</span><b>'+escH(x.a[1])+'</b><span>ação</span></button>';
    if(x.k==='t')return '<button class="bq-l" role="option" id="bq-'+i+'" tabindex="-1" data-bq="'+i+'"'+sel+'><span class="bq-i" aria-hidden="true">'+icone(x.r)+'</span><b>'+escH(x.n)+'</b><span>tela</span></button>';
    var foto=window.RastroPacientes&&window.RastroPacientes.fotos?'<span class="pav bq-av">'+window.RastroPacientes.fotos(x.p)+'</span>':'<span class="bq-t"></span>';
    return '<button class="bq-l" role="option" id="bq-'+i+'" tabindex="-1" data-bq="'+i+'"'+sel+'>'+foto+'<b>'+escH(x.p.nome)+'</b><span>'+(x.p.ativo?'paciente':'encerrado')+'</span></button>' }
  function desenha(){ var q=el.querySelector('input').value; itens=lista(q); if(ix>=itens.length)ix=Math.max(0,itens.length-1);
    el.querySelector('.bq-r').innerHTML=itens.length?itens.map(linhaH).join(''):'<p class="bq-vazio">Nada encontrado com “'+escH(q)+'”.</p>';
    var s=el.querySelector('[aria-selected="true"]'), cx=el.querySelector('input'); if(s)cx.setAttribute('aria-activedescendant',s.id); else cx.removeAttribute('aria-activedescendant'); if(s&&s.scrollIntoView)s.scrollIntoView({block:'nearest'}) }
  function abre(){ if(el||!noApp())return; antes=document.activeElement; ix=0;
    el=document.createElement('div'); el.id='busca';
    el.innerHTML='<div class="bq" role="dialog" aria-modal="true" aria-label="Buscar paciente ou tela"><input type="search" placeholder="Paciente, tela ou ação" aria-label="Buscar" role="combobox" aria-expanded="true" aria-controls="bq-r" aria-autocomplete="list" autocomplete="off" spellcheck="false"><div class="bq-r" id="bq-r" role="listbox" aria-label="Resultados"></div><p class="bq-p">Setas escolhem, Enter abre, Esc fecha.</p></div>';
    document.body.appendChild(el); desenha(); el.querySelector('input').focus() }
  function fecha(){ if(!el)return; el.remove(); el=null; if(antes&&antes.focus&&document.contains(antes))antes.focus() }
  function escolhe(i){ var x=itens[i]; if(!x)return; fecha();
    if(x.k==='a'){if(x.a[0]==='receber')go('app-financeiro');else ACT[x.a[0]]({dataset:{}});return}
    if(x.k==='t')go(x.r); else ACT.pac({dataset:{id:String(x.p.id)}}) }
  ACT.busca=function(){abre()};
  document.addEventListener('keydown',function(ev){
    if((ev.ctrlKey||ev.metaKey)&&!ev.shiftKey&&!ev.altKey&&(ev.key==='k'||ev.key==='K')){ if(!noApp())return; ev.preventDefault(); if(el)fecha(); else abre(); return }
    if(!el)return;
    if(ev.key==='Escape'){ev.stopPropagation();fecha()}
    else if(ev.key==='Tab'){ev.preventDefault();el.querySelector('input').focus()} /* a lista se percorre pelas setas; Tab não sai para trás da caixa */
    else if(ev.key==='ArrowDown'){ev.preventDefault();ix=Math.min(itens.length-1,ix+1);desenha()}
    else if(ev.key==='ArrowUp'){ev.preventDefault();ix=Math.max(0,ix-1);desenha()}
    else if(ev.key==='Enter'){ev.preventDefault();escolhe(ix)}
  },true);
  document.addEventListener('input',function(ev){ if(el&&el.contains(ev.target)){ix=0;desenha()} });
  document.addEventListener('click',function(ev){ if(!el)return;
    var b=ev.target.closest&&ev.target.closest('[data-bq]'); if(b){escolhe(Number(b.dataset.bq));return}
    if(ev.target===el)fecha() });
})();
