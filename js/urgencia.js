/* Contato de urgência do paciente (30/12/2026): quem avisar, onde ele está durante a sessão e o serviço de saúde de perto.
   Guarda em p.urg={n:nome,v:vínculo,t:telefone,l:onde fica na sessão,s:serviço perto}, tudo opcional. Abre pela ficha e pelo modo sessão. */
(function(){
"use strict";
var R=window.Rastro, ACT=R.ACT, escH=R.escH;
function $(i){return document.getElementById(i)}
function de(p){return p.urg||{}}
function tem(p){var u=de(p);return !!(u.n||u.t)}
function dig(t){return String(t||'').replace(/\D/g,'')}
function mask(v){var d=dig(v).slice(0,11);if(d.length<3)return d?'('+d:'';var r=d.slice(2),c=r.length>8?5:4;return '('+d.slice(0,2)+') '+(r.length>c?r.slice(0,c)+'-'+r.slice(c):r)}
function quem(u){return u.n?u.n+(u.v?' ('+u.v+')':''):u.v||'Contato'}
function kvH(p){var u=de(p);
  return '<dt>Contato de urgência</dt><dd>'+(tem(p)?'<span>'+escH(quem(u))+(u.t?', <span class="urg-fone">'+escH(u.t)+'</span>':'')+'</span> <button class="link urg-ab" data-act="urg" data-id="'+p.id+'" aria-label="Abrir o contato de urgência">Abrir</button>':'<button class="link" data-act="urg-ed" data-id="'+p.id+'" aria-label="Pôr contato de urgência">Pôr contato</button>')+'</dd>'}
function fone(rot,n,sub){var d=dig(n);return '<li><div><b>'+escH(rot)+'</b>'+(sub?'<small>'+escH(sub)+'</small>':'')+'</div><a class="btn sm" href="tel:'+d+'">'+escH(n)+'</a><button class="btn sm" data-act="urg-cp" data-t="'+escH(n)+'" aria-label="Copiar o telefone de '+escH(rot)+'">Copiar</button></li>'}
function verH(m){var p=R.pac(m.pid),u=de(p);
  return R.hdr('Urgência',escH(p.nome))+'<section>'+(!tem(p)?'<p><b>Falta o contato de urgência deste paciente.</b></p>':'')+'<ul class="urg-l">'+(u.t?fone(quem(u),u.t,''):'')+fone('SAMU','192','Risco de vida agora')+(u.l?'<li><div><b>Onde o paciente está</b><small>'+escH(u.l)+'</small></div><button class="btn sm" data-act="urg-cp" data-m="Endereço copiado." data-t="'+escH(u.l)+'" aria-label="Copiar o endereço">Copiar</button></li>':'')+fone('CVV','188','Apoio emocional, 24 horas')+'</ul>'
    +(u.n&&!u.t?'<p>'+escH(quem(u))+' está sem telefone na ficha.</p>':'')
    +(u.s?'<p><b>Serviço de saúde perto:</b> '+escH(u.s)+'</p>':'')
    +acH(m)+'<div class="btnrow"><button class="btn" data-act="urg-ed" data-id="'+p.id+'">'+(tem(p)?'Mudar':'Pôr contato')+'</button><button class="btn" data-act="close">Fechar</button></div></section>'}
function campo(i,rot,v,x){return '<div class="field"><label for="'+i+'">'+rot+'</label><input id="'+i+'" value="'+escH(v||'')+'" autocomplete="off" '+(x||'')+'></div>'}
function edH(m){var p=R.pac(m.pid),u=de(p);
  return R.hdr('Contato de urgência',escH(p.nome))+'<section><form id="urg-f" novalidate><div class="grid2">'+campo('urg-n','Quem avisar',u.n)+campo('urg-v','Vínculo',u.v,'placeholder="mãe, marido, amiga"')+'</div>'
    +campo('urg-t','Telefone com DDD',u.t,'inputmode="tel" placeholder="(00) 00000-0000"')+campo('urg-l','Onde o paciente fica durante a sessão (opcional)',u.l,'placeholder="Endereço e cidade"')+campo('urg-s','Serviço de saúde perto dele (opcional)',u.s,'placeholder="UPA, CAPS ou hospital"')
    +'<p class="muted">Combine com o paciente quando este contato pode ser acionado.</p><p class="err" id="urg-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" type="submit">Salvar contato</button><button class="btn" type="button" data-act="close">Cancelar</button></div></form></section>'}
ACT['urg']=function(b){R.openModal({k:'urg',pid:Number(b.dataset.id),sid:Number(b.dataset.sid)||0,html:verH})};
/* anota na sessão a hora em que a urgência foi acionada; o prontuário lembra de escrever o que foi feito */
function acH(m){var s=m.sid&&R.sessById(m.sid);if(!s)return '';var l=s.urgAc||[];return '<p class="urg-ac">'+(l.length?'<span>Acionado às '+l.map(escH).join(', ')+'.</span> <button class="link" data-act="urg-ac" data-t="0">Tirar</button>':'<button class="btn sm" data-act="urg-ac" data-t="1">Anotar que acionei agora</button>')+'</p>'}
ACT['urg-ac']=function(b){var s=R.sessById(R.UI.modal.sid),n=new Date();if(b.dataset.t==='1')s.urgAc=(s.urgAc||[]).concat([R.pad(n.getHours())+':'+R.pad(n.getMinutes())]);else delete s.urgAc;R.guarda();R.renderModal();var f=document.querySelector('#sheet [data-act="urg-ac"]');if(f)f.focus()};
function avisoH(s){return s.urgAc&&s.urgAc.length&&!s.nota?'<p class="hint"><b>Urgência acionada às '+s.urgAc.map(escH).join(', ')+'.</b> Escreva no registro o que foi feito.</p>':''}
ACT['urg-ed']=function(b){R.openModal({k:'urg',pid:Number(b.dataset.id),html:edH});$('urg-n').focus()};
ACT['urg-cp']=function(b){R.copy(b.dataset.t,b.dataset.m||'Telefone copiado.')};
document.addEventListener('input',function(ev){if(ev.target.id==='urg-t')ev.target.value=mask(ev.target.value)});
document.addEventListener('submit',function(ev){if(ev.target.id!=='urg-f')return;ev.preventDefault();
  var p=R.pac(R.UI.modal.pid),g=function(i){return $(i).value.trim()},u={n:g('urg-n'),v:g('urg-v'),t:g('urg-t'),l:g('urg-l'),s:g('urg-s')},d=dig(u.t),e=$('urg-e'),er=function(t,i){e.textContent=t;e.hidden=false;$(i).focus()};
  var vazio=!Object.keys(u).some(function(k){return u[k]});
  if(!vazio&&!u.n)return er('Escreva quem avisar.','urg-n');
  if(!vazio&&d.length<10)return er(d.length?'O telefone está incompleto. Ponha o DDD.':'Escreva o telefone de '+u.n+'.','urg-t');
  Object.keys(u).forEach(function(k){if(!u[k])delete u[k]});
  if(vazio&&!p.urg){ACT.close();return}
  R.mark();if(vazio)delete p.urg;else p.urg=u;R.UI.modal=null;
  if($('ss')){R.save();R.renderModal();R.toast(vazio?'Contato de urgência apagado.':'Contato de urgência salvo.')}else R.changedU(vazio?'Contato de urgência apagado.':'Contato de urgência salvo.')});
window.RastroUrgencia={kvH:kvH,tem:tem,avisoH:avisoH};
if(R.UI.route==='app-pacientes'&&R.UI.pid)R.render(); /* aberto direto na ficha: ela já foi desenhada antes deste arquivo */
})();
