const by=id=>document.getElementById(id),form=by('form'),states=['Programado','En camino','Entregado'],storage='obra.envios.v1';
let records=[];
function key(r){return r.cliente.trim().toLocaleLowerCase()+'|'+r.telefono.replace(/\D/g,'')}
function clients(){return [...new Map(records.map(r=>[key(r),r])).values()]}
function view(name){if(window.limpiarAnexoCompra)limpiarAnexoCompra();by('volver').textContent='Volver a envíos';by('volver').onclick=()=>view('envios');document.body.classList.remove('imprimir-fabricacion','una-copia');document.body.classList.toggle('con-calendario',name==='calendario');document.body.classList.toggle('con-reporte',name==='reportes');document.body.classList.toggle('con-utilidad',name==='utilidad'||name==='costo-vigueta');by("nota").hidden=name!=="nota";document.body.classList.toggle("con-nota",name==="nota");for(const v of vistas)by(v).hidden=v!==name;const seccion=name==='nuevo'?'cotizaciones':name;for(const b of document.querySelectorAll('[data-view]')){const active=b.dataset.view===seccion;b.classList.toggle('active',active);if(active)by('menu-actual').textContent=b.textContent}cerrarMenu();by('notice').textContent='';render();if(name==='calendario')sincronizarCalendario()}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>{limpiarEditor();view(b.dataset.view)};
const vistas=['nuevo','cotizaciones','compras','fabrica','envios','cartera','clientes','calendario','utilidad','costo-vigueta','reportes'];
function cerrarMenu(){by('menu-lista').hidden=true;by('menu-boton').setAttribute('aria-expanded','false')}
by('menu-boton').onclick=()=>{const abrir=by('menu-lista').hidden;by('menu-lista').hidden=!abrir;by('menu-boton').setAttribute('aria-expanded',String(abrir));if(abrir)by('menu-lista').querySelector('.active,button')?.focus()};
document.addEventListener('click',e=>{if(!e.target.closest('.menu-app'))cerrarMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!by('menu-lista').hidden){cerrarMenu();by('menu-boton').focus()}});
by('nueva-cotizacion').onclick=()=>{limpiarEditor();view('nuevo');by('cancelar').hidden=false;form.elements.cliente.focus()};
function item(parent,title,detail){const div=document.createElement('div');div.className='row';const strong=document.createElement('strong');strong.textContent=title;div.append(strong,document.createTextNode(detail));parent.append(div);return div}
function render(){if(window.dibujarCompras&&!by('compras').hidden)dibujarCompras();if(window.dibujarCartera&&!by('cartera').hidden)dibujarCartera();if(window.alertarCobros)alertarCobros();if(window.dibujarCotizaciones)dibujarCotizaciones();if(window.renderOperaciones)renderOperaciones();if(!by('calendario').hidden)dibujarCalendario();if(!by('reportes').hidden)dibujarReporte();if(window.dibujarUtilidad&&!by('utilidad').hidden)dibujarUtilidad();if(window.dibujarVigueta&&!by('costo-vigueta').hidden)dibujarVigueta();const filas=by('filas-envios'),dir=by('filas-clientes'),names=by('nombres');filas.replaceChildren();by('hoja-envios').hidden=!records.length;by('excel-envios').disabled=by('exportar-envios').disabled=!records.length;by('envios-vacio').hidden=Boolean(records.length);dir.replaceChildren();names.replaceChildren();by('excel-clientes').disabled=by('exportar-clientes').disabled=!records.length;by('hoja-clientes').hidden=!records.length;by('clientes-vacio').hidden=Boolean(records.length);
for(const r of [...records].reverse()) filaEnvio(filas,r);
for(const envios of agruparClientes(records)){
  filaCliente(dir,envios);
  names.append(new Option(envios[0].cliente));
}}
function agruparClientes(registros){
const grupos=new Map();
for(const envio of registros){
  const clave=key(envio);
  if(!grupos.has(clave))grupos.set(clave,[]);
  grupos.get(clave).push(envio);
}
for(const envios of grupos.values()){
  envios.sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));
}
return [...grupos.values()];
}

function filaCliente(filas,envios){
  const cliente=envios[0];
  const fila=filas.insertRow();
  fila.className='resumen-envio';
  const nombre=document.createElement('button');
  nombre.type='button';
  nombre.className='folio-envio';
  nombre.textContent=cliente.cliente;
  nombre.setAttribute('aria-expanded','false');
  fila.insertCell().append(nombre);
  for(const valor of [cliente.telefono,cliente.direccion,envios.length]){
    const celda=fila.insertCell();
    celda.textContent=valor;
    celda.title=String(valor);
  }
  const detalle=filas.insertRow();
  detalle.hidden=true;
  const contenido=detalle.insertCell();
  contenido.colSpan=4;
  nombre.onclick=()=>{
    if(!contenido.firstChild){
      for(const envio of envios){
        const linea=document.createElement('div');
        const folio=document.createElement('button');
        folio.type='button';
        folio.className='folio-envio';
        folio.textContent=envio.folio||'Ver nota';
        folio.onclick=()=>mostrarNota(envio);
        const fecha=(envio.fechaEntrega||envio.fecha||'').split('-').reverse().join('/');
        linea.append(folio,' · '+[fecha,envio.direccion,envio.estado].filter(Boolean).join(' · '));
        contenido.append(linea);
      }
    }
    detalle.hidden=!detalle.hidden;
    nombre.setAttribute('aria-expanded',String(!detalle.hidden));
  };
}

function filaEnvio(filas,r){
  const fila=filas.insertRow();
  fila.className='resumen-envio';
  const boton=document.createElement('button');
  boton.type='button';
  boton.className='folio-envio';
  boton.textContent=r.folio||'Ver detalle';
  boton.setAttribute('aria-expanded','false');
  fila.insertCell().append(boton);
  const fecha=(r.fechaEntrega||r.fecha||'').split('-').reverse().join('/');
  for(const valor of [fecha,r.cliente,r.direccion,r.metros,r.estado]){
    const celda=fila.insertCell();
    celda.textContent=valor??'';
    celda.title=celda.textContent;
  }
  botonEliminar(fila.insertCell(),r,'el envío '+(r.folio||''));
  const detalle=filas.insertRow();
  detalle.hidden=true;
  const celda=detalle.insertCell();celda.colSpan=7;
  boton.onclick=()=>{
    if(!celda.firstChild)mostrarDetalleEnvio(celda,r);
    detalle.hidden=!detalle.hidden;
    boton.setAttribute('aria-expanded',String(!detalle.hidden));
  };
}
function mostrarDetalleEnvio(celda,r){
const div=item(celda,(r.fecha||'').split('-').reverse().join('/')+' · '+r.cliente,r.direccion+' · '+r.encargado+' · '+r.telefono);const mat=document.createElement('p');mat.textContent=r.metros+' m² · '+r.bovedillas+' bovedillas · Peralte '+r.peralte+' cm · '+mostrarMallas(r.mallas)+' electromallas';div.append(mat);const entrega=document.createElement('p');entrega.textContent='Entrega: '+(r.fechaEntrega||r.fecha||'').split('-').reverse().join('/');div.append(entrega);
if(r.cotizacionOrigen){const origen=document.createElement('p');origen.textContent='Cotización de origen: '+r.cotizacionOrigen;div.append(origen)}
if(r.observaciones?.trim()){
  const titulo=document.createElement('strong');
  titulo.textContent='Observaciones';
  const nota=document.createElement('div');
  nota.className='nota-envio';
  nota.textContent=r.observaciones.trim();
  div.append(titulo,nota);
}
if(r.tipoPago){
  const pago=document.createElement('p');
  const detalle=[r.tipoPago,r.bancoPago,r.referenciaPago && 'Ref. '+r.referenciaPago,r.modalidadTarjeta,r.numeroCuotas && r.numeroCuotas+' cuotas'];
  pago.textContent='Pago: '+detalle.filter(Boolean).join(' · ');
  div.append(pago);
}
if(r.fechaCierre){
  const dinero=new Intl.NumberFormat('es-GT',{minimumFractionDigits:2,maximumFractionDigits:2});
  const negociacion=document.createElement('p');
  negociacion.textContent='Cierre del trato: '+r.fechaCierre.split('-').reverse().join('/')+' · Total acordado: '+dinero.format(r.totalAcordado)+' · Precio unitario por metro: '+dinero.format(r.precioMetro);
  div.append(negociacion);
}
if(r.viguetas?.length){
  const heading=document.createElement('strong');
  heading.textContent='Viguetas';
  const lines=document.createElement('ul');
  for(const beam of r.viguetas){
    const li=document.createElement('li');
    li.textContent=beam.cantidad+' × '+beam.longitud+' m';
    lines.append(li);
  }
  div.append(heading,lines);
}
const rods=[['rigidizante','Varilla para rigidizante'],['islabon','Varilla para Islabon'],['baston','Varilla para Bastón']].filter(([key])=>r[key]!=null);if(rods.length){const line=document.createElement('p');line.textContent=rods.map(([key,label])=>label+' ('+r[key]+' pzas.)').join(' · ');div.append(line)}const select=document.createElement('select');select.setAttribute('aria-label','Estado del envío de '+r.cliente);states.forEach(x=>select.add(new Option(x,x)));select.value=r.estado;select.onchange=async()=>{select.disabled=true;try{const cambio=await guardarRemoto({...r,estado:select.value},r);Object.assign(r,cambio);render();by('notice').textContent='Estado actualizado.'}catch(error){select.value=r.estado;by('notice').textContent=error.message}finally{select.disabled=false}};div.append(select);const abrir=document.createElement('button');abrir.type='button';abrir.textContent='Ver nota de envío';abrir.onclick=()=>mostrarNota(r);const editar=document.createElement('button');
editar.type='button';editar.textContent='Editar envío';editar.onclick=()=>editarEnvio(r);
div.append(abrir,editar);botonAvisarCliente(div,r);if(r.ordenCompra)botonOrdenCompra(div,r);if(window.detalleCobro)detalleCobro(div,r);if(window.detalleOperacion)detalleOperacion(div,r);
if(r.respaldoId){
  const ver=document.createElement('button');
  ver.type='button';ver.textContent='Ver respaldo';ver.onclick=()=>verRespaldo(r.respaldoId);div.append(ver);
}
}
form.elements.cliente.onchange=e=>{const m=clients().filter(c=>c.cliente===e.target.value);if(m.length===1)form.elements.telefono.value=m[0].telefono};
const beamRows=by('viguetas');
const addBeam=by('agregar-vigueta');
function agregarVigueta(beam){
  const row=by('renglon-vigueta').content.firstElementChild.cloneNode(true);
  row.querySelector('.quitar').onclick=()=>{row.remove();addBeam.focus()};
  beamRows.append(row);
  if(beam){
    row.querySelector('.longitud').value=beam.longitud;
    row.querySelector('.cantidad').value=beam.cantidad;
  }else row.querySelector('.longitud').focus();
}
addBeam.onclick=()=>agregarVigueta();
function readBeams(){
  return Array.from(beamRows.children,row=>({
    longitud:row.querySelector('.longitud').valueAsNumber,
    cantidad:row.querySelector('.cantidad').valueAsNumber
  }));
}
function actualizarPago(){
  const campos=form.elements;
  const tipo=campos.tipoPago.value;
  const tarjeta=tipo==='Tarjeta';
  function mostrar(campo,visible){
    campo.closest('label').hidden=!visible;
    campo.disabled=!visible;
    if(!visible) campo.value='';
  }
  const bancario=['Tarjeta','Cheque','Transferencia'].includes(tipo);
  mostrar(campos.bancoPago,bancario);
  mostrar(campos.referenciaPago,bancario);
  mostrar(campos.modalidadTarjeta,tarjeta);
  mostrar(campos.numeroCuotas,tarjeta && campos.modalidadTarjeta.value==='VisaCuotas');
}
form.elements.tipoPago.onchange=actualizarPago;
form.elements.modalidadTarjeta.onchange=actualizarPago;
actualizarPago();
function actualizarMateriales(){
  const campos=form.elements;
  const resultado=campos.metros.validity.valid ? calcularMateriales(campos.metros.value) : null;
  campos.bovedillas.value=resultado ? resultado.bovedillas : '';
  campos.mallas.value=resultado ? mostrarMallas(resultado.mallas) : '';
  return resultado;
}
form.elements.metros.addEventListener('input',actualizarMateriales);
window.addEventListener('pageshow',actualizarMateriales);
let editando=null;
const obligatorios=Array.from(form.querySelectorAll('[required][name]'));
function limpiarEditor(){
  editando=null;
  form.reset();
  vistaPrevia(null);
  by('ver-actual').hidden=true;
  obligatorios.forEach(campo=>campo.required=true);
  addBeam.hidden=false;
  beamRows.replaceChildren();
  actualizarPago();
  by('titulo-envio').textContent='Registrar envío';
  by('guardar').textContent='Guardar envío';
  by('cancelar').hidden=true;
  configurarEditor(true);
  prepararCobro(null);
}
function editarEnvio(registro,comoCotizacion=false){
  if(!comoCotizacion && registro.etapa==='cotizacion' && registro.fabricacion?.estado!=='Terminada'){
    by('notice').textContent='Termina la fabricación antes de preparar el envío.';return;
  }
  limpiarEditor();
  editando=registro;
  configurarEditor(comoCotizacion);
  if(registro.respaldoId){
    by('ver-actual').hidden=false;
    actualizarBotonArea();
    by('ver-actual').onclick=()=>verRespaldo(registro.respaldoId);
  }
  for(const campo of form.elements){
    if(campo.name && registro[campo.name]!=null) campo.value=registro[campo.name];
  }
  if(registro.etapa==='cotizacion' && !comoCotizacion && registro.metrosAcordados){
    form.elements.metros.value=registro.fabricacion?.superficie||registro.metrosAcordados;
  }
  form.elements.fechaEntrega.value=registro.fechaEntrega||registro.fecha||'';
  // Los registros antiguos pueden carecer de los campos de negociación más recientes.
  for(const nombre of ['fechaCierre','totalAcordado','precioMetro','tipoPago']){
    if(!registro[nombre] && registro.etapa!=='cotizacion') form.elements[nombre].required=false;
  }
  for(const beam of registro.viguetas||[]) agregarVigueta(beam);
  actualizarPago();
  if(registro.fabricacion && !comoCotizacion){
    addBeam.hidden=true;
    for(const campo of beamRows.querySelectorAll('input'))campo.readOnly=true;
    for(const boton of beamRows.querySelectorAll('.quitar'))boton.hidden=true;
  }
  actualizarMateriales();
  prepararCobro(registro);
  by('titulo-envio').textContent='Editar envío'+(registro.folio?' · '+registro.folio:'');
  if(comoCotizacion){
    by('titulo-envio').textContent='Editar cotización · '+folioCotizacion(registro);
    by('guardar').textContent='Guardar cotización';
  }else if(registro.etapa==='cotizacion'){
    by('titulo-envio').textContent='Preparar envío · '+folioCotizacion(registro);
    by('guardar').textContent='Guardar envío';
  }else by('guardar').textContent='Guardar cambios';
  by('cancelar').hidden=false;
  view('nuevo');
  window.scrollTo(0,0);
}
by('cancelar').onclick=()=>{const destino=!editando?'cotizaciones':editando.fabricacion?'fabrica':editando.etapa==='cotizacion'?'cotizaciones':'envios';limpiarEditor();view(destino)};
form.onsubmit=async e=>{
  e.preventDefault();
  const materiales=esCotizacion?{}:actualizarMateriales();
  if(!materiales)return;
  const r={...Object.fromEntries(new FormData(form)),...materiales};
  if(document.querySelector('main').inert)return;
  if(esCotizacion) r.etapa='cotizacion';
  else {
    r.viguetas=readBeams();
    if(editando?.etapa==='cotizacion')r.cotizacionOrigen=folioCotizacion(editando);
    else if(editando?.cotizacionOrigen)r.cotizacionOrigen=editando.cotizacionOrigen;
  }
  if(editando?.fabricacion){
    r.fabricacion=editando.fabricacion;
    r.viguetas=editando.viguetas;
  }
  if(!validarAnticipo()){form.reportValidity();return}
  if(editando?.cobroCerrado) r.cobroCerrado=editando.cobroCerrado;
  if(editando?.costos) r.costos=editando.costos;
  if(editando?.ajusteCostos) r.ajusteCostos=editando.ajusteCostos;
  if(editando?.saldoCobrado!=null) r.saldoCobrado=editando.saldoCobrado;
  if(!editando || editando.controlCobro || r.anticipo!=='' || r.totalAcordado!==String(editando.totalAcordado??'')) r.controlCobro=true;
  const previa=editando?.respaldoId;
  let nueva;
  document.querySelector('main').inert=true;
  try{
    const archivo=adjunto.files[0];
    if(archivo){
      nueva=crypto.randomUUID();
      await subirImagen(nueva,archivo);
      r.respaldoId=nueva;
    }else if(previa) r.respaldoId=previa;
    if(editando?.ordenCompra)r.ordenCompra=editando.ordenCompra;
    if(editando?.seguimiento)r.seguimiento=editando.seguimiento;
    r.folio=editando?.folio||'NE-'+crypto.randomUUID().slice(0,8).toUpperCase();
    Object.assign(r,await guardarRemoto(r,editando));
    cotizaciones=cotizaciones.filter(f=>f.folio!==r.folio);
    if(esCotizacion) cotizaciones.push(r);
    else records=[...records.filter(f=>f.folio!==r.folio),r];
  }catch(error){
    by('notice').textContent='No se pudo guardar. '+error.message;
    return;
  }finally{document.querySelector('main').inert=false;}
  const cotizada=esCotizacion;
  const mensaje=cotizada?'Cotización guardada.':editando?.etapa==='cotizacion'?'Envío registrado para la orden fabricada.':editando?'Cambios guardados.':'Envío guardado en Milosa.';
  limpiarEditor();
  if(cotizada)view('cotizaciones');else mostrarNota(r);
  by('notice').textContent=mensaje;
};
render();
