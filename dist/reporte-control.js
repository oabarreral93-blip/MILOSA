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

// Dos pares dato-valor por renglón para que la hoja quepa en una sola media carta.
function pares(l){const r=[];for(let i=0;i<l.length;i+=2)r.push([...l[i],...(l[i+1]||['',''])]);return r}

// Reporte individual: costo real de una losa o venta de material, con el costo vigente en su fecha.
function reporteVenta(f){
  const r=f.r,c=costosEn(f.fecha),fecha=f.fecha.split('-').reverse().join('/');
  const pv=x=>f.venta?pct(x/f.venta*100):'—';
  const merma=1+num(c.merma)/100;
  const datos=f.suelta?[
    ['Cliente',r.cliente||''],['Fecha',fecha],['Tipo de pago',r.tipoPago||'Sin registrar'],...(r.notas?[['Notas',r.notas]]:[])
  ]:[
    ['Cliente',r.cliente||''],['Obra',r.direccion||''],['Cierre',fecha],['Entrega',(r.fechaEntrega||r.fecha||'').split('-').reverse().join('/')],
    ['Superficie',numero.format(f.metros)+' m² · peralte '+(r.peralte||'15')+' cm'],
    ['Precio por m²',r.precioMetro!==''&&r.precioMetro!=null?q(r.precioMetro):'—'],
    ['Tipo de pago',(r.tipoPago||'Sin registrar')+(r.modalidadTarjeta?' · '+r.modalidadTarjeta:'')]
  ];
  const mat=[];
  for(const [k,nombre,unidad] of PRODUCTOS){
    if(!f.material[k]||k==='vigueta')continue;
    const cant=k==='malla'?mostrarMallas(Math.round(f.material[k]*4)/4):numero.format(f.material[k]);
    mat.push([nombre,cant+' '+unidad,q(num(c.costo[k])*merma),q(f.costoProducto[k]||0)]);
  }
  if(f.material.vigueta){
    const ml=f.material.vigueta,pz=f.suelta?'':' · '+numero.format(piezasVigueta(r))+' pzas.';
    mat.push(filaFuerte(['Vigueta',numero.format(Math.round(ml*100)/100)+' m'+pz,q((f.armadura+f.concreto+f.islabones+f.manoObra)/ml),q(f.armadura+f.concreto+f.islabones+f.manoObra)]));
    for(const [n,v] of [['  Armadura',f.armadura],['  Concreto',f.concreto],['  Islabones y otros',f.islabones],['  Mano de obra',f.manoObra]])if(v)mat.push([n,'',q(v/ml),q(v)]);
  }
  const x=r.costos||{};
  const costoTotal=f.ingreso-f.contribucion;
  const resumen=[
    filaFuerte(['Venta',q(f.venta),'100 %']),
    ...(f.iva?[['IVA (se paga a SAT)',q(f.iva),pv(f.iva)]]:[]),
    ['Material y vigueta',q(f.costoMaterial+f.armadura+f.concreto+f.islabones+f.manoObra),pv(f.costoMaterial+f.armadura+f.concreto+f.islabones+f.manoObra)],
    ['Flete'+(f.fleteEstimado?' (estimado':' (real')+', '+f.viajes+' viaje'+(f.viajes===1?'':'s')+(num(x.km)?', '+numero.format(num(x.km))+' km':'')+')',q(f.flete),pv(f.flete)],
    ['Comisiones',q(f.comisiones),pv(f.comisiones)],
    ['Impuesto sobre la venta',q(f.impuestoVenta),pv(f.impuestoVenta)],
    ['Otros gastos y reposiciones'+(x.detalle?' · '+x.detalle:''),q(f.otros),pv(f.otros)],
    filaFuerte(['Costo real',q(costoTotal),pv(costoTotal)]),
    filaFuerte(['Utilidad antes de gastos fijos',q(f.contribucion),pv(f.contribucion)]),
    ['Gastos fijos asignados',q(f.fijos||0),pv(f.fijos||0)]
  ];
  const neta=f.neta??f.contribucion;
  const bloques=[
    tablaControl(['Dato','Valor','Dato','Valor'],pares(datos),null,4),
    el('h2',{textContent:'Material y fabricación'}),
    tablaControl(['Concepto','Cantidad','Costo unitario','Costo'],mat),
    el('h2',{textContent:'Costo real y utilidad'}),
    tablaControl(['Concepto','Monto','% venta'],resumen,[neta>=0?'Utilidad neta':'Pérdida neta',q(neta),pv(neta)])
  ];
  const indic=[];
  if(f.metros)indic.push(['Costo real por m²',q(costoTotal/f.metros)],['Utilidad neta por m²',q(neta/f.metros)]);
  indic.push(['Margen neto',pct(f.ingreso?neta/f.ingreso*100:NaN)]);
  if(!f.suelta&&r.controlCobro&&balanceCobro(r)!==null){const s=balanceCobro(r)/100;indic.push(['Saldo por cobrar',r.cobroCerrado?'Cobrado':q(Math.max(0,s))])}
  bloques.push(el('h2',{textContent:'Indicadores'}),tablaControl(['Indicador','Valor','Indicador','Valor'],pares(indic),null,4));
  bloques.push(el('p',{className:'control-nota',textContent:'Costos vigentes al '+fecha+'.'+(f.fleteEstimado?' Flete estimado con las tarifas; captura el real en «Costos reales».':'')+' Gastos fijos repartidos por m² entre las ventas del período mostrado.'}));
  imprimirControl('Costo real · '+r.folio,(f.suelta?'Venta de material suelto':'Losa')+' · '+(r.cliente||''),bloques);
}
