/* Motor da chamada própria (24/12/2026): vídeo e som direto entre dois navegadores (WebRTC), sem conta.
   Serve às duas pontas: js/chamada.js (modo sessão) e js/sala.js (página de quem recebe o link). Não conhece o app nem
   dado nenhum: só o código da sala.

   Quem vê o quê:
   - O link é sala.html#CODIGO. O que vem depois do # nunca é mandado a servidor nenhum pelo navegador.
   - O código tem duas partes: 24 letras sorteadas, o segredo do link, e 23 que são a impressão (o resumo) da chave de quem
     abriu a sala. Do código saem, por HKDF, o nome da sala (o que o intermediário vê) e uma chave (que ele não vê). Tudo o que
     as duas pontas combinam vai cifrado com ela (AES-GCM): quem não tem o link não lê.
   - Ter o link não basta para se passar por ninguém. Cada ponta tem um par de chaves (ECDSA P-256) e assina cada recado,
     com o papel, a sala, o destinatário e um número que não se repete. A parte secreta de quem abre a sala fica só no
     navegador dele (EPSala.chaveDe), sem jeito de copiar; quem recebe o link confere a parte pública pela impressão.
     Quem recebe o link é reconhecido pela impressão da chave da própria aba: saber esse número não abre a porta.
   - A combinação do vídeo (SDP) é um desses recados, e dentro dela vai a impressão da conexão cifrada do vídeo (DTLS). Como
     a assinatura cobre as duas, ninguém consegue se pôr no meio nem tendo o link. O que passa depois pelo canal direto
     (microfone mudo, gravando, desligou) vale pela mesma conexão.
   - O intermediário só apresenta uma ponta à outra: vê o endereço de internet de cada uma, dois nomes sem sentido e a hora.
   - Vídeo e som vão de um navegador ao outro, cifrados pelo próprio WebRTC. Não passam pelo intermediário.

   O INTERMEDIÁRIO É TROCÁVEL. EPSala.sinal(eu, q) devolve {manda(para,texto,abre), fecha()} e chama
     q.pronto()          está ouvindo em nome de "eu"
     q.msg(de,texto)     chegou um texto (já cifrado; ele só transporta)
     q.ninguem()         o último texto não achou ninguém do outro lado
     q.caiu(motivo)      'rede', 'biblioteca' ou 'ocupado' (já tem outro com o mesmo nome); ele mesmo tenta de novo
   Para usar um próprio (por exemplo o Realtime Database do Firebase): escrever outra função com a mesma forma, em que
   manda() grava em salas/<para>/<nova chave> o par {de,texto} e "eu" escuta salas/<eu>, apagando cada item ao ler; pôr em
   EPSala.sinal; e trocar o endereço em connect-src no alto de sala.html. Nada mais muda. */
(function(){
  'use strict';
  var EP=window.EPSala={}, W=window, N=navigator;

  /* Como cada navegador descobre o próprio endereço de fora (STUN). Um servidor de retransmissão (TURN), quando existir,
     entra nesta lista como {urls:'turn:...',username:'...',credential:'...'}; a senha dele tem de ser temporária. */
  /* os últimos passos da ligação, sem endereço, chave nem nome: só para descobrir por que uma chamada não voltou */
  EP.passos=[]; function anota(t){EP.passos.push(new Date().toISOString().slice(11,23)+' '+t); if(EP.passos.length>150)EP.passos.shift()}

  EP.ICE=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}];

  /* ---------- código, nome da sala e chaves ---------- */
  /* só letras e números (o WhatsApp corta link que termina em sinal) e sem os que se confundem: 24 de 54, cerca de 138 bits */
  var ABC='ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789', TE=new TextEncoder(), CURVA={name:'ECDSA',namedCurve:'P-256'}, ASS={name:'ECDSA',hash:'SHA-256'};
  function sorteia(n){var s='', b=new Uint8Array(1); while(s.length<n){crypto.getRandomValues(b); if(b[0]<ABC.length*4)s+=ABC.charAt(b[0]%ABC.length)} return s}
  EP.sorteia=sorteia;
  EP.codOk=function(c){return typeof c==='string'&&/^[A-Za-z0-9]{47}$/.test(c)};
  function paraTexto(u){var s='', i; for(i=0;i<u.length;i++)s+=String.fromCharCode(u[i]); return btoa(s)}
  function deTexto(t){var s=atob(t), u=new Uint8Array(s.length), i; for(i=0;i<s.length;i++)u[i]=s.charCodeAt(i); return u}
  /* a impressão de uma chave pública: resumo SHA-256 escrito em 23 letras do mesmo alfabeto, cerca de 132 bits */
  function impressao(raw){var u=new Uint8Array(raw.length+1); u.set(raw,1); return crypto.subtle.digest('SHA-256',u).then(function(h){
    var n=Array.prototype.slice.call(new Uint8Array(h)), s='', i, r; while(s.length<23){for(r=0,i=0;i<n.length;i++){r=r*256+n[i]; n[i]=Math.floor(r/54); r%=54} s+=ABC.charAt(r)} return s})}
  /* par de chaves -> {par, pub (a pública em texto), imp (a impressão dela)} */
  function quem(par){return crypto.subtle.exportKey('raw',par.publicKey).then(function(r){r=new Uint8Array(r); return impressao(r).then(function(i){return {par:par,pub:paraTexto(r),imp:i}})})}

  /* a chave de quem abre a sala mora na gaveta do navegador (IndexedDB), fora dos dados do app e da cópia .json. O navegador
     guarda e usa, mas não entrega a parte secreta nem a esta página. Sem uso por 180 dias, sai. */
  var MEM={};
  function gaveta(modo,f){return new Promise(function(ok,no){var q=indexedDB.open('easy-psico-salas',1); q.onupgradeneeded=function(){q.result.createObjectStore('k',{keyPath:'imp'})}; q.onerror=function(){no(q.error)}; q.onblocked=function(){no(new Error('ocupada'))};
    q.onsuccess=function(){var d=q.result, t, r; try{t=d.transaction('k',modo); r=f(t.objectStore('k'))}catch(e){d.close();no(e);return} t.oncomplete=function(){d.close();ok(r&&r.result)}; t.onerror=t.onabort=function(){d.close();no(t.error||new Error('gaveta'))}}})}
  function guardaChave(c){return gaveta('readwrite',function(s){s.put({imp:c.imp,s:c.par.privateKey,p:c.par.publicKey,em:Date.now()}); s.openCursor().onsuccess=function(e){var x=e.target.result; if(x){if(Date.now()-x.value.em>180*864e5)x.delete(); x.continue()}}})}
  /* sala nova: {cod, chave, guardou}. Sem a gaveta (janela anônima antiga, disco cheio), a chave vale até recarregar */
  EP.cria=function(){return crypto.subtle.generateKey(CURVA,false,['sign','verify']).then(quem).then(function(c){ var cod=sorteia(24)+c.imp; MEM[c.imp]=c;
    return guardaChave(c).then(function(){return true},function(){return false}).then(function(g){return {cod:cod,chave:c,guardou:g}})})};
  /* a chave da sala neste navegador, ou null quando ela foi criada em outro */
  EP.chaveDe=function(cod){ if(!EP.codOk(cod))return Promise.resolve(null); var imp=cod.slice(24); if(MEM[imp])return Promise.resolve(MEM[imp]);
    return gaveta('readonly',function(s){return s.get(imp)}).then(function(x){return x?quem({privateKey:x.s,publicKey:x.p}):null}).then(function(c){ if(!c||c.imp!==imp)return null; MEM[imp]=c; guardaChave(c).catch(function(){}); return c}).catch(function(){return null})};
  /* a chave da aba de quem recebe o link: nasce ao entrar e volta quando a página recarrega (jwk, no sessionStorage) */
  EP.passe=function(j){ var S=crypto.subtle; if(j)return S.importKey('jwk',j,CURVA,true,['sign']).then(function(k){return S.importKey('jwk',{kty:j.kty,crv:j.crv,x:j.x,y:j.y},CURVA,true,['verify']).then(function(p){return quem({privateKey:k,publicKey:p})})}).then(function(c){c.jwk=j;return c});
    return S.generateKey(CURVA,true,['sign','verify']).then(function(par){return Promise.all([quem(par),S.exportKey('jwk',par.privateKey)])}).then(function(r){r[0].jwk=r[1];return r[0]})};

  function cofre(cod){ var te=TE, td=new TextDecoder(), S=crypto.subtle;
    function tira(b,uso,bits){return S.deriveBits({name:'HKDF',hash:'SHA-256',salt:te.encode('easy-psico-sala-1'),info:te.encode(uso)},b,bits)}
    return S.importKey('raw',te.encode(cod),'HKDF',false,['deriveBits']).then(function(b){return Promise.all([tira(b,'nome',128),tira(b,'chave',256)])})
      .then(function(r){return S.importKey('raw',r[1],'AES-GCM',false,['encrypt','decrypt']).then(function(k){
        var sala='ep'+Array.prototype.map.call(new Uint8Array(r[0]),function(x){return ('0'+x.toString(16)).slice(-2)}).join('');
        return {sala:sala,
          fecha:function(papel,o){var iv=crypto.getRandomValues(new Uint8Array(12)); return S.encrypt({name:'AES-GCM',iv:iv,additionalData:te.encode(papel)},k,te.encode(JSON.stringify(o))).then(function(c){
            var u=new Uint8Array(12+c.byteLength); u.set(iv); u.set(new Uint8Array(c),12); return paraTexto(u)})},
          /* devolve null quando não foi escrito com a chave deste link */
          abre:function(papel,t){try{var u=deTexto(t)}catch(e){return Promise.resolve(null)}
            return S.decrypt({name:'AES-GCM',iv:u.slice(0,12),additionalData:te.encode(papel)},k,u.slice(12)).then(function(b){return JSON.parse(td.decode(b))}).catch(function(){return null})}} })}) }

  /* ---------- o intermediário do protótipo: serviço público do PeerJS ---------- */
  var LIB={u:'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',i:'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR'}, libP=null;
  function carrega(){ if(W.Peer)return Promise.resolve(); if(libP)return libP;
    libP=new Promise(function(ok,no){var s=document.createElement('script'); s.src=LIB.u; s.integrity=LIB.i; s.crossOrigin='anonymous'; s.onload=ok; s.onerror=function(){libP=null;s.remove();no(new Error('biblioteca'))}; document.head.appendChild(s)}); return libP }
  /* a senha desta aba no intermediário: recarregar a página retoma o mesmo nome em vez de esperar a vaga antiga vencer */
  function senha(eu){var k='ep-vaga-'+eu, v; try{v=sessionStorage.getItem(k); if(!v){v=sorteia(20);sessionStorage.setItem(k,v)}}catch(e){v=v||sorteia(20)} return v}
  /* usa o canal de dados do PeerJS: o serviço apresenta as duas pontas e, daí em diante, os textos (cifrados) vão direto de
     uma à outra. O serviço recusa qualquer outra coisa. A chamada pronta da biblioteca não serve: ela não confere quem está
     do outro lado nem se refaz sozinha quando a internet troca. */
  EP.sinal=function(eu,q){ var P=null, fim=false, t=0, n=0, tk=senha(eu), L={}, mudos=0, tic=Date.now(), rel=0; /* L: nome do outro lado -> {c, fila} */
    function depois(ms){clearTimeout(t); if(!fim)t=setTimeout(liga,ms==null?Math.min(12000,900*Math.pow(1.6,n++)):ms)}
    function solta(){var x=P; P=null; L={}; if(x)try{x.destroy()}catch(e){}}
    function liga(){ clearTimeout(t); if(fim)return; carrega().then(function(){ if(fim)return;
        if(P&&P.open)return; if(P&&P.disconnected&&!P.destroyed){try{P.reconnect();return}catch(e){}} /* os canais já abertos continuam */
        solta(); var x=P=new W.Peer(eu,{debug:0,token:tk,config:{iceServers:EP.ICE}});
        x.on('open',function(){if(x!==P)return; n=0; q.pronto()});
        x.on('connection',function(c){if(x===P)canalAberto(c)});
        x.on('error',function(e){if(x!==P)return; if(e.type==='peer-unavailable'){Object.keys(L).forEach(function(k){if(!L[k].c.open)larga(k)}); q.ninguem(); return}
          if(e.type==='webrtc')return; q.caiu(e.type==='unavailable-id'?'ocupado':'rede'); depois()});
        x.on('disconnected',function(){if(x!==P||fim)return; q.caiu('rede'); depois()});
      },function(){if(fim)return; q.caiu('biblioteca'); depois()}) }
    function larga(k){var l=L[k]; delete L[k]; if(l)try{l.c.close()}catch(e){}}
    function canalAberto(c){ var k=c.peer, l=L[k]; if(l&&l.c!==c)larga(k); l=L[k]={c:c,fila:[],em:Date.now()};
      c.on('open',function(){if(L[k]!==l)return; mudos=0; var f=l.fila; l.fila=[]; f.forEach(function(x){c.send(x)})});
      c.on('data',function(d){if(L[k]===l&&typeof d==='string'&&d.length<60000)q.msg(k,d)});
      c.on('close',function(){if(L[k]===l)delete L[k]}); c.on('error',function(){if(L[k]===l)delete L[k]}); return l }
    function morto(l){var s=l.c.peerConnection&&l.c.peerConnection.connectionState; return l.c.open?s==='disconnected'||s==='failed'||s==='closed':Date.now()-l.em>12000}
    function volta(){if(!fim&&(!P||!P.open))depois(200)}
    /* computador que dormiu, ou dois canais seguidos sem resposta nenhuma: a ligação com o serviço pode estar morta sem ele
       avisar. Joga fora e entra de novo com o mesmo nome */
    function renova(){if(fim)return; anota('sinal: de novo'); mudos=0; solta(); depois(200)}
    rel=setInterval(function(){var a=Date.now(), pulo=a-tic; tic=a; if(pulo>90000)renova()},5000);
    function some(){if(!fim&&P){q.caiu('rede'); solta()}}
    function vis(){if(document.visibilityState==='visible')volta()}
    W.addEventListener('online',volta); W.addEventListener('offline',some); document.addEventListener('visibilitychange',vis);
    liga();
    /* só quem recebeu o link abre canal; quem abriu a sala responde pelo canal que chegou */
    return {manda:function(para,texto,abre){ var l=L[para]; if(l&&morto(l)){var mudo=!l.c.open; larga(para); l=null; if(mudo&&++mudos>1){renova();return}}
        if(!l){if(!abre||!P||!P.open)return; l=canalAberto(P.connect(para,{reliable:true}))}
        if(l.c.open)l.c.send(texto); else if(l.fila.length<40)l.fila.push(texto)},
      fecha:function(){fim=true; clearTimeout(t); clearInterval(rel); solta(); W.removeEventListener('online',volta); W.removeEventListener('offline',some); document.removeEventListener('visibilitychange',vis)}} };
  /* o canal: junta o cofre, a assinatura e o intermediário; entrega na ordem em que chegou.
     Recado aberto: {p: chave pública, a: assinatura, m: o recado em texto}. A assinatura cobre papel, sala, destinatário e m.
     q.msg(de, recado, quem): "quem" é a impressão da chave que assinou. q.falso(): escrito com o link, mas não por quem o criou */
  function canal(cod,papel,eu,q){ var outro=papel==='dono'?'visita':'dono', S=null, fim=false, ida=Promise.resolve(), vinda=Promise.resolve(), C=null, conta=0, PUB={}, SB=crypto.subtle;
    function cobre(p,para,m){return TE.encode(['easy-psico-2',p,C.sala,para,m].join('|'))}
    function lacra(o,para){conta=Math.max(Date.now(),conta+1); var m=JSON.stringify(Object.assign({},o,{s:conta})); return SB.sign(ASS,eu.par.privateKey,cobre(papel,para,m)).then(function(a){return C.fecha(papel,{p:eu.pub,a:paraTexto(new Uint8Array(a)),m:m})})}
    /* a chave pública e a impressão dela, conferidas uma vez */
    function publica(p){ if(PUB[p])return PUB[p]; if(Object.keys(PUB).length>40)PUB={}; return PUB[p]=Promise.resolve().then(function(){var r=deTexto(p); return Promise.all([impressao(r),SB.importKey('raw',r,CURVA,false,['verify'])])})}
    function deslacra(t){return C.abre(outro,t).then(function(e){ if(!e)return null; if(typeof e.p!=='string'||typeof e.a!=='string'||typeof e.m!=='string'||e.p.length>120)return {falso:1};
      return publica(e.p).then(function(k){ if(papel==='visita'&&k[0]!==cod.slice(24))return {falso:1};
        return SB.verify(ASS,k[1],deTexto(e.a),cobre(outro,papel==='dono'?C.sala:eu.imp,e.m)).then(function(v){return v?{o:JSON.parse(e.m),q:k[0]}:{falso:1}})}).catch(function(){return {falso:1}})})}
    cofre(cod).then(function(c){ if(fim)return; C=c; S=EP.sinal(papel==='dono'?c.sala:'ep'+sorteia(24),{pronto:q.pronto,ninguem:q.ninguem,caiu:q.caiu,
      msg:function(de,t){vinda=vinda.then(function(){return fim?null:deslacra(t)}).then(function(r){if(!r||fim)return; if(r.falso){if(q.falso)q.falso();return} if(r.o&&typeof r.o==='object')q.msg(de,r.o,r.q)}).catch(function(e){console.error(e)})}}) },function(){q.caiu('navegador')});
    /* para: o nome no intermediário; quem: a impressão de quem recebe */
    return {manda:function(o,para,quem){ida=ida.then(function(){return C&&lacra(o,quem||C.sala)}).then(function(t){if(t&&S)S.manda(para||C.sala,t,papel==='visita')}).catch(function(){})},
      /* o relógio de um aparelho pode andar para trás (acertou a hora, dormiu, recarregou): o contador passa do último número que a
         outra ponta viu, senão tudo o que ele escrevesse seria tomado por recado velho. Devolve true se estava atrasado */
      adianta:function(v){ if(typeof v!=='number'||!(v>conta)||v>9e14)return false; var atras=Date.now()<=v; conta=v; return atras},
      fecha:function(){fim=true; ida.then(function(){setTimeout(function(){if(S)S.fecha()},150)})}} }

  /* ---------- câmera, microfone e tela ---------- */
  var KA='easy-psico-aparelhos';
  function prefs(){try{return JSON.parse(localStorage.getItem(KA))||{}}catch(e){return {}}}
  function motivo(e){var n=e&&e.name; return n==='NotAllowedError'||n==='SecurityError'||n==='PermissionDeniedError'?'negado':n==='NotFoundError'||n==='OverconstrainedError'||n==='DevicesNotFoundError'?'sem':n==='NotReadableError'||n==='AbortError'||n==='TrackStartError'?'ocupado':'erro'}
  /* perdeu[k]: 1 = o aparelho caiu no meio e volta sozinho quando o computador o achar de novo; 2 = a pessoa tentou religar e não
     abriu (só avisa). Um toque dela no botão encerra a volta sozinha.
     ao(o que mudou): 'midia' (mudou alguma faixa ou liga/desliga), 'soltou' (um aparelho foi tirado do computador) */
  EP.Midia=function(ao){ var M={local:new MediaStream(),micOn:true,camOn:true,tela:null,erro:{},perdeu:{}}, cam=null, mic=null, pc=null, guarda=prefs(), vivo=true, vez={audio:0,video:0};
    function quer(k){var id=guarda[k]; return k==='audio'?{echoCancellation:true,noiseSuppression:true,autoGainControl:true,deviceId:id?{ideal:id}:undefined}
      :{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30},facingMode:id?undefined:'user',deviceId:id?{ideal:id}:undefined}}
    function pega(o){return N.mediaDevices.getUserMedia(o)}
    /* Todo aparelho aberto passa por aqui. A resposta do navegador pode demorar, e nesse meio tempo a pessoa desligou, trocou de
       novo ou saiu: só vale a do último pedido (vez); a que chega atrasada é solta na hora. Devolve true, false ou null (passou a vez) */
    function pede(k,c){ if(!vivo)return Promise.resolve(null); var eu=++vez[k], o={}; o[k]=c;
      return pega(o).then(function(s){var t=s.getTracks()[0]; if(!vivo||eu!==vez[k]){t.stop();return null} poe(k,t); return true},function(e){if(!vivo||eu!==vez[k])return null; M.erro[k]=motivo(e); return false})}
    function vigia(t,k){t.onended=function(){ if(k==='audio'?t!==mic:t!==cam)return;
      /* o aparelho sumiu (fone ou câmera tirados, outro programa tomou): tenta o que houver; sem câmera, segue só com o som */
      anota(k+': caiu'); M.perdeu[k]=1; poe(k,null); procura(k,true) }}
    function procura(k,conta){insiste(k,[1200,2500,5000,10000]).then(function(ok){if(ok===null||!vivo)return; if(!ok&&k==='video'){M.camOn=false;ao('midia')} if(ok||conta)ao('soltou',k)})}
    /* o computador achou ou perdeu algum aparelho: se o que caiu ainda falta, procura de novo, por mais tempo que tenha passado */
    var td=0; function mudouAparelho(){clearTimeout(td); td=setTimeout(function(){ if(vivo)['audio','video'].forEach(function(k){ if(M.perdeu[k]!==1||(k==='audio'?mic:cam))return; if(k==='video')M.camOn=true; procura(k)}) },300)}
    if(N.mediaDevices&&N.mediaDevices.addEventListener)N.mediaDevices.addEventListener('devicechange',mudouAparelho);
    function poe(k,t){ var v=k==='audio'?mic:cam; if(v&&v!==t){v.onended=null; v.stop(); M.local.removeTrack(v)}
      if(k==='audio')mic=t; else cam=t;
      if(t){vigia(t,k); if(k==='audio')t.enabled=M.micOn; else if('contentHint' in t)t.contentHint='motion'; M.local.addTrack(t); M.erro[k]=null; M.perdeu[k]=0} aplica(); ao('midia')}
    function reabre(k){return pede(k,quer(k)).then(function(r){if(r===false)ao('midia'); return r})}
    /* aparelho que some por um instante (computador ocupado ou voltando do sono, fio mal encaixado): tenta de novo sozinho por uns
       20 segundos. Para assim que a pessoa desliga, troca ou tenta por conta própria (vez), ou se a permissão foi negada */
    function insiste(k,esperas){return reabre(k).then(function(ok){ anota(k+': '+(ok?'abriu':ok===false?M.erro[k]:'passou a vez')); if(ok!==false||!esperas.length||M.erro[k]==='negado')return ok; return depoisDe(k,esperas)})}
    function depoisDe(k,esperas){var v=vez[k]; return new Promise(function(r){setTimeout(r,esperas[0])}).then(function(){return vivo&&v===vez[k]?insiste(k,esperas.slice(1)):null})}
    function envia(k){return k==='audio'?mic:(M.tela||cam)}
    /* a troca de faixa demora um instante e sender.track só muda no fim dela: compara com a última pedida, senão mostrar e parar
       em seguida deixaria a outra pessoa presa no último quadro */
    function aplica(){ if(!pc)return; pc.getTransceivers().forEach(function(t){var s=t.sender, f=envia(t.receiver.track.kind)||null; if((s.pedida===undefined?s.track:s.pedida)===f)return;
      s.pedida=f; s.replaceTrack(f).catch(function(){if(s.pedida===f)s.pedida=undefined}) })}
    /* pede os dois de uma vez (uma pergunta só); se não der, tenta cada um, para entrar com o que houver */
    M.abre=function(soSom){ if(!N.mediaDevices||!N.mediaDevices.getUserMedia){M.erro={audio:'navegador',video:'navegador'}; ao('midia'); return Promise.resolve(M.erro)}
      if(soSom)M.camOn=false; var eu={audio:++vez.audio,video:M.camOn?++vez.video:0};
      return pega({audio:quer('audio'),video:M.camOn?quer('video'):false}).then(function(s){ s.getTracks().forEach(function(t){if(vivo&&eu[t.kind]===vez[t.kind])poe(t.kind,t); else t.stop()}); return M.erro},
        function(){return (eu.audio===vez.audio?insiste('audio',[]):Promise.resolve()).then(function(a){ if(a===false&&M.erro.audio!=='negado')depoisDe('audio',[2500,5000,10000]);
            if(!M.camOn||eu.video!==vez.video)return null; return insiste('video',[1200]) })
          /* daqui em diante a pessoa já pode entrar; a câmera que faltou continua sendo procurada */
          .then(function(ok){ if(ok!==false)return; if(M.erro.video==='negado'){M.camOn=false;ao('midia');return} depoisDe('video',[2500,5000,10000]).then(function(v){if(v===false){M.camOn=false;ao('midia')}}) }).then(function(){return M.erro})}) };
    M.temMic=function(){return !!mic}; M.temCam=function(){return !!cam};
    M.mic=function(on){M.micOn=on; M.perdeu.audio=0; if(mic)mic.enabled=on; else if(on)return reabre('audio').then(function(ok){if(ok===false){M.perdeu.audio=2;ao('midia')} return ok}); else vez.audio++; ao('midia'); return Promise.resolve(true)};
    /* desligar a câmera solta o aparelho de verdade (a luz dela apaga) */
    M.cam=function(on){ M.camOn=on; M.perdeu.video=0; if(!on){vez.video++; poe('video',null); return Promise.resolve(true)}
      return reabre('video').then(function(ok){if(ok===false){M.camOn=false;M.perdeu.video=2;ao('midia')} return ok!==false})};
    /* false só quando o aparelho escolhido não abriu */
    M.troca=function(k,id){ var antes=guarda[k]; guarda[k]=id; if(k==='saida'){salva();return Promise.resolve(true)}
      if(k==='video'){M.camOn=true; poe('video',null)} /* no celular só uma câmera abre por vez */
      return pede(k,Object.assign(quer(k),{deviceId:{exact:id}})).then(function(r){ if(r!==false){if(vivo)salva();return true} guarda[k]=antes; return reabre(k).then(function(){return false})}) };
    function salva(){try{localStorage.setItem(KA,JSON.stringify(guarda))}catch(e){}}
    M.saida=function(){return guarda.saida||''};
    M.usado=function(k){var t=k==='audio'?mic:cam; return t&&t.getSettings().deviceId||''};
    M.lista=function(){return N.mediaDevices.enumerateDevices().then(function(l){var r={audio:[],video:[],saida:[]}; l.forEach(function(d){var k={audioinput:'audio',videoinput:'video',audiooutput:'saida'}[d.kind]; if(k&&d.deviceId&&d.deviceId!=='communications')r[k].push({id:d.deviceId,n:d.label||''})}); return r})};
    M.podeTela=function(){return !!(N.mediaDevices&&N.mediaDevices.getDisplayMedia)};
    /* sem a opção "tela inteira" nem a própria aba: as duas mostrariam ao outro lado o que está aberto aqui */
    M.abreTela=function(){return N.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:15,max:30}},audio:false,monitorTypeSurfaces:'exclude',selfBrowserSurface:'exclude',surfaceSwitching:'include'}).then(function(s){return M.mostra(s.getVideoTracks()[0])})};
    M.mostra=function(t){ if(!vivo){t.stop();return t} M.paraTela(true); if('contentHint' in t)t.contentHint='detail'; M.tela=t; t.onended=function(){if(M.tela===t)M.paraTela()}; aplica(); ao('midia'); return t};
    M.paraTela=function(mudo){var t=M.tela; if(!t)return; M.tela=null; t.onended=null; t.stop(); if(!mudo){aplica(); ao('midia')}};
    M.liga=function(p){pc=p; aplica()};
    M.solta=function(){pc=null};
    M.fecha=function(){vivo=false; pc=null; clearTimeout(td); if(N.mediaDevices&&N.mediaDevices.removeEventListener)N.mediaDevices.removeEventListener('devicechange',mudouAparelho); M.paraTela(true); [mic,cam].forEach(function(t){if(t){t.onended=null;t.stop();M.local.removeTrack(t)}}); mic=cam=null};
    return M };

  /* barra do microfone: chama f(0 a 1) umas 12 vezes por segundo; devolve a função que para */
  EP.nivel=function(stream,f){ var A=W.AudioContext||W.webkitAudioContext, t=stream&&stream.getAudioTracks()[0]; if(!A||!t)return function(){};
    var c=new A(), a=c.createAnalyser(), b=new Uint8Array(512), i; a.fftSize=512; try{c.createMediaStreamSource(new MediaStream([t])).connect(a)}catch(e){return function(){}}
    i=setInterval(function(){a.getByteTimeDomainData(b); var s=0,j; for(j=0;j<b.length;j++){var x=(b[j]-128)/128;s+=x*x} f(Math.min(1,Math.sqrt(s/b.length)*5))},80);
    return function(){clearInterval(i); c.close().catch(function(){})} };
  EP.saida=function(el,id){return el.setSinkId?el.setSinkId(id||'').catch(function(){}):Promise.resolve()};
  EP.podeSaida=function(){return 'setSinkId' in HTMLMediaElement.prototype};

  /* ---------- uma ligação entre as duas pontas ---------- */
  function Elo(o){ var E={cx:o.cx,remoto:new MediaStream(),on:false,ligou:false,em:Date.now(),desde:Date.now()}, fila=[], temR=false, no=0, feita=0, rep=0, seq=Promise.resolve(), morto=false, ts=0, pc, dc, qi=0, ant=null, nr=0, ruim=0, bom=0, baixo=false, fraca=false;
    pc=E.pc=new RTCPeerConnection({iceServers:EP.ICE,bundlePolicy:'max-bundle'});
    if(o.papel==='dono'){pc.addTransceiver('audio',{direction:'sendrecv'}); pc.addTransceiver('video',{direction:'sendrecv'}); o.midia.liga(pc)}
    dc=pc.createDataChannel('c',{negotiated:true,id:0});
    dc.onopen=function(){o.aberto()};
    dc.onmessage=function(ev){try{var m=JSON.parse(ev.data)}catch(e){return} if(m&&!morto)o.recado(m)};
    E.recado=function(m){if(dc.readyState==='open')try{dc.send(JSON.stringify(m))}catch(e){}};
    pc.ontrack=function(ev){E.remoto.addTrack(ev.track)};
    pc.onicecandidate=function(ev){if(ev.candidate)o.manda({t:'ice',cx:o.cx,c:ev.candidate.toJSON()})};
    /* em: última tentativa; desde: quando ligou ou caiu */
    pc.onconnectionstatechange=function(){ if(morto)return; var s=pc.connectionState; anota(o.papel+' '+o.cx.slice(0,4)+': '+s);
      if(s==='connected'){chegou()}
      else if(s==='disconnected'||s==='failed'){ if(E.on){E.on=false; E.desde=Date.now(); o.caiu()} if(o.papel==='dono'){clearTimeout(ts); ts=setTimeout(refaz,s==='failed'?100:2000)} } };
    function chegou(){clearTimeout(ts); nr=0; E.on=true; E.ligou=true; E.desde=Date.now(); ajusta(); o.ligada()}
    /* refaz o caminho sem trocar as faixas: quem grava ou assiste não percebe a emenda */
    function refaz(){ if(morto||E.on)return; if(pc.signalingState==='closed')return; if(++nr<4)E.em=Date.now(); /* depois de três tentativas, quem voltar ganha uma ligação nova */ oferece(true); clearTimeout(ts); ts=setTimeout(refaz,Math.min(20000,7000*Math.pow(1.4,nr-1)))}
    /* a outra ponta diz que não está ligada, ou o navegador mudou de estado sem avisar */
    E.cai=function(){ if(morto||!E.on)return; E.on=false; E.em=E.desde=Date.now(); o.caiu(); if(o.papel==='dono')refaz()};
    /* uma coisa por vez na ligação, na ordem em que chegou. Cada oferta tem número e a resposta o repete: a resposta de uma oferta
       antiga, aceita depois da nova, juntaria senhas que não casam e a ligação nunca fecharia */
    function porVez(oq,f){return seq=seq.then(function(){if(!morto&&pc.signalingState!=='closed')return f()}).catch(function(e){anota(o.papel+': erro na '+oq+' '+(e&&e.name)); console.warn('chamada: '+oq,e)})}
    function manda(d,n){anota(o.papel+' '+o.cx.slice(0,4)+': manda '+d.type+' '+n); o.manda({t:'sdp',cx:o.cx,n:n,d:{type:d.type,sdp:d.sdp}})}
    function oferece(gelo){ var n=++no; return porVez('oferta',function(){ if(n!==no)return; return pc.createOffer({iceRestart:!!gelo}).then(function(d){return pc.setLocalDescription(d).then(function(){manda(d,n)})}) }) }
    /* enquanto não liga, repete de tempos em tempos a mesma oferta, já com as rotas dela, e a outra ponta repete a resposta: um
       recado perdido no caminho não custa a tentativa inteira */
    function repete(){ if(morto||E.on||!no||pc.signalingState==='closed'||!pc.localDescription)return; var n=no; porVez('oferta',function(){if(!E.on&&n===no&&pc.localDescription)manda(pc.localDescription,n)}) }
    function rotas(s){String(s).split(/\r?\n/).forEach(function(l){if(/^a=candidate:/.test(l))gelo({candidate:l.slice(2),sdpMid:'0',sdpMLineIndex:0})})}
    E.sdp=function(d,n){ if(!d)return Promise.resolve(); return porVez('resposta',function(){ var vem=d.type==='offer';
      if(n!=null&&n===feita&&vem===(o.papel==='visita')&&pc.signalingState==='stable'){ rotas(d.sdp); if(vem)manda(pc.localDescription,n); return}
      if(vem!==(o.papel==='visita')||!vem&&(pc.signalingState!=='have-local-offer'||n!=null&&n!==no)){anota(o.papel+': '+d.type+' '+n+' fora de hora');return}
      return pc.setRemoteDescription(d).then(function(){ temR=true; var f=fila; fila=[]; f.forEach(gelo); if(!vem){feita=n; if(!E.on&&pc.connectionState==='connected')chegou();return}
        pc.getTransceivers().forEach(function(t){t.direction='sendrecv'}); o.midia.liga(pc);
        return pc.createAnswer().then(function(r){return pc.setLocalDescription(r).then(function(){feita=n; manda(r,n)})}) }) }) };
    function gelo(c){pc.addIceCandidate(c).catch(function(){})}
    E.ice=function(c){porVez('rota',function(){if(temR)gelo(c); else if(fila.length<60)fila.push(c)})};
    /* o som passa na frente da imagem; com a conexão fraca a imagem encolhe antes de o som falhar */
    function ajusta(){pc.getSenders().forEach(function(s){ var p=s.getParameters(); if(!p.encodings||!p.encodings.length)return; var v=s===senV();
        if(v){p.encodings[0].maxBitrate=baixo?250000:1500000; p.encodings[0].scaleResolutionDownBy=baixo?2:1} else{p.encodings[0].priority='high'; p.encodings[0].networkPriority='high'} s.setParameters(p).catch(function(){}) })}
    function senV(){var r=null; pc.getTransceivers().forEach(function(t){if(t.receiver.track.kind==='video')r=t.sender}); return r}
    function mede(){ if(!E.on)return; pc.getStats().then(function(rs){ if(morto||!E.on)return; var a={rec:0,per:0,byt:0,rtt:0,sai:0}, par=null; rs.forEach(function(r){
          if(r.type==='inbound-rtp'){a.rec+=r.packetsReceived||0;a.per+=Math.max(0,r.packetsLost||0);a.byt+=r.bytesReceived||0}
          else if(r.type==='remote-inbound-rtp'){a.sai=Math.max(a.sai,r.fractionLost||0)}
          else if(r.type==='candidate-pair'&&r.nominated&&r.state==='succeeded'){a.rtt=Math.max(a.rtt,r.currentRoundTripTime||0);par=r} });
        if(ant){var dr=a.rec-ant.rec, dp=a.per-ant.per, perde=dr+dp>0?dp/(dr+dp):0, parou=a.byt===ant.byt&&dc.readyState==='open';
          var mal=perde>.07||a.sai>.1||a.rtt>.7||parou; if(mal){ruim++;bom=0}else{bom++;ruim=0}
          if(ruim>=2&&!fraca){fraca=true;o.rede(true)} if(bom>=3&&fraca){fraca=false;o.rede(false)}
          if(ruim>=4&&!baixo){baixo=true;ajusta()} if(bom>=12&&baixo){baixo=false;ajusta()} }
        ant=a; E.medida=a }).catch(function(){}) }
    E.testaRede=function(v){fraca=v;o.rede(v)};
    qi=setInterval(mede,2500);
    E.fecha=function(){ if(morto)return; morto=true; clearTimeout(ts); clearInterval(qi); clearInterval(rep); o.midia.solta(); pc.onconnectionstatechange=pc.ontrack=pc.onicecandidate=null; try{pc.close()}catch(e){} E.on=false; E.remoto.getTracks().forEach(function(t){t.stop()})};
    if(o.papel==='dono'){oferece(); rep=setInterval(repete,3000)}
    return E }

  /* o que o outro lado conta de si chega como quiser; daqui para a frente só passa sim ou não */
  function limpaEst(m){return {t:'est',mic:!!m.mic,cam:!!m.cam,tela:!!m.tela}}
  function estadoDe(M){return {t:'est',mic:M.temMic()&&M.micOn,cam:M.temCam()&&M.camOn,tela:!!M.tela}}

  /* ---------- quem abre a sala ----------
     o={codigo, chave (de EPSala.cria ou chaveDe), aceitos:[...], ao(o quê, dado), diz()}. diz() devolve o que a outra ponta tem de
     saber agora (por exemplo {grava:true}) e é lido de novo a cada vez que alguém entra ou volta. Só ouve; chama alguém depois de usa(midia) e aceita(q).
     ao: 'sinal' ('pronto','rede','ocupado','biblioteca','navegador'), 'fila' (quem espera), 'ligando', 'ligada', 'caiu',
     'saiu' (a outra pessoa saiu), 'outra' (mais uma pessoa com o mesmo link), 'recado' (estado do outro lado), 'rede' (fraca ou não) */
  EP.dono=function(o){ var D={atual:null,elo:null,aceitos:(o.aceitos||[]).slice(),fora:{}}, V={}, M=null, avisou={}, visto={}, meu={}, C, lim, fim=false, tent=0, soz=0;
    C=canal(o.codigo,'dono',o.chave,{pronto:function(){o.ao('sinal','pronto')},ninguem:function(){},caiu:function(m){o.ao('sinal',m)},msg:chega});
    function fila(){return Object.keys(V).filter(function(q){return q!==D.atual&&!D.fora[q]})}
    D.fila=fila;
    function vivo(){return !!(D.elo&&D.elo.on)}
    function manda(m,q){var v=V[q]; if(v)C.manda(Object.assign({k:v.k},m),v.de,q)}
    /* q: a impressão da chave de quem escreveu, já conferida */
    /* quanto esperar uma tentativa antes de começar outra: cresce, para uma rede lenta ter tempo de responder */
    function prazo(){return Math.min(30000,12000*Math.pow(1.5,Math.max(0,tent-1)))}
    function chega(de,m,q){
      /* o que é da ligação de agora vale em qualquer ordem: o cx foi sorteado para ela, e a resposta traz o número da oferta */
      if(m.t==='sdp'||m.t==='ice'){ if(D.atual===q&&D.elo&&m.cx===D.elo.cx){if(m.t==='sdp')D.elo.sdp(m.d,m.n); else D.elo.ice(m.c)} return}
      if(!(m.s>(visto[q]||0))){ /* recado velho repetido não vale; se é só o relógio dele que voltou, ele acerta o contador e escreve de novo */
        if(m.t==='oi'){C.adianta(m.v); C.manda({t:'hora',k:String(m.k||'').slice(0,40),ate:visto[q]},de,q)} return}
      if(!visto[q]&&Object.keys(visto).length>60){Object.keys(visto).forEach(function(x){if(!V[x]&&!D.fora[x]&&D.aceitos.indexOf(x)<0)delete visto[x]}); if(Object.keys(visto).length>60)return}
      visto[q]=m.s;
      if(m.t==='oi'){ C.adianta(m.v); var v=V[q], novo=!v, mudou=v&&v.de!==de; if(!v)v=V[q]={}; v.de=de; v.em=Date.now(); v.k=String(m.k||'').slice(0,40);
        if(D.fora[q]){manda({t:D.fora[q]===2?'trocou':'nao'},q);return}
        if(D.atual===q){ if(!M)return; var e=D.elo, t=Date.now();
          if(!e||mudou)conecta(q); else if(e.on){if(t-e.em>6000&&t-e.desde>(m.caiu?3000:8000))e.cai()} /* só bate à porta quem não está ligado */
          else if(t-e.em>prazo())conecta(q);
          return }
        if(M&&D.aceitos.indexOf(q)>=0&&!vivo()){D.atual=q;conecta(q);return}
        if(vivo()||(D.elo&&D.atual&&Date.now()-D.elo.em<9000)){v.pos='cheia'; manda({t:'cheia'},q); if(!avisou[q]){avisou[q]=1;o.ao('outra',q)} return}
        manda({t:'espere'},q); if(novo||mudou||v.pos==='cheia'){v.pos='';o.ao('fila')} return }
      if(m.t==='tchau'){ if(D.atual===q)saiu(); if(V[q]){delete V[q]; delete avisou[q]; o.ao('fila')} return } }
    function saiu(){ if(!D.elo)return; D.elo.fecha(); D.elo=null; o.ao('saiu')}
    function diz(E){Object.assign(meu,{t:'av'},o.diz?o.diz():{}); E.recado(meu)}
    function conecta(q){ if(D.elo){D.elo.fecha();D.elo=null} var v=V[q]; if(!v||!M)return; tent++; anota('dono: ligação nova, tentativa '+tent); o.ao('ligando');
      var E=D.elo=Elo({papel:'dono',cx:sorteia(12),midia:M,manda:function(m){manda(m,q)},
        aberto:function(){diz(E); if(M)E.recado(estadoDe(M))}, recado:function(m){if(E!==D.elo)return; if(m.t==='tchau'){saiu();return} if(m.t==='est')o.ao('recado',limpaEst(m))},
        ligada:function(){if(E===D.elo){tent=soz=0;diz(E);o.ao('ligada')}}, caiu:function(){if(E===D.elo){avisou={};o.ao('caiu')}}, rede:function(f){if(E===D.elo)o.ao('rede',f)}}) }
    D.usa=function(m){M=m; if(D.atual){if(!D.elo)conecta(D.atual);return} var q=fila().filter(function(x){return D.aceitos.indexOf(x)>=0})[0]; if(q){D.atual=q;conecta(q)}};
    /* deixar entrar parte sempre do zero: ligação nova, contagem nova */
    D.aceita=function(q){ if(!q)return; tent=soz=0; if(D.atual&&D.atual!==q){var a=V[D.atual]; if(D.elo)D.elo.recado({t:'trocou'}); if(a)manda({t:'trocou'},D.atual); D.fora[D.atual]=2; D.aceitos=D.aceitos.filter(function(x){return x!==D.atual})}
      delete D.fora[q]; if(D.aceitos.indexOf(q)<0)D.aceitos.push(q); D.atual=q; conecta(q)};
    D.recusa=function(q){D.fora[q]=1; manda({t:'nao'},q); o.ao('fila')};
    D.midia=function(){if(D.elo&&M)D.elo.recado(estadoDe(M))};
    /* recado que fica valendo (por exemplo "está sendo gravada"): quem reconecta recebe de novo */
    D.avisa=function(x){meu=Object.assign({t:'av'},meu,x); if(D.elo)D.elo.recado(meu)};
    D.remoto=function(){return D.elo&&D.elo.ligou?D.elo.remoto:null};
    /* some da lista quem fechou a página sem se despedir */
    lim=setInterval(function(){var t=Date.now(), mudou=false; Object.keys(V).forEach(function(q){if(q!==D.atual&&t-V[q].em>26000){delete V[q];delete avisou[q];mudou=true}}); if(mudou)o.ao('fila');
      /* rede de segurança: 30 segundos sem voltar, a ligação velha vai fora e uma nova é feita, chamando ou não o outro lado.
         Sem sinal nenhum dele, só três vezes; ouvindo ele bater, quantas forem precisas */
      var e=D.elo, a=V[D.atual], s=e&&e.pc.connectionState; if(!e||!M)return;
      if(e.on){if(s==='failed'||s==='closed'||s==='disconnected')e.cai()} else if(a&&(s==='closed'||t-e.desde>30000)&&(soz<3||t-a.em<20000)){soz++; anota('dono: '+(s==='closed'?'ligação morta':'30 s sem voltar')); conecta(D.atual)}},4000);
    D.fecha=function(avisaFim){ if(fim)return; fim=true; clearInterval(lim); if(avisaFim){if(D.elo)D.elo.recado({t:'fim'}); Object.keys(V).forEach(function(q){manda({t:'fim'},q)})}
      var e=D.elo; D.elo=null; if(e)setTimeout(e.fecha,avisaFim?120:0); M=null; C.fecha()};
    return D };

  /* ---------- quem recebe o link ----------
     o={codigo, eu (de EPSala.passe), midia, ao}.
     ao: 'falso' (alguém com o link respondeu sem ser quem o criou), 'sinal', 'ninguem' (a sala ainda não abriu), 'espere', 'cheia', 'nao', 'trocou' (outro aparelho tomou o lugar), 'ligando', 'ligada', 'caiu', 'fim', 'recado', 'aviso', 'rede' */
  EP.visita=function(o){ var G={elo:null}, vez=sorteia(20), visto=0, vistoS=0, maior=0, cedo={cx:'',l:[]}, M=o.midia, C, t=0, fim=false, fase='chamando', lento=false;
    C=canal(o.codigo,'visita',o.eu,{falso:function(){if(!fim)o.ao('falso')},pronto:function(){o.ao('sinal','pronto');bate(0)},ninguem:function(){lento=false; if(fase==='ligada')return; if(fase!=='caiu')fase='chamando'; o.ao('ninguem')},caiu:function(m){o.ao('sinal',m)},
      /* só vale o que foi escrito para esta entrada (k) e depois do último (s): recado antigo guardado por alguém não serve.
         As rotas (ice) podem passar na frente da oferta delas: esperam por ela, em vez de fazer a oferta parecer velha */
      msg:function(de,m){ if(fim||m.k!==vez||!(m.s>0))return; if(m.s>maior)maior=m.s;
        if(m.t==='ice'){ if(G.elo&&G.elo.cx===m.cx)G.elo.ice(m.c); else if(m.s>vistoS&&typeof m.cx==='string'){if(cedo.cx!==m.cx)cedo={cx:m.cx,l:[]}; if(cedo.l.length<60)cedo.l.push(m.c)} return}
        if(m.t==='sdp'){ if(!(m.s>vistoS)||!m.d||m.d.type!=='offer'||!m.cx)return; vistoS=m.s; if(m.s>visto)visto=m.s; if(!G.elo||G.elo.cx!==m.cx)novo(m.cx); G.elo.sdp(m.d,m.n);
          if(cedo.cx===m.cx){cedo.l.forEach(G.elo.ice);cedo={cx:'',l:[]}} return}
        if(!(m.s>visto))return; visto=m.s;
        if(m.t==='espere'){lento=true; fase='espera'; o.ao('espere')}
        else if(m.t==='cheia'){lento=true; fase='espera'; o.ao('cheia')}
        else if(m.t==='nao'||m.t==='fim'||m.t==='trocou')acaba(m.t);
        else if(m.t==='hora'){if(C.adianta(m.ate)&&fase!=='ligada')bate(0)} }});
    function acaba(q){var e=G.elo; G.elo=null; if(e)e.fecha(); G.fecha(); o.ao(q)}
    function novo(cx){ if(G.elo)G.elo.fecha(); lento=false; if(fase!=='caiu')fase='ligando'; o.ao('ligando');
      var E=G.elo=Elo({papel:'visita',cx:cx,midia:M,manda:function(m){C.manda(m)},
        aberto:function(){E.recado(estadoDe(M))}, recado:function(m){if(E!==G.elo)return; if(m.t==='fim'||m.t==='nao'||m.t==='trocou')acaba(m.t); else if(m.t==='est')o.ao('recado',limpaEst(m)); else if(m.t==='av')o.ao('aviso',{grava:m.estado==='gravando'||m.estado==='pausada'?m.estado:m.grava===true?'gravando':''})},
        ligada:function(){if(E===G.elo){fase='ligada';o.ao('ligada')}}, caiu:function(){if(E===G.elo){fase='caiu';o.ao('caiu');bate(1500)}}, rede:function(f){if(E===G.elo)o.ao('rede',f)}}) }
    /* bate à porta até ser atendida; ligada, fica quieta */
    function bate(ms){clearTimeout(t); if(fim)return; t=setTimeout(function(){ if(fim)return; if(fase!=='ligada'){anota('visita: bate, '+fase); C.manda({t:'oi',k:vez,v:maior,caiu:fase==='caiu'?1:0})}; bate(fase==='ligada'?3000:lento?8000:4000)},ms)}
    G.midia=function(){if(G.elo)G.elo.recado(estadoDe(M))};
    G.remoto=function(){return G.elo&&G.elo.ligou?G.elo.remoto:null};
    G.fecha=function(){fim=true; clearTimeout(t); C.fecha()};
    G.sai=function(){ if(fim)return; if(G.elo)G.elo.recado({t:'tchau'}); C.manda({t:'tchau'}); var e=G.elo; G.elo=null; if(e)setTimeout(e.fecha,120); G.fecha()};
    /* a página fechou ou recarregou: só dá tempo do recado direto */
    G.some=function(){if(G.elo)G.elo.recado({t:'tchau'})};
    return G };

  /* mantém a tela do celular acesa durante a chamada */
  var trava=null, querTrava=false;
  function trancaTela(){if(querTrava&&N.wakeLock&&document.visibilityState==='visible')N.wakeLock.request('screen').then(function(l){if(querTrava)trava=l; else l.release()},function(){})}
  EP.acesa=function(on){querTrava=on; if(on)trancaTela(); else if(trava){trava.release().catch(function(){});trava=null}};
  document.addEventListener('visibilitychange',trancaTela);

  /* rosto enche o quadro só quando a forma da imagem é parecida com a do quadro; senão aparece inteiro */
  EP.encaixa=function(v,inteiro){var a=v.videoWidth/v.videoHeight, b=v.clientWidth/v.clientHeight; v.style.objectFit=!inteiro&&a&&b&&Math.max(a/b,b/a)<1.35?'cover':'contain'};
  EP.ICO={mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',cam:'<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10.5l6-3.5v10l-6-3.5z"/>',
    tela:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 13V7.5M9.5 9.5L12 7l2.5 2.5M8 20h8"/>',aj:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    cheia:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',sai:'<path d="M3 14.5c5-5 13-5 18 0l-2.5 2.700-3.500-1.700v-2.300a11 11 0 0 0-6 0v2.300l-3.500 1.700z"/>'};
  EP.ico=function(k,off){return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+EP.ICO[k]+(off?'<path d="M4 4l16 16"/>':'')+'</svg>'};
})();
