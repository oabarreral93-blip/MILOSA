const moneda=new Intl.NumberFormat('es-GT',{style:'currency',currency:'GTQ'});
const numero=new Intl.NumberFormat('es-GT',{maximumFractionDigits:2});
let filasExportables=[];
function armarReporte(datos,tipo){
  const monto=r=>r.totalAcordado==null||r.totalAcordado===''?null:Number(r.totalAcordado);
  const resumen={n:datos.length,monto:0,metros:0,faltantes:0};
  const grupos=new Map();
  for(const r of datos){
    const importe=monto(r);
    const clave=tipo==='cliente'?r.cliente:tipo==='pago'?r.tipoPago:r.fechaCierre?.slice(0,7);
    const grupo=grupos.get(clave)||{n:0,monto:0,metros:0,faltantes:0};
    grupo.n++;
    for(const x of [grupo,resumen]){
      if(importe===null)x.faltantes++;else x.monto+=importe;
      x.metros+=Number(r.metros)||0;
    }
    grupos.set(clave,grupo);
  }
  if(tipo==='detalle'){
    return {resumen,cab:['Folio','Cliente','Cierre','Entrega','Pago','Superficie (m²)','Precio por metro (Q)','Total acordado (Q)'],filas:datos.map(r=>[r.folio,r.cliente,r.fechaCierre||'Sin registrar',r.fechaEntrega||r.fecha||'Sin registrar',r.tipoPago||'Sin registrar',Number(r.metros)||0,r.precioMetro==null||r.precioMetro===''?'—':Number(r.precioMetro),monto(r)??'—'])};
  }
  const etiqueta={mes:'Mes de cierre',pago:'Tipo de pago',cliente:'Cliente'}[tipo];
  return {resumen,cab:[etiqueta,'Envíos','Superficie (m²)','Total acordado (Q)','Sin importe'],filas:[...grupos].map(([k,g])=>[k||'Sin registrar',g.n,g.metros,Math.round(g.monto*100)/100,g.faltantes]).sort((a,b)=>a[0].localeCompare(b[0],'es'))};
}
let versionReporte=0;
async function dibujarReporte(){
  const version=++versionReporte;
  by('cab-reporte').replaceChildren();membrete(by('cab-reporte'));
  const tipo=by('tipo-reporte'),desde=by('desde').value,hasta=by('hasta').value;
  const cliente=by('busca-cliente').value.trim().toLocaleLowerCase(),pago=by('filtro-pago').value;
  const invalido=desde && hasta && desde>hasta;
  const uso=tipo.value==='ia';
  for(const id of ['busca-cliente','filtro-pago'])by(id).closest('label').hidden=uso;
  by('etiqueta-desde').textContent=uso?'Consulta desde':'Cierre desde';
  by('etiqueta-hasta').textContent=uso?'Consulta hasta':'Cierre hasta';
  if(uso){
    by('titulo-reporte').textContent='Consultas de IA por vendedor';
    by('criterios').textContent='Fecha de consulta en Guatemala: '+(desde||'inicio')+' a '+(hasta||'sin fecha límite');
    pintarFilasReporte(['Correo del vendedor','Consultas'],[]);
    if(invalido){by('totales').textContent='La fecha final debe ser igual o posterior a la inicial.';return}
    by('totales').textContent='Consultando…';
    try{
      const resultado=await remoto('/rest/v1/rpc/reporte_consultas_ia',{method:'POST',body:{desde:desde||null,hasta:hasta||null}});
      if(version!==versionReporte)return;
      const filas=resultado.map(r=>[r.correo,Number(r.consultas)]);
      by('totales').textContent=filas.length?'Total de consultas: '+numero.format(filas.reduce((n,f)=>n+f[1],0)):'Sin consultas registradas en el período.';
      pintarFilasReporte(['Correo del vendedor','Consultas'],filas);
    }catch{if(version===versionReporte)by('totales').textContent='No se pudo cargar el reporte. Pulsa Actualizar lista para reintentar.'}
    return;
  }
  const datos=records.filter(r=>!invalido && (!desde || r.fechaCierre>=desde) && (!hasta || (r.fechaCierre && r.fechaCierre<=hasta)) && (!pago || (r.tipoPago||'Sin registrar')===pago) && (r.cliente||'').toLocaleLowerCase().includes(cliente));
  const {resumen,cab,filas}=armarReporte(datos,tipo.value);
  by('titulo-reporte').textContent=tipo.selectedOptions[0].textContent;
  by('criterios').textContent=invalido?'La fecha final debe ser igual o posterior a la inicial.':['Fecha de cierre: '+(desde||'inicio')+' a '+(hasta||'sin fecha límite'),cliente&&'Cliente: '+cliente,pago&&'Pago: '+pago].filter(Boolean).join(' · ');
  by('totales').textContent=datos.length?resumen.n+' envíos · '+numero.format(resumen.metros)+' m² · Total acordado '+moneda.format(resumen.monto)+(resumen.faltantes?' · '+resumen.faltantes+' sin importe registrado':''):'Ningún envío coincide con los filtros.';
  pintarFilasReporte(cab,filas);
}
function pintarFilasReporte(cab,filas){
  const tabla=by('tabla-reporte');tabla.replaceChildren();
  const cabeza=tabla.createTHead().insertRow();
  cab.forEach(label=>{const th=document.createElement('th');th.textContent=label;cabeza.append(th)});
  const cuerpo=tabla.createTBody();
  filas.forEach(f=>{const tr=cuerpo.insertRow();f.forEach(v=>tr.insertCell().textContent=typeof v==='number'?numero.format(v):v)});
  filasExportables=[cab,...filas];
  by('exportar').disabled=!filas.length;by('imprimir-reporte').disabled=!filas.length;
}
for(const id of ['tipo-reporte','desde','hasta','busca-cliente','filtro-pago'])by(id).addEventListener('input',dibujarReporte);
by('imprimir-reporte').onclick=()=>window.print();
by('exportar').onclick=()=>{
  const celda=v=>'"'+(typeof v==='string' && /^[\s]*[=+@-]/.test(v)?"'":'')+String(v).replaceAll('"','""')+'"';
  const archivo=new Blob(['\uFEFF'+filasExportables.map(f=>f.map(celda).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(archivo),a=document.createElement('a');a.href=url;a.download='MI-LOSA-'+by('tipo-reporte').value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
