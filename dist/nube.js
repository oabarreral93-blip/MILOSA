const servidor='https://jrrfdttwwwuwfiduyimn.supabase.co';
const publica='sb_publishable_yZjuEzLMU8cTK1WUMUQ19w__eHRpZml';
const tokenKey='milosa.sesion';
let sesion=JSON.parse(sessionStorage.getItem(tokenKey)||'null');
let renovando;
async function api(ruta,{method='GET',body,headers={},token,blob=false}={}){
  const cabeceras={apikey:publica,...headers};
  if(token) cabeceras.Authorization='Bearer '+token;
  if(body && !(body instanceof Blob)) cabeceras['Content-Type']='application/json';
  const respuesta=await fetch(servidor+ruta,{method,headers:cabeceras,body:body instanceof Blob?body:body?JSON.stringify(body):undefined});
  if(!respuesta.ok){
    const error=new Error('Supabase no pudo completar la operación ('+respuesta.status+').');
    error.status=respuesta.status;throw error;
  }
  if(blob)return respuesta.blob();
  const texto=await respuesta.text();return texto?JSON.parse(texto):null;
}
function recordar(s){
  sesion={access_token:s.access_token,refresh_token:s.refresh_token,vence:Date.now()+s.expires_in*1000};
  sessionStorage.setItem(tokenKey,JSON.stringify(sesion));
}
async function tokenActual(){
  if(!sesion)throw Error('Inicia sesión.');
  if(sesion.vence<Date.now()+45000){
    if(!renovando)renovando=api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:sesion.refresh_token}}).then(recordar).finally(()=>renovando=null);
    await renovando;
  }
  return sesion.access_token;
}
async function remoto(ruta,op={}){return api(ruta,{...op,token:await tokenActual()})}
const tabla='/rest/v1/envios_milosa';
const equipo='/rest/v1/vendedores_milosa?select=correo';
let cotizaciones=[],ventasMaterial=[],configCostos=null;
const etapasAparte=['cotizacion','venta-material','config-costos'];
async function leerEnvios(){
  const resultado=[];
  for(let desde=0;;desde+=500){
    const pagina=await remoto(tabla+'?select=folio,datos,revision&order=folio&limit=500&offset='+desde);
    resultado.push(...pagina.map(f=>({...f.datos,folio:f.folio,revision:f.revision})).filter(r=>!r.eliminado&&!r.anulada));
    if(pagina.length<500)break;
  }
  cotizaciones=resultado.filter(r=>r.etapa==='cotizacion');
  ventasMaterial=resultado.filter(r=>r.etapa==='venta-material');
  configCostos=resultado.find(r=>r.etapa==='config-costos')||null;
  return resultado.filter(r=>!etapasAparte.includes(r.etapa));
}
async function guardarRemoto(registro,anterior){
  const {folio,revision,...datos}=registro;
  const filtro=anterior?'?folio=eq.'+encodeURIComponent(folio)+'&revision=eq.'+anterior.revision:'';
  const filas=await remoto(tabla+filtro,{
    method:anterior?'PATCH':'POST',headers:{Prefer:'return=representation'},
    body:anterior?{datos}:{folio,datos}
  });
  if(!filas?.length)throw Error('El envío cambió. Actualiza la lista antes de editarlo.');
  return {...filas[0].datos,folio,revision:filas[0].revision};
}
// La base no permite borrar filas: eliminar marca el registro y deja de mostrarse en la app.
async function eliminarRemoto(r){return guardarRemoto({...r,eliminado:{fecha:new Date().toISOString()}},r)}
function botonEliminar(padre,r,nombre){
  const boton=document.createElement('button');
  boton.type='button';boton.className='eliminar';boton.textContent='Eliminar';
  boton.setAttribute('aria-label','Eliminar '+nombre);
  boton.onclick=async()=>{
    if(!confirm('¿Eliminar '+nombre+' de '+(r.cliente||'este cliente')+'? Dejará de aparecer en cotizaciones, ventas, cobros y reportes. No se puede deshacer desde la app.'))return;
    boton.disabled=true;
    try{
      await eliminarRemoto(r);
      records=records.filter(x=>x.folio!==r.folio);
      cotizaciones=cotizaciones.filter(x=>x.folio!==r.folio);
      ventasMaterial=ventasMaterial.filter(x=>x.folio!==r.folio);
      render();
      by('notice').textContent='Se eliminó '+nombre+'.';
    }catch(error){
      boton.disabled=false;
      by('notice').textContent='No se pudo eliminar. '+error.message;
    }
  };
  padre.append(boton);
  return boton;
}
const rutaArchivo=id=>'/storage/v1/object/milosa-croquis/'+encodeURIComponent(id);
async function subirImagen(id,archivo){await remoto(rutaArchivo(id),{method:'POST',body:archivo,headers:{'Content-Type':archivo.type}})}
async function actualizarLista(){records=await leerEnvios();render()}
