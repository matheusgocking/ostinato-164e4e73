/* Cópia de segurança com senha (30/12/2026). O arquivo sai embaralhado (AES-GCM de 256 bits; a chave vem da senha por PBKDF2, SHA-256,
   600 mil voltas), tudo no navegador, sem internet. A senha não é guardada em lugar nenhum. Quem chama: js/copia.js. */
(function(){
"use strict";
var R=window.Rastro, VOLTAS=6e5, MIN=15, ESP=null;
function pode(){return !!(window.crypto&&crypto.subtle&&window.TextEncoder)}
function $(i){return document.getElementById(i)}
function b64(u){var t='',i,n=32768;for(i=0;i<u.length;i+=n)t+=String.fromCharCode.apply(null,u.subarray(i,i+n));return btoa(t)}
function de64(t){return Uint8Array.from(atob(t),function(c){return c.charCodeAt(0)})}
function chave(senha,sal,voltas,uso){return crypto.subtle.importKey('raw',new TextEncoder().encode(String(senha).normalize('NFC')),'PBKDF2',false,['deriveKey']).then(function(k){
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sal,iterations:voltas},k,{name:'AES-GCM',length:256},false,[uso])})}
function fecha(texto,senha){var sal=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  return chave(senha,sal,VOLTAS,'encrypt').then(function(k){return crypto.subtle.encrypt({name:'AES-GCM',iv:iv},k,new TextEncoder().encode(texto))}).then(function(d){
    /* versao 2: o Easy Psico sem este arquivo diz que a cópia é de uma versão mais nova, em vez de dizer que está estragada */
    return JSON.stringify({app:'easy-psico',versao:2,senha:true,em:new Date().toISOString(),voltas:VOLTAS,sal:b64(sal),iv:b64(iv),dados:b64(new Uint8Array(d))})})}
function abreTexto(o,senha){return chave(senha,de64(o.sal),o.voltas,'decrypt').then(function(k){return crypto.subtle.decrypt({name:'AES-GCM',iv:de64(o.iv)},k,de64(o.dados))}).then(function(d){return new TextDecoder().decode(d)})}

function campoH(){return pode()?'<form id="sg-f" novalidate><div class="field"><label for="sg-1">Senha do arquivo (opcional)</label><input id="sg-1" type="password" autocomplete="new-password" aria-describedby="sg-d"></div><div class="field" id="sg-w" hidden><label for="sg-2">Repita a senha</label><input id="sg-2" type="password" autocomplete="new-password"></div><label class="check" id="sg-m" hidden><input type="checkbox" id="sg-v"><span>Mostrar senha</span></label><p class="muted" id="sg-d">Sem senha, quem pegar o arquivo consegue ler. Uma frase de 15 letras ou mais é boa senha. Só abre com ela, e ninguém recupera uma senha esquecida.</p><p class="err" id="sg-e" role="alert" hidden></p></form>':''}
function erro(t,i){var e=$('sg-e');e.textContent=t;e.hidden=false;var x=$(i);if(x){x.focus();x.select()}}
var SEM=false;function ULT(){try{return localStorage.getItem('easy-psico-com-senha')==='1'}catch(e){return false}}
/* devolve null quando não há senha (segue a cópia comum), false quando a senha tem problema, ou a promessa do texto fechado */
function fecho(texto){var a=$('sg-1');if(!a)return null;
  if(!a.value){if(ULT()&&!SEM){SEM=true;erro('A última cópia saiu com senha. Para guardar esta sem senha, toque de novo em guardar.','sg-1');return false}try{localStorage.removeItem('easy-psico-com-senha')}catch(e){}SEM=false;return null}
  if(a.value.length<MIN){erro('Use pelo menos '+MIN+' letras. Uma frase é fácil de lembrar.','sg-1');return false}
  if($('sg-2').value!==a.value){erro($('sg-2').value?'As duas senhas estão diferentes.':'Repita a senha, para não errar uma letra sem ver.','sg-2');return false}
  SEM=false;return fecha(texto(),a.value).then(function(t){try{localStorage.setItem('easy-psico-com-senha','1')}catch(e){}return t})}
/* recebe o texto do arquivo e devolve a promessa do texto aberto; pede a senha quando precisa. Se a janela for fechada, a promessa fica sem resposta. */
function abre(t,preso){var o=null;try{o=JSON.parse(t)}catch(e){}
  if(!o||o.app!=='easy-psico'||!o.senha)return Promise.resolve(t);
  if(!pode())return Promise.reject(new Error('Este navegador não abre cópia com senha. Use o Chrome ou o Edge atualizado.'));
  if(typeof o.sal!=='string'||typeof o.iv!=='string'||typeof o.dados!=='string'||!(o.voltas>=1e5&&o.voltas<=5e6))return Promise.reject(new Error('Esta cópia está incompleta e não abre. Escolha outra.'));
  return new Promise(function(ok){ESP={o:o,ok:ok};var em=new Date(o.em);
    var sub=isNaN(em)?'':'Guardada em '+R.dmy(R.iso(em))+'.';R.openModal({k:'cx',preso:!!preso,html:function(){return (preso?'<header><div><h3>Cópia com senha</h3><p>'+sub+'</p></div></header>':R.hdr('Cópia com senha',sub))+'<section><form id="sg-a" novalidate><div class="field"><label for="sg-3">Senha do arquivo</label><input id="sg-3" type="password" autocomplete="off"></div><p class="err" id="sg-e" role="alert" hidden></p><div class="btnrow"><button class="btn pri" type="submit">Abrir a cópia</button><button class="btn" type="button" '+(preso?'data-cx="mau-abre"':'data-act="close"')+'>Cancelar</button></div></form></section>'}});
    $('sg-3').focus()})}
document.addEventListener('input',function(ev){if(ev.target.id==='sg-v')['sg-1','sg-2'].forEach(function(i){$(i).type=ev.target.checked?'text':'password'});if(ev.target.id==='sg-1')$('sg-w').hidden=$('sg-m').hidden=!ev.target.value;if(/^sg-[123]$/.test(ev.target.id)&&$('sg-e'))$('sg-e').hidden=true});
document.addEventListener('submit',function(ev){var f=ev.target;
  if(f.id==='sg-f'){ev.preventDefault();var b=document.querySelector('[data-cx="baixa"]');if(b)b.click();return}
  if(f.id!=='sg-a')return;ev.preventDefault();var v=$('sg-3').value,b1=f.querySelector('[type=submit]'),e=ESP;if(!e)return;if(!v){erro('Escreva a senha.','sg-3');return}
  b1.disabled=true;b1.textContent='Abrindo';
  abreTexto(e.o,v).then(function(t){if(ESP!==e||!$('sg-a'))return;ESP=null;e.ok(t);setTimeout(function(){if($('sg-a')){b1.disabled=false;b1.textContent='Abrir a cópia';ESP=e}},50)},function(){if(!$('sg-a'))return;b1.disabled=false;b1.textContent='Abrir a cópia';erro('A senha não abre este arquivo. Confira maiúsculas e números. Nada foi mudado.','sg-3')})});
window.RastroSeguro={pode:pode,campoH:campoH,fecho:fecho,abre:abre,fecha:fecha,abreTexto:abreTexto};
})();
