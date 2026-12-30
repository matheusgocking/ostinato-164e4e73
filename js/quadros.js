/* Modelos clínicos para desenhar em cima (24/12/2026). Cada um é um desenho de Excalidraw de verdade: depois de aberto,
   tudo se move, se apaga e se escreve. Poucos, e só os que o psicólogo de TCC e Terapia Baseada em Processos usa junto
   com o paciente. Fontes, todas abertas em 24/12/2026:
   - ciclo: as cinco partes ligadas entre si (situação e ambiente, pensamentos, humor, corpo, comportamento), de Padesky e
     Mooney (1990), no texto de Padesky (2020), doi.org/10.1016/j.cbpra.2020.06.003;
   - funcional: antes, resposta, consequente e consequências a médio e longo prazo, mais o contexto amplo, da Guía para la
     Elaboración de un Análisis Funcional (Facultad de Psicología, UAM): uam.es, protocolo-analisis-funcional.pdf;
   - escada: situações ordenadas pela nota de desconforto de 0 a 100, 10 a 15 itens, a mais difícil no alto e o começo
     perto de 30, do guia do Therapist Aid: therapistaid.com/therapy-guide/creating-an-exposure-hierarchy-guide;
   - linha: a linha da vida, com flores (bons), pedras (difíceis) e velas (luto) em ordem, de Jongedijk (2014),
     doi.org/10.3402/ejpt.v5.26522 (só o resumo foi lido);
   - genograma: três gerações, do mais velho para o mais novo, com os símbolos da Figura 4 de "A família como foco da
     Atenção Básica à Saúde" (Nescon/UFMG): nescon.medicina.ufmg.br;
   - rede: seis dimensões (afeto, cognição, atenção, self, motivação e comportamento) mais corpo e cultura, com setas do
     que alimenta o quê e a história em caixa de canto redondo, de Ong, Hayes e Hofmann (2022),
     doi.org/10.3389/fpsyg.2022.1002849. */
(function(){
  var PR='#1e1e1e', AZ='#1971c2', LA='#e8590c', VD='#2f9e44', VM='#e03131', RX='#6741d9', CZ='#868e96';
  function t(x,y,s,o){return Object.assign({type:'text',x:x,y:y,text:s,fontSize:20,strokeColor:PR},o||{})}
  function f(tipo,id,x,y,w,h,s,cor,o){var e=Object.assign({type:tipo,id:id,x:x,y:y,width:w,height:h,strokeColor:cor||PR},o||{}); if(!id)delete e.id; if(s)e.label=Object.assign({text:s,fontSize:24,strokeColor:cor||PR},o&&o.rot||{}); delete e.rot; return e}
  function cx(id,x,y,w,h,s,cor,o){return f('rectangle',id,x,y,w,h,s,cor,Object.assign({roundness:{type:3}},o||{}))}
  /* caixa com o título no alto e espaço para escrever embaixo */
  function campo(id,x,y,w,h,s,cor,perg,o){return [cx(id,x,y,w,h,'',cor,o),t(x+18,y+14,s,{fontSize:24,strokeColor:cor}),t(x+18,y+48,perg,{fontSize:16,strokeColor:CZ})]}
  function seta(x1,y1,x2,y2,cor,o){o=Object.assign({},o); var e={type:'arrow',x:x1,y:y1,width:Math.abs(x2-x1),height:Math.abs(y2-y1),points:[[0,0]].concat(o.meio||[]).concat([[x2-x1,y2-y1]]),strokeColor:cor||PR,endArrowhead:'arrow',roundness:{type:2}}; if(o.duas)e.startArrowhead='arrow'; if(o.de)e.start={id:o.de}; if(o.para)e.end={id:o.para}; if(o.tr)e.strokeStyle='dashed'; if(o.g)e.strokeWidth=o.g; return e}
  function li(x1,y1,x2,y2,o){return Object.assign({type:'line',x:x1,y:y1,width:Math.abs(x2-x1),height:Math.abs(y2-y1),points:[[0,0],[x2-x1,y2-y1]],strokeColor:PR},o||{})}
  function junta(){var r=[]; Array.prototype.forEach.call(arguments,function(a){r=r.concat(a)}); return r}

  function ciclo(){ return junta(t(0,-90,'O ciclo de um momento',{fontSize:36}),
    campo('sit',250,0,380,130,'Situação',PR,'Onde eu estava? O que aconteceu?'),
    campo('pen',0,240,330,180,'Pensamentos',AZ,'O que passou pela cabeça?'),
    campo('emo',550,240,330,180,'Emoções',LA,'O que senti? De 0 a 100'),
    campo('cor',0,540,330,180,'Corpo',RX,'O que senti no corpo?'),
    campo('com',550,540,330,180,'Comportamento',VD,'O que eu fiz ou deixei de fazer?'),
    seta(330,140,200,232,PR,{de:'sit',para:'pen'}),seta(550,140,680,232,PR,{de:'sit',para:'emo'}),
    seta(340,330,540,330,CZ,{duas:1,de:'pen',para:'emo'}),seta(340,630,540,630,CZ,{duas:1,de:'cor',para:'com'}),
    seta(165,430,165,530,CZ,{duas:1,de:'pen',para:'cor'}),seta(715,430,715,530,CZ,{duas:1,de:'emo',para:'com'}),
    seta(340,430,540,532,CZ,{duas:1}),seta(540,430,340,532,CZ,{duas:1}),
    t(0,760,'Em qual parte dá para mexer primeiro?',{fontSize:24,strokeColor:VM})) }

  function funcional(){ return junta(t(0,-90,'Análise funcional',{fontSize:36}),
    campo('ctx',0,0,1240,120,'Contexto e história',CZ,'Sono, saúde, relações, o que aprendi antes, o que está pesando agora',{strokeStyle:'dashed'}),
    campo('ant',0,210,360,220,'Antes',PR,'O que aconteceu logo antes?'),
    campo('res',440,210,360,220,'O que eu fiz',AZ,'Ação, pensamento ou reação'),
    campo('con',880,210,360,220,'Logo depois',VD,'O que veio ou o que aliviou?'),
    campo('lon',880,540,360,200,'Com o tempo',VM,'O que isso custa em meses?'),
    seta(180,125,180,202,CZ,{de:'ctx',para:'ant',tr:1}),
    seta(368,320,432,320,PR,{de:'ant',para:'res'}),seta(808,320,872,320,PR,{de:'res',para:'con'}),
    seta(1060,438,1060,532,PR,{de:'con',para:'lon'}),
    seta(872,410,620,438,VD,{meio:[[-120,110]]}),
    t(470,540,'Se aliviou ou trouxe algo\nbom, tende a se repetir',{fontSize:20,strokeColor:VD}),
    t(0,660,'O que mais daria o mesmo alívio, sem esse custo?',{fontSize:24,strokeColor:VM})) }

  function escada(){ var r=[t(0,-140,'Escada da exposição',{fontSize:36}),t(0,-88,'Nota de 0 (nenhum desconforto) a 100 (o pior que imagino)',{fontSize:18,strokeColor:CZ})], i, y;
    for(i=0;i<10;i++){ y=i*76; r.push(cx('d'+i,i*0+110,y,640,60,'',i<3?VM:i<7?LA:VD)); r.push(f('ellipse','n'+i,0,y,88,60,'',i<3?VM:i<7?LA:VD)); }
    r.push(t(130,17,'A situação mais difícil',{strokeColor:CZ}),t(130,9*76+17,'Por onde começar',{strokeColor:CZ}),t(22,9*76+17,'30',{fontSize:22,strokeColor:VD}),t(16,17,'100',{fontSize:22,strokeColor:VM}));
    r.push(seta(810,9*76+40,810,20,PR),t(835,300,'Subir quando o\ndegrau de baixo\nficar mais leve',{fontSize:18}));
    return r }

  function flor(x,y){return [li(x,y+26,x,y+78,{strokeColor:VD}),f('ellipse','',x-24,y-22,48,48,'',VD,{backgroundColor:'#b2f2bb',fillStyle:'solid'})]}
  function pedra(x,y){return [li(x,y-34,x,y,{strokeColor:CZ}),f('diamond','',x-32,y,64,46,'',CZ,{backgroundColor:'#dee2e6',fillStyle:'solid'})]}
  function vela(x,y){return [li(x,y-34,x,y,{strokeColor:CZ}),f('ellipse','',x-7,y,14,20,'',LA,{backgroundColor:'#ffd8a8',fillStyle:'solid'}),f('rectangle','',x-10,y+22,20,44,'',LA)]}
  function linha(){ return junta(t(0,-250,'Linha da vida',{fontSize:36}),
    seta(0,100,1240,100,PR,{g:4}),t(-10,120,'Nascimento'),t(1190,120,'Hoje'),
    flor(200,20),t(150,-46,'Um bom momento',{fontSize:16,strokeColor:CZ}),flor(560,20),flor(960,20),
    pedra(380,136),t(320,196,'Um momento difícil',{fontSize:16,strokeColor:CZ}),pedra(780,136),
    vela(1060,136),t(1020,214,'Uma perda',{fontSize:16,strokeColor:CZ}),
    t(0,290,'Escreva a idade embaixo de cada marco. Para acrescentar, copie uma flor, uma pedra ou uma vela.',{fontSize:18,strokeColor:CZ}),
    t(0,340,'O que me ajudou a passar por isso?',{fontSize:24,strokeColor:VM})) }

  function genograma(){ var L=70, o={rot:{fontSize:16}};
    function h(id,x,y,s){return f('rectangle',id,x,y,L,L,s||'',PR,o)} function m(id,x,y,s){return f('ellipse',id,x,y,L,L,s||'',PR,o)}
    /* casal: linha em U embaixo dos dois; filhos: linha para baixo a partir dela */
    function casal(x1,x2,y){return [li(x1+35,y+L,x1+35,y+L+30),li(x2+35,y+L,x2+35,y+L+30),li(x1+35,y+L+30,x2+35,y+L+30)]}
    function filho(x,de,ate){return li(x+35,de,x+35,ate)}
    return junta(t(0,-90,'Genograma',{fontSize:36}),
      h('a1',0,0),m('a2',180,0),casal(0,180,0),h('a3',520,0),m('a4',700,0),casal(520,700,0),
      filho(90,100,200),li(645,100,645,150),li(555,150,755,150),filho(520,150,200),filho(720,150,200),
      h('b1',90,200,'Pai'),m('b2',520,200,'Mãe'),m('b3',720,200,'Tia'),casal(90,520,200),
      li(340,300,340,350),li(195,350,485,350),filho(160,350,400),filho(450,350,400),
      m('c1',160,400,'Irmã'),h('c2',450,400),f('rectangle','c3',460,410,50,50,'',AZ),t(420,482,'Paciente',{fontSize:18,strokeColor:AZ}),
      t(900,0,'Como ler',{fontSize:24}),
      f('rectangle','',900,56,34,34,'',PR),t(956,60,'Homem',{fontSize:18}),f('ellipse','',900,108,34,34,'',PR),t(956,112,'Mulher',{fontSize:18}),
      f('rectangle','',900,160,34,34,'',AZ),f('rectangle','',906,166,22,22,'',AZ),t(956,164,'Quem está em terapia',{fontSize:18}),
      f('rectangle','',900,212,34,34,'',PR),li(900,212,934,246),li(934,212,900,246),t(956,216,'Já morreu',{fontSize:18}),
      li(890,284,944,284),li(908,294,920,274),li(916,294,928,274),t(956,270,'Separação',{fontSize:18}),
      li(890,332,944,332),li(890,340,944,340),t(956,322,'Relação próxima',{fontSize:18}),
      Object.assign(li(890,388,944,388),{points:[[0,0],[9,-12],[18,12],[27,-12],[36,12],[45,-12],[54,0]]}),t(956,374,'Relação com conflito',{fontSize:18}),
      t(0,540,'Dos mais velhos para os mais novos, da esquerda para a direita. A idade vai ao lado de cada pessoa.',{fontSize:18,strokeColor:CZ})) }

  function rede(){ function no(id,x,y,dim,cor,perg){return campo(id,x,y,280,130,dim,cor,perg,{roundness:null})}
    return junta(t(0,-90,'Rede de processos',{fontSize:36}),
      campo('his',480,-50,300,120,'História',CZ,'O que já aconteceu e não muda'),
      no('cog',0,130,'Pensamento',AZ,'O que a mente diz'),no('afe',490,130,'Emoção',LA,'O que sinto'),no('ate',980,130,'Atenção',RX,'Onde ela fica presa'),
      no('sel',0,370,'Quem eu sou',AZ,'Como me vejo'),no('com',490,370,'O que eu faço',VD,'O que repito ou evito'),no('mot',980,370,'O que importa',VD,'Valores e objetivos'),
      no('cor',240,610,'Corpo',CZ,'Sono, saúde, energia'),no('cul',740,610,'Relações e cultura',CZ,'Casa, trabalho, grupo'),
      seta(290,195,482,195,PR,{de:'cog',para:'afe'}),seta(630,268,630,362,PR,{de:'afe',para:'com'}),seta(482,435,290,435,PR,{de:'com',para:'sel'}),seta(140,362,140,268,PR,{de:'sel',para:'cog'}),
      t(1330,130,'Como usar',{fontSize:24}),t(1330,172,'Fique com as caixas que\nfazem sentido, com as\npalavras do paciente.',{fontSize:18}),
      seta(1330,290,1400,290,PR),t(1420,278,'alimenta',{fontSize:18}),seta(1330,330,1400,330,PR,{tr:1}),t(1420,318,'diminui',{fontSize:18}),seta(1330,372,1400,372,PR,{g:4}),t(1420,360,'com mais força',{fontSize:18}),
      t(0,790,'Qual seta, se mudasse, mexeria em mais caixas?',{fontSize:24,strokeColor:VM})) }

  var Q=[
    {id:'ciclo',n:'Ciclo da TCC',s:'Situação, pensamentos, emoções, corpo e comportamento',el:ciclo},
    {id:'funcional',n:'Análise funcional',s:'O que veio antes, o que fez, o que veio depois e o custo com o tempo',el:funcional},
    {id:'escada',n:'Escada da exposição',s:'Situações em ordem, com nota de 0 a 100',el:escada},
    {id:'linha',n:'Linha da vida',s:'Bons momentos, momentos difíceis e perdas, em ordem',el:linha},
    {id:'genograma',n:'Genograma',s:'Três gerações da família, com os símbolos usuais',el:genograma},
    {id:'rede',n:'Rede de processos',s:'O que alimenta o quê, para a Terapia Baseada em Processos',el:rede}];
  function acha(id){return Q.filter(function(q){return q.id===id})[0]||null}
  /* desenho pequeno do modelo, sem precisar baixar o Excalidraw */
  function mini(q){ var e=q.el(), x0=1e9,y0=1e9,x1=-1e9,y1=-1e9, h=''; function cabe(x,y){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
    e.forEach(function(o){ var c=o.strokeColor===PR?'currentColor':o.strokeColor, a=' fill="none" stroke="'+c+'" stroke-width="'+(o.strokeWidth>2?12:7)+'"'+(o.strokeStyle==='dashed'?' stroke-dasharray="22 16"':'');
      if(o.type==='text'){var w=0; o.text.split('\n').forEach(function(l,i){var n=l.length*o.fontSize*.5; w=Math.max(w,n); h+='<rect x="'+o.x+'" y="'+(o.y+i*o.fontSize*1.25+o.fontSize*.3)+'" width="'+n+'" height="'+(o.fontSize*.5)+'" rx="6" fill="'+c+'" opacity=".38"/>'}); cabe(o.x,o.y);cabe(o.x+w,o.y+o.text.split('\n').length*o.fontSize*1.25);return}
      if(o.points){h+='<polyline points="'+o.points.map(function(p){cabe(o.x+p[0],o.y+p[1]);return (o.x+p[0])+','+(o.y+p[1])}).join(' ')+'"'+a+'/>';return}
      cabe(o.x,o.y);cabe(o.x+o.width,o.y+o.height);
      h+=o.type==='ellipse'?'<ellipse cx="'+(o.x+o.width/2)+'" cy="'+(o.y+o.height/2)+'" rx="'+o.width/2+'" ry="'+o.height/2+'"'+a+'/>':o.type==='diamond'?'<path d="M'+(o.x+o.width/2)+' '+o.y+'l'+o.width/2+' '+o.height/2+'l-'+o.width/2+' '+o.height/2+'l-'+o.width/2+' -'+o.height/2+'z"'+a+'/>':'<rect x="'+o.x+'" y="'+o.y+'" width="'+o.width+'" height="'+o.height+'" rx="'+(o.roundness?14:0)+'"'+a+'/>' });
    return '<svg viewBox="'+[x0-20,y0-20,x1-x0+40,y1-y0+40].join(' ')+'" aria-hidden="true" preserveAspectRatio="xMidYMid meet">'+h+'</svg>' }
  window.RastroQuadros={lista:Q,acha:acha,mini:mini};
})();
