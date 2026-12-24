/* Tamanho da letra (24/12/2026): menor, normal ou maior, em Ajustes e ajuda. Guarda em ostinato-letra; a escala está em
   css/letras.css. Roda no <head>, para a página já abrir no tamanho certo. */
(function(){var H=document.documentElement,K='ostinato-letra',N={menor:'menor',normal:'normal',maior:'maior'},v='normal';
  try{v=N[localStorage.getItem(K)]||'normal'}catch(e){}
  function poe(x){v=x;if(x==='normal')H.removeAttribute('data-letra');else H.setAttribute('data-letra',x);
    Array.prototype.forEach.call(document.querySelectorAll('[data-lt]'),function(b){b.setAttribute('aria-pressed',b.dataset.lt===x)})}
  poe(v);
  document.addEventListener('DOMContentLoaded',function(){poe(v)});
  document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('[data-lt]');if(!b)return;
    poe(b.dataset.lt);try{localStorage.setItem(K,v)}catch(e){}
    if(window.Rastro)window.Rastro.toast('Letra '+v+'.')});
})();
