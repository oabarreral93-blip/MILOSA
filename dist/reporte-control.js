// Reportes de control interno en media carta (5.5 × 8.5 in): costo real del período y costo de vigueta.
function tablaControl(cab,filas,pie,izq=1){
  const t=el('table',{});
  const celda=(tr,v,i)=>{const td=tr.insertCell();td.textContent=v;if(i<izq)td.className='izq'};
  const h=t.createTHead().insertRow();cab.forEach((x,i)=>h.append(el('th',{textContent:x,className:i<izq?'izq':''})));
  const b=t.createTBody();
  for(const f of filas){const tr=b.insertRow();f.forEach((v,i)=>celda(tr,v,i));if(f.fuerte)tr.className='fuerte'}
  if(pie){const tr=t.createTFoot().insertRow();pie.forEach((v,i)=>celda(tr,v,i))}
  return t;
}
function filaFuerte(f){f.fuerte=true;return f}

function imprimirControl(titulo,subtitulo,bloques){
  document.getElementById('hoja-control')?.remove();
  const hoja=el('div',{id:'hoja-control'});
  const cuerpo=el('div',{className:'control-cuerpo'});
  cuerpo.append(el('h1',{textContent:titulo}),el('p',{className:'control-sub',textContent:subtitulo}),
    el('p',{className:'control-aviso',textContent:'SOLO PARA CONTROL INTERNO · No entregar al cliente'}),...bloques,
    el('div',{className:'control-firmas'},el('span',{textContent:'Elaboró'}),el('span',{textContent:'Revisó'})));
  membrete(cuerpo);
  hoja.append(cuerpo);document.body.append(hoja);
  document.body.classList.add('imprimir-control');
  const limpiar=()=>{document.body.classList.remove('imprimir-control');hoja.remove();window.removeEventListener('afterprint',limpiar)};
  window.addEventListener('afterprint',limpiar);
  window.print();
}

function reporteCostoReal(){
  const {c,desde,hasta,filas,t,material,fijos,isr,neta}=resumenUtilidad();
  if(!filas.length){by('notice').textContent='No hay ventas en este período para el reporte.';return}
  const periodo=(desde?desde.split('-').reverse().join('/'):'inicio')+' a '+(hasta||hoyCal()).split('-').reverse().join('/');
  const pv=x=>t.venta?pct(x/t.venta*100):'—';
  const costoVar=t.ingreso-t.contribucion;
  const resumen=[
    filaFuerte(['Venta total',q(t.venta),'100 %']),
    ...(t.iva?[['IVA (se paga a SAT)',q(t.iva),pv(t.iva)],filaFuerte(['Venta sin IVA',q(t.ingreso),pv(t.ingreso)])]:[]),
    ['Bovedillas, electromallas y varillas',q(t.costoMaterial),pv(t.costoMaterial)],
    ['Vigueta · armadura',q(t.armadura),pv(t.armadura)],
    ['Vigueta · concreto',q(t.concreto),pv(t.concreto)],
    ['Vigueta · islabones y otros',q(t.islabones),pv(t.islabones)],
    ['Vigueta · mano de obra',q(t.manoObra),pv(t.manoObra)],
    ['Flete'+(t.estimados?' ('+t.estimados+' estimados)':''),q(t.flete),pv(t.flete)],
    ['Comisiones',q(t.comisiones),pv(t.comisiones)],
    ['Impuesto sobre la venta',q(t.impuestoVenta),pv(t.impuestoVenta)],
    ['Otros gastos y reposiciones',q(t.otros),pv(t.otros)],
    filaFuerte(['Costo real de lo vendido',q(costoVar),pv(costoVar)]),
    filaFuerte(['Utilidad antes de gastos fijos',q(t.contribucion),pv(t.contribucion)]),
    ['Gastos fijos del período',q(fijos),pv(fijos)],
    ...(isr?[['ISR sobre utilidades',q(isr),pv(isr)]]:[])
  ];
  const mat=[];
  for(const [k,nombre,unidad] of PRODUCTOS){
    if(!material[k])continue;
    const costo=k==='vigueta'?t.armadura+t.concreto+t.islabones+t.manoObra:filas.reduce((s,f)=>s+(f.costoProducto[k]||0),0);
    const cant=k==='malla'?mostrarMallas(Math.round(material[k]*4)/4):numero.format(Math.round(material[k]*100)/100);
    mat.push([nombre,cant+' '+unidad,q(costo),material[k]?q(costo/material[k]):'—']);
  }
  const ventas=filas.map(f=>[f.r.folio,f.fecha.split('-').reverse().join('/'),(f.r.cliente||'').slice(0,22),q(f.venta),q(f.ingreso-f.contribucion),q(f.neta),pct(f.ingreso?f.neta/f.ingreso*100:NaN)]);
  imprimirControl('Costo real detallado','Período: '+periodo+' · '+filas.length+' ventas · '+numero.format(t.metros)+' m²',[
    el('h2',{textContent:'Resumen'}),
    tablaControl(['Concepto','Monto','% venta'],resumen,[neta>=0?'Utilidad neta real':'Pérdida neta',q(neta),pv(neta)]),
    el('h2',{textContent:'Material vendido y su costo'}),
    tablaControl(['Producto','Cantidad','Costo','Costo unitario'],mat),
    el('p',{className:'control-nota',textContent:'Cada venta se calcula con los costos vigentes en su fecha. La vigueta incluye armadura, concreto, islabones, mano de obra y desperdicio.'}),
    el('h2',{textContent:'Por venta'}),
    tablaControl(['Folio','Fecha','Cliente','Venta','Costo','Utilidad neta','Margen'],ventas,['Total','','',q(t.venta),q(costoVar),q(t.contribucion-fijos),pct(t.ingreso?(t.contribucion-fijos)/t.ingreso*100:NaN)],3)
  ]);
}

function reporteCostoVigueta(){
  const v=leerVig(),a=calcVigueta(v,'15'),b=calcVigueta(v,'10');
  const filas=a.filas.map((f,i)=>[f[0],q(f[1]+f[2]),q(b.filas[i][1]+b.filas[i][2])]).filter((f,i)=>a.filas[i][1]||b.filas[i][1]);
  const piezas=VIG_LARGOS.map(L=>[numero.format(L)+' m',q(a.total*L),q(b.total*L)]);
  const datos=[
    ['Armadura peralte 15',q(num(v.joistPieza15??v.joistPieza))+' por pieza de '+numero.format(num(v.joistLargo15??v.joistLargo))+' m'],
    ['Armadura peralte 10',q(num(v.joistPieza10??v.joistPieza))+' por pieza de '+numero.format(num(v.joistLargo10??v.joistLargo))+' m'],
    ['Concreto',numero.format(num(v.mezBolsas))+' bolsa(s) de cemento a '+q(num(v.cementoBolsa))+' + '+numero.format(num(v.arenaCarr))+' carretada(s) de arena a '+q(num(v.arenaCarrPrecio))+' · rinde '+numero.format(num(v.mezRinde))+' m'],
    ['Islabones',numero.format(Math.round(a.islPorMl*100)/100)+' por m lineal a '+q(a.costoIsl)+' c/u'],
    ['Desperdicio',[['joistDesp','armadura'],['concDesp','concreto'],['islDesp','islabones']].map(([k,n])=>n+' '+pct(num(v[k]))).join(' · ')]
  ];
  imprimirControl('Costo real de vigueta','Costo por metro lineal con desperdicio, por peralte',[
    tablaControl(['Componente','Peralte 15','Peralte 10'],filas,['Total por metro lineal',q(a.total),q(b.total)]),
    el('h2',{textContent:'Datos usados'}),
    tablaControl(['Concepto','Valor'],datos),
    el('h2',{textContent:'Costo por pieza'}),
    tablaControl(['Largo','Peralte 15','Peralte 10'],piezas)
  ]);
}

by('util-reporte').onclick=reporteCostoReal;
