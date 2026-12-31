/* Página do paciente (30/12/2026): lê os horários do próprio link (depois do #, que o navegador não manda a nenhum
   servidor), deixa escolher um e abre o WhatsApp com o pedido escrito. Não guarda nem envia nada sozinha.
   Com f=1, antes do WhatsApp entra a ficha: é o próprio Formulário de Registro do Google, dentro da página. As respostas
   vão direto dele para a planilha de sempre; esta página não as vê. O endereço do formulário fica fixo aqui, e não no
   link, para ninguém montar um link com outro formulário.
   Formato: #n=Nome&w=5527999990000&f=1&h=20261231-10.15_20270104-9 */
(function(){
  var q=new URLSearchParams(location.hash.slice(1)), box=document.getElementById('hor');
  var nome=(q.get('n')||'').slice(0,60).trim(), wa=(q.get('w')||'').replace(/\D/g,'').slice(0,15);
  var SEM=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  var FICHA='https://docs.google.com/forms/d/e/1FAIpQLSfSI120n_2cfHdztJe4mUT4CcNS8m7ShVtUpLS6NWNxEI8ivw/viewform?embedded=true', F_NOME='entry.1974264151', ficha=q.get('f')==='1';
  function el(t,p,k){var e=document.createElement(t);Object.keys(p||{}).forEach(function(x){if(x in e)e[x]=p[x];else e.setAttribute(x,p[x])});(k||[]).forEach(function(c){e.append(c)});return e}
  /* agora no horário de Brasília, onde quer que o paciente esteja: aaaammddhh */
  function agora(){var o={};new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).forEach(function(x){o[x.type]=x.value});return Number(o.year+o.month+o.day+o.hour)}
  var ag=agora(), dias=(q.get('h')||'').split('_').slice(0,40).map(function(x){var m=/^(\d{4})(\d\d)(\d\d)-([\d.]+)$/.exec(x);if(!m)return null;var d=new Date(+m[1],m[2]-1,+m[3]);if(d.getMonth()!==m[2]-1||d.getDate()!==+m[3])return null;
    return {r:SEM[d.getDay()]+', '+m[3]+'/'+m[2],k:Number(m[1]+m[2]+m[3]),h:m[4].split('.').filter(Boolean).map(Number).filter(function(n){return n>=0&&n<24&&Number(m[1]+m[2]+m[3])*100+n>ag})}}).filter(function(x){return x&&x.h.length});
  function zap(t){return 'https://wa.me/'+wa+'?text='+encodeURIComponent(t)}
  var ola='Olá'+(nome?', '+nome.split(' ')[0]:'')+'! ';
  if(!/^[1-9]\d{9,14}$/.test(wa)||!/\d{8}-\d/.test(q.get('h')||'')){box.append(el('h1',{textContent:'Este link está incompleto'}),el('p',{className:'sub',textContent:'Peça outro a quem enviou a mensagem.'}));return}
  if(!dias.length){box.append(el('h1',{textContent:'Estes horários já passaram'}),el('p',{className:'sub',textContent:'Peça os novos pelo WhatsApp.'}),el('a',{href:zap(ola+'Pode me mandar os horários livres de agora?'),textContent:'Pedir horários novos'}));return}
  var err=el('p',{className:'err',role:'alert'}), inp=el('input',{type:'text',id:'nm',autocomplete:'name',maxLength:80});
  var f=el('form',{noValidate:true},dias.map(function(d){return el('fieldset',{},[el('legend',{textContent:d.r}),el('div',{className:'hs'},d.h.map(function(h){
    return el('label',{},[el('input',{type:'radio',name:'h',value:d.r+', às '+h+'h','data-k':d.k*100+h,'aria-label':d.r+', '+h+' horas'}),el('span',{textContent:h+'h'})])}))])}));
  var QUEM=[['mim','Para mim'],['meu filho ou minha filha','Para meu filho ou minha filha'],['nós, como casal','Para nós, como casal']];
  f.append(el('fieldset',{},[el('legend',{textContent:'Para quem é o atendimento?'}),el('div',{className:'hs um'},QUEM.map(function(x,i){return el('label',{},[el('input',{type:'radio',name:'q',value:x[0],checked:!i}),el('span',{textContent:x[1]})])}))]));
  f.append(el('label',{className:'nome',htmlFor:'nm',textContent:'Seu nome'}),inp,err,el('button',{type:'submit',className:'bt',textContent:ficha?'Continuar para a ficha':'Pedir este horário no WhatsApp'}));
  f.addEventListener('input',function(){err.textContent=''});
  f.addEventListener('submit',function(ev){ev.preventDefault();var h=f.querySelector('[name=h]:checked'),n=inp.value.trim();
    if(!h){err.textContent='Escolha um horário.';f.querySelector('[name=h]').focus();return}
    if(Number(h.getAttribute('data-k'))<=agora()){h.disabled=true;h.checked=false;err.textContent='Esse horário já passou. Escolha outro.';return}
    if(!n){err.textContent='Escreva seu nome.';inp.focus();return}
    var hr=h.value.charAt(0).toLowerCase()+h.value.slice(1), quem=f.querySelector('[name=q]:checked').value, ped=ola+'Meu nome é '+n+' e quero o horário de '+hr+'. O atendimento é para '+quem+'.';
    if(ficha)passo2(ped,hr,quem,n); else location.href=zap(ped)});
  /* segundo passo: a ficha. O formulário avisa que foi enviado ao carregar pela segunda vez (a tela de confirmação dele). */
  function passo2(ped,hr,quem,n){ var eu=quem==='mim', casal=quem==='nós, como casal', veio=0, prim=nome?nome.split(' ')[0]:'';
    var tit=el('h1',{textContent:'Agora, a sua ficha',tabIndex:-1}), sub=el('p',{className:'sub',textContent:'Você escolheu '+hr+'. '+(eu?'Preencha os seus dados':casal?'Preencha com os dados de um de vocês':'Preencha com os dados de quem será atendido')+' e toque em Enviar no fim.'});
    var qd=el('iframe',{title:'Formulário de Registro',src:FICHA+(eu?'&'+F_NOME+'='+encodeURIComponent(n):'')}), cx=el('div',{className:'ficha'},[qd]);
    var bt=el('a',{className:'bt',href:zap(ped+' Já preenchi a ficha.'),textContent:'Pedir este horário no WhatsApp'});
    var fim=el('div',{className:'fim',hidden:true},[bt,el('p',{className:'pe',textContent:'O WhatsApp abre com o pedido escrito, e você confere antes de enviar. O horário fica marcado depois da confirmação'+(prim?' de '+prim:'')+'.'})]);
    var dep=el('p',{className:'pe'},[el('a',{href:zap(ped+' Vou preencher a ficha depois.'),textContent:'Prefere preencher depois? Peça só o horário'})]);
    var vol=el('button',{type:'button',className:'vol',textContent:'Trocar o horário'});
    vol.addEventListener('click',function(){p2.remove();p1.hidden=false;scrollTo(0,0);p1.querySelector('h1').focus()});
    qd.addEventListener('load',function(){ if(++veio!==2)return; cx.classList.add('foi'); fim.hidden=false; dep.hidden=true; vol.hidden=true;
      tit.textContent='Falta só enviar o pedido'; sub.textContent='Se a confirmação da ficha apareceu abaixo, toque no botão para pedir '+hr+'.'; cx.before(fim); scrollTo(0,0); tit.focus()});
    var p2=el('div',{},[tit,sub,cx,fim,dep,vol]); p1.hidden=true; box.append(p2); scrollTo(0,0); tit.focus()}
  var p1=el('div'); box.append(p1);
  p1.append(el('h1',{tabIndex:-1,textContent:'Horários livres'+(nome?' com '+nome:'')}),el('p',{className:'sub',textContent:'Atendimento online, no horário de Brasília. Toque no que preferir.'}),f,
    el('p',{className:'pe',textContent:(ficha?'Depois vem a ficha de cadastro, num formulário do Google que só '+(nome?nome.split(' ')[0]:'quem enviou o link')+' recebe. Por último, o WhatsApp abre com o pedido escrito, para você conferir e enviar. O motivo':'O WhatsApp abre com o pedido escrito, e você confere antes de enviar. Esta página não guarda nada, e o motivo')+' da procura fica para a conversa. O horário fica marcado depois da confirmação'+(nome?' de '+nome.split(' ')[0]:'')+'.'}),
    el('p',{className:'pe'},[el('a',{href:zap(ola+'Nenhum dos horários da lista serve para mim. Podemos ver outro?'),textContent:'Nenhum serve? Peça outro horário'})]));
})();
