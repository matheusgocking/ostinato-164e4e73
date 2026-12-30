/* O que fica em volta da folha do prontuário (24/12/2026). A folha, os modelos, o aprovar e o corrigir continuam em
   js/app.js e js/folha.js. Aqui:
   - para usar no registro: as notas da sessão, o ditado, o plano de ação, os objetivos e a transcrição (se houver), ao
     lado do rascunho; um toque leva o trecho para o campo em vermelho. Nada entra sozinho e nada é inventado;
   - fio do caso: objetivos com situação e, em cada sessão, em quais se trabalhou;
   - achar no prontuário: palavra, falta, objetivo ou mês, com o trecho à vista;
   - preparar a sessão que ainda não aconteceu;
   - conferir antes de aprovar: avisa uma vez, nunca impede;
   - cópia para o paciente.
   Onde cada coisa é guardada: p.obj, os objetivos [{id,t,st,em,ate,de,hist}] (st: and em andamento, alc alcançado, rev
   revisto; hist guarda o texto e a situação de antes); s.objs, os números dos objetivos trabalhados na sessão.
   Bases: Res. CFP 001/2009 com a 05/2010 (art. 2º e 5º) e Manual Orientativo do CFP de 2025, item 3.3. */
(function(){
  "use strict";
  var R=window.Rastro, UI=R.UI, ACT=R.ACT, CAD=R.CAD, escH=R.escH, dm=R.dm, dmy=R.dmy, plural=R.plural;
  var id=function(x){return document.getElementById(x)};
  var todos=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  /* sem acento e em minúscula, com o mesmo número de letras (para achar o lugar no texto original) */
  function sa(t){return String(t||'').replace(/[\u00C0-\u017F]/g,function(c){return c.normalize('NFD').charAt(0)}).toLowerCase()}
  function junta(l){return l.length>1?l.slice(0,-1).join(', ')+' e '+l[l.length-1]:l[0]||''}
  function capP(t){return t.charAt(0).toUpperCase()+t.slice(1)}
  function semPonto(t){return t.replace(/[\s.;,]+$/,'')}

  /* ---------- objetivos ---------- */
  var ST={and:'Em andamento',alc:'Alcançado',rev:'Revisto'};
  function objs(p){return (Array.isArray(p.obj)?p.obj:[]).filter(function(o){return o&&o.id&&typeof o.t==='string'})}
  function emAnd(p){return objs(p).filter(function(o){return o.st!=='alc'&&o.st!=='rev'})}
  function tem(s,o){return Array.isArray(s.objs)&&s.objs.indexOf(o.id)>=0}
  function trabalhado(p,o){return R.cadList(p.id).filter(function(s){return s.status==='realizada'&&tem(s,o)})}
  function frase(p,o){var l=trabalhado(p,o); return l.length?'Trabalhado em '+plural(l.length,'sessão','sessões')+(l.length>1?', de '+dm(l[0].date)+' a '+dm(l[l.length-1].date):', em '+dm(l[0].date))+'.':'Ainda não marcado em nenhuma sessão.'}
  function sitO(o){var q=o.ate||o.em; q=q?' em '+dmy(q):''; return o.st==='alc'?'Alcançado'+q:o.st==='rev'?'Revisto'+q:'Em andamento'+(o.em?' desde '+dmy(o.em):'')}
  function estado(p){var a=emAnd(p).length, t=objs(p).length; return !t?'Nenhum objetivo na lista.':a?plural(a,'objetivo','objetivos')+' em andamento.':'Nenhum objetivo em andamento.'}

  /* ---------- o que foi combinado e o que aconteceu com isso ----------
     Lê o próprio registro seguinte: "realizou" ou "não realizou a atividade", do modelo de sessão. Sem essa frase, não diz nada. */
  function combinados(l){ var o=[]; l.forEach(function(s,i){ if(s.status!=='realizada'||!s.nota)return; var a=R.ativOf(s); if(!a)return; var r='';
      for(var k=i+1;k<l.length;k++)if(l[k].status==='realizada'&&l[k].nota){var t=l[k].nota; if(/não realizou a atividade/i.test(t))r='nao'; else if(/realizou em parte a atividade/i.test(t))r='parte'; else if(/atividade acordada anteriormente[^\n]*não foi revisada/i.test(t))r='nv'; else if(/realizou a atividade|atividade acordada anteriormente[^.]*foi revisada/i.test(t))r='sim'; break}
      o.push({s:s,t:semPonto(a),r:r}) }); return o }
  var FEZ={sim:'Realizou.',nao:'Não realizou.',parte:'Realizou em parte.',nv:'Não foi revista.'};

  /* ---------- as fontes do registro ---------- */
  function limpaMd(t){return t.replace(/^\s*(?:>\s*)?(?:\[!\w+\]\s*)?(?:(?:[-*+]|\d+[.)])\s+)?(?:\[[ xX]\]\s*)?/,'').replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g,'$2').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/(\*\*|~~|==|`)/g,'').replace(/(^|\s)[*_]([^*_]+)[*_](?=[\s.,;:!?)]|$)/g,'$1$2').replace(/\s+/g,' ').trim()}
  function pedacos(t){return t.length<=140?[t]:t.replace(/([.!?])\s+(?=[A-ZÀ-Ý0-9"“])/g,'$1\n').split('\n')}
  function linhasT(t){return String(t||'').split(/\r?\n/).reduce(function(a,x){return a.concat(pedacos(x.trim()))},[]).filter(Boolean)}
  /* nome que a pessoa dá à linha da nota -> campo do modelo */
  var APEL=[[/^(combinado|tarefa|atividade|atividade para (a )?casa|plano|para casa)$/,/^atividade/],[/^(relato|trouxe|queixa|semana|o que trouxe)$/,/^(o que trouxe|demandas? e relatos)/],[/^objetivos?$/,/^objetivos?/],[/^(tema|assunto|trabalhado)$/,/^(tema|aspectos ou dificuldades)/],[/^(tecnica|intervencao)$/,/^(atividade ou intervencao|tecnica)/]];
  function campoDe(doc,rot){ var k=sa(rot).trim(), l=todos('.lac',doc), a=APEL.filter(function(x){return x[0].test(k)})[0];
    return l.filter(function(g){return sa(g.dataset.l)===k})[0]||(a&&l.filter(function(g){return a[1].test(sa(g.dataset.l))&&!(/^atividade ou/.test(sa(g.dataset.l))&&/\bativ|comb|tare|plan|casa/.test(k))})[0])||null }
  function ehRot(rot){var k=sa(rot).trim(); return APEL.some(function(x){return x[0].test(k)})}
  function notasL(txt){ var o=[], rot=''; String(txt||'').split(/\r?\n/).forEach(function(b){
      var c=/^\s*#{1,6}\s+(.*)$/.exec(b); if(c){rot=limpaMd(c[1]).replace(/:$/,''); if(!ehRot(rot)){if(rot)o.push({t:rot});rot=''} return}
      if(/^\s*([-_*]\s*){3,}$/.test(b))return; var t=limpaMd(b); if(!t)return;
      var m=/^([^:]{3,30}):\s+(.+)$/.exec(t), r=rot; if(m&&ehRot(m[1])){r=m[1];t=m[2]}
      pedacos(t).forEach(function(x){if(x.trim())o.push({t:x.trim(),rot:r})}) }); return o }
  /* o que js/gravacao.js tem desta sessão; sem ele, nada */
  function grav(s){ var G=window.RastroGravacao, o={d:'',m:'',t:'',f:null}; try{ if(G&&G.fontes){var f=G.fontes(s.id)||{}; o={f:Array.isArray(f.falas)?f.falas:null,d:String(f.ditado||''),m:String(f.marcados||''),t:String(f.transcricao||'')}} else if(G&&G.texto)o.t=String(G.texto(s.id)||'') }catch(e){} return o }
  /* da transcrição vai para o registro só a fala; a hora e quem falou ficam à vista na fonte (campo "de") */
  function falas(G,so){ if(!G.f)return linhasT(so?G.m:G.t).map(function(x){return {t:x}}); return G.f.filter(function(x){return !so||x.m}).reduce(function(a,x){return a.concat(linhasT(x.t).map(function(t){return {t:t,de:x.h+(x.q?' '+x.q:'')}}))},[]) }
  function fontes(p,s){ var g=[], G=grav(s), n=notasL(s.obs), pl=(Array.isArray(p.plano)?p.plano:[]).filter(function(x){return x&&!x.ok&&x.t});
    if(n.length)g.push({k:'n',t:'Notas da sessão',l:n});
    if(G.d.trim())g.push({k:'d',t:'Seu ditado',l:notasL(G.d)});
    if(pl.length)g.push({k:'p',t:'Plano de ação, em aberto',l:pl.map(function(x){return {t:x.t,rot:'atividade'}})});
    if(G.m.trim())g.push({k:'m',t:'Trechos marcados da transcrição',l:falas(G,true)});
    if(G.t.trim())g.push({k:'t',t:'Transcrição inteira',l:falas(G).slice(0,600)});
    return g.filter(function(x){return x.l.length}) }

  /* ---------- a margem ---------- */
  var FO={g:[],alvo:null,volta:null,aviso:null,obj:'',novo:null};
  function itemH(gi,x,i){return '<button class="cs-tr" data-cs="leva" data-g="'+gi+'" data-i="'+i+'">'+(x.rot&&FO.g[gi].k!=='p'?'<b>'+escH(capP(x.rot))+'</b> ':x.de?'<b>'+escH(x.de)+'</b> ':'')+escH(x.t)+'</button>'}
  var LIT='<p class="hint">Transcrição literal não é evolução (Manual do CFP, 3.3). Leve só o necessário e resuma.</p>';
  function dentroH(){return FO.g.length?'<b>Para usar no registro</b><p class="cs-vai" id="cs-vai"></p><div id="cs-ordem"></div>'+FO.g.map(function(g,gi){var c='<div class="cs-l">'+g.l.map(function(x,i){return itemH(gi,x,i)}).join('')+'</div>';
      return g.k==='t'?'<details class="cs-g"><summary>'+g.t+'</summary>'+LIT+c+'</details>':'<div class="cs-g"><h3>'+g.t+'</h3>'+(g.k==='m'?LIT:'')+c+'</div>'}).join(''):''}
  function fontesH(){return '<div class="blk cs-f" id="cs-f"'+(FO.g.length?'':' hidden')+'>'+dentroH()+'</div>'}
  function margem(p,s,l,i,escreve){ FO.g=escreve?fontes(p,s):[]; FO.alvo=null; FO.obj=''; var a=objs(p).filter(function(o){return (o.st!=='alc'&&o.st!=='rev')||tem(s,o)}), h=escreve?fontesH():'';
    if(s.status==='falta'||(!s.nota&&R.cadSit(s)>0))return h;
    if(a.length)h+='<div class="blk cs-ob"><b>Objetivos trabalhados</b><div class="chips">'+a.map(function(o){return '<button data-cs="obj" data-o="'+escH(o.id)+'" aria-pressed="'+tem(s,o)+'">'+escH(o.t)+'</button>'}).join('')+'</div></div>';
    else if(escreve)h+='<p class="cs-sem"><button class="link" data-cd="ir" data-sid="fio">Listar os objetivos do caso</button></p>';
    return h }
  /* demanda e encerramento: as fontes são fatos do próprio prontuário */
  function margemSec(p,k,l){ var g=[], a=objs(p), f=l.filter(function(s){return s.status==='realizada'}), falt=l.filter(function(s){return s.status==='falta'}).length; FO.alvo=null; FO.obj='';
    if(k==='enc'){ var x=[]; if(f.length)x.push({par:1,t:'Foram realizadas '+plural(f.length,'sessão','sessões')+(f.length>1?' entre '+dmy(f[0].date)+' e '+dmy(f[f.length-1].date):' em '+dmy(f[0].date))+(falt?', com '+plural(falt,'falta','faltas'):'')+'.'});
      a.forEach(function(o){var n=trabalhado(p,o).length; x.push({par:1,t:'Objetivo "'+semPonto(o.t)+'": '+(o.st==='alc'||o.st==='rev'?sitO(o).charAt(0).toLowerCase()+sitO(o).slice(1):'em andamento na data deste registro')+(n?', trabalhado em '+plural(n,'sessão','sessões'):'')+'.'})});
      g.push({k:'n',t:'Do que já está registrado',l:x}) }
    else { var u=l.filter(function(s){return s.nota&&s.status==='realizada'})[0], j=junta(emAnd(p).map(function(o){return semPonto(o.t)})); if(j)g.push({k:'o',t:'Objetivos do caso',l:[{t:j,rot:'objetivos'}]});
      if(u)g.push({k:'n',t:'Primeiro registro, de '+dm(u.date),l:linhasT(u.nota).filter(function(t){return t.charAt(0)!=='§'}).map(function(t){return {t:t}})}) }
    FO.g=g.filter(function(z){return z.l.length}); return fontesH() }

  /* ---------- levar um trecho ---------- */
  function doc(){var d=id('cd-doc');return d&&d.isContentEditable?d:null}
  function vazio1(d){return todos('.lac',d)[0]||null}
  function alvo(d){return FO.alvo&&d.contains(FO.alvo)?FO.alvo:vazio1(d)}
  function rotulo(g){return capP(g.dataset.l||'campo')}
  /* nomes que mantêm a maiúscula no meio da frase */
  function nomes(p){return (p?p.nome+' '+(p.resp||''):'').split(/[^A-Za-zÀ-ÿ]+/).filter(function(x){return x.length>2&&/^[A-ZÀ-Ý]/.test(x)})}
  function encaixa(d,g,t,p){ t=semPonto(t); var b=g; while(b.parentNode!==d)b=b.parentNode; var r=document.createRange(); r.setStart(b,0); r.setEndBefore(g); var ant=r.toString().trim(), w=/^[A-Za-zÀ-ÿ]+/.exec(t);
    if(!ant||/[.!?]$/.test(ant))return capP(t);
    if(w&&/^[A-ZÀ-Ý]/.test(w[0])&&!/^[A-ZÀ-Ý]{2}/.test(w[0])&&nomes(p).indexOf(w[0])<0&&!/^[A-ZÀ-Ý][a-zà-ÿ]+ (?:de |da |do )?[A-ZÀ-Ý]/.test(t))t=t.charAt(0).toLowerCase()+t.slice(1);
    return t }
  function mudou(d){d.dispatchEvent(new Event('input',{bubbles:true}))}
  function poe(d,x,g){ var p=R.pac(CAD.pid);
    if(g&&g.classList.contains('lac')){g.className='lac-ok';g.textContent=encaixa(d,g,x.t,p);if(FO.alvo===g)FO.alvo=null;return rotulo(g)}
    if(g){g.textContent=semPonto(g.textContent)+', '+encaixa(d,g,x.t,p);return rotulo(g)}
    var n=document.createElement('p'), u=R.ultimoCursor(), a=u&&u.doc===d&&!x.par?u.r.startContainer:null, e=a&&(a.nodeType===1?a:a.parentElement); n.textContent=capP(semPonto(x.t))+'.';
    e=e&&e!==d&&d.contains(e)?e:null; while(e&&e.parentNode!==d)e=e.parentNode; if(e)e.after(n); else d.appendChild(n); return '' }
  function avisa(msg,fn){ var e=id('toast'); FO.volta=fn; e.innerHTML=escH(msg)+' <button data-cs="volta">Desfazer</button>'; e.hidden=false; clearTimeout(R.toast.t); R.toast.t=setTimeout(function(){e.hidden=true},6000) }
  function comVolta(d){ var h=d.innerHTML, k=CAD.sid; return function(m){avisa(m,function(){var n=doc(); if(n&&CAD.sid===k){n.innerHTML=h;FO.alvo=null;mudou(n)}})} }
  function leva(b){ var d=doc(), g=FO.g[Number(b.dataset.g)], x=g&&g.l[Number(b.dataset.i)]; if(!d||!x)return; var vol=comVolta(d);
    /* linha com nome vai para o seu campo; passo do plano, só para a atividade ou como parágrafo; o resto, para o campo marcado */
    var t=x.par?null:x.rot?campoDe(d,x.rot)||(g.k==='p'||g.k==='o'?null:alvo(d)):alvo(d), onde=poe(d,x,t); mudou(d); vol(onde?'Entrou em '+onde+'.':'Entrou como parágrafo novo.') }
  /* de uma vez: as notas com nome ("Tema: ...") vão cada uma para o seu campo; sem nome nenhum, e só se forem tantas quantos os campos, vão na ordem */
  function plano(d){ var g=FO.g.filter(function(x){return x.k==='n'||x.k==='d'})[0]; if(!g||CAD.sid==='enc'||CAD.sid==='dem')return null; var l=todos('.lac',d), o=[], resto=[];
    g.l.forEach(function(x){if(usado(d,x))return; var c=x.rot&&campoDe(d,x.rot); if(c&&l.indexOf(c)>=0){o.push([x,c]);l.splice(l.indexOf(c),1)}else resto.push(x)});
    if(o.length||resto.length!==l.length)return o.length>1?{o:o,nome:1}:null; resto.forEach(function(x,i){o.push([x,l[i]])}); return o.length>1?{o:o}:null }
  function levaTodas(){ var d=doc(), pl=d&&plano(d); if(!pl)return; var vol=comVolta(d); pl.o.forEach(function(x){poe(d,x[0],x[1])}); FO.alvo=null; mudou(d); vol(plural(pl.o.length,'trecho entrou','trechos entraram')+'. Confira antes de aprovar.') }
  function usado(d,x){return sa(d.textContent).indexOf(sa(semPonto(x.t)))>=0}

  /* pinta o destino e o que já entrou, a cada mudança do texto, sem mexer na folha */
  var temHl=!!(window.CSS&&CSS.highlights&&window.Highlight);
  function pinta(nome,rs){if(!temHl)return; if(!rs||!rs.length){CSS.highlights.delete(nome);return} var h=new window.Highlight(); rs.forEach(function(r){h.add(r)}); CSS.highlights.set(nome,h)}
  function muda(){ var d=doc(), v=id('cs-vai'); if(!d||!v){pinta('cs-alvo');return} var g=alvo(d), r, txt;
    v.innerHTML=CAD.sid==='enc'?'Cada trecho entra como parágrafo.':g?'Toque num trecho. Ele vai para <strong>'+escH(rotulo(g))+'</strong>.':'Toque num trecho. Ele entra como parágrafo.';
    if(g&&CAD.sid!=='enc'){r=document.createRange();r.selectNodeContents(g);pinta('cs-alvo',[r])}else pinta('cs-alvo');
    txt=sa(d.textContent); todos('.cs-tr').forEach(function(b){var x=FO.g[Number(b.dataset.g)]; x=x&&x.l[Number(b.dataset.i)]; var u=!!x&&txt.indexOf(sa(semPonto(x.t)))>=0; b.classList.toggle('usado',u); if(u)b.title='Já está no registro'; else b.removeAttribute('title')});
    var pl=plano(d), o=id('cs-ordem'), h=pl?'<button class="btn sm" data-cs="todas">'+(pl.nome?'Levar '+pl.o.length+' para os seus campos':'Levar as '+pl.o.length+' na ordem dos campos')+'</button>':''; if(o&&o.dataset.h!==h){o.dataset.h=h;o.innerHTML=h} }
  /* o campo escolhido na folha com o dedo ou o teclado vira o destino; fora de um campo, volta a ser o primeiro vazio */
  function escolheu(){ var c=id('cd'); if(c)c.classList.remove('conf-on'); setTimeout(function(){ var d=doc(), a=getSelection().anchorNode; if(!d||!a||!d.contains(a))return; a=(a.nodeType===1?a:a.parentElement).closest('.lac,.lac-ok'); FO.alvo=a&&a.dataset.l!=='quem relatou'&&d.contains(a)?a:null; muda() },0) }
  document.addEventListener('mouseup',function(ev){if(ev.target.closest&&ev.target.closest('#cd-doc')&&!ev.target.closest('button,input'))escolheu()});
  document.addEventListener('keyup',function(ev){if(ev.target.id==='cd-doc'&&(ev.key==='Tab'||ev.key.indexOf('Arrow')===0))escolheu()});
  /* gravação ou ditado novo: só as fontes se refazem, a folha fica quieta */
  if(window.RastroGravacao&&window.RastroGravacao.ao)window.RastroGravacao.ao(function(sid){ var e=id('cs-f'), s=e&&R.sessById(CAD.sid); if(!s||(sid&&Number(sid)!==s.id)||!doc())return; FO.g=fontes(R.pac(s.pid),s); e.innerHTML=dentroH(); e.hidden=!FO.g.length; muda() });

  /* objetivo trabalhado: marca a sessão e, se o campo do objetivo está vazio ou só tem o que veio daqui, preenche */
  function objToca(b){ var s=R.sessById(CAD.sid), p=s&&R.pac(s.pid), o=Number(b.dataset.o); if(!s)return; var l=Array.isArray(s.objs)?s.objs.slice():[], k=l.indexOf(o); if(k>=0)l.splice(k,1); else l.push(o); if(l.length)s.objs=l; else delete s.objs; b.setAttribute('aria-pressed',String(k<0));
    var d=doc(); if(d&&!CAD.edit){ var g=todos('.lac,.lac-ok',d).filter(function(x){return /^objetivos?( terapeuticos?)?$/.test(sa(x.dataset.l))})[0], t=junta(objs(p).filter(function(x){return l.indexOf(x.id)>=0}).map(function(x){return semPonto(x.t)}));
      if(g&&(g.classList.contains('lac')||(FO.obj&&g.textContent===FO.obj))){ if(t){g.className='lac-ok';g.textContent=encaixa(d,g,t,p);FO.obj=g.textContent}else{g.className='lac';g.textContent=g.dataset.l;FO.obj=''} if(FO.alvo===g)FO.alvo=null; mudou(d) } }
    if(!R.guarda())R.toast('Não foi salvo: a memória do navegador está cheia.') }

  /* ---------- conferir antes de aprovar ---------- */
  var PAL=[
    [/hip[óo]tese (?:diagn[óo]stica|cl[íi]nica|de)|suspeito que|suspeita de|acredito que|acho que|me parece|parece (?:sofrer|ter um transtorno|apresentar um transtorno)|poss[íi]vel (?:transtorno|diagn[óo]stico)/i,'parece hipótese ou impressão sua. O Manual do CFP indica o Caderno para isso, porque o paciente pode ler o prontuário.'],
    [/manipulador[a]?|dram[áa]tic[oa]|mimad[oa]|pregui[çc]os[oa]|hist[ée]ric[oa]|louc[oa]|frescura|vitimista|se faz de v[íi]tima|surtou/i,'soa como julgamento. Descreva o que a pessoa fez ou disse.'],
    [/tava|pra|né|tipo assim|vc|vcs|pq|tb|tbm|blz/i,'é jeito de falar. O Manual do CFP pede linguagem formal.']];
  var LET='A-Za-zÀ-ÖØ-öø-ÿ';
  function acha(t,re){var m=new RegExp('(^|[^'+LET+'])('+re.source+')(?!['+LET+'])',re.flags).exec(t); return m?m[2].trim():''}
  function esc(t){return t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
  function palavras(t){return sa(t).split(/[^a-z0-9]+/).filter(Boolean)}
  function semelhanca(a,b){var c=Object.create(null),n=0; a.forEach(function(x){c[x]=(c[x]||0)+1}); b.forEach(function(x){if(c[x]>0){c[x]--;n++}}); return n/Math.max(a.length,b.length)}
  function confere(p,s,txt,d){ var A=[], l=R.cadList(p.id), corpo=txt.replace(/^§.*$/gm,''), w=palavras(corpo);
    /* campo com um sinal no lugar do texto */
    if(d)todos('.lac-ok',d).forEach(function(g){var v=g.textContent.trim(); if(g.dataset.l&&/^([.\-–?…*_]+|[a-zA-Z])$/.test(v))A.push({t:'O campo '+rotulo(g)+' tem só "'+v+'".',g:g})});
    /* igual ou quase igual a outro registro do mesmo paciente */
    if(s&&!CAD.edit&&s.status!=='falta'&&w.length>=8){ var ig=l.filter(function(x){return x.id!==s.id&&x.nota&&x.status==='realizada'}).map(function(x){return [semelhanca(w,palavras(x.nota)),x]}).filter(function(x){return x[0]>=.93}).sort(function(a,b){return b[0]-a[0]})[0];
      if(ig)A.push({t:(ig[0]===1?'O texto é igual ao':'O texto é quase igual ao')+' da sessão '+R.pad(ig[1]._n)+', de '+dm(ig[1].date)+'.'}) }
    /* outro paciente */
    var meus=nomes(p).map(sa), antes=l.map(function(x){return x.nota||''}).join(' ')+' '+((R.secReg(p,'dem')||{}).t||''), visto=Object.create(null), eu=sa(R.FC().nome).split(' ')[0];
    R.dados().pac.forEach(function(q){ if(q.id===p.id)return; String(q.nome).split(/\s+e\s+/).forEach(function(nome){ var pt=nome.trim().split(/\s+/), pri=pt[0], ult=pt[pt.length-1]; if(!pri||pri.length<3||visto[pri]||sa(pri)===eu)return;
        var cheio=pt.length>1&&acha(corpo,new RegExp(esc(pri)+'(?: ['+LET+']+){0,4}? '+esc(ult))); if(cheio&&!(meus.indexOf(sa(pri))>=0&&meus.indexOf(sa(ult))>=0)){visto[pri]=1;A.push({t:cheio+' é o nome de outro paciente seu.',q:cheio});return}
        if(meus.indexOf(sa(pri))>=0||acha(antes,new RegExp(esc(pri))))return; if(acha(corpo,new RegExp(esc(pri)))){visto[pri]=1;A.push({t:'"'+pri+'" é o primeiro nome de outro paciente seu.',q:pri})} }) });
    /* o paciente, a paciente: só quando o cadastro diz */
    if(p.genero==='M'||p.genero==='F'){var er=acha(corpo,p.genero==='M'?/[aà] paciente|da paciente/i:/a?o paciente|do paciente/i); if(er)A.push({t:'O texto diz "'+er+'", e o cadastro de '+R.nomeP(p)+' é '+(p.genero==='M'?'masculino':'feminino')+'.',q:er})}
    PAL.forEach(function(x){var a=acha(corpo,x[0]); if(a)A.push({t:'"'+a+'" '+x[1],q:a})});
    /* fala literal comprida ou trecho copiado da transcrição */
    var asp=/[“"]([^”"]{160,})[”"]/.exec(corpo), G=s&&grav(s), tr=G?palavras(G.f?G.f.map(function(x){return x.t}).join(' '):G.t):[];
    if(asp)A.push({t:'Há uma fala literal longa. O Manual do CFP pede parcimônia: transcrição não é evolução.',q:asp[1].slice(0,60)});
    else if(tr.length>=25&&w.length>=25){ var j=' '+tr.join(' ')+' '; for(var i=0;i+25<=w.length;i++)if(j.indexOf(' '+w.slice(i,i+25).join(' ')+' ')>=0){A.push({t:'Há um trecho igual à transcrição. O Manual do CFP lembra que transcrição literal não é evolução: resuma.'});break} }
    return A }
  function avisosH(){return '<div class="cs-av" id="cs-av" role="alert"></div>'}
  function mostraAvisos(){ var a=FO.aviso, e=id('cs-av'), c=id('cd'), on=!!(a&&a.sid===CAD.sid&&a.pid===CAD.pid&&e&&doc()); if(c)c.classList.toggle('conf-on',on); if(!e)return;
    e.innerHTML=on?'<h3>Confira antes de aprovar</h3><ul>'+a.l.map(function(x,i){return '<li>'+escH(x.t)+(x.q||x.g?' <button class="link" data-cs="ver" data-i="'+i+'">Ver no texto</button>':'')+'</li>'}).join('')+'</ul>':'';
    todos('#cd [data-cd="ok"]').forEach(function(b){if(!b.dataset.rot)b.dataset.rot=b.textContent; b.textContent=on?'Aprovar mesmo assim':b.dataset.rot}) }
  /* true: pode aprovar. Avisa uma vez por conjunto de avisos; o segundo toque aprova */
  function passa(){ var d=doc(), sec=CAD.sid==='dem'||CAD.sid==='enc', p=R.pac(CAD.pid), s=sec?null:R.sessById(CAD.sid); if(!d||!p)return true; if(s&&(s.status==='cancelada'||(!CAD.edit&&R.cadSit(s)>0)))return true;
    var l=confere(p,s,window.RastroFolha.texto(d),d), velho=CAD.edit?(sec?(R.secReg(p,CAD.sid)||{}).t:s.nota)||'':'', k;
    /* na correção, só avisa do que ela trouxe de novo */
    if(velho){var ja=confere(p,s,velho,null).map(function(x){return x.t});l=l.filter(function(x){return ja.indexOf(x.t)<0})} k=l.map(function(x){return x.t}).join('|'); if(!l.length||(FO.aviso&&FO.aviso.sid===CAD.sid&&FO.aviso.pid===CAD.pid&&FO.aviso.k===k)){FO.aviso=null;return true}
    FO.aviso={sid:CAD.sid,pid:CAD.pid,k:k,l:l}; id('toast').hidden=true; mostraAvisos(); return false }

  /* acha um texto dentro da folha e devolve os trechos (Range), sem mexer nela */
  function trechos(raiz,q,max){ var w=document.createTreeWalker(raiz,NodeFilter.SHOW_TEXT), ns=[], t='', n, o=[], alv=sa(q); if(!alv)return o; while((n=w.nextNode())){ns.push([n,t.length]);t+=sa(n.data)}
    var lugar=function(k,fim){for(var i=ns.length-1;i>=0;i--)if(ns[i][1]<k||(!fim&&ns[i][1]===k))return [ns[i][0],Math.min(k-ns[i][1],ns[i][0].data.length)];return null};
    for(var k=t.indexOf(alv);k>=0&&o.length<(max||50);k=t.indexOf(alv,k+alv.length)){var a=lugar(k),b=lugar(k+alv.length,true); if(!a||!b)break; var r=document.createRange(); r.setStart(a[0],a[1]); r.setEnd(b[0],b[1]); o.push(r)} return o }
  function verNoTexto(i){ var x=FO.aviso&&FO.aviso.l[i], d=doc(), r; if(!x||!d)return; if(x.g){if(!d.contains(x.g))return;r=document.createRange();r.selectNodeContents(x.g)}else r=trechos(d,x.q,1)[0]; if(!r)return;
    id('cd').classList.remove('conf-on'); d.focus({preventScroll:true}); var s=getSelection(); s.removeAllRanges(); s.addRange(r); var e=r.startContainer; (e.nodeType===1?e:e.parentElement).scrollIntoView({block:'center',behavior:'instant'}) }

  /* ---------- achar no prontuário ---------- */
  function filtros(p,rev){ if(rev.length<4)return ''; var me={}, o=objs(p), op=function(v,t,c){return '<option value="'+escH(v)+'"'+(c===v?' selected':'')+'>'+escH(t)+'</option>'};
    rev.forEach(function(s){me[s.date.slice(0,7)]=1});
    return '<div class="cs-fil"><select id="cs-per" aria-label="Mês">'+op('','Todos os meses',CAD.fm||'')+Object.keys(me).sort().reverse().map(function(m){return op(m,capP(R.MES[Number(m.slice(5))-1])+' de '+m.slice(0,4),CAD.fm)}).join('')+'</select>'
      +'<select id="cs-que" aria-label="Quais sessões">'+op('','Todas as sessões',CAD.fs||'')+op('falta','Só as faltas',CAD.fs)+op('pend','Por registrar',CAD.fs)+op('corr','Com correção',CAD.fs)+(o.length?'<optgroup label="Objetivo trabalhado">'+o.map(function(x){return op('o'+x.id,x.t,CAD.fs)}).join('')+'</optgroup>':'')+'</select></div>' }
  function pedaco(t,q){ var k=q?sa(t).indexOf(sa(q)):-1; if(k<0)return ''; var a=Math.max(0,k-40), b=Math.min(t.length,k+q.length+60); if(a){var e=t.indexOf(' ',a);a=e>=0&&e<k?e+1:a} if(b<t.length){var f=t.lastIndexOf(' ',b);b=f>k+q.length?f:b}
    return (a?'… ':'')+escH(t.slice(a,k))+'<mark>'+escH(t.slice(k,k+q.length))+'</mark>'+escH(t.slice(k+q.length,b))+(b<t.length?' …':'') }
  function busca(){ var i=id('cd-q'); if(!i)return; var q=i.value.trim(), p=R.pac(CAD.pid), fm=CAD.fm||'', fs=CAD.fs||'', on=!!(q||fm||fs), n=0, qs=sa(q);
    todos('#cd-idx .s').forEach(function(b){ var s=R.sessById(Number(b.dataset.sid)), t=((s.nota||'')+(s.comp?'\n'+s.comp:'')).replace(/\n§?/g,' '), v=on&&!(qs&&sa(t).indexOf(qs)<0)&&!(fm&&s.date.slice(0,7)!==fm)
        &&!(fs==='falta'&&s.status!=='falta')&&!(fs==='pend'&&(s.nota||R.isFut(s)||s.status==='cancelada'))&&!(fs==='corr'&&!(s.versoes&&s.versoes.length))&&!(fs.charAt(0)==='o'&&!tem(s,{id:Number(fs.slice(1))}));
      b.hidden=on?!v:(b.hasAttribute('data-mais')&&!CAD.all); if(v)n++; var e=b.querySelector('.cs-ex'); if(e)e.remove();
      if(v){var a=s.status==='realizada'&&R.ativOf(s), h=q?pedaco(t,q):a?'Combinado: '+escH(a)+'.':''; if(h)b.insertAdjacentHTML('beforeend','<em class="cs-ex">'+h+'</em>')} });
    todos('.idx-caso .s').forEach(function(b){var e=b.querySelector('.cs-ex'),r=q&&R.secReg(p,b.dataset.sid),h=r&&r.t?pedaco(r.t.replace(/\n/g,' '),q):''; if(e)e.remove(); if(h)b.insertAdjacentHTML('beforeend','<em class="cs-ex">'+h+'</em>')});
    var c=id('cd-qn'); c.hidden=!on; if(on)c.innerHTML=escH(q?(n?plural(n,'sessão cita','sessões citam')+' "'+q+'".':'Nenhuma sessão cita "'+q+'".'):n?plural(n,'sessão','sessões')+'.':'Nenhuma sessão assim.')+' <button class="link" data-cs="limpa">Limpar</button>';
    var d=id('cd-doc'); pinta('cs-q',q.length>1&&d?trechos(d,q):null) }
  document.addEventListener('change',function(ev){var t=ev.target; if(t.id==='cs-per'){CAD.fm=t.value;busca()} else if(t.id==='cs-que'){CAD.fs=t.value;busca()} else if(t.dataset&&t.dataset.csSt!==undefined)muSit(Number(t.dataset.csSt),t.value)});
  function botaoBusca(){return '<button class="btn sm cs-bb" data-cs="abrebusca" aria-expanded="false">Buscar no prontuário</button>'}

  /* ---------- fio do caso ---------- */
  function nav(p,cur){return '<button class="s s-caso" data-cd="ir" data-sid="fio"'+(cur==='fio'?' aria-current="true"':'')+'><b>F</b><span>Fio do caso</span><small>'+escH(estado(p))+'</small></button>'}
  /* objetivos escritos na demanda ou no primeiro registro, para levar à lista com um toque */
  function sugere(p,l){ var u=l.filter(function(s){return s.nota})[0], t=((R.secReg(p,'dem')||{}).t||'')+'\n'+(u?u.nota:''), o=[], re=/objetivos? (?:do trabalho|terap[êe]uticos?(?: iniciais| inicial)?)(?: foram| é| são|:)?\s+([^.\n]{4,300})/gi, m, ja=objs(p).map(function(x){return sa(semPonto(x.t))});
    while((m=re.exec(t)))m[1].split(/;\s*|,\s+(?:e\s+)?|\s+e\s+(?=[a-zà-ÿ]+(?:ar|er|ir|or)\s)/).forEach(function(x){x=semPonto(x.trim()); if(x.length>3&&ja.indexOf(sa(x))<0&&o.indexOf(x)<0)o.push(x)}); return o.slice(0,8) }
  function objH(p,o){ var l=trabalhado(p,o).slice().reverse(), fim=o.st==='alc'||o.st==='rev', dep=o.st==='rev'&&objs(p).filter(function(x){return x.de===o.id})[0];
    return '<li class="cs-o'+(fim?' fim':'')+'"><details><summary><span class="cs-ot">'+escH(o.t)+'</span><small>'+(fim?escH(sitO(o))+(dep?', passou a ser "'+escH(dep.t)+'"':'')+'. ':'')+frase(p,o)+'</small></summary>'
      +(l.length?'<div class="cs-ss">'+l.map(function(s){var t=(s.nota||'').replace(/\n§?/g,' ');return '<button data-cd="ir" data-sid="'+s.id+'"><b>'+dm(s.date)+'</b><span>'+escH(t.length>150?t.slice(0,t.lastIndexOf(' ',150))+' …':t||'Por registrar.')+'</span></button>'}).join('')+'</div>':'<p class="hint">Marque o objetivo ao lado da folha, em cada registro.</p>')
      +'<form class="cs-ed" data-csf="ed" data-o="'+escH(o.id)+'"><input value="'+escH(o.t)+'" autocomplete="off" aria-label="Texto do objetivo"><button class="btn sm" type="submit">Guardar o texto</button>'+(l.length||dep?'':'<button class="link" type="button" data-cs="tira" data-o="'+escH(o.id)+'">Tirar da lista</button>')+'</form>'
      +(o.hist&&o.hist.length?'<p class="hint">Antes: '+o.hist.map(function(h){return '"'+escH(h.t)+'", '+(ST[h.st]||ST.and).toLowerCase()+(h.em?', até '+dmy(h.em):'')}).join('. ')+'.</p>':'')
      +'</details><select data-cs-st="'+escH(o.id)+'" aria-label="Situação de '+escH(o.t)+'">'+Object.keys(ST).map(function(k){return '<option value="'+k+'"'+((o.st||'and')===k?' selected':'')+'>'+ST[k]+'</option>'}).join('')+'</select></li>' }
  function combH(l){ var c=combinados(l).reverse(), mes='', h=''; if(!c.length)return '<p class="cs-vz">O que ficar combinado no registro de cada sessão aparece aqui.</p>';
    c.forEach(function(x){var m=x.s.date.slice(0,7); if(m!==mes){mes=m;h+='<h4>'+capP(R.MES[Number(m.slice(5))-1])+' de '+m.slice(0,4)+'</h4>'} h+='<button class="cs-cb" data-cd="ir" data-sid="'+x.s.id+'"><b>'+dm(x.s.date)+'</b><span>'+escH(capP(x.t))+'.'+(x.r?' <small class="'+x.r+'">'+FEZ[x.r]+'</small>':'')+'</span></button>'}); return h }
  function fio(p,l,sel,lista){ var d=(R.secReg(p,'dem')||{}).t, o=objs(p), sg=sugere(p,l), f=l.filter(function(s){return s.status==='realizada'}), ft=l.filter(function(s){return s.status==='falta'}).length, pv=function(x){return x.st==='rev'?2:x.st==='alc'?1:0}, ord=o.slice().sort(function(a,b){return pv(a)-pv(b)}), nv=FO.novo&&FO.novo.pid===p.id?FO.novo.t:'';
    return '<div class="cd" id="cd"><div class="cd-top">'+sel+'</div><div class="cad">'+lista+'<div class="cd-paper cs-fio" id="cs-fio">'
      +'<section class="panel"><h2>Objetivos</h2>'+(o.length?'<ul class="cs-os">'+ord.map(function(x){return objH(p,x)}).join('')+'</ul>':'<p class="cs-vz">Liste os objetivos do trabalho. Depois, em cada registro, um toque diz em quais vocês trabalharam.</p>')
      +(sg.length?'<div class="cs-sg"><p>Já está escrito no prontuário. Toque para pôr na lista:</p><div class="chips">'+sg.map(function(x){return '<button data-cs="suger" data-v="'+escH(x)+'">'+escH(x)+'</button>'}).join('')+'</div></div>':'')
      +'<form class="cs-novo" data-csf="novo"><input id="cs-ob-in" autocomplete="off" placeholder="Novo objetivo" aria-label="Novo objetivo" value="'+escH(nv)+'"><button class="btn sm" type="submit">Adicionar</button></form></section>'
      +'<section class="panel"><h2>O que foi combinado</h2><div class="cs-cbs">'+combH(l)+'</div></section></div>'
      +'<aside class="mar"><h2>Fio do caso<span>'+(f.length?plural(f.length,'sessão realizada','sessões realizadas')+', de '+dm(f[0].date)+' a '+dm(f[f.length-1].date):'Nenhuma sessão realizada')+(ft?', '+plural(ft,'falta','faltas'):'')+'.</span></h2>'
      +'<div class="blk"><b>Demanda e objetivos</b>'+(d?escH(d.length>260?d.slice(0,d.lastIndexOf(' ',260))+' …':d).replace(/\n/g,'<br>'):'Ainda por escrever.')+'<br><button class="link" data-cd="ir" data-sid="dem">'+(d?'Abrir a demanda':'Escrever a demanda')+'</button></div>'
      +'<button class="btn" data-cd="ir" data-sid="enc">'+((R.secReg(p,'enc')||{}).t?'Abrir o encerramento':'Escrever o encerramento')+'</button><p class="hint">Os objetivos saem no prontuário impresso, com a situação e a data. Em quais sessões se trabalhou cada um é só para você.</p></aside></div></div>' }
  function proxO(p){return objs(p).reduce(function(m,o){return Math.max(m,o.id)},0)+1}
  function poeObj(p,t,de){t=semPonto(t.replace(/\s+/g,' ').trim()); if(!t){R.toast('Escreva o objetivo.');return false} if(emAnd(p).some(function(o){return sa(o.t)===sa(t)})){R.toast('Esse objetivo já está na lista.');return false}
    R.mark(); var n={id:proxO(p),t:t,st:'and',em:R.TODAY}; if(de)n.de=de; p.obj=objs(p).concat([n]); FO.novo=null; R.changedU('Objetivo na lista.'); return true}
  function guardaH(o){(o.hist=o.hist||[]).push({t:o.t,st:o.st||'and',em:R.TODAY})}
  function muSit(oid,st){ var p=R.pac(UI.pid), o=p&&objs(p).filter(function(x){return x.id===oid})[0]; if(!o||!ST[st]||(o.st||'and')===st)return; R.mark(); guardaH(o); o.st=st; if(st==='and')delete o.ate; else o.ate=R.TODAY;
    FO.novo=st==='rev'?{pid:p.id,t:o.t,de:o.id}:null; R.changedU(st==='alc'?'Objetivo alcançado.':st==='rev'?'Objetivo revisto. Se ele mudou, escreva como ficou e adicione.':'Objetivo em andamento.'); if(st==='rev'){var i=id('cs-ob-in');if(i){i.focus();i.select()}} }
  document.addEventListener('submit',function(ev){var f=ev.target, k=f.getAttribute&&f.getAttribute('data-csf'); if(!k)return; ev.preventDefault(); var p=R.pac(UI.pid), i=f.querySelector('input'); if(!p)return;
    if(k==='novo'){ if(poeObj(p,i.value,FO.novo&&FO.novo.pid===p.id?FO.novo.de:null)){var n=id('cs-ob-in');if(n)n.focus()} return }
    var o=objs(p).filter(function(x){return x.id===Number(f.dataset.o)})[0], t=semPonto(i.value.replace(/\s+/g,' ').trim()); if(!o)return; if(!t){R.toast('Escreva o objetivo.');return} if(t===o.t)return; R.mark(); guardaH(o); o.t=t; R.changedU('Texto guardado. O de antes continua no histórico.') });

  /* ---------- preparar a próxima ---------- */
  function prep(p,s,l,i){ var ant=l.slice(0,i).filter(function(x){return x.nota&&x.status!=='cancelada'}), u=ant.filter(function(x){return x.status==='realizada'}).pop(), ulf=ant[ant.length-1], c=combinados(l), ult=c[c.length-1], ab=(ult&&u&&ult.s.id===u.id?c.slice(-4,-1):c.slice(-3)).filter(function(x){return x.r&&x.r!=='sim'}), pl=(Array.isArray(p.plano)?p.plano:[]).filter(function(x){return x&&!x.ok&&x.t}), o=emAnd(p), pd=R.porRegistrar(p.id);
    var h='<div class="cs-prep panel" id="cs-prep"><header><div><h2>Preparar a sessão'+(s._n?' '+R.pad(s._n):'')+'</h2><p>'+R.cap(R.longDate(s.date))+', às '+escH(s.hora)+'.</p></div>'+(s.date===R.TODAY?'<button class="btn pri" data-act="ss-abre" data-id="'+s.id+'">Iniciar sessão</button>':'')+'</header>';
    if(pd.length)h+='<p class="cs-pend">'+(pd.length===1?'A sessão de '+dm(pd[0].date)+' ainda está por registrar.':plural(pd.length,'sessão ainda está','sessões ainda estão')+' por registrar.')+' <button class="link" data-cd="ir" data-sid="'+pd[0].id+'">Registrar</button></p>';
    if(ulf&&ulf.status==='falta')h+='<p class="cs-pend">Faltou na última, em '+dm(ulf.date)+'.</p>';
    if(p.fixo&&p.fixo.trim())h+='<section><h3>Lembrete fixo</h3><p>'+escH(p.fixo).replace(/\n/g,'<br>')+'</p></section>';
    if(ult&&u&&ult.s.id===u.id)h+='<section><h3>Combinado em '+dm(u.date)+'</h3><p class="cs-gr">'+escH(capP(ult.t))+'.</p>'+(window.RastroTarefa?window.RastroTarefa.botaoH(p,u):'')+'</section>';
    if(ab.length||pl.length)h+='<section><h3>Ficou em aberto</h3><ul>'+ab.map(function(x){return '<li>'+escH(capP(x.t))+'. <small>Combinado em '+dm(x.s.date)+'. '+FEZ[x.r]+'</small></li>'}).join('')+pl.map(function(x){return '<li>'+escH(capP(semPonto(x.t)))+'. <small>Plano de ação.</small></li>'}).join('')+'</ul></section>';
    if(o.length)h+='<section><h3>Objetivos em andamento</h3><ul>'+o.map(function(x){var w=trabalhado(p,x),z=w[w.length-1];return '<li>'+escH(capP(semPonto(x.t)))+'. <small>'+(z?'Última vez em '+dm(z.date)+'.':'Ainda não trabalhado.')+'</small></li>'}).join('')+'</ul></section>';
    h+=u?'<section><h3>Último registro</h3><div class="cs-ur">'+R.paras(u.nota)+'</div><button class="link" data-cd="ir" data-sid="'+u.id+'">Abrir o registro de '+dm(u.date)+'</button></section>':'<section><p class="cs-vz">Nenhum registro aprovado ainda.</p></section>';
    if(window.RastroCaderno)h+='<section><h3>Para levar à sessão</h3><p class="hint">Fica nas anotações desta sessão: aparece no modo sessão e, depois, ao lado do registro.</p>'+window.RastroCaderno.campo('obs:'+s.id,'O que retomar, perguntar ou propor.')+'</section>';
    return h+'</div>' }
  /* no modo sessão, dentro de Relembrar */
  function lembra(p){var o=emAnd(p); return o.length?'<h3>Objetivos em andamento</h3>'+o.map(function(x){return '<p>'+escH(capP(semPonto(x.t)))+'.</p>'}).join(''):''}

  /* ---------- imprimir e cópia para o paciente ---------- */
  ACT['cs-imp']=function(){R.openModal({k:'doc',doc:'prt',que:'tudo'})};
  function anexos(p){return (p.docs||[]).filter(function(d){return !/prontuário/i.test(d.tipo)})}
  function copiaH(p,m){ var n=anexos(p).length; return '<label class="check"><input type="radio" name="fd-que" value="copia"'+(m.que==='copia'?' checked':'')+'><span>Cópia para o paciente<small>O prontuário inteiro, '+(n?plural(n,'documento emitido','documentos emitidos')+' com data e finalidade':'os documentos emitidos, quando houver,')+' e o termo de entrega para assinar. Fica de fora o que é só seu: caderno, notas da sessão, plano de ação, lousa, gravação e material de testes.'+(p.tipo==='Casal'?' O texto fala das duas pessoas, e a Resolução não trata de casal: combine com as duas antes de entregar.':'')+'</small></span></label>' }
  function objImp(p,tit){ var o=objs(p); return o.length?tit+'<p class="i-comp">Objetivos do trabalho</p><div class="f-doc">'+o.map(function(x){return '<p>'+escH(capP(semPonto(x.t)))+'. '+escH(sitO(x))+'.</p>'}).join('')+'</div>':'' }
  /* art. 2º, V: documentos emitidos, com data, finalidade e destinatário. O próprio prontuário impresso não entra na lista */
  function anexosH(p,sec,quem){ var l=anexos(p).slice().sort(function(a,b){return a.data<b.data?-1:1}), n=R.cadList(p.id).filter(function(s){return s.nota}).length, C=R.FC(), men=p.tipo==='Criança'||p.tipo==='Adolescente', nome=quem||(men&&p.resp?p.resp.split(',')[0]:p.nome);
    return (l.length?sec('Documentos emitidos')+l.map(function(d){return '<p class="i-sess">'+dmy(d.data)+'. '+escH(d.tipo)+'.</p><div class="f-doc"><p>'+escH('Finalidade: '+(d.fin||'não informada')+'. Para: '+(d.quem||'não informado')+'.'+(d.ent?' Entregue em '+dmy(d.ent)+(d.rec?' a '+d.rec:'')+'.':''))+'</p>'+String(d.txt||'').split('\n').filter(function(x){return x.trim()}).map(function(x){return '<p>'+escH(x)+'</p>'}).join('')+'</div>'}).join(''):'')
      +'<div class="cs-termo"><p class="i-sess">Termo de entrega</p><div class="f-doc"><p>Recebi de '+escH(C.nome)+', '+escH(C.crp)+', cópia '+(men?'do prontuário psicológico de '+escH(p.nome):'do prontuário psicológico')+', com '+plural(n,'sessão registrada','sessões registradas')+', emitida em '+dmy(R.TODAY)+'.</p></div><div class="f-sign"><div class="ln"></div><b>'+escH(nome)+'</b><span>'+(men?'Responsável':'Paciente')+'</span></div></div>' }

  /* ---------- toques ---------- */
  document.addEventListener('click',function(ev){ var b=ev.target.closest&&ev.target.closest('[data-cs]'); if(!b)return; var a=b.dataset.cs, p=R.pac(UI.pid);
    if(a==='leva')leva(b); else if(a==='todas')levaTodas(); else if(a==='obj')objToca(b);
    else if(a==='volta'){var f=FO.volta;FO.volta=null;id('toast').hidden=true;if(f)f()}
    else if(a==='ver')verNoTexto(Number(b.dataset.i));
    else if(a==='limpa'){CAD.q=CAD.fs=CAD.fm='';['cd-q','cs-per','cs-que'].forEach(function(x){if(id(x))id(x).value=''});busca();id('cd-q').focus()}
    else if(a==='abrebusca'){var on=id('cd').classList.toggle('idx-on');b.setAttribute('aria-expanded',String(on));b.textContent=on?'Fechar a busca':'Buscar no prontuário';if(on){id('cd-q').scrollIntoView({block:'center',behavior:'instant'});id('cd-q').focus({preventScroll:true})}}
    else if(a==='suger'&&p)poeObj(p,b.dataset.v);
    else if(a==='tira'&&p){R.mark();p.obj=objs(p).filter(function(o){return o.id!==Number(b.dataset.o)});R.changedU('Objetivo tirado da lista.')} });

  /* depois de cada desenho: destino, avisos e, ao chegar para registrar, o cursor já no primeiro campo */
  function pronta(){ FO.aviso=null; muda(); mostraAvisos(); var fo=CAD.foca; CAD.foca=false; var d=doc(); if(!d||!fo||CAD.edit||innerWidth<1180)return; var g=vazio1(d); if(!g)return;
    setTimeout(function(){ if(!g.isConnected||UI.modal)return; R.lacArruma.l=g.dataset.l; d.focus({preventScroll:true}); var r=document.createRange(), s=getSelection(); r.selectNodeContents(g); s.removeAllRanges(); s.addRange(r) },0) }

  window.RastroCaso={estado:estado,nav:nav,fio:fio,prep:prep,margem:margem,margemSec:margemSec,avisosH:avisosH,passa:passa,confere:confere,muda:muda,pronta:pronta,busca:busca,filtros:filtros,botaoBusca:botaoBusca,lembra:lembra,copiaH:copiaH,objImp:objImp,anexosH:anexosH,combinados:combinados};
  if(/^app-/.test(UI.route))R.render();
})();
