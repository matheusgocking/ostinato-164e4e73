/* Páginas do caderno (24/12/2026): só os dados, sem tela. A tela está em js/caderno.js e o desenho em js/lousa.js.
   O caderno de cada paciente é uma lista de páginas de texto e de desenho. Cada página tem uma chave:
   - "pg:ID"     página criada no caderno, guardada em S.pag: {id, pid, tp:'t' texto ou 'd' desenho, n nome, em criada,
                 mx mudada, o ordem, t texto em markdown, d desenho compacto (js/lousa.js), m modelo ainda não aberto,
                 vs versões guardadas, tira dia em que saiu do caderno};
   - "cad:PID"   o caderno que já existia (p.cad), um texto só;
   - "lousa:PID" a lousa que já existia (p.lousa), um desenho só;
   - "obs:SID"   as notas de uma sessão (s.obs).
   As três últimas continuam morando onde sempre moraram: nada foi copiado nem mudado de lugar, por isso nada se perde
   nem aparece duas vezes. O nome e a ordem delas, quando mudam, ficam em p.pgv.
   S.pag é uma lista solta, e não um campo do paciente, para que duas abas possam mudar páginas diferentes sem uma
   apagar a outra (js/copia.js compara lista por lista, item por item).
   O caderno é registro documental (Resolução CFP 001/2009, art. 1º: o que não vai no prontuário por restrição de
   compartilhar; sigiloso; guarda mínima de 5 anos, art. 4º). Por isso nada escrito se perde: página tirada do caderno
   continua guardada, e o texto de antes fica em "Versões guardadas". */
(function(){
  var R=window.Rastro, PICO={k:'',t:''}, MAXD=5;
  function S(){return R.dados()}
  function todas(){var d=S(); return d.pag||[]}
  function parte(k){var a=String(k).split(':'); return {q:a[0],id:Number(a[1])}}
  function crua(k){var x=parte(k); return x.q==='pg'?todas().filter(function(g){return g.id===x.id})[0]||null:null}
  function meta(p,q){return (p.pgv&&p.pgv[q])||{}}
  function limpaNome(n){return String(n||'').replace(/[\[\]|#\n\r]/g,' ').replace(/\s+/g,' ').trim().slice(0,90)}
  function nomeSess(s){return 'Sessão '+R.dmy(s.date)}
  function temLousa(p){return !!(p.lousa&&(p.lousa.elements||[]).length)}

  /* a página pela chave: {k, q, pid, tp, n, em, mx, o, tira} */
  function pagina(k){ var x=parte(k), p, m, s, g;
    if(x.q==='pg'){g=crua(k); return g?{k:k,q:'pg',pid:g.pid,tp:g.tp,n:g.n,em:g.em,mx:g.mx,o:g.o,tira:g.tira||''}:null}
    if(x.q==='obs'){s=R.sessById(x.id); return s?{k:k,q:'obs',pid:s.pid,tp:'t',n:nomeSess(s),em:s.date,mx:s.obsEm||'',o:0,tira:'',sid:s.id}:null}
    p=R.pac(x.id); if(!p)return null; m=meta(p,x.q);
    if(x.q==='cad')return {k:k,q:'cad',pid:p.id,tp:'t',n:m.n||'Caderno',em:'',mx:p.cadEm||'',o:m.o==null?9e15:m.o,tira:''};
    if(x.q==='lousa')return {k:k,q:'lousa',pid:p.id,tp:'d',n:m.n||'Lousa',em:'',mx:m.mx||'',o:m.o==null?-1:m.o,tira:''};
    return null }
  function minhas(pid){return todas().filter(function(g){return g.pid===pid})}
  /* as páginas do caderno, na ordem; a lousa antiga só aparece se tiver desenho */
  function lista(pid,tiradas){ var p=R.pac(pid), l=[]; if(!p)return l;
    minhas(pid).forEach(function(g){if(!!g.tira===!!tiradas)l.push(pagina('pg:'+g.id))});
    if(!tiradas){l.push(pagina('cad:'+pid)); if(temLousa(p))l.push(pagina('lousa:'+pid))}
    return l.sort(function(a,b){return b.o-a.o}) }
  /* as notas de sessão que têm texto, da mais nova para a mais antiga */
  function sessoes(pid,sid){return S().sess.filter(function(s){return s.pid===pid&&((s.obs&&s.obs.trim())||s.id===sid)}).sort(function(a,b){return a.date===b.date?(a.hora<b.hora?1:-1):a.date<b.date?1:-1}).map(function(s){return pagina('obs:'+s.id)})}

  /* ---------- ler e escrever o texto ---------- */
  function le(k){var x=parte(k), o; if(x.q==='pg'){o=crua(k);return o?(o.t||''):''} if(x.q==='cad'){o=R.pac(x.id);return o?(o.cad||''):''} if(x.q==='obs'){o=R.sessById(x.id);return o?(o.obs||''):''} return ''}
  /* onde cada tipo guarda: [objeto, campo do texto, campo do último dia, campo das versões] */
  function lugar(k){var x=parte(k); return x.q==='pg'?[crua(k),'t','mx','vs']:x.q==='cad'?[R.pac(x.id),'cad','cadEm','cadHist']:x.q==='obs'?[R.sessById(x.id),'obs','obsEm','obsHist']:[null]}
  function guardaV(k,t,em){var l=lugar(k), o=l[0]; if(!o||!t.trim())return; var h=(o[l[3]]||[]).slice(); if(h.length&&h[h.length-1].t===t)return; h.push({em:em,t:t}); o[l[3]]=h}
  function poe(k,v){ var l=lugar(k), o=l[0]; if(!o)return; var ant=o[l[1]]||'', dia=o[l[2]]||''; if(ant===v)return;
    /* no primeiro toque do dia, o texto de antes; e, no mesmo dia, o texto de antes de apagar um trecho grande */
    var h=o[l[3]]||[], ult=h[h.length-1]; if(dia!==R.TODAY&&(dia||!ult||ult.em!==R.TODAY))guardaV(k,ant,dia||(l[1]==='obs'?o.date:'')||R.TODAY);
    o[l[2]]=R.TODAY; if(PICO.k!==k||PICO.t.length<ant.length)PICO={k:k,t:ant};
    if(PICO.t.length-v.length>=40){guardaV(k,PICO.t,R.TODAY);PICO={k:k,t:v}}
    o[l[1]]=v }
  function versoes(k){var l=lugar(k); return (l[0]&&l[0][l[3]])||[]}
  /* o desenho compacto de uma página; a versão de antes do dia fica guardada, até cinco */
  function leD(k){var g=crua(k); return g?(g.d||''):''}
  function poeD(k,d){ var g=crua(k); if(!g||g.d===d)return; if(g.d&&g.mx!==R.TODAY){var h=(g.vs||[]).slice(); h.push({em:g.mx||g.em,d:g.d}); g.vs=h.slice(-MAXD)}
    g.d=d; g.mx=R.TODAY; delete g.m }

  /* ---------- criar, nomear, ordenar, tirar ---------- */
  function sa(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()}
  function ocupado(pid,n,menos){return lista(pid).concat(lista(pid,true)).some(function(g){return g.k!==menos&&sa(g.n)===sa(n)})||/^sess[aã]o \d\d\/\d\d\/\d{4}$/i.test(n)}
  function livre(pid,n,menos){n=limpaNome(n)||'Página'; if(!ocupado(pid,n,menos))return n; for(var i=2;;i++)if(!ocupado(pid,n+' '+i,menos))return n+' '+i}
  /* número grande e sorteado: duas abas criando ao mesmo tempo não dão o mesmo número a páginas diferentes */
  function novoId(){return Date.now()*1000+Math.floor(Math.random()*1000)}
  function cria(pid,tp,n,x){ var d=S(), id=novoId(), topo=minhas(pid).reduce(function(m,g){return Math.max(m,g.o||0)},0);
    var g={id:id,pid:pid,tp:tp,n:livre(pid,n||((tp==='d'?'Desenho de ':'Página de ')+R.dm(R.TODAY))),em:R.TODAY,mx:R.TODAY,o:topo+1};
    if(tp==='t')g.t=''; else g.d=''; if(x)Object.keys(x).forEach(function(c){g[c]=x[c]});
    d.pag=(d.pag||[]).concat([g]); return 'pg:'+id }
  function escRe(t){return t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
  /* troca o nome e acerta as ligações [[nome]] nas outras páginas do mesmo paciente. Devolve o nome que ficou */
  function nomeia(k,n){ var g=pagina(k); if(!g||g.q==='obs')return ''; n=limpaNome(n); if(!n||n===g.n)return g.n; n=livre(g.pid,n,k); var ant=g.n, p=R.pac(g.pid);
    if(g.q==='pg')crua(k).n=n; else poeMeta(p,g.q,{n:n});
    var re=new RegExp('\\[\\['+escRe(ant)+'(\\||\\]\\])','gi');
    textos(g.pid).forEach(function(x){var t=le(x.k), u=t.replace(re,function(_,f){return '[['+n+f}); if(u!==t){var l=lugar(x.k); l[0][l[1]]=u}});
    return n }
  function poeMeta(p,q,x){var v=Object.assign({},p.pgv); v[q]=Object.assign({},v[q],x); p.pgv=v}
  function poeO(g,o){if(g.q==='pg')crua(g.k).o=o; else poeMeta(R.pac(g.pid),g.q,{o:o})}
  function move(k,n){var g=pagina(k), l=lista(g.pid), i=l.findIndex(function(x){return x.k===k}), v=l[i+n]; if(!v)return false; var a=g.o, b=v.o; if(a===b)a=b+(n>0?1:-1); poeO(g,b); poeO(v,a); return true}
  function tira(k,sim){var g=crua(k); if(!g)return; if(sim)g.tira=R.TODAY; else{delete g.tira; g.n=livre(g.pid,g.n,k)}}

  /* ---------- ligações [[ ]] ---------- */
  function textos(pid){return lista(pid).filter(function(g){return g.tp==='t'}).concat(sessoes(pid))}
  /* o que um nome entre colchetes quer dizer, para este paciente: página, sessão ou outro paciente */
  function acha(nome,pid){ var n=sa(nome), m, l, p; if(!n)return null;
    if(pid!=null){ l=lista(pid).concat(lista(pid,true)).filter(function(g){return sa(g.n)===n})[0]; if(l)return l;
      if((m=/^sessao(?: de)? (\d\d)\/(\d\d)\/(\d{4})$/.exec(n))){ var d=m[3]+'-'+m[2]+'-'+m[1], ss=S().sess.filter(function(s){return s.pid===pid&&(s.date===d||(s.de&&s.de.date===d))}); ss.sort(function(a,b){return (b.date===d)-(a.date===d)||(a.status==='cancelada')-(b.status==='cancelada')}); return ss[0]?pagina('obs:'+ss[0].id):null } }
    l=S().pac; p=l.filter(function(x){return sa(x.nome)===n})[0]||l.filter(function(x){return sa(x.nome).split(' ')[0]===n})[0]; return p?{q:'pac',pid:p.id,n:p.nome}:null }
  function citadas(k){ var g=pagina(k); if(!g)return []; return textos(g.pid).filter(function(x){ if(x.k===k)return false; var re=/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g, t=le(x.k), m; while((m=re.exec(t))){var a=acha(m[1],g.pid); if(a&&a.k===k)return true} return false}) }

  /* ---------- busca nas páginas de um paciente, com o texto de dentro dos desenhos ---------- */
  function semMd(t){return t.replace(/!?\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,function(_,a,b){return b||a}).replace(/^\s*(?:#{1,6}|>|[-*+]|\d+[.)])\s+/gm,'').replace(/^\[[ xX]\]\s+/gm,'').replace(/^\s*\|?[\s:|-]+\|?\s*$/gm,'').replace(/\*\*|~~|==|`|\|/g,' ')}
  function busca(pid,q){ q=sa(q); if(!q)return []; var r=[];
    lista(pid).concat(sessoes(pid)).forEach(function(g){ var t=g.tp==='d'?(window.RastroLousa?window.RastroLousa.texto(g.k):''):semMd(le(g.k)); t=t.replace(/\s+/g,' ');
      var c=t.normalize('NFC'), b='', mapa=[], i, x; for(i=0;i<c.length;i++){x=c[i].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); for(var j=0;j<x.length;j++){b+=x[j];mapa.push(i)}}
      var em=b.indexOf(q), no=sa(g.n).indexOf(q)>=0; if(em<0&&!no)return;
      var tr=null; if(em>=0){var a=mapa[em], z=mapa[em+q.length-1]+1, de=Math.max(0,a-28); tr=[(de?'…':'')+c.slice(de,a),c.slice(a,z),c.slice(z,z+60)]}
      r.push({g:g,tr:tr,des:g.tp==='d'&&em>=0}) });
    return r }

  window.RastroPaginas={pagina:pagina,crua:crua,lista:lista,sessoes:sessoes,le:le,poe:poe,guardaV:guardaV,versoes:versoes,leD:leD,poeD:poeD,poeMeta:poeMeta,cria:cria,livre:livre,nomeia:nomeia,move:move,tira:tira,acha:acha,citadas:citadas,busca:busca,textos:textos,semMd:semMd,nomeSess:nomeSess,temLousa:temLousa,sa:sa};
})();
