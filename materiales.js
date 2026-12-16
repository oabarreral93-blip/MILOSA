function calcularMateriales(superficie) {
  // La superficie del formulario admite centésimas de m².
  const centesimas = Math.round(Number(superficie) * 100);
  if (!Number.isSafeInteger(centesimas) || centesimas <= 0) return null;
  const pares = Math.ceil((centesimas * 720) / (100 * 100 * 2));
  const cuartos = Math.round((centesimas * 120 * 4) / (100 * 1410));
  return { bovedillas: pares * 2, mallas: cuartos / 4 };
}

function mostrarMallas(cantidad) {
  const enteras = Math.floor(cantidad);
  const fraccion = ['', '1/4', '1/2', '3/4'][Math.round((cantidad - enteras) * 4)];
  if (!fraccion) return String(cantidad);
  return enteras ? enteras + ' ' + fraccion : fraccion;
}
