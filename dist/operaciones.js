function ultimoSeguimiento(r){return r.seguimiento?.at(-1)}
function consultarEntrega(r,hoy){
  const fecha=fechaCal(r);
  return r.estado!=='Entregado' && fecha && fecha<=hoy && ultimoSeguimiento(r)?.dia!==hoy;
}
function medidasOrden(r){
  const cantidades=new Map();
  for(const v of r.viguetas||[]){
    const m=Number(v.longitud),n=Number(v.cantidad);
    if(m>0 && Number.isInteger(n) && n>0)cantidades.set(m,(cantidades.get(m)||0)+n);
  }
  return [...cantidades].sort((a,b)=>a[0]-b[0]);
}
function detalleOperacion(div,r){
  const historial=r.seguimiento||[];
  if(historial.length){
    const detalles=piezaCal('details','',div);
    const ultima=ultimoSeguimiento(r);
    piezaCal('summary',ultima.resultado+' · '+ultima.dia,detalles);
    for(const h of historial)piezaCal('p',[h.dia,h.resultado,h.motivo,h.nuevaFecha?'Entrega reprogramada: '+h.nuevaFecha:''].filter(Boolean).join(' · '),detalles);
  }
  if(r.estado!=='Entregado' && fechaCal(r)<=hoyCal())piezaCal('button','Confirmar entrega o retraso',div).onclick=()=>abrirSeguimiento(r);
}
let envioSeguimiento;
function abrirSeguimiento(r){
  envioSeguimiento=r;by('form-seguimiento').reset();by('detalle-retraso').hidden=true;by('motivo').required=false;
  by('nueva-entrega').min=hoyCal();by('error-entrega').textContent='';
  by('resumen-seguimiento').textContent=r.folio+' · '+r.cliente+' · Entrega prevista: '+fechaCal(r);
  by('seguimiento').showModal();
}
by('cerrar-entrega').onclick=()=>by('seguimiento').close();
by('resultado-entrega').onchange=e=>{
  const retraso=e.target.value==='Retrasado';by('detalle-retraso').hidden=!retraso;
  by('motivo').required=retraso;by('nueva-entrega').disabled=!retraso;
};
by('form-seguimiento').onsubmit=async e=>{
  e.preventDefault();const boton=e.submitter;boton.disabled=true;
  const r=envioSeguimiento,resultado=by('resultado-entrega').value;
  const h={dia:hoyCal(),resultado,fechaPrevista:fechaCal(r)};
  const cambio={...r,seguimiento:[...(r.seguimiento||[]),h]};
  if(resultado==='Entregado')cambio.estado='Entregado';
  else{
    h.motivo=by('motivo').value.trim();
    if(!h.motivo){by('error-entrega').textContent='Escribe el motivo del retraso.';boton.disabled=false;return}
    h.nuevaFecha=by('nueva-entrega').value;
    if(h.nuevaFecha){cambio.fechaEntrega=h.nuevaFecha;cambio.estado='Programado'}
  }
  try{
    const guardado=await guardarRemoto(cambio,r);
    records=records.map(x=>x.folio===r.folio?guardado:x);
    by('seguimiento').close();render();by('notice').textContent='Seguimiento guardado.';
  }catch(err){by('error-entrega').textContent=err.message}
  finally{boton.disabled=false}
};
function renderOperaciones(){
  const hoy=hoyCal(),aviso=by('por-confirmar'),pendientes=records.filter(r=>consultarEntrega(r,hoy));
  aviso.replaceChildren();aviso.hidden=!pendientes.length;
  if(pendientes.length){
    piezaCal('strong','¿Ya se entregó o tiene retraso?',aviso);
    for(const r of pendientes)piezaCal('button',r.folio+' · '+r.cliente,aviso).onclick=()=>abrirSeguimiento(r);
  }
  if(by('fabrica').hidden)return;
  const filas=by('filas-fabrica');
  filas.replaceChildren();
  const ordenes=ordenesConMedidas();
  by('fabrica-vacia').hidden=Boolean(ordenes.length);
  by('hoja-fabrica').hidden=!ordenes.length;
  by('excel-fabrica').disabled=by('exportar-fabrica').disabled=!ordenes.some(o=>o.medidas.length);
  for(const {envio,medidas} of ordenes){
    const fila=filas.insertRow();
    fila.className='resumen-envio';
    const folio=piezaCal('button','OF-'+envio.folio,fila.insertCell());
    folio.className='folio-envio';
    folio.type='button';
    folio.onclick=()=>medidas.length?ordenFabricacion(envio):prepararFabricacion(envio);
    const piezas=medidas.reduce((total,medida)=>total+medida[1],0);
    const fecha=fechaCal(envio).split('-').reverse().join('/');
    for(const valor of [fecha,envio.cliente,envio.direccion,piezas,etapaFabrica(envio)]){
      const celda=fila.insertCell();
      celda.textContent=valor??'';
      celda.title=celda.textContent;
    }
    const acciones=fila.insertCell();
    botonAvisarCliente(acciones,envio);
    if(medidas.length && envio.ordenCompra)compartirMedidas(acciones,envio);
    if(envio.etapa==='cotizacion' && envio.fabricacion.estado==='Pendiente de medidas'){
      piezaCal('button','Cargar medidas',acciones).onclick=()=>prepararFabricacion(envio);
    }else if(envio.etapa==='cotizacion' && envio.fabricacion.estado==='En fabricación'){
      piezaCal('button','Editar medidas',acciones).onclick=()=>prepararFabricacion(envio);
      piezaCal('button','Marcar terminada',acciones).onclick=e=>terminarFabricacion(envio,e.currentTarget);
    }else if(envio.etapa==='cotizacion'){
      piezaCal('button','Preparar envío',acciones).onclick=()=>editarEnvio(envio,false);
    }else piezaCal('button','Ver envío',acciones).onclick=()=>mostrarNota(envio);
  }
}
function ordenesConMedidas(){
  return [...cotizaciones.filter(r=>r.fabricacion),...records].map(envio=>({envio,medidas:medidasOrden(envio)}))
    .filter(orden=>orden.medidas.length || orden.envio.fabricacion?.estado==='Pendiente de medidas')
    .sort((a,b)=>fechaCal(a.envio).localeCompare(fechaCal(b.envio)));
}
function filasFabricacion(ordenes){
  const filas=[['orden','folio_envio','fecha_entrega','cliente','obra','estado_envio','longitud_m','piezas','etapa_fabricacion']];
  for(const {envio,medidas} of ordenes){
    for(const [longitud,piezas] of medidas){
      filas.push(['OF-'+envio.folio,envio.etapa==='cotizacion'?'':envio.folio,fechaCal(envio),envio.cliente,envio.direccion,envio.estado,longitud,piezas,etapaFabrica(envio)]);
    }
  }
  return filas;
}
function filasEnvios(envios){
  const filas=[['folio_envio','fecha_envio','fecha_entrega','cliente','obra','estado_envio','superficie_m2','metros_acordados_m2','viguetas_piezas','bovedillas_unidades','peralte_cm','electromallas','varillas_rigidizante','varillas_islabon','varillas_baston','precio_m2_gtq','total_acordado_gtq','anticipo_gtq','saldo_pendiente_gtq']];
  for(const r of envios){
    const piezas=medidasOrden(r).reduce((total,medida)=>total+medida[1],0);
    const saldo=r.controlCobro?balanceCobro(r):null;
    filas.push([r.folio,r.fecha,fechaCal(r),r.cliente,r.direccion,r.estado,r.metros,r.metrosAcordados,piezas,r.bovedillas,r.peralte,r.mallas,r.rigidizante,r.islabon,r.baston,r.precioMetro,r.totalAcordado,r.anticipo,saldo===null?'':saldo/100]);
  }
  return filas;
}
function filasClientes(){
  const filas=[['cliente','telefono','ultima_obra','envios']];
  for(const envios of agruparClientes(records)){
    const cliente=envios[0];
    filas.push([cliente.cliente,cliente.telefono,cliente.direccion,envios.length]);
  }
  return filas;
}
function generarCsv(filas){
  function celda(valor){
    if(typeof valor==='number')return String(valor);
    let texto=String(valor??'');
    if(/^\s*[=+@-]/.test(texto))texto="'"+texto;
    return '"'+texto.replaceAll('"','""')+'"';
  }
  return '\uFEFF'+filas.map(fila=>fila.map(celda).join(',')).join('\r\n');
}
for(const [apartado,tipo,filas] of [
  ['fabrica','fabricacion',()=>filasFabricacion(ordenesConMedidas())],
  ['envios','envios',()=>filasEnvios([...records].reverse())],
  ['clientes','clientes',filasClientes]
]){
  const panel=by('descarga-'+apartado);
  let urlAnterior;
  function prepararDescarga(extension){
    try{
      const datos=filas();
      const archivo=extension==='xlsx'?libroExcel(datos,tipo):new Blob([generarCsv(datos)],{type:'text/csv;charset=utf-8'});
      const nombre='MI-LOSA-'+tipo+'-'+hoyCal()+'.'+extension;
      const url=URL.createObjectURL(archivo);
      const enlace=document.createElement('a');
      enlace.href=url;
      enlace.download=nombre;
      enlace.textContent='Guardar '+nombre;
      panel.replaceChildren(enlace);
      panel.hidden=false;
      if(urlAnterior)URL.revokeObjectURL(urlAnterior);
      urlAnterior=url;
      if(typeof File==='function' && navigator.canShare && navigator.share){
        const fichero=new File([archivo],nombre,{type:archivo.type});
        if(navigator.canShare({files:[fichero]})){
          const compartir=piezaCal('button','Compartir archivo',panel);
          compartir.type='button';
          compartir.onclick=async()=>{
            try{await navigator.share({files:[fichero]})}
            catch(error){if(error.name!=='AbortError')by('notice').textContent='Puedes guardar el archivo con el enlace de descarga.'}
          };
        }
      }
      enlace.click();
    }catch(error){
      panel.hidden=false;
      panel.append(document.createTextNode(' No se pudo completar la descarga. '+error.message));
    }
  }
  by('exportar-'+apartado).onclick=()=>prepararDescarga('csv');
  by('excel-'+apartado).onclick=()=>prepararDescarga('xlsx');
}
function ordenFabricacion(r){
  view('nota');const doc=by('documento');doc.replaceChildren();
  by('volver').textContent='Volver a fabricación';by('volver').onclick=()=>view('fabrica');
  const emitido=new Date(r.fabricacion?.inicio||Date.now());membrete(doc,emitido);piezaCal('h1','Orden de fabricación de viguetas',doc);
  piezaCal('p','Orden OF-'+r.folio+(r.ordenCompra?' · Orden de compra '+r.ordenCompra.folio:' · Envío '+r.folio),doc);
  piezaCal('p','Cliente: '+r.cliente+' · Obra: '+r.direccion,doc);
  piezaCal('p','Fecha de entrega: '+fechaCal(r).split('-').reverse().join('/'),doc);
  const tabla=piezaCal('table','',doc),cab=tabla.createTHead().insertRow();
  for(const label of ['Longitud de cada vigueta','Cantidad de viguetas'])piezaCal('th',label,cab).scope='col';
  const cuerpo=tabla.createTBody();let piezas=0;
  const formato=new Intl.NumberFormat('es-GT',{maximumFractionDigits:15,useGrouping:false});
  const nombreCliente=String(r.cliente||r.ordenCompra?.cliente||'').trim();
  const mensaje=[
    'Hola'+(nombreCliente?', *'+nombreCliente+'*':'')+' 👷',
    '¡Buenas noticias! Ya estamos fabricando el material de tu obra 🏗️',
    '',
    '🔧 Orden de fabricación: *OF-'+r.folio+'*',
    r.ordenCompra?'📄 Pedido: *'+r.ordenCompra.folio+'*':null,
    r.direccion?'📍 Obra: '+r.direccion:null,
    '',
    '*Esto es lo que estamos preparando para ti:*'
  ].filter(x=>x!==null);
  let metrosTotales=0;
  for(const [metros,cantidad] of medidasOrden(r)){
    const longitud=formato.format(metros)+(metros===1?' metro':' metros');
    mensaje.push('▫️ '+cantidad+(cantidad===1?' vigueta de ':' viguetas de ')+longitud);
    const fila=cuerpo.insertRow();
    fila.insertCell().textContent=longitud;
    fila.insertCell().textContent=cantidad;
    piezas+=cantidad;
    metrosTotales+=metros*cantidad;
  }
  const totalMetros=new Intl.NumberFormat('es-GT',{maximumFractionDigits:3}).format(metrosTotales);
  mensaje.push('📦 Total: *'+piezas+(piezas===1?' pieza':' piezas')+'* ('+totalMetros+' m lineales)');
  const area=Number(r.fabricacion?.superficie||r.metros||r.metrosAcordados||r.ordenCompra?.metrosAcordados);
  if(area>0)mensaje.push('📐 Área: *'+new Intl.NumberFormat('es-GT',{minimumFractionDigits:2,maximumFractionDigits:2}).format(area)+' m²*');
  const entregaOF=fechaCal(r);
  if(entregaOF){const [a,m,d]=entregaOF.split('-').map(Number);mensaje.push('🚚 Entrega prevista: *'+new Date(a,m-1,d).toLocaleDateString('es-GT',{weekday:'long'})+' '+entregaOF.split('-').reverse().join('/')+'*')}
  mensaje.push('','Tomamos en cuenta cada medida que nos compartiste para que todo quede a la perfección. Si necesitas ajustar algo o tienes alguna pregunta, responde a este mensaje: te escuchamos. 🤝','','_MI LOSA · Losas y viguetas prefabricadas_');
  const compartir=by('wa-orden');compartir.textContent='Avisar al cliente por WhatsApp';compartir.href='https://wa.me/'+numeroCliente(r)+'?text='+encodeURIComponent(mensaje.join('\n'));compartir.hidden=false;
  const pie=tabla.createTFoot().insertRow();['Total de viguetas',piezas].forEach(x=>pie.insertCell().textContent=x);
  if(r.observaciones)piezaCal('p','Observaciones del envío: '+r.observaciones,doc);
  const firmas=piezaCal('div','',doc);firmas.className='firmas';piezaCal('span','Responsable de fabricación',firmas);piezaCal('span','Revisó',firmas);
  document.body.classList.add('imprimir-fabricacion');
  doc.focus();window.scrollTo(0,0);
}

function etapaFabrica(r){
  return r.etapa==='cotizacion'?r.fabricacion.estado:'Envío registrado';
}
let pedidoEnFabrica;
function medidaFabrica(v){
  const fila=by('renglon-vigueta').content.firstElementChild.cloneNode(true);
  if(v){
    fila.querySelector('.longitud').value=v.longitud;
    fila.querySelector('.cantidad').value=v.cantidad;
  }
  fila.querySelector('.quitar').onclick=()=>fila.remove();
  by('medidas-fabrica').append(fila);
}
function prepararFabricacion(r){
  pedidoEnFabrica=r;
  by('origen-fabrica').textContent=r.ordenCompra.folio+' · '+r.cliente;
  by('direccion-fabrica').value=r.fabricacion?.direccion||r.direccion||r.ordenCompra.direccion||'';
  by('superficie-fabrica').value=r.fabricacion?.superficie||r.metros||r.metrosAcordados||r.ordenCompra.metrosAcordados||'';
  by('peralte-fabrica').value=r.fabricacion?.peralte||r.peralte||'';
  bovedillasFabrica();
  by('aviso-fabrica').textContent='';
  by('medidas-fabrica').replaceChildren();
  if(r.viguetas?.length)r.viguetas.forEach(medidaFabrica);else medidaFabrica();
  by('preparar-fabrica').showModal();
}
function bovedillasFabrica(){
  const materiales=calcularMateriales(by('superficie-fabrica').value);
  by('bovedillas-fabrica').value=materiales?.bovedillas??'';
  return materiales;
}
by('superficie-fabrica').oninput=bovedillasFabrica;
by('otra-medida').onclick=()=>medidaFabrica();
by('cancelar-fabrica').onclick=()=>by('preparar-fabrica').close();
by('form-fabrica').onsubmit=async e=>{
  e.preventDefault();
  const r=pedidoEnFabrica;
  const viguetas=Array.from(by('medidas-fabrica').children,fila=>({
    longitud:fila.querySelector('.longitud').valueAsNumber,cantidad:fila.querySelector('.cantidad').valueAsNumber
  }));
  if(!viguetas.length){by('aviso-fabrica').textContent='Añade al menos una longitud.';return}
  const dialogo=by('preparar-fabrica');
  dialogo.inert=true;
  try{
    const fabricacion={...r.fabricacion,estado:'En fabricación',inicio:r.fabricacion?.inicio||new Date().toISOString()};
    const superficie=by('superficie-fabrica').value;
    const peralte=by('peralte-fabrica').value;
    const direccion=by('direccion-fabrica').value.trim();
    const materiales=bovedillasFabrica();
    if(!direccion || !materiales || !['10','15'].includes(peralte))throw Error('Revisa la dirección, la superficie y el peralte.');
    Object.assign(fabricacion,{superficie,peralte,direccion,bovedillas:materiales.bovedillas});
    const cambio=await guardarRemoto({...r,viguetas,fabricacion,metros:superficie,peralte,direccion,...materiales},r);
    Object.assign(r,cambio);dialogo.close();view('fabrica');
    by('notice').textContent='Medidas guardadas. ';
    compartirMedidas(by('notice'),r);
  }catch(err){by('aviso-fabrica').textContent=err.message}
  finally{dialogo.inert=false}
};
async function terminarFabricacion(r,boton){
  if(!confirm('¿Confirmas que se fabricaron todas las viguetas de la orden OF-'+r.folio+'?'))return;
  boton.disabled=true;
  try{
    const fabricacion={...r.fabricacion,estado:'Terminada',fin:new Date().toISOString()};
    Object.assign(r,await guardarRemoto({...r,fabricacion},r));
    render();by('notice').textContent='Fabricación terminada. Ya puedes preparar el envío.';
  }catch(err){by('notice').textContent=err.message;boton.disabled=false}
}

function botonEnviarFabrica(padre,r){
  const boton=piezaCal('button','Enviar a fabricación',padre);
  boton.type='button';
  boton.onclick=async()=>{
    boton.disabled=true;
    try{
      if(!r.fabricacion && r.etapa==='cotizacion' && r.ordenCompra){
        const fabricacion={estado:medidasOrden(r).length?'En fabricación':'Pendiente de medidas',inicio:new Date().toISOString()};
        Object.assign(r,await guardarRemoto({...r,fabricacion},r));
      }
      view('fabrica');
      by('notice').textContent='Orden recibida en fabricación.';
    }catch(error){by('notice').textContent=error.message;boton.disabled=false}
  };
}
function numeroCliente(r){
  const original=String(r.telefono||r.ordenCompra?.telefono||'').trim();
  if(!/^(?:\+|00)?[\d ()-]+$/.test(original))return '';
  let numero=original.replace(/\D/g,'').replace(/^00/,'');
  if(numero.length===8 && !/^(\+|00)/.test(original))numero='502'+numero;
  if(!/^[1-9]\d{8,14}$/.test(numero) || (numero.startsWith('502') && numero.length!==11))return '';
  return numero;
}
function enlaceEstadoCliente(r){
  const numero=numeroCliente(r);
  if(!numero)return '';
  let estado;
  if(r.etapa==='cotizacion'){
    estado=({'Pendiente de medidas':'Tu orden ya está en fábrica. Solo nos faltan las medidas de las viguetas para empezar.',
      'En fabricación':'¡Ya estamos fabricando tus viguetas!',
      'Terminada':'¡Tus viguetas están listas! Estamos preparando el envío.'})[r.fabricacion?.estado]||'Tu orden de compra está confirmada.';
  }else if(r.estado==='Entregado')estado='Tu pedido figura como entregado.';
  else if(r.estado==='En camino')estado='Tu pedido está en camino.';
  else if(ultimoSeguimiento(r)?.resultado==='Retrasado')estado='Tu pedido tiene un retraso registrado.';
  else if(r.estado==='Programado')estado='El envío de tu pedido está programado.';
  else estado='Tu envío está registrado.';
  const fecha=fechaCal(r),oc=r.ordenCompra||{};
  const dato=c=>{const v=r[c]!=null&&r[c]!==''?r[c]:oc[c];return v==null||v===''||isNaN(Number(v))?null:Number(v)};
  const q=v=>'Q '+new Intl.NumberFormat('es-GT',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
  const m2=dato('metrosAcordados')??dato('metros'),precio=dato('precioMetro'),total=dato('totalAcordado'),anticipo=dato('anticipo');
  const nombre=String(r.cliente||oc.cliente||'').trim();
  const mensaje=['Hola'+(nombre?', *'+nombre+'*':'')+' 👷','Gracias por confiar en *MI LOSA* 🏗️','',
    '✅ *'+estado.replace(/\.$/,'')+'*','📄 Pedido: *'+(oc.folio||r.folio)+'*',''];
  if(m2!=null)mensaje.push('📐 Área: *'+new Intl.NumberFormat('es-GT',{minimumFractionDigits:2,maximumFractionDigits:2}).format(m2)+' m²*');
  if(total!=null)mensaje.push('💰 Precio acordado: *'+q(total)+'*');
  if(total!=null && anticipo){
    const saldo=Math.max(0,Math.round((total-anticipo-(Number(r.saldoCobrado)||0))*100)/100);
    mensaje.push(saldo?'🧾 Anticipo: '+q(anticipo)+' · Saldo: '+q(saldo):'🧾 Pedido pagado en su totalidad. ¡Gracias!');
  }
  if(fecha && r.estado!=='Entregado'){
    const [a,m,d]=fecha.split('-').map(Number);
    mensaje.push('🚚 Entrega prevista: *'+new Date(a,m-1,d).toLocaleDateString('es-GT',{weekday:'long'})+' '+d.toString().padStart(2,'0')+'/'+String(m).padStart(2,'0')+'/'+a+'*');
    mensaje.push('','Nuestro equipo te contactará antes de la entrega para coordinar el acceso a la obra.');
  }else mensaje.push('');
  mensaje.push('Si tienes cualquier duda, responde a este mensaje y con gusto te atendemos. 🤝','','_MI LOSA · Losas y viguetas prefabricadas_');
  return 'https://wa.me/'+numero+'?text='+encodeURIComponent(mensaje.join('\n'));
}
function botonAvisarCliente(padre,r){
  const url=enlaceEstadoCliente(r);
  if(!url){
    piezaCal('small','Para avisar por WhatsApp, registra un teléfono válido del cliente.',padre);
    botonRecordatorio(padre,r);return;
  }
  const enlace=piezaCal('a','Avisar estado por WhatsApp',padre);
  enlace.className='enlace-accion';enlace.href=url;enlace.target='_blank';enlace.rel='noopener noreferrer';
  botonRecordatorio(padre,r);
}
function enlaceGoogleCalendar(r){
  const fecha=fechaCal(r);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha||''))return '';
  const oc=r.ordenCompra||{},dia=fecha.replace(/-/g,'');
  const folio=oc.folio||r.folio,cliente=r.cliente||oc.cliente||'Cliente';
  const m2=Number(r.metrosAcordados||r.metros||oc.metrosAcordados);
  const saldo=typeof balanceCobro==='function'?balanceCobro(r):null;
  const detalles=['Pedido pendiente de entregar hoy.','Pedido: '+folio,'Cliente: '+cliente,
    (r.telefono||oc.telefono)&&'Teléfono: '+(r.telefono||oc.telefono),
    (r.direccion||oc.direccion)&&'Obra: '+(r.direccion||oc.direccion),
    m2>0&&'Área: '+m2+' m²',
    r.fabricacion?.estado&&'Fabricación: '+r.fabricacion.estado,
    saldo>0&&'Saldo por cobrar: Q '+(saldo/100).toLocaleString('es-GT',{minimumFractionDigits:2})].filter(Boolean).join('\n');
  const q=new URLSearchParams({action:'TEMPLATE',text:'Entrega pendiente: '+cliente+' ('+folio+')',
    dates:dia+'T070000/'+dia+'T073000',ctz:'America/Guatemala',details:detalles,location:r.direccion||oc.direccion||''});
  return 'https://calendar.google.com/calendar/render?'+String(q).replace('%2F','/');
}
function botonRecordatorio(padre,r){
  const url=enlaceGoogleCalendar(r);
  if(!url)return;
  const enlace=piezaCal('a','Recordatorio en Google Calendar',padre);
  enlace.className='enlace-accion';enlace.href=url;enlace.target='_blank';enlace.rel='noopener noreferrer';
  enlace.title='Crea un evento el día de entrega a las 7:00 a. m.';
}

function compartirMedidas(padre,r){
  const f=r.fabricacion||{},oc=r.ordenCompra;
  const peralte=String(f.peralte||r.peralte||'');
  const direccion=f.direccion||r.direccion||oc.direccion;
  if(!direccion || !['10','15'].includes(peralte)){
    piezaCal('small','Faltan datos de fabricación para compartir las medidas.',padre);
    return;
  }
  const entrega=fechaCal(r)||oc.fechaEntrega;
  const mensaje=[
    'Orden de fabricación: OF-'+r.folio,
    'Cliente: '+(oc.cliente||r.cliente),
    'Dirección de entrega: '+direccion,
    'Entrega prevista: '+(entrega?entrega.split('-').reverse().join('/'):'Por confirmar'),
    'Peralte: '+peralte+' cm',
    'Viguetas a fabricar:',
    ...medidasOrden(r).map(([l,n])=>n+(n===1?' vigueta de ':' viguetas de ')+l+' m')
  ].join('\n');
  const enlace=piezaCal('a','Compartir medidas',padre);
  enlace.className='enlace-accion';enlace.target='_blank';enlace.rel='noopener noreferrer';
  enlace.href='https://wa.me/50257882291?text='+encodeURIComponent(mensaje);
}
