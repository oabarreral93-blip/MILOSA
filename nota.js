function mostrarNota(envio) {
  view('nota');
  const documento = by('documento');
  documento.replaceChildren();
  function agregar(tipo, texto, padre = documento) {
    const elemento = document.createElement(tipo);
    elemento.textContent = texto;
    padre.append(elemento);
    return elemento;
  }
  const fecha = valor => valor.split('-').reverse().join('/');
  by('wa-orden').hidden=true;
  membrete(documento);
  const marca=documento.querySelector('.marca-documento');
  marca.classList.add('marca-envio');
  marca.querySelector('img').alt='MI LOSA · Losas y viguetas prefabricadas · Envío';
  agregar('h1', 'Nota de envío');
  if (envio.folio) agregar('strong', 'Folio ' + envio.folio);
  agregar('p', 'Fecha de envío: ' + fecha(envio.fecha));
  agregar('p', 'Fecha de entrega: ' + fecha(envio.fechaEntrega || envio.fecha));
  agregar('h2', 'Datos de entrega');
  for (const [etiqueta, valor] of [
    ['Cliente', envio.cliente], ['Dirección de la obra', envio.direccion],
    ['Encargado de obra', envio.encargado], ['Teléfono del cliente', envio.telefono]
  ]) agregar('p', etiqueta + ': ' + valor);

  agregar('h2', 'Materiales');
  agregar('p', 'Superficie: ' + envio.metros + ' m² · Peralte: ' + envio.peralte + ' cm');
  const tabla = agregar('table', '');
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of ['Material', 'Medida', 'Unidades']) agregar('th', titulo, cabecera).scope = 'col';
  const cuerpo = tabla.createTBody();
  const fila = (nombre, medida, piezas) => {
    const linea = cuerpo.insertRow();
    for (const valor of [nombre, medida, piezas]) agregar('td', valor, linea);
  };
  for (const vigueta of envio.viguetas || []) fila('Vigueta', vigueta.longitud + ' m', vigueta.cantidad);
  for (const [campo, nombre] of [
    ['bovedillas', 'Bovedilla'], ['mallas', 'Electromalla 10/10'], ['rigidizante', 'Varilla para rigidizante'],
    ['islabon', 'Varilla para Islabon'], ['baston', 'Varilla para Bastón']
  ]) {
    if (Number(envio[campo]) > 0) fila(nombre, '—', campo === 'mallas' ? mostrarMallas(envio[campo]) : envio[campo]);
  }
  if (envio.observaciones?.trim()) {
    agregar('h2', 'Observaciones');
    agregar('p', envio.observaciones.trim());
  }
  const firmas = agregar('div', '');
  firmas.className = 'firmas';
  agregar('span', 'Entregó', firmas);
  agregar('span', 'Recibió', firmas);
  documento.focus();
  window.scrollTo(0, 0);
}
by('imprimir').onclick = () => window.print();
by('volver').onclick = () => view('envios');
