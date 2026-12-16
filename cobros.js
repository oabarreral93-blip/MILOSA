function centavos(valor){
  return Math.round((Number(valor)||0)*100);
}
function balanceCobro(r){
  if(r.totalAcordado==null || r.totalAcordado==='')return null;
  return centavos(r.totalAcordado)-centavos(r.anticipo)-centavos(r.saldoCobrado);
}
function importeCobro(cent){return moneda.format(cent/100)}
function validarAnticipo(){
  const {anticipo,totalAcordado}=form.elements;
  const saldo=balanceCobro({totalAcordado:totalAcordado.value,anticipo:anticipo.value,saldoCobrado:editando?.saldoCobrado});
  const error=saldo===null && centavos(anticipo.value)>0?'Ingresa el total acordado para registrar el anticipo.':
    saldo!==null && saldo<0?'El anticipo no puede superar el total acordado.':'';
  anticipo.setCustomValidity(error);
  by('saldo-editor').textContent=error || (saldo===null?'':('Saldo pendiente: '+importeCobro(saldo)))+
    (editando?.cobroCerrado?' · Negociación cerrada':'');
  return !error;
}
function prepararCobro(r){
  for(const campo of [form.elements.anticipo,form.elements.totalAcordado])campo.readOnly=Boolean(r?.cobroCerrado);
  validarAnticipo();
}
for(const campo of [form.elements.anticipo,form.elements.totalAcordado])campo.addEventListener('input',validarAnticipo);
function cobroVencido(r,hoy){
  if(!r.controlCobro || r.cobroCerrado || balanceCobro(r)===null)return false;
  const fecha=r.fechaEntrega || r.fecha;
  return r.estado==='Entregado' || Boolean(fecha && fecha<=hoy);
}
function alertarCobros(){
  const panel=by('alerta-cobro');
  const pendientes=[...cotizaciones,...records].filter(r=>cobroVencido(r,hoyCal()));
  panel.replaceChildren();
  panel.hidden=!pendientes.length;
  if(!pendientes.length)return;
  const titulo=document.createElement('strong');titulo.textContent='Cobros por confirmar';panel.append(titulo);
  for(const r of pendientes){
    const fila=document.createElement('div');
    fila.textContent=r.cliente+' · '+(r.etapa==='cotizacion'?folioCotizacion(r):r.folio)+' · '+importeCobro(balanceCobro(r))+' pendientes ';
    botonCierre(fila,r);
    panel.append(fila);
  }
}
function detalleCobro(fila,r){
  const saldo=balanceCobro(r);
  if(saldo===null)return;
  const p=document.createElement('p');p.className='detalle-cobro';fila.append(p);
  if(!r.controlCobro){
    p.textContent='Cobro sin verificar. Edita el anticipo (0 si no hubo) para activar el seguimiento.';
    return;
  }
  p.textContent='Anticipo: '+importeCobro(centavos(r.anticipo))+' · Saldo pendiente: '+importeCobro(saldo)+' ';
  if(r.cobroCerrado)p.append(' · Negociación cerrada el '+new Date(r.cobroCerrado).toLocaleDateString('es-GT',{timeZone:'America/Guatemala'}));
  else botonCierre(p,r);
}
function botonCierre(destino,r){
  const saldo=balanceCobro(r);
  const boton=document.createElement('button');boton.type='button';
  boton.textContent=saldo?'Confirmar cobro y cerrar':'Confirmar cierre';
  destino.append(boton);
  boton.onclick=async()=>{
    if(!window.confirm('¿Confirmas que recibiste '+(saldo?importeCobro(saldo)+' de saldo pendiente':'el pago completo')+' de '+r.cliente+' y deseas cerrar la negociación?'))return;
    boton.disabled=true;
    try{
      const cambio=await guardarRemoto({...r,saldoCobrado:(saldo/100).toFixed(2),cobroCerrado:new Date().toISOString()},r);
      Object.assign(r,cambio);
      if(editando?.folio===r.folio){limpiarEditor();view(r.etapa==='cotizacion'?'cotizaciones':'envios')}
      render();by('notice').textContent='Pago confirmado. Negociación cerrada.';
    }catch(e){by('notice').textContent=e.message;boton.disabled=false}
  };
}
prepararCobro(null);

function dibujarCartera(){
  const filas=by('filas-cartera');
  filas.replaceChildren();
  const pendientes=[...cotizaciones,...records].filter(r=>r.controlCobro && !r.cobroCerrado && balanceCobro(r)!==null);
  const fecha=r=>r.fechaEntrega||r.fecha||'';
  pendientes.sort((a,b)=>(fecha(a)||'9999').localeCompare(fecha(b)||'9999'));
  let total=0;
  for(const r of pendientes){
    const saldo=balanceCobro(r);
    total+=saldo;
    const fila=filas.insertRow();
    const folio=r.ordenCompra?.folio||(r.etapa==='cotizacion'?folioCotizacion(r):r.folio);
    for(const valor of [folio,r.cliente,fecha(r).split('-').reverse().join('/')||'Sin fecha',
      importeCobro(centavos(r.totalAcordado)),importeCobro(centavos(r.anticipo)),importeCobro(saldo)]){
      fila.insertCell().textContent=valor;
    }
    botonCierre(fila.insertCell(),r);
  }
  by('tabla-cartera').hidden=!pendientes.length;
  by('total-cartera').textContent=pendientes.length?'Total por cobrar: '+importeCobro(total):'No hay cobros pendientes con seguimiento activo.';
}
by('actualizar-cartera').onclick=async()=>{
  const boton=by('actualizar-cartera'),estado=by('estado-cartera');
  boton.disabled=true;estado.textContent='Actualizando…';
  try{
    await actualizarLista();
    estado.textContent='Actualizado: '+relojMilosa.format(new Date())+' (Guatemala).';
  }catch{
    estado.textContent='No se pudo actualizar. Se muestran los últimos datos disponibles.';
  }finally{boton.disabled=false}
};
