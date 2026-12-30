/* Data do pagamento, quem paga e fechamento do ano (30/12/2026).
   s.pagoEm = dia em que o dinheiro entrou (aaaa-mm-dd); quem foi pago antes desta rodada não tem, e a tela diz isso em vez de inventar.
   p.pagN e p.pagC = nome e CPF de quem paga, quando não é o próprio paciente. O ano segue a data do pagamento, não a da sessão. */
(function(){
"use strict";
var R=window.Rastro, C=window.RastroCobranca, ACT=R.ACT, escH=R.escH, brl=R.brl, dmy=R.dmy, plural=R.plural;
function $(i){return document.getElementById(i)}
function r2(v){return Math.round(v*100)/100}
function hoje(){return R.TODAY}
function menor(p){return p.tipo==='Criança'||p.tipo==='Adolescente'}
/* no consultório de exemplo o CPF é inventado (000...) e passa; nos dados dele, só o que confere */
function limpoCpf(c){var d=String(c||'').replace(/\D/g,'');return cpfVale(d)||(d.length===11&&d.slice(0,3)==='000'&&R.modo()!=='meus')?c:''}
/* quem paga: o que foi escrito na ficha; sem isso, o próprio paciente (no menor, o responsável, e o CPF fica por preencher) */
function pagador(p){if(p.pagN||p.pagC)return {n:p.pagN||'',c:limpoCpf(p.pagC),outro:true};
  if(menor(p)&&p.resp)return {n:p.resp.split(',')[0],c:'',outro:true};
  return {n:p.tipo==='Casal'?p.nome.split(' ')[0]:p.nome,c:limpoCpf(R.cpfDe(p)),outro:false}}
/* só aparece onde diz alguma coisa: criança, adolescente, casal ou quem já tem outro pagador; nos demais, o botão fica ao lado de Editar cadastro */
function mostra(p){return menor(p)||p.tipo==='Casal'||!!(p.pagN||p.pagC)}
function botaoH(p){return mostra(p)?'':'<button class="btn sm" data-act="an-pag" data-id="'+p.id+'">Outra pessoa paga</button>'}
function kvH(p){if(!mostra(p))return '';var g=pagador(p);return '<dt>Quem paga</dt><dd><span>'+(p.tipo==='Casal'&&!g.outro?escH(g.n):g.outro?escH(g.n||'Sem nome')+(g.c?', CPF '+escH(g.c):', sem CPF'):'O próprio paciente')+'</span> <button class="link urg-ab" data-act="an-pag" data-id="'+p.id+'" aria-label="Mudar quem paga">Mudar</button></dd>'}
/* CPF do próprio paciente, na mesma janelinha */
function cpfH(m){var p=R.pac(m.pid);return R.hdr('CPF de quem paga',escH(p.nome))+'<section><form id="an-cf" novalidate><div class="field"><label for="an-cc">CPF</label><input id="an-cc" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" value="'+escH(R.cpfDe(p))+'"></div><p class="muted">Se outra pessoa paga, <button type="button" class="link" data-act="an-pag" data-id="'+p.id+'">ponha o nome e o CPF dela</button>.</p><p class="err" id="an-ce" role="alert" hidden></p><div class="btnrow"><button class="btn pri" type="submit">Salvar</button><button class="btn" type="button" data-act="an-sai">Cancelar</button></div></form></section>'}
/* aberta pelo Fechamento do ano, a janela devolve ao mesmo ano e à mesma pessoa */
function volta(m,msg){R.UI.modal=null;if(msg)R.changedU(msg);if(!m.ano){if(!msg)ACT.close();return}R.openModal({k:'an',y:m.ano,html:anoH});var l=document.querySelector('#sheet li[data-p="'+m.pid+'"]');if(l){l.scrollIntoView({block:'center'});var b=l.querySelector('button')||document.querySelector('#sheet .an-l button');if(b)b.focus({preventScroll:true})}}
ACT['an-sai']=function(){volta(R.UI.modal)};
function anoAberto(){var m=R.UI.modal;return m&&(m.k==='an'?m.y:m.ano)||''}
function pagH(m){var p=R.pac(m.pid),g=pagador(p);
  return R.hdr('Quem paga',escH(p.nome))+'<section><form id="an-pf" novalidate><div class="field"><label for="an-pn">Nome de quem paga</label><input id="an-pn" autocomplete="off" value="'+escH(p.pagN||(g.outro?g.n:''))+'"></div><div class="field"><label for="an-pc">CPF de quem paga</label><input id="an-pc" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" value="'+escH(p.pagC||'')+'"></div>'
    +'<p class="muted">Sai no recibo e na planilha do ano. '+(menor(p)?'Em branco, vale o responsável da ficha.':'Deixe em branco se quem paga é o próprio paciente.')+'</p><p class="err" id="an-pe" role="alert" hidden></p><div class="btnrow"><button class="btn pri" type="submit">Salvar</button><button class="btn" type="button" data-act="an-sai">Cancelar</button></div></form></section>'}
ACT['an-pag']=function(b){R.openModal({k:'an-p',pid:Number(b.dataset.id),ano:anoAberto(),html:pagH});$($('an-pn').value?'an-pc':'an-pn').focus()};
function cpfMask(v){var d=String(v).replace(/\D/g,'').slice(0,11);return d.replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/,'$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/,'.$1-$2')}
/* dígitos de conferência do CPF */
function cpfVale(c){var d=String(c).replace(/\D/g,'');if(d.length!==11||/^(\d)\1+$/.test(d))return false;return [9,10].every(function(n){var t=0,i;for(i=0;i<n;i++)t+=Number(d[i])*(n+1-i);return (t*10%11)%10===Number(d[n])})}
document.addEventListener('input',function(ev){if(ev.target.id==='an-pc'||ev.target.id==='an-cc')ev.target.value=cpfMask(ev.target.value)});
document.addEventListener('submit',function(ev){if(ev.target.id!=='an-pf')return;ev.preventDefault();var p=R.pac(R.UI.modal.pid),n=$('an-pn').value.trim(),c=$('an-pc').value.trim(),e=$('an-pe'),er=function(t,i){e.textContent=t;e.hidden=false;$(i).focus()};
  if(c&&!n)return er('Escreva o nome de quem paga.','an-pn');
  if(c&&!cpfVale(c))return er('Este CPF não confere. Confira os números.','an-pc');
  R.mark();if(n)p.pagN=n;else delete p.pagN;if(c)p.pagC=c;else delete p.pagC;volta(R.UI.modal,n?'Quem paga foi salvo.':menor(p)&&p.resp?'Quem paga voltou a ser o responsável.':'Quem paga voltou a ser o próprio paciente.')});
document.addEventListener('submit',function(ev){if(ev.target.id!=='an-cf')return;ev.preventDefault();var m=R.UI.modal,p=R.pac(m.pid),c=$('an-cc').value.trim(),e=$('an-ce');
  if(!cpfVale(c)){e.textContent=c?'Este CPF não confere. Confira os números.':'Escreva o CPF.';e.hidden=false;$('an-cc').focus();return}
  R.mark();p.cpf=c;volta(m,'CPF guardado.')});

/* data do pagamento, na janela da sessão */
function dataH(s){return '<div class="field an-dt"><label for="an-em">Dia em que o dinheiro entrou</label><input id="an-em" type="date" max="'+hoje()+'" value="'+escH(s.pagoEm||'')+'" data-anem="'+s.id+'"></div>'}
/* entra ao sair do campo, e a janela não é refeita: o botão tocado em seguida continua no lugar */
document.addEventListener('focusout',function(ev){var t=ev.target;if(!t.dataset||!t.dataset.anem||t.value===t.defaultValue||t.validity.badInput)return;var s=R.sessById(Number(t.dataset.anem));if(!s||!s.pago)return;
  if(t.value&&(t.value>hoje()||t.value<'2000')){t.value=s.pagoEm||'';R.toast('Escolha um dia até hoje.');return}
  R.mark();if(t.value)s.pagoEm=t.value;else delete s.pagoEm;t.defaultValue=t.value;R.save();R.toastU(t.value?'Dia do pagamento guardado.':'Dia do pagamento apagado.')});
/* Esc e Enter também guardam o dia escrito */
document.addEventListener('keydown',function(ev){var t=ev.target;if((ev.key==='Escape'||ev.key==='Enter')&&t.dataset&&t.dataset.anem)t.blur()},true);

/* fechamento do ano */
/* tudo o que entrou no ano: sessão paga, sessão paga que não aconteceu e crédito ainda não usado. O que foi devolvido já saiu do crédito. */
function pagos(y){var l=[],D=R.dados();D.sess.forEach(function(s){var p=R.pac(s.pid);if(!p||!s.pago||s.cortesia||!(s.valor>0)||(s.status==='falta'&&!s.cobrar))return;
    l.push({p:p,v:s.valor,em:s.pagoEm||'',dt:s.date,f:s.forma||'',o:s.status==='falta'?'Falta cobrada.':s.status==='cancelada'?'Sessão que não aconteceu.':''})});
  D.pac.forEach(function(p){if(p.cred>0&&p.credEm)l.push({p:p,v:p.cred,em:p.credEm,dt:'',f:p.credF||'',o:'Crédito ainda não usado.'})});
  return l.filter(function(x){return (x.em||x.dt).slice(0,4)===y})}
/* crédito antigo, sem o dia em que entrou: não dá para dizer de que ano é */
function semAno(){return r2(R.dados().pac.reduce(function(a,p){return a+(p.cred>0&&!p.credEm?p.cred:0)},0))}
function conta(y){var m={},l=pagos(y),t=function(l){return r2(l.reduce(function(a,x){return a+x.v},0))};l.forEach(function(x){(m[x.p.id]=m[x.p.id]||[]).push(x)});
  return {l:l,t:t(l),sem:l.filter(function(x){return !x.em}).length,p:Object.keys(m).map(function(i){var p=m[i][0].p;return {p:p,l:m[i],g:pagador(p),t:t(m[i])}}).sort(function(a,b){return a.p.nome.localeCompare(b.p.nome)})}}
function anoH(m){var y=m.y,F=conta(y),sc=F.p.filter(function(x){return !x.g.c}).length,at=hoje().slice(0,4);
  return R.hdr('Fechamento do ano','Pelo dia em que o dinheiro entrou, não pela data da sessão.')+'<section><span class="i2-mes cb-mes"><button data-act="an-nav" data-n="-1" aria-label="Ano anterior">‹</button><span aria-live="polite">'+y+'</span><button data-act="an-nav" data-n="1" aria-label="Próximo ano"'+(y>=at?' disabled':'')+'>›</button></span>'
    +(F.l.length?'<p><b>'+brl(F.t)+'</b> de '+plural(F.p.length,'paciente','pacientes')+(sc?'. <span class="c-warn">'+plural(sc,'pagador sem CPF','pagadores sem CPF')+'.</span>':'.')+'</p>'
      +(F.sem?'<p class="muted">'+'Em '+plural(F.sem,'pagamento','pagamentos')+' falta o dia em que o dinheiro entrou. '+(F.sem===1?'Ele conta':'Eles contam')+' pela data da sessão e '+(F.sem===1?'está marcado':'estão marcados')+' na planilha.</p>':'')
      +(semAno()?'<p class="muted">'+brl(semAno())+' de crédito ficam fora: não há um dia certo de entrada.</p>':'')
      +'<div class="btnrow"><button class="btn pri sm" data-act="an-csv">Baixar para o Excel</button></div>'
      +'<ul class="an-l">'+F.p.map(function(x){return '<li data-p="'+x.p.id+'"><div><b>'+escH(x.p.nome)+'</b><small>'+plural(x.l.length,'pagamento','pagamentos')+(x.g.outro?', por '+escH(x.g.n):'')+'</small></div><span class="num">'+brl(x.t)+'</span>'+(x.g.c?'':'<button class="btn sm" data-act="'+(x.g.outro?'an-pag':'an-cpf')+'" data-id="'+x.p.id+'" aria-label="Pôr o CPF de quem paga por '+escH(x.p.nome)+'">Pôr CPF</button>')+'</li>'}).join('')+'</ul>'
      :'<p class="muted">Nenhum pagamento em '+y+'.</p>')+'</section>'}
ACT['an-ano']=function(){var h=hoje(),y=h.slice(0,4),a=String(Number(y)-1);R.openModal({k:'an',y:h.slice(5,7)<='02'&&pagos(a).length?a:y,html:anoH})};
ACT['an-nav']=function(b){var m=R.UI.modal;m.y=String(Number(m.y)+Number(b.dataset.n));R.renderModal();var f=document.querySelector('[data-act="an-nav"][data-n="'+b.dataset.n+'"]:not([disabled])')||document.querySelector('[data-act="an-nav"]');if(f)f.focus()};
ACT['an-cpf']=function(b){R.openModal({k:'an-p',pid:Number(b.dataset.id),ano:anoAberto(),html:cpfH});$('an-cc').focus()};
function csv(y){var T=[['Dia do pagamento','Paciente','CPF do paciente','Quem pagou','CPF de quem pagou','Valor','Forma','Data da sessão','Observação']];
  conta(y).l.slice().sort(function(a,b){var x=a.em||a.dt,z=b.em||b.dt;return x<z?-1:x>z?1:0}).forEach(function(x){var g=pagador(x.p);
    T.push([x.em?dmy(x.em):'',x.p.nome,limpoCpf(R.cpfDe(x.p)),g.n,g.c,x.v,x.f,x.dt?dmy(x.dt):'',[x.o,x.em?'':'Sem o dia do pagamento.'].filter(Boolean).join(' ')])});
  return '\ufeff'+T.map(function(l){return l.map(C.cel).join(';')}).join('\r\n')+'\r\n'}
ACT['an-csv']=function(){var y=R.UI.modal.y,a=document.createElement('a'),u=URL.createObjectURL(new Blob([csv(y)],{type:'text/csv;charset=utf-8'}));a.href=u;a.download='pagamentos-'+y+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},4000);R.toast('Planilha de '+y+' baixada.')};
window.RastroAno={botaoH:botaoH,pagador:pagador,kvH:kvH,dataH:dataH,conta:conta,csv:csv,cpfVale:cpfVale};
if(R.UI.route==='app-pacientes'&&R.UI.pid)R.render();
})();
