// Análisis · Utilidad real: material vendido, costos, flete, comisiones, impuestos y gastos fijos.
const PRODUCTOS=[
  ['bov15','Bovedilla peralte 15','unid.'],
  ['bov10','Bovedilla peralte 10','unid.'],
  ['malla','Electromalla','unid.'],
  ['vigueta','Vigueta','m lineal'],
  ['varRig','Varilla rigidizante','pza.'],
  ['varIsl','Varilla Islabon','pza.'],
  ['varBas','Varilla Bastón','pza.']
];
const REGIMENES={
  ninguno:'No calcular impuestos',
  pequeno:'Pequeño contribuyente (5 % sobre la venta)',
  simplificado:'Régimen general · ISR opcional simplificado (IVA 12 % + 5 %)',
  utilidades:'Régimen general · ISR sobre utilidades (IVA 12 % + 25 %)'
};
const BASE_COSTOS={costo:{},precio:{},merma:3,manoObraMl:0,fleteViaje:0,descargaViaje:0,fleteKm:0,capacidadViaje:0,comisionVendedor:0,comisionTarjeta:0,comisionCuotas:0,regimen:'ninguno',margenMeta:20,diasTrabajo:24,fijos:[]};
const FOLIO_COSTOS='CONFIG-COSTOS';
const mlPorM2Defecto=1.43; // viguetas a 70 cm entre ejes
const q=n=>moneda.format(Math.round((Number(n)||0)*100)/100);
const pct=n=>Number.isFinite(n)?numero.format(Math.round(n*10)/10)+' %':'—';
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
let busquedaUtil='',periodoUtil='mes',refrescoUtil=null;

function completar(x){
  const c={...BASE_COSTOS,...(x||{})};
  c.costo={...c.costo};c.precio={...c.precio};c.fijos=[...(c.fijos||[])];
  delete c.historial;
  return c;
}
// Costos vigentes hoy (los que se editan y usa el simulador).
function costos(){return completar(configCostos?.costos)}
// Historial de costos: cada versión rige desde su fecha. Las ventas usan la versión de su fecha,
// así un cambio de costo solo afecta a las ventas nuevas.
function historialCostos(){
  const h=configCostos?.costos?.historial;
  return Array.isArray(h)&&h.length?h:[{desde:'0000-01-01',costos:configCostos?.costos||{}}];
}
// Fecha cuyos costos usa una venta: la suya, o la del día en que se ajustó a costos nuevos.
const fechaCostos=r=>r.ajusteCostos||fechaVenta(r);
function costosEn(fecha){
  const h=historialCostos();
  let v=h[0];
  for(const x of h)if(x.desde<=(fecha||'9999'))v=x;
  return completar(v.costos);
}
// Gastos fijos del rango, cada tramo con los gastos fijos vigentes en esas fechas.
function fijosEnRango(desde,hasta){
  if(!desde||!hasta||hasta<desde)return 0;
  const h=historialCostos(),dia=864e5;
  let total=0;
  h.forEach((x,i)=>{
    const ini=i===0?desde:(x.desde>desde?x.desde:desde);
    const fin=h[i+1]?new Date(Date.parse(h[i+1].desde)-dia).toISOString().slice(0,10):hasta;
    const f=fin<hasta?fin:hasta;
    if(f>=ini)total+=fijoDiario(completar(x.costos))*diasTrabajados(ini,f,completar(x.costos));
  });
  return total;
}
// Costo de fabricar un metro lineal de vigueta: armadura (joist) + concreto. La mano de obra va aparte.
function partesVigueta(c,peralte){
  if(c.vig&&window.calcVigueta){const r=calcVigueta(c.vig,peralte);return {joist:r.joist,concreto:r.concreto,islabones:r.islabones+r.otros,manoObra:r.manoObra,conDesperdicio:true}}
  const joist=num(c.joistLargo)>0?num(c.joistPieza)/num(c.joistLargo):0;
  const concreto=num(c.concretoM3)*num(c.concretoMl);
  if(!joist&&!concreto)return {joist:num(c.costo.vigueta),concreto:0,islabones:0,manoObra:num(c.manoObraMl)}; // costo único de la versión anterior
  return {joist,concreto,islabones:0,manoObra:num(c.manoObraMl)};
}
const costoUnitario=(c,k,peralte)=>k==='vigueta'?(p=>p.joist+p.concreto+p.islabones)(partesVigueta(c,peralte)):num(c.costo[k]);
const fijosMensuales=c=>c.fijos.reduce((s,f)=>s+num(f.monto),0);
// Los gastos fijos se cargan por día trabajado: mensual ÷ días de trabajo al mes (24 por defecto).
const diasMes=c=>num(c.diasTrabajo)>0?num(c.diasTrabajo):24;
const fijoDiario=c=>fijosMensuales(c)/diasMes(c);
// Días trabajados del rango: lunes a sábado, sin pasar de los días de trabajo de cada mes.
function diasTrabajados(desde,hasta,c){
  if(!desde||!hasta||hasta<desde)return 0;
  const tope=diasMes(c),porMes={};
  for(let d=new Date(desde+'T00:00:00Z'),fin=Date.parse(hasta+'T00:00:00Z');d<=fin;d.setUTCDate(d.getUTCDate()+1)){
    if(d.getUTCDay()===0)continue;
    const m=d.toISOString().slice(0,7);porMes[m]=(porMes[m]||0)+1;
  }
  return Object.values(porMes).reduce((s,n)=>s+Math.min(n,tope),0);
}
const esGeneral=c=>c.regimen==='simplificado'||c.regimen==='utilidades';

function mlVigueta(r){return (r.viguetas||[]).reduce((s,v)=>s+num(v.longitud)*num(v.cantidad),0)}
function piezasVigueta(r){return (r.viguetas||[]).reduce((s,v)=>s+num(v.cantidad),0)}
function fechaVenta(r){return r.fechaCierre||r.fecha||r.fechaEntrega||''}

// Cantidades de material de cualquier venta, en las claves de PRODUCTOS.
function materialDe(r){
  const m=Object.fromEntries(PRODUCTOS.map(([k])=>[k,0]));
  if(r.etapa==='venta-material'){
    for(const l of r.lineas||[])if(l.producto in m)m[l.producto]+=num(l.cantidad);
    return m;
  }
  m[String(r.peralte)==='10'?'bov10':'bov15']=num(r.bovedillas);
  m.malla=num(r.mallas);m.vigueta=mlVigueta(r);
  m.varRig=num(r.rigidizante);m.varIsl=num(r.islabon);m.varBas=num(r.baston);
  return m;
}

function porcentajeComision(r,c){
  let p=num(c.comisionVendedor);
  if(r.tipoPago==='Tarjeta')p+=r.modalidadTarjeta==='VisaCuotas'?num(c.comisionCuotas):num(c.comisionTarjeta);
  return p/100;
}

function analizarVenta(r,c){
  const suelta=r.etapa==='venta-material';
  const material=materialDe(r);
  const venta=suelta?(r.lineas||[]).reduce((s,l)=>s+num(l.cantidad)*num(l.precio),0)+num(r.fleteCobrado)
    :(r.totalAcordado!==''&&r.totalAcordado!=null?num(r.totalAcordado):num(r.metros)*num(r.precioMetro));
  const ingreso=esGeneral(c)?venta/1.12:venta;
  const merma=1+num(c.merma)/100;
  const costoProducto=Object.fromEntries(PRODUCTOS.filter(([k])=>k!=='vigueta').map(([k])=>[k,material[k]*num(c.costo[k])*merma]));
  const costoMaterial=Object.values(costoProducto).reduce((s,v)=>s+v,0);
  const pv=partesVigueta(c,suelta?'15':r.peralte);
  const mv=pv.conDesperdicio?1:merma; // la calculadora de vigueta ya incluye su desperdicio
  const armadura=material.vigueta*pv.joist*mv,concreto=material.vigueta*pv.concreto*mv,islabones=material.vigueta*pv.islabones*mv;
  const manoObra=material.vigueta*pv.manoObra;
  const x=r.costos||{};
  let flete,viajes,fleteEstimado=false;
  if(suelta){flete=num(r.fleteCosto);viajes=num(r.viajes)||(flete?1:0)}
  else if(x.fleteReal!==''&&x.fleteReal!=null){flete=num(x.fleteReal);viajes=num(x.viajes)||1}
  else{
    fleteEstimado=true;
    viajes=num(x.viajes)||(num(c.capacidadViaje)>0?Math.ceil(num(r.metros)/num(c.capacidadViaje)):1);
    flete=viajes*(num(c.fleteViaje)+num(c.descargaViaje)+2*num(x.km)*num(c.fleteKm));
  }
  const comisiones=venta*porcentajeComision(r,c);
  const impuestoVenta=c.regimen==='pequeno'?venta*.05:c.regimen==='simplificado'?ingreso*.05:0;
  const otros=num(x.otrosGastos)+num(x.reposicion)+(suelta?num(r.otrosGastos):0);
  const contribucion=ingreso-costoMaterial-armadura-concreto-islabones-manoObra-flete-comisiones-impuestoVenta-otros;
  return {r,suelta,fecha:fechaVenta(r),venta,ingreso,iva:venta-ingreso,material,costoProducto,costoMaterial,armadura,concreto,islabones,manoObra,flete,fleteEstimado,viajes,
    comisiones,impuestoVenta,otros,contribucion,metros:suelta?0:num(r.metros),
    margen:ingreso?contribucion/ingreso*100:NaN};
}

function rangoPeriodo(){
  const hoy=hoyCal(),[a,m]=hoy.split('-').map(Number);
  const iso=(y,mm,d)=>new Date(Date.UTC(y,mm-1,d)).toISOString().slice(0,10);
  if(periodoUtil==='mes')return [iso(a,m,1),hoy];
  if(periodoUtil==='pasado')return [iso(a,m-1,1),iso(a,m,0)];
  if(periodoUtil==='trimestre')return [iso(a,m-2,1),hoy];
  if(periodoUtil==='anio')return [iso(a,1,1),hoy];
  if(periodoUtil==='rango')return [by('util-desde').value,by('util-hasta').value];
  return ['',''];
}
function mesesEntre(desde,hasta){
  if(!desde||!hasta||hasta<desde)return 0;
  return (Date.parse(hasta)-Date.parse(desde)+864e5)/864e5/30.4375;
}

function ventasDelPeriodo(desde,hasta){
  return [...records,...ventasMaterial.filter(v=>!v.anulada)]
    .filter(r=>{const f=fechaVenta(r);return (!desde||f>=desde)&&(!hasta||(f&&f<=hasta))});
}

function resumenUtilidad(rango){
  const c=costos();
  let [desde,hasta]=rango||rangoPeriodo();
  const filas=ventasDelPeriodo(desde,hasta).map(r=>analizarVenta(r,costosEn(fechaCostos(r)))).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  if(!desde&&filas.length)desde=filas.reduce((m,f)=>f.fecha&&f.fecha<m?f.fecha:m,filas[0].fecha||hoyCal());
  const meses=mesesEntre(desde,hasta||hoyCal()),dias=diasTrabajados(desde,hasta||hoyCal(),c);
  const t={venta:0,ingreso:0,iva:0,costoMaterial:0,armadura:0,concreto:0,islabones:0,manoObra:0,flete:0,comisiones:0,impuestoVenta:0,otros:0,contribucion:0,metros:0,viajes:0,estimados:0};
  const material=Object.fromEntries(PRODUCTOS.map(([k])=>[k,0]));
  const materialSuelto=Object.fromEntries(PRODUCTOS.map(([k])=>[k,0]));
  let piezas=0;
  for(const f of filas){
    for(const k in t)if(k in f)t[k]+=f[k];
    if(f.fleteEstimado)t.estimados++;
    for(const k in material){material[k]+=f.material[k];if(f.suelta)materialSuelto[k]+=f.material[k]}
    if(!f.suelta)piezas+=piezasVigueta(f.r);
  }
  // Cada losa carga un día de gastos fijos (mensual ÷ días trabajados), con los costos de su fecha; no se acumulan por los días del período.
  for(const f of filas)f.fijos=f.suelta?0:fijoDiario(completar(costosEn(fechaCostos(f.r))));
  const fijos=filas.reduce((s,f)=>s+f.fijos,0);
  const antesISR=t.contribucion-fijos;
  const isr=c.regimen==='utilidades'?Math.max(0,antesISR)*.25:0;
  const neta=antesISR-isr;
  for(const f of filas)f.neta=f.contribucion-f.fijos;
  return {c,desde,hasta,meses,dias,filas,t,material,materialSuelto,piezas,fijos,isr,neta,antesISR};
}

// ---------- Dibujo ----------
// Tablero «¿A dónde se va cada quetzal?»: barra de 100 % por grupo de costo y detalle por concepto.
const GRUPOS_Q=[
  ['material','Material','Bovedillas, electromallas y varillas',n=>n.startsWith('Bovedillas')],
  ['vigueta','Fabricación de vigueta','Armadura, concreto, islabones y mano de obra',n=>n.startsWith('Vigueta')],
  ['flete','Flete','Viajes a la obra',n=>n.startsWith('Flete')],
  ['fiscal','Impuestos y comisiones','IVA, ISR y comisiones',n=>/^(IVA|Impuestos|Comisiones)/.test(n)],
  ['fijos','Gastos fijos y otros','Un día de fijos por losa y gastos de la venta',n=>/^(Gastos fijos|Otros)/.test(n)]
];
function dashQuetzal(partes,t,neta){
  const venta=t.venta,porc=m=>venta?m/venta*100:0;
  const grupos=GRUPOS_Q.map(([k,nombre,desc,es])=>{const items=partes.filter(([n,m])=>es(n)&&m>0.005).sort((a,b)=>b[1]-a[1]);return {k,nombre,desc,items,monto:items.reduce((s,[,m])=>s+m,0)}});
  const costos=grupos.reduce((s,g)=>s+g.monto,0);
  const gana=neta>=0;
  const segs=[...grupos.filter(g=>g.monto>0),...(gana&&neta>0?[{k:'utilidad',nombre:'Utilidad neta',monto:neta,items:[]}]:[])];
  const escala=Math.max(venta,costos)||1;
  const tip=el('div',{className:'q-tip',role:'tooltip',hidden:true});
  const mostrar=(e,g)=>{tip.replaceChildren(el('strong',{textContent:g.nombre}),el('span',{textContent:q(g.monto)+' · '+pct(porc(g.monto))+' de la venta'}),el('span',{textContent:'De cada Q100: '+q(porc(g.monto))}));tip.hidden=false;
    const caja=barra.getBoundingClientRect(),x=(e.clientX??(e.target.getBoundingClientRect().left+e.target.offsetWidth/2))-caja.left;
    tip.style.left=Math.max(70,Math.min(caja.width-70,x))+'px'};
  const barra=el('div',{className:'q-barra'});
  for(const g of segs){
    const ancho=g.monto/escala*100;
    const seg=el('div',{className:'q-seg q-'+g.k,tabIndex:0,'aria-label':g.nombre+': '+q(g.monto)+', '+pct(porc(g.monto))+' de la venta'});
    seg.style.flexBasis=ancho+'%';
    if(ancho>=7)seg.append(el('span',{textContent:Math.round(porc(g.monto))+' %'}));
    seg.onmousemove=e=>mostrar(e,g);seg.onfocus=e=>mostrar(e,g);seg.onmouseleave=seg.onblur=()=>tip.hidden=true;
    barra.append(seg);
  }
  const pista=el('div',{className:'q-pista'},barra,tip);
  if(!gana&&venta){const m=el('div',{className:'q-venta'},el('span',{textContent:'Lo vendido: '+q(venta)}));m.style.left=venta/escala*100+'%';pista.append(m);pista.classList.add('q-con-venta')}
  const hero=el('div',{className:'q-hero'},
    el('div',{},el('small',{textContent:'De cada Q100 vendidos'}),el('strong',{className:gana?'q-pos':'q-neg',textContent:(gana?'te quedan ':'pierdes ')+q(Math.abs(porc(neta)))})),
    el('dl',{className:'q-cifras'},
      el('div',{},el('dt',{textContent:'Vendido'}),el('dd',{textContent:q(venta)})),
      el('div',{},el('dt',{textContent:'Costos y gastos'}),el('dd',{textContent:q(costos)})),
      el('div',{},el('dt',{textContent:gana?'Utilidad neta':'Pérdida neta'}),el('dd',{className:gana?'q-pos':'q-neg',textContent:q(neta)}))));
  const tarjetas=el('div',{className:'q-grupos'});
  for(const g of [...grupos.filter(g=>g.monto>0)].sort((a,b)=>b.monto-a.monto)){
    const max=g.items[0]?.[1]||1;
    tarjetas.append(el('article',{className:'q-grupo'},
      el('div',{className:'q-cab'},el('i',{className:'q-punto q-'+g.k,'aria-hidden':'true'}),el('div',{},el('h3',{textContent:g.nombre}),el('small',{textContent:g.desc}))),
      el('p',{className:'q-monto'},el('strong',{textContent:q(g.monto)}),el('span',{textContent:pct(porc(g.monto))+' de la venta'})),
      el('ul',{},...g.items.map(([n,m])=>{const b=el('i',{className:'q-'+g.k});b.style.width=Math.max(2,m/max*100)+'%';
        return el('li',{title:n+': '+q(m)},el('span',{textContent:(x=>x[0].toUpperCase()+x.slice(1))(n.replace(/^Vigueta · /,''))}),el('b',{textContent:q(m)}),el('div',{className:'q-mini'},b))}))));
  }
  const ley=el('ul',{className:'q-leyenda'},...segs.map(g=>el('li',{},el('i',{className:'q-punto q-'+g.k,'aria-hidden':'true'}),g.nombre+' ',el('b',{textContent:pct(porc(g.monto))}))));
  return el('section',{className:'q-dash'},
    el('h2',{textContent:'¿A dónde se va cada quetzal vendido?'}),hero,pista,ley,
    !gana&&venta?el('p',{className:'q-alerta',textContent:'Los costos y gastos pasan lo vendido por '+q(costos-venta)+'. La línea marca hasta dónde alcanzó la venta.'}):null,
    tarjetas);
}

function el(tag,props={},...hijos){const e=Object.assign(document.createElement(tag),props);e.append(...hijos.filter(h=>h!=null&&h!==false));return e}
function tile(etiqueta,valor,detalle,clase=''){return el('div',{className:'util-tile '+clase},el('span',{textContent:etiqueta}),el('strong',{textContent:valor}),detalle?el('small',{textContent:detalle}):null)}

function dibujarUtilidad(){
  const raiz=by('util-cuerpo');if(!raiz)return;
  const {c,desde,hasta,meses,dias,filas,t,material,materialSuelto,piezas,fijos,isr,neta,antesISR}=resumenUtilidad();
  const sinCostos=!configCostos||PRODUCTOS.every(([k])=>!costoUnitario(c,k));
  by('util-aviso').hidden=!sinCostos;
  by('util-periodo-texto').textContent=(desde?desde.split('-').reverse().join('/'):'inicio')+' a '+((hasta||hoyCal()).split('-').reverse().join('/'))+' · gastos fijos: '+q(fijoDiario(c))+' por día, un día por cada losa';
  raiz.replaceChildren();
  if(!filas.length){raiz.append(el('section',{},el('p',{textContent:'No hay ventas en este período. Cambia el período o registra una venta de material suelto.'})));return}

  // KPIs
  const margen=t.ingreso?neta/t.ingreso*100:NaN;
  const contribM2=t.metros?filas.filter(f=>!f.suelta).reduce((s,f)=>s+f.contribucion,0)/t.metros:0;
  const equilibrio=contribM2>0?fijosMensuales(c)/contribM2:null;
  const porCobrar=filas.filter(f=>!f.suelta&&f.r.controlCobro&&!f.r.cobroCerrado).reduce((s,f)=>s+Math.max(0,balanceCobro(f.r)||0)/100,0);
  raiz.append(el('div',{className:'util-kpis'},
    tile('Vendido',q(t.venta),filas.length+' ventas · '+numero.format(t.metros)+' m²'),
    tile(neta>=0?'Utilidad neta real':'Pérdida neta',q(neta),'Después de costos, flete, comisiones, impuestos y gastos fijos',neta>=0?'util-bien':'util-mal'),
    tile('Margen neto',pct(margen),'Sobre la venta'+(esGeneral(c)?' sin IVA':'')+' · meta '+pct(num(c.margenMeta)),margen>=num(c.margenMeta)?'util-bien':margen>=0?'util-ojo':'util-mal'),
    tile('Utilidad por m²',t.metros?q(neta/t.metros):'—','Precio promedio '+(t.metros?q(filas.filter(f=>!f.suelta).reduce((s,f)=>s+f.venta,0)/t.metros):'—')+' por m²'),
    tile('Utilidad antes de gastos fijos',q(t.contribucion),'Lo que deja cada venta por sí sola'),
    tile('Punto de equilibrio',equilibrio?numero.format(Math.ceil(equilibrio))+' m²/mes':'—',fijosMensuales(c)?'Para cubrir '+q(fijosMensuales(c))+' de gastos fijos al mes':'Captura tus gastos fijos mensuales'),
    tile('Por cobrar',q(porCobrar),'Parte de la utilidad que aún no entra a caja',porCobrar>0?'util-ojo':'')
  ));

  // A dónde va cada quetzal
  const partes=[
    ['Bovedillas, electromallas y varillas',t.costoMaterial],
    ['Vigueta · armadura (joist)',t.armadura],
    ['Vigueta · concreto',t.concreto],
    ['Vigueta · islabones y otros',t.islabones],
    ['Vigueta · mano de obra',t.manoObra],
    ['Flete'+(t.estimados?' ('+t.estimados+' estimados)':''),t.flete],
    ['Comisiones (vendedor y tarjeta)',t.comisiones],
    ['Impuestos (ISR / pequeño contribuyente)',t.impuestoVenta+isr],
    ['Otros gastos y reposiciones',t.otros],
    ['Gastos fijos (un día por losa)',fijos]
  ];
  partes.unshift(['IVA que se paga a SAT',t.iva]);
  raiz.append(dashQuetzal(partes,t,neta));

  // Material vendido
  const mat=el('section',{},el('h2',{textContent:'Material vendido'}));
  const tiles=el('div',{className:'util-kpis util-material'});
  for(const [k,nombre,unidad] of PRODUCTOS){
    if(!material[k]&&!costoUnitario(c,k))continue;
    const cantidad=k==='malla'?mostrarMallas(Math.round(material[k]*4)/4):numero.format(Math.round(material[k]*100)/100);
    const detalle=[k==='vigueta'?numero.format(piezas)+' piezas':null,materialSuelto[k]?numero.format(materialSuelto[k])+' en venta suelta':null,k==='vigueta'?(t.armadura+t.concreto+t.islabones?'Costo '+q(t.armadura+t.concreto+t.islabones):null):costoUnitario(c,k)?'Costo '+q(material[k]*costoUnitario(c,k)):null].filter(Boolean).join(' · ');
    tiles.append(tile(nombre,cantidad+' '+unidad,detalle));
  }
  tiles.append(tile('Losa vendida',numero.format(t.metros)+' m²',numero.format(t.viajes)+' viajes de flete'));
  mat.append(tiles);raiz.append(mat);

  // Utilidad por mes
  const meses_=new Map();
  for(const f of filas){const k=f.fecha.slice(0,7)||'Sin fecha';const g=meses_.get(k)||{venta:0,contribucion:0,metros:0};g.venta+=f.venta;g.contribucion+=f.contribucion;g.metros+=f.metros;meses_.set(k,g)}
  const orden=[...meses_].sort((a,b)=>a[0].localeCompare(b[0]));
  if(orden.length>1){
    const tope=Math.max(...orden.map(([,g])=>Math.abs(g.contribucion)),1);
    const graf=el('div',{className:'util-meses',role:'img','aria-label':'Utilidad antes de gastos fijos por mes'});
    for(const [mes,g] of orden){
      const alto=Math.abs(g.contribucion)/tope*100;
      const col=el('div',{className:'util-mes',title:mes+' · venta '+q(g.venta)+' · utilidad antes de fijos '+q(g.contribucion)+' · '+numero.format(g.metros)+' m²'},
        el('small',{textContent:q(g.contribucion).replace(/\.\d\d$/,'')}),el('div',{className:'util-col'+(g.contribucion<0?' util-col-neg':'')}),el('span',{textContent:mes}));
      col.querySelector('.util-col').style.height=Math.max(2,alto)+'%';
      graf.append(col);
    }
    raiz.append(el('section',{},el('h2',{textContent:'Utilidad por mes (antes de gastos fijos)'}),el('p',{className:'hint',textContent:'Gastos fijos al mes: '+q(fijosMensuales(c))+'. Cada barra que no los supere es un mes que no cubrió la operación.'}),graf));
  }

  // Alertas
  const alertas=[];
  const perdidas=filas.filter(f=>f.contribucion<0);
  if(perdidas.length)alertas.push(perdidas.length+' venta(s) dejaron pérdida antes de gastos fijos: '+perdidas.map(f=>f.r.folio).join(', ')+'.');
  const bajas=filas.filter(f=>f.contribucion>=0&&f.margen<num(c.margenMeta));
  if(bajas.length)alertas.push(bajas.length+' venta(s) quedaron por debajo de tu meta de margen de '+pct(num(c.margenMeta))+'.');
  if(t.estimados)alertas.push(t.estimados+' venta(s) usan flete estimado. Captura el costo real del viaje con «Costos reales» para afinar la utilidad.');
  if(!fijosMensuales(c))alertas.push('No has capturado gastos fijos (renta, planilla fija, luz, agua, contador). Sin ellos la utilidad se ve más alta de lo real.');
  if(c.regimen==='ninguno')alertas.push('No se están calculando impuestos. Elige tu régimen en «Costos y gastos».');
  if(alertas.length)raiz.append(el('section',{className:'util-alertas'},el('h2',{textContent:'Puntos de atención'}),el('ul',{},...alertas.map(a=>el('li',{textContent:a})))));

  // Detalle por venta, con buscador por cliente o teléfono.
  const buscador=el('input',{type:'search',id:'util-buscar',placeholder:'Escribe o elige un cliente de la lista',value:busquedaUtil,autocomplete:'off'});
  // Lista de clientes con ventas (de cualquier fecha) para elegir sin escribir el nombre completo.
  const vistos=new Map();
  for(const f of resumenUtilidad(['','']).filas){const n=(f.r.cliente||'').trim();if(n&&!vistos.has(n.toLowerCase()))vistos.set(n.toLowerCase(),[n,f.r.telefono||''])}
  const lista=el('datalist',{id:'util-clientes'},...[...vistos.values()].sort((a,b)=>a[0].localeCompare(b[0],'es')).map(([n,t])=>{const o=new Option(t?'Tel. '+t:'',n);o.textContent=t?'Tel. '+t:'';return o}));
  buscador.setAttribute('list','util-clientes');
  const caja=el('div',{id:'util-ventas'});
  buscador.oninput=()=>{busquedaUtil=buscador.value;pintarVentas(caja,filas,c,isr)};
  const etiqueta=el('label',{className:'util-filtro-cliente'},'Buscar');etiqueta.append(buscador,lista);
  raiz.append(el('section',{},el('h2',{textContent:'Utilidad por venta'}),etiqueta,
    el('p',{className:'hint',textContent:'Al buscar se muestran todas las ventas de ese cliente, de cualquier fecha. Pulsa «Reporte» en una venta para imprimir su costo real en media carta.'}),caja));
  pintarVentas(caja,filas,c,isr);
  ultimoResumen={filas,t,neta};
}
let ultimoResumen=null;
const sinAcentos=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function coincide(r,texto){
  const t=sinAcentos(texto).trim(),dig=texto.replace(/\D/g,'');
  if(!t)return true;
  if(sinAcentos(r.cliente).includes(t))return true;
  return dig.length>=3&&String(r.telefono||'').replace(/\D/g,'').includes(dig);
}
function pintarVentas(caja,filasPeriodo,c,isr){
  const buscando=busquedaUtil.trim();
  const vista=buscando?resumenUtilidad(['','']).filas.filter(f=>coincide(f.r,buscando)):filasPeriodo;
  const sum=k=>vista.reduce((s,f)=>s+(f[k]||0),0);
  const hoy=hoyCal(),fmt=d=>d.split('-').reverse().join('/');
  const tabla=el('table',{});
  const cab=tabla.createTHead().insertRow();
  for(const h of ['Folio','Fecha','Cliente','m²','Venta','Material y vigueta','Flete','Comisiones e imp.','Otros','Utilidad antes de fijos','Margen','Utilidad neta','']){cab.append(el('th',{textContent:h}))}
  const cuerpo=tabla.createTBody();
  for(const f of vista){
    const tr=cuerpo.insertRow();
    const semaforo=f.contribucion<0?'util-mal':f.margen<num(c.margenMeta)?'util-ojo':'util-bien';
    const vals=[f.r.folio+(f.r.ajusteCostos?' · costos al '+fmt(f.r.ajusteCostos):''),fmt(f.fecha),(f.suelta?'Material suelto · ':'')+(f.r.cliente||'')+(f.r.telefono?' · '+f.r.telefono:''),f.suelta?'—':numero.format(f.metros),q(f.venta),q(f.costoMaterial+f.armadura+f.concreto+f.islabones+f.manoObra),q(f.flete)+(f.fleteEstimado?' est.':''),q(f.comisiones+f.impuestoVenta),q(f.otros),q(f.contribucion),pct(f.margen),q(f.neta)];
    vals.forEach((v,i)=>{const td=tr.insertCell();td.textContent=v;if(i===10)td.className=semaforo});
    const b=el('button',{type:'button',textContent:f.suelta?'Editar':'Costos reales'});
    b.onclick=()=>f.suelta?abrirVentaSuelta(f.r):abrirCostosVenta(f.r);
    const rep=el('button',{type:'button',textContent:'Reporte',title:'Reporte de costo real de esta venta (media carta)'});
    rep.onclick=()=>reporteVenta(f);
    const aj=el('button',{type:'button',textContent:f.r.ajusteCostos?'Costo original':'Costos nuevos',title:f.r.ajusteCostos?'Volver a los costos de la fecha de la venta':'Recalcular esta venta con los costos de hoy'});
    aj.onclick=()=>ajustarCostos([f.r],!f.r.ajusteCostos);
    tr.insertCell().append(b,' ',rep,' ',aj);
  }
  const foot=tabla.createTFoot().insertRow();
  [buscando?'Total encontrado':'Total','','',numero.format(sum('metros')),q(sum('venta')),q(sum('costoMaterial')+sum('armadura')+sum('concreto')+sum('islabones')+sum('manoObra')),q(sum('flete')),q(sum('comisiones')+sum('impuestoVenta')),q(sum('otros')),q(sum('contribucion')),pct(sum('ingreso')?sum('contribucion')/sum('ingreso')*100:NaN),q(sum('neta')),''].forEach(v=>foot.insertCell().textContent=v);
  const pendientes=vista.filter(f=>f.r.ajusteCostos!==hoy).map(f=>f.r);
  const todas=el('button',{type:'button',textContent:'Ajustar '+(buscando?'estas':'las')+' '+pendientes.length+' ventas a los costos nuevos',disabled:!pendientes.length});
  todas.onclick=()=>{if(confirm('¿Recalcular '+pendientes.length+' venta(s) con los costos vigentes hoy? Su utilidad cambiará. Puedes regresar cada una con «Costo original».'))ajustarCostos(pendientes,true)};
  caja.replaceChildren(...[
    vista.length?el('div',{className:'tabla-reporte'},tabla):el('p',{textContent:buscando?'Ningún cliente coincide con «'+buscando+'».':'No hay ventas en este período.'}),
    pendientes.length?el('div',{className:'acciones'},todas):null,
    el('p',{className:'hint',textContent:'«est.» indica flete estimado con tus tarifas. «Costos nuevos» recalcula la venta con los costos de hoy; «Costo original» la regresa a los de su fecha. La utilidad neta le resta a cada losa un día de gastos fijos ('+q(fijoDiario(c))+')'+(isr?' y no incluye el ISR sobre utilidades ('+q(isr)+')':'')+'.'}),
    el('p',{id:'util-ajuste',role:'status',className:'notice'})].filter(Boolean));
}
async function ajustarCostos(ventas,aplicar){
  const hoy=hoyCal(),estado=by('util-ajuste');
  let hechas=0;
  document.querySelector('main').inert=true;
  try{
    for(const r of ventas){
      const nuevo={...r};
      if(aplicar)nuevo.ajusteCostos=hoy;else delete nuevo.ajusteCostos;
      Object.assign(r,await guardarRemoto(nuevo,r));
      if(!aplicar)delete r.ajusteCostos;
      hechas++;if(estado)estado.textContent='Guardando '+hechas+' de '+ventas.length+'…';
    }
    by('notice').textContent=aplicar?hechas+' venta(s) ajustadas a los costos nuevos.':'La venta regresó a su costo original.';
  }catch(error){by('notice').textContent='Se guardaron '+hechas+' de '+ventas.length+'. '+error.message}
  finally{document.querySelector('main').inert=false;dibujarUtilidad()}
}

// ---------- Simulador ----------
function simularPrecio(){
  const c=costos(),m2=num(by('sim-m2').value),km=num(by('sim-km').value),meta=num(by('sim-margen').value)/100;
  const salida=by('sim-resultado');
  if(m2<=0){salida.textContent='Escribe los m² de la losa para calcular.';return}
  const hist=records.filter(r=>num(r.metros)>0);
  const m2Hist=hist.reduce((s,r)=>s+num(r.metros),0);
  const mlM2=m2Hist?hist.reduce((s,r)=>s+mlVigueta(r),0)/m2Hist:mlPorM2Defecto;
  const varM2=m2Hist?hist.reduce((s,r)=>s+num(r.rigidizante)*num(c.costo.varRig)+num(r.islabon)*num(c.costo.varIsl)+num(r.baston)*num(c.costo.varBas),0)/m2Hist:0;
  const mat=calcularMateriales(m2)||{bovedillas:0,mallas:0};
  const bov=by('sim-peralte').value==='10'?'bov10':'bov15';
  const costoMat=(mat.bovedillas*num(c.costo[bov])+mat.mallas*num(c.costo.malla)+mlM2*m2*costoUnitario(c,'vigueta',by('sim-peralte').value)+varM2*m2)*(1+num(c.merma)/100);
  const mo=mlM2*m2*partesVigueta(c,by('sim-peralte').value).manoObra;
  const viajes=num(c.capacidadViaje)>0?Math.ceil(m2/num(c.capacidadViaje)):1;
  const flete=viajes*(num(c.fleteViaje)+num(c.descargaViaje)+2*km*num(c.fleteKm));
  const fijosLosa=fijoDiario(c);
  const C=costoMat+mo+flete+fijosLosa;
  const f=esGeneral(c)?1.12:1;
  const tarjeta=by('sim-tarjeta').checked?num(c.comisionTarjeta)/100:0;
  const com=num(c.comisionVendedor)/100+tarjeta;
  const tau=c.regimen==='pequeno'?.05:c.regimen==='simplificado'?.05/1.12:0;
  const factorMeta=c.regimen==='utilidades'?meta/.75:meta;
  const precio=margen=>{const d=1/f-com-tau-margen/f;return d>0?C/d:NaN};
  const minimo=precio(0),sugerido=precio(factorMeta);
  salida.replaceChildren(
    el('div',{className:'util-kpis'},
      tile('Costo total estimado',q(C),'Material y vigueta '+q(costoMat)+' · mano de obra '+q(mo)+' · flete '+q(flete)+' ('+viajes+' viaje'+(viajes>1?'s':'')+') · fijos del día '+q(fijosLosa)),
      tile('Precio mínimo (sin ganar)',Number.isFinite(minimo)?q(minimo/m2)+' /m²':'—','Total '+q(minimo),'util-ojo'),
      tile('Precio sugerido',Number.isFinite(sugerido)?q(sugerido/m2)+' /m²':'—','Total '+q(sugerido)+' para ganar '+pct(meta*100),'util-bien')),
    el('p',{className:'hint',textContent:'Usa '+numero.format(Math.round(mlM2*100)/100)+' m lineales de vigueta por m²'+(m2Hist?' (promedio de tus envíos)':' (viguetas a 70 cm)')+' y suma un día de gastos fijos ('+q(fijoDiario(c))+').'}));
}

// ---------- Diálogos ----------
function campoNum(nombre,etiqueta,valor,paso='0.01',extra=''){
  const l=el('label',{},etiqueta);
  const i=el('input',{name:nombre,type:'number',step:paso,min:'0',value:valor===0||valor?String(valor):''});
  if(extra)i.placeholder=extra;
  l.append(i);return l;
}
async function guardarConfig(nuevos,retroactivo=false){
  const actual=completar(nuevos),hoy=hoyCal();
  let historial=retroactivo?[]:historialCostos().filter(x=>x.desde<hoy).map(x=>({desde:x.desde,costos:completar(x.costos)}));
  if(!configCostos)historial=[];
  historial.push({desde:historial.length?hoy:'0000-01-01',costos:actual});
  const registro={folio:FOLIO_COSTOS,etapa:'config-costos',costos:{...actual,historial},...(configCostos?{revision:configCostos.revision}:{})};
  configCostos=await guardarRemoto(registro,configCostos||undefined);
}
function abrirConfigCostos(){
  const c=costos(),d=by('dlg-costos'),f=by('form-costos');
  const prod=by('costos-productos');prod.replaceChildren();
  for(const [k,nombre,unidad] of PRODUCTOS){
    if(k==='vigueta'){prod.append(el('p',{className:'hint wide',textContent:'Vigueta: su costo se calcula abajo con la armadura, el concreto y la mano de obra.'}),campoNum('precio.'+k,nombre+' · precio de venta suelta (Q)',c.precio[k]));continue}
    prod.append(campoNum('costo.'+k,nombre+' · costo por '+unidad+' (Q)',c.costo[k]),campoNum('precio.'+k,nombre+' · precio de venta suelta (Q)',c.precio[k]));
  }
  for(const k of ['diasTrabajo','merma','fleteViaje','descargaViaje','fleteKm','capacidadViaje','comisionVendedor','comisionTarjeta','comisionCuotas','margenMeta'])f.elements[k].value=c[k]??'';
  f.elements.regimen.value=c.regimen;
  const cv=p=>(x=>x.joist+x.concreto+x.islabones+x.manoObra)(partesVigueta(c,p));
  by('costo-vigueta-ml').textContent=c.vig?'Costo actual por metro lineal: '+q(cv('15'))+' en peralte 15 y '+q(cv('10'))+' en peralte 10 (armadura, concreto, islabones, mano de obra y desperdicio).':'Aún no has calculado el costo de la vigueta.';
  by('abrir-calc-vigueta').onclick=()=>{d.close();limpiarEditor();view('costo-vigueta')};
  const fijos=by('costos-fijos');fijos.replaceChildren();
  const fila=(x={})=>{const div=el('div',{className:'util-fijo'},el('input',{className:'concepto',placeholder:'Concepto (renta, planilla, luz…)',value:x.concepto||''}),el('input',{className:'monto',type:'number',step:'0.01',min:'0',placeholder:'Q al mes',value:x.monto??''}),el('button',{type:'button',textContent:'Quitar',onclick:()=>{div.remove();totalFijos()}}));div.querySelector('.monto').oninput=totalFijos;fijos.append(div)};
  const totalFijos=()=>by('costos-fijos-total').textContent='Total mensual: '+(t=>q(t)+' · por día trabajado: '+q(t/(num(f.elements.diasTrabajo.value)||24)))([...fijos.querySelectorAll('.monto')].reduce((s,i)=>s+num(i.value),0));
  (c.fijos.length?c.fijos:[{concepto:'Renta de planta'},{concepto:'Planilla fija (administración, guardianía)'},{concepto:'Luz y agua'},{concepto:'Mantenimiento de maquinaria y moldes'},{concepto:'Contador y trámites'},{concepto:'Teléfono, internet y publicidad'},{concepto:'Depreciación de camión y equipo'}]).forEach(fila);
  f.elements.diasTrabajo.oninput=()=>totalFijos();
  by('otro-fijo').onclick=()=>fila();
  totalFijos();by('error-costos').textContent='';
  f.onsubmit=async e=>{
    e.preventDefault();
    const n={...costos(),costo:{},precio:{}};
    for(const [k] of PRODUCTOS){if(f.elements['costo.'+k])n.costo[k]=num(f.elements['costo.'+k].value);n.precio[k]=num(f.elements['precio.'+k].value)}
    for(const k of ['diasTrabajo','merma','fleteViaje','descargaViaje','fleteKm','capacidadViaje','comisionVendedor','comisionTarjeta','comisionCuotas','margenMeta'])n[k]=num(f.elements[k].value);
    n.regimen=f.elements.regimen.value;
    n.fijos=[...fijos.children].map(div=>({concepto:div.querySelector('.concepto').value.trim(),monto:num(div.querySelector('.monto').value)})).filter(x=>x.concepto||x.monto);
    try{await guardarConfig(n,f.elements.retroactivo.checked);f.elements.retroactivo.checked=false;d.close();dibujarUtilidad();by('notice').textContent='Costos guardados.'}
    catch(error){by('error-costos').textContent='No se pudo guardar. '+error.message}
  };
  d.showModal();
}

function abrirCostosVenta(r){
  const d=by('dlg-venta'),f=by('form-venta'),x=r.costos||{},c=costos();
  const a=analizarVenta(r,costosEn(fechaCostos(r)));
  by('venta-resumen').textContent=r.folio+' · '+r.cliente+' · '+numero.format(num(r.metros))+' m² · venta '+q(a.venta)+' · flete estimado '+q(analizarVenta({...r,costos:{viajes:x.viajes,km:x.km}},costosEn(fechaCostos(r))).flete);
  for(const k of ['viajes','km','fleteReal','reposicion','otrosGastos'])f.elements[k].value=x[k]??'';
  f.elements.detalle.value=x.detalle||'';
  by('error-venta').textContent='';
  f.onsubmit=async e=>{
    e.preventDefault();
    const nuevos={};
    for(const k of ['viajes','km','fleteReal','reposicion','otrosGastos'])if(f.elements[k].value!=='')nuevos[k]=num(f.elements[k].value);
    if(f.elements.detalle.value.trim())nuevos.detalle=f.elements.detalle.value.trim();
    try{Object.assign(r,await guardarRemoto({...r,costos:nuevos},r));d.close();render();by('notice').textContent='Costos de '+r.folio+' guardados.'}
    catch(error){by('error-venta').textContent='No se pudo guardar. '+error.message}
  };
  d.showModal();
}

function abrirVentaSuelta(v){
  const d=by('dlg-suelta'),f=by('form-suelta'),c=costos(),lineas=by('suelta-lineas');
  by('titulo-suelta').textContent=v?'Editar venta · '+v.folio:'Venta de material suelto';
  f.reset();lineas.replaceChildren();by('error-suelta').textContent='';
  by('anular-suelta').hidden=!v;
  const total=()=>{const s=[...lineas.children].reduce((s,l)=>s+num(l.querySelector('.cant').value)*num(l.querySelector('.prec').value),0)+num(f.elements.fleteCobrado.value);by('suelta-total').textContent='Total de la venta: '+q(s)};
  const fila=(x={})=>{
    const sel=el('select',{className:'prod'},...PRODUCTOS.map(([k,n,u])=>new Option(n+' ('+u+')',k)));
    if(x.producto)sel.value=x.producto;
    const cant=el('input',{className:'cant',type:'number',step:'0.01',min:'0.01',required:true,placeholder:'Cantidad',value:x.cantidad??''});
    const prec=el('input',{className:'prec',type:'number',step:'0.01',min:'0',required:true,placeholder:'Precio unitario',value:x.precio??(num(c.precio[sel.value])||'')});
    sel.onchange=()=>{if(num(c.precio[sel.value]))prec.value=c.precio[sel.value];total()};
    cant.oninput=prec.oninput=total;
    const div=el('div',{className:'util-linea'},sel,cant,prec,el('button',{type:'button',textContent:'Quitar',onclick:()=>{div.remove();total()}}));
    lineas.append(div);
  };
  (v?.lineas?.length?v.lineas:[{}]).forEach(fila);
  by('otra-linea').onclick=()=>fila();
  f.elements.fecha.value=v?.fecha||hoyCal();
  for(const k of ['cliente','tipoPago','fleteCobrado','fleteCosto','otrosGastos','notas'])f.elements[k].value=v?.[k]??'';
  f.elements.fleteCobrado.oninput=total;total();
  const guardar=async extra=>{
    const r={...(v||{}),etapa:'venta-material',fecha:f.elements.fecha.value,cliente:f.elements.cliente.value.trim(),tipoPago:f.elements.tipoPago.value,
      lineas:[...lineas.children].map(l=>({producto:l.querySelector('.prod').value,cantidad:num(l.querySelector('.cant').value),precio:num(l.querySelector('.prec').value)})),
      fleteCobrado:num(f.elements.fleteCobrado.value),fleteCosto:num(f.elements.fleteCosto.value),otrosGastos:num(f.elements.otrosGastos.value),notas:f.elements.notas.value.trim(),...extra};
    r.folio=v?.folio||'VM-'+crypto.randomUUID().slice(0,8).toUpperCase();
    try{
      const g=await guardarRemoto(r,v);
      ventasMaterial=[...ventasMaterial.filter(x=>x.folio!==g.folio),g];
      d.close();dibujarUtilidad();by('notice').textContent=extra?.anulada?'Venta eliminada.':'Venta de material guardada.';
    }catch(error){by('error-suelta').textContent='No se pudo guardar. '+error.message}
  };
  f.onsubmit=e=>{e.preventDefault();if(!lineas.children.length){by('error-suelta').textContent='Agrega al menos un producto.';return}guardar()};
  by('anular-suelta').onclick=()=>{if(confirm('¿Eliminar esta venta de material? Dejará de contar en el análisis.'))guardar({anulada:true})};
  d.showModal();
}

function exportarUtilidad(){
  if(!ultimoResumen)return;
  const cab=['Folio','Fecha','Tipo','Cliente','m²','Venta (Q)','Ingreso sin IVA (Q)','Material (Q)','Mano de obra (Q)','Flete (Q)','Flete estimado','Comisiones (Q)','Impuesto sobre venta (Q)','Otros (Q)','Utilidad antes de fijos (Q)','Gastos fijos asignados (Q)','Utilidad neta (Q)','Margen %',...PRODUCTOS.map(([,n,u])=>n+' ('+u+')')];
  const r2=n=>Math.round(n*100)/100;
  const filas=ultimoResumen.filas.map(f=>[f.r.folio,f.fecha,f.suelta?'Material suelto':'Losa',f.r.cliente||'',f.metros,r2(f.venta),r2(f.ingreso),r2(f.costoMaterial),r2(f.manoObra),r2(f.flete),f.fleteEstimado?'Sí':'No',r2(f.comisiones),r2(f.impuestoVenta),r2(f.otros),r2(f.contribucion),r2(f.fijos),r2(f.neta),Number.isFinite(f.margen)?r2(f.margen):'',...PRODUCTOS.map(([k])=>r2(f.material[k]))]);
  const celda=v=>'"'+(typeof v==='string'&&/^[\s]*[=+@-]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"';
  const archivo=new Blob(['\uFEFF'+[cab,...filas].map(f=>f.map(celda).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(archivo),a=document.createElement('a');a.href=url;a.download='MI-LOSA-utilidad.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// ---------- Eventos ----------
for(const b of document.querySelectorAll('[data-periodo]'))b.onclick=()=>{
  periodoUtil=b.dataset.periodo;
  for(const o of document.querySelectorAll('[data-periodo]'))o.setAttribute('aria-pressed',String(o===b));
  by('util-rango').hidden=periodoUtil!=='rango';dibujarUtilidad();
};
for(const id of ['util-desde','util-hasta'])by(id).addEventListener('input',dibujarUtilidad);
by('util-config').onclick=abrirConfigCostos;
by('util-config-aviso').onclick=abrirConfigCostos;
by('util-suelta').onclick=()=>abrirVentaSuelta(null);
by('util-csv').onclick=exportarUtilidad;
by('util-imprimir').onclick=()=>window.print();
for(const id of ['sim-m2','sim-km','sim-margen','sim-peralte','sim-tarjeta'])by(id).addEventListener('input',simularPrecio);
for(const id of ['cerrar-costos','cerrar-venta','cerrar-suelta'])by(id).onclick=()=>by(id).closest('dialog').close();
// Actualización automática cada minuto mientras el apartado está abierto.
setInterval(async()=>{
  if(by('utilidad').hidden||document.hidden||document.querySelector('dialog[open]')||document.querySelector('main').inert)return;
  try{await actualizarLista();by('util-sync').textContent='Actualizado '+new Date().toLocaleTimeString('es-GT',{hour:'2-digit',minute:'2-digit'})}catch{}
},60000);
