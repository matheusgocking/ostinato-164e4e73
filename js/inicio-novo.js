/* Página inicial nova: as telas que correm de lado (setas, barra de progresso) e os atalhos que rolam até uma seção. */
(function(){
  var f=document.getElementById('tour'); if(!f)return;
  var c=[].slice.call(f.children), at=0, calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function $(i){return document.getElementById(i)}
  function x(i){return c[i].offsetLeft-c[0].offsetLeft}
  function mostra(){
    var fim=f.scrollLeft>=f.scrollWidth-f.clientWidth-4, m=0;
    c.forEach(function(_,i){if(Math.abs(x(i)-f.scrollLeft)<Math.abs(x(m)-f.scrollLeft))m=i});
    at=fim?c.length-1:m;
    $('tour-n').textContent='0'+(at+1); $('tour-nome').textContent=c[at].dataset.n;
    [].forEach.call($('tour-b').children,function(b,i){b.className=i<=at?'on':''});
    document.querySelector('[data-tour="-1"]').disabled=at===0; document.querySelector('[data-tour="1"]').disabled=at===c.length-1;
  }
  f.addEventListener('scroll',mostra,{passive:true}); mostra();
  document.addEventListener('click',function(ev){
    var t=ev.target.closest&&ev.target.closest('[data-tour]');
    if(t){var n=Math.max(0,Math.min(c.length-1,at+ +t.dataset.tour));f.scrollTo({left:x(n),behavior:calmo?'auto':'smooth'});return}
    var v=ev.target.closest&&ev.target.closest('[data-ir]'); if(!v)return;
    function vai(){var e=document.getElementById(v.dataset.ir);if(e)e.scrollIntoView({behavior:'instant',block:'start'})}
    if(!/^#?(inicio)?$/.test(location.hash)){location.hash='inicio';setTimeout(vai,80)}else vai();
  });
})();
