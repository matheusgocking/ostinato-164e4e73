/* Página inicial do site (09/12/2026): os quatro exemplos de "O complicado fica simples", um por vez.
   Tocar num exemplo abre o texto dele e troca a foto da tela (img/ex-<nome>.jpg). Setas para cima e
   para baixo andam na lista, como numa lista de abas. */
(function(){
  var V='?v=100';
  function escolhe(b,foco){
    var lista=b.parentNode, img=document.getElementById('ex-img');
    [].forEach.call(lista.children,function(x){x.setAttribute('aria-selected',x===b?'true':'false');x.tabIndex=x===b?0:-1});
    if(img){img.src='img/ex-'+b.dataset.ex+'.jpg'+V;img.alt=b.dataset.alt||''}
    if(foco)b.focus();
  }
  document.addEventListener('click',function(ev){
    var b=ev.target.closest&&ev.target.closest('.ex-lista [data-ex]'); if(b)escolhe(b);
  });
  document.addEventListener('keydown',function(ev){
    var b=ev.target.closest&&ev.target.closest('.ex-lista [data-ex]'); if(!b)return;
    var alvo=ev.key==='ArrowDown'?b.nextElementSibling:ev.key==='ArrowUp'?b.previousElementSibling:null;
    if(alvo){ev.preventDefault();escolhe(alvo,true)}
  });
})();

/* 09/12/2026: três peças da página inicial. (1) uma sessão do começo ao fim: tocar anda sozinho pelos cinco
   pontos, e cada ponto pode ser escolhido; (2) linha de leitura no alto; (3) blocos que sobem ao entrar na tela.
   Nada disso roda no app nem com o modo leve ligado. */
(function(){
  var P=[
    ['Marcada','O horário de Helena entra na agenda. Como é horário fixo, ele se repete toda semana sem você marcar de novo.','Falta confirmar.'],
    ['Confirmada','Helena confirmou a presença. O segundo ponto enche e ela sai da conta de quem ainda não confirmou.','Falta realizar.'],
    ['Realizada','Você encerra a sessão e ela conta como feita. Se a paciente não vier, fica como falta, e você escolhe se cobra.','Falta registrar.'],
    ['Registrada','O texto do prontuário já abre escrito. Você preenche o que está em vermelho e aprova.','Falta receber.'],
    ['Paga','Você lança o recebimento e o valor entra no financeiro do mês. A sessão não deixa mais nada para trás.','Em dia.']
  ];
  var q=document.getElementById('vida'), at=0, relogio=null;
  function $(i){return document.getElementById(i)}
  function poe(n){
    at=n; var p=P[n];
    $('vida-h').textContent=p[0]; $('vida-p').textContent=p[1]; $('vida-num').textContent=n+1;
    var st=$('vida-st'); st.textContent=p[2]; st.className='vida-st'+(n===4?' ok':'');
    $('vida-fio').style.width=(n/4*82+9)+'%';
    [].forEach.call($('vida-pts').children,function(i,k){i.className=k<=n?'on':''});
    [].forEach.call(q.querySelectorAll('[data-p]'),function(b,k){b.setAttribute('aria-selected',k===n?'true':'false')});
  }
  function para(){clearInterval(relogio);relogio=null}
  if(q){
    poe(0);
    q.addEventListener('click',function(ev){
      var b=ev.target.closest('[data-p]');
      if(b){para();poe(+b.dataset.p);return}
      if(ev.target.closest('#vida-play')){
        if(relogio){para();return}
        poe(0); relogio=setInterval(function(){if(at>=4){para();return}poe(at+1)},1800);
      }
    });
  }
  var lendo=$('lendo');
  function rola(){
    if(!lendo)return;
    var app=/^#app-/.test(location.hash), d=document.documentElement, t=d.scrollHeight-d.clientHeight;
    lendo.style.transform='scaleX('+(app||t<=0?0:Math.min(1,d.scrollTop/t))+')';
  }
  addEventListener('scroll',rola,{passive:true}); addEventListener('hashchange',rola); rola();
  var d=document.documentElement;
  if('IntersectionObserver' in window&&!d.hasAttribute('data-leve')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('veio');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
    var alvos=document.querySelectorAll('.page .band>.wrap,.page .tela>.wrap,.cta>.wrap');
    [].forEach.call(alvos,function(x){x.classList.add('sobe');io.observe(x)});
    d.classList.add('anima');
    setTimeout(function(){[].forEach.call(alvos,function(x){if(x.getBoundingClientRect().top<innerHeight)x.classList.add('veio')})},1500);
  }
})();
