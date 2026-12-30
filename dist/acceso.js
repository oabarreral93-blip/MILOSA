const mensaje=by('auth-msg'),principal=document.querySelector('main');
async function abrirEquipo(){
  if(!(await remoto(equipo)).length)throw Error('Este correo aún no está autorizado para MI LOSA.');
  await actualizarLista();by('acceso').hidden=true;principal.hidden=false;
  by('importar').hidden=!JSON.parse(localStorage.getItem(storage)||'[]').length;
}
by('pedir').onsubmit=async e=>{
  e.preventDefault();const boton=e.submitter;boton.disabled=true;
  try{
    await api('/auth/v1/otp',{method:'POST',body:{email:by('email-usuario').value.trim(),create_user:true,...datosCaptcha()}});
    by('verificar').hidden=false;mensaje.textContent='Revisa tu bandeja de entrada y la carpeta Spam para encontrar el código.';
  }catch(error){
    mensaje.textContent=!error.status?error.message:error.status===429?'Ya se solicitó un código recientemente. Revisa tu correo o espera un minuto antes de volver a pedirlo.':'No se pudo enviar el correo. Verifica la dirección y la configuración de entrega de Supabase.';
  }
  finally{boton.disabled=false;reiniciarCaptcha()}
};
by('verificar').onsubmit=async e=>{
  e.preventDefault();const entrada=by('codigo-usuario').value.trim();
  try{
    const datos={email:by('email-usuario').value.trim(),token:entrada,type:'email'};
    recordar(await api('/auth/v1/verify',{method:'POST',body:datos}));
    by('codigo-usuario').value='';await abrirEquipo();
  }catch(error){mensaje.textContent=error.status?'El acceso no se pudo verificar. Solicita un nuevo correo.':error.message}
};
by('salir').onclick=async()=>{try{await remoto('/auth/v1/logout?scope=local',{method:'POST'})}finally{sessionStorage.removeItem(tokenKey);location.reload()}};
by('refrescar').onclick=()=>actualizarLista().catch(e=>by('notice').textContent=e.message);
by('importar').onclick=async()=>{
  const boton=by('importar');boton.disabled=true;
  let agregados=0,omitidos=0;
  try{
    const locales=JSON.parse(localStorage.getItem(storage)||'[]');
    const actuales=new Set((await leerEnvios()).map(r=>r.folio));
    for(const [i,r] of locales.entries()){
      if(!r.folio){locales[i].folio='NE-'+crypto.randomUUID();localStorage.setItem(storage,JSON.stringify(locales))}
      if(actuales.has(r.folio)){omitidos++;continue}
      const copia={...r};
      if(r.respaldoId){
        const archivo=await archivoLocal('get',r.respaldoId);if(!archivo)throw Error('No se encontró el croquis de '+r.folio);
        copia.respaldoId=crypto.randomUUID();await subirImagen(copia.respaldoId,archivo);
      }
      await guardarRemoto(copia,null);actuales.add(r.folio);agregados++;
    }
    await actualizarLista();by('notice').textContent='Importados: '+agregados+'. Folios ya existentes: '+omitidos+'.';
  }catch(e){by('notice').textContent='Importados: '+agregados+'. '+e.message}
  finally{boton.disabled=false}
};
if(sesion)abrirEquipo().catch(e=>mensaje.textContent=e.message);
