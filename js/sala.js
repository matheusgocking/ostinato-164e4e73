/* Página de quem recebe o link da chamada (sala.html, 24/12/2026). Conferir câmera e microfone, entrar, esperar, conversar, sair.
   Não conhece o app. O código da sala vem depois do # do endereço, que o navegador não manda a servidor nenhum.
   Nada fica guardado além, nesta aba, de uma chave sorteada que deixa voltar direto se a página recarregar. */
(function(){
  'use strict';
  var EP=window.EPSala, COD=(location.hash||'').slice(1).replace(/[^A-Za-z0-9]/g,''), KG='ep-lugar', T='inicio', M=null, G=null, la=null, rede=false, som=false, grava='', off='', aj=false, nv=null, sairEm=0, lugar=leLugar(), pedindo=false, falso=false, entrada=0;
  function id(x){return document.getElementById(x)}
  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function leLugar(){var g; try{g=JSON.parse(sessionStorage.getItem(KG))}catch(e){} if(!g||g.c!==COD)g={c:COD,j:null,d:0}; return g}
  function poeLugar(d){lugar.d=d; try{sessionStorage.setItem(KG,JSON.stringify(lugar))}catch(e){}}
  /* a chave desta aba: quem já foi aceito volta por ela */
  function passe(){return EP.passe(lugar.j).catch(function(){return EP.passe()}).then(function(p){lugar.j=p.jwk; poeLugar(lugar.d); return p})}
  var IOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1), CEL=IOS||/Android/.test(navigator.userAgent);
  function bt(a,t,c){return '<button type="button" class="sl-bt'+(c?' '+c:'')+'" data-a="'+a+'">'+t+'</button>'}

  function como(){return IOS?'No iPhone: abra os Ajustes, procure o navegador que você usa e permita Câmera e Microfone. Depois volte aqui.'
    :CEL?'Toque no desenho ao lado do endereço, no alto da tela, depois em Permissões, e permita Câmera e Microfone.':'Clique no desenho ao lado do endereço, no alto da tela, e permita Câmera e Microfone.'}
  function texto(){ var e=M&&M.erro||{}, ea=e.audio, ev=e.video;
    if(T==='sem')return '<h1>Este link está incompleto</h1><p>Volte à mensagem que você recebeu e toque no link inteiro. Se continuar assim, peça um link novo.</p>';
    if(T==='velho')return '<h1>Este navegador não faz chamada</h1><p>Abra o link no '+(IOS?'Safari':'Chrome')+'. Se você tocou no link dentro de outro aplicativo, copie o endereço e cole lá.</p>'+bt('copia','Copiar o endereço','pri');
    if(T==='inicio')return '<h1>Vamos ligar a câmera e o microfone</h1><p>O navegador vai perguntar se pode usar os dois. Toque em <b>Permitir</b>.</p>'+bt('ligar',pedindo?'Esperando você permitir…':'Ligar câmera e microfone','pri')+'<p class="peq">O vídeo vai direto para a pessoa que convidou você, cifrado. O psicólogo só pode gravar a sessão com o seu consentimento, e enquanto grava o aviso aparece aqui na tela.</p>';
    if(T==='previa'){
      if(ea==='negado')return '<h1>O navegador não deixou usar o microfone</h1><p>'+como()+'</p>'+bt('ligar','Tentar de novo','pri')+bt('entrar','Entrar só para ouvir');
      var h=ea?'<h1>O microfone não abriu</h1><p>'+(ea==='sem'?'Nenhum microfone foi encontrado. Ligue um fone com microfone e tente de novo.':'Outro programa pode estar usando. Feche outras chamadas e tente de novo.')+'</p>'+bt('ligar','Tentar de novo','pri')
        :'<h1>'+(ev?'O microfone está funcionando?':'Você está se vendo e se ouvindo?')+'</h1><p>Fale alguma coisa: a barra verde tem de se mexer.</p><div class="sl-nv" aria-hidden="true"><i id="sl-nv"></i></div>';
      if(!ea&&ev)h+='<p class="av">'+(ev==='negado'?'A câmera não foi permitida. '+como():ev==='sem'?'Nenhuma câmera foi encontrada.':'A câmera não abriu. Outro programa pode estar usando.')+' Dá para entrar só com o som.</p>';
      return h+bt('entrar',ea?'Entrar só para ouvir':'Entrar na chamada',ea?'':'pri')+bt('aj','Trocar câmera ou microfone','lk') }
    if(T==='chamando'&&falso)return '<h1>Quem respondeu não é quem mandou o link</h1><p>Alguém abriu esta sala sem ser a pessoa que convidou você, e por isso a chamada não começou. Avise quem mandou o link e peça um novo.</p>'+bt('sair','Sair','pri');
    if(T==='chamando')return '<h1>A sala ainda não abriu</h1><p>Deixe esta página aberta. Você entra na sala de espera assim que a outra pessoa chegar.</p>'+(off?'<p class="av">'+off+'</p>':'')+bt('sair','Sair','lk');
    if(T==='espera')return '<h1>Você está na sala de espera</h1><p>A outra pessoa já foi avisada. A chamada começa quando ela deixar você entrar.</p>'+bt('sair','Sair','lk');
    if(T==='cheia')return '<h1>Já tem alguém nesta chamada</h1><p>Se foi você, em outro aparelho, saia por lá. Esta página continua tentando.</p>'+bt('sair','Sair','lk');
    if(T==='ligando')return '<h1>Entrando…</h1>';
    if(T==='nao')return '<h1>A chamada não foi aceita</h1><p>Fale com quem mandou o link para você.</p>';
    if(T==='trocou')return '<h1>A chamada seguiu em outro aparelho</h1><p>Pode fechar esta página.</p>';
    if(T==='fim')return '<h1>A chamada terminou</h1><p>Pode fechar esta página.</p>'+bt('entrar','Entrar de novo','lk');
    if(T==='saiu')return '<h1>Você saiu da chamada</h1><p>Pode fechar esta página.</p>'+bt('entrar','Voltar para a chamada');
    return '' }
  function ctl(a,ico,nome,x){x=x||{}; return '<button type="button" class="sl-c'+(x.c?' '+x.c:'')+'" data-a="'+a+'" aria-label="'+nome+'">'+EP.ico(ico,x.off)+'<span>'+(x.t||nome)+'</span></button>'}
  function vendo(){return T==='ligada'||T==='caiu'}
  function troca(e,h){if(e._h===h)return; var a=document.activeElement, f=a&&e.contains(a)&&a.getAttribute('data-a'); e._h=h; e.innerHTML=h; var n=f&&e.querySelector('[data-a="'+f+'"]'); if(n)n.focus({preventScroll:true})}
  function desenha(){ var v=vendo(), mb=id('sl-mb'), s=id('sl-sem'); id('sl').dataset.t=v?'ligada':T; id('sl').classList.toggle('caiu',T==='caiu');
    troca(id('sl-txt'),v?'':texto());
    var tem=M&&(M.temCam()||M.tela), final=T==='fim'||T==='saiu'||T==='nao'||T==='trocou'||T==='sem'||T==='velho'; mb.hidden=!M||final||(T==='inicio'); mb.classList.toggle('sem',!tem); mb.classList.toggle('tela',!!(M&&M.tela)); id('sl-ms').textContent=M&&!tem?(M.camOn&&!M.erro.video?'Abrindo a câmera…':'Sua câmera está desligada'):'';
    var im=v&&(!la||la.cam||la.tela); id('sl-r').hidden=!im; s.hidden=!v||im; if(!s.hidden)s.textContent=la&&!la.mic?'A outra pessoa está sem câmera e sem microfone.':'A outra pessoa está sem câmera. Dá para conversar normalmente.';
    var on=M&&M.temMic()&&M.micOn, cm=M&&M.temCam();
    troca(id('sl-b'),!v||!M?'':ctl('mic','mic',on?'Desligar o microfone':'Ligar o microfone',{off:!on,c:on?'':'off',t:'Microfone'})+ctl('cam','cam',cm?'Desligar a câmera':'Ligar a câmera',{off:!cm,c:cm?'':'off',t:'Câmera'})+ctl('aj','aj','Ajustes de som e câmera',{t:'Ajustes',c:aj?'on':''})+ctl('sair','sai','Sair da chamada',{t:'Sair',c:'sai'}));
    var l=[]; if(v){ if(off&&T==='caiu')l.push(['er',off]); else if(T==='caiu')l.push(['er','A conexão caiu. Voltando sozinha…']); else if(rede)l.push(['at','Conexão fraca. Chegue perto do Wi-Fi ou desligue a câmera.']);
      if(som)l.push(['at','O som está desligado.','som','Ligar o som']); if(M&&M.perdeu.audio&&!M.temMic())l.push(['er',M.perdeu.audio===1?'Seu microfone parou. Ele volta sozinho quando o aparelho reaparecer.':'O microfone não abriu.','mic','Tentar de novo']); else if(!on)l.push(['at','Seu microfone está desligado.']); if(M&&M.perdeu.video&&!M.temCam())l.push(['er',M.perdeu.video===1?'Sua câmera parou. Ela volta sozinha quando o aparelho reaparecer.':'A câmera não abriu.','cam','Tentar de novo']); if(la&&!la.mic&&la.cam)l.push(['','A outra pessoa está com o microfone desligado.']); if(M&&M.tela)l.push(['','A outra pessoa está vendo a sua tela.','tela','Parar']) }
    if(grava&&v)l.unshift(grava==='pausada'?['at','A gravação está em pausa.']:['er','Esta conversa está sendo gravada.']);
    troca(id('sl-avs'),l.slice(0,3).map(function(a){return '<p class="'+a[0]+'"><span>'+a[1]+'</span>'+(a[2]?'<button type="button" data-a="'+a[2]+'">'+a[3]+'</button>':'')+'</p>'}).join(''));
    id('sl-aj').hidden=!aj; barra(T==='previa'&&!aj); ajeita() }
  function barra(quer){ if(nv&&(!quer||nv.m!==M||nv.t!==M.usado('audio')))fechaNv(); if(quer&&!nv&&M&&M.temMic())nv={m:M,t:M.usado('audio'),para:EP.nivel(M.local,function(n){var i=id('sl-nv'); if(i)i.style.transform='scaleX('+n.toFixed(2)+')'})} }
  function fechaNv(){if(nv){nv.para();nv=null}}
  function ajeita(){var v=id('sl-r'); if(v.videoWidth)EP.encaixa(v,la&&la.tela)}
  function poeMini(){var v=id('sl-m'), m=M&&(M.tela?new MediaStream([M.tela]):M.local); if(!m){v.srcObject=null;return} if(M.tela||v.srcObject!==m)v.srcObject=m; v.play().catch(function(){})}
  function poeVideo(){var v=id('sl-r'), m=G&&G.remoto(); if(v.srcObject!==m)v.srcObject=m||null; if(!m)return; if(M)EP.saida(v,M.saida()); v.play().then(function(){if(som){som=false;desenha()}},function(e){if(e.name==='NotAllowedError'&&!som){som=true;desenha()}})}
  function vai(t){T=t; desenha()}

  function abreMidia(){ if(M)M.fecha(); pedindo=true; /* devolve false se outra abertura passou na frente */ var eu=M=EP.Midia(function(k,q){if(M!==eu)return; if(G)G.midia(); poeMini(); if(!pedindo)desenha()}); desenha(); return M.abre().then(function(){if(M!==eu)return false; pedindo=false; poeMini(); return true}) }
  function entra(){ if(G||!M)return; var n=++entrada; poeLugar(1); off=''; la=null; grava=''; rede=false; falso=false; T='chamando'; EP.acesa(true); desenha();
    passe().then(function(p){if(n===entrada&&!G&&M)chama(p)},function(){off='Este navegador não faz chamada. Abra no Chrome ou no Safari.';desenha()}) }
  function chama(p){ var eu;
    eu=G=EP.visita({codigo:COD,eu:p,midia:M,ao:function(k,d){ if(G!==eu)return;
      if(k==='sinal')off=d==='pronto'?'':d==='navegador'?'Este navegador não faz chamada. Abra no Chrome ou no Safari.':'Sem internet no momento. Tentando de novo.';
      else if(k==='falso')falso=true;
      else if(k==='ninguem'){falso=false; if(T==='caiu')off='A outra pessoa caiu. Espere um pouco, ela volta por aqui.'; else T='chamando'}
      else if(k==='espere'){T='espera'; la=null; falso=false}
      else if(k==='cheia')T='cheia';
      else if(k==='ligando'){if(T!=='caiu')T='ligando'}
      else if(k==='ligada'){T='ligada'; off=''; poeVideo(); G.midia()}
      else if(k==='caiu'){T='caiu'; rede=false}
      else if(k==='recado')la=d; else if(k==='aviso')grava=d.grava; else if(k==='rede')rede=d;
      else if(k==='fim'||k==='nao'||k==='trocou'){acaba();T=k}
      desenha() }}); desenha() }
  function acaba(){entrada++; G=null; poeLugar(0); EP.acesa(false); aj=false; fechaNv(); poeVideo(); if(M){var m=M; M=null; setTimeout(m.fecha,200); poeMini()}}

  function painel(){ M.lista().then(function(l){ if(!aj||!M)return; var sel=function(k,t,v){return l[k].length?'<label>'+t+'<select data-s="'+k+'">'+l[k].map(function(d,i){return '<option value="'+esc(d.id)+'"'+(d.id===v?' selected':'')+'>'+esc(d.n||t+' '+(i+1))+'</option>'}).join('')+'</select></label>':''};
      id('sl-aj').innerHTML='<div class="sl-ajt"><h2>Som e câmera</h2><button type="button" data-a="aj" aria-label="Fechar">×</button></div>'+sel('audio','Microfone',M.usado('audio'))+sel('video','Câmera',M.usado('video'))+(EP.podeSaida()?sel('saida','Saída de som',M.saida()||'default'):'')+(vendo()&&M.podeTela()&&!CEL?bt('tela',M.tela?'Parar de mostrar a tela':'Mostrar minha tela'):''); var a=id('sl-aj').querySelector('select,button'); if(a)a.focus({preventScroll:true}) }) }
  var A={
    ligar:function(){ if(pedindo)return; T='inicio'; abreMidia().then(function(v){if(v){T='previa';desenha()}})},
    entrar:function(){ if(pedindo||G)return; aj=false; if(M)entra(); else abreMidia().then(function(v){if(v)entra()})},
    sair:function(b){ if(vendo()&&!(sairEm>Date.now()-4000)){sairEm=Date.now(); b.classList.add('conf'); b.querySelector('span').textContent='Sair mesmo?'; setTimeout(function(){id('sl-b')._h=null;desenha()},4000); return} sairEm=0; if(G)G.sai(); acaba(); vai('saiu')},
    mic:function(){if(M)M.mic(M.temMic()?!M.micOn:true)}, cam:function(){if(M)M.cam(!M.temCam())},
    aj:function(){aj=!aj; desenha(); if(aj)painel()}, som:function(){poeVideo()},
    tela:function(){aj=false; if(M.tela){M.paraTela();return} var m=M; M.abreTela().then(function(){if(m!==M||!vendo())m.paraTela()},function(){}).then(desenha)},
    copia:function(b){try{navigator.clipboard.writeText(location.href).then(function(){b.textContent='Copiado'},n)}catch(e){n()} function n(){b.textContent='Copie o endereço no alto da tela'}}};
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-a]'); if(b&&A[b.dataset.a])A[b.dataset.a](b)});
  document.addEventListener('change',function(e){var k=e.target.dataset&&e.target.dataset.s; if(k&&M)M.troca(k,e.target.value).then(function(){if(k==='saida')EP.saida(id('sl-r'),e.target.value); fechaNv(); desenha(); if(aj)painel()})});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&aj){aj=false;desenha()}});
  id('sl-r').addEventListener('resize',ajeita); addEventListener('resize',ajeita);
  addEventListener('pagehide',function(){if(G)G.some()});
  /* outro link colado na mesma aba */
  addEventListener('hashchange',function(){location.reload()});

  if(!EP.codOk(COD))T='sem';
  else if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.RTCPeerConnection||!window.crypto||!crypto.subtle)T='velho';
  desenha();
  /* recarregou no meio: volta sozinho. Já tinha deixado usar a câmera antes: pula a primeira pergunta */
  if(T==='inicio'){ if(lugar.d)abreMidia().then(function(v){if(v)entra()});
    else if(navigator.permissions&&navigator.permissions.query)Promise.all(['camera','microphone'].map(function(n){return navigator.permissions.query({name:n})})).then(function(r){if(T==='inicio'&&!pedindo&&r[0].state==='granted'&&r[1].state==='granted')A.ligar()}).catch(function(){}) }
})();
