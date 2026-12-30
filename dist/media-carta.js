// Build the printed sheets from the on-screen order, including its issue time.
// Fabrication orders carry two half-letter copies; purchase orders ('una-copia') only one.
function prepararMediaCarta(){
  document.getElementById('hojas-fabricacion')?.remove();
  if(!document.body.classList.contains('imprimir-fabricacion'))return;
  const unaCopia=document.body.classList.contains('una-copia');
  const original=document.getElementById('documento');
  const contenedor=document.createElement('div');
  contenedor.id='hojas-fabricacion';
  contenedor.className='midiendo';
  document.body.append(contenedor);
  let hoja,mitad,contenido,tabla;
  function pagina(){
    hoja=document.createElement('div');hoja.className='hoja-fabricacion';
    mitad=document.createElement('div');mitad.className='media-orden';
    contenido=document.createElement('div');mitad.append(contenido);
    hoja.append(mitad);contenedor.append(hoja);tabla=null;
    for(const selector of ['.membrete','h1','h1 + p'])contenido.append(original.querySelector(selector).cloneNode(true));
  }
  function cabe(){return contenido.getBoundingClientRect().bottom <= mitad.getBoundingClientRect().bottom - parseFloat(getComputedStyle(mitad).paddingBottom)}
  function duplicar(){if(!unaCopia)hoja.append(mitad.cloneNode(true))}
  function continuar(){duplicar();pagina()}
  function texto(p){
    const palabras=p.textContent.match(/\S+\s*|\s+/gu)||[];
    let linea=p.cloneNode(false);contenido.append(linea);
    for(const palabra of palabras){
      const previo=linea.textContent;linea.textContent+=palabra;
      if(!cabe()){
        linea.textContent=previo;
        if(!previo)linea.remove();
        continuar();linea=p.cloneNode(false);contenido.append(linea);
        for(const letra of palabra){
          const prefijo=linea.textContent;linea.textContent+=letra;
          if(!cabe()){linea.textContent=prefijo;continuar();linea=p.cloneNode(false);contenido.append(linea);linea.textContent=letra}
        }
      }
    }
  }
  function abrirTabla(origen){
    tabla=origen.cloneNode(false);
    tabla.append(origen.tHead.cloneNode(true));tabla.createTBody();contenido.append(tabla);
  }
  pagina();
  for(const bloque of Array.from(original.children).slice(3)){
    if(bloque.tagName==='P'){texto(bloque);continue}
    if(bloque.tagName==='TABLE'){
      abrirTabla(bloque);
      for(const fila of [...bloque.tBodies[0].rows,...bloque.tFoot.rows]){
        const total=fila.parentNode===bloque.tFoot;
        const copia=fila.cloneNode(true);
        (total?tabla.createTFoot():tabla.tBodies[0]).append(copia);
        if(!cabe()){
          copia.remove();if(!tabla.tBodies[0].rows.length)tabla.remove();
          continuar();abrirTabla(bloque);
          (total?tabla.createTFoot():tabla.tBodies[0]).append(copia);
        }
      }
      continue;
    }
    const copia=bloque.cloneNode(true);contenido.append(copia);
    if(!cabe()){copia.remove();continuar();contenido.append(copia)}
  }
  duplicar();contenedor.classList.remove('midiendo');
}
window.addEventListener('beforeprint',prepararMediaCarta);
window.addEventListener('afterprint',()=>document.getElementById('hojas-fabricacion')?.remove());
