const relojMilosa=new Intl.DateTimeFormat('es-GT',{timeZone:'America/Guatemala',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true});
function membrete(destino,instante=new Date()){
  const cab=document.createElement('div');cab.className='membrete';
  const marca=document.createElement('div');marca.className='marca-documento';
  const img=new Image();img.src='mi-losa-envio.png';img.alt='MI LOSA · Losas y viguetas prefabricadas';marca.append(img);
  const sello=document.createElement('div');sello.className='sello';
  const etiqueta=document.createElement('small');etiqueta.textContent='Emisión · Guatemala';
  const hora=document.createElement('time');hora.dateTime=instante.toISOString();hora.textContent=relojMilosa.format(instante);
  sello.append(etiqueta,hora);cab.append(marca,sello);destino.prepend(cab);
}
