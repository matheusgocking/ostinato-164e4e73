/* O que ficou combinado entre as sessões (30/12/2026). Não há lista nova: o combinado sai do registro aprovado e a resposta também mora no
   texto do registro seguinte. Aqui ficam os quatro botões do modo sessão, que escrevem essa frase, e a mensagem para o paciente.
   s.tarEm = o dia em que a mensagem foi preparada. Nada é enviado daqui. */
(function(){
"use strict";
var R=window.Rastro, ACT=R.ACT, escH=R.escH;
var OP=[['sim','Fez','realizou'],['parte','Fez em parte','realizou em parte'],['nao','Não fez','não realizou'],['nv','Não vimos hoje','']];
function doc(){var d=document.getElementById('ss-doc');return d&&d.isContentEditable?d:null}
/* a frase da tarefa na folha: {p, st, pick, limpa}. limpa = o parágrafo é só a frase do modelo; aí, e só aí, ele pode ser trocado inteiro */
function lisa(p){var c=p.cloneNode(true);Array.prototype.forEach.call(c.querySelectorAll('.cd-pick'),function(x){x.replaceWith('realizou')});return {t:c.textContent.replace(/\s+/g,' ').trim(),so:!c.querySelector('*')}}
function modelos(p,pv){var o=[],q=[' ('+pv+')',''];[R.nomeP(p),R.capF(R.suj(p))].forEach(function(n){OP.slice(0,3).forEach(function(x){q.forEach(function(y){o.push(n+' '+x[2]+' a atividade acordada anteriormente'+y+', a qual foi revisada durante a sessão.')})})});
  q.forEach(function(y){o.push('A atividade acordada anteriormente'+y+' foi revisada durante a sessão.','A atividade acordada anteriormente'+y+' não foi revisada nesta sessão.')});return o.map(function(x){return x.replace(/\s+/g,' ')})}
function acha(d,p,pv){var ps=Array.prototype.slice.call(d.querySelectorAll('p')),i,e,k,b,t,m,st;
  for(i=0;i<ps.length;i++){e=ps[i];t=e.textContent;k=Array.prototype.filter.call(e.querySelectorAll('.cd-pick'),function(x){return Array.prototype.some.call(x.querySelectorAll('button'),function(y){return y.textContent==='realizou'})})[0];
    if(!k&&!/atividade acordada anteriormente/i.test(t))continue;
    if(k){b=k.querySelector('button[aria-pressed="true"]');st=b?(OP.filter(function(o){return o[2]&&o[2]===b.textContent})[0]||[''])[0]:''}
    else if(/não foi revisada nesta sessão/i.test(t))st='nv';
    else{m=/(não realizou|realizou em parte|realizou) a atividade/i.exec(t);st=m?OP.filter(function(o){return o[2]===m[1].toLowerCase()})[0][0]:''}
    var l=lisa(e);return {p:e,pick:k,st:st,limpa:l.so&&modelos(p,pv).indexOf(l.t)>=0}}
  return null}
function pickH(k){return '<span class="cd-pick" contenteditable="false" data-l="realizou, realizou em parte ou não realizou">'+OP.slice(0,3).map(function(o,j){return '<button data-ss="pick" data-o="'+j+'" aria-pressed="'+(o[0]===k)+'">'+o[2]+'</button>'}).join('')+'</span>'}
function novaP(k,p,pv){return k==='nv'?'A atividade acordada anteriormente ('+escH(pv)+') não foi revisada nesta sessão.':escH(R.nomeP(p))+' '+pickH(k)+' a atividade acordada anteriormente ('+escH(pv)+'), a qual foi revisada durante a sessão.'}
/* só com o modelo que tem essa frase; em modelo próprio, com outras palavras, os botões não aparecem */
function temModelo(p,s,pv){return /atividade acordada anteriormente/i.test(R.modeloH(p,s,'sessao',pv))}
function poe(k,p,s,pv){var d=doc(),a,n,l;if(!d)return;a=acha(d,p,pv);
  if(a&&a.st===k)return;
  if(a&&a.pick&&k!=='nv')a.pick.outerHTML=pickH(k);
  else if(a&&a.limpa)a.p.innerHTML=novaP(k,p,pv);
  else if(a){R.toast('Esse trecho do prontuário já tem texto seu. Mude a frase direto nele.');return}
  else{if(!temModelo(p,s,pv))return;n=document.createElement('p');n.innerHTML=novaP(k,p,pv);l=d.querySelector('p');if(l)l.after(n);else d.appendChild(n)}
  d.dispatchEvent(new Event('input',{bubbles:true}));if(innerWidth<=700)R.toast('Frase posta no prontuário.')}
function onde(){var s=window.RastroSessao&&window.RastroSessao.atual();if(!s)return null;var l=R.cadList(s.pid),i=l.findIndex(function(x){return x.id===s.id});return {s:s,p:R.pac(s.pid),pv:R.cadPrev(l,i<0?l.length:i)}}
function marca(){var g=document.querySelector('#ss .tf-r'),d=doc(),o=onde();if(!g||!o)return;var a=d&&acha(d,o.p,o.pv);g.parentNode.hidden=!d||!(a||temModelo(o.p,o.s,o.pv));Array.prototype.forEach.call(g.children,function(b){b.setAttribute('aria-pressed',String(!!a&&a.st===b.dataset.v))})}
function linhaH(){setTimeout(marca,0);return '<div class="tf-b"><span class="tf-r" role="group" aria-label="Como ficou o combinado">'+OP.map(function(o){return '<button type="button" data-act="tf-st" data-v="'+o[0]+'" aria-pressed="false">'+o[1]+'</button>'}).join('')+'</span><small>Escreve a frase no prontuário.</small></div>'}
ACT['tf-st']=function(b){var o=onde();if(!o)return;poe(b.dataset.v,o.p,o.s,o.pv);marca()};
document.addEventListener('click',function(ev){if(ev.target.closest&&ev.target.closest('#ss [data-ss="pick"]'))setTimeout(marca,0)});
document.addEventListener('input',function(ev){if(ev.target.id==='ss-doc')marca()});

/* ---------- a mensagem para o paciente ---------- */
function ultima(p){return R.cadList(p.id).filter(function(s){return s.status==='realizada'&&s.nota}).pop()}
function botaoH(p,s){return p.ativo&&s&&R.ativOf(s)&&ultima(p)===s?'<button class="link tf-ab" data-act="tf-ab" data-id="'+s.id+'">Preparar mensagem com o combinado</button>'+(s.tarEm?'<small class="tf-em">Preparada em '+R.dm(s.tarEm)+'.</small>':''):''}
function margemH(p,s){var b=botaoH(p,s);return b?'<div class="blk"><b>Ficou combinado</b>'+escH(R.capF(R.ativOf(s)))+'.<br>'+b+'</div>':''}
function menor(p){return p.tipo==='Criança'||p.tipo==='Adolescente'}
/* em criança e adolescente a mensagem vai ao responsável: abre sem o combinado, que fica à parte para quem atende decidir */
function msg(p,s,com){return R.lembrete(s).replace(/!.*$/,'!')+' O que combinamos para os próximos dias'+(menor(p)?' com '+p.nome.split(' ')[0]:'')+': '+(com?R.ativOf(s)+'.':'')}
ACT['tf-ab']=function(b){var s=R.sessById(Number(b.dataset.id));if(s)R.openModal({k:'tf',id:s.id,html:function(m){var s=R.sessById(m.id),p=R.pac(s.pid),n=window.RastroLembretes.numero(p),me=menor(p);
  return R.hdr('Mensagem com o combinado',escH(p.nome)+(n?', '+escH(R.telDe(p)):'')+'.')+'<section>'+(me?'<p class="tf-av">Vai para o responsável. Escreva só o que ele pode saber.</p><div class="tf-cb"><b>No prontuário está:</b> '+escH(R.capF(R.ativOf(s)))+'. <button class="link" type="button" data-act="tf-usa">Usar este texto</button></div>':'<p class="tf-av">O texto veio do prontuário. Tire o que não deve aparecer no celular do paciente.</p>')
    +'<div class="field"><label for="tf-t">Mensagem</label><textarea id="tf-t" rows="5">'+escH(msg(p,s,!me))+'</textarea></div><div class="btnrow">'+(n?'<button class="btn pri" data-act="tf-zap">Copiar e abrir a conversa</button>':'')+'<button class="btn'+(n?'':' pri')+'" data-act="tf-cp">Só copiar</button></div>'+(n?'<p class="muted">Na conversa, cole e envie.</p>':'<p class="muted">A ficha está sem um celular completo.</p>')+'</section>'}})};
ACT['tf-usa']=function(){var s=R.sessById(R.UI.modal.id),t=document.getElementById('tf-t'),v=R.ativOf(s)+'.';if(t.value.indexOf(v)<0)t.value=t.value.replace(/\s*$/,' ')+v;t.focus()};
/* o combinado pode ter dado clínico: vai pela área de copiar, e não no endereço da página, que fica no histórico do navegador */
function manda(zap){var s=R.sessById(R.UI.modal.id),p=R.pac(s.pid),t=document.getElementById('tf-t').value.trim();if(!t||/:$/.test(t)){R.toast('Escreva o que ficou combinado antes.');document.getElementById('tf-t').focus();return}
  var ruim=function(){R.toast('Não deu para copiar. Selecione o texto e copie à mão.')};
  try{navigator.clipboard.writeText(t).then(function(){if(!zap||window.RastroLembretes.abre(p,'')){s.tarEm=R.TODAY;R.guarda();R.toast(zap?'Mensagem copiada. Cole na conversa.':'Mensagem copiada.')}ACT.close();R.render()},ruim)}catch(e){ruim()}}
ACT['tf-zap']=function(){manda(true)};
ACT['tf-cp']=function(){manda(false)};
window.RastroTarefa={linhaH:linhaH,margemH:margemH,botaoH:botaoH};
})();
