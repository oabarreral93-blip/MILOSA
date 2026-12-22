function archivoLocal(accion, clave, archivo) {
  return new Promise((resolve, reject) => {
    const abrir = indexedDB.open('obra.respaldos', 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('imagenes');
    abrir.onerror = () => reject(abrir.error);
    abrir.onsuccess = () => {
      const db = abrir.result;
      const tx = db.transaction('imagenes', accion === 'get' ? 'readonly' : 'readwrite');
      const archivos = tx.objectStore('imagenes');
      const op = accion === 'put' ? archivos.put(archivo, clave) : archivos[accion](clave);
      tx.oncomplete = () => { db.close(); resolve(op.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
const adjunto = document.getElementById('archivo-acuerdo');
const muestra = document.getElementById('muestra-acuerdo');
let miniatura;
function vistaPrevia(archivo) {
  if (miniatura) URL.revokeObjectURL(miniatura);
  miniatura = archivo ? URL.createObjectURL(archivo) : '';
  muestra.hidden = !archivo;
  if (archivo) muestra.src = miniatura;
  else muestra.removeAttribute('src');
  adjunto.setCustomValidity('');
  actualizarBotonArea();
}
adjunto.onchange = () => {
  const archivo = adjunto.files[0];
  const formato = !archivo || ['image/jpeg','image/png','image/webp'].includes(archivo.type);
  const valido = formato && (!archivo || archivo.size <= 15 * 1024 * 1024);
  vistaPrevia(valido ? archivo : null);
  if (!valido) {
    adjunto.setCustomValidity(formato ? 'La imagen no puede pesar más de 15 MB.' : 'Selecciona una imagen JPG, PNG o WebP.');
    adjunto.reportValidity();
  }
};
const visor = document.getElementById('visor-acuerdo');
const imagen = visor.querySelector('img');
let urlVisor;
async function verRespaldo(clave) {
  try {
    const archivo = await remoto(rutaArchivo(clave),{blob:true});
    if (!archivo) throw Error();
    if (urlVisor) URL.revokeObjectURL(urlVisor);
    urlVisor = URL.createObjectURL(archivo);
    imagen.src = urlVisor;
    const descarga = visor.querySelector('a');
    descarga.href = urlVisor;
    descarga.download = archivo.name || 'respaldo';
    if (!visor.open) visor.showModal();
  } catch {
    document.getElementById('notice').textContent = 'No se pudo abrir el respaldo en este navegador.';
  }
}
visor.onclose = () => {
  imagen.removeAttribute('src');
  URL.revokeObjectURL(urlVisor);
  urlVisor = '';
};

const botonArea=document.getElementById('area-croquis');
const resultadoArea=document.getElementById('area-referencia');
let versionArea=0;
function actualizarBotonArea(){
  versionArea++;
  resultadoArea.textContent='';
  botonArea.disabled=adjunto.files.length?!miniatura:!editando?.respaldoId;
}
botonArea.onclick=async()=>{
  const version=++versionArea;
  botonArea.disabled=true;
  resultadoArea.textContent='Leyendo las medidas del croquis…';
  try{
    const archivo=adjunto.files[0]||await remoto(rutaArchivo(editando.respaldoId),{blob:true});
    if(archivo.size>8*1024*1024)throw Error('Selecciona una imagen de hasta 8 MB para analizarla.');
    const respuesta=await fetch(servidor+'/functions/v1/area-croquis',{
      method:'POST',headers:{apikey:publica,Authorization:'Bearer '+await tokenActual(),'Content-Type':archivo.type},body:archivo
    });
    const datos=await respuesta.json();
    if(!respuesta.ok)throw Error(datos.error||'No se pudo consultar la IA. Revisa tu sesión e intenta nuevamente.');
    if(version===versionArea)mostrarCalculoArea(datos);
  }catch(error){
    if(version===versionArea)resultadoArea.textContent=error.message;
  }finally{
    if(version===versionArea){
      botonArea.disabled=adjunto.files.length?!miniatura:!editando?.respaldoId;
    }
  }
};

function mostrarCalculoArea(datos){
  if(!(datos.area>0)){
    resultadoArea.textContent='No se pudo determinar el área con las medidas visibles.';
    return;
  }
  const formato=new Intl.NumberFormat('es-GT',{maximumFractionDigits:4});
  const fmt=n=>formato.format(n);
  const total=new Intl.NumberFormat('es-GT',{minimumFractionDigits:2,maximumFractionDigits:2}).format(datos.area);
  resultadoArea.textContent='Área de referencia'+' ≈ '+total+' m²';
  if(!datos.desglose?.length)return;
  const detalle=document.createElement('details');
  const titulo=document.createElement('summary');
  titulo.textContent='Ver medidas y cálculo';
  const lista=document.createElement('ol');
  const sumandos=[];
  for(const p of datos.desglose){
    const a=fmt(p.base1),b=fmt(p.base2),h=fmt(p.altura);
    let formula='('+a+' + '+b+') × '+h+' ÷ 2';
    if(p.base1===p.base2)formula=a+' × '+h;
    else if(p.base2===0)formula=a+' × '+h+' ÷ 2';
    const li=document.createElement('li');
    li.textContent=(p.zona||'Zona '+(lista.children.length+1))+' · '+(p.signo<0?'Descontar':'Sumar')+' · '+formula+' = '+fmt(p.subtotal)+' m²';
    lista.append(li);
    sumandos.push((p.signo<0?'− ':sumandos.length?'+ ':'')+fmt(p.subtotal));
  }
  const suma=document.createElement('p');
  suma.textContent='Total: '+sumandos.join(' ')+' ≈ '+total+' m²';
  detalle.append(titulo,'Medidas en metros.',lista,suma);
  resultadoArea.append(detalle);
}
