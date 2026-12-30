/* Caderno do paciente (19/11/2026; páginas, desenho e escrita direta desde 24/12/2026).
   Anotações livres do psicólogo, no jeito do Obsidian. Não é o prontuário (documento com modelo e aprovação): é o
   registro documental, o rascunho de trabalho só de quem atende. Os dados estão em js/paginas.js, com o porquê.
   Escrever e ler é na mesma tela. O que fica guardado é markdown, linha por linha; a tela mostra pronto e quem usa não
   precisa saber disso. Quem sabe pode digitar: # título, - lista, [ ] tarefa, > citação, **negrito**, ==destaque==,
   [[nome da página]] e, sozinho numa linha, ![[nome do desenho]], que mostra a figura. A tecla / abre o que dá para pôr.
   O mesmo caderno aparece na ficha (aba Caderno) e no modo sessão. */
(function(){
  var R=window.Rastro, P=window.RastroPaginas, escH=R.escH, ACT=R.ACT, T=null, ST={}, ZW='\u2063'; /* marca sem largura, só da tela: dá onde pôr o cursor depois de um negrito */
  var FOLHAS='p,h3,h4,h5,h6,li,td,th,pre', IC={
    t:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>', d:'<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14 7l3 3"/>', s:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'};
  function ic(q){return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IC[q]+'</svg>'}
  function icG(g){return ic(g.q==='obs'?'s':g.tp)}
  function un(l){return l.length>1?l.slice(0,-1).join(', ')+' e '+l[l.length-1]:l[0]||''}

  /* ---------- markdown para a tela ----------
     Uma linha do texto é um bloco na tela, e linha em branco é parágrafo vazio. A regra que não se quebra: abrir uma
     página nunca muda o texto guardado. Por isso cada bloco leva, em data-*, o jeito como foi escrito quando não é o
     padrão ("* " em vez de "- ", a linha da tabela torta), e tudo é conferido na volta: o que não voltaria igual
     aparece como texto cru, em vez de ser reescrito (cru, abaixo).
     o.pid: de quem é o caderno, para resolver as ligações. o.limpo: para mostrar ao paciente ou virar imagem, sem
     atalhos e sem nome de outro paciente. */
  var NIVEL={}, NN=0, TP=document.createElement('template');
  /* "\r" do texto antigo só sobrevive ao HTML como entidade */
  function esc(t){return escH(t).replace(/\r/g,'&#13;')}
  function lig(a,b,ex,o){ var g=P.acha(a,o.pid), oc=g&&g.q==='pac'; if(o.limpo)return oc?'<span class="cdn-oc">nome oculto</span>':esc(b||a);
    return '<a class="cdn-wl'+(g?'':' novo')+'" role="link" tabindex="0" contenteditable="false" data-wl="'+esc(a)+'"'+(b?' data-al="'+esc(b)+'"':'')+(ex?' data-ex="1"':'')+' title="'+(g?(oc?'Abrir a ficha':'Abrir'):'Ainda não existe. Toque para criar a página')+'">'+esc(b||a)+'</a>' }
  /* código, ligações e endereços saem do caminho antes das outras regras e voltam no fim, intactos.
     nv 0: tudo; 1: só código e ligações, o resto cru; 2: a linha inteira crua */
  function linha(t,o,nv){ if(nv===2)return esc(t); var g=[], s='', de=0, m, re=/`([^`]+)`|(!?)\[\[([^\[\]|]+)(?:\|([^\[\]]+))?\]\]|\[([^\[\]]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>]+/g;
    function guarda(h){g.push(h); return '\u0001'+(g.length-1)+'\u0002'}
    while((m=re.exec(t))){ var fim=m.index+m[0].length, h;
      if(m[1]!=null)h='<code>'+esc(m[1])+'</code>'; else if(m[3]!=null)h=lig(m[3],m[4],m[2],o);
      else if(m[5]!=null)h=o.limpo?esc(m[5]):'<a class="cdn-a" href="'+esc(m[6])+'" target="_blank" rel="noopener noreferrer">'+esc(m[5])+'</a>';
      else{var u=m[0].replace(/[*~=_.,;:!?)"'`|\[\]]+$/,''); fim=m.index+u.length; h=esc(u)}
      s+=esc(t.slice(de,m.index))+guarda(h); de=re.lastIndex=fim }
    s+=esc(t.slice(de));
    if(!nv){ s=s.replace(/\*\*(?=\S)(.+?)\*\*(?!\*)/g,'<strong>$1</strong>').replace(/(^|[\s(>])\*([^*\s](?:[^*]*[^*\s])?)\*/g,'$1<em>$2</em>').replace(/(^|[\s(>])_([^_\s](?:[^_]*[^_\s])?)_(?=[\s.,;:!?)<]|$)/g,'$1<em data-m="_">$2</em>');
      s=s.replace(/~~(?=\S)([^~]+)~~/g,'<del>$1</del>').replace(/==(?=[^\s=])([^=]+)==/g,'<mark>$1</mark>').replace(/(^|\s)#([A-Za-zÀ-ÿ][\wÀ-ÿ\/-]*)/g,'$1<span class="cdn-tag">#$2</span>') }
    return s.replace(/\u0001(\d+)\u0002/g,function(_,i){return g[i]}) }
  function inl(t,o){ o=o||{}; t=String(t); if(!/[*_~=`\[#]|https?:/.test(t))return esc(t);
    var nv=NIVEL[' '+t]; if(nv==null){ for(nv=/[\u0001\u0002]/.test(t)?2:0;nv<2;nv++){TP.innerHTML=linha(t,{},nv); if(serI(TP.content)===t)break} if(++NN>4000){NIVEL={};NN=0} NIVEL[' '+t]=nv }
    return linha(t,o,o.limpo?Math.min(nv,1):nv) }
  var CALL={nota:'Nota',note:'Nota',dica:'Dica',tip:'Dica',aviso:'Atenção',warning:'Atenção',importante:'Importante',important:'Importante',pergunta:'Pergunta',question:'Pergunta'};
  /* as células de uma linha; "\|" é uma barra escrita, não uma divisão */
  function celulas(l){ var r=[''], i, s=l.trim(); for(i=s[0]==='|'?1:0;i<s.length;i++){ if(s[i]==='\\'&&s[i+1]==='|'){r[r.length-1]+='|';i++} else if(s[i]==='|'){if(i<s.length-1)r.push('')} else r[r.length-1]+=s[i] } return r.map(function(c){return c.trim()}) }
  function semFim(c){c=c.slice(); while(c.length&&!c[c.length-1])c.pop(); return c.join('\n')}
  var RL=/^(\s*)([-*+]|\d+[.)])(\s+)(.*)$/, RT=/^\s*\|.*\|\s*$/, RS=/^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/;
  /* lista de [html, primeira linha, linha depois da última] */
  function blocos(L,o){ var r=[], i=0, m, h, de, vz=function(t){return t||'<br>'}, dt=function(n,v){return ' data-'+n+'="'+esc(v)+'"'};
    while(i<L.length){ var l=L[i]; de=i; h='';
      if(/^```/.test(l)){ var c=[];i++;while(i<L.length&&!/^```/.test(L[i]))c.push(L[i++]); h='<pre'+(l!=='```'?dt('f',l):'')+(i<L.length?L[i]!=='```'?dt('z',L[i]):'':dt('ab','1'))+(c.length?'':dt('v','1'))+'>\n'+esc(c.join('\n'))+'\n</pre>'; i++ }
      else if((m=/^(#{1,6})(\s+)(.*)$/.exec(l))){ var n=Math.min(m[1].length,4), mk=m[1]+m[2]; h='<h'+(n+2)+' class="cdn-h cdn-h'+n+'"'+(mk!=='#'.repeat(n)+' '?dt('mk',mk):'')+'>'+vz(inl(m[3],o))+'</h'+(n+2)+'>'; i++ }
      else if(/^\s*(---|\*\*\*|___)\s*$/.test(l)){ h='<hr'+(l!=='---'?dt('raw',l):'')+'>'; i++ }
      else if(l[0]==='>'){ var q=[]; while(i<L.length&&L[i][0]==='>')q.push(/^(>\s?)([\s\S]*)$/.exec(L[i++])); var cm=/^\[!([\wÀ-ÿ]+)\]\s*(.*)$/.exec(q[0][2]), so=false; if(cm){var cab=q.shift()[0]; if(!q.length){so=true;q=[['','> ','']]}}
        h='<blockquote'+(cm?' class="cdn-call"'+dt('raw',cab)+dt('tit',cm[2]||CALL[cm[1].toLowerCase()]||cm[1])+(so?dt('so','1'):''):'')+'>'+q.map(function(x){return '<p'+(x[1]!=='> '?dt('mk',x[1]):'')+'>'+vz(inl(x[2],o))+'</p>'}).join('')+'</blockquote>' }
      else if(RT.test(l)&&RS.test(L[i+1]||'')){ var li=[[l,celulas(l)]], sep=L[i+1]; i+=2; while(i<L.length&&RT.test(L[i]))li.push([L[i],celulas(L[i++])]);
        /* linha com células a mais que o cabeçalho: a tabela cresce, nenhuma some */
        var nc=li.reduce(function(a,x){return Math.max(a,x[1].length)},0);
        h='<table class="cdn-tab"'+dt('sep',sep)+dt('nc',nc)+'><tbody>'+li.map(function(x,ri){var y='', t=ri?'td':'th', j;for(j=0;j<nc;j++)y+='<'+t+'>'+vz(inl(x[1][j]||'',o))+'</'+t+'>';return '<tr'+dt('raw',x[0])+'>'+y+'</tr>'}).join('')+'</tbody></table>' }
      else if((m=/^\s*!\[\[([^\[\]|]+)(?:\|[^\[\]]*)?\]\]\s*$/.exec(l))){ h='<figure class="cdn-fig" contenteditable="false"'+dt('raw',l)+dt('pg',m[1].trim())+'></figure>'; i++ }
      else if((m=RL.exec(l))){ var ord=/\d/.test(m[2]), ini=parseInt(m[2],10), it=[], num={}, igual=true;
        while(i<L.length&&(m=RL.exec(L[i]))&&/\d/.test(m[2])===ord){ var rec=Math.min(4,Math.floor(m[1].replace(/\t/g,'  ').length/2)), t=/^(\[( |x|X)\]\s*)(.*)$/.exec(m[4]), k; if(t&&t[3]&&!/\]\s/.test(t[1]))t=null;
          num[rec]=(num[rec]||0)+1; for(k in num)if(k>rec)delete num[k]; var pre=m[1]+m[2]+m[3], can='  '.repeat(rec)+(ord?(rec||!(ini>1)?num[rec]:ini+num[rec]-1)+'. ':'- '); if(pre!==can)igual=false;
          it.push([pre,can,rec,t,t?t[3]:m[4]]); i++ }
        h='<'+(ord?'ol'+(ini>1?' start="'+ini+'"':'')+(igual?'':dt('n',it.length)):'ul')+'>'+it.map(function(x){var t=x[3], ok=t&&t[2]!==' '; return '<li'+(t?' class="tk'+(ok?' ok':'')+'"'+(t[1]!==(ok?'[x] ':'[ ] ')?dt('ck',t[1]):''):'')+((ord?!igual:x[0]!==x[1])?dt('mk',x[0]):'')+(x[2]?' data-rec="'+x[2]+'" style="--rec:'+x[2]+'"':'')+'>'+vz(inl(x[4],o))+'</li>'}).join('')+(ord?'</ol>':'</ul>') }
      else{ h='<p>'+vz(inl(l,o))+'</p>'; i++ }
      r.push([h,de,Math.min(i,L.length)]) }
    return r }
  function cru(L){return L.map(function(l){return '<p>'+(esc(l)||'<br>')+'</p>'}).join('')}
  function deHtml(h){TP.innerHTML=h; return ser(TP.content)}
  function md(src,o){ o=o||{}; if(o===true)o={}; src=String(src||''); var L=src.split('\n'), b=blocos(L,o), h=b.map(function(x){return x[0]}).join(''); if(o.limpo||deHtml(h)===src)return h;
    h=b.map(function(x){var u=L.slice(x[1],x[2]); return deHtml(x[0])===u.join('\n')?x[0]:cru(u)}).join(''); return deHtml(h)===src?h:cru(L) }

  /* ---------- da tela para markdown ---------- */
  function cerca(m,x){var a=/^(\s*)([\s\S]*?)(\s*)$/.exec(x); return a[2]?a[1]+m+a[2]+m+a[3]:x}
  function semZ(t){return t.split(ZW).join('')}
  function serI(n){ var s=''; Array.prototype.forEach.call(n.childNodes,function(c){
      if(c.nodeType===3){s+=semZ(c.nodeValue);return} if(c.nodeType!==1)return; var g=c.tagName, d=c.dataset||{};
      if(d.wl){s+=(d.ex?'!':'')+'[['+d.wl+(d.al?'|'+d.al:'')+']]';return}
      if(g==='BR'){s+='\n';return} if(g==='CODE'){var k=semZ(c.textContent); s+=k?'`'+k+'`':'';return}
      var x=serI(c); if(g==='A'&&c.getAttribute('href')){s+=x.trim()?'['+x+']('+c.getAttribute('href')+')':x;return}
      s+=g==='STRONG'||g==='B'?cerca('**',x):g==='EM'||g==='I'?cerca(d.m||'*',x):g==='DEL'||g==='S'||g==='STRIKE'?cerca('~~',x):g==='MARK'?cerca('==',x):x }); return s }
  function um(n){return serI(n).replace(/\n+$/,'').replace(/\n/g,' ')}
  function txtB(n){var s=''; Array.prototype.forEach.call(n.childNodes,function(c){s+=c.nodeType===3?semZ(c.nodeValue):c.tagName==='BR'?'\n':txtB(c)}); return s}
  function ser(raiz){ var out=[];
    function bloco(e){ var g=e.nodeType===3?'#':e.nodeType===1?e.tagName:'', d=e.dataset||{}, i; if(!g)return;
      if(g==='#'){var t=semZ(e.nodeValue); if(t.trim())out.push(t);return}
      if(g==='FIGURE'){out.push(d.raw||'');return} if(g==='HR'){out.push(d.raw||'---');return}
      if(/^H[1-6]$/.test(g)){i=Math.max(1,Math.min(4,Number(g[1])-2)); out.push((d.mk&&Math.min(4,d.mk.trim().length)===i?d.mk:'#'.repeat(i)+' ')+um(e));return}
      if(g==='PRE'){var p=txtB(e).replace(/\n$/,''); out.push(d.f||'```'); if(p||!d.v)p.split('\n').forEach(function(x){out.push(x)}); if(!d.ab)out.push(d.z||'```');return}
      if(g==='UL'||g==='OL'){lista(e,0);return}
      if(g==='BLOCKQUOTE'){ if(d.raw)out.push(d.raw); else if(d.call)out.push('> [!'+d.call+']'); var f=Array.prototype.filter.call(e.childNodes,function(c){return c.nodeType===1||c.nodeValue.trim()}); if(d.so&&f.length===1&&!serI(f[0]).trim())return;
        f.forEach(function(c){var de=out.length, k=c.dataset&&c.dataset.mk; bloco(c); for(var j=de;j<out.length;j++)out[j]=(c.tagName==='P'&&k&&(k!=='>'||!/^\s/.test(out[j]))?k:'> ')+out[j]}); return}
      if(g==='TABLE'){tabela(e);return}
      if(g==='DIV'&&e.querySelector('p,div,ul,ol,table,h3,h4,h5,h6,blockquote,figure')){Array.prototype.forEach.call(e.childNodes,bloco);return}
      serI(e).replace(/\n$/,'').split('\n').forEach(function(x){out.push(x)}) }
    /* linha em que nada mudou volta como foi escrita, com os espaços e as divisões dela */
    function tabela(e){ var n=0; Array.prototype.forEach.call(e.rows,function(r,i){ var c=Array.prototype.map.call(r.cells,function(x){return um(x).trim()}), raw=r.dataset.raw, fica=raw&&String(c.length)===e.dataset.nc&&semFim(celulas(raw))===semFim(c);
        out.push(fica?raw:'| '+c.map(function(x){return x.replace(/\|/g,'\\|')||' '}).join(' | ')+' |');
        if(!i){n=c.length; var s=e.dataset.sep; out.push(s&&(fica||celulas(s).length===n)?s:'|'+' --- |'.repeat(n))} }) }
    function lista(e,mais){var n={}, ol=e.tagName==='OL', ini=ol?Number(e.getAttribute('start'))||1:1, usa=!ol||e.dataset.n===String(e.children.length); Array.prototype.forEach.call(e.children,function(li){ if(/^(UL|OL)$/.test(li.tagName)){lista(li,mais+1);return} var rec=Number(li.dataset.rec||0)+mais, d=li.dataset; n[rec]=(n[rec]||0)+1; for(var k in n)if(k>rec)delete n[k];
      var x=li.cloneNode(true), sub=[]; Array.prototype.slice.call(x.children).forEach(function(c){if(/^(UL|OL)$/.test(c.tagName)){sub.push(c);c.remove()}});
      var t=um(x), ok=li.classList.contains('ok'), ck=d.ck&&/x/i.test(d.ck)===ok&&(!t||/\s$/.test(d.ck))?d.ck:ok?'[x] ':'[ ] ';
      out.push((usa&&d.mk&&!mais&&/\d/.test(d.mk)===ol?d.mk:'  '.repeat(rec)+(ol?(rec?n[rec]:ini+n[rec]-1)+'. ':'- '))+(li.classList.contains('tk')?ck:'')+t); sub.forEach(function(c){lista(c,rec+1)})})}
    var f=Array.prototype.slice.call(raiz.childNodes), u=f[f.length-1]; if(u&&u.dataset&&u.dataset.sob&&f.length>1&&!serI(u).replace(/\n/g,''))f.pop(); /* a linha vazia que a tela põe no fim para dar onde escrever */
    f.forEach(bloco); return out.join('\n') }

  /* ---------- cursor ---------- */
  function edDe(n){n=n&&n.nodeType===3?n.parentNode:n; return n&&n.closest?n.closest('.cdn-esc'):null}
  function folha(n){n=n&&n.nodeType===3?n.parentNode:n; var f=n&&n.closest?n.closest(FOLHAS):null; return f&&edDe(f)?f:null}
  function faixa(ed){var s=getSelection(); if(!s.rangeCount)return null; var r=s.getRangeAt(0); return ed.contains(r.startContainer)&&ed.contains(r.endContainer)?r:null}
  function antesDe(f,n,o){var r=document.createRange(); r.selectNodeContents(f); try{r.setEnd(n,o)}catch(e){return ''} return r.toString()}
  function onde(ed){var r=faixa(ed), f=r&&folha(r.startContainer), l; if(!f)return null; l=ed.querySelectorAll(FOLHAS); return {i:Array.prototype.indexOf.call(l,f),o:antesDe(f,r.startContainer,r.startOffset).length}}
  function poeCur(f,o){ if(!f)return; var r=document.createRange(), w=document.createTreeWalker(f,NodeFilter.SHOW_TEXT), n, ult=null, fixo; if(o==null)o=f.tagName==='PRE'?f.textContent.replace(/\n$/,'').length:1e9;
    while((n=w.nextNode())){ult=n; if(o<=n.length){fixo=n.parentNode.closest('[contenteditable="false"]'); if(fixo&&f.contains(fixo))r.setStartAfter(fixo); else r.setStart(n,o); break} o-=n.length; n=null}
    if(!n){ if(ult){fixo=ult.parentNode.closest('[contenteditable="false"]'); if(fixo&&f.contains(fixo))r.setStartAfter(fixo); else r.setStart(ult,ult.length)} else r.setStart(f,0)}
    r.collapse(true); var s=getSelection(); s.removeAllRanges(); s.addRange(r) }
  function volta(ed,c){ if(c)poeCur(ed.querySelectorAll(FOLHAS)[c.i],c.o)}
  function novo(tag,cls){var e=document.createElement(tag); if(cls)e.className=cls; if(/^(P|LI|H\d|TD|TH)$/.test(e.tagName))e.innerHTML='<br>'; return e}
  function vazioF(f){return !f.textContent.replace(/[\u2063\u00a0\s]/g,'')&&!f.querySelector('[data-wl]')}
  function topo(ed,n){while(n&&n.parentNode!==ed)n=n.parentNode; return n}

  /* ---------- guardar e desfazer dentro do texto ----------
     O desfazer do navegador se perde quando a página muda blocos por conta própria; aqui cada estado fica guardado. */
  function estado(ed){return {h:ed.cloneNode(true),c:onde(ed)}}
  function mudou(ed,forte){ arruma(ed); var h=ed._h||(ed._h={a:[],d:[],em:0}), ag=Date.now(); if(ed._at&&(forte||ag-h.em>900)){h.a.push(ed._at); if(h.a.length>120)h.a.shift(); h.em=ag} h.d=[]; ed._at=estado(ed); grava(ed)}
  function grava(ed){ var k=ed.parentNode.dataset.k, v=ser(ed); vazioE(ed); if(v===ed._t)return;
    /* outra aba escreveu nesta mesma página enquanto se digitava aqui: o texto dela vai para as versões */
    var g=P.le(k); if(ed._t!=null&&g!==ed._t&&g!==v)P.guardaV(k,g,R.TODAY);
    P.poe(k,v); ed._t=v; clearTimeout(T); T=setTimeout(function(){T=null;salvo(ed.parentNode,R.guarda())},500) }
  function desf(ed,vai){var h=ed._h; if(!h)return; var de=vai?h.d:h.a, pa=vai?h.a:h.d; if(!de.length)return; pa.push(estado(ed)); var x=de.pop(); ed.textContent=''; Array.prototype.slice.call(x.h.cloneNode(true).childNodes).forEach(function(n){ed.appendChild(n)}); ed._at=x; h.em=0; volta(ed,x.c); hidrata(ed); grava(ed)}
  function solta(){if(T){clearTimeout(T);T=null;return R.guarda()}}
  function salvo(c,foi){var e=c&&c.querySelector('.cdn-salvo'), a=new Date(); if(e){e.textContent=foi?'Salvo às '+R.pad(a.getHours())+':'+R.pad(a.getMinutes()):'Ainda não foi salvo.';e.hidden=false}}
  function vazioE(ed){ed.classList.toggle('vazio',ed.childNodes.length<=1&&!ed.querySelector('li,table,figure,hr,blockquote,pre,h3,h4,h5,h6')&&!ed.textContent.replace(/[\u2063\s]/g,''))}
  /* deixa a página sempre no formato que se sabe guardar */
  function arruma(ed){ var c=null, mex=false; function marca(){if(!mex){c=onde(ed);mex=true}}
    Array.prototype.slice.call(ed.childNodes).forEach(function(n){ if(n.nodeType===3){ if(!n.nodeValue.trim()){n.remove();return} } else if(!/^(DIV|SPAN|B|I|EM|STRONG|A|MARK|DEL|CODE|FONT|BR)$/.test(n.tagName))return;
      if(n.nodeType===1&&n.tagName==='DIV'&&n.querySelector('p,ul,ol,table,h3,h4,h5,h6,blockquote,figure')){while(n.firstChild)ed.insertBefore(n.firstChild,n);n.remove();return}
      var s=getSelection(), a=s.rangeCount&&n.contains(s.anchorNode)?[s.anchorNode,s.anchorOffset]:null, p=document.createElement('p'); ed.insertBefore(p,n); if(n.nodeType===1&&n.tagName==='DIV'){while(n.firstChild)p.appendChild(n.firstChild);n.remove()} else p.appendChild(n);
      if(a&&a[0].isConnected)try{s.collapse(a[0],a[1])}catch(e){} else if(a)poeCur(p,0) });
    ed.querySelectorAll('span[style],font,span:not([class])').forEach(function(s){marca();while(s.firstChild)s.parentNode.insertBefore(s.firstChild,s);s.remove()});
    ed.querySelectorAll('[style]').forEach(function(s){if(s.tagName!=='LI')s.removeAttribute('style')});
    ed.querySelectorAll('ul:empty,ol:empty,blockquote:empty').forEach(function(s){s.remove()});
    var u=ed.lastElementChild; if(!u||/^(FIGURE|TABLE|HR|PRE|BLOCKQUOTE)$/.test(u.tagName)){u=novo('p');u.dataset.sob='1';ed.appendChild(u)} if(mex)volta(ed,c) }

  /* ---------- digitar ---------- */
  /* refaz a linha quando o que foi digitado virou formato: **negrito**, ==destaque==, [[ligação]], #etiqueta */
  function refaz(ed,f){ var r=faixa(ed); if(!r||f.tagName==='PRE'||r.startContainer.parentNode.closest('code'))return; var t=serI(f), q=t.split('\n').map(function(x){return inl(x,{pid:pidDe(ed)})}).join('<br>'), at=f.innerHTML.replace(/\u2063/g,'');
    if(q===at||(q||'<br>')===at)return; var x=document.createElement('div'); x.innerHTML=q; if(x.innerHTML===at)return; var dep=f.textContent.length-antesDe(f,r.startContainer,r.startOffset).length;
    if(x.querySelectorAll('strong,em,del,mark,code,.cdn-tag,[data-wl],a').length===f.querySelectorAll('strong,b,em,i,del,s,mark,code,.cdn-tag,[data-wl],a').length)return;
    f.innerHTML=q; if(dep===0){f.appendChild(document.createTextNode(ZW)); poeCur(f)} else poeCur(f,f.textContent.length-dep) }
  function vira(f,el){ while(f.firstChild)el.appendChild(f.firstChild); if(!el.firstChild)el.innerHTML='<br>'; f.replaceWith(el); return el }
  function corta(f,n){ /* tira os n primeiros caracteres da linha */ var r=document.createRange(), w=document.createTreeWalker(f,NodeFilter.SHOW_TEXT), x; r.setStart(f,0); while((x=w.nextNode())){if(n<=x.length){r.setEnd(x,n);break} n-=x.length} r.deleteContents(); if(!f.textContent&&!f.querySelector('[data-wl]'))f.innerHTML='<br>'}
  /* a linha vira outra coisa: h3, h4, h5, ul, ol, tk, cit, call, p */
  function forma(ed,f,q,ini){ if(!f||/^(TD|TH|PRE)$/.test(f.tagName))return f; var li, l, b;
    if(f.tagName==='LI'){ l=f.parentNode; if(q==='tk'||(q==='ul'&&l.tagName==='UL')){f.classList.toggle('tk',q==='tk'?!f.classList.contains('tk'):false);f.classList.remove('ok');if(q==='tk'&&l.tagName==='OL'){b=novo('ul');while(l.firstChild)b.appendChild(l.firstChild);l.replaceWith(b)}return f} f=saiLista(f); if(q==='p'||(q==='ol'&&l.tagName==='OL'))return f }
    if(f.closest('blockquote')){ if(q==='cit'||q==='call'||q==='p')return saiCit(f); f=saiCit(f) }
    if(/^h[3-6]$/.test(q)){ if(f.tagName===q.toUpperCase())return vira(f,document.createElement('p')); return vira(f,Object.assign(document.createElement(q),{className:'cdn-h cdn-h'+(q[1]-2)})) }
    if(q==='ul'||q==='ol'||q==='tk'){ var tag=q==='ol'?'OL':'UL', a=f.previousElementSibling, d=f.nextElementSibling; li=document.createElement('li'); if(q==='tk')li.className='tk'; vira(f,li);
      if(a&&a.tagName===tag)a.appendChild(li); else{b=document.createElement(tag); if(ini>1)b.setAttribute('start',ini); li.replaceWith(b); b.appendChild(li); a=b} if(d&&d.tagName===tag){while(d.firstChild)a.appendChild(d.firstChild);d.remove()} return li }
    if(q==='cit'||q==='call'){ b=document.createElement('blockquote'); if(q==='call'){b.className='cdn-call';b.dataset.call='nota';b.dataset.tit='Nota'} l=vira(f,document.createElement('p')); l.replaceWith(b); b.appendChild(l); return l }
    return f.tagName==='P'?f:vira(f,document.createElement('p')) }
  function saiLista(li){ var l=li.parentNode, p=document.createElement('p'), d=null; if(li.nextElementSibling){d=document.createElement(l.tagName); while(li.nextElementSibling)d.appendChild(li.nextElementSibling)} l.after(p); if(d)p.after(d); while(li.firstChild)p.appendChild(li.firstChild); if(!p.firstChild)p.innerHTML='<br>'; li.remove(); if(!l.children.length)l.remove(); return p }
  function saiCit(p){ var b=p.closest('blockquote'), d=null; while(p.parentNode!==b)p=p.parentNode; if(p.nextElementSibling){d=document.createElement('blockquote'); while(p.nextElementSibling)d.appendChild(p.nextElementSibling)} b.after(p); if(d)p.after(d); if(!b.children.length)b.remove(); return p }
  function rec(li,n){delete li.dataset.mk; var r=Math.max(0,Math.min(4,Number(li.dataset.rec||0)+n)); if(r){li.dataset.rec=r;li.style.setProperty('--rec',r)}else{delete li.dataset.rec;li.removeAttribute('style')}}
  function enter(ed){ var r=faixa(ed); if(!r)return; if(!r.collapsed){r.deleteContents(); r=faixa(ed); if(!r)return} var f=folha(r.startContainer); if(!f){document.execCommand('insertParagraph');return}
    if(/^T[DH]$/.test(f.tagName)){var tr=f.parentNode, px=tr.nextElementSibling||linhaT(tr); poeCur(px.cells[f.cellIndex]);return}
    if(f.tagName==='PRE'){ if(/\n$/.test(antesDe(f,r.startContainer,r.startOffset))&&!f.textContent.slice(antesDe(f,r.startContainer,r.startOffset).length).trim()){f.textContent=f.textContent.replace(/\n+$/,'')+'\n';var pn=novo('p');f.after(pn);poeCur(pn);return} document.execCommand('insertText',false,'\n');return}
    if(vazioF(f)){ if(f.tagName==='LI'){if(f.dataset.rec)rec(f,-1);else f=saiLista(f);poeCur(f,0);return} if(f.closest('blockquote')){poeCur(saiCit(f),0);return} }
    var ini=!antesDe(f,r.startContainer,r.startOffset).replace(/\u2063/g,'')&&!vazioF(f);
    if(ini&&/^H/.test(f.tagName)){f.before(novo('p'));return}
    var c=document.createRange(); c.setStart(r.startContainer,r.startOffset); c.setEnd(f,f.childNodes.length); var x=c.extractContents(), n=document.createElement(f.tagName==='LI'?'li':'p'); if(f.classList.contains('tk'))n.className='tk'; if(f.dataset.rec)rec(n,Number(f.dataset.rec));
    n.appendChild(x); f.after(n); [f,n].forEach(function(e){ if(vazioF(e)&&!e.querySelector('br'))e.innerHTML='<br>'}); poeCur(n,0) }
  function linhaT(tr){var n=document.createElement('tr'); for(var i=0;i<tr.cells.length;i++)n.appendChild(novo('td')); tr.after(n); return n}
  /* apagar no começo da linha desfaz o formato antes de juntar com a de cima */
  function apaga(ed){ var r=faixa(ed); if(!r||!r.collapsed)return false; var f=folha(r.startContainer); if(!f||antesDe(f,r.startContainer,r.startOffset).replace(/\u2063/g,''))return false; if(/^T[DH]$/.test(f.tagName))return true;
    if(f.tagName==='LI'){if(f.dataset.rec)rec(f,-1);else if(f.classList.contains('tk'))f.classList.remove('tk','ok');else f=saiLista(f);poeCur(f,0);return true}
    if(/^H/.test(f.tagName)){poeCur(vira(f,document.createElement('p')),0);return true}
    if(f.closest('blockquote')){poeCur(saiCit(f),0);return true}
    var a=f.previousElementSibling; if(!a)return false; if(/^(HR|FIGURE)$/.test(a.tagName)){a.remove();poeCur(f,0);return true} if(a.tagName==='TABLE'){if(vazioF(f)&&f.nextElementSibling)f.remove();poeCur(a.rows[a.rows.length-1].lastElementChild);return true} return false }
  /* o começo da linha digitado como markdown vira o formato na hora */
  function regra(ed,f){ var r=faixa(ed); if(!r||f.tagName!=='P'&&f.tagName!=='LI')return false; var a=antesDe(f,r.startContainer,r.startOffset).replace(/\u2063/g,'').replace(/\u00a0/g,' '), m, q, ini;
    if(f.tagName==='LI'){ if((m=/^\[( |x|X)?\] $/.exec(a))&&!f.classList.contains('tk')&&f.parentNode.tagName==='UL'){corta(f,a.length);f.classList.add('tk');if(/x/i.test(m[1]||''))f.classList.add('ok');poeCur(f,0);return true} return false }
    if((m=/^(#{1,4}) $/.exec(a)))q='h'+(m[1].length+2); else if(/^[-*+] $/.test(a))q='ul'; else if((m=/^(\d+)[.)] $/.exec(a))){q='ol';ini=Number(m[1])} else if(/^\[ ?\] $/.test(a))q='tk'; else if(/^> $/.test(a))q='cit'; else return false;
    corta(f,a.length); poeCur(forma(ed,f,q,ini),0); return true }
  /* o que vem de fora entra como texto: espaço duro, quebra do Word e marca invisível viram espaço, linha ou nada */
  function cola(ed,t){ t=semZ(t).replace(/\r\n?|[\u000b\u2028\u2029]/g,'\n').replace(/\u00a0/g,' ').replace(/[\u0000-\u0002\u200b\ufeff]/g,'').replace(/^([ \t]*)[·•▪◦‣][ \t]+/gm,'$1- ').replace(/\n+$/,''); var r=faixa(ed); if(!r||!t)return; r.deleteContents(); r=faixa(ed); var f=folha(r.startContainer), o={pid:pidDe(ed)};
    if(f&&f.tagName==='PRE'){document.execCommand('insertText',false,t);return}
    if(t.indexOf('\n')<0&&!(f&&vazioF(f)&&f.tagName==='P')||f&&/^T[DH]$/.test(f.tagName)){ var x=document.createElement('span'); x.innerHTML=inl(t.replace(/\n/g,' '),o); var fr=document.createDocumentFragment(), u; while(x.firstChild)u=fr.appendChild(x.firstChild); var br=f&&vazioF(f)&&f.querySelector('br'); r.insertNode(fr); if(br)br.remove(); r=document.createRange(); r.setStartAfter(u); r.collapse(true); var s=getSelection(); s.removeAllRanges(); s.addRange(r); return }
    var b=document.createElement('div'); b.innerHTML=md(t,o); if(f&&!vazioF(f)){var f0=f; enter(ed); r=faixa(ed); f=folha(r.startContainer); if(f0!==f&&vazioF(f0))f0.remove(); else if(f0===f&&f.previousElementSibling&&vazioF(f.previousElementSibling))f.previousElementSibling.remove()} var ref=f?topo(ed,f):ed.lastElementChild, n=Array.prototype.slice.call(b.childNodes), ult=n[n.length-1], v=!f||vazioF(f);
    /* no meio de uma lista ou citação: ela se parte ali, e o que estava depois do cursor continua depois */
    if(f&&ref!==f){ var c=ref.cloneNode(false), x2=f; while(x2.parentNode!==ref)x2=x2.parentNode; delete c.dataset.raw; delete c.dataset.n; delete c.dataset.so; c.classList.remove('cdn-call'); if(ref.tagName==='OL')c.setAttribute('start',Array.prototype.indexOf.call(ref.children,x2)+(Number(ref.getAttribute('start'))||1)); while(x2){var px=x2.nextSibling;c.appendChild(x2);x2=px}
      if(v){f.remove()} n.forEach(function(e){ed.insertBefore(e,ref.nextSibling);ref=e}); if(c.children.length)ref.after(c); if(!n[0].previousSibling.children.length)n[0].previousSibling.remove() }
    else{ n.forEach(function(e){ed.insertBefore(e,ref)}); if(v&&ref&&ref.tagName==='P')ref.remove() }
    var fs=ult.matches(FOLHAS)?[ult]:ult.querySelectorAll(FOLHAS); if(fs.length)poeCur(fs[fs.length-1]); hidrata(ed) }
  function pidDe(ed){var g=P.pagina(ed.parentNode.dataset.k); return g?g.pid:null}
  /* põe um bloco pronto (tabela, desenho, linha) no lugar da linha vazia ou logo depois da linha do cursor */
  function poeBloco(ed,el){ var r=faixa(ed), f=r&&folha(r.startContainer), t=f?topo(ed,f):ed.lastElementChild; if(t)t.after(el); else ed.appendChild(el); if(t&&t.tagName==='P'&&vazioF(t))t.remove(); arruma(ed); return el }

  /* ---------- o menu da tecla / e das ligações ---------- */
  var MN=null;
  function sessPac(pid){return R.dados().sess.filter(function(s){return s.pid===pid&&s.status!=='cancelada'&&s.date<=R.TODAY}).sort(function(a,b){return a.date<b.date?1:-1})}
  function itensBarra(ed){ var l=[['Título','h3','t'],['Subtítulo','h4','t'],['Lista','ul','t'],['Tarefa de marcar','tk','t'],['Tabela','tab','t'],['Quadro de destaque','call','t'],['Data de hoje','data','s'],['Linha para separar','hr','t'],['Desenho em branco','des','d']].map(function(x){return {n:x[0],a:x[1],i:x[2]}});
    return l.concat(window.RastroQuadros.lista.map(function(q){return {n:'Modelo: '+q.n,a:'mod',m:q.id,i:'d'}}),[{n:'Ligar a uma página ou sessão',a:'lig',i:'t'}]) }
  function itensLig(pid,q,eu){ var n=P.sa(q), l=P.lista(pid).filter(function(g){return g.k!==eu}).map(function(g){return {n:g.n,a:'wl',i:g.tp}}).concat(sessPac(pid).map(function(s){return {n:P.nomeSess(s),a:'wl',i:'s'}})).filter(function(x){return P.sa(x.n).indexOf(n)>=0}).slice(0,30);
    if(q.trim()&&!l.some(function(x){return P.sa(x.n)===n}))l.push({n:'Criar a página "'+q.trim()+'"',a:'cria',v:q.trim(),i:'t'}); return l }
  /* tipo 'b' (barra) ou 'l' (ligação); ini: quantos caracteres da linha vêm antes do que se digita no filtro */
  function abreMenu(ed,tipo,ini,sinal){ fechaMenu(); var e=document.createElement('div'); e.id='cdn-mn'; e.setAttribute('role','listbox'); e.setAttribute('aria-label',tipo==='b'?'O que pôr aqui':'Ligar a'); document.body.appendChild(e); MN={ed:ed,tipo:tipo,ini:ini,sinal:sinal,ix:0,e:e,l:[]}; pintaMenu() }
  function fechaMenu(){if(MN){MN.e.remove();MN=null}}
  function filtro(){ var r=faixa(MN.ed), f=r&&folha(r.startContainer); if(!f)return null; var t=antesDe(f,r.startContainer,r.startOffset); return t.length<MN.ini||(MN.f&&MN.f!==f)?null:(MN.f=f,t.slice(MN.ini).replace(/\u2063/g,'')) }
  function pintaMenu(){ var q=filtro(); if(q===null||q.length>40||(MN.tipo==='b'&&/\s\s/.test(q))){fechaMenu();return} var n=P.sa(q), pid=pidDe(MN.ed);
    MN.l=MN.tipo==='b'?itensBarra().filter(function(x){return P.sa(x.n).split(/[\s:]+/).some(function(w,i,a){return a.slice(i).join(' ').indexOf(n)===0})||!n}):itensLig(pid,q,MN.ed.parentNode.dataset.k); if(!MN.l.length){fechaMenu();return} MN.ix=Math.min(MN.ix,MN.l.length-1);
    MN.e.innerHTML=MN.l.map(function(x,i){return '<button type="button" role="option" tabindex="-1" data-mn="'+i+'" aria-selected="'+(i===MN.ix)+'">'+ic(x.i)+'<span>'+escH(x.n)+'</span></button>'}).join('');
    var r=faixa(MN.ed).getBoundingClientRect(); if(!r.height)r=MN.f.getBoundingClientRect(); var v=window.visualViewport, alt=v?v.height+v.offsetTop:innerHeight, h=MN.e.offsetHeight, w=MN.e.offsetWidth, em=r.bottom+6+h>alt&&r.top-6-h>0;
    MN.e.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px'; MN.e.style.top=(em?r.top-6-h:Math.min(r.bottom+6,Math.max(8,alt-h-8)))+'px'; var s=MN.e.querySelector('[aria-selected="true"]'); if(s)s.scrollIntoView({block:'nearest'}) }
  function escolhe(i){ var m=MN, x=m&&m.l[i]; if(!x)return; var ed=m.ed, r=faixa(ed), f=folha(r.startContainer), fim=antesDe(f,r.startContainer,r.startOffset).length, de=m.ini-m.sinal; fechaMenu();
    if(fim>de){var c=document.createRange(); poeCur(f,de); var a=faixa(ed); c.setStart(a.startContainer,a.startOffset); poeCur(f,fim); a=faixa(ed); c.setEnd(a.startContainer,a.startOffset); c.deleteContents(); if(!f.textContent&&!f.querySelector('[data-wl]'))f.innerHTML='<br>'; poeCur(f,de)}
    faz(ed,x) }
  function faz(ed,x){ var r=faixa(ed); if(!r){ed.focus();var fs=ed.querySelectorAll(FOLHAS);poeCur(fs[fs.length-1]);r=faixa(ed)} var f=r&&folha(r.startContainer), pid=pidDe(ed), e;
    if(/^(h3|h4|ul|ol|tk|call|cit)$/.test(x.a)){var o=antesDe(f,r.startContainer,r.startOffset).length; poeCur(forma(ed,f,x.a),o)}
    else if(x.a==='tab'){e=novo('table','cdn-tab');e.innerHTML='<tbody><tr><th><br></th><th><br></th></tr><tr><td><br></td><td><br></td></tr></tbody>';poeBloco(ed,e);poeCur(e.rows[0].cells[0])}
    else if(x.a==='hr'){e=poeBloco(ed,document.createElement('hr')); if(!e.nextElementSibling||e.nextElementSibling.tagName!=='P')e.after(novo('p')); poeCur(e.nextElementSibling,0)}
    else if(x.a==='data')txt(ed,R.dmy(R.TODAY)+' ');
    else if(x.a==='lig'){txt(ed,'[['); r=faixa(ed); f=folha(r.startContainer); abreMenu(ed,'l',antesDe(f,r.startContainer,r.startOffset).length,2); return}
    else if(x.a==='wl'||x.a==='cria'){ var n=x.n; if(x.a==='cria'){R.mark(); n=P.pagina(P.cria(pid,'t',x.v)).n; R.save()} var b=document.createElement('span'); b.innerHTML=inl('[['+n+']]',{pid:pid}); var w=b.firstChild, s=document.createTextNode(' '); r=faixa(ed); r.insertNode(s); r.insertNode(w); var br=f.querySelector('br'); if(br&&br===f.lastChild)br.remove(); r=document.createRange(); r.setStart(s,1); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); lados(ed) }
    else if(x.a==='des'||x.a==='mod'){desenhoEm(ed,x.m);return}
    mudou(ed,true) }
  function txt(ed,t){var r=faixa(ed), f=folha(r.startContainer), br=f&&vazioF(f)&&f.querySelector('br'), n=document.createTextNode(t); r.insertNode(n); if(br)br.remove(); r=document.createRange(); r.setStart(n,n.length); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r)}
  /* desenho dentro do texto: cria a página de desenho, mostra a figura aqui e abre para desenhar */
  function desenhoEm(ed,m){ var pid=pidDe(ed), q=m&&window.RastroQuadros.acha(m), k; R.mark(); k=P.cria(pid,'d',q?q.n+' '+R.dm(R.TODAY):'',q?{m:m}:null); var n=P.pagina(k).n, x=document.createElement('div'); x.innerHTML=md('![['+n+']]',{pid:pid}); poeBloco(ed,x.firstChild); mudou(ed,true); hidrata(ed); R.save(); lados(ed); abreDes(k) }

  /* ---------- o campo de escrever ---------- */
  var BOT=[['ins','Inserir','Título, tarefa, tabela, data, desenho ou modelo. No texto, a tecla / faz o mesmo'],['neg','<b>N</b>','Negrito (Ctrl+B)'],['ita','<i>I</i>','Itálico (Ctrl+I)'],['dst','<mark>D</mark>','Destacar o que está selecionado'],['tk','Tarefa','Tarefa de marcar'],['nd','Desenho','Desenhar aqui, em branco ou a partir de um modelo']];
  function campo(k,ph){ var g=P.pagina(k), t=P.le(k); setTimeout(liga,0);
    return '<div class="cdn" data-k="'+k+'"><div class="cdn-bar" role="toolbar" aria-label="Escrever">'+BOT.map(function(b){return '<button type="button" class="cdn-b cdn-b-'+b[0]+'" data-cb="'+b[0]+'" title="'+b[2]+'" aria-label="'+(b[1][0]==='<'?b[2]:b[1])+'">'+b[1]+'</button>'}).join('')+'<span class="cdn-tb" hidden><button type="button" class="cdn-b" data-cb="l+">+ linha</button><button type="button" class="cdn-b" data-cb="c+">+ coluna</button><button type="button" class="cdn-b" data-cb="l-">Tirar linha</button><button type="button" class="cdn-b" data-cb="c-">Tirar coluna</button></span><span class="cdn-salvo" role="status" hidden></span></div>'
      +'<div class="cdn-esc'+(t.trim()?'':' vazio')+'" contenteditable="true" role="textbox" aria-multiline="true" spellcheck="true" data-ph="'+escH(ph||'Escreva aqui. A tecla / mostra o que dá para pôr.')+'" aria-label="'+escH(g?g.n:'Caderno')+'">'+md(t,{pid:g&&g.pid})+'</div>'
      +'<details class="cdn-dica"><summary>Como escrever aqui</summary><p>A tecla / põe título, tarefa, tabela, data, desenho ou modelo. Dois colchetes, [[, ligam a outra página ou a uma sessão. Ctrl+Z desfaz. Quem usa markdown pode digitar: # título, - lista, [ ] tarefa, **negrito**.</p></details></div>' }
  function liga(){ try{document.execCommand('defaultParagraphSeparator',false,'p')}catch(e){} document.querySelectorAll('.cdn-esc').forEach(function(ed){ if(ed._ok)return; ed._ok=1; ed._t=P.le(ed.parentNode.dataset.k); arruma(ed); vazioE(ed); ed._at=estado(ed) }); hidrata(document) }
  /* o texto mudou por fora (outra aba, Desfazer, nome trocado): o campo aberto acompanha */
  function confere(){ document.querySelectorAll('.cdn-esc').forEach(function(ed){var k=ed.parentNode.dataset.k, t=P.pagina(k)?P.le(k):null; if(t===null||!ed._ok||t===ed._t)return; var c=document.activeElement===ed?onde(ed):null; ed.innerHTML=md(t,{pid:pidDe(ed)}); ed._t=t; ed._h=null; arruma(ed); vazioE(ed); ed._at=estado(ed); if(c)volta(ed,c)}); hidrata(document) }

  document.addEventListener('beforeinput',function(ev){ var ed=edDe(ev.target); if(!ed||ev.isComposing)return; var t=ev.inputType;
    if(t==='historyUndo'||t==='historyRedo'){ev.preventDefault();desf(ed,t==='historyRedo');return}
    if(t==='insertParagraph'||(t==='insertLineBreak'&&folha(getSelection().anchorNode)&&folha(getSelection().anchorNode).tagName!=='PRE')){ev.preventDefault(); if(MN){escolhe(MN.ix);return} enter(ed); mudou(ed,true);return}
    /* arrastar texto para cá: entra só como texto, igual a colar */
    if(t==='insertFromDrop'){ev.preventDefault(); var dr=ev.getTargetRanges()[0], dt=ev.dataTransfer&&ev.dataTransfer.getData('text/plain'); if(dr&&dt){var sl=getSelection(); sl.removeAllRanges(); var nr=document.createRange(); nr.setStart(dr.startContainer,dr.startOffset); nr.collapse(true); sl.addRange(nr); cola(ed,dt); mudou(ed,true)} return}
    if(t==='deleteContentBackward'&&apaga(ed)){ev.preventDefault();mudou(ed,true)} });
  document.addEventListener('input',function(ev){ var t=ev.target; if(t.id==='pgs-q'){pintaBusca(t);return} var ed=t.classList&&t.classList.contains('cdn-esc')?t:null; if(!ed)return;
    var r=faixa(ed), f=r&&folha(r.startContainer), forte=false;
    if(f&&!ev.isComposing&&ev.inputType==='insertText'){ var a=antesDe(f,r.startContainer,r.startOffset); if(ev.data===' ')forte=regra(ed,f);
      if(!forte&&/[ *=~`_\])]/.test(ev.data||''))refaz(ed,f);
      if(!MN&&ev.data==='/'&&f.tagName!=='PRE'&&/(^|[\s\u2063\u00a0])\/$/.test(a))abreMenu(ed,'b',a.length,1);
      else if(ev.data==='['&&/\[\[$/.test(a)&&f.tagName!=='PRE')abreMenu(ed,'l',a.length,2) }
    if(MN&&MN.ed===ed)pintaMenu();
    mudou(ed,forte||/^(insertFromDrop|deleteByCut|insertReplacementText)$/.test(ev.inputType||'')) });
  document.addEventListener('paste',function(ev){ var ed=edDe(ev.target); if(!ed)return; ev.preventDefault(); var d=ev.clipboardData, t=d.getData('text/plain'); if(!t&&d.getData('text/html'))t=new DOMParser().parseFromString(d.getData('text/html').replace(/<\/(p|div|li|h\d|tr)>|<br[^>]*>/gi,'$&\n'),'text/html').body.textContent.trim(); if(!t){if(d.files&&d.files.length)R.toast('Imagem colada não fica guardada no caderno. Use um desenho.');return} cola(ed,t); mudou(ed,true) });
  document.addEventListener('drop',function(ev){var ed=edDe(ev.target); if(ed&&ev.dataTransfer&&ev.dataTransfer.files.length)ev.preventDefault()});
  document.addEventListener('keydown',function(ev){ var ed=edDe(ev.target), m=ev.ctrlKey||ev.metaKey;
    if(MN){ var n=MN.l.length; if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();ev.stopImmediatePropagation();MN.ix=(MN.ix+(ev.key==='ArrowDown'?1:n-1))%n;pintaMenu();return}
      if(ev.key==='Enter'||ev.key==='Tab'){ev.preventDefault();ev.stopImmediatePropagation();escolhe(MN.ix);return} if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();fechaMenu();return} }
    if(ev.key==='Enter'&&ev.target.dataset&&ev.target.dataset.wl){ev.preventDefault();segue(ev.target);return}
    if(!ed)return;
    if(m&&!ev.altKey&&/^[zy]$/i.test(ev.key)){ev.preventDefault();ev.stopImmediatePropagation();desf(ed,/y/i.test(ev.key)||ev.shiftKey);return}
    if(m&&/^[bi]$/i.test(ev.key)){ev.preventDefault();document.execCommand(/b/i.test(ev.key)?'bold':'italic');mudou(ed,true);return}
    var r=faixa(ed), f=r&&folha(r.startContainer); if(!f)return;
    if(m&&ev.key==='Enter'&&f.classList.contains('tk')){ev.preventDefault();f.classList.toggle('ok');mudou(ed,true);return}
    if(ev.key==='Tab'&&f.tagName==='LI'&&!(ev.shiftKey&&!f.dataset.rec)){ev.preventDefault();rec(f,ev.shiftKey?-1:1);mudou(ed,true);return}
    if(ev.key==='Tab'&&/^T[DH]$/.test(f.tagName)){ var c=Array.prototype.slice.call(f.closest('table').querySelectorAll('td,th')), i=c.indexOf(f)+(ev.shiftKey?-1:1); if(i<0)return; ev.preventDefault(); if(i>=c.length){poeCur(linhaT(f.parentNode).cells[0]);mudou(ed,true)} else poeCur(c[i]) } },true);
  document.addEventListener('selectionchange',function(){ var s=getSelection(), ed=s.rangeCount&&edDe(s.anchorNode), f=ed&&folha(s.anchorNode), tb=ed&&ed.parentNode.querySelector('.cdn-tb'); if(tb){var on=!!(f&&/^T[DH]$/.test(f.tagName)); if(tb.hidden===on)tb.hidden=!on} if(MN&&(!ed||ed!==MN.ed))fechaMenu() });
  addEventListener('scroll',function(ev){if(MN&&!(MN.e===ev.target))fechaMenu()},true);
  /* os botões não tiram o cursor do texto */
  document.addEventListener('pointerdown',function(ev){ if(ev.target.closest&&ev.target.closest('.cdn-bar [data-cb],#cdn-mn'))ev.preventDefault(); else if(MN)fechaMenu() });
  document.addEventListener('mousedown',function(ev){if(ev.target.closest&&ev.target.closest('.cdn-bar [data-cb],#cdn-mn'))ev.preventDefault()});
  document.addEventListener('click',function(ev){ var t=ev.target; if(!t.closest)return; var b=t.closest('[data-mn]'); if(b){escolhe(Number(b.dataset.mn));return}
    if((b=t.closest('.cdn-bar [data-cb]'))){botao(b);return}
    if((b=t.closest('[data-wl]'))){ev.preventDefault();segue(b);return}
    if((b=t.closest('.cdn-fig'))){var g=P.acha(b.dataset.pg,pidN(b)); if(g&&g.k&&!b.closest('#mo')){if(g.tira){R.toast('Este desenho saiu do caderno. Ele está em "Tiradas do caderno".');return} g.tp==='d'?abreDes(g.k):abre(g.k,b)} return}
    var ed=edDe(t); if(!ed)return; if((b=t.closest('a.cdn-a'))){ev.preventDefault();window.open(b.href,'_blank','noopener,noreferrer');return}
    b=t.closest('li.tk'); if(b&&ev.clientX-b.getBoundingClientRect().left<30){b.classList.toggle('ok');mudou(ed,true)} });
  function botao(b){ var ed=b.closest('.cdn').querySelector('.cdn-esc'), q=b.dataset.cb, r=faixa(ed), f; if(!r||document.activeElement!==ed){ed.focus(); if(!faixa(ed)||!r){var fs=ed.querySelectorAll(FOLHAS); poeCur(fs[fs.length-1])} r=faixa(ed)} f=r&&folha(r.startContainer); if(!f)return;
    if(q==='ins'){var n=antesDe(f,r.startContainer,r.startOffset).length; abreMenu(ed,'b',n,0);return}
    if(q==='neg'||q==='ita')document.execCommand(q==='neg'?'bold':'italic');
    else if(q==='dst'){ var m=(r.startContainer.nodeType===3?r.startContainer.parentNode:r.startContainer).closest('mark'); if(m){while(m.firstChild)m.parentNode.insertBefore(m.firstChild,m);m.remove()} else{ if(r.collapsed||folha(r.endContainer)!==f){R.toast('Selecione um trecho de uma linha para destacar.');return} m=document.createElement('mark'); m.appendChild(r.extractContents()); r.insertNode(m) } }
    else if(q==='tk'){var o=antesDe(f,r.startContainer,r.startOffset).length; poeCur(forma(ed,f,'tk'),o)}
    else if(q==='nd'){NOVA={pid:pidDe(ed),k:ed.parentNode.dataset.k,c:onde(ed)};mNova(true);return}
    else if(/^T[DH]$/.test(f.tagName)){ var tr=f.parentNode, tab=f.closest('table'), ci=f.cellIndex;
      if(q==='l+')poeCur(linhaT(tr).cells[ci]); else if(q==='c+'){Array.prototype.forEach.call(tab.rows,function(l,i){l.cells[ci].after(novo(i?'td':'th'))});poeCur(tr.cells[ci+1])}
      else if(q==='l-'){ if(tab.rows.length<=2||!tr.rowIndex){if(tab.rows.length>2){R.toast('A primeira linha é o cabeçalho.');return} var p=novo('p');tab.replaceWith(p);poeCur(p)} else{var v=tr.nextElementSibling||tr.previousElementSibling;tr.remove();poeCur(v.cells[ci])} }
      else if(q==='c-'){ if(tr.cells.length<2){var p2=novo('p');tab.replaceWith(p2);poeCur(p2)} else{Array.prototype.forEach.call(tab.rows,function(l){l.cells[ci].remove()});poeCur(tr.cells[Math.max(0,ci-1)])} } }
    mudou(ed,true) }

  /* ---------- seguir uma ligação ---------- */
  function pidN(n){var c=n.closest('[data-k]')||n.closest('.pgs'), g=c&&c.dataset.k&&P.pagina(c.dataset.k), q=n.closest('.pgs'); return g?g.pid:q?Number(q.dataset.pid):null}
  function segue(a){ var pid=pidN(a), g=P.acha(a.dataset.wl,pid);
    if(!g){ if(pid==null)return; R.mark(); var k=P.cria(pid,'t',a.dataset.wl); R.save(); abre(k,a); R.toastU('Página criada.'); return}
    if(g.q==='pac'){ if(document.getElementById('ss')){R.toast('Esta ligação abre a ficha de outro paciente. Saia da sessão antes.');return} solta(); R.UI.pid=g.pid; R.UI.ptab='resumo'; R.go('app-pacientes',true); return}
    if(g.tira){R.toast('Esta página saiu do caderno. Ela está em "Tiradas do caderno".');return}
    abre(g.k,a) }

  /* ---------- o caderno: lista de páginas e a página aberta ---------- */
  function st(pid){return ST[pid]||(ST[pid]={k:'cad:'+pid,ver:P.lista(pid).length+P.sessoes(pid).length>1?'lista':'pagina',q:''})}
  function atual(pid){var s=st(pid), g=P.pagina(s.k); if(!g||g.pid!==pid||g.tira)s.k='cad:'+pid; return s.k}
  function quandoT(d){return !d?'':d===R.TODAY?'hoje':R.dm(d)+(d.slice(0,4)===R.TODAY.slice(0,4)?'':'/'+d.slice(0,4))}
  function itemH(g,k,tr){ var d=g.mx||g.em; return '<li><button type="button" class="pgs-i" data-act="pg-abre" data-k="'+g.k+'"'+(g.k===k?' aria-current="true"':'')+'>'+icG(g)+'<span><b>'+escH(g.n)+'</b>'+(tr?'<small>'+tr+'</small>':'')+'</span>'+(!tr&&g.q!=='obs'&&d?'<small class="pgs-d">'+quandoT(d)+'</small>':'')+'</button></li>' }
  function listaH(p){ var s=st(p.id), k=atual(p.id), q=s.q.trim(); if(q){ var r=P.busca(p.id,q); return r.length?'<ul class="pgs-ul">'+r.map(function(x){return itemH(x.g,k,x.tr?(x.des?'No desenho: ':'')+escH(x.tr[0])+'<mark>'+escH(x.tr[1])+'</mark>'+escH(x.tr[2]):'No nome')}).join('')+'</ul>':'<p class="pgs-v">Nada com "'+escH(q)+'" neste caderno.</p>'}
    var l=P.lista(p.id), ss=P.sessoes(p.id), t=P.lista(p.id,true), n=s.tudo?ss.length:6;
    return '<ul class="pgs-ul">'+l.map(function(g){return itemH(g,k)}).join('')+'</ul>'+(ss.length?'<h4 class="pgs-g">Notas das sessões</h4><ul class="pgs-ul">'+ss.slice(0,n).map(function(g){return itemH(g,k)}).join('')+'</ul>'+(ss.length>n?'<button class="link pgs-m" data-act="pg-tudo">Ver as '+ss.length+'</button>':''):'')
      +(t.length?'<details class="pgs-t"><summary>Tiradas do caderno ('+t.length+')</summary><ul class="pgs-ul">'+t.map(function(g){return '<li class="pgs-r">'+icG(g)+'<span>'+escH(g.n)+'</span><button class="link" data-act="pg-volta" data-k="'+g.k+'" aria-label="Pôr de volta: '+escH(g.n)+'">Pôr de volta</button></li>'}).join('')+'</ul></details>':'') }
  function ladosH(g){ var c=P.citadas(g.k); return c.length?'<p>Citada em '+un(c.map(function(x){return '<button class="link" data-act="pg-abre" data-k="'+x.k+'">'+escH(x.n)+'</button>'}))+'.</p>':'' }
  function versH(g){ var v=g.tp==='d'?window.RastroLousa.versoes(g.k):P.versoes(g.k); if(!v.length)return ''; return '<details class="cdn-hist"><summary>Versões guardadas ('+v.length+')</summary>'+v.map(function(x,i){return {x:x,i:i}}).reverse().map(function(y){return '<section class="cdn-sess"><h4>Como estava em '+R.dmy(y.x.em)+' <button class="link" data-act="pg-versao" data-k="'+g.k+'" data-i="'+y.i+'">Voltar a esta</button></h4>'+(g.tp==='d'?'<p class="muted">'+escH(window.RastroLousa.desempacota(y.x.d).e.length+' formas no desenho')+'</p>':'<div class="cdn-ler">'+md(y.x.t,{pid:g.pid})+'</div>')+'</section>'}).join('')+'</details>' }
  function paginaH(p,ss){ var k=atual(p.id), g=P.pagina(k), q=p.nome.split(' ')[0], mx=g.q==='pg';
    var h='<header class="pgs-c"><button class="pgs-b" data-act="pg-lista"><span aria-hidden="true">←</span> Páginas</button>'+(g.q==='obs'?'<h4 class="pgs-n">'+escH(g.n)+'</h4>':'<input class="pgs-n" data-pgn="'+k+'" value="'+escH(g.n)+'" aria-label="Nome da página" maxlength="90" autocomplete="off" spellcheck="false">')
      +'<div class="pgs-ac"><button class="btn sm" data-act="pg-mostra" data-k="'+k+'" title="Só esta página, sem as anotações em volta">Mostrar ao paciente</button><details class="mais"><summary class="btn sm" aria-label="Mais opções da página">…</summary><div class="mais-m"><button data-act="pg-img" data-k="'+k+'">Baixar como imagem</button>'+(g.q==='obs'?(ss?'':'<button data-act="pg-pront" data-k="'+k+'">Abrir o registro no prontuário</button>'):'<button data-act="pg-move" data-k="'+k+'" data-n="-1">Subir na lista</button><button data-act="pg-move" data-k="'+k+'" data-n="1">Descer na lista</button>')+(mx?'<button data-act="pg-tira" data-k="'+k+'" class="c-bad">Tirar do caderno</button>':'')+'</div></details></div>'
      +(mx?'<p class="pgs-e">Criada '+(g.em===R.TODAY?'hoje':'em '+R.dmy(g.em))+(g.mx&&g.mx!==g.em?', mudada '+(g.mx===R.TODAY?'hoje':'em '+R.dmy(g.mx)):'')+'.</p>':'')+'</header>';
    if(g.tp==='d')h+='<button type="button" class="pgs-des" data-act="pg-desenha" data-k="'+k+'" aria-label="Abrir o desenho '+escH(g.n)+'"><span class="cdn-fig" data-pg="'+escH(g.n)+'" data-fk="'+k+'"></span></button><div class="btnrow"><button class="btn sm" data-act="pg-desenha" data-k="'+k+'">Abrir para desenhar</button></div>';
    else h+=campo(k,g.q==='cad'?'Hipóteses, lembretes, o que observar nas próximas sessões. A tecla / mostra o que dá para pôr.':g.q==='obs'?'Notas desta sessão.':'');
    return h+'<footer class="pgs-f"><div class="pgs-cit">'+ladosH(g)+'</div>'+versH(g)+'</footer>' }
  function mioloH(p,ss){ var s=st(p.id); return '<div class="pgs-l"><div class="pgs-top"><input type="search" id="pgs-q" placeholder="Buscar nas páginas" aria-label="Buscar nas páginas, também no texto dos desenhos" value="'+escH(s.q)+'" autocomplete="off"><button class="btn sm" data-act="pg-novaj" data-pid="'+p.id+'">Nova página</button></div><nav class="pgs-nav" aria-label="Páginas do caderno">'+listaH(p)+'</nav></div><div class="pgs-p" data-k="'+atual(p.id)+'">'+paginaH(p,ss)+'</div>' }
  var SIG='Registro documental: sigiloso, só seu, guardado pelo mesmo prazo do prontuário. Não entra no prontuário que o paciente pode pedir.';
  function caderno(p,ss){ setTimeout(liga,0); return '<div class="pgs'+(ss?' pgs-ss':'')+'" data-pid="'+p.id+'" data-ver="'+st(p.id).ver+'">'+mioloH(p,ss)+'</div>'+(ss?'<p class="pgs-sig">'+SIG+'</p>':'') }
  function repinta(){ solta(); document.querySelectorAll('.pgs').forEach(function(e){var p=R.pac(Number(e.dataset.pid)); if(!p)return; e.dataset.ver=st(p.id).ver; e.innerHTML=mioloH(p,e.classList.contains('pgs-ss'))}); liga() }
  function pintaBusca(i){var e=i.closest('.pgs'), p=R.pac(Number(e.dataset.pid)); st(p.id).q=i.value; e.querySelector('.pgs-nav').innerHTML=listaH(p)}
  /* a lista e o "Citada em" acompanham o que muda enquanto se escreve, sem tocar no texto */
  function lados(n){var e=n&&n.closest?n.closest('.pgs'):null; (e?[e]:document.querySelectorAll('.pgs')).forEach(function(e){var p=R.pac(Number(e.dataset.pid)); e.querySelector('.pgs-nav').innerHTML=listaH(p); var g=P.pagina(atual(p.id)), c=e.querySelector('.pgs-cit'); if(c&&g)c.innerHTML=ladosH(g)})}
  function abre(k,n){ var g=P.pagina(k); if(!g)return; var s=st(g.pid); s.k=k; s.ver='pagina'; if(document.getElementById('ss')&&!document.querySelector('#ss .pgs')&&window.RastroSessao.caderno){window.RastroSessao.caderno();return}
    if(!document.querySelector('.pgs')){R.UI.pid=g.pid;R.UI.ptab='caderno';R.go('app-pacientes',true);return} repinta(); var c=document.querySelector('.pgs .pgs-c'); if(c&&c.getBoundingClientRect().top<0)c.scrollIntoView({block:'start'}) }
  /* aba Caderno da ficha */
  function ficha(p){ return '<div class="panel cdn-ficha"><h3>Caderno de '+escH(p.nome.split(' ')[0])+'<small>'+SIG+'<span> Nada escrito aqui se perde: o texto de cada dia fica nas versões guardadas, e página tirada pode voltar.</span></small></h3>'+caderno(p,false)+'</div>' }

  /* ---------- figuras dentro do texto ---------- */
  function hidrata(raiz){ raiz.querySelectorAll('.cdn-fig').forEach(function(f){ var g=f.dataset.fk?P.pagina(f.dataset.fk):P.acha(f.dataset.pg,pidN(f)), L=window.RastroLousa;
      if(!g||g.q==='pac'){f.innerHTML='<span class="cdn-fv">Não achei a página "'+escH(f.dataset.pg)+'" neste caderno.</span>';return}
      if(g.tp==='t'||g.tira){f.innerHTML='<span class="cdn-fv">'+(g.tira?'O desenho "'+escH(g.n)+'" saiu do caderno.':'Página: '+escH(g.n))+'</span>';return}
      if(L.vazia(g.k)){f.innerHTML='<span class="cdn-fv">'+escH(g.n)+': vazio. Toque para desenhar.</span>';return}
      if(!f.querySelector('img'))f.innerHTML='<span class="cdn-fv">Abrindo a figura…</span>';
      L.figura(g.k).then(function(x){ if(!x||!f.isConnected)return; if(!x.src)x.src=x.u.indexOf('data:')===0?blobDe(x.u):x.u; var i=f.querySelector('img'); if(i&&i.getAttribute('src')===x.src)return; f.innerHTML='<img src="'+x.src+'" width="'+x.w+'" height="'+x.h2+'" alt="'+escH('Desenho '+g.n+'. '+L.texto(g.k).replace(/\s+/g,' ').slice(0,300))+'">'+(f.dataset.fk?'':'<span class="cdn-fl">'+escH(g.n)+'</span>')+(x.velha?'<span class="cdn-fv">Esta é a figura de antes da última mudança.</span>':'') })
        .catch(function(){if(f.isConnected)f.innerHTML='<span class="cdn-fv">'+escH(g.n)+': o desenho está guardado, mas a figura não abriu.</span>'}) }) }
  function blobDe(u){var b=atob(u.split(',')[1]), a=new Uint8Array(b.length), i; for(i=0;i<b.length;i++)a[i]=b.charCodeAt(i); return URL.createObjectURL(new Blob([a],{type:'image/png'}))}

  /* ---------- desenhar: no meio do modo sessão, ou em tela cheia na ficha e no celular ---------- */
  var FO=null, HREF='';
  /* a barra de cima do desenho no modo sessão: trocar de desenho, criar e mostrar */
  function barraDes(pid,k){ var g=P.pagina(k), l=P.lista(pid).filter(function(x){return x.tp==='d'}); if(!l.some(function(x){return x.k===k}))l.unshift(g);
    return '<div class="lz-b"><select data-lz aria-label="Qual desenho">'+l.map(function(x){return '<option value="'+x.k+'"'+(x.k===k?' selected':'')+'>'+escH(x.n)+'</option>'}).join('')+'</select><button class="btn sm" data-act="pg-novod" data-pid="'+pid+'">Novo ou modelo</button><span class="cdn-salvo" role="status" hidden></span><button class="btn sm" data-act="pg-mostra" data-t="1" data-k="'+k+'" title="Só o desenho, na tela inteira">Tela cheia</button></div>' }
  document.addEventListener('change',function(ev){if(ev.target.matches&&ev.target.matches('select[data-lz]'))abreDes(ev.target.value)});
  function abreDes(k){ solta(); fechaMenu(); var g=P.pagina(k), era=vendo(); if(!g)return; if(era){if(window.RastroLousa.aberta()===k)return; para()} if(document.getElementById('ss')&&innerWidth>900&&window.RastroSessao.desenho){window.RastroSessao.desenho(k);if(era)trocou(k);return}
    if(document.getElementById('lz-f'))fechaDes(true); FO=document.activeElement; HREF=location.href; var e=document.createElement('div'); e.id='lz-f'; e.setAttribute('role','dialog'); e.setAttribute('aria-modal','true'); e.setAttribute('aria-label','Desenho '+g.n);
    e.innerHTML='<header class="lz-b"><button class="btn sm" data-act="pg-des-sai"><span aria-hidden="true">←</span> Voltar</button><h2>'+escH(g.n)+'</h2><span class="cdn-salvo" role="status" hidden></span><button class="btn sm" data-act="pg-mostra" data-k="'+k+'">Mostrar ao paciente</button></header><div class="lz-m"></div>';
    document.body.appendChild(e); e.addEventListener('keydown',function(ev){ev.stopPropagation()}); document.documentElement.classList.add('lz-on'); e._in=['app','ss'].map(function(i){var x=document.getElementById(i), v=x&&x.inert; if(x)x.inert=true; return [x,v]});
    window.RastroLousa.abre(e.querySelector('.lz-m'),g.pid,k,{fora:e}); if(era)trocou(k); e.querySelector('button').focus({preventScroll:true}) }
  function fechaDes(so){ var e=document.getElementById('lz-f'); if(!e)return; window.RastroLousa.fecha(); e._in.forEach(function(x){if(x[0])x[0].inert=x[1]}); e.remove(); document.documentElement.classList.remove('lz-on'); if(so)return; atualiza(); if(FO&&FO.isConnected)FO.focus({preventScroll:true}) }
  /* depois de desenhar: a figura e a lista se refazem; o texto que está sendo escrito não é tocado */
  function atualiza(){hidrata(document);lados()}

  /* ---------- mostrar ao paciente ----------
     Com a chamada própria aberta, js/chamada.js envia o que pega() devolve: um canvas só com a página. Sem ela (Meet), a
     página ocupa a aba inteira e quem usa compartilha a aba. */
  var MO=null, MV=null; /* MO: a tela de mostrar aberta. MV: {k,f}, o que mandamos para a chamada */
  function CH(){var C=window.RastroChamada; return C&&C.mostra&&C.paraMostrar&&C.mostrando&&C.estado()!=='fora'?C:null}
  function ligada(){var C=CH(); return !!C&&C.estado()==='ligada'}
  function vendo(){var C=CH(); return C?C.mostrando()||'':''}
  function para(){var C=CH(); MV=null; if(C&&C.mostrando())C.paraMostrar()}
  function envia(k,f){ if(!ligada()||!f())return false; if(CH().mostra(f,P.pagina(k).n)!==true)return false; MV={k:k,f:f}; return true }
  /* o desenho aberto, onde quer que ele esteja na tela. O último quadro só vale enquanto o mesmo desenho reabre (ao passar
     para a tela cheia e voltar). Fechado, trocado ou apagado, a exibição acaba na hora e o paciente volta para a câmera */
  function pegaD(k){ var c=document.createElement('canvas'), tem=false, t=0; return function f(){ if(window.RastroLousa.tela(k,c)){tem=true;t=0;return c} if(!tem)return null; t=t||performance.now(); if(window.RastroLousa.aberta()===k&&performance.now()-t<5000)return c; if(MV&&MV.f===f)setTimeout(function(){if(MV&&MV.f===f)para()},0); return null} }
  /* texto: 720 por 900 com letra de 32, para dar para ler num celular em pé; só o pedaço que está à vista */
  var MW=720, MH=900, CSSM='.f{width:720px;min-height:900px;padding:44px 44px 90px;font-size:32px;line-height:1.5;overflow-wrap:anywhere}h2{font-size:46px;margin-bottom:24px}h3{font-size:40px}h4{font-size:36px}h5,h6{font-size:32px}p{min-height:1.5em}ul,ol{padding-left:42px}li{margin-left:calc(var(--rec,0)*36px)}li.tk::before{left:-40px;top:11px;width:26px;height:26px;border-width:3px}';
  function pegaT(rola,x){ var c=document.createElement('canvas'), q=c.getContext('2d'), em=-1; c.width=MW; c.height=MH; return function(){ if(!rola.isConnected)return null; var y=Math.max(0,Math.round(rola.scrollTop)); if(y!==em){em=y; q.fillStyle='#fff'; q.fillRect(0,0,MW,MH); q.drawImage(x.i,0,-y,x.w,x.h)} return c} }
  function mostra(k,so){ var g=P.pagina(k); if(!g||MO)return; solta(); fechaMenu(); var L=window.RastroLousa, C=CH(), e=document.createElement('div'), o=document.getElementById('lz-f'), dv=g.tp==='d'; MO={k:k,tit:document.title,foco:document.activeElement,antes:L.onde(),ch:!!C}; if(!o)HREF=location.href;
    e.id='mo'; e.setAttribute('role','dialog'); e.setAttribute('aria-modal','true'); e.setAttribute('aria-label','Página para mostrar ao paciente'); e.dataset.k=k; e.addEventListener('keydown',function(ev){ev.stopPropagation()});
    if(C){ mostraC(e,g,so); return }
    e.innerHTML=(dv?'<div class="mo-d"></div>':'<div class="mo-r" tabindex="0"><article class="mo-t cdn-ler">'+(g.q==='pg'?'<h2>'+escH(g.n)+'</h2>':'')+md(P.le(k),{pid:g.pid,limpo:true})+'</article></div>')+'<p class="mo-av" role="status">Agora compartilhe esta aba. Só esta página aparece.</p><button class="btn sm mo-s" data-act="mo-sai">Sair</button>';
    document.body.appendChild(e); document.documentElement.classList.add('mo-on'); document.title='Easy Psico'; setTimeout(function(){var a=e.querySelector('.mo-av'); if(a)a.remove()},7000);
    try{var d=document.documentElement; if(d.requestFullscreen)d.requestFullscreen({navigationUI:'hide'}).catch(function(){})}catch(x){}
    if(dv)L.abre(e.querySelector('.mo-d'),g.pid,k,{}); else hidrata(e); e.querySelector('.mo-s').focus({preventScroll:true}) }
  /* com a chamada própria: a tela é só de quem usa; em cima, sempre dito, se o paciente está vendo ou não.
     so: só abriu em tela cheia; continua mostrando se já mostrava, e não começa sozinho */
  function mostraC(e,g,so){ var L=window.RastroLousa, k=g.k, dv=g.tp==='d', m=MO; m.ja=!!vendo()&&L.aberta()===k; m.quer=!so||m.ja; m.f=dv?pegaD(k):null; if(dv&&m.ja)envia(k,m.f);
    e.className='mo-c'; e.innerHTML='<header class="lz-b"><button class="btn sm" data-act="mo-sai"><span aria-hidden="true">←</span> Voltar</button><p class="mo-st" role="status"></p><button class="btn sm pri" data-act="mo-envia" hidden></button></header>'+(dv?'<div class="mo-d"></div>':'<div class="mo-p"><div class="mo-q" tabindex="0" role="document" aria-label="'+escH(g.n)+'"><div class="mo-h"></div></div></div>')+'<video class="mo-v" muted autoplay playsinline hidden aria-label="Vídeo do paciente"></video>';
    document.body.appendChild(e); e.querySelector('.mo-v').muted=true; m._in=['app','ss','lz-f'].map(function(i){var x=document.getElementById(i), v=x&&x.inert; if(x)x.inert=true; return [x,v]}); document.documentElement.classList.add('lz-on');
    if(dv)L.abre(e.querySelector('.mo-d'),g.pid,k,{}); else{ var q=e.querySelector('.mo-q'); mede(); folhaI(k,CSSI+CSSM,e.querySelector('.mo-h')).then(function(x){if(MO===m)m.f=pegaT(q,x)}).catch(function(){if(MO===m){m.quer=false;m.erro=true}}) }
    m.t=setInterval(anda,250); anda(); e.querySelector('button').focus({preventScroll:true}) }
  function mede(){ var p=document.querySelector('#mo .mo-p'); if(p){var s=Math.min((p.clientWidth-16)/MW,(p.clientHeight-16)/MH,1.2), q=p.firstChild; q.style.transform='translate(-50%,-50%) scale('+s+')'} }
  addEventListener('resize',mede);
  function anda(){ var m=MO, e=document.getElementById('mo'); if(!m||!e)return; var C=CH(), li=ligada(), o=P.pagina(m.k).tp==='d'?'este desenho':'esta página';
    if(m.quer&&li&&m.f&&m.f()){m.quer=false; if(!(MV&&MV.f===m.f&&vendo()))m.erro=!envia(m.k,m.f)}
    var v=!!(MV&&MV.f===m.f&&vendo()), t=!C?'A chamada terminou.':!li?'O paciente não está na chamada agora.':v?'O paciente está vendo '+o+'.':m.quer?'Preparando para mostrar.':m.erro?'Não deu para mostrar. Tente de novo.':'Só você está vendo.';
    var s=e.querySelector('.mo-st'), b=e.querySelector('[data-act="mo-envia"]'), r=v?'Parar de mostrar':'Mostrar ao paciente', w=e.querySelector('.mo-v'), rm=C&&C.remoto&&C.remoto(), cam=!!rm&&rm.getVideoTracks().some(function(x){return x.readyState==='live'&&!x.muted});
    if(s.textContent!==t){s.textContent=t; s.classList.toggle('on',v)} if(b.textContent!==r){b.textContent=r; b.classList.toggle('pri',!v)} b.hidden=!li; b.disabled=!!m.quer; m.v=v;
    if(w.srcObject!==(rm||null))w.srcObject=rm||null; w.hidden=!cam }
  ACT['mo-envia']=function(){ var m=MO; if(!m)return; if(m.v){para();m.ja=false} else{m.erro=false;m.quer=true} anda() };
  function sai(ja){ if(!MO)return; var e=document.getElementById('mo'), b=e.querySelector('.mo-s'), m=MO, L=window.RastroLousa, dv=P.pagina(m.k).tp==='d', volta=dv&&m.antes&&m.antes.el.isConnected;
    /* ao sair, as anotações voltam para a tela: dá tempo de parar de compartilhar */
    if(!m.ch&&!ja&&!b.dataset.c){b.dataset.c=1; b.textContent='Pare de compartilhar e toque de novo'; setTimeout(function(){if(b.isConnected){delete b.dataset.c;b.textContent='Sair'}},6000); return}
    var parou=false; if(m.ch){ clearInterval(m.t); if(m.v&&!(m.ja&&volta&&m.antes.k===m.k)){para();parou=true} m._in.forEach(function(x){if(x[0])x[0].inert=x[1]}); if(!document.getElementById('lz-f'))document.documentElement.classList.remove('lz-on') }
    MO=null; if(dv)L.fecha(); e.remove(); document.documentElement.classList.remove('mo-on'); document.title=m.tit; if(!m.ch&&document.fullscreenElement)document.exitFullscreen().catch(function(){});
    if(volta)L.abre(m.antes.el,m.antes.pid,m.antes.k,m.antes.op); atualiza(); if(m.foco&&m.foco.isConnected)m.foco.focus({preventScroll:true}); if(parou)R.toast('O paciente voltou para a câmera.') }
  /* trocou de desenho com o paciente vendo: ele volta para a câmera, a tela diz isso e oferece mostrar o novo */
  function trocou(k){ var c=document.querySelector('#ss-lousa .lz-c,#lz-f .lz-c'); if(!c)return; var a=document.createElement('div'); a.className='lz-tr'; a.innerHTML='<p role="status">O paciente voltou para a câmera e não vê este desenho.</p><button class="btn sm pri" data-act="pg-tr" data-k="'+k+'">Mostrar este</button><button class="btn sm" data-act="pg-trn">Agora não</button>'; c.before(a) }
  ACT['pg-trn']=function(b){b.closest('.lz-tr').remove()};
  ACT['pg-tr']=function(b){ var k=b.dataset.k, a=b.closest('.lz-tr'), f, n=0; if(document.getElementById('lz-f')){a.remove();mostra(k);return} b.disabled=true; f=pegaD(k);
    (function vai(){ if(!a.isConnected)return; if(envia(k,f)){a.remove();R.toast('O paciente está vendo "'+P.pagina(k).n+'".');return} if(++n<60&&ligada()&&!f()){setTimeout(vai,250);return} b.disabled=false; a.firstChild.textContent=ligada()?'Não deu para mostrar. Tente de novo.':'O paciente não está na chamada agora.' })() };
  /* antes de todos: com estas telas abertas, Ctrl+K não abre a busca de pacientes por cima, e Esc e Voltar são delas */
  addEventListener('keydown',function(ev){ var lz=document.getElementById('lz-f'); if(!MO&&!lz)return; if((ev.ctrlKey||ev.metaKey)&&/^k$/i.test(ev.key)){ev.preventDefault();ev.stopImmediatePropagation();return}
    if(ev.key==='Escape'&&!(ev.target.closest&&ev.target.closest('.excalidraw'))){ev.preventDefault();ev.stopImmediatePropagation(); if(MO)sai(); else if(!R.UI.modal)fechaDes()} },true);
  addEventListener('popstate',function(ev){ if(!MO&&!document.getElementById('lz-f'))return; ev.stopImmediatePropagation(); try{history.pushState(history.state,'',HREF)}catch(e){} if(MO)sai(); else fechaDes() },true);

  /* ---------- a página como imagem ---------- */
  var CSSI='*{box-sizing:border-box;margin:0}.f{width:900px;padding:48px 56px;background:#fff;color:#1B2B52;font:400 20px/1.6 "Segoe UI",Roboto,Helvetica,Arial,sans-serif}h2{font-size:34px;line-height:1.2;margin:0 0 20px}h3{font-size:28px;margin:22px 0 8px}h4{font-size:24px;margin:18px 0 6px}h5,h6{font-size:20px;margin:14px 0 4px}p{min-height:1.6em}p,li,h3,h4,h5,h6,td,th{white-space:pre-wrap}ul,ol{padding-left:28px}li{margin:3px 0 3px calc(var(--rec,0)*28px)}li.tk{list-style:none;position:relative}li.tk::before{content:"";position:absolute;left:-28px;top:7px;width:17px;height:17px;border:2px solid #4069B5;border-radius:5px}li.tk.ok::before{background:#4069B5}li.tk.ok{color:#4F5D84;text-decoration:line-through}blockquote{margin:10px 0;padding:4px 18px;border-left:4px solid #AFBEDF;color:#4F5D84}.cdn-call{border:0;border-radius:12px;padding:14px 18px;background:#E9F0FC;color:#1B2B52}.cdn-call::before{content:attr(data-tit);display:block;font-weight:700;color:#2F5093}hr{border:0;border-top:2px solid #D3DDF1;margin:18px 0}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #AFBEDF;padding:8px 12px;text-align:left;vertical-align:top}th{background:#F3F7FF}mark{background:#FFE8A3;color:inherit}pre,code{font-family:Consolas,monospace;font-size:.92em;white-space:pre-wrap}figure{margin:14px 0}figure img{max-width:100%;height:auto;display:block}.cdn-tag,.cdn-oc{color:#2F5093}';
  /* monta a página em el (à parte do resto da tela, por shadow DOM) e devolve a mesma página como imagem: {i,w,h} */
  function folhaI(k,css,el){ var g=P.pagina(k), sh=el.attachShadow({mode:'open'}); sh.innerHTML='<style>'+css+'</style><div class="f">'+(g.q==='pg'?'<h2>'+escH(g.n)+'</h2>':'')+md(P.le(k),{pid:g.pid,limpo:true})+'</div>'; var f=sh.querySelector('.f');
    var figs=Array.prototype.map.call(f.querySelectorAll('figure'),function(x){var d=P.acha(x.dataset.pg,g.pid); return (d&&d.tp==='d'&&!d.tira?window.RastroLousa.imagem(g.pid,d.k):Promise.resolve(null)).then(function(u){ if(!u){x.remove();return} var i=new Image(); i.src=u; x.textContent=''; x.appendChild(i); return i.decode().catch(function(){})})});
    return Promise.all(figs).then(function(){ var w=f.offsetWidth, h=f.offsetHeight+1, x=new XMLSerializer().serializeToString(f), i=new Image();
      i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%"><style xmlns="http://www.w3.org/1999/xhtml">'+css+'</style>'+x+'</foreignObject></svg>'); return i.decode().then(function(){return {i:i,w:w,h:h}}) }) }
  function figura(k){ var g=P.pagina(k); if(!g||g.tp!=='t'||!P.le(k).trim())return Promise.resolve(null); var e=document.createElement('div'); e.style.cssText='position:fixed;left:-20000px;top:0;visibility:hidden'; document.body.appendChild(e);
    return folhaI(k,CSSI,e).then(function(x){ var s=Math.min(2,12000/x.h), c=document.createElement('canvas'), q=c.getContext('2d'); c.width=Math.round(x.w*s); c.height=Math.round(x.h*s); q.fillStyle='#fff'; q.fillRect(0,0,c.width,c.height); q.drawImage(x.i,0,0,c.width,c.height); return c.toDataURL('image/png') })
      .then(function(u){e.remove();return u},function(x){e.remove();throw x}) }

  /* ---------- nova página ---------- */
  var NOVA=null;
  function mNova(so){ var Q=window.RastroQuadros; R.openModal({k:'cx',html:function(){return R.hdr(so?(NOVA&&NOVA.des?'Novo desenho':'Desenhar aqui'):'Nova página',so&&!(NOVA&&NOVA.des)?'O desenho vira uma página do caderno e a figura aparece no texto.':'')+'<section class="pgs-j"><div class="pgs-j2">'+(so?'':'<button data-act="pg-nova" data-tp="t">'+ic('t')+'<b>Texto</b><small>Com desenhos no meio, se quiser</small></button>')+'<button data-act="pg-nova" data-tp="d">'+ic('d')+'<b>Desenho em branco</b><small>Desenhar e escrever à mão livre</small></button></div><h4>Modelos para desenhar em cima</h4><div class="pgs-jm">'+Q.lista.map(function(q){return '<button data-act="pg-nova" data-tp="d" data-m="'+q.id+'">'+Q.mini(q)+'<b>'+q.n+'</b><small>'+q.s+'</small></button>'}).join('')+'</div></section>'}}) }
  ACT['pg-novaj']=function(b){NOVA={pid:Number(b.dataset.pid)};mNova(false)};
  ACT['pg-novod']=function(b){NOVA={pid:Number(b.dataset.pid),des:true};mNova(true)};
  ACT['pg-nova']=function(b){ var n=NOVA, q=b.dataset.m&&window.RastroQuadros.acha(b.dataset.m), tp=b.dataset.tp; ACT.close(); if(!n)return; NOVA=null;
    if(n.k){ var ed=document.querySelector('.cdn[data-k="'+n.k+'"] .cdn-esc'); if(ed){ed.focus({preventScroll:true});volta(ed,n.c);desenhoEm(ed,b.dataset.m)} return}
    R.mark(); var k=P.cria(n.pid,tp,q?q.n+' '+R.dm(R.TODAY):'',q?{m:q.id}:null); R.save(); var s=st(n.pid); s.k=k; s.ver='pagina'; s.q=''; repinta();
    if(tp==='d'){abreDes(k);lados()} else{var i=document.querySelector('.pgs input.pgs-n'); if(i){i.focus();i.select()}} };
  ACT['pg-abre']=function(b){var k=b.dataset.k, g=P.pagina(k); abre(k,b); if(g&&b.closest('.pgs-nav')){var n=document.querySelector('.pgs-i[data-k="'+k+'"]'); if(n&&n.offsetParent)n.focus({preventScroll:true})}};
  ACT['pg-lista']=function(b){var e=b.closest('.pgs'); st(Number(e.dataset.pid)).ver='lista'; e.dataset.ver='lista'; var i=e.querySelector('[aria-current]'); if(i)i.focus()};
  ACT['pg-tudo']=function(b){var e=b.closest('.pgs'), p=R.pac(Number(e.dataset.pid)); st(p.id).tudo=true; e.querySelector('.pgs-nav').innerHTML=listaH(p)};
  ACT['pg-desenha']=function(b){abreDes(b.dataset.k)};
  ACT['pg-des-sai']=function(){fechaDes()};
  ACT['pg-move']=function(b){solta(); R.mark(); P.move(b.dataset.k,Number(b.dataset.n)); R.save(); lados()};
  ACT['pg-tira']=function(b){solta(); var g=P.pagina(b.dataset.k); R.mark(); P.tira(g.k,true); R.save(); var s=st(g.pid); s.k='cad:'+g.pid; s.ver='lista'; repinta(); R.toastU('Página tirada do caderno. Ela continua guardada em "Tiradas do caderno".')};
  ACT['pg-volta']=function(b){solta(); R.mark(); P.tira(b.dataset.k,false); R.save(); abre(b.dataset.k); R.toastU('Página de volta ao caderno.')};
  ACT['pg-versao']=function(b){ solta(); var k=b.dataset.k, g=P.pagina(k), i=Number(b.dataset.i), v=(g.tp==='d'?window.RastroLousa.versoes(k):P.versoes(k))[i]; if(!v)return; v={em:v.em,t:v.t}; R.mark(); if(g.tp==='d')window.RastroLousa.usaVersao(k,i); else{P.guardaV(k,P.le(k),R.TODAY); P.poe(k,v.t)} R.save(); repinta(); R.toastU('Página como estava em '+R.dmy(v.em)+'. A de agora também ficou guardada.')};
  ACT['pg-mostra']=function(b){ var k=b.dataset.k, g=P.pagina(k); if((g.q==='cad'||g.q==='obs')&&!b.dataset.c){b.dataset.c=1;b.textContent='São suas anotações. Mostrar mesmo assim?';setTimeout(function(){if(b.isConnected){delete b.dataset.c;b.textContent='Mostrar ao paciente'}},5000);return} if(b.dataset.c){delete b.dataset.c; b.textContent='Mostrar ao paciente'} mostra(k,b.dataset.t==='1') };
  ACT['mo-sai']=function(){sai()};
  ACT['pg-pront']=function(b){var g=P.pagina(b.dataset.k); solta(); R.abreCad(g.pid,g.sid); R.go('app-prontuario',true)};
  ACT['pg-img']=function(b){ var g=P.pagina(b.dataset.k); solta(); R.toast('Fazendo a imagem.'); window.RastroLousa.imagem(g.pid,g.k).then(function(u){ if(!u){R.toast(g.tp==='t'&&!P.le(g.k).trim()||window.RastroLousa.vazia(g.k)?'A página está vazia.':'Não deu para fazer a imagem. Tente de novo.');return}
      var a=document.createElement('a'); a.href=blobDe(u); a.download=(g.q==='obs'?'anotacoes':P.sa(g.n).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'pagina')+'.png'; document.body.appendChild(a); a.click(); a.remove(); R.toast('Imagem baixada. Ela pode ter dado de saúde: guarde com cuidado.') }) };
  ACT['cdn-pac']=function(b){var id=Number(b.dataset.id); R.UI.pid=id; R.UI.ptab='resumo'; R.go('app-pacientes',true)};
  var und=ACT.undo; if(und)ACT.undo=function(){solta(); window.RastroLousa.solta(); und.apply(this,arguments); confere(); window.RastroLousa.confere(); if(document.getElementById('ss'))repinta()};
  /* trocar o nome: vale ao sair do campo ou no Enter */
  function nomeia(i){ var k=i.dataset.pgn, g=P.pagina(k), v=i.value.trim(); if(!g||v===g.n)return; if(!v){i.value=g.n;return} solta(); R.mark(); i.value=P.nomeia(k,v); R.save(); confere(); lados(i); if(i.value!==v)R.toast('Já existia uma página com esse nome. Ficou "'+i.value+'".')}
  document.addEventListener('change',function(ev){if(ev.target.dataset&&ev.target.dataset.pgn)nomeia(ev.target)});
  document.addEventListener('keydown',function(ev){ if(ev.key==='Enter'&&ev.target.dataset&&ev.target.dataset.pgn){ev.preventDefault();ev.target.blur();var ed=document.querySelector('.pgs .cdn-esc'); if(ed)ed.focus()} });
  document.addEventListener('focusout',function(ev){if(ev.target.classList&&ev.target.classList.contains('cdn-esc'))lados(ev.target)});
  addEventListener('storage',function(ev){if(ev.key===R.chave()+'-rev')setTimeout(function(){confere();lados()},0)});

  window.RastroCaderno={solta:solta,md:md,ser:function(t){var d=document.createElement('div');d.innerHTML=md(t);return ser(d)},campo:campo,ficha:ficha,caderno:caderno,abre:abre,mostra:mostra,figura:figura,abreDes:abreDes,barraDes:barraDes,atualiza:atualiza,novo:function(pid){NOVA={pid:pid};mNova(false)}};
  R.render(); /* o app desenha antes deste arquivo chegar: redesenha */
})();
