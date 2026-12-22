// Impide que otra página muestre la app dentro de un marco para engañar al usuario.
if(window.top!==window.self){
  document.documentElement.hidden=true;
  document.documentElement.style.setProperty('display','none','important');
  window.stop();
}
