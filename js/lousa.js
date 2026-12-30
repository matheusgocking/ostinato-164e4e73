/* Lousa (19/11/2026) e páginas de desenho do caderno (24/12/2026): o Excalidraw embutido, sem sair do site.
   O Excalidraw é de código aberto (licença MIT) e existe como peça pronta para pôr dentro de outra página.
   Os arquivos dele moram em js/excalidraw-0.17.6 (sem mudança nenhuma: são os do unpkg.com, conferidos pela assinatura
   em 29/12/2026, com as licenças ao lado) e só são lidos na primeira vez que um desenho abre: não precisa de internet.
   Sem "integrity" nem "crossorigin" de propósito: com eles o navegador recusa os arquivos quando o site é aberto por file://.
   Se algum não abrir, a tela avisa e mostra a última figura do desenho, que fica guardada na gaveta do navegador
   (IndexedDB "easy-psico-figuras", só cópia do que está em S).
   Onde o desenho mora: em S.pag[].d, num texto compacto (ver "compacto" abaixo); a lousa antiga continua em p.lousa,
   no formato que sempre teve. Imagens coladas não são guardadas.
   Testado com react 18.2.0 e @excalidraw/excalidraw 0.17.6, em português. */
(function(){
  var R=window.Rastro, P=window.RastroPaginas, BASE=new URL('js/excalidraw-0.17.6/',document.baseURI).href;
  var ARQ=[['React','react.production.min.js'],['ReactDOM','react-dom.production.min.js'],['ExcalidrawLib','excalidraw.production.min.js']];
  var pronto=null, E=null, T=null, AV={}, ULTD={}, GRANDE=300000;
  function escH(t){return R.escH(t)}
  function script(a){return window[a[0]]?Promise.resolve():new Promise(function(ok,no){var s=document.createElement('script'), t=setTimeout(function(){no(new Error('demorou'))},30000);
    s.src=BASE+a[1];s.onload=function(){clearTimeout(t);ok()};s.onerror=function(){clearTimeout(t);s.remove();no(new Error(a[1]))};document.head.appendChild(s)})}
  function carrega(){ if(pronto)return pronto; window.EXCALIDRAW_ASSET_PATH=BASE;
    pronto=script(ARQ[0]).then(function(){return script(ARQ[1])}).then(function(){return script(ARQ[2])})
      /* a letra de mão precisa estar pronta antes de medir ou fotografar texto */
      .then(function(){return document.fonts&&document.fonts.load?Promise.race([Promise.all([document.fonts.load('20px Virgil'),document.fonts.load('20px Cascadia')]).catch(function(){}),new Promise(function(ok){setTimeout(ok,4000)})]):null})
      .then(function(){return window.ExcalidrawLib});
    pronto.catch(function(){pronto=null}); return pronto }
  function escuro(){var t=document.documentElement.getAttribute('data-theme'); return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches}

  /* ---------- compacto ----------
     O navegador dá cerca de 5 milhões de letras para tudo o que o app guarda. O Excalidraw grava cada ponto do traço
     com casas decimais (umas 40 letras por ponto); aqui cada ponto vira a distância até o anterior, em quartos de
     pixel, em 2 a 4 letras, e só fica o que é diferente do padrão. Nenhum ponto é jogado fora: tirar ponto muda a
     espessura do traço, que o Excalidraw calcula pela distância entre eles.
     Aspas simples e duplas trocam de lugar para o texto não crescer quando entra no JSON dos dados. */
  var AL=(function(){var a='',c; for(c=40;c<127;c++)if(c!==92)a+=String.fromCharCode(c); return a})(), N=AL.length;
  function nu(n){ if(n>=-40&&n<=40)return AL[n+40]; var m=Math.abs(n), s=n<0?1:0; if(m<N*N)return AL[81+s]+AL[Math.floor(m/N)]+AL[m%N];
    m=Math.min(m,N*N*N*N-1); return AL[83+s]+AL[Math.floor(m/N/N/N)]+AL[Math.floor(m/N/N)%N]+AL[Math.floor(m/N)%N]+AL[m%N] }
  function pontos(l){var x=0,y=0,s=''; l.forEach(function(p){var a=Math.round(p[0]*4), b=Math.round(p[1]*4); s+=nu(a-x)+nu(b-y); x=a;y=b}); return s}
  function volta(s){var l=[], i=0, x=0, y=0; function um(){var c=AL.indexOf(s[i++]); if(c<=80)return c-40; var n=c<83?2:4, m=0; while(n--)m=m*N+AL.indexOf(s[i++]); return c%2?m:-m}
    while(i<s.length){x+=um();y+=um();l.push([x/4,y/4])} return l}
  var PADRAO={angle:0,strokeColor:'#1e1e1e',backgroundColor:'transparent',fillStyle:'solid',strokeWidth:2,strokeStyle:'solid',roughness:1,opacity:100,groupIds:[],frameId:null,roundness:null,boundElements:[],link:null,locked:false,
    startBinding:null,endBinding:null,lastCommittedPoint:null,startArrowhead:null,endArrowhead:null,simulatePressure:true,pressures:[],containerId:null,fontFamily:1,lineHeight:1.25,textAlign:'left',verticalAlign:'top'};
  var FORA={version:1,versionNonce:1,updated:1,isDeleted:1,customData:1,status:1,fileId:1,scale:1,lastCommittedPoint:1};
  function r2(v){return typeof v==='number'&&v%1?Math.round(v*100)/100:v}
  function enx(e){ var o={}; Object.keys(e).sort().forEach(function(c){ var v=e[c]; if(FORA[c]||v===undefined)return; if(c==='boundElements'&&!v)v=[]; if(c in PADRAO&&JSON.stringify(v)===JSON.stringify(PADRAO[c]))return;
      if(c==='points'){if(e.type==='freedraw'){o.p=pontos(v);return} v=v.map(function(p){return [r2(p[0]),r2(p[1])]})}
      else if(c==='pressures'){o.pr=v.map(function(x){return AL[Math.round(Math.max(0,Math.min(1,x))*80)]}).join('');return}
      else if(c==='originalText'&&v===e.text)return;
      else if(c==='lineHeight'||c==='angle')v=Math.round(v*1e4)/1e4; else v=r2(v);
      o[c]=v }); return o }
  function inteiro(o){ var e={}, c; for(c in PADRAO)e[c]=Array.isArray(PADRAO[c])?[]:PADRAO[c]; for(c in o)if(c!=='p'&&c!=='pr')e[c]=o[c]; if(o.p!=null)e.points=volta(o.p); if(o.pr!=null)e.pressures=o.pr.split('').map(function(x){return AL.indexOf(x)/80}); if(e.type==='text'&&e.originalText==null)e.originalText=e.text; return e }
  function troca(t){return t.replace(/["']/g,function(c){return c==='"'?"'":'"'})}
  function serve(e){return !e.isDeleted&&e.type!=='image'}
  function empacota(els,fundo){ var l=els.filter(serve).map(enx); if(!l.length&&(!fundo||fundo==='#ffffff'))return ''; var o={v:1,e:l}; if(fundo&&fundo!=='#ffffff')o.f=fundo; return troca(JSON.stringify(o)) }
  function desempacota(d){ if(!d)return {e:[],f:''}; try{var o=JSON.parse(troca(d)); return {e:o.e.map(inteiro),f:o.f||''}}catch(x){return {e:[],f:''}} }

  /* ---------- ler e gravar uma página de desenho ---------- */
  /* o desenho como texto, qualquer que seja o lugar onde mora; serve para comparar e para achar a figura na gaveta */
  function fonte(k){ var g=P.pagina(k); if(!g||g.tp!=='d')return ''; if(g.q==='lousa'){var u=R.pac(g.pid).lousa; return u&&(u.elements||[]).length?empacota(u.elements,u.fundo):''} return P.leD(k) }
  function vazia(k){var c=P.crua(k); return !fonte(k)&&!(c&&c.m)}
  function grava(k,els,fundo,antes){ var g=P.pagina(k), d=empacota(els,fundo), p; if(!g)return ''; 
    if(g.q==='lousa'){ p=R.pac(g.pid); if(antes)versao(p,antes); p.lousa={elements:els.filter(serve).map(function(e){return e.type==='freedraw'?Object.assign({},e,{points:e.points.map(function(q){return [Math.round(q[0]*4)/4,Math.round(q[1]*4)/4]})}):e}),fundo:fundo}; if((p.pgv&&p.pgv.lousa||{}).mx!==R.TODAY)P.poeMeta(p,'lousa',{mx:R.TODAY}) }
    else { if(antes){var c=P.crua(k); c.vs=(c.vs||[]).concat([{em:R.TODAY,d:antes}]).slice(-5)} P.poeD(k,d) }
    return d }
  function versao(p,d){var v=((p.pgv&&p.pgv.lousa)||{}).vs||[]; P.poeMeta(p,'lousa',{vs:v.concat([{em:R.TODAY,d:d}]).slice(-5)})}
  function versoes(k){var g=P.pagina(k); if(!g)return []; return g.q==='lousa'?((R.pac(g.pid).pgv||{}).lousa||{}).vs||[]:(P.crua(k).vs||[])}
  /* volta a uma versão guardada; o desenho de agora entra na lista das versões */
  function usaVersao(k,i){ if(E&&E.k===k)solta(); var v=versoes(k)[i], at=fonte(k); if(!v)return; var c=desempacota(v.d); grava(k,c.e,c.f,at&&at!==v.d?at:''); confere() }
  /* o desenho aberto mudou por fora (Desfazer, versão antiga): abre de novo com o que está guardado */
  function confere(){if(E&&P.pagina(E.k)&&[E.ult,E.src].indexOf(fonte(E.k))<0)abre(E.el,E.pid,E.k,E.op)}
  /* os elementos de uma página; o modelo clínico (js/quadros.js) só vira desenho na primeira vez que é preciso */
  function cena(k){ return carrega().then(function(L){ var c=P.crua(k), o; 
    if(c&&c.m&&!c.d&&window.RastroQuadros){ var q=window.RastroQuadros.acha(c.m); if(q){var els=L.convertToExcalidrawElements(q.el()); grava(k,els,''); R.guarda()} else delete c.m }
    o=desempacota(fonte(k)); return {e:o.e,f:o.f} }) }
  var TX={};
  function texto(k){ var c=P.crua(k), d; if(c&&c.m&&!c.d){var q=window.RastroQuadros&&window.RastroQuadros.acha(c.m); return q?q.n:''} d=fonte(k); if(TX[k]&&TX[k].d===d)return TX[k].t;
    var t=desempacota(d).e.filter(function(e){return e.type==='text'}).map(function(e){return e.originalText||e.text}).join('  '); TX[k]={d:d,t:t}; return t }

  /* ---------- figura de uma página ---------- */
  var DB=null, MEM={};
  function gaveta(modo,f){ DB=DB||new Promise(function(ok,no){if(!window.indexedDB)return no(new Error('sem gaveta')); var q=indexedDB.open('easy-psico-figuras',1); q.onupgradeneeded=function(){q.result.createObjectStore('f',{keyPath:'k'})}; q.onsuccess=function(){ok(q.result)}; q.onerror=q.onblocked=function(){no(new Error('sem gaveta'))}});
    return DB.then(function(d){return new Promise(function(ok,no){var t=d.transaction('f',modo), r=f(t.objectStore('f')); t.oncomplete=function(){ok(r&&r.result)}; t.onerror=t.onabort=function(){no(t.error)}})}) }
  function marca(t){var a=5381, i; for(i=0;i<t.length;i++)a=((a*33)^t.charCodeAt(i))|0; return (a>>>0).toString(36)+'.'+t.length}
  function poda(){return gaveta('readonly',function(s){return s.getAll()}).then(function(l){ if(l.length<=80)return; l.sort(function(a,b){return b.em-a.em}); return gaveta('readwrite',function(s){l.slice(60).forEach(function(x){s.delete(x.k)})})})}
  /* Promise de {u,w,h} ou null. "velha" quando não deu para refazer agora e a figura é de antes da última mudança */
  function figura(k){ if(E&&E.k===k)solta(); if(vazia(k))return Promise.resolve(null); var ch=R.modo()+'|'+k, h=marca(fonte(k)); if(MEM[ch]&&MEM[ch].h===h)return Promise.resolve(MEM[ch]);
    return gaveta('readonly',function(s){return s.get(ch)}).catch(function(){return null}).then(function(x){ if(x&&x.h===h){MEM[ch]=x;return x}
      return cena(k).then(function(c){ if(!c.e.length)return null; return faz(c).then(function(r){ r.k=ch; r.h=marca(fonte(k)); r.em=Date.now(); MEM[ch]=r; gaveta('readwrite',function(s){return s.put(r)}).then(poda).catch(function(){}); return r}) })
        .catch(function(e){ if(x)return {u:x.u,w:x.w,h2:x.h2,velha:true}; throw e }) }) }
  function faz(c){ var L=window.ExcalidrawLib; return L.exportToCanvas({elements:L.restoreElements(c.e,null),appState:{exportBackground:true,viewBackgroundColor:c.f||'#ffffff'},files:null,exportPadding:16,getDimensions:function(w,h){var s=Math.min(2,2400/Math.max(w,h)); return {width:w*s,height:h*s,scale:s}}})
    .then(function(cv){return {u:cv.toDataURL('image/png'),w:cv.width,h2:cv.height}}) }
  /* contrato com as outras partes: a figura da página de um paciente, como endereço de imagem, ou null.
     pagId: número da página, a chave ("pg:123", "lousa:9") ou nada, para a lousa. Página de outro paciente devolve null. */
  function imagem(pid,pagId){ var k=pagId==null||pagId==='lousa'?'lousa:'+pid:/^\d+$/.test(String(pagId))?'pg:'+pagId:String(pagId), g=P.pagina(k);
    if(!g||g.pid!==Number(pid))return Promise.resolve(null);
    if(g.tp==='t')return window.RastroCaderno.figura(k).catch(function(){return null});
    return figura(k).then(function(f){return f?f.u:null}).catch(function(){return null}) }

  /* ---------- o desenho aberto ---------- */
  function diz(t){var s=E&&((E.op&&E.op.fora)||E.el).querySelector('.cdn-salvo'); if(s){s.textContent=t;s.hidden=!t}}
  function salva(){ if(!E||!E.api||!P.pagina(E.k))return; var els=E.api.getSceneElements(), f=E.api.getAppState().viewBackgroundColor, d=empacota(els,f); if(d===E.ult)return;
    /* apagou mais da metade: a versão mais cheia fica guardada */
    var n=els.length, antes=''; if(E.max.n>=4&&n<E.max.n/2){antes=E.max.d;E.max={n:n,d:d}} else if(n>=E.max.n)E.max={n:n,d:d};
    E.ult=grava(E.k,els,f,antes); var foi=R.guarda(), a=new Date(); diz(foi?'Salvo às '+R.pad(a.getHours())+':'+R.pad(a.getMinutes()):'Ainda não foi salvo.');
    if(d.length>GRANDE&&!AV[E.k]){AV[E.k]=1;R.toast('Este desenho está grande. Continue em outra página para o app não ficar lento.')} }
  /* grava o que ainda esperava (sair da lousa ou recarregar logo depois do traço) */
  function solta(){clearTimeout(T); if(E&&E.pend){E.pend=false;salva()}}
  function fecha(){ solta(); if(E){var x=E; E=null; if(x.raiz)try{x.raiz.unmount()}catch(e){} x.el.innerHTML=''; if(x.sai)x.sai()} }
  /* qual desenho abre quando só se pede "a lousa" do paciente */
  function padrao(pid){ var u=ULTD[pid]&&P.pagina(ULTD[pid]); if(u&&!u.tira)return u.k; var d=P.lista(pid).filter(function(g){return g.tp==='d'}); return !d.length||P.temLousa(R.pac(pid))?'lousa:'+pid:d[0].k }
  /* o: {barra: html de cima, foco, sai} */
  function abre(el,pid,k,o){ if(!el)return; o=o||{}; fecha(); k=k||padrao(pid); var g=P.pagina(k); if(!g||g.pid!==pid)return; ULTD[pid]=k;
    var eu=E={el:el,k:k,pid:pid,raiz:null,api:null,ult:'',max:{n:0,d:''},pend:false,ver:null,sai:o.sai};
    el.innerHTML='<div class="lz">'+(o.barra||'')+'<div class="lz-c"><p class="ls-msg" role="status">Abrindo o desenho…</p></div></div>'; var c=el.querySelector('.lz-c');
    cena(k).then(function(q){ if(E!==eu||!c.isConnected)return; c.innerHTML=''; var L=window.ExcalidrawLib, h=window.React.createElement, M=L.MainMenu;
      eu.src=eu.ult=fonte(k); eu.max={n:q.e.length,d:eu.ult};
      eu.raiz=window.ReactDOM.createRoot(c);
      eu.raiz.render(h(L.Excalidraw,{ langCode:'pt-BR', theme:escuro()?'dark':'light', autoFocus:o.foco!==false, name:g.n,
        excalidrawAPI:function(a){eu.api=a; eu.ver=null},
        initialData:{elements:q.e,appState:{viewBackgroundColor:q.f||'#ffffff'},scrollToContent:true},
        UIOptions:{canvasActions:{loadScene:false,saveToActiveFile:false,toggleTheme:false,export:false},tools:{image:false}},
        onChange:function(els){ if(E!==eu||!eu.api)return; var v=L.getSceneVersion(els); if(v===eu.ver)return; if(eu.ver===null){ if(els.length!==q.e.length)return; /* só carregou: é daqui que se compara, e abrir não grava nada */ eu.ver=v; eu.ult=empacota(els,eu.api.getAppState().viewBackgroundColor); eu.max={n:els.length,d:eu.ult}; if(els.length)setTimeout(function(){if(E===eu)cabe(els)},0); return} eu.ver=v;
          if(!AV.img&&els.some(function(e){return !e.isDeleted&&e.type==='image'})){AV.img=true;R.toast('Imagem colada no desenho não fica guardada. O resto fica.')}
          eu.pend=true; clearTimeout(T); T=setTimeout(solta,800) }
      },h(M,null,h(M.DefaultItems.ClearCanvas),h(M.DefaultItems.Help),h(M.Separator),h(M.DefaultItems.ChangeCanvasBackground)))) })
    .catch(function(){ if(E!==eu||!c.isConnected)return;
      c.innerHTML='<div class="ls-msg" role="alert"><p><b>A lousa não abriu.</b> O que você já desenhou está guardado.</p><p><button class="btn sm" data-act="ls-de-novo">Tentar de novo</button></p><div class="ls-fig"></div></div>';
      figura(k).then(function(f){var x=c.querySelector('.ls-fig'); if(f&&x)x.innerHTML='<img src="'+f.u+'" alt="Última figura de '+escH(g.n)+'">'}).catch(function(){}) });
    eu.op=o }
  /* desenho maior que a tela abre inteiro, com folga para as barras; menor abre no tamanho normal */
  function cabe(els){ if(!E||!E.api)return; var a=E.api.getAppState(), x=[1e9,-1e9], y=[1e9,-1e9]; els.forEach(function(e){x=[Math.min(x[0],e.x),Math.max(x[1],e.x+e.width)]; y=[Math.min(y[0],e.y),Math.max(y[1],e.y+e.height)]});
    E.api.scrollToContent(els,x[1]-x[0]>a.width*.7||y[1]-y[0]>a.height*.7?{fitToViewport:true,viewportZoomFactor:.7}:{}) }
  /* o que está aberto agora, para voltar depois de mostrar outra página */
  function onde(){return E?{el:E.el,pid:E.pid,k:E.k,op:E.op}:null}
  /* o desenho k, como está na tela agora, copiado para o canvas c: só o papel, sem barras, cursor nem seleção. false se
     ele não está aberto. O texto ainda sendo escrito fica fora do papel do Excalidraw até acabar, e por isso entra aqui. */
  function tela(k,c){ if(!E||E.k!==k||!E.api||E.ver===null)return false; var a=E.el.querySelector('.excalidraw canvas:not(.interactive)'); if(!a||!a.width)return false;
    var z=Math.min(1,1600/Math.max(a.width,a.height)), w=Math.round(a.width*z/2)*2, h=Math.round(a.height*z/2)*2, q=c.getContext('2d'); if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    q.setTransform(1,0,0,1,0,0); q.fillStyle='#fff'; q.fillRect(0,0,w,h); q.drawImage(a,0,0,w,h);
    var t=E.el.querySelector('textarea.excalidraw-wysiwyg'), s=E.api.getAppState(), id=s.editingElement&&s.editingElement.id; if(t&&t.value){ var e=E.api.getSceneElementsIncludingDeleted().filter(function(x){return x.id===id})[0], cs=getComputedStyle(t), b=a.getBoundingClientRect(), r=t.getBoundingClientRect(), f=w/b.width, n=s.zoom.value*f, tam=parseFloat(cs.fontSize)*n, lh=(parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.25)*n, al=cs.textAlign==='center'||cs.textAlign==='right'?cs.textAlign:'left';
      q.font=tam+'px '+cs.fontFamily; q.fillStyle=cs.color; q.textAlign=al; q.textBaseline='middle'; var x=(al==='center'?r.left+r.width/2:al==='right'?r.right:r.left)-b.left, y=r.top-b.top; (e&&e.text||t.value).split('\n').forEach(function(l,i){q.fillText(l,x*f,y*f+lh*(i+.5))}) }
    return true }
  R.ACT['ls-de-novo']=function(){if(E)abre(E.el,E.pid,E.k,E.op)};

  /* outra aba mudou este mesmo desenho: junta os dois, forma por forma. O que só um lado mudou entra; se os dois
     mexeram na mesma forma, fica a que está na tela. */
  function junta(){ if(!E||!E.api)return; var novo=fonte(E.k); if(novo===E.ult||novo===E.src)return; var L=window.ExcalidrawLib, j=function(e){return JSON.stringify(enx(e))}, idx=function(l){var m={}; l.forEach(function(e){m[e.id]=j(e)}); return m};
    var b=idx(desempacota(E.ult).e), del=desempacota(novo), meus=E.api.getSceneElements(), mm=idx(meus), dm=idx(del.e), por={}; meus.forEach(function(e){por[e.id]=e});
    var r=del.e.filter(function(e){return mm[e.id]!==undefined||b[e.id]===undefined}).map(function(e){return mm[e.id]!==undefined&&mm[e.id]!==b[e.id]?por[e.id]:e});
    meus.forEach(function(e){if(dm[e.id]===undefined&&(b[e.id]===undefined||mm[e.id]!==b[e.id]))r.push(e)});
    E.ult=novo; E.api.updateScene({elements:L.restoreElements(r,null)}); if(empacota(r,E.api.getAppState().viewBackgroundColor)!==novo){E.pend=true;clearTimeout(T);T=setTimeout(solta,300)} }
  addEventListener('storage',function(ev){if(E&&ev.key===R.chave()+'-rev')setTimeout(junta,0)});

  window.RastroLousa={onde:onde,tela:tela,confere:confere,solta:solta,abre:abre,fecha:fecha,imagem:imagem,figura:figura,texto:texto,vazia:vazia,versoes:versoes,usaVersao:usaVersao,aberta:function(){return E?E.k:null},padrao:padrao,
    /* para os testes */ empacota:empacota,desempacota:desempacota,fonte:fonte,api:function(){return E&&E.api}};
})();
