const zonaCal='America/Guatemala';
const hoyCal=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:zonaCal,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let mesCal=hoyCal().slice(0,7),diaCal='',leyendoCal=false;
const fechaCal=r=>r.fechaEntrega||r.fecha||'';
function pendientesCal(datos){
  return datos.filter(r=>['Programado','En camino'].includes(r.estado))
    .sort((a,b)=>(fechaCal(a)||'9999').localeCompare(fechaCal(b)||'9999')||a.folio.localeCompare(b.folio));
}
function piezaCal(tag,texto,padre){
  const el=document.createElement(tag);el.textContent=texto;padre.append(el);return el;
}
function moverMesCal(delta){
  const [y,m]=mesCal.split('-').map(Number);
  mesCal=new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);
  dibujarCalendario();
}
function dibujarCalendario(){
  by('cab-cal').replaceChildren();membrete(by('cab-cal'));
  const grid=by('cal-grid'),agenda=by('cal-agenda'),pendientes=pendientesCal(records),hoy=hoyCal();
  const [y,m]=mesCal.split('-').map(Number),inicio=new Date(Date.UTC(y,m-1,1));
  const fin=new Date(Date.UTC(y,m,0)).getUTCDate();
  by('cal-mes').textContent=inicio.toLocaleDateString('es-GT',{month:'long',year:'numeric',timeZone:'UTC'});
  const cuentas=new Map();
  for(const r of pendientes)cuentas.set(fechaCal(r),(cuentas.get(fechaCal(r))||0)+1);
  grid.replaceChildren();
  for(const d of ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'])piezaCal('strong',d,grid).className='cal-semana';
  for(let i=0;i<(inicio.getUTCDay()+6)%7;i++)piezaCal('span','',grid);
  for(let i=1;i<=fin;i++){
    const fecha=mesCal+'-'+String(i).padStart(2,'0'),n=cuentas.get(fecha)||0;
    const b=piezaCal('button',String(i),grid);b.className='cal-dia';
    b.setAttribute('aria-label',fecha+', '+n+' pendientes');b.setAttribute('aria-pressed',String(diaCal===fecha));
    if(fecha===hoy)b.setAttribute('aria-current','date');
    if(n)piezaCal('small',String(n)+' pend.',b);
    b.onclick=()=>{diaCal=fecha;dibujarCalendario();by('cal-titulo').scrollIntoView({block:'nearest'})};
  }
  const filas=diaCal?pendientes.filter(r=>fechaCal(r)===diaCal):pendientes;
  by('cal-todas').hidden=!diaCal;
  const corta=f=>f.split('-').reverse().join('/');
  by('cal-titulo').textContent=(diaCal?'Entregas del '+corta(diaCal):'Todas las entregas pendientes')+' ('+filas.length+')';
  agenda.replaceChildren();
  if(!filas.length)piezaCal('p',diaCal?'No hay entregas pendientes este día.':'No hay entregas pendientes.',agenda);
  for(const r of filas){
    const f=fechaCal(r),div=piezaCal('div','',agenda);div.className='cal-fila';
    piezaCal('strong',(f?corta(f):'Sin fecha')+' · '+r.cliente,div);
    const vencida=f && f<hoy;
    const estado=piezaCal('p',r.folio+' · '+r.estado+(vencida?' · Vencida':''),div);
    if(vencida)estado.className='cal-atraso';
    if(r.direccion)piezaCal('p',r.direccion,div);
    detalleOperacion(div,r);
    piezaCal('button','Ver nota',div).onclick=()=>mostrarNota(r);
    piezaCal('button','Editar envío',div).onclick=()=>editarEnvio(r);
    if(window.botonRecordatorio)botonRecordatorio(div,r);
  }
}
async function sincronizarCalendario(){
  const activo=()=>!by('calendario').hidden&&!document.querySelector('main').hidden&&!document.hidden;
  if(leyendoCal||!activo())return;
  leyendoCal=true;
  try{
    const nuevos=await leerEnvios();
    if(!activo())return;
    records=nuevos;dibujarCalendario();renderOperaciones();
    const hora=new Date().toLocaleTimeString('es-GT',{timeZone:zonaCal});
    by('cal-sync').textContent='Actualizado a las '+hora+' · Se actualiza cada 30 segundos.';
  }catch{if(activo())by('cal-sync').textContent='Sin actualización. Se muestran los últimos datos disponibles; se volverá a intentar.'}
  finally{leyendoCal=false}
}
by('imp-cal').onclick=()=>window.print();
by('cal-prev').onclick=()=>{diaCal='';moverMesCal(-1)};
by('cal-next').onclick=()=>{diaCal='';moverMesCal(1)};
by('cal-todas').onclick=()=>{diaCal='';dibujarCalendario()};
by('cal-hoy').onclick=()=>{diaCal=hoyCal();mesCal=diaCal.slice(0,7);dibujarCalendario()};
setInterval(sincronizarCalendario,30000);
document.addEventListener('visibilitychange',sincronizarCalendario);
