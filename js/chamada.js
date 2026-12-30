/* A chamada no modo sessão (24/12/2026): botão "Iniciar chamada", link com código para o paciente, sala de espera e a
   chamada em si, sem sair das anotações e do prontuário. O motor (ligação entre os navegadores) é js/chamada-motor.js;
   a página de quem recebe o link é sala.html. O Meet continua como segunda opção (js/sessao.js).
   Guardado em S:
   - s.sala: o código do link, só desta sessão; some ao encerrar, e o link deixa de abrir. A chave que prova quem é o dono da
     sala não fica em S nem na cópia: mora só neste navegador (EPSala.chaveDe). Sem ela, a tela explica e cria link novo;
   - s.cham: {i,f,m}, a hora em que a chamada começou, a hora em que terminou e os minutos ligados;
   - S.salaUrl: o endereço público de sala.html, quando o app é aberto como arquivo do computador (ali o link não abriria
     para mais ninguém). Aberto pelo endereço público, o app usa a sala.html ao lado dele.
   Nada de imagem ou som é guardado.

   window.RastroChamada, para as outras partes:
   - estado(): 'fora', 'esperando' ou 'ligada'. Uma queda de até 20 segundos ainda conta como 'ligada'.
   - local() e remoto(): MediaStream ou null. local() é sempre o mesmo durante a chamada; ao trocar de microfone a faixa de
     dentro muda. remoto() é outro objeto quando a outra pessoa sai e volta.
   - ao(fn): fn(estado) a cada mudança de estado e também quando uma faixa muda; devolve a função que cancela.
   - avisa({grava:true,estado:'gravando'}): mostra à outra pessoa, na página dela, que a conversa está sendo gravada ou que a
     gravação está em pausa. Havendo RastroGravacao, vale o que ele diz na hora, e isso vai de novo a cada entrada ou volta.
   - mostra(pega, nome): manda ao paciente o que pega() devolver, no lugar da câmera. pega é chamada umas 5 vezes por segundo
     e devolve um canvas (só ele vai: nada do que estiver em volta) ou null; com null o paciente vê a câmera, nunca o último
     quadro, até vir um canvas de novo. Devolve true se começou, false se não há chamada ligada. Uma coisa por vez: começar
     outra troca a anterior. Acaba sozinho quando a chamada termina ou o paciente sai.
   - paraMostrar(): encerra. mostrando(): o nome do que está sendo mostrado, ou ''. */
(function(){
  'use strict';
  var R=window.Rastro, EP=window.EPSala, ACT=R.ACT, escH=R.escH, pad=R.pad, X=null, OUV=[], KG='easy-psico-chamada', saindo=0;
  function id(x){return document.getElementById(x)}
  function sess(){return X&&R.sessById(X.sid)}
  function hm(){var d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())}
  function guardaAba(){try{if(X&&X.fase!=='fora')sessionStorage.setItem(KG,JSON.stringify({sid:X.sid,cod:(sess()||{}).sala,modo:R.modo(),aceitos:X.D?X.D.aceitos:[],em:Date.now()})); else sessionStorage.removeItem(KG)}catch(e){}}
  function daAba(s){try{var g=JSON.parse(sessionStorage.getItem(KG)); return g&&g.sid===s.id&&g.modo===R.modo()&&g.cod===s.sala&&Date.now()-g.em<3*36e5?g:null}catch(e){return null}}

  /* ---------- o endereço da sala ---------- */
  function limpaBase(v){ v=String(v||'').trim(); if(!v)return ''; if(!/^[a-z][a-z0-9+.-]*:/i.test(v))v='https://'+v;
    try{var u=new URL(v)}catch(e){return ''} if(u.protocol!=='https:'&&!(u.protocol==='http:'&&daqui(u)))return ''; if(u.hostname.indexOf('.')<0&&!daqui(u))return '';
    u.hash='';u.search='';u.username='';u.password=''; if(!/sala\.html$/.test(u.pathname)){if(!/\/$/.test(u.pathname)&&!/\.html?$/.test(u.pathname))u.pathname+='/'; u=new URL('sala.html',u)} return u.href }
  function daqui(u){return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname)}
  function base(){return limpaBase(R.dados().salaUrl)||(/^https?:$/.test(location.protocol)?new URL('sala.html',location.href).href:'')}
  function link(s){var b=base(); return b&&EP.codOk(s.sala)?b+'#'+s.sala:''}
  function mensagem(s){return 'Olá! Este é o link da nossa sessão '+R.quando(s.date)+', às '+s.hora+':\n'+link(s)+'\n\nAbre no navegador do celular ou do computador, sem instalar nada. Quando ele perguntar pela câmera e pelo microfone, toque em Permitir. Se puder, use fone e fique num lugar reservado.'}

  /* ---------- estado ---------- */
  function estado(){ if(!X)return 'fora'; if(X.fase==='ligada')return 'ligada'; if(X.fase==='caiu')return Date.now()-X.caiuEm<20000?'ligada':'esperando'; return X.fase==='fora'?'fora':'esperando'}
  /* o ramo da gravação diz quando está gravando; o aviso aparece na página da outra pessoa */
  function agora(){var G=window.RastroGravacao, e; if(!G||!G.gravando)return {}; e=G.estado?G.estado():G.gravando()?'gravando':'fora'; return {grava:e==='gravando',estado:e}}
  function vigiaGrava(){var G=window.RastroGravacao; if(!G||!G.gravando)return; if(!vigiaGrava.ok&&G.ao){vigiaGrava.ok=1;G.ao(vigiaGrava)} if(X&&X.D)X.D.avisa(agora())}
  function avisa(){vigiaGrava(); var e=estado(); OUV.slice().forEach(function(f){try{f(e)}catch(x){console.error(x)}})}
  function conta(){ if(!X||!X.t0)return; var s=sess(); X.seg+=Date.now()-X.t0; X.t0=0; if(s&&s.cham){s.cham.f=hm(); s.cham.m=Math.max(1,Math.round(X.seg/60000)); R.guarda()}}
  function fase(f){ if(X.fase===f)return; X.fase=f; EP.acesa(f!=='fora'); guardaAba()}
  /* dois toques curtos, para quem está escrevendo saber que alguém chegou */
  function toca(){try{var A=window.AudioContext||window.webkitAudioContext, c=new A(); [660,880].forEach(function(hz,i){var o=c.createOscillator(), g=c.createGain(), t=c.currentTime+i*.18; o.frequency.value=hz; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.12,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+.32); o.connect(g).connect(c.destination); o.start(t); o.stop(t+.34)}); setTimeout(function(){c.close()},900)}catch(e){}}

  function ouve(){ var s=sess(); if(!s||X.D||!X.ch||s.sala!==X.ch.cod||!window.RTCPeerConnection)return; var eu=X; X.fila=0;
    X.D=EP.dono({codigo:s.sala,chave:X.ch,diz:agora,aceitos:X.aceitos||[],ao:function(k,d){if(X===eu)ev(k,d)}}) }
  function ev(k,d){
    if(k==='sinal')X.sinal=d;
    else if(k==='fila'){var n=X.D?X.D.fila().length:0; if(n>X.fila)toca(); X.fila=n; if(X.outra&&X.D&&X.D.fila().indexOf(X.outra)<0)X.outra=null}
    else if(k==='ligando'){if(X.fase!=='caiu'&&X.fase!=='fora')fase('ligando')}
    else if(k==='ligada'){var s=sess(); X.saiu=false; X.outra=null; if(!X.t0)X.t0=Date.now(); fase('ligada'); if(s&&!s.cham)s.cham={i:hm()}; if(s)R.guarda(); poeVideo(); X.D.midia(); clearTimeout(X.tc); avisa()}
    else if(k==='caiu'){X.fraca=false; X.caiuEm=Date.now(); conta(); fase('caiu'); clearTimeout(X.tc); X.tc=setTimeout(avisa,20100)}
    else if(k==='saiu'){conta(); X.saiu=true; X.la=null; X.fraca=false; fase('esperando'); paraMostrar(); if(X.M)X.M.paraTela(); poeVideo(); avisa()}
    else if(k==='outra'){X.outra=d; toca()}
    else if(k==='recado')X.la=d;
    else if(k==='rede')X.fraca=d;
    desenha() }

  /* a chave desta sala, se foi criada neste navegador; depois chama f */
  function acha(f){ var s=sess(), eu=X, cod=s&&s.sala; X.ch=null; X.sem=false; if(!EP.codOk(cod)||!window.crypto||!crypto.subtle){f();return}
    EP.chaveDe(cod).then(function(c){ if(X!==eu||(sess()||{}).sala!==cod)return; if(c){c.cod=cod;X.ch=c} X.sem=!c; f(); desenha()}) }
  /* novo: joga fora o link que houver e cria outro */
  function prepara(q,novo){ var s=sess(), eu=X; if(X.indo)return; X.indo=true;
    (EP.codOk(s.sala)&&!novo?EP.chaveDe(s.sala).then(function(c){return c&&{cod:s.sala,chave:c,velha:true}}):EP.cria()).then(function(r){ eu.indo=false; if(X!==eu||X.fase!=='fora')return; if(!r){X.sem=true;desenha();return}
      r.chave.cod=r.cod; X.ch=r.chave; X.sem=false; if(!r.velha){s.sala=r.cod; if(!R.guarda())R.toast('O link não ficou guardado: a memória do navegador está cheia.'); else if(!r.guardou)R.toast('Este navegador não guardou a chave da sala. Se a página recarregar, o link terá de ser outro.'); else if(novo)R.toast('Link novo. O anterior não abre mais.')}
      inicia(q)},function(){eu.indo=false; if(X===eu){X.erro='Não deu para criar o link. Tente de novo.';desenha()}}) }
  function inicia(q,novo){ var s=sess(); if(!s||X.fase!=='fora')return; X.erro='';
    if(!window.RTCPeerConnection||!navigator.mediaDevices||!window.crypto||!crypto.subtle){X.erro='Este navegador não faz chamada por aqui. Abra o Easy Psico no Chrome ou no Edge, ou use o Meet.'; desenha(); return}
    if(!base()){X.pede=true; desenha(); foca('#cv-base'); return}
    if(novo||!X.ch||X.ch.cod!==s.sala){prepara(q,novo);return}
    if(!X.D)ouve(); X.pede=false; X.seg=(Number(s.cham&&s.cham.m)||0)*60000; X.saiu=false; fase('esperando');
    var eu=X, M=X.M=EP.Midia(function(k,q2){if(X!==eu||eu.M!==M)return; if(k==='soltou')R.toast(q2==='audio'?(eu.M.temMic()?'O microfone mudou. Confira se o paciente ouve você.':'O microfone foi desligado do computador.'):eu.M.temCam()?'A câmera parou e voltou.':'A câmera foi desligada do computador.'); if(eu.D)eu.D.midia(); poeMini(); desenha(); avisa()});
    M.abre().then(function(){ if(X!==eu||eu.M!==M||!eu.D)return; eu.D.usa(M); if(q&&eu.D.fila().indexOf(q)>=0)eu.D.aceita(q); guardaAba(); desenha()});
    desenha(); avisa(); foca('.cv-copia') }
  /* desliga para as duas pontas. O link continua valendo até a sessão ser encerrada */
  function desliga(calado){ if(!X)return; conta(); clearTimeout(X.tc); paraMostrar(true); var estava=X.fase!=='fora', D=X.D, M=X.M; X.D=X.M=null; X.la=null; X.outra=null; X.fraca=false; X.saiu=false; X.conf=0; X.aceitos=[]; X.aj=false; if(X.nv){X.nv();X.nv=null}
    if(D){D.fecha(true); saindo=Date.now()} if(M)setTimeout(M.fecha,150); fase('fora'); if(document.fullscreenElement)document.exitFullscreen().catch(function(){});
    poeVideo(); poeMini(); if(estava)avisa(); if(!calado){desenha(); foca('.cv-ini'); var eu=X; setTimeout(function(){if(X===eu&&X.fase==='fora')ouve()},1200)} }

  /* ---------- a tela ---------- */
  function foca(q){var c=id('ss-cham'), e=c&&c.querySelector(q); if(e)e.focus({preventScroll:true})}
  function b(act,ico,nome,x){x=x||{}; return '<button type="button" class="cv-bt'+(x.c?' '+x.c:'')+'" data-act="'+act+'"'+(x.p==null?'':' aria-pressed="'+x.p+'"')+' aria-label="'+escH(nome)+'" title="'+escH(nome)+'">'+EP.ico(ico,x.off)+'</button>'}
  function monta(){ var cv=id('cv'); if(!cv)return;
    cv.innerHTML='<video class="cv-r" id="cv-r" autoplay playsinline></video><div class="cv-c" id="cv-c"></div><div class="cv-m" id="cv-mb"><video id="cv-m" autoplay playsinline muted></video><span></span></div>'
      +'<div class="cv-avs" id="cv-avs" role="status"></div><div class="cv-aj" id="cv-aj" role="dialog" aria-label="Som e câmera" hidden></div><div class="cv-b" id="cv-b" role="group" aria-label="Controles da chamada"></div>';
    var r=id('cv-r'); r.addEventListener('resize',ajeita); poeVideo(); poeMini(); desenha() }
  function ajeita(){var v=id('cv-r'); if(v&&v.videoWidth)EP.encaixa(v,X&&X.la&&X.la.tela)}
  addEventListener('resize',ajeita);
  function poeVideo(){var v=id('cv-r'), m=remoto(); if(!v)return; if(v.srcObject!==m)v.srcObject=m; if(!m)return; if(X.M)EP.saida(v,X.M.saida()); v.play().then(function(){if(X&&X.mudo){X.mudo=false;desenha()}},function(e){if(X&&e.name==='NotAllowedError'&&!X.mudo){X.mudo=true;desenha()}})}
  function poeMini(){var v=id('cv-m'); if(!v||!X)return; var M=X.M, m=M&&(M.tela?new MediaStream([M.tela]):M.local); v.parentNode.classList.toggle('tela',!!(M&&M.tela)); if(!m){v.srcObject=null;return} if(M.tela||v.srcObject!==m)v.srcObject=m; v.play().catch(function(){})}
  function comLousa(){var e=id('ss-tela'); return !!e&&e.classList.contains('com-lousa')}

  var ERRO={negado:'O navegador não deixou. Clique no cadeado ao lado do endereço, permita e tente de novo.',sem:'Nenhum aparelho encontrado.',ocupado:'Outro programa está usando. Feche o Meet, o Zoom ou outra aba e tente de novo.',erro:'Não abriu. Tente de novo.',navegador:'Este navegador não deixa usar.'};
  function centro(s){ var p=R.pac(s.pid), h='', f=X.fase, fl=X.D?X.D.fila():[];
    if(f==='fora'){ h='<p class="ss-cn">'+escH(p.nome)+'</p>';
      if(X.pede){var b0=R.dados().salaUrl||''; return h+'<form class="ss-mf" id="cv-fb" novalidate><label for="cv-base">Endereço público do Easy Psico</label><div><input id="cv-base" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://" value="'+escH(b0)+'" aria-describedby="cv-bm"><button class="ss-mb" type="submit">Guardar</button></div><p class="ss-ch-t'+(X.erro?' er':'')+'" id="cv-bm">'+(escH(X.erro)||'O Easy Psico está aberto como arquivo deste computador, e o paciente não consegue abrir um arquivo seu. Cole o endereço em que ele está publicado. É uma vez só.')+'</p><button type="button" class="ss-tr" data-act="cv-base-x">Agora não</button></form>'}
      if(X.sem)h+='<p class="ss-ch-t">O link desta sessão foi criado em outro navegador, e só ele abre aquela sala. Para atender por aqui, crie um link novo e mande ao paciente. Quem abrir o anterior fica esperando.</p><button type="button" class="ss-ir cv-ini" data-act="cv-ini" data-novo="1">'+EP.ico('cam')+'<span>Criar link novo</span></button>';
      else if(fl.length)h+='<p class="ss-ch-t">Já tem alguém na sala de espera.</p><button type="button" class="ss-ir cv-ini" data-act="cv-ini" data-q="'+fl[0]+'">'+EP.ico('cam')+'<span>Deixar entrar</span></button>';
      else h+='<button type="button" class="ss-ir cv-ini" data-act="cv-ini">'+EP.ico('cam')+'<span>Iniciar chamada</span></button><p class="ss-ch-t">'+(s.cham&&s.cham.f?'Última chamada desta sessão: das '+escH(s.cham.i)+' às '+escH(s.cham.f)+'.':'O paciente entra por um link, sem instalar nada.')+'</p>';
      if(X.erro)h+='<p class="ss-ch-t er" role="alert">'+escH(X.erro)+'</p>';
      if(R.dados().salaUrl)h+='<button type="button" class="ss-tr" data-act="cv-base-a">Endereço da sala</button>';
      return h }
    if(f==='esperando'){
      if(fl.length)return '<h3>'+(fl.length>1?'Tem mais de uma pessoa na sala de espera':'Tem alguém na sala de espera')+'</h3><p class="ss-ch-t">Abriu pelo link desta sessão.</p><button type="button" class="ss-ir" data-act="cv-entra" data-q="'+fl[0]+'"><span>Deixar entrar</span></button><button type="button" class="ss-tr" data-act="cv-fora" data-q="'+fl[0]+'">Não é quem eu espero</button>';
      var so=daqui(new URL(base()));
      return (X.saiu?'<h3>O paciente saiu da chamada</h3><p class="ss-ch-t">Se abrir o link de novo, entra direto.</p>':'<h3>Mande o link ao paciente</h3><p class="ss-ch-t">Você é avisado aqui quando ele abrir. O link vale só para esta sessão.</p>')
        +(so?'<p class="ss-ch-t er">Este link só abre neste computador, porque o Easy Psico não está no endereço público.</p>':'')
        +'<button type="button" class="ss-ir cv-copia" data-act="cv-copia"><span>Copiar mensagem</span></button><button type="button" class="ss-tr" data-act="cv-link">Copiar só o link</button>' }
    if(f==='ligando')return '<h3>Conectando…</h3>';
    if(f==='ligada'&&X.la&&!X.la.cam&&!X.la.tela)return '<p class="ss-cn">'+escH(p.nome)+'</p><p class="ss-ch-t">'+(X.la.mic?'Está sem câmera. Você ouve normalmente.':'Está sem câmera e sem microfone.')+'</p>';
    return '' }
  function avisos(){ var l=[], M=X.M, f=X.fase; if(f==='fora')return l;
    if(X.sinal==='biblioteca'&&f!=='ligada')l.push(['er','A sala não abriu. Confira a internet. Tentando de novo.']);
    else if(X.sinal==='rede'&&f!=='ligada')l.push(['er','Sem contato com o serviço que liga as duas pontas. Tentando de novo.']);
    else if(X.sinal==='ocupado'&&f!=='ligada')l.push(['er','Esta sala está aberta em outra janela. Feche a outra para usar aqui. Se não há outra, troque o link no botão Som, câmera e link.']);
    if(f==='caiu')l.push(X.D&&X.D.fila().length?['at','A conexão caiu, e alguém abriu o link agora.','cv-entra','Deixar entrar']:['er','A conexão caiu. Voltando sozinha…']);
    else if(X.fraca)l.push(['at','Conexão fraca. Desligar a câmera ajuda o som.']);
    if(X.mudo)l.push(['at','O navegador segurou o som.','cv-som','Ouvir']);
    if(X.outra&&f!=='esperando'&&!(f==='caiu'&&X.D&&X.D.fila().length))l.push(['at','Outra pessoa abriu este link.','cv-troca','Trocar por ela','cv-outra-x','Deixar de fora']);
    /* um botão de parar só: com a lousa aberta é o da barra de cima; fora dela, o deste aviso */
    var pr=X.mo&&comLousa()?[]:['cv-tela','Parar'];
    if(X.mo)l.push(X.mo.t?['','O paciente está vendo'+(/^(a|o|as|os) /.test(X.mo.n)?' ':': ')+escH(X.mo.n)+'.'].concat(pr):['at','Nada para mostrar agora: o paciente vê você.'].concat(pr));
    else if(M&&M.tela)l.push(X.inteira?['at','O paciente está vendo sua tela inteira, com as suas anotações.'].concat(pr):['','O paciente está vendo a janela que você escolheu. Se for a do Easy Psico, ele vê também as suas anotações.'].concat(pr));
    if(M&&M.erro.audio)l.push(['er','Microfone: '+ERRO[M.erro.audio],'cv-mic','Tentar de novo']); else if(M&&M.temMic()&&!M.micOn)l.push(['at','Seu microfone está desligado.']);
    if(M&&M.erro.video&&!M.temCam())l.push(['er','Câmera: '+ERRO[M.erro.video],'cv-cam','Tentar de novo']);
    if(f==='ligada'&&X.la&&!X.la.mic&&(X.la.cam||X.la.tela))l.push(['','O paciente está com o microfone desligado.']);
    return l.slice(0,3) }
  function troca(e,h){if(e&&e._h!==h){e._h=h;var a=document.activeElement, at=a&&e.contains(a)?a.getAttribute('data-act'):null; e.innerHTML=h; if(at){var n=e.querySelector('[data-act="'+at+'"]')||id('ss-cham').querySelector('[data-act="'+at+'"]')||e.querySelector('button'); if(n)n.focus({preventScroll:true})}}}
  function desenha(){ var c=id('ss-cham'), s=sess(), M; if(!c||!s||!id('cv-c'))return; M=X.M;
    var f=X.fase, vendo=f==='ligada'||f==='caiu', im=vendo&&(!X.la||X.la.cam||X.la.tela);
    c.dataset.ch=f==='fora'?'fora':vendo?'ligada':'esperando'; id('ss-tela').dataset.ch=c.dataset.ch;
    c.classList.toggle('caiu',f==='caiu'); id('cv-r').hidden=!im;
    var ce=id('cv-c'); if(!(X.pede&&ce.querySelector('#cv-base')&&ce._p===X.erro)){troca(ce,centro(s)); ce._p=X.erro}
    troca(id('cv-avs'),avisos().map(function(a){return '<p class="cv-av '+a[0]+'"><span>'+a[1]+'</span>'+(a[2]?'<button type="button" data-act="'+a[2]+'">'+a[3]+'</button>':'')+(a[4]?'<button type="button" data-act="'+a[4]+'">'+a[5]+'</button>':'')+'</p>'}).join(''));
    var mb=id('cv-mb'), tem=M&&(M.tela||M.temCam()); mb.hidden=f==='fora'; mb.classList.toggle('sem',!tem); mb.lastChild.textContent=tem?'':M&&M.camOn&&!M.erro.video?'Abrindo a câmera…':'Sua câmera está desligada';
    var on=M&&M.micOn&&!M.erro.audio, cm=M&&M.camOn&&(M.temCam()||!M.erro.video);
    troca(id('cv-b'),f==='fora'?'':b('cv-mic','mic',on?'Desligar o microfone':'Ligar o microfone',{off:!on,c:on?'':'off'})+b('cv-cam','cam',cm?'Desligar a câmera':'Ligar a câmera',{off:!cm,c:cm?'':'off'})
      +(vendo&&M&&!M.tela&&!X.mo&&M.podeTela()?b('cv-tela','tela','Mostrar uma janela ao paciente'):'')
      +(vendo&&M?'<button type="button" class="cv-bt cv-lb" data-act="cv-lousa" aria-pressed="'+!!X.mo+'">'+(X.mo?'<span>Parar<i> de mostrar</i></span>':'<span>Mostrar<i> ao paciente</i></span>')+'</button>':'')
      +b('cv-aj','aj','Som, câmera e link',{p:!!X.aj})+(document.fullscreenEnabled?b('cv-cheia','cheia','Tela cheia',{p:!!document.fullscreenElement}):'')+b('cv-sai','sai',vendo?'Desligar a chamada':'Fechar a sala',{c:'sai'}));
    id('cv-aj').hidden=!X.aj; ajeita(); if(f==='ligada')poeVideo() }

  /* ---------- painel de som e câmera ---------- */
  function painel(){ var e=id('cv-aj'); if(!X.M)return; X.M.lista().then(function(l){ if(!X||!X.M||!X.aj)return;
      var sel=function(k,t,v){return l[k].length?'<label>'+t+'<select data-cvs="'+k+'">'+l[k].map(function(d,i){return '<option value="'+escH(d.id)+'"'+(d.id===v?' selected':'')+'>'+escH(d.n||t+' '+(i+1))+'</option>'}).join('')+'</select></label>':''};
      e.innerHTML='<div class="cv-ajt"><h3>Som, câmera e link</h3><button type="button" data-act="cv-aj" aria-label="Fechar">×</button></div>'+sel('audio','Microfone',X.M.usado('audio'))+'<div class="cv-nv" aria-hidden="true"><i id="cv-nv"></i></div>'+sel('video','Câmera',X.M.usado('video'))+(EP.podeSaida()?sel('saida','Saída de som',X.M.saida()||'default'):'')
        +'<div class="cv-ajl"><button type="button" class="ss-mb" data-act="cv-copia">Copiar a mensagem com o link</button>'+(X.fase==='esperando'?'<button type="button" class="ss-tr" data-act="cv-novo">Trocar o link desta sessão</button>':'')+'</div>';
      if(X.nv)X.nv(); X.nv=EP.nivel(X.M.local,function(n){var i=id('cv-nv'); if(i)i.style.transform='scaleX('+n.toFixed(2)+')'}); var a=e.querySelector('select,button'); if(a)a.focus({preventScroll:true}) }) }
  function fechaPainel(){if(!X||!X.aj)return; X.aj=false; if(X.nv){X.nv();X.nv=null} desenha(); foca('.cv-b [data-act="cv-aj"]')}
  document.addEventListener('change',function(ev2){var t=ev2.target, k=t.dataset&&t.dataset.cvs; if(!k||!X||!X.M)return; X.M.troca(k,t.value).then(function(ok){ if(!X)return; if(k==='saida')EP.saida(id('cv-r'),t.value); else if(!ok)R.toast('Esse aparelho não abriu. Ficou o de antes.'); if(X.aj)painel()})});

  /* ---------- mostrar ao paciente: só o canvas recebido, copiado quando muda; menus, anotações e prontuário não vão ---------- */
  function mostra(pega,nome){ if(!X||!X.M||(X.fase!=='ligada'&&X.fase!=='caiu')||typeof pega!=='function')return false;
    var c=document.createElement('canvas'), t=document.createElement('canvas'), g=c.getContext('2d'), gt=t.getContext('2d',{willReadFrequently:true}), M=X.M, eu=X, ult=0, em=0, mo={n:String(nome||'o que você escolheu').slice(0,80),t:null,f:pega};
    if(!c.captureStream)return false; if(X.mo)clearInterval(X.mo.r); X.mo=mo;
    function nada(){if(mo.t){mo.t=null;M.paraTela()}}
    function passo(){ if(X!==eu||eu.mo!==mo){clearInterval(mo.r);return} if(mo.t&&M.tela!==mo.t){paraMostrar();return} /* outra coisa tomou o lugar */
      var a=null, k, w, h, s=2166136261, p, i, ag=Date.now(); try{a=pega()}catch(e){console.error(e)}
      if(!a||!a.width||!a.height){nada();return}
      k=Math.min(1,1280/Math.max(a.width,a.height)); w=Math.max(2,Math.round(a.width*k/2)*2); h=Math.max(2,Math.round(a.height*k/2)*2); if(t.width!==w||t.height!==h){t.width=w;t.height=h}
      gt.fillStyle='#fff'; gt.fillRect(0,0,w,h);
      try{gt.drawImage(a,0,0,w,h); p=new Uint32Array(gt.getImageData(0,0,w,h).data.buffer)}catch(e){nada();return}
      for(i=0;i<p.length;i++)s=Math.imul(s^p[i],16777619);
      if(mo.t&&s===ult&&ag-em<1000)return; /* parado, repete uma vez por segundo: é o que quem volta de uma queda recebe */
      if(c.width!==w||c.height!==h){c.width=w;c.height=h} g.drawImage(t,0,0); ult=s; em=ag;
      if(!mo.t)mo.t=M.mostra(c.captureStream(5).getVideoTracks()[0]) }
    passo(); if(eu.mo!==mo)return false; if(!mo.t&&M.tela)M.paraTela(); mo.r=setInterval(passo,200); desenha(); avisa(); return true }
  function paraMostrar(calado){ if(!X||!X.mo)return; var mo=X.mo; X.mo=null; clearInterval(mo.r); if(X.M&&mo.t&&X.M.tela===mo.t)X.M.paraTela(calado); if(!calado){desenha();avisa()} }
  /* a lousa aberta agora, no meio da sessão ou em tela cheia. Fechou ou abriu outro desenho: null, e o paciente volta à câmera */
  function daLousa(){ var L=window.RastroLousa, k=L&&L.aberta(), c=document.createElement('canvas'); return function f(){ if(k&&L.tela(k,c))return c; if(!k||L.aberta()!==k)setTimeout(function(){if(X&&X.mo&&X.mo.f===f)paraMostrar()},0); return null} }

  /* ---------- botões ---------- */
  var A={
    'cv-ini':function(e){inicia(e.dataset.q,!!e.dataset.novo)},
    'cv-entra':function(e){if(X.D&&X.M){X.D.aceita(e.dataset.q||X.D.fila()[0]);guardaAba();desenha()}},
    'cv-fora':function(e){if(X.D){X.D.recusa(e.dataset.q);R.toast('Ficou de fora. Se o link foi parar com outra pessoa, troque o link.')}},
    'cv-troca':function(){var q=X.outra; X.outra=null; if(X.D&&q){X.D.aceita(q);guardaAba()} desenha()},
    'cv-outra-x':function(){var q=X.outra; X.outra=null; if(X.D&&q)X.D.recusa(q); desenha()},
    'cv-copia':function(){var s=sess(); R.copy(mensagem(s),'Mensagem copiada. Cole na conversa com o paciente.')},
    'cv-link':function(){R.copy(link(sess()),'Link copiado.')},
    'cv-novo':function(){desliga(true); desenha(); inicia(null,true)},
    'cv-mic':function(){var M=X.M; if(M)M.mic(M.erro.audio?true:!M.micOn)},
    'cv-cam':function(){var M=X.M; if(M)M.cam(!M.temCam())},
    'cv-tela':function(){var M=X.M; if(!M)return; if(X.mo){paraMostrar();return} if(M.tela){M.paraTela();return}
      M.abreTela().then(function(t){ if(!X||X.M!==M||(X.fase!=='ligada'&&X.fase!=='caiu')){M.paraTela();return} X.inteira=!!t&&t.getSettings().displaySurface==='monitor'; desenha()},function(e){if(e.name!=='NotAllowedError')R.toast('Não deu para mostrar a janela.')})},
    'cv-lousa':function(){ if(X.mo){paraMostrar();return} var f=daLousa(); if(!f()||!mostra(f,'a lousa'))R.toast('A lousa ainda não abriu.')},
    'cv-aj':function(){if(X.aj)fechaPainel(); else{X.aj=true;desenha();painel()}},
    'cv-cheia':function(){if(document.fullscreenElement)document.exitFullscreen(); else id('ss-tela').requestFullscreen().catch(function(){})},
    'cv-som':function(){poeVideo()},
    'cv-sai':function(e){ if((X.fase==='ligada'||X.fase==='caiu')&&!(X.conf>Date.now()-4000)){X.conf=Date.now(); R.toast('Toque de novo para desligar a chamada.'); e.classList.add('conf'); setTimeout(function(){if(e.isConnected)e.classList.remove('conf')},4000); return} desliga()},
    'cv-base-a':function(){X.pede=true;desenha();foca('#cv-base')},
    'cv-base-x':function(){X.pede=false;X.erro='';desenha();foca('.cv-ini')}};
  Object.keys(A).forEach(function(k){ACT[k]=function(e){if(X)A[k](e)}});
  document.addEventListener('submit',function(e){ if(e.target.id!=='cv-fb')return; e.preventDefault(); if(!X)return; var v=id('cv-base').value.trim(), u=limpaBase(v), S=R.dados();
    if(!v&&S.salaUrl){delete S.salaUrl;R.guarda();X.pede=false;X.erro='';desenha();R.toast('Endereço da sala tirado.');return}
    if(!u){X.erro='Isso não parece um endereço. Ele começa com https://';desenha();var i=id('cv-base');i.value=v;i.setAttribute('aria-invalid','true');i.focus();return}
    S.salaUrl=u; R.guarda(); X.pede=false; X.erro=''; desenha(); R.toast('Endereço guardado.'); foca('.cv-ini')});
  /* na tela cheia só aparece o que está dentro dela: os recados do app entram junto e voltam ao sair */
  function recados(){var t=id('toast'), e=document.fullscreenElement, on=e&&e.id==='ss-tela'?e:document.body; if(t&&t.parentNode!==on)on.appendChild(t)}
  document.addEventListener('fullscreenchange',function(){recados(); if(X)desenha()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&X&&X.aj){e.preventDefault();e.stopImmediatePropagation();fechaPainel()}},true);
  addEventListener('beforeunload',function(e){if(X&&(X.fase==='ligada'||X.fase==='caiu')){e.preventDefault();e.returnValue=''}});
  addEventListener('pagehide',function(){conta();guardaAba()});

  /* ---------- encaixe com o modo sessão ---------- */
  function entra(s){ if(X&&X.sid===s.id){monta();return} if(X)sai();
    var g=daAba(s); X={sid:s.id,fase:'fora',D:null,M:null,fila:0,seg:0,t0:0,aceitos:g?g.aceitos:[],erro:'',conf:0}; monta();
    vigiaGrava();
    var eu=X, vai=function(){if(X!==eu||X.fase!=='fora')return; if(g&&X.ch)inicia(); else if(R.isFut(s))ouve()}; acha(function(){var falta=1200-(Date.now()-saindo); if(falta>0)setTimeout(vai,falta); else vai()}) }
  function sai(){ if(!X)return; var t=id('toast'); if(t&&t.parentNode!==document.body)document.body.appendChild(t); desliga(true); X=null; guardaAba0()}
  function guardaAba0(){try{sessionStorage.removeItem(KG)}catch(e){}}
  function remoto(){return X&&X.D&&(X.fase==='ligada'||X.fase==='caiu')?X.D.remoto():null}
  window.RastroChamada={estado:estado,local:function(){return X&&X.M?X.M.local:null},remoto:remoto,
    ao:function(f){OUV.push(f);return function(){OUV=OUV.filter(function(x){return x!==f})}},
    avisa:function(x){if(X&&X.D)X.D.avisa(Object.assign({},x,agora()))},
    mostra:mostra, paraMostrar:function(){paraMostrar()}, mostrando:function(){return X&&X.mo?X.mo.n:''},
    link:link,mensagem:mensagem,entra:entra,sai:sai,
    /* tem alguém na linha? as saídas do modo sessão perguntam antes de derrubar */
    naLinha:function(){return !!X&&(X.fase==='ligada'||X.fase==='caiu')},
    /* trocar ou fechar o desenho nunca mostra o novo sem querer */
    lousaFora:function(){paraMostrar()}, desenha:function(){if(X)desenha()}};
})();
