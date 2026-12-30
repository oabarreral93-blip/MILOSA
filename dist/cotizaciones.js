let esCotizacion=true;
const seccionesEnvio=[...form.querySelectorAll(':scope > div > section')].slice(1);
seccionesEnvio.push(by('campos-envio'));

function configurarEditor(cotizar){
  esCotizacion=cotizar;
  for(const seccion of seccionesEnvio){
    seccion.hidden=cotizar;
    for(const campo of seccion.querySelectorAll('input,select,textarea,button'))campo.disabled=cotizar;
  }
  for(const campo of obligatorios)campo.required=!cotizar||campo.name==='cliente';
  by('titulo-envio').textContent=cotizar?'Nueva cotización':'Registrar envío';
  by('guardar').textContent=cotizar?'Guardar cotización':'Guardar envío';
  by('indicacion-editor').textContent=cotizar?'Ingresa los datos de negociación que ya conoces.':'Revisa la negociación y completa los datos del envío.';
  by('ayuda-guardar').textContent=cotizar?'Al confirmar el trato, genera la orden de compra.':'El envío se guarda para el equipo de MI LOSA.';
  by('ayuda-entrega').hidden=cotizar;
}

function folioCotizacion(r){return r.folio.replace(/^NE-/,'COT-')}

function dibujarCotizaciones(){
  const lista=by('lista-cotizaciones');
  lista.replaceChildren();
  const abiertas=cotizaciones.filter(r=>!r.ordenCompra);
  if(!abiertas.length){
    lista.textContent='Aquí aparecerán las cotizaciones por procesar.';
    return;
  }
  for(const r of abiertas.reverse()){
    const detalle=[folioCotizacion(r),r.direccion,r.metrosAcordados && r.metrosAcordados+' m² acordados',r.totalAcordado!==''&&r.totalAcordado!=null
      ? new Intl.NumberFormat('es-GT',{style:'currency',currency:'GTQ'}).format(r.totalAcordado):''].filter(Boolean);
    const fila=item(lista,r.cliente,detalle.join(' · '));
    detalleCobro(fila,r);
    botonOrdenCompra(fila,r);
    piezaCal('button','Editar cotización',fila).onclick=()=>editarEnvio(r,true);
    botonEliminar(fila,r,'la cotización '+folioCotizacion(r));
  }
}
configurarEditor(true);

function saldoTextoCompra(r){
  const saldo=balanceCobro(r);
  return saldo===null?'Total pendiente de registrar':r.controlCobro?importeCobro(saldo):'Por verificar';
}

function dibujarCompras(){
  const lista=by('filas-compras');
  lista.replaceChildren();
  const emitidas=[...cotizaciones,...records].filter(r=>r.ordenCompra)
    .sort((a,b)=>b.ordenCompra.emision.localeCompare(a.ordenCompra.emision));
  by('compras-vacias').hidden=Boolean(emitidas.length);
  by('hoja-compras').hidden=!emitidas.length;
  for(const r of emitidas){
    const orden=r.ordenCompra;
    const row=lista.insertRow();
    row.className='resumen-envio';
    const folio=piezaCal('button',orden.folio,row.insertCell());
    folio.type='button';
    folio.className='folio-envio';
    folio.onclick=()=>mostrarOrdenCompra(r,'compras');
    const entrega=orden.fechaEntrega?.split('-').reverse().join('/');
    for(const valor of [entrega,orden.cliente,orden.direccion,saldoTextoCompra(r),orden.cotizacion]){
      const celda=row.insertCell();
      celda.textContent=valor||'—';
      celda.title=celda.textContent;
    }
    const fila=row.insertCell();
    botonAvisarCliente(fila,r);
    if(r.etapa==='cotizacion'){
      piezaCal('button','Editar cotización de origen',fila).onclick=()=>editarEnvio(r,true);
      if(r.fabricacion)piezaCal('button','Ver en fabricación',fila).onclick=()=>view('fabrica');
      else botonEnviarFabrica(fila,r);
    }else piezaCal('button','Ver nota de envío',fila).onclick=()=>mostrarNota(r);
    botonEliminar(fila,r,'la orden '+orden.folio);
  }
}

function crearOrdenCompra(r){
  const orden={folio:folioCotizacion(r).replace(/^COT-/,'OC-'),cotizacion:folioCotizacion(r),emision:new Date().toISOString()};
  for(const campo of ['cliente','telefono','direccion','encargado','fechaEntrega','metrosAcordados',
    'precioMetro','totalAcordado','anticipo','tipoPago','modalidadTarjeta','numeroCuotas','observaciones','respaldoId']){
    if(r[campo]!=null && r[campo]!=='')orden[campo]=r[campo];
  }
  return orden;
}

function botonOrdenCompra(fila,r,origen){
  const boton=piezaCal('button',r.ordenCompra?'Ver orden de compra':'Generar orden de compra',fila);
  boton.type='button';
  boton.onclick=async()=>{
    boton.disabled=true;
    try{
      if(!r.ordenCompra){
        const guardado=await guardarRemoto({...r,ordenCompra:crearOrdenCompra(r)},r);
        Object.assign(r,guardado);
      }
      mostrarOrdenCompra(r,origen);
    }catch(error){
      by('notice').textContent='No se pudo abrir la orden de compra. '+error.message;
    }finally{boton.disabled=false}
  };
}

function mostrarOrdenCompra(r,origen=r.etapa==='cotizacion'?'compras':'envios'){
  const orden=r.ordenCompra;
  view('nota');
  by('volver').textContent=origen==='compras'?'Volver a órdenes de compra':'Volver a envíos';
  by('volver').onclick=()=>view(origen);
  by('wa-orden').hidden=true;
  const acciones=by('acciones-pedido');
  if(r.etapa==='cotizacion' && !r.fabricacion)botonEnviarFabrica(acciones,r);
  botonAvisarCliente(acciones,r);
  const doc=by('documento');
  doc.replaceChildren();
  membrete(doc,new Date(orden.emision));
  piezaCal('h1','Orden de compra',doc);
  piezaCal('p',orden.folio,doc);
  piezaCal('p','Cotización de origen: '+orden.cotizacion,doc);
  piezaCal('h2','Datos del comprador',doc);
  for(const [etiqueta,valor] of [['Cliente',orden.cliente],['Teléfono',orden.telefono],['Obra',orden.direccion],['Encargado',orden.encargado],['Entrega prevista',orden.fechaEntrega?.split('-').reverse().join('/')]]){
    if(valor)piezaCal('p',etiqueta+': '+valor,doc);
  }
  piezaCal('h2','Detalle acordado',doc);
  const tabla=piezaCal('table','',doc);
  const cab=tabla.createTHead().insertRow();
  for(const nombre of ['Descripción','Superficie','Precio por m²','Total acordado'])piezaCal('th',nombre,cab).scope='col';
  const fila=tabla.createTBody().insertRow();
  for(const valor of ['Losa de vigueta y bovedilla',orden.metrosAcordados==null?'Pendiente':numero.format(orden.metrosAcordados)+' m²',
    orden.precioMetro==null?'Pendiente':moneda.format(orden.precioMetro),orden.totalAcordado==null?'Pendiente':moneda.format(orden.totalAcordado)]){
    fila.insertCell().textContent=valor;
  }
  if(orden.tipoPago)piezaCal('p','Forma de pago: '+[orden.tipoPago,orden.modalidadTarjeta,orden.numeroCuotas && orden.numeroCuotas+' cuotas'].filter(Boolean).join(' · '),doc);
  if(orden.anticipo!=null)piezaCal('p','Anticipo registrado al emitir: '+moneda.format(orden.anticipo),doc);
  const pendiente=saldoTextoCompra(r);
  const total=tabla.createTFoot().insertRow();
  const etiqueta=total.insertCell();
  etiqueta.colSpan=3;
  etiqueta.textContent='Saldo actual por cobrar';
  total.insertCell().textContent=pendiente;
  if(orden.observaciones)piezaCal('p','Observaciones: '+orden.observaciones,doc);
  const firmas=piezaCal('div','',doc);firmas.className='firmas';
  piezaCal('span','Firma del comprador',firmas);
  piezaCal('span','Por MI LOSA',firmas);
  const clave=orden.respaldoId||r.respaldoId;
  const mensaje=['MI LOSA · Orden de compra '+orden.folio,'Cotización: '+orden.cotizacion,
    'Cliente: '+orden.cliente,orden.direccion && 'Obra: '+orden.direccion,
    orden.encargado && 'Encargado: '+orden.encargado,orden.telefono && 'Teléfono: '+orden.telefono,
    orden.fechaEntrega && 'Entrega: '+orden.fechaEntrega.split('-').reverse().join('/'),
    'Losa de vigueta y bovedilla',orden.metrosAcordados!=null && 'Superficie: '+orden.metrosAcordados+' m²',
    orden.precioMetro!=null && 'Precio por m²: '+moneda.format(orden.precioMetro),
    orden.totalAcordado!=null && 'Total acordado: '+moneda.format(orden.totalAcordado),
    orden.tipoPago && 'Pago: '+[orden.tipoPago,orden.modalidadTarjeta,orden.numeroCuotas && orden.numeroCuotas+' cuotas'].filter(Boolean).join(' · '),
    orden.anticipo!=null && 'Anticipo al emitir: '+moneda.format(orden.anticipo),
    'Saldo actual por cobrar: '+pendiente,orden.observaciones].filter(Boolean).join('\n');
  if(clave)mostrarAnexoCompra(doc,clave,mensaje);
  else habilitarCompartirCompra(mensaje);
  document.body.classList.add('imprimir-fabricacion','una-copia');
  doc.focus();window.scrollTo(0,0);
}

let versionAnexo=0;
function limpiarAnexoCompra(){
  versionAnexo++;
  by('acciones-pedido').replaceChildren();
  by('wa-orden').hidden=true;
  by('imprimir').disabled=false;
}
function habilitarCompartirCompra(mensaje){
  const cuerpo=encodeURIComponent(mensaje);
  const wa=by('wa-orden');wa.textContent='Compartir por WhatsApp';
  wa.href='https://wa.me/?text='+cuerpo;
  wa.hidden=false;
  by('imprimir').disabled=false;
}
function qrRespaldo(url){
  const qr=new QRCompra(-1,1);
  qr.addData(url);qr.make();
  const n=qr.getModuleCount(),escala=6;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=(n+8)*escala;
  canvas.setAttribute('aria-label','Escanear para ver el respaldo');
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#000';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*escala,(y+4)*escala,escala,escala);
  const imagen=new Image();
  imagen.alt='Escanear para ver el respaldo';
  imagen.width=imagen.height=155;
  imagen.src=canvas.toDataURL();
  return imagen;
}
function mostrarAnexoCompra(doc,clave,mensaje){
  const anexo=piezaCal('div','',doc);
  anexo.className='anexo-compra';
  const cargar=async()=>{
    const version=++versionAnexo;
    by('imprimir').disabled=true;
    anexo.textContent='Preparando enlace del respaldo…';
    try{
      const ruta='/object/sign/milosa-croquis/'+encodeURIComponent(clave);
      const datos=await remoto('/storage/v1'+ruta,{method:'POST',body:{expiresIn:30*86400}});
      if(version!==versionAnexo)return;
      const valor=datos.signedURL||datos.signedUrl;
      if(typeof valor!=='string')throw Error();
      const url=new URL(valor.startsWith('/object/')?'/storage/v1'+valor:valor,servidor);
      if(url.origin!==servidor || url.pathname!=='/storage/v1'+ruta || !url.searchParams.get('token'))throw Error();
      const qr=qrRespaldo(url.href);
      anexo.replaceChildren();
      const enlace=piezaCal('a','Ver imagen de respaldo de negociación',anexo);
      enlace.href=url.href;enlace.target='_blank';enlace.rel='noopener noreferrer';
      anexo.append(qr);
      const nota='Enlace válido por 30 días.';
      piezaCal('small',nota,anexo);
      habilitarCompartirCompra(mensaje+'\n\n'+enlace.textContent+'\n'+url.href+'\n'+nota);
    }catch{
      if(version!==versionAnexo)return;
      anexo.textContent='No se pudo preparar el enlace del respaldo. ';
      const boton=piezaCal('button','Reintentar',anexo);
      boton.type='button';boton.onclick=cargar;
    }
  };
  cargar();
}
