/* Lembretes do próximo dia com sessão sem confirmar (30/12/2026): um link no Início abre a lista, uma linha por paciente, com Abrir conversa e Confirmou.
   Abrir conversa leva ao WhatsApp com o texto já escrito; quem atende confere e envia. Sem celular completo na ficha, fica Copiar.
   s.lemb = o dia em que o lembrete foi preparado. O app não sabe se foi enviado, e não diz que foi. */
(function(){
"use strict";
var R=window.Rastro, ACT=R.ACT, escH=R.escH;
/* o número com 55 na frente, ou '' quando não é um celular brasileiro completo */
function numero(p){var v=String(R.telDe(p)||''),d=v.replace(/\D/g,'');if(/^\s*\+/.test(v)&&!(d.length===13&&d.slice(0,2)==='55'))return '';if(d.length===13&&d.slice(0,2)==='55')d=d.slice(2);if(R.modo()!=='meus'&&d.length===11)return 'exemplo';return /^[1-9][1-9]9\d{8}$/.test(d)?'55'+d:''}
function abre(p,t){var n=numero(p);if(n==='exemplo'){R.toast('No exemplo os telefones são inventados. Com os seus pacientes, aqui abre a conversa no WhatsApp com o texto escrito.');return false}
  window.open('https://wa.me/'+n+(t?'?text='+encodeURIComponent(t):''),'_blank','noopener,noreferrer');return true}
function doDia(d){return R.sessOn(d).filter(function(s){return s.status==='agendada'||s.status==='confirmada'}).sort(function(a,b){return a.hora<b.hora?-1:1})}
function falta(l){return l.filter(function(s){return s.status==='agendada'})}
/* amanhã; na sexta, a segunda: o primeiro dia dos próximos quatro que tem sessão */
function dia(){for(var i=1;i<=4;i++){var d=R.iso(R.addDays(R.parse(R.TODAY),i));if(doDia(d).length)return d}return ''}
function nome(d){return d===R.iso(R.addDays(R.parse(R.TODAY),1))?'amanhã':R.DOWL[R.parse(d).getDay()]}
function linkH(){var d=dia(),n=d?falta(doDia(d)).length:0;return n?'<button class="link lb-ab" data-act="lb-ab">Lembretes de '+nome(d)+' ('+n+')</button>':''}
function listaH(m){var l=doDia(m.d);
  return R.hdr('Lembretes de '+nome(m.d),R.cap(R.longDate(m.d))+'.')+'<section><ul class="an-l lb-l">'+l.map(function(s){var p=R.pac(s.pid),c=s.status==='confirmada';
    return '<li><div><b>'+escH(p.nome)+'</b><small>'+s.hora+(!c&&numero(p)?', <span class="lb-t">'+escH(R.telDe(p))+'</span>':'')+(c?', confirmou':s.lemb===R.TODAY?', lembrete preparado hoje':'')+'</small></div>'+(c?'':(numero(p)?'<button class="btn sm" data-act="lb-zap" data-id="'+s.id+'" aria-label="Abrir a conversa com o lembrete de '+escH(p.nome)+'">Abrir conversa</button>':'<button class="btn sm" data-act="lb-cp" data-id="'+s.id+'" aria-label="Copiar o lembrete de '+escH(p.nome)+'">Copiar</button>')+'<button class="btn sm" data-act="lb-ok" data-id="'+s.id+'" aria-label="'+escH(p.nome)+' confirmou">Confirmou</button>')+'</li>'}).join('')+'</ul><p class="muted">A conversa abre no WhatsApp com o texto escrito. Confira o nome e envie.</p></section>'}
function botaoH(s){return numero(R.pac(s.pid))?'<button class="btn sm" data-act="lb-zap" data-id="'+s.id+'">Abrir conversa</button>':''}
function foca(a,id){var e=document.querySelector('#sheet [data-act="'+a+'"][data-id="'+id+'"]')||document.querySelector('#sheet .lb-l button')||document.querySelector('#sheet [data-act="close"]');if(e)e.focus()}
ACT['lb-ab']=function(){var d=dia();if(d)R.openModal({k:'lb',d:d,html:listaH})};
ACT['lb-cp']=function(b){var s=R.sessById(Number(b.dataset.id));s.lemb=R.TODAY;R.guarda();R.copy(R.lembrete(s),'Lembrete copiado. Cole na conversa.');R.renderModal();foca('lb-ok',s.id)};
ACT['lb-zap']=function(b){var s=R.sessById(Number(b.dataset.id)),l=!!b.closest('.lb-l');if(abre(R.pac(s.pid),R.lembrete(s))){s.lemb=R.TODAY;R.guarda()}if(l){R.renderModal();foca('lb-ok',s.id)}};
ACT['lb-ok']=function(b){var s=R.sessById(Number(b.dataset.id));R.mark();s.status='confirmada';R.changedU(R.curto(R.pac(s.pid))+' confirmou.');foca('lb-cp',s.id)};
window.RastroLembretes={linkH:linkH,botaoH:botaoH,numero:numero,abre:abre};
if(R.UI.route==='app-hoje')R.render();
})();
