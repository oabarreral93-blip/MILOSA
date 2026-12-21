// Análisis · Costo de vigueta por metro lineal: armadura, concreto, islabones de refuerzo, mano de obra y desperdicio.
const VIG_CAMPOS=[
  ['Armadura (joist)',[
    ['joistPieza','Precio por pieza de armadura (Q)','0.01'],
    ['joistLargo','Largo de la pieza (m)','0.01','Ej. 6'],
    ['joistDesp','Desperdicio por cortes (%)','0.1','Ej. 5']]],
  ['Concreto',[
    ['base','Ancho promedio de la vigueta (cm)','0.1','Ej. 12'],
    ['alto','Alto de la vigueta (cm)','0.1','Ej. 5'],
    ['concDesp','Desperdicio de concreto (%)','0.1','Ej. 8']]],
  ['Islabones de refuerzo',[
    ['islSep','Separación entre islabones (cm)','0.1','Ej. 20'],
    ['islPorPos','Islabones en cada posición','1','Ej. 1'],
    ['islDesp','Desperdicio de islabones (%)','0.1','Ej. 3'],
    ['alambreMl','Alambre de amarre por metro lineal (Q)','0.01']]],
  ['Mano de obra y otros',[
    ['manoObraMl','Mano de obra por metro lineal (Q)','0.01','Armado, colado, desmolde, curado'],
    ['otrosMl','Otros por metro lineal (Q)','0.01','Desmoldante, energía, agua de curado'],
    ['margen','Margen para precio de venta (%)','1','Ej. 25']]]
];
const VIG_CARRETADAS=[['mezBolsas','Bolsas de cemento por mezcla','Ej. 1'],['cementoBolsa','Precio por bolsa de cemento (Q)'],['arenaCarr','Carretadas de arena por mezcla','Ej. 2'],['arenaCarrPrecio','Precio por carretada de arena (Q)','Precio del camión ÷ carretadas'],['piedrinCarr','Carretadas de piedrín por mezcla','Ej. 2.5'],['piedrinCarrPrecio','Precio por carretada de piedrín (Q)','Precio del camión ÷ carretadas'],['mezAgua','Agua y aditivo por mezcla (Q)'],['mezRinde','Metros lineales de vigueta que salen de una mezcla','Ej. 40']];
const VIG_CONCRETO=[['concM3','Precio del concreto por m³ (Q)'],['cementoBolsa','Precio por bolsa de cemento (Q)'],['bolsasM3','Bolsas de cemento por m³'],['arenaPrecio','Precio de arena por m³ (Q)'],['arenaM3','m³ de arena por m³ de concreto'],['piedrinPrecio','Precio de piedrín por m³ (Q)'],['piedrinM3','m³ de piedrín por m³ de concreto'],['aguaM3','Agua y aditivo por m³ (Q)']];
const VIG_ISLABON=[['islPrecio','Precio por islabón (Q)'],['varillaPrecio','Precio por varilla (Q)'],['varillaLargo','Largo de la varilla (m)'],['islLargo','Largo desarrollado de cada islabón (cm)']];
const VIG_LARGOS=[2.5,3,3.5,4,4.5,5,5.5,6,6.5,7];

function calcVigueta(v){
  const d=k=>1+num(v[k])/100;
  const joistBase=num(v.joistLargo)>0?num(v.joistPieza)/num(v.joistLargo):0;
  const m3Concreto=v.concModo==='mezcla'
    ?num(v.bolsasM3)*num(v.cementoBolsa)+num(v.arenaM3)*num(v.arenaPrecio)+num(v.piedrinM3)*num(v.piedrinPrecio)+num(v.aguaM3)
    :num(v.concM3);
  const m3Ml=num(v.base)*num(v.alto)/10000;
  const costoMezcla=num(v.mezBolsas)*num(v.cementoBolsa)+num(v.arenaCarr)*num(v.arenaCarrPrecio)+num(v.piedrinCarr)*num(v.piedrinCarrPrecio)+num(v.mezAgua);
  const concBase=v.concModo==='carretadas'?(num(v.mezRinde)>0?costoMezcla/num(v.mezRinde):0):m3Concreto*m3Ml;
  const porVarilla=num(v.islLargo)>0?Math.floor(num(v.varillaLargo)*100/num(v.islLargo)):0;
  const costoIsl=v.islModo==='varilla'?(porVarilla>0?num(v.varillaPrecio)/porVarilla:0):num(v.islPrecio);
  const islPorMl=num(v.islSep)>0?100/num(v.islSep)*(num(v.islPorPos)||1):0;
  const islBase=islPorMl*costoIsl;
  const filas=[
    ['Armadura (joist)',joistBase,joistBase*(d('joistDesp')-1)],
    ['Concreto',concBase,concBase*(d('concDesp')-1)],
    ['Islabones de refuerzo',islBase,islBase*(d('islDesp')-1)],
    ['Alambre de amarre',num(v.alambreMl),0],
    ['Mano de obra',num(v.manoObraMl),0],
    ['Otros',num(v.otrosMl),0]
  ];
  const total=filas.reduce((s,f)=>s+f[1]+f[2],0);
  return {filas,total,m3Concreto,m3Ml,costoMezcla,porVarilla,costoIsl,islPorMl,
    joist:joistBase*d('joistDesp'),concreto:concBase*d('concDesp'),islabones:islBase*d('islDesp')+num(v.alambreMl),
    otros:num(v.otrosMl),manoObra:num(v.manoObraMl),desperdicio:filas.reduce((s,f)=>s+f[2],0)};
}

function vigInicial(){
  const c=costos();
  if(c.vig)return {...c.vig};
  return {concModo:'carretadas',mezBolsas:1,islModo:'precio',islPorPos:1,varillaLargo:6,margen:c.margenMeta||20,
    joistPieza:c.joistPieza,joistLargo:c.joistLargo,concM3:c.concretoM3,manoObraMl:c.manoObraMl,
    ...(num(c.concretoMl)?{base:Math.round(num(c.concretoMl)*10000*100)/100,alto:1}:{})};
}

function leerVig(){
  const f=by('form-vig'),v={concModo:f.elements.concModo.value,islModo:f.elements.islModo.value};
  for(const i of f.querySelectorAll('input[type=number]'))if(i.value!=='')v[i.name]=num(i.value);
  return v;
}

function dibujarVigueta(){
  const raiz=by('costo-vigueta');
  if(!raiz.dataset.listo){armarVigueta();raiz.dataset.listo='1'}
  else if(!raiz.contains(document.activeElement)&&!raiz.dataset.cambios)llenarVig(vigInicial());
  calcularVig();
}

function llenarVig(v){
  const f=by('form-vig');
  for(const i of f.querySelectorAll('input[type=number]'))i.value=v[i.name]??'';
  f.elements.concModo.value=v.concModo||'m3';f.elements.islModo.value=v.islModo||'precio';
}

function armarVigueta(){
  const raiz=by('costo-vigueta');
  const f=el('form',{id:'form-vig'});
  const campo=([n,etq,paso,ph])=>{const l=el('label',{},etq);l.append(el('input',{name:n,type:'number',min:'0',step:paso||'0.01',placeholder:ph||''}));return l};
  for(const [titulo,campos] of VIG_CAMPOS){
    const s=el('section',{},el('h2',{textContent:titulo}));
    const g=el('div',{className:'grid'},...campos.map(campo));
    if(titulo==='Concreto'){
      const modo=el('label',{className:'wide'},'¿Cómo calculas el concreto?');
      modo.append(el('select',{name:'concModo'},new Option('Por carretadas (cemento, arena y piedrín por mezcla)','carretadas'),new Option('Precio por m³ (premezclado o ya calculado)','m3'),new Option('Por mezcla: cemento, arena y piedrín','mezcla')));
      g.prepend(modo);
      for(const l of g.querySelectorAll('input[name=base],input[name=alto]'))l.closest('label').dataset.conc='m3 mezcla';
      g.append(...VIG_CARRETADAS.map(([n,etq,ph])=>{const l=campo([n,etq,n.endsWith('Carr')||n==='mezBolsas'?'0.25':'0.01',ph]);l.dataset.conc='carretadas';return l}));
      g.append(...VIG_CONCRETO.filter(([n])=>n!=='cementoBolsa').map(([n,etq])=>{const l=campo([n,etq]);l.dataset.conc=n==='concM3'?'m3':'mezcla';return l}));
    }
    if(titulo==='Islabones de refuerzo'){
      const modo=el('label',{className:'wide'},'¿Cómo calculas el islabón?');
      modo.append(el('select',{name:'islModo'},new Option('Precio por islabón','precio'),new Option('Los corto de varilla','varilla')));
      g.prepend(modo);
      g.append(...VIG_ISLABON.map(([n,etq])=>{const l=campo([n,etq]);l.dataset.isl=n==='islPrecio'?'precio':'varilla';return l}));
    }
    s.append(g,el('p',{className:'hint vig-sub',id:'vig-sub-'+titulo.split(' ')[0].toLowerCase()}));
    f.append(s);
  }
  const res=el('section',{className:'vig-resultado'},el('h2',{textContent:'Costo por metro lineal'}),el('div',{id:'vig-res'}),
    el('div',{className:'acciones',style:'margin-top:16px'},
      el('button',{type:'submit',className:'save',style:'width:auto;margin:0',textContent:'Guardar y usar en Utilidad real'}),
      el('button',{type:'button',textContent:'Imprimir / PDF',onclick:()=>window.print()})),
    el('p',{id:'vig-estado',role:'status',className:'notice'}));
  raiz.append(el('h1',{textContent:'Costo de vigueta'}),
    el('p',{textContent:'Calcula cuánto te cuesta fabricar un metro lineal de vigueta con armadura, concreto e islabones de refuerzo, incluyendo el desperdicio. Al guardarlo, Utilidad real usa este costo en todas las ventas.'}),
    el('div',{className:'vig-layout'},f,res));
  f.append(el('button',{type:'submit',hidden:true}));
  f.addEventListener('input',()=>{raiz.dataset.cambios='1';calcularVig()});
  f.onsubmit=async e=>{
    e.preventDefault();
    const n={...costos(),vig:leerVig()};
    by('vig-estado').textContent='Guardando…';
    try{await guardarConfig(n);delete raiz.dataset.cambios;by('vig-estado').textContent='Guardado. Utilidad real ya usa '+q(calcVigueta(n.vig).total)+' por metro lineal.'}
    catch(error){by('vig-estado').textContent='No se pudo guardar. '+error.message}
  };
  res.querySelector('[type=submit]').onclick=e=>{e.preventDefault();f.requestSubmit()};
  llenarVig(vigInicial());
}

function calcularVig(){
  const f=by('form-vig');if(!f)return;
  const v=leerVig(),r=calcVigueta(v);
  for(const l of f.querySelectorAll('[data-conc]'))l.hidden=!l.dataset.conc.split(' ').includes(v.concModo);
  f.querySelector('input[name=cementoBolsa]').closest('label').hidden=v.concModo==='m3';
  for(const l of f.querySelectorAll('[data-isl]'))l.hidden=l.dataset.isl!==v.islModo;
  by('vig-sub-armadura').textContent='Armadura: '+q(r.filas[0][1])+' por metro lineal + desperdicio = '+q(r.joist);
  by('vig-sub-concreto').textContent=v.concModo==='carretadas'?'Una mezcla cuesta '+q(r.costoMezcla)+(num(v.mezRinde)>0?' y rinde '+numero.format(num(v.mezRinde))+' m lineales: '+q(r.concreto/(1+num(v.concDesp)/100))+' por metro lineal · con desperdicio '+q(r.concreto):' · escribe cuántos metros lineales salen de una mezcla'):(v.concModo==='mezcla'?'Concreto por m³ según la mezcla: '+q(r.m3Concreto)+' · ':'')+'Volumen: '+numero.format(Math.round(r.m3Ml*1000*100)/100)+' litros de concreto por metro lineal · con desperdicio '+q(r.concreto);
  by('vig-sub-islabones').textContent=(v.islModo==='varilla'?(r.porVarilla?'Salen '+r.porVarilla+' islabones por varilla, a '+q(r.costoIsl)+' cada uno · ':'Escribe el largo de la varilla y del islabón · '):'')+numero.format(Math.round(r.islPorMl*100)/100)+' islabones por metro lineal · con desperdicio y alambre '+q(r.islabones);
  by('vig-sub-mano').textContent='';
  const t=el('table',{});
  const h=t.createTHead().insertRow();for(const x of ['Componente','Costo por m lineal','Desperdicio','Total'])h.append(el('th',{textContent:x}));
  const b=t.createTBody();
  for(const [n,base,desp] of r.filas){if(!base&&!desp)continue;const tr=b.insertRow();[n,q(base),desp?q(desp):'—',q(base+desp)].forEach(x=>tr.insertCell().textContent=x)}
  const ft=t.createTFoot().insertRow();['Total por metro lineal',q(r.total-r.desperdicio),q(r.desperdicio),q(r.total)].forEach(x=>ft.insertCell().textContent=x);
  const margen=num(v.margen)/100,precio=margen<1?r.total/(1-margen):NaN;
  const tabla=el('table',{});
  const h2=tabla.createTHead().insertRow();for(const x of ['Largo de la vigueta','Costo por pieza','Precio sugerido'])h2.append(el('th',{textContent:x}));
  const b2=tabla.createTBody();
  for(const L of VIG_LARGOS){const tr=b2.insertRow();[numero.format(L)+' m',q(r.total*L),Number.isFinite(precio)?q(precio*L):'—'].forEach(x=>tr.insertCell().textContent=x)}
  by('vig-res').replaceChildren(
    el('div',{className:'util-kpis'},
      tile('Costo por metro lineal',q(r.total),'Incluye '+q(r.desperdicio)+' de desperdicio','util-bien'),
      tile('Precio de venta sugerido',Number.isFinite(precio)?q(precio)+' /m':'—','Con '+pct(num(v.margen))+' de margen sobre el precio')),
    el('div',{className:'tabla-reporte'},t),
    el('h3',{textContent:'Costo por pieza según el largo'}),
    el('div',{className:'tabla-reporte'},tabla));
}
